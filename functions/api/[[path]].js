// 羡鱼社区 API —— Cloudflare Pages Functions 单入口路由
// 路由：/api/* 全部由此文件处理
import { json, fail, readBody, isSameOrigin } from '../_lib/http.js'
import { hashPassword, verifyPassword, createSession, getSessionUser, destroySession, isBanActive } from '../_lib/auth.js'
import {
  USERNAME_RE, pickColor, cleanText, cleanLine, normalizeTags, pageParam, isValidHttpUrl,
  rowToListItem, THREAD_LIST_SELECT,
} from '../_lib/util.js'

const PAGE_SIZE = 12
const MAX_PAGE_SIZE = 24

function startOfTodayCST() {
  const now = Math.floor(Date.now() / 1000)
  return Math.floor((now + 8 * 3600) / 86400) * 86400 - 8 * 3600
}

// 把以 CST 零点为起点的日时间戳格式化为 YYYY-MM-DD
function cstDateKey(dayStartTs) {
  return new Date((dayStartTs + 8 * 3600) * 1000).toISOString().slice(0, 10)
}

function safeDecode(s) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

function publicUser(u) {
  return {
    id: u.id, username: u.username, role: u.role, color: u.color, bio: u.bio,
    signature: u.signature || '', created_at: u.created_at,
  }
}

// 回复可见内容：[hide]...[/hide]（也兼容 [hide=0] 之类带参数的写法）
const HIDE_RE = /\[hide(?:=[^\]]*)?\]([\s\S]*?)\[\/hide\]/gi
const HIDE_TEST_RE = /\[hide(?:=[^\]]*)?\][\s\S]*?\[\/hide\]/i
const HIDE_LOCKED_MARK = '[[HIDE_LOCKED]]'

function contentMeta(content, unlocked) {
  const src = String(content || '')
  if (!HIDE_TEST_RE.test(src)) return { content: src, has_hidden: false, hidden_locked: false }
  if (unlocked) return { content: src, has_hidden: true, hidden_locked: false }
  return { content: src.replace(HIDE_RE, `\n\n${HIDE_LOCKED_MARK}\n\n`), has_hidden: true, hidden_locked: true }
}

function pad2(n) {
  return n < 10 ? '0' + n : '' + n
}

// 把时间戳格式化为北京时间字符串
function fmtCST(ts) {
  const d = new Date((ts + 8 * 3600) * 1000)
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`
}

function banText(bannedUntil, reason) {
  const until = Number(bannedUntil) < 0 ? '永久封禁' : `封禁至 ${fmtCST(Number(bannedUntil))}`
  const why = reason ? `：${reason}` : ''
  return `账号已被${until}${why}`
}

function buildPoll(isMulti, rows, myVotes, voters) {
  const options = rows.map((r) => ({ id: r.id, text: r.text, votes: r.votes }))
  const totalVotes = options.reduce((a, o) => a + o.votes, 0)
  return { is_multi: !!isMulti, total_voters: voters, total_votes: totalVotes, my_votes: myVotes, options }
}

async function getPoll(env, threadId, viewerId) {
  const pollRow = await env.DB.prepare('SELECT is_multi FROM polls WHERE thread_id = ?').bind(threadId).first()
  if (!pollRow) return null
  const [optRes, myRes, votersRow] = await Promise.all([
    env.DB.prepare(
      `SELECT o.id, o.text, (SELECT COUNT(*) FROM poll_votes v WHERE v.option_id = o.id) AS votes
       FROM poll_options o WHERE o.thread_id = ? ORDER BY o.sort ASC, o.id ASC`
    )
      .bind(threadId)
      .all(),
    viewerId
      ? env.DB.prepare('SELECT option_id FROM poll_votes WHERE thread_id = ? AND user_id = ?').bind(threadId, viewerId).all()
      : Promise.resolve({ results: [] }),
    env.DB.prepare('SELECT COUNT(DISTINCT user_id) AS c FROM poll_votes WHERE thread_id = ?').bind(threadId).first(),
  ])
  return buildPoll(pollRow.is_multi, optRes.results || [], (myRes.results || []).map((r) => r.option_id), votersRow?.c ?? 0)
}

/* ------------------------------- 元信息 ------------------------------- */

async function handleMeta(env) {
  const [sectionsRes, statsRow, tagsRes] = await Promise.all([
    env.DB.prepare(
      `SELECT s.id AS section_id, s.name AS section_name, s.slug AS section_slug, s.color AS section_color,
              b.id AS board_id, b.name AS board_name, b.slug AS board_slug, b.description AS board_desc,
              b.icon AS board_icon, b.color AS board_color,
              (SELECT COUNT(*) FROM threads t WHERE t.board_id = b.id) AS thread_count
       FROM sections s LEFT JOIN boards b ON b.section_id = s.id
       ORDER BY s.sort ASC, b.sort ASC`
    ).all(),
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM threads) AS threads,
              (SELECT COUNT(*) FROM replies) AS replies,
              (SELECT COUNT(*) FROM users) AS users,
              (SELECT COUNT(*) FROM threads WHERE created_at >= ?) AS today_threads`
    ).bind(startOfTodayCST()).first(),
    env.DB.prepare('SELECT tag, COUNT(*) AS count FROM thread_tags GROUP BY tag ORDER BY count DESC, tag ASC LIMIT 24').all(),
  ])

  const map = new Map()
  for (const r of sectionsRes.results || []) {
    if (!map.has(r.section_slug)) {
      map.set(r.section_slug, { id: r.section_id, name: r.section_name, slug: r.section_slug, color: r.section_color, boards: [] })
    }
    if (r.board_id) {
      map.get(r.section_slug).boards.push({
        id: r.board_id, name: r.board_name, slug: r.board_slug, description: r.board_desc,
        icon: r.board_icon, color: r.board_color, thread_count: r.thread_count,
      })
    }
  }
  return json({
    sections: [...map.values()],
    stats: {
      threads: statsRow?.threads ?? 0,
      replies: statsRow?.replies ?? 0,
      users: statsRow?.users ?? 0,
      todayThreads: statsRow?.today_threads ?? 0,
    },
    hotTags: (tagsRes.results || []).map((t) => ({ tag: t.tag, count: t.count })),
  })
}

/* ------------------------------- 主题列表 ------------------------------- */

async function handleListThreads(env, url) {
  const p = url.searchParams
  const page = pageParam(p.get('page'))
  const sort = ['latest', 'hot', 'essence'].includes(p.get('sort')) ? p.get('sort') : 'latest'
  const board = cleanLine(p.get('board') || '', 40)
  const section = cleanLine(p.get('section') || '', 40)
  const tag = cleanLine(p.get('tag') || '', 24)
  const author = cleanLine(p.get('author') || '', 24)
  const q = cleanLine(p.get('q') || '', 50)
  let limit = parseInt(p.get('limit'), 10)
  limit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, MAX_PAGE_SIZE) : PAGE_SIZE

  const where = []
  const binds = []
  if (board) { where.push('b.slug = ?'); binds.push(board) }
  if (section) { where.push('s.slug = ?'); binds.push(section) }
  if (tag) { where.push('EXISTS (SELECT 1 FROM thread_tags tt WHERE tt.thread_id = t.id AND tt.tag = ?)'); binds.push(tag) }
  if (author) { where.push('u.username = ? COLLATE NOCASE'); binds.push(author) }
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (m) => '\\' + m)}%`
    where.push("(t.title LIKE ? ESCAPE '\\' OR t.content LIKE ? ESCAPE '\\')")
    binds.push(like, like)
  }
  if (sort === 'essence') where.push('t.is_essence = 1')
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''

  let orderSql
  if (sort === 'hot' || q) {
    orderSql = 't.is_pinned DESC, (t.replies_count * 5 + t.likes * 3 + t.views * 0.05) DESC, t.created_at DESC'
  } else if (sort === 'essence') {
    orderSql = 't.likes DESC, t.replies_count DESC, t.created_at DESC'
  } else {
    const pin = board || section || !tag ? 't.is_pinned DESC, ' : ''
    orderSql = `${pin}COALESCE(t.last_reply_at, t.created_at) DESC, t.id DESC`
  }

  const from = 'FROM threads t JOIN boards b ON b.id = t.board_id JOIN sections s ON s.id = b.section_id JOIN users u ON u.id = t.user_id'
  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS c ${from} ${whereSql}`).bind(...binds).first()
  const total = totalRow?.c ?? 0
  const pages = Math.max(1, Math.ceil(total / limit))
  const safePage = Math.min(page, pages)
  const offset = (safePage - 1) * limit

  const listRes = await env.DB.prepare(`${THREAD_LIST_SELECT} ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`)
    .bind(...binds, limit, offset)
    .all()

  return json({
    items: (listRes.results || []).map(rowToListItem),
    page: safePage,
    pages,
    total,
    pageSize: limit,
  })
}

/* ------------------------------- 主题详情 ------------------------------- */

async function handleGetThread(env, request, id) {
  const user = await getSessionUser(env, request)
  const row = await env.DB.prepare(
    `SELECT t.id, t.title, t.content, t.cover, t.tags, t.is_pinned, t.is_essence, t.is_locked,
            t.views, t.likes, t.replies_count, t.created_at, t.last_reply_at, t.user_id,
            b.name AS board_name, b.slug AS board_slug, b.color AS board_color, b.icon AS board_icon, b.description AS board_description,
            s.name AS section_name, s.slug AS section_slug, s.color AS section_color,
            u.username AS author_username, u.color AS author_color, u.role AS author_role, u.bio AS author_bio,
            u.signature AS author_signature
     FROM threads t
     JOIN boards b ON b.id = t.board_id
     JOIN sections s ON s.id = b.section_id
     JOIN users u ON u.id = t.user_id
     WHERE t.id = ?`
  ).bind(id).first()
  if (!row) return fail('主题不存在或已被删除', 404)

  await env.DB.prepare('UPDATE threads SET views = views + 1 WHERE id = ?').bind(id).run()

  const viewerId = user ? user.id : 0
  const isAdmin = !!user && user.role === 'admin'
  const isAuthor = !!user && user.id === row.user_id
  const [liked, authorStatsRow, repliedRow, favRow, favCountRow, poll] = await Promise.all([
    user
      ? env.DB.prepare("SELECT 1 AS x FROM likes WHERE user_id = ? AND target_type = 'thread' AND target_id = ?").bind(user.id, id).first()
      : Promise.resolve(null),
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM threads WHERE user_id = ?) AS threads,
              (SELECT COUNT(*) FROM replies WHERE user_id = ?) AS replies,
              (SELECT COALESCE(SUM(likes), 0) FROM threads WHERE user_id = ?) + (SELECT COALESCE(SUM(likes), 0) FROM replies WHERE user_id = ?) AS likes`
    )
      .bind(row.user_id, row.user_id, row.user_id, row.user_id)
      .first(),
    // “回复可见”的解锁条件：本人、管理员，或回复过该主题的用户
    user
      ? env.DB.prepare('SELECT 1 AS x FROM replies WHERE thread_id = ? AND user_id = ? LIMIT 1').bind(id, user.id).first()
      : Promise.resolve(null),
    user
      ? env.DB.prepare('SELECT 1 AS x FROM favorites WHERE user_id = ? AND thread_id = ?').bind(user.id, id).first()
      : Promise.resolve(null),
    env.DB.prepare('SELECT COUNT(*) AS c FROM favorites WHERE thread_id = ?').bind(id).first(),
    getPoll(env, id, viewerId),
  ])
  // 管理员不回复也应能看到隐藏内容
  const unlocked = isAuthor || isAdmin || !!repliedRow
  const cm = contentMeta(row.content, unlocked)
  const authorStats = {
    threads: authorStatsRow?.threads ?? 0,
    replies: authorStatsRow?.replies ?? 0,
    likes: authorStatsRow?.likes ?? 0,
  }

  const repliesRes = await env.DB.prepare(
    `SELECT r.id, r.floor, r.content, r.quote_username, r.likes, r.created_at, r.user_id,
            u.username, u.color, u.role, u.signature,
            EXISTS(SELECT 1 FROM likes l WHERE l.user_id = ? AND l.target_type = 'reply' AND l.target_id = r.id) AS liked
     FROM replies r JOIN users u ON u.id = r.user_id
     WHERE r.thread_id = ? ORDER BY r.floor ASC`
  ).bind(viewerId, id).all()

  let tags = []
  try {
    tags = JSON.parse(row.tags || '[]')
  } catch {
    tags = []
  }

  return json({
    thread: {
      id: row.id,
      title: row.title,
      content: cm.content,
      has_hidden: cm.has_hidden,
      hidden_locked: cm.hidden_locked,
      cover: row.cover || null,
      tags: Array.isArray(tags) ? tags : [],
      is_pinned: !!row.is_pinned,
      is_essence: !!row.is_essence,
      is_locked: !!row.is_locked,
      views: row.views + 1,
      likes: row.likes,
      replies_count: row.replies_count,
      created_at: row.created_at,
      last_reply_at: row.last_reply_at || row.created_at,
      favorited: !!favRow,
      favorites_count: favCountRow?.c ?? 0,
      poll,
      board: {
        name: row.board_name, slug: row.board_slug, color: row.board_color, icon: row.board_icon,
        description: row.board_description || '',
        section: { name: row.section_name, slug: row.section_slug, color: row.section_color },
      },
      author: {
        username: row.author_username, color: row.author_color, role: row.author_role, bio: row.author_bio || '',
        signature: row.author_signature || '', stats: authorStats,
      },
      liked: !!liked,
    },
    replies: (repliesRes.results || []).map((r) => ({
      id: r.id,
      floor: r.floor,
      content: r.content,
      quote_username: r.quote_username || null,
      likes: r.likes,
      created_at: r.created_at,
      liked: !!r.liked,
      is_op: r.username === row.author_username,
      author: { username: r.username, color: r.color, role: r.role, signature: r.signature || '' },
    })),
  })
}

/* ------------------------------- 发布主题 ------------------------------- */

async function handleCreateThread(env, request, user) {
  const body = await readBody(request)
  const boardSlug = cleanLine(body.board || '', 40)
  const title = cleanLine(body.title || '', 80)
  const content = cleanText(body.content || '', 20000)
  const tags = normalizeTags(body.tags)

  let cover = null
  if (body.cover !== undefined && body.cover !== null && String(body.cover).trim()) {
    const c = cleanLine(body.cover, 500)
    if (!isValidHttpUrl(c)) return fail('封面图地址需要以 http:// 或 https:// 开头')
    cover = c
  }

  if (!boardSlug) return fail('请选择要发布到的版块')
  if (title.length < 4) return fail('标题至少需要 4 个字')
  if (content.length < 2) return fail('正文内容不能为空')

  // 投票（可选）：{ multi: boolean, options: string[] }
  let pollInput = null
  if (body.poll && typeof body.poll === 'object') {
    const rawOpts = Array.isArray(body.poll.options) ? body.poll.options : []
    const opts = rawOpts.map((o) => cleanLine(typeof o === 'string' ? o : '', 40)).filter(Boolean)
    if (opts.length || body.poll.multi) {
      if (opts.length < 2) return fail('投票至少需要 2 个有效选项')
      if (opts.length > 8) return fail('投票最多支持 8 个选项')
      if (new Set(opts).size !== opts.length) return fail('投票选项不能重复')
      pollInput = { is_multi: body.poll.multi ? 1 : 0, options: opts }
    }
  }

  const board = await env.DB.prepare('SELECT id FROM boards WHERE slug = ?').bind(boardSlug).first()
  if (!board) return fail('所选版块不存在')

  const now = Math.floor(Date.now() / 1000)
  const res = await env.DB.prepare(
    'INSERT INTO threads (board_id, user_id, title, content, cover, tags, created_at, last_reply_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(board.id, user.id, title, content, cover, JSON.stringify(tags), now, now)
    .run()
  const id = res.meta.last_row_id

  const followUps = []
  if (pollInput) {
    followUps.push(env.DB.prepare('INSERT INTO polls (thread_id, is_multi, created_at) VALUES (?, ?, ?)').bind(id, pollInput.is_multi, now))
    pollInput.options.forEach((text, i) => {
      followUps.push(env.DB.prepare('INSERT INTO poll_options (thread_id, text, sort) VALUES (?, ?, ?)').bind(id, text, i + 1))
    })
  }
  for (const t of tags) {
    followUps.push(env.DB.prepare('INSERT OR IGNORE INTO thread_tags (thread_id, tag) VALUES (?, ?)').bind(id, t))
  }
  if (followUps.length) await env.DB.batch(followUps)
  return json({ ok: true, id }, 201)
}

/* ------------------------------- 管理员操作 ------------------------------- */

async function handlePatchThread(env, request, id, user) {
  if (!user || user.role !== 'admin') return fail('仅管理员可以执行该操作', 403)
  const row = await env.DB.prepare('SELECT id, is_pinned, is_essence, is_locked FROM threads WHERE id = ?').bind(id).first()
  if (!row) return fail('主题不存在或已被删除', 404)
  const body = await readBody(request)
  const next = {
    is_pinned: body.is_pinned === undefined ? row.is_pinned : body.is_pinned ? 1 : 0,
    is_essence: body.is_essence === undefined ? row.is_essence : body.is_essence ? 1 : 0,
    is_locked: body.is_locked === undefined ? row.is_locked : body.is_locked ? 1 : 0,
  }
  await env.DB.prepare('UPDATE threads SET is_pinned = ?, is_essence = ?, is_locked = ? WHERE id = ?')
    .bind(next.is_pinned, next.is_essence, next.is_locked, id)
    .run()
  return json({ ok: true, flags: { is_pinned: !!next.is_pinned, is_essence: !!next.is_essence, is_locked: !!next.is_locked } })
}

async function handleDeleteThread(env, id, user) {
  const row = await env.DB.prepare('SELECT id, user_id FROM threads WHERE id = ?').bind(id).first()
  if (!row) return fail('主题不存在或已被删除', 404)
  if (row.user_id !== user.id && user.role !== 'admin') return fail('你无权删除这篇主题', 403)
  await env.DB.batch([
    env.DB.prepare("DELETE FROM likes WHERE (target_type = 'thread' AND target_id = ?) OR (target_type = 'reply' AND target_id IN (SELECT id FROM replies WHERE thread_id = ?))").bind(id, id),
    env.DB.prepare('DELETE FROM favorites WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM poll_votes WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM poll_options WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM polls WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM thread_tags WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM replies WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM threads WHERE id = ?').bind(id),
  ])
  return json({ ok: true })
}

/* ------------------------------- 管理后台（仅管理员） ------------------------------- */

async function handleAdminOverview(env) {
  const today = startOfTodayCST()
  const weekStart = today - 6 * 86400
  const now = Math.floor(Date.now() / 1000)
  const [statsRow, recentThreadsRes, recentUsersRes, recentRepliesRes, threadTrendRes, replyTrendRes] = await Promise.all([
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM threads) AS threads,
              (SELECT COUNT(*) FROM replies) AS replies,
              (SELECT COUNT(*) FROM users) AS users,
              (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admins,
              (SELECT COUNT(*) FROM likes) AS likes,
              (SELECT COUNT(*) FROM threads WHERE created_at >= ?) AS today_threads,
              (SELECT COUNT(*) FROM replies WHERE created_at >= ?) AS today_replies,
              (SELECT COUNT(*) FROM users WHERE created_at >= ?) AS today_users,
              (SELECT COUNT(*) FROM threads WHERE is_pinned = 1) AS pinned_threads,
              (SELECT COUNT(*) FROM threads WHERE is_essence = 1) AS essence_threads,
              (SELECT COUNT(*) FROM threads WHERE is_locked = 1) AS locked_threads,
              (SELECT COUNT(*) FROM threads WHERE replies_count = 0) AS zero_reply_threads,
              (SELECT COUNT(*) FROM users WHERE banned_until < 0 OR banned_until > ?) AS banned_users`
    )
      .bind(today, today, today, now)
      .first(),
    env.DB.prepare(
      `SELECT t.id, t.title, t.is_pinned, t.is_essence, t.is_locked, t.replies_count, t.created_at,
              b.name AS board_name, b.color AS board_color, u.username AS author_username, u.color AS author_color
       FROM threads t JOIN boards b ON b.id = t.board_id JOIN users u ON u.id = t.user_id
       ORDER BY t.created_at DESC, t.id DESC LIMIT 6`
    ).all(),
    env.DB.prepare(
      `SELECT u.id, u.username, u.role, u.color, u.created_at,
              (SELECT COUNT(*) FROM threads t WHERE t.user_id = u.id) AS threads,
              (SELECT COUNT(*) FROM replies r WHERE r.user_id = u.id) AS replies
       FROM users u ORDER BY u.created_at DESC, u.id DESC LIMIT 6`
    ).all(),
    env.DB.prepare(
      `SELECT r.id, r.content, r.created_at, r.thread_id, r.floor, u.username, u.color, t.title AS thread_title
       FROM replies r JOIN users u ON u.id = r.user_id JOIN threads t ON t.id = r.thread_id
       ORDER BY r.created_at DESC, r.id DESC LIMIT 6`
    ).all(),
    env.DB.prepare(
      "SELECT date(created_at + 28800, 'unixepoch') AS d, COUNT(*) AS c FROM threads WHERE created_at >= ? GROUP BY d"
    )
      .bind(weekStart)
      .all(),
    env.DB.prepare(
      "SELECT date(created_at + 28800, 'unixepoch') AS d, COUNT(*) AS c FROM replies WHERE created_at >= ? GROUP BY d"
    )
      .bind(weekStart)
      .all(),
  ])

  // 近 7 天（含今天）每天的主题与回复数，缺失的日期补 0
  const trendMap = new Map()
  for (let i = 0; i < 7; i++) {
    const dayStart = weekStart + i * 86400
    const key = cstDateKey(dayStart)
    const weekday = '日一二三四五六'[new Date((dayStart + 8 * 3600) * 1000).getUTCDay()]
    trendMap.set(key, {
      date: key.slice(5),
      full: key,
      weekday: `周${weekday}`,
      threads: 0,
      replies: 0,
      isToday: dayStart === today,
    })
  }
  for (const row of threadTrendRes.results || []) {
    const day = trendMap.get(row.d)
    if (day) day.threads = row.c
  }
  for (const row of replyTrendRes.results || []) {
    const day = trendMap.get(row.d)
    if (day) day.replies = row.c
  }

  return json({
    stats: {
      threads: statsRow?.threads ?? 0,
      replies: statsRow?.replies ?? 0,
      users: statsRow?.users ?? 0,
      admins: statsRow?.admins ?? 0,
      likes: statsRow?.likes ?? 0,
      todayThreads: statsRow?.today_threads ?? 0,
      todayReplies: statsRow?.today_replies ?? 0,
      todayUsers: statsRow?.today_users ?? 0,
      pinnedThreads: statsRow?.pinned_threads ?? 0,
      essenceThreads: statsRow?.essence_threads ?? 0,
      lockedThreads: statsRow?.locked_threads ?? 0,
      zeroReplyThreads: statsRow?.zero_reply_threads ?? 0,
      bannedUsers: statsRow?.banned_users ?? 0,
    },
    trend: [...trendMap.values()],
    recentThreads: (recentThreadsRes.results || []).map((r) => ({
      id: r.id, title: r.title, is_pinned: !!r.is_pinned, is_essence: !!r.is_essence, is_locked: !!r.is_locked,
      replies_count: r.replies_count, created_at: r.created_at, board_name: r.board_name, board_color: r.board_color,
      author: { username: r.author_username, color: r.author_color },
    })),
    recentUsers: (recentUsersRes.results || []).map((u) => ({
      id: u.id, username: u.username, role: u.role, color: u.color, created_at: u.created_at,
      threads: u.threads, replies: u.replies,
    })),
    recentReplies: (recentRepliesRes.results || []).map((r) => ({
      id: r.id, thread_id: r.thread_id, thread_title: r.thread_title, floor: r.floor,
      excerpt: cleanText(r.content, 80), created_at: r.created_at, author: { username: r.username, color: r.color },
    })),
  })
}

async function handleAdminThreads(env, url) {
  const p = url.searchParams
  const page = pageParam(p.get('page'))
  const limit = 15
  const q = cleanLine(p.get('q') || '', 40)
  const filter = ['pinned', 'essence', 'locked', 'zero'].includes(p.get('filter')) ? p.get('filter') : ''
  const searchConds = []
  const searchBinds = []
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (m) => '\\' + m)}%`
    searchConds.push("(t.title LIKE ? ESCAPE '\\' OR u.username LIKE ? ESCAPE '\\')")
    searchBinds.push(like, like)
  }
  const filterSql =
    { pinned: 't.is_pinned = 1', essence: 't.is_essence = 1', locked: 't.is_locked = 1', zero: 't.replies_count = 0' }[filter] || ''
  const conds = [...searchConds]
  if (filterSql) conds.push(filterSql)
  const whereSql = conds.length ? `WHERE ${conds.join(' AND ')}` : ''
  const baseWhereSql = searchConds.length ? `WHERE ${searchConds.join(' AND ')}` : ''
  const from = 'FROM threads t JOIN boards b ON b.id = t.board_id JOIN users u ON u.id = t.user_id'
  const fromForCount = 'FROM threads t JOIN users u ON u.id = t.user_id'
  // 先用一次轻量计数拿到总数，避免越界分页导致列表为空
  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS c ${from} ${whereSql}`).bind(...searchBinds).first()
  const total = totalRow?.c ?? 0
  const pages = Math.max(1, Math.ceil(total / limit))
  const safePage = Math.min(page, pages)

  const [countsRow, listRes] = await Promise.all([
    env.DB.prepare(
      `SELECT COUNT(*) AS all_count,
              COALESCE(SUM(CASE WHEN t.is_pinned = 1 THEN 1 ELSE 0 END), 0) AS pinned,
              COALESCE(SUM(CASE WHEN t.is_essence = 1 THEN 1 ELSE 0 END), 0) AS essence,
              COALESCE(SUM(CASE WHEN t.is_locked = 1 THEN 1 ELSE 0 END), 0) AS locked,
              COALESCE(SUM(CASE WHEN t.replies_count = 0 THEN 1 ELSE 0 END), 0) AS zero
       ${fromForCount} ${baseWhereSql}`
    )
      .bind(...searchBinds)
      .first(),
    env.DB.prepare(
      `SELECT t.id, t.title, t.is_pinned, t.is_essence, t.is_locked, t.views, t.likes, t.replies_count, t.created_at,
              b.name AS board_name, b.slug AS board_slug, b.color AS board_color,
              u.username AS author_username, u.color AS author_color
       ${from} ${whereSql} ORDER BY t.created_at DESC, t.id DESC LIMIT ? OFFSET ?`
    )
      .bind(...searchBinds, limit, (safePage - 1) * limit)
      .all(),
  ])
  const rows = listRes.results || []

  return json({
    items: rows.map((r) => ({
      id: r.id, title: r.title, is_pinned: !!r.is_pinned, is_essence: !!r.is_essence, is_locked: !!r.is_locked,
      views: r.views, likes: r.likes, replies_count: r.replies_count, created_at: r.created_at,
      board: { name: r.board_name, slug: r.board_slug, color: r.board_color },
      author: { username: r.author_username, color: r.author_color },
    })),
    counts: {
      all: countsRow?.all_count ?? 0,
      pinned: countsRow?.pinned ?? 0,
      essence: countsRow?.essence ?? 0,
      locked: countsRow?.locked ?? 0,
      zero: countsRow?.zero ?? 0,
    },
    filter,
    page: safePage,
    pages,
    total,
    pageSize: limit,
  })
}

// 主题批量操作：置顶 / 加精 / 锁定及其取消，以及批量删除
async function handleAdminBatchThreads(env, request) {
  const body = await readBody(request)
  const raw = Array.isArray(body.ids) ? body.ids : []
  const ids = [...new Set(raw.map((n) => parseInt(n, 10)).filter((n) => Number.isInteger(n) && n > 0 && n < 1e10))].slice(0, 50)
  if (!ids.length) return fail('请先选择要操作的主题')
  const action = String(body.action || '')
  const ph = ids.map(() => '?').join(',')
  const flagAction = {
    pin: ['is_pinned', 1],
    unpin: ['is_pinned', 0],
    essence: ['is_essence', 1],
    unessence: ['is_essence', 0],
    lock: ['is_locked', 1],
    unlock: ['is_locked', 0],
  }[action]

  if (flagAction) {
    const [col, val] = flagAction
    const res = await env.DB.prepare(`UPDATE threads SET ${col} = ? WHERE id IN (${ph})`).bind(val, ...ids).run()
    return json({ ok: true, action, affected: res.meta?.changes ?? 0 })
  }
  if (action === 'delete') {
    const existing = await env.DB.prepare(`SELECT COUNT(*) AS c FROM threads WHERE id IN (${ph})`).bind(...ids).first()
    await env.DB.batch([
      env.DB.prepare(
        `DELETE FROM likes WHERE (target_type = 'thread' AND target_id IN (${ph}))
           OR (target_type = 'reply' AND target_id IN (SELECT id FROM replies WHERE thread_id IN (${ph})))`
      ).bind(...ids, ...ids),
      env.DB.prepare(`DELETE FROM favorites WHERE thread_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`DELETE FROM poll_votes WHERE thread_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`DELETE FROM poll_options WHERE thread_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`DELETE FROM polls WHERE thread_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`DELETE FROM thread_tags WHERE thread_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`DELETE FROM replies WHERE thread_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`DELETE FROM threads WHERE id IN (${ph})`).bind(...ids),
    ])
    return json({ ok: true, action, affected: existing?.c ?? 0 })
  }
  return fail('不支持的操作类型')
}

async function handleAdminReplies(env, url) {
  const p = url.searchParams
  const page = pageParam(p.get('page'))
  const limit = 15
  const q = cleanLine(p.get('q') || '', 40)
  const where = []
  const binds = []
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (m) => '\\' + m)}%`
    where.push("(r.content LIKE ? ESCAPE '\\' OR t.title LIKE ? ESCAPE '\\' OR u.username LIKE ? ESCAPE '\\')")
    binds.push(like, like, like)
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
  const from = 'FROM replies r JOIN threads t ON t.id = r.thread_id JOIN users u ON u.id = r.user_id'
  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS c ${from} ${whereSql}`).bind(...binds).first()
  const total = totalRow?.c ?? 0
  const pages = Math.max(1, Math.ceil(total / limit))
  const safePage = Math.min(page, pages)
  const listRes = await env.DB.prepare(
    `SELECT r.id, r.thread_id, r.floor, r.content, r.likes, r.quote_username, r.created_at,
            t.title AS thread_title, u.username AS author_username, u.color AS author_color, u.role AS author_role
     ${from} ${whereSql} ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?`
  )
    .bind(...binds, limit, (safePage - 1) * limit)
    .all()

  return json({
    items: (listRes.results || []).map((r) => ({
      id: r.id,
      floor: r.floor,
      excerpt: cleanText(r.content, 140),
      quote_username: r.quote_username || null,
      likes: r.likes,
      created_at: r.created_at,
      thread: { id: r.thread_id, title: r.thread_title },
      author: { username: r.author_username, color: r.author_color, role: r.author_role },
    })),
    page: safePage,
    pages,
    total,
    pageSize: limit,
  })
}

async function handleAdminUsers(env, url) {
  const p = url.searchParams
  const page = pageParam(p.get('page'))
  const limit = 12
  const now = Math.floor(Date.now() / 1000)
  const q = cleanLine(p.get('q') || '', 24)
  const filter = p.get('filter') === 'banned' ? 'banned' : ''
  const role = !filter && ['admin', 'user'].includes(p.get('role')) ? p.get('role') : ''
  const searchConds = []
  const searchBinds = []
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (m) => '\\' + m)}%`
    searchConds.push("u.username LIKE ? ESCAPE '\\'")
    searchBinds.push(like)
  }
  const conds = [...searchConds]
  const binds = [...searchBinds]
  if (filter === 'banned') {
    conds.push('(u.banned_until < 0 OR u.banned_until > ?)')
    binds.push(now)
  } else if (role) {
    conds.push('u.role = ?')
    binds.push(role)
  }
  const whereSql = conds.length ? `WHERE ${conds.join(' AND ')}` : ''
  const baseWhereSql = searchConds.length ? `WHERE ${searchConds.join(' AND ')}` : ''

  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS c FROM users u ${whereSql}`).bind(...binds).first()
  const total = totalRow?.c ?? 0
  const pages = Math.max(1, Math.ceil(total / limit))
  const safePage = Math.min(page, pages)

  const [countsRow, listRes] = await Promise.all([
    env.DB.prepare(
      `SELECT COUNT(*) AS all_count,
              COALESCE(SUM(CASE WHEN u.role = 'admin' THEN 1 ELSE 0 END), 0) AS admins,
              COALESCE(SUM(CASE WHEN u.role = 'user' THEN 1 ELSE 0 END), 0) AS users,
              COALESCE(SUM(CASE WHEN u.banned_until < 0 OR u.banned_until > ? THEN 1 ELSE 0 END), 0) AS banned
       FROM users u ${baseWhereSql}`
    )
      .bind(now, ...searchBinds)
      .first(),
    env.DB.prepare(
      `SELECT u.id, u.username, u.role, u.color, u.bio, u.signature, u.banned_until, u.ban_reason,
              u.created_at, u.last_seen_at,
              (SELECT COUNT(*) FROM threads t WHERE t.user_id = u.id) AS threads,
              (SELECT COUNT(*) FROM replies r WHERE r.user_id = u.id) AS replies
       FROM users u ${whereSql} ORDER BY u.id ASC LIMIT ? OFFSET ?`
    )
      .bind(...binds, limit, (safePage - 1) * limit)
      .all(),
  ])

  return json({
    items: (listRes.results || []).map((u) => {
      const banned = isBanActive(u.banned_until, now)
      return {
        id: u.id, username: u.username, role: u.role, color: u.color, bio: u.bio || '', signature: u.signature || '',
        created_at: u.created_at, last_seen_at: u.last_seen_at || u.created_at,
        threads: u.threads, replies: u.replies,
        banned,
        banned_until: banned ? u.banned_until : 0,
        ban_reason: banned ? u.ban_reason || '' : '',
      }
    }),
    counts: {
      all: countsRow?.all_count ?? 0,
      admins: countsRow?.admins ?? 0,
      users: countsRow?.users ?? 0,
      banned: countsRow?.banned ?? 0,
    },
    role,
    filter,
    page: safePage,
    pages,
    total,
    pageSize: limit,
  })
}

// 管理员封禁用户：days = 0 表示永久，否则为封禁天数；封禁同时清空该用户的全部会话
async function handleAdminBan(env, request, id, actor) {
  const body = await readBody(request)
  const days = body.days === undefined ? 7 : parseInt(body.days, 10)
  if (!Number.isInteger(days) || days < 0 || days > 3650) return fail('封禁时长不正确')
  const reason = cleanLine(body.reason || '', 80) || '违反社区规则'
  const target = await env.DB.prepare('SELECT id, username, role FROM users WHERE id = ?').bind(id).first()
  if (!target) return fail('用户不存在', 404)
  if (target.id === actor.id) return fail('不能封禁自己的账号', 400)
  if (target.role === 'admin') return fail('不能封禁管理员账号，请先取消其管理员身份', 400)
  const now = Math.floor(Date.now() / 1000)
  const until = days === 0 ? -1 : now + days * 86400
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET banned_until = ?, ban_reason = ? WHERE id = ?').bind(until, reason, id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id),
  ])
  return json({ ok: true, user: { id: target.id, username: target.username, banned_until: until, ban_reason: reason } })
}

async function handleAdminUnban(env, id) {
  const target = await env.DB.prepare('SELECT id, username FROM users WHERE id = ?').bind(id).first()
  if (!target) return fail('用户不存在', 404)
  await env.DB.prepare("UPDATE users SET banned_until = 0, ban_reason = '' WHERE id = ?").bind(id).run()
  return json({ ok: true, user: { id: target.id, username: target.username, banned_until: 0, ban_reason: '' } })
}

// 管理员重置用户密码：写入新哈希并清空该用户全部登录会话
async function handleAdminResetPassword(env, request, id) {
  const body = await readBody(request)
  const password = typeof body.password === 'string' ? body.password : ''
  if (password.length < 6 || password.length > 72) return fail('密码长度需在 6-72 位之间')
  const target = await env.DB.prepare('SELECT id, username FROM users WHERE id = ?').bind(id).first()
  if (!target) return fail('用户不存在', 404)
  const hash = await hashPassword(password)
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(hash, id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id),
  ])
  return json({ ok: true, user: { id: target.id, username: target.username } })
}

async function handleAdminUpdateUser(env, request, id, actor) {
  const body = await readBody(request)
  const role = body.role === 'admin' ? 'admin' : body.role === 'user' ? 'user' : null
  if (!role) return fail('角色参数不正确')
  const target = await env.DB.prepare('SELECT id, username, role FROM users WHERE id = ?').bind(id).first()
  if (!target) return fail('用户不存在', 404)
  if (target.id === actor.id && role !== 'admin') return fail('不能取消自己的管理员身份', 400)
  if (target.role === 'admin' && role === 'user') {
    const c = await env.DB.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'").first()
    if ((c?.c ?? 0) <= 1) return fail('至少需要保留一名管理员', 400)
  }
  if (target.role !== role) {
    await env.DB.prepare('UPDATE users SET role = ? WHERE id = ?').bind(role, id).run()
  }
  return json({ ok: true, user: { id: target.id, username: target.username, role } })
}

async function handleAdminDeleteUser(env, id, actor) {
  const target = await env.DB.prepare('SELECT id, username, role FROM users WHERE id = ?').bind(id).first()
  if (!target) return fail('用户不存在', 404)
  if (target.id === actor.id) return fail('不能删除自己的账号', 400)
  if (target.role === 'admin') {
    const c = await env.DB.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'").first()
    if ((c?.c ?? 0) <= 1) return fail('至少需要保留一名管理员', 400)
  }

  const ownIds = ((await env.DB.prepare('SELECT id FROM threads WHERE user_id = ?').bind(id).all()).results || []).map((r) => r.id)
  const affectedIds = ((await env.DB.prepare('SELECT DISTINCT thread_id FROM replies WHERE user_id = ?').bind(id).all()).results || [])
    .map((r) => r.thread_id)
    .filter((tid) => !ownIds.includes(tid))
  const ownPh = ownIds.map(() => '?').join(',')

  const stmts = [
    env.DB.prepare('DELETE FROM favorites WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM follows WHERE follower_id = ? OR followee_id = ?').bind(id, id),
    env.DB.prepare('DELETE FROM poll_votes WHERE user_id = ?').bind(id),
  ]
  if (ownIds.length) {
    stmts.push(env.DB.prepare(`DELETE FROM favorites WHERE thread_id IN (${ownPh})`).bind(...ownIds))
    stmts.push(env.DB.prepare(`DELETE FROM poll_votes WHERE thread_id IN (${ownPh})`).bind(...ownIds))
    stmts.push(env.DB.prepare(`DELETE FROM poll_options WHERE thread_id IN (${ownPh})`).bind(...ownIds))
    stmts.push(env.DB.prepare(`DELETE FROM polls WHERE thread_id IN (${ownPh})`).bind(...ownIds))
  }
  stmts.push(
    env.DB.prepare('DELETE FROM likes WHERE user_id = ?').bind(id),
    env.DB.prepare(
      `DELETE FROM likes WHERE target_type = 'reply'
       AND target_id IN (SELECT id FROM replies WHERE user_id = ?${ownIds.length ? ` OR thread_id IN (${ownPh})` : ''})`
    ).bind(id, ...ownIds),
  )
  if (ownIds.length) {
    stmts.push(env.DB.prepare(`DELETE FROM likes WHERE target_type = 'thread' AND target_id IN (${ownPh})`).bind(...ownIds))
    stmts.push(env.DB.prepare(`DELETE FROM thread_tags WHERE thread_id IN (${ownPh})`).bind(...ownIds))
  }
  stmts.push(env.DB.prepare('DELETE FROM replies WHERE user_id = ?').bind(id))
  if (ownIds.length) {
    stmts.push(env.DB.prepare(`DELETE FROM replies WHERE thread_id IN (${ownPh})`).bind(...ownIds))
    stmts.push(env.DB.prepare(`DELETE FROM threads WHERE id IN (${ownPh})`).bind(...ownIds))
  }
  stmts.push(env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id))
  stmts.push(env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id))
  await env.DB.batch(stmts)

  // 该用户在其他主题下的回复被移除后，重排剩余楼层并校正回复数
  for (const tid of affectedIds) {
    const rows = (await env.DB.prepare('SELECT id FROM replies WHERE thread_id = ? ORDER BY floor ASC, id ASC').bind(tid).all()).results || []
    const ops = rows.map((r, i) => env.DB.prepare('UPDATE replies SET floor = ? WHERE id = ?').bind(i + 1, r.id))
    ops.push(env.DB.prepare('UPDATE threads SET replies_count = ? WHERE id = ?').bind(rows.length, tid))
    await env.DB.batch(ops)
  }

  return json({ ok: true, deletedThreads: ownIds.length })
}

/* ------------------------------- 回复 ------------------------------- */

async function handleCreateReply(env, request, id, user) {
  const body = await readBody(request)
  const content = cleanText(body.content || '', 10000)
  const quote = cleanLine(body.quote || '', 16) || null
  if (content.length < 2) return fail('回复内容不能为空')

  const thread = await env.DB.prepare('SELECT id, is_locked, replies_count FROM threads WHERE id = ?').bind(id).first()
  if (!thread) return fail('主题不存在或已被删除', 404)
  if (thread.is_locked) return fail('该主题已锁定，暂时无法回复', 403)

  const now = Math.floor(Date.now() / 1000)
  const floor = thread.replies_count + 1
  const res = await env.DB.prepare(
    'INSERT INTO replies (thread_id, user_id, content, quote_username, floor, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  )
    .bind(id, user.id, content, quote, floor, now)
    .run()
  await env.DB.prepare('UPDATE threads SET replies_count = replies_count + 1, last_reply_at = ? WHERE id = ?')
    .bind(now, id)
    .run()

  return json(
    {
      ok: true,
      reply: {
        id: res.meta.last_row_id,
        floor,
        content,
        quote_username: quote,
        likes: 0,
        created_at: now,
        liked: false,
        is_op: false,
        author: { username: user.username, color: user.color, role: user.role, signature: user.signature || '' },
      },
    },
    201
  )
}

async function handleDeleteReply(env, id, user) {
  const row = await env.DB.prepare('SELECT id, thread_id, user_id, floor FROM replies WHERE id = ?').bind(id).first()
  if (!row) return fail('回复不存在或已被删除', 404)
  if (row.user_id !== user.id && user.role !== 'admin') return fail('你无权删除这条回复', 403)
  await env.DB.batch([
    env.DB.prepare("DELETE FROM likes WHERE target_type = 'reply' AND target_id = ?").bind(id),
    env.DB.prepare('DELETE FROM replies WHERE id = ?').bind(id),
    env.DB.prepare('UPDATE replies SET floor = floor - 1 WHERE thread_id = ? AND floor > ?').bind(row.thread_id, row.floor),
    env.DB.prepare('UPDATE threads SET replies_count = MAX(replies_count - 1, 0) WHERE id = ?').bind(row.thread_id),
  ])
  return json({ ok: true, thread_id: row.thread_id })
}

/* ------------------------------- 点赞 ------------------------------- */

async function toggleLike(env, user, type, id) {
  const table = type === 'thread' ? 'threads' : 'replies'
  const target = await env.DB.prepare(`SELECT id FROM ${table} WHERE id = ?`).bind(id).first()
  if (!target) return fail('内容不存在或已被删除', 404)

  const existing = await env.DB.prepare('SELECT 1 AS x FROM likes WHERE user_id = ? AND target_type = ? AND target_id = ?')
    .bind(user.id, type, id)
    .first()
  let liked
  if (existing) {
    await env.DB.prepare('DELETE FROM likes WHERE user_id = ? AND target_type = ? AND target_id = ?').bind(user.id, type, id).run()
    await env.DB.prepare(`UPDATE ${table} SET likes = MAX(likes - 1, 0) WHERE id = ?`).bind(id).run()
    liked = false
  } else {
    await env.DB.prepare('INSERT OR IGNORE INTO likes (user_id, target_type, target_id, created_at) VALUES (?, ?, ?, ?)')
      .bind(user.id, type, id, Math.floor(Date.now() / 1000))
      .run()
    await env.DB.prepare(`UPDATE ${table} SET likes = likes + 1 WHERE id = ?`).bind(id).run()
    liked = true
  }
  const fresh = await env.DB.prepare(`SELECT likes FROM ${table} WHERE id = ?`).bind(id).first()
  return json({ liked, likes: fresh?.likes ?? 0 })
}

/* ------------------------------- 收藏 / 投票 / 关注 ------------------------------- */

async function toggleFavorite(env, user, id) {
  const target = await env.DB.prepare('SELECT id FROM threads WHERE id = ?').bind(id).first()
  if (!target) return fail('主题不存在或已被删除', 404)
  const existing = await env.DB.prepare('SELECT 1 AS x FROM favorites WHERE user_id = ? AND thread_id = ?').bind(user.id, id).first()
  let favorited
  if (existing) {
    await env.DB.prepare('DELETE FROM favorites WHERE user_id = ? AND thread_id = ?').bind(user.id, id).run()
    favorited = false
  } else {
    await env.DB.prepare('INSERT OR IGNORE INTO favorites (user_id, thread_id, created_at) VALUES (?, ?, ?)')
      .bind(user.id, id, Math.floor(Date.now() / 1000))
      .run()
    favorited = true
  }
  const fresh = await env.DB.prepare('SELECT COUNT(*) AS c FROM favorites WHERE thread_id = ?').bind(id).first()
  return json({ favorited, favorites_count: fresh?.c ?? 0 })
}

async function handleVote(env, request, id, user) {
  const thread = await env.DB.prepare('SELECT id, is_locked FROM threads WHERE id = ?').bind(id).first()
  if (!thread) return fail('主题不存在或已被删除', 404)
  const poll = await env.DB.prepare('SELECT is_multi FROM polls WHERE thread_id = ?').bind(id).first()
  if (!poll) return fail('这篇主题没有投票', 404)
  if (thread.is_locked) return fail('该主题已锁定，无法参与投票', 403)

  const body = await readBody(request)
  const raw = Array.isArray(body.option_ids) ? body.option_ids : body.option_id !== undefined ? [body.option_id] : []
  const ids = [...new Set(raw.map((n) => parseInt(n, 10)).filter((n) => Number.isInteger(n) && n > 0))]
  const optRes = await env.DB.prepare('SELECT id FROM poll_options WHERE thread_id = ?').bind(id).all()
  const valid = new Set((optRes.results || []).map((r) => r.id))
  if (!ids.length) return fail('请先选择一个选项')
  if (ids.some((x) => !valid.has(x))) return fail('投票选项无效')
  if (!poll.is_multi && ids.length !== 1) return fail('该投票为单选，只能选择一个选项')
  if (poll.is_multi && ids.length > valid.size) return fail('所选项超出投票范围')

  const now = Math.floor(Date.now() / 1000)
  const stmts = [env.DB.prepare('DELETE FROM poll_votes WHERE thread_id = ? AND user_id = ?').bind(id, user.id)]
  for (const oid of ids) {
    stmts.push(env.DB.prepare('INSERT INTO poll_votes (thread_id, option_id, user_id, created_at) VALUES (?, ?, ?, ?)').bind(id, oid, user.id, now))
  }
  await env.DB.batch(stmts)
  return json({ ok: true, poll: await getPoll(env, id, user.id) })
}

async function toggleFollow(env, viewer, username) {
  const target = await env.DB.prepare('SELECT id, username FROM users WHERE username = ?').bind(username).first()
  if (!target) return fail('用户不存在', 404)
  if (target.id === viewer.id) return fail('不能关注自己', 400)
  const existing = await env.DB.prepare('SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ?').bind(viewer.id, target.id).first()
  let following
  if (existing) {
    await env.DB.prepare('DELETE FROM follows WHERE follower_id = ? AND followee_id = ?').bind(viewer.id, target.id).run()
    following = false
  } else {
    await env.DB.prepare('INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (?, ?, ?)')
      .bind(viewer.id, target.id, Math.floor(Date.now() / 1000))
      .run()
    following = true
  }
  const fresh = await env.DB.prepare('SELECT COUNT(*) AS c FROM follows WHERE followee_id = ?').bind(target.id).first()
  return json({ following, followers: fresh?.c ?? 0 })
}

// 我收藏的主题（仅登录用户可见自己的收藏）
async function handleMyFavorites(env, url, user) {
  const page = pageParam(url.searchParams.get('page'))
  const limit = 12
  const totalRow = await env.DB.prepare('SELECT COUNT(*) AS c FROM favorites WHERE user_id = ?').bind(user.id).first()
  const total = totalRow?.c ?? 0
  const pages = Math.max(1, Math.ceil(total / limit))
  const safePage = Math.min(page, pages)
  const listRes = await env.DB.prepare(
    `${THREAD_LIST_SELECT}
     JOIN favorites f ON f.thread_id = t.id
     WHERE f.user_id = ?
     ORDER BY f.created_at DESC, t.id DESC
     LIMIT ? OFFSET ?`
  )
    .bind(user.id, limit, (safePage - 1) * limit)
    .all()
  return json({
    items: (listRes.results || []).map(rowToListItem),
    page: safePage,
    pages,
    total,
    pageSize: limit,
  })
}

/* ------------------------------- 用户主页 ------------------------------- */

async function handleGetUser(env, request, username) {
  const now = Math.floor(Date.now() / 1000)
  const u = await env.DB.prepare('SELECT id, username, role, color, bio, signature, banned_until, ban_reason, created_at FROM users WHERE username = ?')
    .bind(username)
    .first()
  if (!u) return fail('用户不存在', 404)
  const viewer = await getSessionUser(env, request)
  const banned = isBanActive(u.banned_until, now)

  const [statsRow, threadsRes, repliesRes, followRow] = await Promise.all([
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM threads WHERE user_id = ?) AS threads,
              (SELECT COUNT(*) FROM replies WHERE user_id = ?) AS replies,
              (SELECT COALESCE(SUM(likes), 0) FROM threads WHERE user_id = ?) + (SELECT COALESCE(SUM(likes), 0) FROM replies WHERE user_id = ?) AS likes,
              (SELECT COUNT(*) FROM follows WHERE followee_id = ?) AS followers,
              (SELECT COUNT(*) FROM follows WHERE follower_id = ?) AS following`
    )
      .bind(u.id, u.id, u.id, u.id, u.id, u.id)
      .first(),
    env.DB.prepare(`${THREAD_LIST_SELECT} WHERE t.user_id = ? ORDER BY t.is_pinned DESC, t.created_at DESC LIMIT 12`).bind(u.id).all(),
    env.DB.prepare(
      `SELECT r.id, r.content, r.floor, r.created_at, r.thread_id, t.title AS thread_title
       FROM replies r JOIN threads t ON t.id = r.thread_id
       WHERE r.user_id = ? ORDER BY r.created_at DESC LIMIT 12`
    )
      .bind(u.id)
      .all(),
    viewer
      ? env.DB.prepare('SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ?').bind(viewer.id, u.id).first()
      : Promise.resolve(null),
  ])

  return json({
    user: {
      ...publicUser(u),
      stats: {
        threads: statsRow?.threads ?? 0,
        replies: statsRow?.replies ?? 0,
        likes: statsRow?.likes ?? 0,
        followers: statsRow?.followers ?? 0,
        following: statsRow?.following ?? 0,
      },
      following: !!followRow,
      banned,
      banned_until: banned ? u.banned_until : 0,
      ban_reason: banned ? u.ban_reason || '' : '',
    },
    threads: (threadsRes.results || []).map(rowToListItem),
    replies: (repliesRes.results || []).map((r) => ({
      id: r.id, content: r.content, floor: r.floor, created_at: r.created_at,
      thread_id: r.thread_id, thread_title: r.thread_title, excerpt: cleanText(r.content, 120),
    })),
  })
}

/* ------------------------------- 账号 ------------------------------- */

async function handleRegister(env, request) {
  const body = await readBody(request)
  const username = cleanLine(body.username || '', 16)
  const password = typeof body.password === 'string' ? body.password : ''
  if (!USERNAME_RE.test(username)) return fail('用户名需为 2-16 位中文、字母、数字或下划线')
  if (password.length < 6 || password.length > 72) return fail('密码长度需在 6-72 位之间')

  const exists = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(username).first()
  if (exists) return fail('这个用户名已经被使用了，换一个试试', 409)

  const now = Math.floor(Date.now() / 1000)
  let id
  try {
    const res = await env.DB.prepare(
      'INSERT INTO users (username, password_hash, bio, role, color, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(username, await hashPassword(password), '', 'user', pickColor(username), now, now)
      .run()
    id = res.meta.last_row_id
  } catch (err) {
    if (String(err && err.message).includes('UNIQUE')) return fail('这个用户名已经被使用了，换一个试试', 409)
    throw err
  }

  const cookie = await createSession(env, id, request)
  return json(
    { ok: true, user: { id, username, role: 'user', color: pickColor(username), bio: '', signature: '', created_at: now } },
    201,
    { 'set-cookie': cookie }
  )
}

async function handleLogin(env, request) {
  const body = await readBody(request)
  const username = cleanLine(body.username || '', 16)
  const password = typeof body.password === 'string' ? body.password : ''
  if (!username || !password) return fail('请输入用户名和密码')

  const row = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first()
  const ok = row ? await verifyPassword(password, row.password_hash) : false
  if (!ok) return fail('用户名或密码不正确', 401)
  if (isBanActive(row.banned_until)) {
    return fail(`${banText(row.banned_until, row.ban_reason)}，如有疑问请联系管理员。`, 403, {
      banned_until: row.banned_until,
      ban_reason: row.ban_reason || '',
    })
  }

  const cookie = await createSession(env, row.id, request)
  await env.DB.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').bind(Math.floor(Date.now() / 1000), row.id).run()
  return json({ ok: true, user: publicUser(row) }, 200, { 'set-cookie': cookie })
}

async function handleUpdateMe(env, request, user) {
  const body = await readBody(request)
  const next = { bio: user.bio || '', signature: user.signature || '' }
  let changed = false
  if (body.bio !== undefined) {
    next.bio = cleanLine(body.bio, 120)
    changed = true
  }
  if (body.signature !== undefined) {
    next.signature = cleanLine(body.signature, 80)
    changed = true
  }
  if (!changed) return fail('没有需要更新的内容')
  await env.DB.prepare('UPDATE users SET bio = ?, signature = ? WHERE id = ?').bind(next.bio, next.signature, user.id).run()
  return json({ ok: true, user: { ...user, bio: next.bio, signature: next.signature } })
}

/* ------------------------------- 路由入口 ------------------------------- */

export async function onRequest(context) {
  const { request, env } = context
  const url = new URL(request.url)
  const raw = context.params?.path
  const path = '/' + (Array.isArray(raw) ? raw.join('/') : raw || '').replace(/^\/+|\/+$/g, '')
  const method = request.method.toUpperCase()

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { allow: 'GET, POST, PATCH, DELETE, OPTIONS' } })
  }
  if (method !== 'GET' && method !== 'HEAD' && !isSameOrigin(request)) {
    return fail('请求来源校验失败', 403)
  }

  try {
    // ---- 管理后台（仅管理员） ----
    if (path === '/admin' || path.startsWith('/admin/')) {
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再操作', 401)
      if (user.role !== 'admin') return fail('仅管理员可以访问管理后台', 403)
      if (path === '/admin/overview' && method === 'GET') return await handleAdminOverview(env)
      if (path === '/admin/threads' && method === 'GET') return await handleAdminThreads(env, url)
      if (path === '/admin/threads/batch' && method === 'POST') return await handleAdminBatchThreads(env, request)
      if (path === '/admin/replies' && method === 'GET') return await handleAdminReplies(env, url)
      if (path === '/admin/users' && method === 'GET') return await handleAdminUsers(env, url)
      const pm = path.match(/^\/admin\/users\/(\d{1,10})\/password$/)
      if (pm) {
        if (method === 'POST') return await handleAdminResetPassword(env, request, parseInt(pm[1], 10))
        return fail('不支持的请求方法', 405)
      }
      const bm = path.match(/^\/admin\/users\/(\d{1,10})\/(ban|unban)$/)
      if (bm) {
        if (method !== 'POST') return fail('不支持的请求方法', 405)
        const uid = parseInt(bm[1], 10)
        return bm[2] === 'ban' ? await handleAdminBan(env, request, uid, user) : await handleAdminUnban(env, uid)
      }
      const am = path.match(/^\/admin\/users\/(\d{1,10})$/)
      if (am) {
        const id = parseInt(am[1], 10)
        if (method === 'PATCH') return await handleAdminUpdateUser(env, request, id, user)
        if (method === 'DELETE') return await handleAdminDeleteUser(env, id, user)
        return fail('不支持的请求方法', 405)
      }
      return fail('接口不存在', 404)
    }

    // ---- 公共只读 ----
    if (path === '/meta' && method === 'GET') return await handleMeta(env)
    if (path === '/threads' && method === 'GET') return await handleListThreads(env, url)
    if (path === '/threads' && method === 'POST') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再发布主题', 401)
      return await handleCreateThread(env, request, user)
    }

    let m = path.match(/^\/threads\/(\d{1,10})$/)
    if (m) {
      const id = parseInt(m[1], 10)
      if (method === 'GET') return await handleGetThread(env, request, id)
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再操作', 401)
      if (method === 'PATCH') return await handlePatchThread(env, request, id, user)
      if (method === 'DELETE') return await handleDeleteThread(env, id, user)
      return fail('不支持的请求方法', 405)
    }

    // ---- 我的收藏（需登录） ----
    if (path === '/me/favorites' && method === 'GET') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再操作', 401)
      return await handleMyFavorites(env, url, user)
    }

    m = path.match(/^\/threads\/(\d{1,10})\/like$/)
    if (m && method === 'POST') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('登录后才能点赞哦', 401)
      return await toggleLike(env, user, 'thread', parseInt(m[1], 10))
    }

    m = path.match(/^\/threads\/(\d{1,10})\/favorite$/)
    if (m && method === 'POST') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('登录后才能收藏主题', 401)
      return await toggleFavorite(env, user, parseInt(m[1], 10))
    }

    m = path.match(/^\/threads\/(\d{1,10})\/vote$/)
    if (m && method === 'POST') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('登录后才能参与投票', 401)
      return await handleVote(env, request, parseInt(m[1], 10), user)
    }

    m = path.match(/^\/threads\/(\d{1,10})\/replies$/)
    if (m && method === 'POST') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('登录后才能回复哦', 401)
      return await handleCreateReply(env, request, parseInt(m[1], 10), user)
    }

    m = path.match(/^\/replies\/(\d{1,10})\/like$/)
    if (m && method === 'POST') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('登录后才能点赞哦', 401)
      return await toggleLike(env, user, 'reply', parseInt(m[1], 10))
    }

    m = path.match(/^\/replies\/(\d{1,10})$/)
    if (m && method === 'DELETE') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再操作', 401)
      return await handleDeleteReply(env, parseInt(m[1], 10), user)
    }

    m = path.match(/^\/users\/([^/]{1,64})\/follow$/)
    if (m && method === 'POST') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('登录后才能关注用户', 401)
      return await toggleFollow(env, user, safeDecode(m[1]))
    }

    m = path.match(/^\/users\/([^/]{1,64})$/)
    if (m && method === 'GET') return await handleGetUser(env, request, safeDecode(m[1]))

    // ---- 账号 ----
    if (path === '/auth/register' && method === 'POST') return await handleRegister(env, request)
    if (path === '/auth/login' && method === 'POST') return await handleLogin(env, request)
    if (path === '/auth/logout' && method === 'POST') {
      const cookie = await destroySession(env, request)
      return json({ ok: true }, 200, { 'set-cookie': cookie })
    }
    if (path === '/auth/me' && method === 'GET') {
      const user = await getSessionUser(env, request)
      return json({ user: user ? publicUser(user) : null })
    }
    if (path === '/auth/me' && method === 'PATCH') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再操作', 401)
      return await handleUpdateMe(env, request, publicUser(user))
    }

    return fail('接口不存在', 404)
  } catch (err) {
    console.error('[api]', method, path, err && err.stack ? err.stack : err)
    return fail('服务器开小差了，请稍后再试', 500)
  }
}
