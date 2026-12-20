// 羡鱼社区 API —— Cloudflare Pages Functions 单入口路由
// 路由：/api/* 全部由此文件处理
import { json, fail, readBody, isSameOrigin } from '../_lib/http.js'
import { hashPassword, verifyPassword, createSession, getSessionUser, destroySession, isBanActive } from '../_lib/auth.js'
import {
  USERNAME_RE, pickColor, cleanText, cleanLine, normalizeTags, pageParam, isValidHttpUrl,
  rowToListItem, THREAD_LIST_SELECT, stripMarkdown, settingsFromRows, avatarUrlFor,
} from '../_lib/util.js'
import { hasObjectStore, isAvatarKey, makeAvatarKey, putAvatarObject, deleteAvatarObject } from '../_lib/storage.js'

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
    signature: u.signature || '', credits: u.credits ?? 0, created_at: u.created_at,
    avatar: avatarUrlFor(u),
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

/* ------------------------------- 资源下载辅助 ------------------------------- */

const RESOURCE_MODES = ['direct', 'credits', 'reply']
const RESOURCE_COST_MAX = 999

// 发帖时附带的资源信息：{ name, url, mode: direct|credits|reply, cost, note }
function parseResourceBody(input) {
  if (!input || typeof input !== 'object') return { error: '资源参数不正确' }
  const name = cleanLine(input.name || '', 60)
  if (!name) return { error: '请填写资源名称' }
  const url = cleanLine(input.url || '', 500)
  if (!isValidHttpUrl(url)) return { error: '下载地址需要以 http:// 或 https:// 开头' }
  const mode = RESOURCE_MODES.includes(input.mode) ? input.mode : ''
  if (!mode) return { error: '请选择下载方式（直接下载 / 积分下载 / 回复下载）' }
  let cost = 0
  if (mode === 'credits') {
    cost = Number(input.cost)
    if (!Number.isInteger(cost) || cost < 1 || cost > RESOURCE_COST_MAX) {
      return { error: `积分下载需要设置 1-${RESOURCE_COST_MAX} 的整数积分` }
    }
  }
  const note = cleanLine(input.note || '', 100)
  return { value: { name, url, mode, cost, note } }
}

// 下载资源：direct 游客可下；reply 需回复过主题；credits 首次下载扣买家积分并转给作者（作者 / 管理员免费）
async function handleDownloadResource(env, id, user) {
  const res = await env.DB.prepare(
    `SELECT r.id, r.thread_id, r.user_id, r.name, r.url, r.mode, r.cost, r.downloads
     FROM thread_resources r WHERE r.id = ?`
  )
    .bind(id)
    .first()
  if (!res) return fail('资源不存在或已被删除', 404)

  const now = Math.floor(Date.now() / 1000)
  const isFree = !!user && (user.id === res.user_id || user.role === 'admin')
  let charged = 0
  // 已兑换记录优先：无论作者之后如何修改下载方式 / 积分价格，已兑换用户永久可下载且不再扣分
  const unlock = user
    ? await env.DB.prepare('SELECT credits FROM resource_unlocks WHERE resource_id = ? AND user_id = ?').bind(res.id, user.id).first()
    : null

  if (res.mode === 'reply' && !isFree && !unlock) {
    if (!user) return fail('请先登录并回复本帖，即可下载该资源', 401, { reason: 'login' })
    const replied = await env.DB.prepare('SELECT 1 AS x FROM replies WHERE thread_id = ? AND user_id = ? LIMIT 1').bind(res.thread_id, user.id).first()
    if (!replied) return fail('回复本帖后即可下载该资源', 403, { reason: 'reply' })
  } else if (res.mode === 'credits' && !isFree && !unlock) {
    if (!user) return fail('请先登录后兑换该资源', 401, { reason: 'login' })
    {
      const cost = Math.max(1, res.cost)
      const buyer = await env.DB.prepare('SELECT credits FROM users WHERE id = ?').bind(user.id).first()
      const balance = buyer?.credits ?? 0
      if (balance < cost) {
        return fail(`积分不足，还差 ${cost - balance} 积分（当前 ${balance}，需要 ${cost}）`, 400, { reason: 'credits', credits: balance, cost })
      }
      const reasonBuy = `下载资源：${res.name}`
      const reasonSell = `资源被下载：${res.name}`
      try {
        await env.DB.batch([
          env.DB.prepare('INSERT INTO resource_unlocks (resource_id, user_id, credits, created_at) VALUES (?, ?, ?, ?)').bind(res.id, user.id, cost, now),
          env.DB.prepare('UPDATE users SET credits = credits - ? WHERE id = ?').bind(cost, user.id),
          env.DB.prepare('INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (?, ?, ?, ?)').bind(user.id, -cost, reasonBuy, now),
          env.DB.prepare('UPDATE users SET credits = credits + ? WHERE id = ?').bind(cost, res.user_id),
          env.DB.prepare('INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (?, ?, ?, ?)').bind(res.user_id, cost, reasonSell, now),
        ])
        charged = cost
      } catch (err) {
        // 并发请求已抢先解锁：视为已购买，不再重复扣分
        const msg = String(err && err.message)
        if (!msg.includes('UNIQUE') && !msg.includes('PRIMARY')) throw err
      }
    }
  }

  await env.DB.batch([
    env.DB.prepare('UPDATE thread_resources SET downloads = downloads + 1 WHERE id = ?').bind(res.id),
    env.DB.prepare('INSERT INTO resource_downloads (resource_id, user_id, created_at) VALUES (?, ?, ?)').bind(res.id, user ? user.id : 0, now),
  ])
  const freshRes = await env.DB.prepare('SELECT downloads FROM thread_resources WHERE id = ?').bind(res.id).first()
  let credits
  if (user) {
    const freshUser = await env.DB.prepare('SELECT credits FROM users WHERE id = ?').bind(user.id).first()
    credits = freshUser?.credits ?? 0
  }
  return json({
    ok: true,
    url: res.url,
    name: res.name,
    mode: res.mode,
    charged,
    downloads: freshRes?.downloads ?? res.downloads + 1,
    ...(user ? { credits } : {}),
  })
}

/* ------------------------------- 积分 / 签到 / 通知辅助 ------------------------------- */

const MENTION_RE = /@([\u4e00-\u9fa5A-Za-z0-9_]{2,16})/g

// 当前时间对应的北京时间日期 YYYY-MM-DD
function cstDayKey(now) {
  return new Date((now + 8 * 3600) * 1000).toISOString().slice(0, 10)
}

function shiftDayKey(day, delta) {
  return new Date(Date.parse(day + 'T00:00:00Z') + delta * 86400000).toISOString().slice(0, 10)
}

function extractMentionNames(text) {
  const found = []
  const src = String(text || '')
  MENTION_RE.lastIndex = 0
  let m
  while ((m = MENTION_RE.exec(src))) {
    if (!found.includes(m[1])) found.push(m[1])
  }
  return found
}

function snippet(text, max = 80) {
  const cleaned = String(text || '').replace(HIDE_RE, ' [隐藏内容] ')
  return stripMarkdown(cleaned, max)
}

// 查询文本中被 @ 到的真实用户 → [{ id, username }]
async function resolveMentions(env, text) {
  const names = extractMentionNames(text)
  if (!names.length) return []
  const ph = names.map(() => '?').join(',')
  const res = await env.DB.prepare(`SELECT id, username FROM users WHERE username IN (${ph})`).bind(...names).all()
  return res.results || []
}

async function getCheckinState(env, userId) {
  const now = Math.floor(Date.now() / 1000)
  const today = cstDayKey(now)
  const yesterday = shiftDayKey(today, -1)
  const [last, totalRow] = await Promise.all([
    env.DB.prepare('SELECT day, streak FROM checkins WHERE user_id = ? ORDER BY day DESC LIMIT 1').bind(userId).first(),
    env.DB.prepare('SELECT COUNT(*) AS c FROM checkins WHERE user_id = ?').bind(userId).first(),
  ])
  const checked = !!last && last.day === today
  const streak = last && (last.day === today || last.day === yesterday) ? last.streak : 0
  return { checked_today: checked, streak, total_days: totalRow?.c ?? 0, today, yesterday }
}

// 签到奖励：基础 2 分，连续签到每天 +1，最多 +5（即连续 6 天起每次 7 分）
function checkinReward(streak) {
  return 2 + Math.min(Math.max(streak - 1, 0), 5)
}

// 当前用户完整信息（积分、未读通知、签到状态），用于 /auth/me 及登录 / 注册返回
async function buildMe(env, user) {
  const [unreadRow, ck] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = 0').bind(user.id).first(),
    getCheckinState(env, user.id),
  ])
  return {
    ...publicUser(user),
    unread: unreadRow?.c ?? 0,
    checked_in_today: ck.checked_today,
    checkin_streak: ck.streak,
  }
}

async function handleCheckin(env, user) {
  const now = Math.floor(Date.now() / 1000)
  const state = await getCheckinState(env, user.id)
  if (state.checked_today) return fail('今天已经签到过了，明天再来吧', 409)
  const streak = state.streak > 0 ? state.streak + 1 : 1
  const reward = checkinReward(streak)
  const reason = `每日签到（连续 ${streak} 天）`
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (?, ?, ?, ?, ?)').bind(user.id, state.today, streak, reward, now),
      env.DB.prepare('UPDATE users SET credits = credits + ? WHERE id = ?').bind(reward, user.id),
      env.DB.prepare('INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (?, ?, ?, ?)').bind(user.id, reward, reason, now),
    ])
  } catch (err) {
    const msg = String(err && err.message)
    if (msg.includes('UNIQUE') || msg.includes('PRIMARY')) return fail('今天已经签到过了，明天再来吧', 409)
    throw err
  }
  const fresh = await env.DB.prepare('SELECT credits FROM users WHERE id = ?').bind(user.id).first()
  return json({ ok: true, reward, streak, credits: fresh?.credits ?? 0, checked_in_today: true })
}

async function handleCredits(env, url, user) {
  const page = pageParam(url.searchParams.get('page'))
  const limit = 12
  const totalRow = await env.DB.prepare('SELECT COUNT(*) AS c FROM credit_logs WHERE user_id = ?').bind(user.id).first()
  const total = totalRow?.c ?? 0
  const pages = Math.max(1, Math.ceil(total / limit))
  const safePage = Math.min(page, pages)
  const [ck, logsRes, rankRes, creditRow] = await Promise.all([
    getCheckinState(env, user.id),
    env.DB.prepare('SELECT id, delta, reason, created_at FROM credit_logs WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?')
      .bind(user.id, limit, (safePage - 1) * limit)
      .all(),
    env.DB.prepare('SELECT id, username, color, role, credits, (avatar IS NOT NULL) AS avatar_has, avatar_ver FROM users ORDER BY credits DESC, id ASC LIMIT 10').all(),
    env.DB.prepare('SELECT credits FROM users WHERE id = ?').bind(user.id).first(),
  ])
  const credits = creditRow?.credits ?? 0
  const myRankRow = await env.DB.prepare('SELECT COUNT(*) AS c FROM users WHERE credits > ? OR (credits = ? AND id < ?)')
    .bind(credits, credits, user.id)
    .first()
  const nextStreak = ck.checked_today ? ck.streak : ck.streak > 0 ? ck.streak + 1 : 1
  return json({
    credits,
    my_rank: (myRankRow?.c ?? 0) + 1,
    checkin: {
      checked_today: ck.checked_today,
      streak: ck.streak,
      total_days: ck.total_days,
      next_streak: nextStreak,
      next_reward: checkinReward(nextStreak),
    },
    ranking: (rankRes.results || []).map((r, i) => ({
      rank: i + 1, id: r.id, username: r.username, color: r.color, role: r.role, credits: r.credits, is_me: r.id === user.id,
      avatar: avatarUrlFor(r),
    })),
    logs: {
      items: (logsRes.results || []).map((l) => ({ id: l.id, delta: l.delta, reason: l.reason, created_at: l.created_at })),
      page: safePage,
      pages,
      total,
      pageSize: limit,
    },
  })
}

async function handleNotifications(env, url, user) {
  const page = pageParam(url.searchParams.get('page'))
  const limit = 12
  const totalRow = await env.DB.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ?').bind(user.id).first()
  const total = totalRow?.c ?? 0
  const pages = Math.max(1, Math.ceil(total / limit))
  const safePage = Math.min(page, pages)
  const [listRes, unreadRow] = await Promise.all([
    env.DB.prepare(
      `SELECT n.id, n.type, n.thread_id, n.reply_id, n.content, n.is_read, n.created_at,
              a.username AS actor_username, a.color AS actor_color, a.role AS actor_role,
              (a.avatar IS NOT NULL) AS actor_has_avatar, a.avatar_ver AS actor_avatar_ver,
              t.title AS thread_title
       FROM notifications n
       LEFT JOIN users a ON a.id = n.actor_id
       LEFT JOIN threads t ON t.id = n.thread_id
       WHERE n.user_id = ?
       ORDER BY n.created_at DESC, n.id DESC LIMIT ? OFFSET ?`
    )
      .bind(user.id, limit, (safePage - 1) * limit)
      .all(),
    env.DB.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = 0').bind(user.id).first(),
  ])
  return json({
    items: (listRes.results || []).map((n) => ({
      id: n.id, type: n.type, thread_id: n.thread_id, reply_id: n.reply_id, content: n.content || '',
      is_read: !!n.is_read, created_at: n.created_at, thread_title: n.thread_title || '',
      actor: n.actor_username
        ? { username: n.actor_username, color: n.actor_color, role: n.actor_role, avatar: avatarUrlFor({ username: n.actor_username, avatar_has: n.actor_has_avatar, avatar_ver: n.actor_avatar_ver }) }
        : null,
    })),
    unread: unreadRow?.c ?? 0,
    page: safePage,
    pages,
    total,
    pageSize: limit,
  })
}

async function handleReadNotifications(env, request, user) {
  const body = await readBody(request)
  if (body.all === true) {
    await env.DB.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').bind(user.id).run()
  } else {
    const id = parseInt(body.id, 10)
    if (!Number.isInteger(id) || id <= 0) return fail('参数不正确')
    const row = await env.DB.prepare('SELECT id FROM notifications WHERE id = ? AND user_id = ?').bind(id, user.id).first()
    if (!row) return fail('通知不存在', 404)
    await env.DB.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').bind(id, user.id).run()
  }
  const fresh = await env.DB.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = 0').bind(user.id).first()
  return json({ ok: true, unread: fresh?.c ?? 0 })
}

/* ------------------------------- 站点设置 / 友情链接 ------------------------------- */

const SETTING_LIMITS = {
  site_name: 20,
  site_tagline: 30,
  site_summary: 60,
  site_description: 160,
  footer_text: 120,
  announcement: 200,
}

async function getSiteSettings(env) {
  const res = await env.DB.prepare('SELECT key, value FROM settings').all()
  return settingsFromRows(res.results || [])
}

async function getFriendLinks(env) {
  const res = await env.DB.prepare('SELECT id, name, url, description, sort FROM friend_links ORDER BY sort ASC, id ASC').all()
  return (res.results || []).map((l) => ({ id: l.id, name: l.name, url: l.url, description: l.description || '', sort: l.sort }))
}

async function handleAdminGetSettings(env) {
  const [settings, links] = await Promise.all([getSiteSettings(env), getFriendLinks(env)])
  return json({ settings, links })
}

async function handleAdminUpdateSettings(env, request) {
  const body = await readBody(request)
  const input = body.settings && typeof body.settings === 'object' ? body.settings : null
  if (!input) return fail('参数不正确')
  const stmts = []
  for (const [key, max] of Object.entries(SETTING_LIMITS)) {
    if (input[key] === undefined) continue
    const val = cleanLine(input[key], max)
    if (key === 'site_name' && !val) return fail('站点名称不能为空')
    stmts.push(env.DB.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(key, val))
  }
  if (!stmts.length) return fail('没有需要保存的设置')
  await env.DB.batch(stmts)
  return json({ ok: true, settings: await getSiteSettings(env) })
}

function parseLinkBody(body, partial) {
  const out = {}
  if (!partial || body.name !== undefined) {
    const name = cleanLine(body.name || '', 20)
    if (!name) return { error: '请填写友链名称' }
    out.name = name
  }
  if (!partial || body.url !== undefined) {
    const url = cleanLine(body.url || '', 300)
    if (!isValidHttpUrl(url)) return { error: '友链地址需要以 http:// 或 https:// 开头' }
    out.url = url
  }
  if (!partial || body.description !== undefined) out.description = cleanLine(body.description || '', 60)
  if (body.sort !== undefined && body.sort !== '') {
    const sort = parseInt(body.sort, 10)
    if (!Number.isInteger(sort) || sort < 0 || sort > 9999) return { error: '排序需为 0–9999 的整数' }
    out.sort = sort
  }
  return { data: out }
}

async function handleAdminCreateLink(env, request) {
  const body = await readBody(request)
  const parsed = parseLinkBody(body, false)
  if (parsed.error) return fail(parsed.error)
  const d = parsed.data
  if (d.sort === undefined) {
    const maxRow = await env.DB.prepare('SELECT COALESCE(MAX(sort), 0) AS m FROM friend_links').first()
    d.sort = (maxRow?.m ?? 0) + 1
  }
  const now = Math.floor(Date.now() / 1000)
  const res = await env.DB.prepare('INSERT INTO friend_links (name, url, description, sort, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(d.name, d.url, d.description || '', d.sort, now)
    .run()
  return json({ ok: true, link: { id: res.meta.last_row_id, name: d.name, url: d.url, description: d.description || '', sort: d.sort } }, 201)
}

async function handleAdminUpdateLink(env, request, id) {
  const existing = await env.DB.prepare('SELECT id, name, url, description, sort FROM friend_links WHERE id = ?').bind(id).first()
  if (!existing) return fail('友链不存在', 404)
  const body = await readBody(request)
  const parsed = parseLinkBody(body, true)
  if (parsed.error) return fail(parsed.error)
  const next = { name: existing.name, url: existing.url, description: existing.description || '', sort: existing.sort, ...parsed.data }
  await env.DB.prepare('UPDATE friend_links SET name = ?, url = ?, description = ?, sort = ? WHERE id = ?')
    .bind(next.name, next.url, next.description, next.sort, id)
    .run()
  return json({ ok: true, link: { id, ...next } })
}

async function handleAdminDeleteLink(env, id) {
  const existing = await env.DB.prepare('SELECT id FROM friend_links WHERE id = ?').bind(id).first()
  if (!existing) return fail('友链不存在', 404)
  await env.DB.prepare('DELETE FROM friend_links WHERE id = ?').bind(id).run()
  return json({ ok: true })
}

/* ------------------------------- 元信息 ------------------------------- */

async function handleMeta(env) {
  const [sectionsRes, statsRow, tagsRes, settingsRes, linksRes] = await Promise.all([
    env.DB.prepare(
      `SELECT s.id AS section_id, s.name AS section_name, s.slug AS section_slug, s.color AS section_color,
              b.id AS board_id, b.name AS board_name, b.slug AS board_slug, b.description AS board_desc,
              b.icon AS board_icon, b.color AS board_color,
              (SELECT COUNT(*) FROM threads t WHERE t.board_id = b.id) AS thread_count
       FROM sections s LEFT JOIN boards b ON b.section_id = s.id
       ORDER BY s.sort ASC, s.id ASC, b.sort ASC, b.id ASC`
    ).all(),
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM threads) AS threads,
              (SELECT COUNT(*) FROM replies) AS replies,
              (SELECT COUNT(*) FROM users) AS users,
              (SELECT COUNT(*) FROM threads WHERE created_at >= ?) AS today_threads`
    ).bind(startOfTodayCST()).first(),
    env.DB.prepare('SELECT tag, COUNT(*) AS count FROM thread_tags GROUP BY tag ORDER BY count DESC, tag ASC LIMIT 24').all(),
    env.DB.prepare('SELECT key, value FROM settings').all(),
    env.DB.prepare('SELECT id, name, url, description FROM friend_links ORDER BY sort ASC, id ASC').all(),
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
    settings: settingsFromRows(settingsRes.results || []),
    links: (linksRes.results || []).map((l) => ({ id: l.id, name: l.name, url: l.url, description: l.description || '' })),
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

async function handleGetThread(env, request, id, url) {
  const user = await getSessionUser(env, request)
  const row = await env.DB.prepare(
    `SELECT t.id, t.title, t.content, t.cover, t.tags, t.is_pinned, t.is_essence, t.is_locked,
            t.views, t.likes, t.replies_count, t.created_at, t.last_reply_at, t.edited_at, t.user_id,
            b.name AS board_name, b.slug AS board_slug, b.color AS board_color, b.icon AS board_icon, b.description AS board_description,
            s.name AS section_name, s.slug AS section_slug, s.color AS section_color,
            u.username AS author_username, u.color AS author_color, u.role AS author_role, u.bio AS author_bio,
            u.signature AS author_signature, (u.avatar IS NOT NULL) AS author_has_avatar, u.avatar_ver AS author_avatar_ver
     FROM threads t
     JOIN boards b ON b.id = t.board_id
     JOIN sections s ON s.id = b.section_id
     JOIN users u ON u.id = t.user_id
     WHERE t.id = ?`
  ).bind(id).first()
  if (!row) return fail('主题不存在或已被删除', 404)

  // 编辑页取数（?edit=1）不计入浏览量
  const skipView = !!url && url.searchParams.get('edit') === '1'
  if (!skipView) await env.DB.prepare('UPDATE threads SET views = views + 1 WHERE id = ?').bind(id).run()

  const viewerId = user ? user.id : 0
  const isAdmin = !!user && user.role === 'admin'
  const isAuthor = !!user && user.id === row.user_id
  const [liked, authorStatsRow, repliedRow, favRow, favCountRow, poll, resourceRow] = await Promise.all([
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
    env.DB.prepare('SELECT id, user_id, name, url, mode, cost, note, downloads FROM thread_resources WHERE thread_id = ?').bind(id).first(),
  ])
  // 管理员不回复也应能看到隐藏内容
  const unlocked = isAuthor || isAdmin || !!repliedRow
  const cm = contentMeta(row.content, unlocked)
  const authorStats = {
    threads: authorStatsRow?.threads ?? 0,
    replies: authorStatsRow?.replies ?? 0,
    likes: authorStatsRow?.likes ?? 0,
  }

  // 资源下载状态：未解锁时不返回下载地址，由 POST /resources/:id/download 校验后下发
  let resource = null
  if (resourceRow) {
    const resourceOwner = !!user && user.id === resourceRow.user_id
    const resourceFree = !!user && (resourceOwner || isAdmin)
    const unlockRow = user
      ? await env.DB.prepare('SELECT credits FROM resource_unlocks WHERE resource_id = ? AND user_id = ?').bind(resourceRow.id, user.id).first()
      : null
    const purchased = !!unlockRow
    const resUnlocked =
      resourceRow.mode === 'direct' || resourceFree || purchased || (resourceRow.mode === 'reply' && !!repliedRow)
    resource = {
      id: resourceRow.id,
      name: resourceRow.name,
      note: resourceRow.note || '',
      mode: resourceRow.mode,
      cost: resourceRow.mode === 'credits' ? resourceRow.cost : 0,
      downloads: resourceRow.downloads,
      unlocked: resUnlocked,
      lock_reason: resUnlocked ? null : resourceRow.mode,
      purchased,
      paid_credits: unlockRow?.credits ?? 0,
      owner: resourceOwner,
    }
  }

  const repliesRes = await env.DB.prepare(
    `SELECT r.id, r.floor, r.content, r.quote_username, r.likes, r.created_at, r.user_id,
            u.username, u.color, u.role, u.signature, (u.avatar IS NOT NULL) AS avatar_has, u.avatar_ver,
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
      views: row.views + (skipView ? 0 : 1),
      likes: row.likes,
      replies_count: row.replies_count,
      created_at: row.created_at,
      last_reply_at: row.last_reply_at || row.created_at,
      edited_at: row.edited_at || null,
      favorited: !!favRow,
      favorites_count: favCountRow?.c ?? 0,
      poll,
      resource,
      board: {
        name: row.board_name, slug: row.board_slug, color: row.board_color, icon: row.board_icon,
        description: row.board_description || '',
        section: { name: row.section_name, slug: row.section_slug, color: row.section_color },
      },
      author: {
        username: row.author_username, color: row.author_color, role: row.author_role, bio: row.author_bio || '',
        signature: row.author_signature || '', stats: authorStats,
        avatar: avatarUrlFor({ username: row.author_username, avatar_has: row.author_has_avatar, avatar_ver: row.author_avatar_ver }),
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
      author: { username: r.username, color: r.color, role: r.role, signature: r.signature || '', avatar: avatarUrlFor(r) },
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

  // 资源下载（可选）：{ name, url, mode: direct | credits | reply, cost, note }
  let resourceInput = null
  if (body.resource !== undefined && body.resource !== null) {
    const parsedRes = parseResourceBody(body.resource)
    if (parsedRes.error) return fail(parsedRes.error)
    resourceInput = parsedRes.value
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
  if (resourceInput) {
    followUps.push(
      env.DB.prepare('INSERT INTO thread_resources (thread_id, user_id, name, url, mode, cost, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(id, user.id, resourceInput.name, resourceInput.url, resourceInput.mode, resourceInput.cost, resourceInput.note, now)
    )
  }
  // 发布主题 +5 积分
  followUps.push(env.DB.prepare('UPDATE users SET credits = credits + 5 WHERE id = ?').bind(user.id))
  followUps.push(env.DB.prepare('INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (?, ?, ?, ?)').bind(user.id, 5, '发布主题', now))
  // 正文中 @ 到的用户 → 提及通知
  const mentioned = await resolveMentions(env, content)
  for (const m of mentioned) {
    if (m.id === user.id) continue
    followUps.push(
      env.DB.prepare("INSERT INTO notifications (user_id, actor_id, type, thread_id, content, created_at) VALUES (?, ?, 'mention', ?, ?, ?)")
        .bind(m.id, user.id, id, snippet(content), now)
    )
  }
  if (followUps.length) await env.DB.batch(followUps)
  return json({ ok: true, id }, 201)
}

/* ------------------------------- 管理员操作 ------------------------------- */

function parseStoredTags(raw) {
  try {
    const v = JSON.parse(raw || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

// PATCH /threads/:id
// - 管理员：置顶 / 精华 / 锁定（is_pinned / is_essence / is_locked）
// - 作者或管理员：编辑标题 / 正文 / 标签 / 封面（title / content / tags / cover），并可新增或修改附加资源（resource）
//   主题被锁定后仅管理员可编辑；编辑不重复加积分、不重发 @ 提及通知
async function handlePatchThread(env, request, id, user) {
  const row = await env.DB.prepare(
    `SELECT t.id, t.user_id, t.title, t.content, t.cover, t.tags, t.is_pinned, t.is_essence, t.is_locked, t.edited_at
     FROM threads t WHERE t.id = ?`
  ).bind(id).first()
  if (!row) return fail('主题不存在或已被删除', 404)

  const body = (await readBody(request)) || {}
  const hasFlag = body.is_pinned !== undefined || body.is_essence !== undefined || body.is_locked !== undefined
  const hasContent =
    body.title !== undefined || body.content !== undefined || body.tags !== undefined || body.cover !== undefined
  const hasResource = body.resource !== undefined
  const isAdmin = user.role === 'admin'
  const isAuthor = row.user_id === user.id

  if (hasFlag && !isAdmin) return fail('仅管理员可以执行该操作', 403)
  if ((hasContent || hasResource) && !isAuthor && !isAdmin) return fail('你无权编辑这篇主题', 403)
  if ((hasContent || hasResource) && !isAdmin && row.is_locked) return fail('主题已锁定，无法编辑', 403)
  if (!hasFlag && !hasContent && !hasResource) return fail('没有需要修改的内容')

  const now = Math.floor(Date.now() / 1000)
  const stmts = []

  // 管理标识
  const flags = {
    is_pinned: body.is_pinned === undefined ? row.is_pinned : body.is_pinned ? 1 : 0,
    is_essence: body.is_essence === undefined ? row.is_essence : body.is_essence ? 1 : 0,
    is_locked: body.is_locked === undefined ? row.is_locked : body.is_locked ? 1 : 0,
  }
  if (hasFlag) {
    stmts.push(
      env.DB.prepare('UPDATE threads SET is_pinned = ?, is_essence = ?, is_locked = ? WHERE id = ?').bind(
        flags.is_pinned,
        flags.is_essence,
        flags.is_locked,
        id
      )
    )
  }

  // 标题 / 正文 / 标签 / 封面
  let nextTitle = row.title
  let nextContent = row.content
  let nextCover = row.cover || null
  let nextTags = null
  if (hasContent) {
    if (body.title !== undefined) {
      nextTitle = cleanLine(body.title || '', 80)
      if (nextTitle.length < 4) return fail('标题至少需要 4 个字')
    }
    if (body.content !== undefined) {
      nextContent = cleanText(body.content || '', 20000)
      if (nextContent.length < 2) return fail('正文内容不能为空')
    }
    if (body.tags !== undefined) nextTags = normalizeTags(body.tags)
    if (body.cover !== undefined) {
      if (body.cover === null || !String(body.cover).trim()) nextCover = null
      else {
        const c = cleanLine(body.cover, 500)
        if (!isValidHttpUrl(c)) return fail('封面图地址需要以 http:// 或 https:// 开头')
        nextCover = c
      }
    }
    const tagsToStore = nextTags === null ? parseStoredTags(row.tags) : nextTags
    stmts.push(
      env.DB.prepare('UPDATE threads SET title = ?, content = ?, cover = ?, tags = ?, edited_at = ? WHERE id = ?').bind(
        nextTitle,
        nextContent,
        nextCover,
        JSON.stringify(tagsToStore),
        now,
        id
      )
    )
    if (nextTags !== null) {
      stmts.push(env.DB.prepare('DELETE FROM thread_tags WHERE thread_id = ?').bind(id))
      for (const t of nextTags) {
        stmts.push(env.DB.prepare('INSERT OR IGNORE INTO thread_tags (thread_id, tag) VALUES (?, ?)').bind(id, t))
      }
    }
  }

  // 附加资源：已存在则更新（已兑换用户继续有效），不存在则新增；暂不支持移除
  let editedAt = row.edited_at || null
  if (hasContent) editedAt = now
  if (hasResource) {
    if (body.resource === null) return fail('暂不支持移除主题资源，可将下载方式改为「直接下载」')
    // 已有资源：下载地址不回显给前端，留空时沿用原地址
    const existingResource = await env.DB.prepare('SELECT id, url FROM thread_resources WHERE thread_id = ?').bind(id).first()
    const resInput = typeof body.resource === 'object' && !Array.isArray(body.resource) ? { ...body.resource } : body.resource
    if (existingResource && resInput && typeof resInput === 'object' && !String(resInput.url || '').trim()) {
      resInput.url = existingResource.url
    }
    const parsedRes = parseResourceBody(resInput)
    if (parsedRes.error) return fail(parsedRes.error)
    const r = parsedRes.value
    if (existingResource) {
      stmts.push(
        env.DB.prepare('UPDATE thread_resources SET name = ?, url = ?, mode = ?, cost = ?, note = ? WHERE id = ?').bind(
          r.name,
          r.url,
          r.mode,
          r.cost,
          r.note,
          existingResource.id
        )
      )
    } else {
      stmts.push(
        env.DB.prepare(
          'INSERT INTO thread_resources (thread_id, user_id, name, url, mode, cost, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(id, row.user_id, r.name, r.url, r.mode, r.cost, r.note, now)
      )
    }
    if (!hasContent) {
      stmts.push(env.DB.prepare('UPDATE threads SET edited_at = ? WHERE id = ?').bind(now, id))
    }
    editedAt = now
  }

  if (stmts.length) await env.DB.batch(stmts)
  return json({
    ok: true,
    id,
    edited_at: editedAt,
    flags: { is_pinned: !!flags.is_pinned, is_essence: !!flags.is_essence, is_locked: !!flags.is_locked },
  })
}

async function handleDeleteThread(env, id, user) {
  const row = await env.DB.prepare('SELECT id, user_id FROM threads WHERE id = ?').bind(id).first()
  if (!row) return fail('主题不存在或已被删除', 404)
  if (row.user_id !== user.id && user.role !== 'admin') return fail('你无权删除这篇主题', 403)
  await env.DB.batch([
    env.DB.prepare('DELETE FROM likes WHERE (target_type = \'thread\' AND target_id = ?) OR (target_type = \'reply\' AND target_id IN (SELECT id FROM replies WHERE thread_id = ?))').bind(id, id),
    env.DB.prepare('DELETE FROM notifications WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM favorites WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM poll_votes WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM poll_options WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM polls WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM thread_tags WHERE thread_id = ?').bind(id),
    env.DB.prepare('DELETE FROM resource_unlocks WHERE resource_id IN (SELECT id FROM thread_resources WHERE thread_id = ?)').bind(id),
    env.DB.prepare('DELETE FROM resource_downloads WHERE resource_id IN (SELECT id FROM thread_resources WHERE thread_id = ?)').bind(id),
    env.DB.prepare('DELETE FROM thread_resources WHERE thread_id = ?').bind(id),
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
              b.name AS board_name, b.color AS board_color, u.username AS author_username, u.color AS author_color,
              (u.avatar IS NOT NULL) AS author_has_avatar, u.avatar_ver AS author_avatar_ver
       FROM threads t JOIN boards b ON b.id = t.board_id JOIN users u ON u.id = t.user_id
       ORDER BY t.created_at DESC, t.id DESC LIMIT 6`
    ).all(),
    env.DB.prepare(
      `SELECT u.id, u.username, u.role, u.color, u.created_at, (u.avatar IS NOT NULL) AS avatar_has, u.avatar_ver,
              (SELECT COUNT(*) FROM threads t WHERE t.user_id = u.id) AS threads,
              (SELECT COUNT(*) FROM replies r WHERE r.user_id = u.id) AS replies
       FROM users u ORDER BY u.created_at DESC, u.id DESC LIMIT 6`
    ).all(),
    env.DB.prepare(
      `SELECT r.id, r.content, r.created_at, r.thread_id, r.floor, u.username, u.color, t.title AS thread_title,
              (u.avatar IS NOT NULL) AS avatar_has, u.avatar_ver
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
      author: { username: r.author_username, color: r.author_color, avatar: avatarUrlFor({ username: r.author_username, avatar_has: r.author_has_avatar, avatar_ver: r.author_avatar_ver }) },
    })),
    recentUsers: (recentUsersRes.results || []).map((u) => ({
      id: u.id, username: u.username, role: u.role, color: u.color, created_at: u.created_at,
      threads: u.threads, replies: u.replies, avatar: avatarUrlFor(u),
    })),
    recentReplies: (recentRepliesRes.results || []).map((r) => ({
      id: r.id, thread_id: r.thread_id, thread_title: r.thread_title, floor: r.floor,
      excerpt: cleanText(r.content, 80), created_at: r.created_at, author: { username: r.username, color: r.color, avatar: avatarUrlFor(r) },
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
              u.username AS author_username, u.color AS author_color,
              (u.avatar IS NOT NULL) AS author_has_avatar, u.avatar_ver AS author_avatar_ver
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
      author: { username: r.author_username, color: r.author_color, avatar: avatarUrlFor({ username: r.author_username, avatar_has: r.author_has_avatar, avatar_ver: r.author_avatar_ver }) },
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
      env.DB.prepare(`DELETE FROM notifications WHERE thread_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`DELETE FROM poll_votes WHERE thread_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`DELETE FROM poll_options WHERE thread_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`DELETE FROM polls WHERE thread_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`DELETE FROM thread_tags WHERE thread_id IN (${ph})`).bind(...ids),
      env.DB.prepare(`DELETE FROM resource_unlocks WHERE resource_id IN (SELECT id FROM thread_resources WHERE thread_id IN (${ph}))`).bind(...ids),
      env.DB.prepare(`DELETE FROM resource_downloads WHERE resource_id IN (SELECT id FROM thread_resources WHERE thread_id IN (${ph}))`).bind(...ids),
      env.DB.prepare(`DELETE FROM thread_resources WHERE thread_id IN (${ph})`).bind(...ids),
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
            t.title AS thread_title, u.username AS author_username, u.color AS author_color, u.role AS author_role,
            (u.avatar IS NOT NULL) AS author_has_avatar, u.avatar_ver AS author_avatar_ver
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
      author: { username: r.author_username, color: r.author_color, role: r.author_role, avatar: avatarUrlFor({ username: r.author_username, avatar_has: r.author_has_avatar, avatar_ver: r.author_avatar_ver }) },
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
              u.created_at, u.last_seen_at, (u.avatar IS NOT NULL) AS avatar_has, u.avatar_ver,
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
        avatar: avatarUrlFor(u),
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
  const target = await env.DB.prepare('SELECT id, username, role, avatar FROM users WHERE id = ?').bind(id).first()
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
    env.DB.prepare('DELETE FROM checkins WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM credit_logs WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM notifications WHERE user_id = ? OR actor_id = ?').bind(id, id),
    env.DB.prepare('DELETE FROM resource_unlocks WHERE user_id = ?').bind(id),
    env.DB.prepare('DELETE FROM resource_downloads WHERE user_id = ?').bind(id),
  ]
  if (ownIds.length) {
    stmts.push(env.DB.prepare(`DELETE FROM favorites WHERE thread_id IN (${ownPh})`).bind(...ownIds))
    stmts.push(env.DB.prepare(`DELETE FROM poll_votes WHERE thread_id IN (${ownPh})`).bind(...ownIds))
    stmts.push(env.DB.prepare(`DELETE FROM poll_options WHERE thread_id IN (${ownPh})`).bind(...ownIds))
    stmts.push(env.DB.prepare(`DELETE FROM polls WHERE thread_id IN (${ownPh})`).bind(...ownIds))
    stmts.push(env.DB.prepare(`DELETE FROM notifications WHERE thread_id IN (${ownPh})`).bind(...ownIds))
    stmts.push(env.DB.prepare(`DELETE FROM resource_unlocks WHERE resource_id IN (SELECT id FROM thread_resources WHERE thread_id IN (${ownPh}))`).bind(...ownIds))
    stmts.push(env.DB.prepare(`DELETE FROM resource_downloads WHERE resource_id IN (SELECT id FROM thread_resources WHERE thread_id IN (${ownPh}))`).bind(...ownIds))
    stmts.push(env.DB.prepare(`DELETE FROM thread_resources WHERE thread_id IN (${ownPh})`).bind(...ownIds))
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
  // 该用户在其他主题下发表的回复被删除时，同时清理指向这些回复的通知
  stmts.push(env.DB.prepare('DELETE FROM notifications WHERE reply_id IN (SELECT id FROM replies WHERE user_id = ?)').bind(id))
  stmts.push(env.DB.prepare('DELETE FROM replies WHERE user_id = ?').bind(id))
  if (ownIds.length) {
    stmts.push(env.DB.prepare(`DELETE FROM replies WHERE thread_id IN (${ownPh})`).bind(...ownIds))
    stmts.push(env.DB.prepare(`DELETE FROM threads WHERE id IN (${ownPh})`).bind(...ownIds))
  }
  stmts.push(env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id))
  stmts.push(env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id))
  await env.DB.batch(stmts)
  // 用户已删除，同时清理 R2 中的头像对象（旧 data URL 随行删除即可）
  if (typeof target.avatar === 'string') await deleteAvatarObject(env, target.avatar)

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

  const thread = await env.DB.prepare('SELECT id, user_id, title, is_locked, replies_count FROM threads WHERE id = ?').bind(id).first()
  if (!thread) return fail('主题不存在或已被删除', 404)
  if (thread.is_locked) return fail('该主题已锁定，暂时无法回复', 403)

  const now = Math.floor(Date.now() / 1000)
  const floor = thread.replies_count + 1
  const res = await env.DB.prepare(
    'INSERT INTO replies (thread_id, user_id, content, quote_username, floor, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  )
    .bind(id, user.id, content, quote, floor, now)
    .run()
  const replyId = res.meta.last_row_id

  const snip = snippet(content)
  const stmts = [
    env.DB.prepare('UPDATE threads SET replies_count = replies_count + 1, last_reply_at = ? WHERE id = ?').bind(now, id),
    // 回复 +1 积分
    env.DB.prepare('UPDATE users SET credits = credits + 1 WHERE id = ?').bind(user.id),
    env.DB.prepare('INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (?, ?, ?, ?)').bind(user.id, 1, '发表回复', now),
  ]
  const notified = new Set()
  if (thread.user_id !== user.id) {
    notified.add(thread.user_id)
    stmts.push(
      env.DB.prepare("INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, created_at) VALUES (?, ?, 'reply', ?, ?, ?, ?)")
        .bind(thread.user_id, user.id, id, replyId, snip, now)
    )
  }
  const mentioned = await resolveMentions(env, content)
  for (const m of mentioned) {
    if (m.id === user.id || notified.has(m.id)) continue
    notified.add(m.id)
    stmts.push(
      env.DB.prepare("INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, created_at) VALUES (?, ?, 'mention', ?, ?, ?, ?)")
        .bind(m.id, user.id, id, replyId, snip, now)
    )
  }
  await env.DB.batch(stmts)

  return json(
    {
      ok: true,
      reply: {
        id: replyId,
        floor,
        content,
        quote_username: quote,
        likes: 0,
        created_at: now,
        liked: false,
        is_op: false,
        author: { username: user.username, color: user.color, role: user.role, signature: user.signature || '', avatar: avatarUrlFor(user) },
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
    env.DB.prepare('DELETE FROM notifications WHERE reply_id = ?').bind(id),
    env.DB.prepare('DELETE FROM replies WHERE id = ?').bind(id),
    env.DB.prepare('UPDATE replies SET floor = floor - 1 WHERE thread_id = ? AND floor > ?').bind(row.thread_id, row.floor),
    env.DB.prepare('UPDATE threads SET replies_count = MAX(replies_count - 1, 0) WHERE id = ?').bind(row.thread_id),
  ])
  return json({ ok: true, thread_id: row.thread_id })
}

/* ------------------------------- 点赞 ------------------------------- */

async function toggleLike(env, user, type, id) {
  const table = type === 'thread' ? 'threads' : 'replies'
  const target =
    type === 'thread'
      ? await env.DB.prepare('SELECT id, user_id FROM threads WHERE id = ?').bind(id).first()
      : await env.DB.prepare('SELECT id, user_id FROM replies WHERE id = ?').bind(id).first()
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
    const now = Math.floor(Date.now() / 1000)
    const stmts = [
      env.DB.prepare('INSERT OR IGNORE INTO likes (user_id, target_type, target_id, created_at) VALUES (?, ?, ?, ?)').bind(user.id, type, id, now),
      env.DB.prepare(`UPDATE ${table} SET likes = likes + 1 WHERE id = ?`).bind(id),
    ]
    // 被点赞的内容作者 +1 积分（自己点赞自己的内容不重复奖励）
    if (target.user_id !== user.id) {
      stmts.push(env.DB.prepare('UPDATE users SET credits = credits + 1 WHERE id = ?').bind(target.user_id))
      stmts.push(
        env.DB.prepare('INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (?, ?, ?, ?)')
          .bind(target.user_id, 1, type === 'thread' ? '主题获赞' : '回复获赞', now)
      )
    }
    await env.DB.batch(stmts)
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
    const now = Math.floor(Date.now() / 1000)
    await env.DB.prepare('INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (?, ?, ?)')
      .bind(viewer.id, target.id, now)
      .run()
    await env.DB.prepare("INSERT INTO notifications (user_id, actor_id, type, created_at) VALUES (?, ?, 'follow', ?)")
      .bind(target.id, viewer.id, now)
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
  const u = await env.DB.prepare('SELECT id, username, role, color, bio, signature, credits, banned_until, ban_reason, created_at, (avatar IS NOT NULL) AS avatar_has, avatar_ver FROM users WHERE username = ?')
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
    {
      ok: true,
      user: {
        id, username, role: 'user', color: pickColor(username), bio: '', signature: '', credits: 0, avatar: null,
        created_at: now, unread: 0, checked_in_today: false, checkin_streak: 0,
      },
    },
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
  return json({ ok: true, user: await buildMe(env, row) }, 200, { 'set-cookie': cookie })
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
  const fresh = await env.DB.prepare('SELECT id, username, role, color, bio, signature, credits, created_at, (avatar IS NOT NULL) AS avatar_has, avatar_ver FROM users WHERE id = ?').bind(user.id).first()
  return json({ ok: true, user: await buildMe(env, fresh) })
}


/* ------------------------------- 头像上传 ------------------------------- */

const AVATAR_MAX_BYTES = 300 * 1024
const AVATAR_DATA_RE = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/

function decodeBase64(b64) {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

// 校验头像 data URL：仅 JPG / PNG / WebP、体积 ≤ 300KB，并按文件头确认内容与声明格式一致
function parseAvatarDataUrl(input) {
  if (typeof input !== 'string' || !input.trim()) return { error: '请选择要上传的图片' }
  const text = input.trim()
  const m = text.match(AVATAR_DATA_RE)
  if (!m) return { error: '仅支持 JPG / PNG / WebP 图片' }
  if (text.length > Math.ceil((AVATAR_MAX_BYTES * 4) / 3) + 64) return { error: '头像图片过大，请压缩到 300KB 以内' }
  let bytes
  try {
    bytes = decodeBase64(m[2])
  } catch {
    return { error: '图片数据无法解析，请重新选择' }
  }
  if (!bytes.length) return { error: '图片数据为空' }
  if (bytes.length > AVATAR_MAX_BYTES) return { error: '头像图片过大，请压缩到 300KB 以内' }
  const mime = m[1]
  const isPng = bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  const isJpg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const isWebp = bytes.length > 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  if (!{ 'image/png': isPng, 'image/jpeg': isJpg, 'image/webp': isWebp }[mime]) {
    return { error: '图片内容与格式不符，请上传真实的 JPG / PNG / WebP 图片' }
  }
  return { value: { mime, bytes, dataUrl: text } }
}

async function loadMeUser(env, id) {
  const row = await env.DB.prepare(
    'SELECT id, username, role, color, bio, signature, credits, created_at, (avatar IS NOT NULL) AS avatar_has, avatar_ver FROM users WHERE id = ?'
  ).bind(id).first()
  return row ? await buildMe(env, row) : null
}

// 上传头像：已绑定 R2 时二进制写入对象存储、D1 只存对象 key（storage: 'r2'）；
// 未绑定 R2 的本地环境回退到把 data URL 存进 D1（storage: 'd1'），保证功能可用。
async function handleUploadAvatar(env, request, user) {
  const body = await readBody(request)
  const parsed = parseAvatarDataUrl(body.avatar)
  if (parsed.error) return fail(parsed.error)
  const prev = await env.DB.prepare('SELECT avatar FROM users WHERE id = ?').bind(user.id).first()
  const prevStored = typeof prev?.avatar === 'string' ? prev.avatar : ''
  let storage = 'd1'
  let stored = parsed.value.dataUrl
  if (hasObjectStore(env)) {
    const key = makeAvatarKey(user.id, parsed.value.mime)
    await putAvatarObject(env, key, parsed.value.bytes, parsed.value.mime)
    try {
      await env.DB.prepare('UPDATE users SET avatar = ?, avatar_ver = avatar_ver + 1 WHERE id = ?').bind(key, user.id).run()
    } catch (err) {
      // 写库失败时清理刚上传的对象，避免产生孤儿文件
      await deleteAvatarObject(env, key)
      throw err
    }
    stored = key
    storage = 'r2'
    if (isAvatarKey(prevStored) && prevStored !== key) await deleteAvatarObject(env, prevStored)
  } else {
    await env.DB.prepare('UPDATE users SET avatar = ?, avatar_ver = avatar_ver + 1 WHERE id = ?').bind(stored, user.id).run()
  }
  return json({ ok: true, user: await loadMeUser(env, user.id), storage })
}

async function handleRemoveAvatar(env, user) {
  const prev = await env.DB.prepare('SELECT avatar FROM users WHERE id = ?').bind(user.id).first()
  await env.DB.prepare('UPDATE users SET avatar = NULL, avatar_ver = avatar_ver + 1 WHERE id = ?').bind(user.id).run()
  if (prev && typeof prev.avatar === 'string') await deleteAvatarObject(env, prev.avatar)
  return json({ ok: true, user: await loadMeUser(env, user.id) })
}

async function handleGetAvatar(env, username, headOnly, hasVersion) {
  const row = await env.DB.prepare('SELECT avatar FROM users WHERE username = ?').bind(username).first()
  const stored = row && typeof row.avatar === 'string' ? row.avatar : ''
  const cacheHeaders = {
    'cache-control': hasVersion ? 'public, max-age=31536000, immutable' : 'public, max-age=300',
    'x-content-type-options': 'nosniff',
  }
  // 旧格式兼容：avatar 列里仍是 data URL（未重新上传过的历史头像）
  if (stored.startsWith('data:')) {
    const m = stored.match(AVATAR_DATA_RE)
    if (!m) return fail('头像数据损坏', 404)
    let bytes
    try {
      bytes = decodeBase64(m[2])
    } catch {
      return fail('头像数据损坏', 404)
    }
    return new Response(headOnly ? null : bytes, {
      status: 200,
      headers: { ...cacheHeaders, 'content-type': m[1], 'content-length': String(bytes.length) },
    })
  }
  // 新格式：avatar 列存 R2 对象 key，从对象存储读取二进制
  if (!isAvatarKey(stored) || !hasObjectStore(env)) return fail('还没有上传头像', 404)
  if (headOnly) {
    const meta = await env.FILES.head(stored)
    if (!meta) return fail('还没有上传头像', 404)
    const headers = new Headers(cacheHeaders)
    headers.set('content-type', meta.httpMetadata?.contentType || 'application/octet-stream')
    headers.set('content-length', String(meta.size))
    if (meta.httpEtag) headers.set('etag', meta.httpEtag)
    return new Response(null, { status: 200, headers })
  }
  const obj = await env.FILES.get(stored)
  if (!obj) return fail('还没有上传头像', 404)
  const headers = new Headers(cacheHeaders)
  headers.set('content-type', obj.httpMetadata?.contentType || 'application/octet-stream')
  headers.set('content-length', String(obj.size))
  if (obj.httpEtag) headers.set('etag', obj.httpEtag)
  return new Response(obj.body, { status: 200, headers })
}

// 把历史遗留的 data URL 头像批量转存到 R2，并清空 D1 中的大字段（仅管理员）
async function handleAdminMigrateAvatars(env) {
  if (!hasObjectStore(env)) return fail('尚未绑定对象存储（R2），无法迁移头像', 400)
  const rows = (await env.DB.prepare("SELECT id, avatar FROM users WHERE avatar LIKE 'data:image/%'").all()).results || []
  let migrated = 0
  let skipped = 0
  let failed = 0
  for (const row of rows) {
    const text = typeof row.avatar === 'string' ? row.avatar : ''
    const parsed = parseAvatarDataUrl(text)
    if (parsed.error) {
      skipped += 1
      continue
    }
    const key = makeAvatarKey(row.id, parsed.value.mime)
    try {
      await putAvatarObject(env, key, parsed.value.bytes, parsed.value.mime)
      // 条件更新：只替换仍停留在旧 data URL 的记录，避免覆盖迁移期间用户的新上传
      const res = await env.DB.prepare('UPDATE users SET avatar = ? WHERE id = ? AND avatar = ?').bind(key, row.id, text).run()
      if (!(res.meta?.changes ?? 0)) {
        await deleteAvatarObject(env, key)
        skipped += 1
        continue
      }
      migrated += 1
    } catch {
      await deleteAvatarObject(env, key)
      failed += 1
    }
  }
  return json({ ok: true, storage: 'r2', total: rows.length, migrated, skipped, failed })
}

/* ------------------------------- 分区与版块管理 ------------------------------- */

const SLUG_FIELD_RE = /^[a-z0-9][a-z0-9-]{1,29}$/
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/
const DEFAULT_ACCENT = '#3b82f6'
const BOARD_ICONS = [
  'chat', 'message-circle', 'message-square', 'code', 'package', 'box', 'book', 'download', 'flame', 'sparkles',
  'tag', 'link', 'globe', 'cloud', 'server', 'layers', 'coffee', 'help', 'flag', 'crown', 'settings', 'shield',
  'zap', 'key', 'pen-line', 'filter', 'bar-chart', 'trophy', 'gift', 'megaphone', 'at-sign', 'bookmark',
  'smile', 'reply', 'home', 'inbox', 'user', 'users', 'clock', 'eye', 'pin', 'lock', 'thumbs-up', 'share', 'search',
]

function parseSortValue(value) {
  if (value === undefined || value === null || value === '') return null
  const n = Number(value)
  if (!Number.isInteger(n) || n < 0 || n > 9999) return NaN
  return n
}

function parseAccentColor(value) {
  if (value === undefined || value === null || value === '') return ''
  const v = String(value).trim()
  if (!HEX_COLOR_RE.test(v)) return null
  return v.toLowerCase()
}

async function handleAdminBoards(env) {
  const [secRes, boardRes] = await Promise.all([
    env.DB.prepare('SELECT id, name, slug, color, sort FROM sections ORDER BY sort ASC, id ASC').all(),
    env.DB.prepare(
      `SELECT b.id, b.section_id, b.name, b.slug, b.description, b.icon, b.color, b.sort,
              (SELECT COUNT(*) FROM threads t WHERE t.board_id = b.id) AS threads
       FROM boards b ORDER BY b.sort ASC, b.id ASC`
    ).all(),
  ])
  const boards = boardRes.results || []
  const sections = (secRes.results || []).map((sec) => {
    const list = boards
      .filter((b) => b.section_id === sec.id)
      .map((b) => ({ id: b.id, section_id: b.section_id, name: b.name, slug: b.slug, description: b.description || '', icon: b.icon || 'chat', color: b.color, sort: b.sort, threads: b.threads }))
    return {
      id: sec.id, name: sec.name, slug: sec.slug, color: sec.color, sort: sec.sort,
      board_count: list.length, thread_count: list.reduce((a, b) => a + (b.threads || 0), 0), boards: list,
    }
  })
  return json({ sections, section_total: sections.length, board_total: boards.length })
}

async function handleAdminCreateSection(env, request) {
  const body = await readBody(request)
  const name = cleanLine(body.name || '', 20)
  if (!name) return fail('请填写分区名称')
  const slug = cleanLine(body.slug || '', 30).toLowerCase()
  if (!SLUG_FIELD_RE.test(slug)) return fail('分区标识需为 2–30 位小写字母、数字或连字符，且以字母或数字开头')
  const colorParsed = parseAccentColor(body.color)
  if (colorParsed === null) return fail('分区颜色需为 #RRGGBB 格式')
  const color = colorParsed || DEFAULT_ACCENT
  let sort = parseSortValue(body.sort)
  if (Number.isNaN(sort)) return fail('排序需为 0–9999 的整数')
  const dup = await env.DB.prepare('SELECT id FROM sections WHERE slug = ?').bind(slug).first()
  if (dup) return fail('这个分区标识已被使用，换一个试试', 409)
  if (sort === null) {
    const maxRow = await env.DB.prepare('SELECT COALESCE(MAX(sort), 0) AS m FROM sections').first()
    sort = (maxRow?.m ?? 0) + 1
  }
  const res = await env.DB.prepare('INSERT INTO sections (name, slug, color, sort) VALUES (?, ?, ?, ?)').bind(name, slug, color, sort).run()
  return json({ ok: true, section: { id: res.meta.last_row_id, name, slug, color, sort, board_count: 0, thread_count: 0, boards: [] } }, 201)
}

async function handleAdminUpdateSection(env, request, id) {
  const existing = await env.DB.prepare('SELECT id, name, slug, color, sort FROM sections WHERE id = ?').bind(id).first()
  if (!existing) return fail('分区不存在', 404)
  const body = await readBody(request)
  const next = { name: existing.name, slug: existing.slug, color: existing.color, sort: existing.sort }
  let changed = false
  if (body.name !== undefined) {
    const name = cleanLine(body.name, 20)
    if (!name) return fail('请填写分区名称')
    next.name = name
    changed = true
  }
  if (body.slug !== undefined) {
    const slug = cleanLine(body.slug, 30).toLowerCase()
    if (!SLUG_FIELD_RE.test(slug)) return fail('分区标识需为 2–30 位小写字母、数字或连字符，且以字母或数字开头')
    if (slug !== existing.slug) {
      const dup = await env.DB.prepare('SELECT id FROM sections WHERE slug = ? AND id != ?').bind(slug, id).first()
      if (dup) return fail('这个分区标识已被使用，换一个试试', 409)
    }
    next.slug = slug
    changed = true
  }
  if (body.color !== undefined) {
    const color = parseAccentColor(body.color)
    if (color === null) return fail('分区颜色需为 #RRGGBB 格式')
    next.color = color || existing.color
    changed = true
  }
  if (body.sort !== undefined) {
    const sort = parseSortValue(body.sort)
    if (Number.isNaN(sort)) return fail('排序需为 0–9999 的整数')
    next.sort = sort === null ? existing.sort : sort
    changed = true
  }
  if (!changed) return fail('没有需要修改的内容')
  await env.DB.prepare('UPDATE sections SET name = ?, slug = ?, color = ?, sort = ? WHERE id = ?')
    .bind(next.name, next.slug, next.color, next.sort, id)
    .run()
  return json({ ok: true, section: { id, ...next } })
}

async function handleAdminDeleteSection(env, id) {
  const existing = await env.DB.prepare('SELECT id FROM sections WHERE id = ?').bind(id).first()
  if (!existing) return fail('分区不存在', 404)
  const cnt = await env.DB.prepare('SELECT COUNT(*) AS c FROM boards WHERE section_id = ?').bind(id).first()
  if ((cnt?.c ?? 0) > 0) return fail(`该分区下还有 ${cnt.c} 个版块，请先删除或移走这些版块后再删除分区`)
  await env.DB.prepare('DELETE FROM sections WHERE id = ?').bind(id).run()
  return json({ ok: true })
}

async function handleAdminCreateBoard(env, request) {
  const body = await readBody(request)
  const sectionId = parseInt(body.section_id, 10)
  if (!Number.isInteger(sectionId) || sectionId <= 0) return fail('请选择所属分区')
  const sec = await env.DB.prepare('SELECT id FROM sections WHERE id = ?').bind(sectionId).first()
  if (!sec) return fail('所属分区不存在')
  const name = cleanLine(body.name || '', 20)
  if (!name) return fail('请填写版块名称')
  const slug = cleanLine(body.slug || '', 30).toLowerCase()
  if (!SLUG_FIELD_RE.test(slug)) return fail('版块标识需为 2–30 位小写字母、数字或连字符，且以字母或数字开头')
  const description = cleanLine(body.description || '', 80)
  if (body.icon !== undefined && body.icon !== null && body.icon !== '' && !BOARD_ICONS.includes(body.icon)) {
    return fail('请选择有效的版块图标')
  }
  const icon = BOARD_ICONS.includes(body.icon) ? body.icon : 'chat'
  const colorParsed = parseAccentColor(body.color)
  if (colorParsed === null) return fail('版块颜色需为 #RRGGBB 格式')
  const color = colorParsed || DEFAULT_ACCENT
  let sort = parseSortValue(body.sort)
  if (Number.isNaN(sort)) return fail('排序需为 0–9999 的整数')
  const dup = await env.DB.prepare('SELECT id FROM boards WHERE slug = ?').bind(slug).first()
  if (dup) return fail('这个版块标识已被使用，换一个试试', 409)
  if (sort === null) {
    const maxRow = await env.DB.prepare('SELECT COALESCE(MAX(sort), 0) AS m FROM boards').first()
    sort = (maxRow?.m ?? 0) + 1
  }
  const res = await env.DB.prepare(
    'INSERT INTO boards (section_id, name, slug, description, icon, color, sort) VALUES (?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(sectionId, name, slug, description, icon, color, sort)
    .run()
  return json({ ok: true, board: { id: res.meta.last_row_id, section_id: sectionId, name, slug, description, icon, color, sort, threads: 0 } }, 201)
}

async function handleAdminUpdateBoard(env, request, id) {
  const existing = await env.DB.prepare(
    'SELECT id, section_id, name, slug, description, icon, color, sort FROM boards WHERE id = ?'
  ).bind(id).first()
  if (!existing) return fail('版块不存在', 404)
  const body = await readBody(request)
  const next = {
    section_id: existing.section_id, name: existing.name, slug: existing.slug,
    description: existing.description || '', icon: existing.icon || 'chat', color: existing.color, sort: existing.sort,
  }
  let changed = false
  if (body.section_id !== undefined) {
    const sectionId = parseInt(body.section_id, 10)
    if (!Number.isInteger(sectionId) || sectionId <= 0) return fail('请选择所属分区')
    const sec = await env.DB.prepare('SELECT id FROM sections WHERE id = ?').bind(sectionId).first()
    if (!sec) return fail('所属分区不存在')
    next.section_id = sectionId
    changed = true
  }
  if (body.name !== undefined) {
    const name = cleanLine(body.name, 20)
    if (!name) return fail('请填写版块名称')
    next.name = name
    changed = true
  }
  if (body.slug !== undefined) {
    const slug = cleanLine(body.slug, 30).toLowerCase()
    if (!SLUG_FIELD_RE.test(slug)) return fail('版块标识需为 2–30 位小写字母、数字或连字符，且以字母或数字开头')
    if (slug !== existing.slug) {
      const dup = await env.DB.prepare('SELECT id FROM boards WHERE slug = ? AND id != ?').bind(slug, id).first()
      if (dup) return fail('这个版块标识已被使用，换一个试试', 409)
    }
    next.slug = slug
    changed = true
  }
  if (body.description !== undefined) {
    next.description = cleanLine(body.description || '', 80)
    changed = true
  }
  if (body.icon !== undefined) {
    if (!BOARD_ICONS.includes(body.icon)) return fail('请选择有效的版块图标')
    next.icon = body.icon
    changed = true
  }
  if (body.color !== undefined) {
    const color = parseAccentColor(body.color)
    if (color === null) return fail('版块颜色需为 #RRGGBB 格式')
    next.color = color || existing.color
    changed = true
  }
  if (body.sort !== undefined) {
    const sort = parseSortValue(body.sort)
    if (Number.isNaN(sort)) return fail('排序需为 0–9999 的整数')
    next.sort = sort === null ? existing.sort : sort
    changed = true
  }
  if (!changed) return fail('没有需要修改的内容')
  await env.DB.prepare(
    'UPDATE boards SET section_id = ?, name = ?, slug = ?, description = ?, icon = ?, color = ?, sort = ? WHERE id = ?'
  )
    .bind(next.section_id, next.name, next.slug, next.description, next.icon, next.color, next.sort, id)
    .run()
  const cnt = await env.DB.prepare('SELECT COUNT(*) AS c FROM threads WHERE board_id = ?').bind(id).first()
  return json({ ok: true, board: { id, ...next, threads: cnt?.c ?? 0 } })
}

async function handleAdminDeleteBoard(env, id) {
  const existing = await env.DB.prepare('SELECT id, name FROM boards WHERE id = ?').bind(id).first()
  if (!existing) return fail('版块不存在', 404)
  const cnt = await env.DB.prepare('SELECT COUNT(*) AS c FROM threads WHERE board_id = ?').bind(id).first()
  if ((cnt?.c ?? 0) > 0) return fail(`该版块下还有 ${cnt.c} 篇主题，不能删除（可先删除或迁移这些主题）`)
  await env.DB.prepare('DELETE FROM boards WHERE id = ?').bind(id).run()
  return json({ ok: true })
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
      if (path === '/admin/boards' && method === 'GET') return await handleAdminBoards(env)
      if (path === '/admin/boards' && method === 'POST') return await handleAdminCreateBoard(env, request)
      if (path === '/admin/storage/migrate-avatars' && method === 'POST') return await handleAdminMigrateAvatars(env)
      if (path === '/admin/sections' && method === 'POST') return await handleAdminCreateSection(env, request)
      const sdm = path.match(/^\/admin\/sections\/(\d{1,10})$/)
      if (sdm) {
        const sid = parseInt(sdm[1], 10)
        if (method === 'PATCH') return await handleAdminUpdateSection(env, request, sid)
        if (method === 'DELETE') return await handleAdminDeleteSection(env, sid)
        return fail('不支持的请求方法', 405)
      }
      const bdm = path.match(/^\/admin\/boards\/(\d{1,10})$/)
      if (bdm) {
        const bid = parseInt(bdm[1], 10)
        if (method === 'PATCH') return await handleAdminUpdateBoard(env, request, bid)
        if (method === 'DELETE') return await handleAdminDeleteBoard(env, bid)
        return fail('不支持的请求方法', 405)
      }
      if (path === '/admin/settings' && method === 'GET') return await handleAdminGetSettings(env)
      if (path === '/admin/settings' && method === 'PUT') return await handleAdminUpdateSettings(env, request)
      if (path === '/admin/links' && method === 'POST') return await handleAdminCreateLink(env, request)
      const lm = path.match(/^\/admin\/links\/(\d{1,10})$/)
      if (lm) {
        const lid = parseInt(lm[1], 10)
        if (method === 'PATCH') return await handleAdminUpdateLink(env, request, lid)
        if (method === 'DELETE') return await handleAdminDeleteLink(env, lid)
        return fail('不支持的请求方法', 405)
      }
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
      if (method === 'GET') return await handleGetThread(env, request, id, url)
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再操作', 401)
      if (method === 'PATCH') return await handlePatchThread(env, request, id, user)
      if (method === 'DELETE') return await handleDeleteThread(env, id, user)
      return fail('不支持的请求方法', 405)
    }

    // ---- 我的收藏 / 签到 / 积分 / 通知（需登录） ----
    if (path === '/me/favorites' && method === 'GET') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再操作', 401)
      return await handleMyFavorites(env, url, user)
    }
    if (path === '/me/checkin' && method === 'POST') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再签到', 401)
      return await handleCheckin(env, user)
    }
    if (path === '/me/credits' && method === 'GET') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再查看积分', 401)
      return await handleCredits(env, url, user)
    }
    if (path === '/me/avatar' && (method === 'POST' || method === 'DELETE')) {
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再操作', 401)
      return method === 'POST' ? await handleUploadAvatar(env, request, user) : await handleRemoveAvatar(env, user)
    }
    if (path === '/me/notifications' && method === 'GET') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再查看通知', 401)
      return await handleNotifications(env, url, user)
    }
    if (path === '/me/notifications/read' && method === 'POST') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再操作', 401)
      return await handleReadNotifications(env, request, user)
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

    // 资源下载：登录态可选（直接下载允许游客）
    m = path.match(/^\/resources\/(\d{1,10})\/download$/)
    if (m) {
      if (method !== 'POST') return fail('不支持的请求方法', 405)
      const user = await getSessionUser(env, request)
      return await handleDownloadResource(env, parseInt(m[1], 10), user)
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

    m = path.match(/^\/users\/([^/]{1,64})\/avatar$/)
    if (m && (method === 'GET' || method === 'HEAD')) return await handleGetAvatar(env, safeDecode(m[1]), method === 'HEAD', url.searchParams.has('v'))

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
      if (!user) return json({ user: null })
      return json({ user: await buildMe(env, user) })
    }
    if (path === '/auth/me' && method === 'PATCH') {
      const user = await getSessionUser(env, request)
      if (!user) return fail('请先登录后再操作', 401)
      return await handleUpdateMe(env, request, user)
    }

    return fail('接口不存在', 404)
  } catch (err) {
    console.error('[api]', method, path, err && err.stack ? err.stack : err)
    return fail('服务器开小差了，请稍后再试', 500)
  }
}
