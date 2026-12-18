// 视图层：所有页面与右侧栏的 HTML 渲染（返回字符串，由 app.js 挂载并处理交互）
import { api } from './api.js'
import { icon, brandMark } from './icons.js'
import {
  escapeHtml, fmtDate, fmtDateTime, timeAgo, compactNumber, avatarHtml, roleBadge,
  buildQuery, rgba, mixHex, readableText,
} from './util.js'
import { renderMarkdown } from './markdown.js'
import { state } from './store.js'

/* ================================ 公共组件 ================================ */

export function emptyState(iconName, title, desc, actionHtml = '') {
  return `<div class="empty">
    <div class="empty-icon">${icon(iconName, 26)}</div>
    <div class="empty-title">${escapeHtml(title)}</div>
    ${desc ? `<div class="empty-desc">${escapeHtml(desc)}</div>` : ''}
    ${actionHtml}
  </div>`
}

function coverHtml(t) {
  const b = t.board || {}
  const c = b.color || '#3b82f6'
  const c1 = mixHex(c, '#ffffff', 0.2)
  const c2 = mixHex(c, '#000000', 0.42)
  const sec = b.section || {}
  let badge
  if (t.is_pinned) badge = `<span class="t-badge badge-pin">${icon('pin', 10)}置顶</span>`
  else if (t.is_essence) badge = `<span class="t-badge badge-essence">${icon('sparkles', 10)}精华</span>`
  else badge = `<span class="t-badge" style="background:${escapeHtml(sec.color || c)}">${escapeHtml(sec.name || '')}</span>`

  return `<div class="t-cover">
    <div class="cover-art" style="--c1:${c1};--c2:${c2}">
      <span class="cover-ring ring-a"></span>
      <span class="cover-ring ring-b"></span>
      <span class="cover-glyph">${icon(b.icon || 'chat', 28, '', 1.8)}</span>
      <span class="cover-label">${escapeHtml(b.name || '')}</span>
    </div>
    ${t.cover ? `<img class="js-cover-img" src="${escapeHtml(t.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
    ${badge}
    ${t.is_locked ? `<span class="t-lock" title="已锁定">${icon('lock', 11)}</span>` : ''}
  </div>`
}

export function threadCard(t) {
  return `<a class="t-card" href="/t/${t.id}" data-link>
    ${coverHtml(t)}
    <div class="t-body">
      <h3 class="t-title">${escapeHtml(t.title)}</h3>
      <div class="t-author">
        ${avatarHtml(t.author, 16)}
        <span class="t-author-name">${escapeHtml(t.author.username)}</span>
        <span class="t-stat" title="回复数">${icon('message-circle', 12)}${compactNumber(t.replies_count)}</span>
      </div>
      <div class="t-foot">
        <span class="chip" style="--chip:${escapeHtml(t.board.color)}">${escapeHtml(t.board.name)}</span>
        <span class="t-date">${fmtDate(t.created_at)}</span>
      </div>
    </div>
  </a>`
}

function pager(page, pages, buildHref) {
  if (pages <= 1) return ''
  const items = []
  const link = (p, label, iconName, rel) =>
    `<a href="${buildHref(p)}" data-link${rel ? ` rel="${rel}"` : ''} aria-label="${label}">${iconName ? icon(iconName, 16) : p}</a>`
  items.push(page > 1 ? link(page - 1, '上一页', 'chevron-left', 'prev') : `<span class="disabled" aria-hidden="true">${icon('chevron-left', 16)}</span>`)
  const nums = []
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) nums.push(p)
    else if (nums[nums.length - 1] !== '…') nums.push('…')
  }
  for (const n of nums) {
    if (n === '…') items.push('<span class="pager-gap" aria-hidden="true">…</span>')
    else if (n === page) items.push(`<span class="active" aria-current="page">${n}</span>`)
    else items.push(link(n, `第 ${n} 页`))
  }
  items.push(page < pages ? link(page + 1, '下一页', 'chevron-right', 'next') : `<span class="disabled" aria-hidden="true">${icon('chevron-right', 16)}</span>`)
  return `<nav class="pager" aria-label="分页导航">${items.join('')}</nav>`
}

/* ================================ 右侧栏 ================================ */

function siteProfileCard() {
  const s = state.meta?.stats || { threads: 0, users: 0, replies: 0 }
  return `<section class="card profile-card">
    <div class="profile-banner"><span class="pb-blob"></span><span class="pb-blob pb-blob-2"></span></div>
    <div class="profile-body">
      <a class="profile-avatar" href="/" data-link aria-label="羡鱼社区 首页"><span class="brand-mark">${brandMark(34)}</span></a>
      <div class="profile-name-row"><span class="profile-name">羡鱼社区</span></div>
      <p class="profile-bio">夫唯不争，故天下莫能与之争。</p>
      <div class="profile-stats">
        <a href="/" data-link><b>${compactNumber(s.threads)}</b><span>主题</span></a>
        <span><b>${compactNumber(s.users)}</b><span>会员</span></span>
        <span><b>${compactNumber(s.replies)}</b><span>回复</span></span>
      </div>
    </div>
  </section>`
}

function quickLinksCard() {
  const me = state.user
  const items = [
    { href: '/', label: '最新', iconName: 'clock', color: '#3b82f6' },
    { href: '/?sort=hot', label: '热门', iconName: 'flame', color: '#f59e0b' },
    { href: '/new', label: '发帖', iconName: 'pen-line', color: '#10b981' },
    { href: me ? `/u/${encodeURIComponent(me.username)}` : '/login', label: '我的', iconName: 'user', color: '#8b5cf6' },
  ]
  return `<section class="card quick-card">
    ${items
      .map(
        (it) => `<a class="quick-item" href="${it.href}" data-link>
          <span class="quick-icon" style="background:${it.color}">${icon(it.iconName, 17)}</span>
          <span>${it.label}</span>
        </a>`
      )
      .join('')}
  </section>`
}

function hotTagsCard() {
  const tags = state.meta?.hotTags || []
  if (!tags.length) return ''
  return `<section class="card tags-card" id="tags-card">
    <div class="card-head">
      <span class="head-icon">${icon('tag', 15)}</span>
      <h3 class="head-title">热门标签</h3>
      <span class="head-meta">${tags.length} 个</span>
    </div>
    <div class="tags-body" id="tags-body">
      <div class="tag-cloud">
        ${tags
          .map(
            (t) => `<a class="tag-pill" href="/?tag=${encodeURIComponent(t.tag)}" data-link><span class="tag-pill-name">${escapeHtml(t.tag)}</span><i>${t.count}</i></a>`
          )
          .join('')}
      </div>
      <div class="tags-fade" aria-hidden="true"></div>
    </div>
    <button class="tags-toggle" type="button" data-action="toggle-tags" aria-expanded="false">
      <span class="tags-toggle-text">更多</span>${icon('chevron-down', 15)}
    </button>
  </section>`
}

function authorCard(author) {
  const color = author.color || '#3b82f6'
  const c1 = mixHex(color, '#ffffff', 0.1)
  const c2 = mixHex(color, '#38bdf8', 0.55)
  const stats = author.stats || { threads: 0, replies: 0, likes: 0 }
  const u = `/u/${encodeURIComponent(author.username)}`
  return `<section class="card profile-card">
    <div class="profile-banner" style="background:linear-gradient(120deg, ${c1}, ${c2})"><span class="pb-blob"></span><span class="pb-blob pb-blob-2"></span></div>
    <div class="profile-body">
      <a class="profile-avatar" href="${u}" data-link aria-label="${escapeHtml(author.username)} 的主页">${avatarHtml(author, 56)}</a>
      <div class="profile-name-row"><a class="profile-name" href="${u}" data-link>${escapeHtml(author.username)}</a>${roleBadge(author.role)}</div>
      <p class="profile-bio">${escapeHtml(author.bio || '这个人很懒，还没有写简介。')}</p>
      <div class="profile-stats">
        <a href="${u}" data-link><b>${stats.threads}</b><span>主题</span></a>
        <span><b>${stats.replies}</b><span>回复</span></span>
        <span><b>${compactNumber(stats.likes)}</b><span>获赞</span></span>
      </div>
      <a class="btn btn-soft btn-sm btn-block profile-more" href="${u}" data-link>查看 TA 的主页</a>
    </div>
  </section>`
}

function hotThreadsCard(hot) {
  if (!hot || !hot.length) return ''
  return `<section class="card hot-card">
    <div class="card-head">
      <span class="head-icon">${icon('flame', 15)}</span>
      <h3 class="head-title">热门主题</h3>
      <span class="head-meta">按热度</span>
    </div>
    <div class="hot-list">
      ${hot
        .map(
          (h, i) => `<a class="hot-item" href="/t/${h.id}" data-link>
            <span class="hot-rank${i < 3 ? ' top' : ''}">${i + 1}</span>
            <span class="hot-title">${escapeHtml(h.title)}</span>
            <span class="hot-count" title="回复数">${icon('message-circle', 11)}${h.replies_count}</span>
          </a>`
        )
        .join('')}
    </div>
  </section>`
}

export function renderRightRail(rail) {
  if (!rail) return ''
  if (rail.kind === 'thread') {
    return authorCard(rail.author) + hotThreadsCard(rail.hot) + hotTagsCard()
  }
  return siteProfileCard() + quickLinksCard() + hotTagsCard()
}

/* ================================ 首页 / 列表 ================================ */

export async function renderHome({ query }) {
  const sortParam = query.get('sort')
  const sort = ['hot', 'essence'].includes(sortParam) ? sortParam : 'latest'
  const boardSlug = (query.get('board') || '').trim()
  const sectionSlug = (query.get('section') || '').trim()
  const tag = (query.get('tag') || '').trim()
  const page = parseInt(query.get('page') || '1', 10) || 1

  const qs = new URLSearchParams()
  qs.set('page', String(page))
  if (sort !== 'latest') qs.set('sort', sort)
  if (boardSlug) qs.set('board', boardSlug)
  if (sectionSlug) qs.set('section', sectionSlug)
  if (tag) qs.set('tag', tag)

  const data = await api('/threads?' + qs.toString())

  let board = null
  let section = null
  for (const s of state.meta?.sections || []) {
    if (s.slug === sectionSlug) section = s
    for (const b of s.boards || []) {
      if (b.slug === boardSlug) {
        board = b
        section = s
      }
    }
  }

  let title = '最新主题'
  let headIcon = 'clock'
  if (sort === 'hot' || sort === 'essence') {
    title = sort === 'hot' ? '热门讨论' : '精华帖'
    headIcon = sort === 'hot' ? 'flame' : 'sparkles'
  }
  if (section) {
    title = section.name
    headIcon = 'layout-grid'
  }
  if (board) {
    title = board.name
    headIcon = board.icon || 'message-circle'
  }
  if (tag) {
    title = `# ${tag}`
    headIcon = 'tag'
  }

  const baseParams = {
    sort: sort === 'latest' ? '' : sort,
    board: boardSlug,
    section: board ? '' : sectionSlug,
    tag,
  }
  const tabHref = (key) => buildQuery('/', { ...baseParams, sort: key === 'latest' ? '' : key })
  const tabs = [
    { key: 'latest', label: '最新' },
    { key: 'hot', label: '热门' },
    { key: 'essence', label: '精华' },
  ]
    .map((t) => `<a class="feed-tab${sort === t.key ? ' active' : ''}" href="${tabHref(t.key)}" data-link>${t.label}</a>`)
    .join('')

  const descLine =
    board || section
      ? `<div class="board-desc">
          <span class="board-desc-dot" style="background:${escapeHtml((board || section).color || '#3b82f6')}"></span>
          <span>${escapeHtml(board ? board.description || section.name : section.name)}</span>
          ${board && section ? `<a class="board-desc-link" href="${buildQuery('/', { section: section.slug })}" data-link>查看「${escapeHtml(section.name)}」全部</a>` : ''}
          ${tag ? `<a class="board-desc-link" href="/" data-link>清除筛选</a>` : ''}
        </div>`
      : ''

  const grid = data.items.length
    ? `<div class="thread-grid">${data.items.map(threadCard).join('')}</div>`
    : emptyState(
        'inbox',
        '这里还没有主题',
        tag ? `暂时没有带「${tag}」标签的主题，换个标签或者自己发一篇吧。` : '成为第一个发帖的人，分享你的想法和经验。',
        `<a class="btn btn-primary btn-sm" href="/new${board ? `?board=${encodeURIComponent(board.slug)}` : ''}" data-link>${icon('pen-line', 14)}发布主题</a>`
      )

  const html = `<section class="card feed">
    <div class="card-head feed-head">
      <span class="head-icon">${icon(headIcon, 17)}</span>
      <h1 class="head-title">${escapeHtml(title)}</h1>
      <div class="feed-tabs" aria-label="排序方式">${tabs}</div>
      <span class="head-meta">共 ${data.total} 帖 · 第 ${data.page}/${data.pages} 页</span>
      <a class="btn btn-primary btn-sm feed-new" href="/new${board ? `?board=${encodeURIComponent(board.slug)}` : ''}" data-link>${icon('plus', 14)}发布主题</a>
    </div>
    ${descLine}
    ${grid}
    ${pager(data.page, data.pages, (p) => buildQuery('/', { ...baseParams, page: p > 1 ? p : '' }))}
  </section>`

  const docTitle = tag ? `#${tag}` : title
  return { title: `${docTitle} - 羡鱼社区`, html, rail: { kind: 'home' } }
}

/* ================================ 主题详情 ================================ */

function replyItem(r, me) {
  const canDelete = me && (me.username === r.author.username || me.role === 'admin')
  const u = `/u/${encodeURIComponent(r.author.username)}`
  return `<div class="reply" id="reply-${r.id}" data-reply-id="${r.id}">
    <a class="reply-avatar" href="${u}" data-link>${avatarHtml(r.author, 36)}</a>
    <div class="reply-main">
      <div class="reply-head">
        <a class="reply-name" href="${u}" data-link>${escapeHtml(r.author.username)}</a>
        ${r.is_op ? '<span class="op-badge">楼主</span>' : ''}
        ${roleBadge(r.author.role)}
        <span class="reply-floor">#${r.floor}</span>
      </div>
      ${r.quote_username ? `<div class="reply-quote">${icon('reply', 12)}<span>回复</span><a href="/u/${encodeURIComponent(r.quote_username)}" data-link>@${escapeHtml(r.quote_username)}</a></div>` : ''}
      <div class="reply-text md-body md-compact">${renderMarkdown(r.content)}</div>
      <div class="reply-foot">
        <time class="reply-time" datetime="${new Date(r.created_at * 1000).toISOString()}" title="${fmtDateTime(r.created_at)}">${timeAgo(r.created_at)}</time>
        <div class="reply-actions">
          <button class="mini-btn${r.liked ? ' active' : ''}" type="button" data-action="like-reply" data-id="${r.id}" aria-pressed="${r.liked}" aria-label="点赞">${icon('thumbs-up', 13)}<span class="like-count">${r.likes > 0 ? r.likes : '赞'}</span></button>
          <button class="mini-btn" type="button" data-action="quote-reply" data-username="${escapeHtml(r.author.username)}" data-floor="${r.floor}">${icon('reply', 13)}<span>回复</span></button>
          ${canDelete ? `<button class="mini-btn danger" type="button" data-action="delete-reply" data-id="${r.id}" aria-label="删除回复">${icon('trash', 13)}</button>` : ''}
        </div>
      </div>
    </div>
  </div>`
}

function replyEditor(t, me) {
  if (t.is_locked) {
    return `<div class="editor-note locked">
      <div class="note-icon">${icon('lock', 20)}</div>
      <div><b>该主题已锁定</b><p>锁定期间无法继续回复，如有疑问可以联系管理员。</p></div>
    </div>`
  }
  if (!me) {
    const next = encodeURIComponent(`/t/${t.id}`)
    return `<div class="editor-note guest">
      <div class="note-icon">${icon('message-circle', 20)}</div>
      <div class="note-text"><b>登录后参与讨论</b><p>登录即可回复、点赞和发布主题，还没有账号？注册只要十秒。</p></div>
      <div class="note-actions">
        <a class="btn btn-primary btn-sm" href="/login?next=${next}" data-link>登录</a>
        <a class="btn btn-soft btn-sm" href="/register?next=${next}" data-link>注册</a>
      </div>
    </div>`
  }
  return `<form class="reply-editor" id="reply-form" data-thread="${t.id}" novalidate>
    <div class="quote-bar" id="quote-bar" hidden>
      <span id="quote-text"></span>
      <button type="button" class="quote-cancel" data-action="cancel-quote" aria-label="取消引用">${icon('x', 14)}</button>
    </div>
    <div class="editor-identity">${avatarHtml(me, 26)}<span>以 <b>${escapeHtml(me.username)}</b> 的身份回复</span></div>
    <textarea name="content" id="reply-content" rows="4" maxlength="10000" placeholder="写下你的回复… 支持 Markdown（**加粗**、行内代码、&gt; 引用、- 列表）" required></textarea>
    <div class="editor-foot">
      <span class="editor-hint">${icon('info', 13)} Ctrl + Enter 快速发送</span>
      <button class="btn btn-primary btn-sm" type="submit" id="reply-submit">${icon('message-circle', 14)}发表回复</button>
    </div>
  </form>`
}

export async function renderThread({ id }) {
  const [data, hot] = await Promise.all([
    api(`/threads/${id}`),
    api('/threads?sort=hot&limit=5').catch(() => ({ items: [] })),
  ])
  const t = data.thread
  const replies = data.replies || []
  const me = state.user
  const isAdmin = me && me.role === 'admin'
  const isOwner = me && me.username === t.author.username
  const authorUrl = `/u/${encodeURIComponent(t.author.username)}`

  const badges = [
    t.is_pinned ? `<span class="pill pill-pin">${icon('pin', 12)}置顶</span>` : '',
    t.is_essence ? `<span class="pill pill-essence">${icon('sparkles', 12)}精华</span>` : '',
    t.is_locked ? `<span class="pill pill-locked">${icon('lock', 12)}已锁定</span>` : '',
  ].join('')

  const html = `
  <nav class="crumbs" aria-label="面包屑">
    <a href="/" data-link>${icon('home', 13)}首页</a><span>/</span>
    <a href="${buildQuery('/', { section: t.board.section.slug })}" data-link>${escapeHtml(t.board.section.name)}</a><span>/</span>
    <a href="${buildQuery('/', { board: t.board.slug })}" data-link>${escapeHtml(t.board.name)}</a>
  </nav>

  <article class="card article">
    <header class="article-head">
      ${badges ? `<div class="article-badges">${badges}</div>` : ''}
      <h1 class="article-title">${escapeHtml(t.title)}</h1>
      <div class="article-meta">
        <a class="author-chip" href="${authorUrl}" data-link>
          ${avatarHtml(t.author, 28)}
          <span class="author-name">${escapeHtml(t.author.username)}</span>
          ${roleBadge(t.author.role)}
        </a>
        <span class="meta-item" title="发布时间">${icon('clock', 13)}${fmtDateTime(t.created_at)}</span>
        <span class="meta-item" title="浏览">${icon('eye', 14)}${compactNumber(t.views)}</span>
        <span class="meta-item" title="回复">${icon('message-circle', 13)}${t.replies_count}</span>
        <span class="meta-item" title="点赞">${icon('thumbs-up', 13)}${t.likes}</span>
      </div>
    </header>

    ${t.cover ? `<div class="article-cover"><img class="js-cover-img" src="${escapeHtml(t.cover)}" alt="" referrerpolicy="no-referrer"></div>` : ''}

    <div class="md-body article-body">${renderMarkdown(t.content)}</div>

    ${t.tags.length ? `<div class="article-tags">
      <span class="article-tags-label">${icon('tag', 13)}标签</span>
      ${t.tags.map((tag) => `<a class="tag-pill" href="/?tag=${encodeURIComponent(tag)}" data-link>${escapeHtml(tag)}</a>`).join('')}
    </div>` : ''}

    <div class="article-actions">
      <button class="like-btn${t.liked ? ' active' : ''}" type="button" data-action="like-thread" data-id="${t.id}" aria-pressed="${t.liked}">
        ${icon('thumbs-up', 16)}<span>点赞</span><b class="like-count">${t.likes}</b>
      </button>
      <button class="ghost-btn" type="button" data-action="focus-reply">${icon('message-circle', 15)}回复</button>
      <button class="ghost-btn" type="button" data-action="copy-link">${icon('link', 15)}复制链接</button>
      ${isOwner && !isAdmin ? `<button class="ghost-btn danger" type="button" data-action="delete-thread" data-id="${t.id}">${icon('trash', 15)}删除</button>` : ''}
    </div>

    ${
      isAdmin
        ? `<div class="admin-bar">
            <span class="admin-label">${icon('shield', 13)}管理员操作</span>
            <button class="ghost-btn sm${t.is_pinned ? ' active' : ''}" type="button" data-action="admin-flag" data-id="${t.id}" data-flag="is_pinned" data-value="${t.is_pinned ? 0 : 1}">${icon('pin', 14)}${t.is_pinned ? '取消置顶' : '置顶'}</button>
            <button class="ghost-btn sm${t.is_essence ? ' active' : ''}" type="button" data-action="admin-flag" data-id="${t.id}" data-flag="is_essence" data-value="${t.is_essence ? 0 : 1}">${icon('sparkles', 14)}${t.is_essence ? '取消精华' : '加精'}</button>
            <button class="ghost-btn sm${t.is_locked ? ' active' : ''}" type="button" data-action="admin-flag" data-id="${t.id}" data-flag="is_locked" data-value="${t.is_locked ? 0 : 1}">${icon('lock', 14)}${t.is_locked ? '解锁' : '锁定'}</button>
            <button class="ghost-btn sm danger" type="button" data-action="delete-thread" data-id="${t.id}">${icon('trash', 14)}删除主题</button>
          </div>`
        : ''
    }
  </article>

  <section class="card replies-card" id="replies">
    <div class="card-head">
      <span class="head-icon">${icon('message-circle', 16)}</span>
      <h2 class="head-title">全部回复</h2>
      <span class="count-badge">${replies.length}</span>
      <span class="head-meta">按楼层排序</span>
    </div>
    ${
      replies.length
        ? `<div class="reply-list">${replies.map((r) => replyItem(r, me)).join('')}</div>`
        : emptyState('message-square', '还没有回复', '来抢个沙发，说说你的看法吧。')
    }
    ${replyEditor(t, me)}
  </section>`

  return {
    title: `${t.title} - 羡鱼社区`,
    html,
    rail: { kind: 'thread', author: t.author, hot: hot.items || [] },
  }
}

/* ================================ 发布主题 ================================ */

export function renderCompose({ query }) {
  const selected = query.get('board') || ''
  const sections = state.meta?.sections || []
  const options = sections
    .map(
      (s) =>
        `<optgroup label="${escapeHtml(s.name)}">${s.boards
          .map((b) => `<option value="${escapeHtml(b.slug)}"${b.slug === selected ? ' selected' : ''}>${escapeHtml(s.name)} / ${escapeHtml(b.name)}</option>`)
          .join('')}</optgroup>`
    )
    .join('')

  const html = `<section class="card compose">
    <div class="card-head">
      <span class="head-icon">${icon('pen-line', 16)}</span>
      <h1 class="head-title">发布主题</h1>
      <span class="head-meta">支持 Markdown</span>
    </div>
    <form class="compose-form" id="compose-form" novalidate>
      <div class="field-grid">
        <label class="field">
          <span class="field-label">发布到版块</span>
          <div class="select-wrap">${icon('layout-grid', 15)}<select name="board" required>${options}</select>${icon('chevron-down', 15, 'select-arrow')}</div>
        </label>
        <label class="field">
          <span class="field-label">标签 <em>最多 5 个，用逗号分隔</em></span>
          <input name="tags" type="text" maxlength="80" placeholder="例如：Cloudflare, 建站教程">
        </label>
      </div>
      <label class="field">
        <span class="field-label">标题 <em>4-80 个字</em></span>
        <div class="input-counter">
          <input name="title" type="text" maxlength="80" placeholder="一句话说清楚你想聊什么" required autocomplete="off">
          <span class="counter" id="title-count">0/80</span>
        </div>
      </label>
      <div class="field">
        <div class="field-head">
          <span class="field-label">正文</span>
          <div class="editor-tabs" role="tablist">
            <button type="button" class="editor-tab active" data-editor-tab="write">编辑</button>
            <button type="button" class="editor-tab" data-editor-tab="preview">预览</button>
          </div>
        </div>
        <textarea name="content" id="compose-content" rows="13" maxlength="20000" placeholder="支持 Markdown：**加粗**、*斜体*、行内代码、代码块、&gt; 引用、- 列表、[链接](https://...)" required></textarea>
        <div class="md-body compose-preview" id="compose-preview" hidden></div>
      </div>
      <details class="advanced">
        <summary>${icon('chevron-right', 14)}高级选项：自定义封面图</summary>
        <label class="field">
          <span class="field-label">封面图片地址（选填）</span>
          <input name="cover" type="url" maxlength="500" placeholder="https://... 留空将按版块自动生成封面">
        </label>
      </details>
      <p class="form-error" id="compose-error" role="alert" hidden></p>
      <div class="compose-actions">
        <a class="btn btn-soft" href="/" data-link>取消</a>
        <button class="btn btn-primary" type="submit" id="compose-submit">${icon('arrow-up', 15)}发布主题</button>
      </div>
    </form>
  </section>`

  return { title: '发布主题 - 羡鱼社区', html, rail: { kind: 'home' } }
}

/* ================================ 登录 / 注册 ================================ */

export function renderAuth({ mode = 'login', query }) {
  const isRegister = mode === 'register'
  const nextRaw = query?.get('next') || ''
  const next = nextRaw.startsWith('/') && !nextRaw.startsWith('//') ? nextRaw : '/'
  const nextQ = next !== '/' ? `?next=${encodeURIComponent(next)}` : ''

  const html = `<div class="auth-wrap">
    <section class="card auth-card">
      <div class="auth-banner">
        <span class="pb-blob"></span><span class="pb-blob pb-blob-2"></span>
        <div class="auth-logo">${brandMark(32)}</div>
        <h1>${isRegister ? '加入羡鱼社区' : '欢迎回来'}</h1>
        <p>${isRegister ? '注册一个账号，开始分享与讨论' : '登录后即可发帖、回复和点赞'}</p>
      </div>
      <div class="auth-tabs" role="tablist">
        <a class="auth-tab${!isRegister ? ' active' : ''}" href="/login${nextQ}" data-link>登录</a>
        <a class="auth-tab${isRegister ? ' active' : ''}" href="/register${nextQ}" data-link>注册</a>
      </div>
      <form class="auth-form" id="auth-form" data-mode="${mode}" data-next="${escapeHtml(next)}" novalidate>
        <label class="field">
          <span class="field-label">用户名</span>
          <div class="input-wrap">${icon('user', 15)}<input name="username" type="text" autocomplete="username" maxlength="16" placeholder="2-16 位中文、字母、数字或下划线" required></div>
        </label>
        <label class="field">
          <span class="field-label">密码</span>
          <div class="input-wrap">${icon('lock', 15)}<input name="password" type="password" autocomplete="${isRegister ? 'new-password' : 'current-password'}" maxlength="72" placeholder="${isRegister ? '设置 6-72 位密码' : '输入你的密码'}" required></div>
        </label>
        ${
          isRegister
            ? `<label class="field">
                <span class="field-label">确认密码</span>
                <div class="input-wrap">${icon('lock', 15)}<input name="password2" type="password" autocomplete="new-password" maxlength="72" placeholder="再输入一次密码" required></div>
              </label>`
            : ''
        }
        <p class="form-error" id="auth-error" role="alert" hidden></p>
        <button class="btn btn-primary btn-block" type="submit" id="auth-submit">${isRegister ? '注册并登录' : '登录'}</button>
        <p class="auth-note">${
          isRegister
            ? '注册即表示你愿意遵守社区公约：友善交流、不发违规内容。'
            : `还没有账号？<a href="/register${nextQ}" data-link>立即注册</a>`
        }</p>
      </form>
    </section>
  </div>`

  return { title: `${isRegister ? '注册' : '登录'} - 羡鱼社区`, html, rail: { kind: 'home' } }
}

/* ================================ 搜索 ================================ */

export async function renderSearch({ query }) {
  const q = (query.get('q') || '').trim().slice(0, 50)
  const page = parseInt(query.get('page') || '1', 10) || 1
  let resultHtml = ''
  if (q) {
    const qs = new URLSearchParams({ q, page: String(page) })
    const data = await api('/threads?' + qs.toString())
    const grid = data.items.length
      ? `<div class="thread-grid">${data.items.map(threadCard).join('')}</div>`
      : emptyState('search', '没有找到相关内容', `换个关键词试试，或者把「${q}」发成一篇主题，让大家一起讨论。`, `<a class="btn btn-primary btn-sm" href="/new" data-link>${icon('pen-line', 14)}发布主题</a>`)
    resultHtml = `<section class="card feed search-results">
      <div class="card-head">
        <span class="head-icon">${icon('filter', 16)}</span>
        <h2 class="head-title">搜索结果</h2>
        <span class="head-meta">${data.total ? `找到 ${data.total} 条 · 第 ${data.page}/${data.pages} 页` : '共 0 条'}</span>
      </div>
      ${grid}
      ${pager(data.page, data.pages, (p) => buildQuery('/search', { q, page: p > 1 ? p : '' }))}
    </section>`
  }

  const html = `<section class="card search-card">
    <div class="search-hero">
      <div class="search-hero-icon">${icon('search', 24)}</div>
      <h1>搜索社区</h1>
      <p>输入关键词，搜索主题的标题与正文内容</p>
      <form class="search-box" id="search-form" novalidate>
        ${icon('search', 17, 'search-box-icon')}
        <input name="q" type="search" value="${escapeHtml(q)}" maxlength="50" placeholder="搜索主题、教程、工具…" autofocus autocomplete="off">
        <button class="btn btn-primary" type="submit">搜索</button>
      </form>
    </div>
  </section>
  ${resultHtml}`

  return { title: q ? `搜索：${q} - 羡鱼社区` : '搜索 - 羡鱼社区', html, rail: { kind: 'home' } }
}

/* ================================ 用户主页 ================================ */

export async function renderUser({ username }) {
  const data = await api(`/users/${encodeURIComponent(username)}`)
  const u = data.user
  const stats = u.stats || { threads: 0, replies: 0, likes: 0 }
  const color = u.color || '#3b82f6'
  const c1 = mixHex(color, '#ffffff', 0.1)
  const c2 = mixHex(color, '#38bdf8', 0.55)
  const isMe = state.user && state.user.username === u.username

  const threadsHtml = data.threads.length
    ? `<div class="thread-grid">${data.threads.map(threadCard).join('')}</div>`
    : emptyState('inbox', '还没有发布主题', isMe ? '写下第一篇主题，和大家分享你的想法。' : '这位朋友还没有发布过主题。', isMe ? `<a class="btn btn-primary btn-sm" href="/new" data-link>${icon('pen-line', 14)}发布主题</a>` : '')

  const repliesHtml = data.replies.length
    ? `<div class="user-replies">${data.replies
        .map(
          (r) => `<a class="user-reply" href="/t/${r.thread_id}#reply-${r.id}" data-link>
            <p class="ur-text">${escapeHtml(r.excerpt)}${r.content.length > 120 ? '…' : ''}</p>
            <div class="ur-meta">${icon('reply', 12)}<span>回复了</span><b>《${escapeHtml(r.thread_title)}》</b><span class="ur-time">${timeAgo(r.created_at)}</span></div>
          </a>`
        )
        .join('')}</div>`
    : emptyState('message-square', '还没有回复过', '参与讨论，让别人认识你。')

  const html = `
  <section class="card user-card">
    <div class="profile-banner user-banner" style="background:linear-gradient(120deg, ${c1}, ${c2})"><span class="pb-blob"></span><span class="pb-blob pb-blob-2"></span></div>
    <div class="user-head">
      <div class="user-avatar">${avatarHtml(u, 72)}</div>
      <div class="user-info">
        <div class="user-name-row">
          <h1>${escapeHtml(u.username)}</h1>
          ${roleBadge(u.role)}
          ${isMe ? '<span class="me-badge">这是你</span>' : ''}
          <span class="user-joined">${icon('clock', 12)}${fmtDate(u.created_at)} 加入</span>
        </div>
        <p class="user-bio">${escapeHtml(u.bio || '这个人很懒，还没有写简介。')}</p>
        <div class="user-stats">
          <span><b>${stats.threads}</b>主题</span>
          <span><b>${stats.replies}</b>回复</span>
          <span><b>${compactNumber(stats.likes)}</b>获赞</span>
        </div>
      </div>
    </div>
  </section>

  <section class="card user-section">
    <div class="card-head">
      <span class="head-icon">${icon('layout-grid', 16)}</span>
      <h2 class="head-title">TA 的主题</h2>
      <span class="head-meta">共 ${stats.threads} 篇</span>
    </div>
    ${threadsHtml}
  </section>

  <section class="card user-section">
    <div class="card-head">
      <span class="head-icon">${icon('message-square', 16)}</span>
      <h2 class="head-title">最近回复</h2>
      <span class="head-meta">最近 ${data.replies.length} 条</span>
    </div>
    ${repliesHtml}
  </section>`

  return { title: `${u.username} 的主页 - 羡鱼社区`, html, rail: { kind: 'home' } }
}

/* ================================ 404 ================================ */

export function renderNotFound(message = '') {
  const html = `<section class="card notfound">
    ${emptyState(
      'alert',
      '页面走丢了',
      message || '你访问的页面不存在，可能已被删除或者链接有误。',
      `<div class="nf-actions"><a class="btn btn-primary btn-sm" href="/" data-link>${icon('home', 14)}返回首页</a><a class="btn btn-soft btn-sm" href="/search" data-link>${icon('search', 14)}搜索内容</a></div>`
    )}
  </section>`
  return { title: '页面不存在 - 羡鱼社区', html, rail: { kind: 'home' } }
}

export function renderErrorView(message) {
  const html = `<section class="card notfound">
    ${emptyState('alert', '加载失败', message || '服务暂时不可用，请稍后再试。', `<button class="btn btn-primary btn-sm" type="button" data-action="reload">${icon('zap', 14)}重新加载</button>`)}
  </section>`
  return { title: '加载失败 - 羡鱼社区', html, rail: { kind: 'home' } }
}
