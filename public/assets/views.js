// 视图层：所有页面与右侧栏的 HTML 渲染（返回字符串，由 app.js 挂载并处理交互）
import { api } from './api.js'
import { icon, brandMark } from './icons.js'
import {
  escapeHtml, fmtDate, fmtDateTime, timeAgo, compactNumber, avatarHtml, roleBadge,
  buildQuery, rgba, mixHex, readableText,
} from './util.js'
import { renderMarkdown } from './markdown.js'
import { state, getViewMode } from './store.js'

/* ================================ 站点设置辅助 ================================ */

function siteName() {
  return state.meta?.settings?.site_name || '羡鱼社区'
}

function siteSettings() {
  return state.meta?.settings || {}
}

function pageTitle(label) {
  return label ? `${label} - ${siteName()}` : siteName()
}

// 全站公告条（后台页面不显示）
export function siteNoticeHtml() {
  const text = state.meta?.settings?.announcement || ''
  if (!text) return ''
  return `<div class="site-notice" role="status">${icon('megaphone', 16)}<span>${escapeHtml(text)}</span></div>`
}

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

/* 资源下载：三种方式的展示文案与配色（direct 直接下载 / credits 积分下载 / reply 回复下载） */
const RESOURCE_MODE_META = {
  direct: { label: '直接下载', icon: 'download', tone: 'direct' },
  credits: { label: '积分下载', icon: 'coins', tone: 'credits' },
  reply: { label: '回复下载', icon: 'message-circle', tone: 'reply' },
}

function resourceFlagHtml(res) {
  if (!res) return ''
  const meta = RESOURCE_MODE_META[res.mode] || RESOURCE_MODE_META.direct
  const text = res.mode === 'credits' ? `资源 · ${res.cost} 积分` : `资源 · ${meta.label}`
  return `<span class="t-flag t-flag-resource res-${meta.tone}" title="包含资源：${meta.label}">${icon('download', 11)}${text}</span>`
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
        ${t.has_poll ? `<span class="t-flag t-flag-poll" title="包含投票">${icon('bar-chart', 11)}投票</span>` : ''}
        ${resourceFlagHtml(t.resource)}
        <span class="t-date">${fmtDate(t.created_at)}</span>
      </div>
    </div>
  </a>`
}

/* 列表视图：一行一帖，含缩略封面、摘要与统计 */
export function threadRow(t) {
  const excerpt = (t.excerpt || '').replace(/\s+/g, ' ').trim()
  return `<a class="t-row" href="/t/${t.id}" data-link>
    <div class="t-row-cover">${coverHtml(t)}</div>
    <div class="t-row-main">
      <h3 class="t-row-title">${escapeHtml(t.title)}</h3>
      ${excerpt ? `<p class="t-row-excerpt">${escapeHtml(excerpt)}</p>` : ''}
      <div class="t-row-meta">
        <span class="t-author">
          ${avatarHtml(t.author, 18)}
          <span class="t-author-name">${escapeHtml(t.author.username)}</span>
        </span>
        <span class="chip" style="--chip:${escapeHtml(t.board.color)}">${escapeHtml(t.board.name)}</span>
        ${t.has_poll ? `<span class="t-flag t-flag-poll" title="包含投票">${icon('bar-chart', 11)}投票</span>` : ''}
        ${resourceFlagHtml(t.resource)}
        <span class="t-date">${fmtDate(t.created_at)}</span>
        <span class="t-row-stats">
          <span title="回复数">${icon('message-circle', 13)}${compactNumber(t.replies_count)}</span>
          <span title="浏览量">${icon('eye', 13)}${compactNumber(t.views)}</span>
          <span title="点赞数">${icon('thumbs-up', 13)}${compactNumber(t.likes)}</span>
        </span>
      </div>
    </div>
  </a>`
}

/* 按当前偏好输出卡片网格或列表 */
function threadCollection(items) {
  if (getViewMode() === 'list') {
    return `<div class="thread-list">${items.map(threadRow).join('')}</div>`
  }
  return `<div class="thread-grid">${items.map(threadCard).join('')}</div>`
}

function viewSwitchHtml() {
  const mode = getViewMode()
  const btn = (key, iconName, label) =>
    `<button type="button" class="view-btn${mode === key ? ' active' : ''}" data-action="set-view" data-view="${key}" aria-pressed="${mode === key}" title="${label}" aria-label="${label}">${icon(iconName, 15)}</button>`
  return `<div class="view-switch feed-view" role="group" aria-label="显示方式">${btn('card', 'layout-grid', '卡片视图')}${btn('list', 'list', '列表视图')}</div>`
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
  const settings = siteSettings()
  const name = settings.site_name || '羡鱼社区'
  const summary = settings.site_summary || '一个安静的技术交流社区，聊技术、分享资源、记录日常折腾。'
  return `<section class="card profile-card">
    <div class="profile-banner"><span class="pb-blob"></span><span class="pb-blob pb-blob-2"></span></div>
    <div class="profile-body">
      <a class="profile-avatar" href="/" data-link aria-label="${escapeHtml(name)} 首页"><span class="brand-mark">${brandMark(34)}</span></a>
      <div class="profile-name-row"><span class="profile-name">${escapeHtml(name)}</span></div>
      <p class="profile-bio">${escapeHtml(summary)}</p>
      <div class="profile-stats">
        <a href="/" data-link><b>${compactNumber(s.threads)}</b><span>主题</span></a>
        <span><b>${compactNumber(s.users)}</b><span>会员</span></span>
        <span><b>${compactNumber(s.replies)}</b><span>回复</span></span>
      </div>
    </div>
  </section>`
}

// 每日签到卡片（首页右侧栏）：状态取自 state.user（由 /auth/me、登录与签到接口返回）
function checkinCard() {
  const u = state.user
  if (!u) {
    return `<section class="card checkin-card" id="checkin-card">
      <div class="card-head">
        <span class="head-icon">${icon('calendar-check', 15)}</span>
        <h3 class="head-title">每日签到</h3>
      </div>
      <div class="checkin-body">
        <p class="checkin-guest">登录后每日签到即可领取积分，连续签到奖励更高。</p>
        <a class="btn btn-primary btn-sm btn-block" href="/login?next=%2Fcredits" data-link>${icon('user', 14)}登录签到</a>
      </div>
    </section>`
  }
  const checked = !!u.checked_in_today
  const streak = u.checkin_streak || 0
  const nextStreak = checked ? streak : streak > 0 ? streak + 1 : 1
  const reward = 2 + Math.min(Math.max(nextStreak - 1, 0), 5)
  return `<section class="card checkin-card" id="checkin-card">
    <div class="card-head">
      <span class="head-icon">${icon('calendar-check', 15)}</span>
      <h3 class="head-title">每日签到</h3>
      <span class="head-meta">连续 ${streak} 天</span>
    </div>
    <div class="checkin-body">
      <div class="checkin-stats">
        <div class="checkin-stat"><b>${compactNumber(u.credits || 0)}</b><span>我的积分</span></div>
        <div class="checkin-stat"><b>${streak}</b><span>连续签到</span></div>
      </div>
      <button class="btn btn-primary btn-sm btn-block checkin-btn${checked ? ' done' : ''}" type="button" data-action="checkin"${checked ? ' disabled' : ''}>
        ${checked ? `${icon('circle-check', 14)}今日已签到` : `${icon('gift', 14)}签到领 ${reward} 积分`}
      </button>
      <a class="checkin-more" href="/credits" data-link>积分规则与排行 ${icon('chevron-right', 12)}</a>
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
  return siteProfileCard() + checkinCard() + quickLinksCard() + hotTagsCard()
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
    ? threadCollection(data.items)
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
      ${viewSwitchHtml()}
      <a class="btn btn-primary btn-sm feed-new" href="/new${board ? `?board=${encodeURIComponent(board.slug)}` : ''}" data-link>${icon('plus', 14)}发布主题</a>
    </div>
    ${descLine}
    ${grid}
    ${pager(data.page, data.pages, (p) => buildQuery('/', { ...baseParams, page: p > 1 ? p : '' }))}
  </section>`

  const docTitle = tag ? `#${tag}` : title
  return { title: pageTitle(docTitle), html, rail: { kind: 'home' } }
}

/* ================================ 主题详情 ================================ */

const EMOJI_LIST = [
  '😀', '😄', '😂', '🤣', '😊', '😎', '😍', '🥳', '🤔', '😅', '😭', '😤', '😴', '🙄', '😱', '🥺',
  '👍', '👏', '🙏', '💪', '👌', '🎉', '🔥', '❤️', '💯', '✨', '⭐', '🚀', '☁️', '💡', '📌', '✅',
  '❌', '⚠️', '🛠️', '📦', '🌟', '🍉', '☕', '🐟',
]

/* 投票卡片：单选点击即投，多选勾选后提交；结果条始终可见 */
function pollHtml(t) {
  const p = t.poll
  if (!p) return ''
  const me = state.user
  const voted = p.my_votes.length > 0
  const locked = t.is_locked
  const optionsHtml = p.options
    .map((o) => {
      const pct = p.total_voters ? Math.round((o.votes / p.total_voters) * 100) : 0
      const mine = p.my_votes.includes(o.id)
      return `<button type="button" class="poll-option${mine ? ' mine' : ''}${mine && p.is_multi ? ' selected' : ''}${p.is_multi ? ' multi' : ''}${locked ? ' locked' : ''}" data-action="poll-option" data-id="${o.id}" aria-pressed="${mine}"${locked ? ' disabled' : ''}>
        <span class="poll-mark">${mine ? icon('check', 12) : ''}</span>
        <span class="poll-text">${escapeHtml(o.text)}</span>
        <span class="poll-num">${o.votes} 票 · ${pct}%</span>
        <span class="poll-bar" aria-hidden="true"><i style="width:${Math.min(100, pct)}%"></i></span>
      </button>`
    })
    .join('')

  let foot
  if (locked) {
    foot = `<span class="poll-state muted">${icon('lock', 13)}主题已锁定，投票已截止</span>`
  } else if (!me) {
    foot = `<span class="poll-state muted">${icon('info', 13)}登录后即可参与投票</span>`
  } else if (p.is_multi) {
    foot = `<span class="poll-state${voted ? ' done' : ''}">${icon(voted ? 'circle-check' : 'info', 13)}${voted ? '你已投票，可重新勾选后更新' : '可选择多个选项，然后点击提交'}</span><button class="btn btn-primary btn-sm" type="button" data-action="poll-submit">${icon('check', 13)}${voted ? '更新投票' : '提交投票'}</button>`
  } else {
    foot = `<span class="poll-state${voted ? ' done' : ''}">${icon(voted ? 'circle-check' : 'info', 13)}${voted ? '你已投票，点击其他选项可改投' : '点击一个选项即可投票'}</span>`
  }

  return `<div class="poll-card" id="poll-card" data-thread="${t.id}" data-multi="${p.is_multi ? 1 : 0}">
    <div class="poll-head">
      <span class="poll-title">${icon('bar-chart', 16)}投票</span>
      <span class="poll-sub">${p.is_multi ? '多选' : '单选'} · 共 ${p.total_voters} 人参与${voted ? ' · 你已参与' : ''}</span>
    </div>
    <div class="poll-options">${optionsHtml}</div>
    <div class="poll-foot">${foot}</div>
  </div>`
}

/* 资源下载卡片：直接下载 / 积分下载 / 回复下载三种解锁方式 */
function resourceCardHtml(t) {
  const r = t.resource
  if (!r) return ''
  const meta = RESOURCE_MODE_META[r.mode] || RESOURCE_MODE_META.direct
  const me = state.user
  const next = encodeURIComponent(`/t/${t.id}`)
  let action = ''
  let status = ''

  if (r.unlocked) {
    const label = r.mode === 'credits' && r.purchased ? '已兑换 · 立即下载' : '立即下载'
    action = `<button class="btn btn-primary resource-btn" type="button" data-action="download-resource" data-id="${r.id}">${icon('download', 15)}<span>${label}</span></button>`
    if (r.owner) status = `<span class="resource-state ok">${icon('circle-check', 13)}我发布的资源，可随时下载</span>`
    else if (r.purchased) status = `<span class="resource-state ok">${icon('circle-check', 13)}已支付 ${r.paid_credits || r.cost} 积分兑换，永久有效可重复下载</span>`
    else if (me && me.role === 'admin') status = `<span class="resource-state ok">${icon('circle-check', 13)}管理员可免费下载</span>`
    else if (r.mode === 'reply') status = `<span class="resource-state ok">${icon('circle-check', 13)}你已回复本帖，下载链接已解锁</span>`
    else status = `<span class="resource-state ok">${icon('circle-check', 13)}免费资源，点击即可下载</span>`
  } else if (r.lock_reason === 'reply') {
    status = `<span class="resource-state">${icon('lock', 13)}回复本帖后即可解锁下载链接</span>`
    action = me
      ? `<button class="btn btn-primary resource-btn" type="button" data-action="focus-reply">${icon('message-circle', 15)}<span>回复后下载</span></button>`
      : `<a class="btn btn-primary resource-btn" href="/login?next=${next}" data-link>${icon('download', 15)}<span>登录后回复下载</span></a>`
  } else if (r.lock_reason === 'credits') {
    const balance = me ? me.credits || 0 : 0
    if (!me) {
      status = `<span class="resource-state">${icon('coins', 13)}需要 ${r.cost} 积分兑换，登录后即可用积分下载</span>`
      action = `<a class="btn btn-primary resource-btn" href="/login?next=${next}" data-link>${icon('coins', 15)}<span>登录后 ${r.cost} 积分下载</span></a>`
    } else if (balance < r.cost) {
      status = `<span class="resource-state warn">${icon('coins', 13)}需要 ${r.cost} 积分，当前 ${balance}，还差 ${r.cost - balance}</span>`
      action = `<a class="btn btn-soft resource-btn" href="/credits" data-link>${icon('coins', 15)}<span>去签到赚积分</span></a>`
    } else {
      status = `<span class="resource-state">${icon('coins', 13)}支付后永久解锁，当前 ${balance} 积分，兑换后剩余 ${balance - r.cost}</span>`
      action = `<button class="btn btn-primary resource-btn" type="button" data-action="download-resource" data-id="${r.id}">${icon('coins', 15)}<span>支付 ${r.cost} 积分下载</span></button>`
    }
  } else {
    // 兜底：任何未识别的锁定状态都提示登录
    action = `<a class="btn btn-primary resource-btn" href="/login?next=${next}" data-link>${icon('download', 15)}<span>登录后下载</span></a>`
  }

  return `<div class="resource-card res-${meta.tone}" id="resource-card">
    <div class="resource-icon">${icon('package', 22)}</div>
    <div class="resource-info">
      <div class="resource-label">
        <span class="resource-title">${icon('download', 12)}资源下载</span>
        <span class="resource-mode">${icon(meta.icon, 12)}${meta.label}${r.mode === 'credits' ? ` · ${r.cost} 积分` : ''}</span>
      </div>
      <div class="resource-name">${escapeHtml(r.name)}</div>
      ${r.note ? `<p class="resource-note">${escapeHtml(r.note)}</p>` : ''}
      <div class="resource-meta">${status}</div>
    </div>
    <div class="resource-side">
      ${action}
      <span class="resource-downloads" title="累计下载次数">${icon('download', 11)}已下载 ${compactNumber(r.downloads)} 次</span>
    </div>
  </div>`
}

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
      ${r.author.signature ? `<div class="reply-signature">${escapeHtml(r.author.signature)}</div>` : ''}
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
  const emojiHtml = EMOJI_LIST.map(
    (e) => `<button type="button" class="emoji-item" data-action="insert-emoji" data-emoji="${e}" aria-label="插入表情 ${e}">${e}</button>`
  ).join('')
  return `<form class="reply-editor" id="reply-form" data-thread="${t.id}" novalidate>
    <div class="quote-bar" id="quote-bar" hidden>
      <span id="quote-text"></span>
      <button type="button" class="quote-cancel" data-action="cancel-quote" aria-label="取消引用">${icon('x', 14)}</button>
    </div>
    <div class="editor-identity">${avatarHtml(me, 26)}<span>以 <b>${escapeHtml(me.username)}</b> 的身份回复</span></div>
    ${t.has_hidden && t.hidden_locked ? `<div class="editor-unlock-tip">${icon('lock', 13)}<span>本帖包含回复可见内容，发表回复后即可解锁查看。</span></div>` : ''}
    ${t.resource && t.resource.lock_reason === 'reply' ? `<div class="editor-unlock-tip">${icon('download', 13)}<span>本帖包含「回复下载」资源，发表回复后即可解锁下载。</span></div>` : ''}
    <textarea name="content" id="reply-content" rows="4" maxlength="10000" placeholder="写下你的回复… 支持 Markdown、@提及 与表情" required></textarea>
    <div class="emoji-panel" id="emoji-panel" hidden aria-label="选择表情">${emojiHtml}</div>
    <div class="editor-foot">
      <span class="editor-hint">${icon('info', 13)} Ctrl + Enter 快速发送</span>
      <div class="editor-foot-actions">
        <button class="emoji-toggle" type="button" data-action="toggle-emoji" aria-expanded="false" aria-controls="emoji-panel">${icon('smile', 14)}<span>表情</span></button>
        <button class="btn btn-primary btn-sm" type="submit" id="reply-submit">${icon('message-circle', 14)}发表回复</button>
      </div>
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
  const canEdit = !!me && (isOwner || isAdmin) && (!t.is_locked || isAdmin)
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
        <div class="article-author">
          <a class="author-chip" href="${authorUrl}" data-link>
            ${avatarHtml(t.author, 30)}
            <span class="author-name">${escapeHtml(t.author.username)}</span>
            ${roleBadge(t.author.role)}
          </a>
          <span class="meta-item" title="发布时间">${icon('clock', 13)}${fmtDateTime(t.created_at)}</span>
          ${t.edited_at ? `<span class="meta-item meta-edited" title="最后编辑于 ${fmtDateTime(t.edited_at)}">${icon('pencil', 12)}已编辑</span>` : ''}
        </div>
        <div class="article-stats" aria-label="主题数据">
          <span class="meta-stat" title="浏览量">${icon('eye', 14)}<b>${compactNumber(t.views)}</b><span>浏览</span></span>
          <span class="meta-stat" title="回复数">${icon('message-circle', 13)}<b>${t.replies_count}</b><span>回复</span></span>
          <span class="meta-stat" title="点赞数" data-stat="likes">${icon('thumbs-up', 13)}<b>${t.likes}</b><span>点赞</span></span>
        </div>
      </div>
    </header>

    ${t.cover ? `<div class="article-cover"><img class="js-cover-img" src="${escapeHtml(t.cover)}" alt="" referrerpolicy="no-referrer"></div>` : ''}

    <div class="md-body article-body">${renderMarkdown(t.content)}</div>

    ${resourceCardHtml(t)}

    ${pollHtml(t)}

    ${t.tags.length ? `<div class="article-tags">
      <span class="article-tags-label">${icon('tag', 13)}标签</span>
      ${t.tags.map((tag) => `<a class="tag-pill" href="/?tag=${encodeURIComponent(tag)}" data-link>${escapeHtml(tag)}</a>`).join('')}
    </div>` : ''}

    ${t.author.signature ? `<div class="article-signature"><span class="signature-label">签名</span><span>${escapeHtml(t.author.signature)}</span></div>` : ''}

    <footer class="article-footer">
      <div class="article-actions">
        <button class="like-btn${t.liked ? ' active' : ''}" type="button" data-action="like-thread" data-id="${t.id}" aria-pressed="${t.liked}">
          ${icon('thumbs-up', 16)}<span>点赞</span><b class="like-count">${t.likes}</b>
        </button>
        <button class="ghost-btn fav-btn${t.favorited ? ' active' : ''}" type="button" data-action="toggle-favorite" data-id="${t.id}" aria-pressed="${t.favorited}">
          ${icon('bookmark', 15)}<span class="fav-label">${t.favorited ? '已收藏' : '收藏'}</span>${t.favorites_count > 0 ? `<b class="fav-count">${t.favorites_count}</b>` : ''}
        </button>
        <button class="ghost-btn reply-btn" type="button" data-action="focus-reply">${icon('message-circle', 15)}回复</button>
        <div class="article-more">
          <button class="link-act" type="button" data-action="copy-link">${icon('link', 14)}复制链接</button>
          ${canEdit ? `<a class="link-act" href="/t/${t.id}/edit" data-link>${icon('pencil', 14)}编辑</a>` : ''}
          ${isOwner && !isAdmin ? `<button class="link-act danger" type="button" data-action="delete-thread" data-id="${t.id}">${icon('trash', 14)}删除</button>` : ''}
        </div>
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
    </footer>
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
    title: pageTitle(t.title),
    html,
    rail: { kind: 'thread', author: t.author, hot: hot.items || [] },
  }
}

/* ================================ 发布主题 ================================ */

function composeBoardOptions(selected) {
  const sections = state.meta?.sections || []
  return sections
    .map(
      (s) =>
        `<optgroup label="${escapeHtml(s.name)}">${s.boards
          .map((b) => `<option value="${escapeHtml(b.slug)}"${b.slug === selected ? ' selected' : ''}>${escapeHtml(s.name)} / ${escapeHtml(b.name)}</option>`)
          .join('')}</optgroup>`
    )
    .join('')
}

/* 发布页 / 编辑页共用同一套表单；edit 传入主题详情（GET /threads/:id?edit=1）时进入编辑模式 */
export function renderCompose({ query, edit = null }) {
  const isEdit = !!edit
  const t = edit || null
  const selected = isEdit ? t.board.slug : query.get('board') || ''
  const res = isEdit ? t.resource || null : null
  const resMode = res ? res.mode : 'direct'
  const resCost = res && res.mode === 'credits' ? res.cost : 5
  const resTitleCount = res ? Array.from(res.name).length : 0

  const boardField = isEdit
    ? `<div class="field">
        <span class="field-label">所在版块</span>
        <div class="compose-fixed">${icon('layout-grid', 15)}<span class="chip" style="--chip:${escapeHtml(t.board.color)}">${escapeHtml(t.board.name)}</span><span class="compose-fixed-note">版块发布后不可更改</span></div>
      </div>`
    : `<label class="field">
        <span class="field-label">发布到版块</span>
        <div class="select-wrap">${icon('layout-grid', 15)}<select name="board" required>${composeBoardOptions(selected)}</select>${icon('chevron-down', 15, 'select-arrow')}</div>
      </label>`

  const pollBlock = isEdit
    ? t.poll
      ? `<div class="compose-note">${icon('bar-chart', 14)}<span>本帖已包含投票，投票发布后不可修改；标题、正文与资源仍可继续编辑。</span></div>`
      : ''
    : `<details class="advanced" id="poll-builder">
        <summary>${icon('bar-chart', 14)}高级选项：添加投票</summary>
        <div class="poll-builder">
          <label class="poll-switch"><input type="checkbox" id="poll-enable"><span class="poll-switch-ui"></span><span>为这篇主题添加投票</span></label>
          <div class="poll-builder-fields" id="poll-fields" hidden>
            <label class="poll-switch poll-switch-sm"><input type="checkbox" id="poll-multi"><span class="poll-switch-ui"></span><span>允许多选（不勾选为单选）</span></label>
            <div class="poll-options-edit" id="poll-options-edit">
              <div class="poll-opt-row"><input class="text-input poll-opt-input" type="text" maxlength="40" placeholder="选项 1" autocomplete="off"><button type="button" class="icon-act danger" data-action="poll-remove-option" aria-label="删除该选项" title="删除该选项">${icon('x', 14)}</button></div>
              <div class="poll-opt-row"><input class="text-input poll-opt-input" type="text" maxlength="40" placeholder="选项 2" autocomplete="off"><button type="button" class="icon-act danger" data-action="poll-remove-option" aria-label="删除该选项" title="删除该选项">${icon('x', 14)}</button></div>
            </div>
            <div class="poll-builder-foot">
              <button type="button" class="btn btn-soft btn-sm" data-action="poll-add-option">${icon('plus', 13)}添加选项</button>
              <span class="poll-builder-hint">2–8 个选项，每个最多 40 字，发布后不可修改</span>
            </div>
          </div>
        </div>
      </details>`

  const resSummary = res
    ? `高级选项：资源下载（当前：${RESOURCE_MODE_META[res.mode]?.label || '已附加'}）`
    : '高级选项：附加资源下载（直接 / 积分 / 回复下载）'
  const resHint = res
    ? '保存后立即生效；已兑换的用户不受影响，仍可继续下载。已附加的资源暂不支持移除，可将下载方式改为「直接下载」。'
    : isEdit
      ? '每篇主题最多附加 1 个资源，保存后立即生效；作者本人与管理员始终可以免费下载。'
      : '每篇主题最多附加 1 个资源，发布后仍可回来编辑；作者本人与管理员始终可以免费下载。'
  const resUrlPlaceholder = res
    ? '留空表示保持原下载地址不变（地址不回显，填写新链接可替换）'
    : 'https://pan.example.com/file/xxx 或文件直链'

  const html = `<section class="card compose">
    <div class="card-head">
      <span class="head-icon">${icon(isEdit ? 'pencil' : 'pen-line', 16)}</span>
      <h1 class="head-title">${isEdit ? '编辑主题' : '发布主题'}</h1>
      <span class="head-meta">${isEdit ? '保存后立即更新' : '支持 Markdown'}</span>
    </div>
    <form class="compose-form" id="compose-form" novalidate${isEdit ? ` data-edit-id="${t.id}" data-has-resource="${res ? '1' : '0'}"` : ''}>
      <div class="field-grid">
        ${boardField}
        <label class="field">
          <span class="field-label">标签 <em>最多 5 个，用逗号分隔</em></span>
          <input name="tags" type="text" maxlength="80" placeholder="例如：Cloudflare, 建站教程" value="${isEdit ? escapeHtml(t.tags.join(', ')) : ''}">
        </label>
      </div>
      <label class="field">
        <span class="field-label">标题 <em>4-80 个字</em></span>
        <div class="input-counter">
          <input name="title" type="text" maxlength="80" placeholder="一句话说清楚你想聊什么" required autocomplete="off" value="${isEdit ? escapeHtml(t.title) : ''}">
          <span class="counter" id="title-count">${isEdit ? Array.from(t.title).length : 0}/80</span>
        </div>
      </label>
      <div class="field">
        <div class="field-head">
          <span class="field-label">正文</span>
          <div class="editor-tools">
            <button type="button" class="editor-tool-btn" data-action="insert-hide" title="把选中的文字设为「回复后可见」">${icon('lock', 13)}<span>回复可见</span></button>
            <div class="editor-tabs" role="tablist">
              <button type="button" class="editor-tab active" data-editor-tab="write">编辑</button>
              <button type="button" class="editor-tab" data-editor-tab="preview">预览</button>
            </div>
          </div>
        </div>
        <textarea name="content" id="compose-content" rows="13" maxlength="20000" placeholder="支持 Markdown：**加粗**、*斜体*、行内代码、代码块、&gt; 引用、- 列表、[链接](https://...)、@提及。用 [hide]内容[/hide] 可设置回复后可见" required>${isEdit ? escapeHtml(t.content) : ''}</textarea>
        <p class="editor-tip">${icon('info', 12)}<span>小提示：先选中文字再点「回复可见」，或用 <code>[hide]内容[/hide]</code> 包裹需要回复才能看到的内容。</span></p>
        <div class="md-body compose-preview" id="compose-preview" hidden></div>
      </div>
      ${pollBlock}
      <details class="advanced" id="resource-builder"${res ? ' open' : ''}>
        <summary>${icon('package', 14)}${resSummary}</summary>
        <div class="resource-builder">
          <label class="poll-switch"><input type="checkbox" id="resource-enable"${res ? ' checked disabled' : ''}><span class="poll-switch-ui"></span><span>${res ? '已附加资源（可修改下方信息）' : '为这篇主题附加一个可下载资源'}</span></label>
          <div class="resource-builder-fields" id="resource-fields"${res ? '' : ' hidden'}>
            <label class="field">
              <span class="field-label">资源名称 <em>最多 60 字</em></span>
              <div class="input-counter">
                <input class="text-input" name="resource_name" type="text" maxlength="60" placeholder="例如：主题源码包 v1.2（含示例配置）" autocomplete="off" value="${res ? escapeHtml(res.name) : ''}">
                <span class="counter" id="resource-name-count">${resTitleCount}/60</span>
              </div>
            </label>
            <label class="field">
              <span class="field-label">下载地址 <em>${res ? '留空保持原地址不变' : '需以 http:// 或 https:// 开头'}</em></span>
              <input class="text-input" name="resource_url" type="url" maxlength="500" placeholder="${resUrlPlaceholder}" autocomplete="off" spellcheck="false">
            </label>
            <div class="field">
              <span class="field-label">下载方式</span>
              <div class="res-mode-pick" role="radiogroup" aria-label="下载方式">
                <label class="res-mode-opt">
                  <input type="radio" name="resource_mode" value="direct"${resMode === 'direct' ? ' checked' : ''}>
                  <span class="res-mode-card"><b>${icon('download', 14)}直接下载</b><em>所有人（含游客）点击即可下载，无需登录或积分</em></span>
                </label>
                <label class="res-mode-opt">
                  <input type="radio" name="resource_mode" value="credits"${resMode === 'credits' ? ' checked' : ''}>
                  <span class="res-mode-card"><b>${icon('coins', 14)}积分下载</b><em>访客支付积分兑换，兑换后永久可下载，积分全部归作者</em></span>
                </label>
                <label class="res-mode-opt">
                  <input type="radio" name="resource_mode" value="reply"${resMode === 'reply' ? ' checked' : ''}>
                  <span class="res-mode-card"><b>${icon('message-circle', 14)}回复下载</b><em>访客回复本帖后即可获取下载链接</em></span>
                </label>
              </div>
            </div>
            <label class="field" id="resource-cost-field"${resMode === 'credits' ? '' : ' hidden'}>
              <span class="field-label">所需积分 <em>1–999 的整数，访客下载时支付给作者</em></span>
              <input class="text-input" name="resource_cost" type="number" min="1" max="999" step="1" value="${resCost}" placeholder="例如：5">
            </label>
            <label class="field">
              <span class="field-label">资源说明 <em>选填，最多 100 字</em></span>
              <input class="text-input" name="resource_note" type="text" maxlength="100" placeholder="例如：解压密码 xianyu，内含源码与部署笔记" autocomplete="off" value="${res ? escapeHtml(res.note || '') : ''}">
            </label>
            <p class="resource-builder-hint">${icon('info', 12)}<span>${resHint}</span></p>
          </div>
        </div>
      </details>
      <details class="advanced">
        <summary>${icon('chevron-right', 14)}高级选项：自定义封面图</summary>
        <label class="field">
          <span class="field-label">封面图片地址（选填）</span>
          <input name="cover" type="url" maxlength="500" placeholder="https://... 留空将按版块自动生成封面" value="${isEdit && t.cover ? escapeHtml(t.cover) : ''}">
        </label>
      </details>
      <p class="form-error" id="compose-error" role="alert" hidden></p>
      <div class="compose-actions">
        <a class="btn btn-soft" href="${isEdit ? `/t/${t.id}` : '/'}" data-link>取消</a>
        <button class="btn btn-primary" type="submit" id="compose-submit">${icon(isEdit ? 'check' : 'arrow-up', 15)}${isEdit ? '保存修改' : '发布主题'}</button>
      </div>
    </form>
  </section>`

  return { title: pageTitle(isEdit ? '编辑主题' : '发布主题'), html, rail: { kind: 'home' } }
}

/* 编辑主题：先取主题详情（?edit=1 不计浏览量），校验权限后复用发布表单 */
export async function renderEdit({ id }) {
  const data = await api(`/threads/${id}?edit=1`)
  const t = data.thread
  const me = state.user
  const isAdmin = me && me.role === 'admin'
  const isOwner = me && me.username === t.author.username
  if (!me || (!isOwner && !isAdmin)) {
    return editDenied(t.id, 'lock', '无法编辑', '你无权编辑这篇主题，只有作者本人或管理员可以编辑。')
  }
  if (t.is_locked && !isAdmin) {
    return editDenied(t.id, 'lock', '主题已锁定', '主题被锁定后无法继续编辑，如需修改请联系管理员。')
  }
  return renderCompose({ query: new URLSearchParams(), edit: t })
}

function editDenied(id, iconName, title, desc) {
  const html = `<section class="card notfound">
    ${emptyState(
      iconName,
      title,
      desc,
      `<div class="nf-actions"><a class="btn btn-primary btn-sm" href="/t/${id}" data-link>${icon('chevron-left', 14)}返回主题</a></div>`
    )}
  </section>`
  return { title: pageTitle(title), html, rail: { kind: 'home' } }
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
        <h1>${isRegister ? `加入${siteName()}` : '欢迎回来'}</h1>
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

  return { title: pageTitle(isRegister ? '注册' : '登录'), html, rail: { kind: 'home' } }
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
      ? threadCollection(data.items)
      : emptyState('search', '没有找到相关内容', `换个关键词试试，或者把「${q}」发成一篇主题，让大家一起讨论。`, `<a class="btn btn-primary btn-sm" href="/new" data-link>${icon('pen-line', 14)}发布主题</a>`)
    resultHtml = `<section class="card feed search-results">
      <div class="card-head">
        <span class="head-icon">${icon('filter', 16)}</span>
        <h2 class="head-title">搜索结果</h2>
        <span class="head-meta">${data.total ? `找到 ${data.total} 条 · 第 ${data.page}/${data.pages} 页` : '共 0 条'}</span>
        ${data.total ? viewSwitchHtml() : ''}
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

  return { title: pageTitle(q ? `搜索：${q}` : '搜索'), html, rail: { kind: 'home' } }
}

/* ================================ 用户主页 ================================ */

export async function renderUser({ username }) {
  const data = await api(`/users/${encodeURIComponent(username)}`)
  const u = data.user
  const stats = u.stats || { threads: 0, replies: 0, likes: 0, followers: 0, following: 0 }
  const color = u.color || '#3b82f6'
  const c1 = mixHex(color, '#ffffff', 0.1)
  const c2 = mixHex(color, '#38bdf8', 0.55)
  const isMe = state.user && state.user.username === u.username

  const followBtn = isMe
    ? ''
    : `<button class="btn btn-sm follow-btn${u.following ? ' active' : ''}" type="button" data-action="toggle-follow" data-username="${escapeHtml(u.username)}" data-following="${u.following ? 1 : 0}" aria-pressed="${u.following}">${icon(u.following ? 'user-check' : 'user-plus', 14)}<span class="follow-label">${u.following ? '已关注' : '关注'}</span></button>`

  const banBanner = u.banned
    ? `<div class="ban-banner">${icon('ban', 18)}<div class="ban-banner-text"><b>该用户已被封禁</b><p>${u.banned_until < 0 ? '永久封禁' : `封禁至 ${fmtDateTime(u.banned_until)}`}${u.ban_reason ? ` · 原因：${escapeHtml(u.ban_reason)}` : ''}</p></div></div>`
    : ''

  const threadsHtml = data.threads.length
    ? threadCollection(data.threads)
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
          ${u.banned ? `<span class="role-badge role-banned">已封禁</span>` : ''}
          ${isMe ? '<span class="me-badge">这是你</span>' : ''}
          ${followBtn}
          <span class="user-joined">${icon('clock', 12)}${fmtDate(u.created_at)} 加入</span>
        </div>
        <p class="user-bio">${escapeHtml(u.bio || '这个人很懒，还没有写简介。')}</p>
        ${u.signature ? `<p class="user-signature">${icon('pen-line', 12)}<span>${escapeHtml(u.signature)}</span></p>` : ''}
        <div class="user-stats">
          <span><b>${stats.threads}</b>主题</span>
          <span><b>${stats.replies}</b>回复</span>
          <span><b>${compactNumber(stats.likes)}</b>获赞</span>
          <span><b class="js-follower-count">${stats.followers ?? 0}</b>粉丝</span>
          <span><b>${stats.following ?? 0}</b>关注</span>
          <span><b>${compactNumber(u.credits || 0)}</b>积分</span>
        </div>
      </div>
    </div>
    ${banBanner}
  </section>

  <section class="card user-section">
    <div class="card-head">
      <span class="head-icon">${icon('layout-grid', 16)}</span>
      <h2 class="head-title">TA 的主题</h2>
      <span class="head-meta">共 ${stats.threads} 篇</span>
      ${viewSwitchHtml()}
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

  return { title: pageTitle(`${u.username} 的主页`), html, rail: { kind: 'home' } }
}

/* ================================ 我的收藏 / 个人设置 ================================ */

export async function renderFavorites({ query }) {
  const page = parseInt(query.get('page') || '1', 10) || 1
  const data = await api('/me/favorites?page=' + page)
  const grid = data.items.length
    ? threadCollection(data.items)
    : emptyState(
        'bookmark',
        '还没有收藏的主题',
        '在主题页点击「收藏」，就能把想回来看的内容收进这里。',
        `<a class="btn btn-primary btn-sm" href="/" data-link>${icon('home', 14)}去逛逛</a>`
      )
  const html = `<section class="card feed">
    <div class="card-head">
      <span class="head-icon">${icon('bookmark', 16)}</span>
      <h1 class="head-title">我的收藏</h1>
      <span class="head-meta">共 ${data.total} 篇 · 第 ${data.page}/${data.pages} 页</span>
      ${data.total ? viewSwitchHtml() : ''}
    </div>
    ${grid}
    ${pager(data.page, data.pages, (p) => buildQuery('/favorites', { page: p > 1 ? p : '' }))}
  </section>`
  return { title: pageTitle('我的收藏'), html, rail: { kind: 'home' } }
}

export function renderSettings() {
  const me = state.user
  const u = `/u/${encodeURIComponent(me.username)}`
  const html = `<section class="card settings-card">
    <div class="card-head">
      <span class="head-icon">${icon('settings', 16)}</span>
      <h1 class="head-title">个人设置</h1>
      <span class="head-meta">资料会展示在你的主页、主题与回复中</span>
    </div>
    <div class="settings-profile settings-profile-avatar">
      <div class="avatar-edit">
        <div class="avatar-edit-preview" id="avatar-preview">${avatarHtml(me, 72)}</div>
        <div class="avatar-edit-body">
          <div class="avatar-edit-text">
            <b>${escapeHtml(me.username)}</b>
            <span>${roleBadge(me.role)}${me.role === 'admin' ? '管理员' : '社区成员'} · ${fmtDate(me.created_at)} 加入</span>
          </div>
          <div class="avatar-edit-actions">
            <button class="btn btn-primary btn-sm" type="button" data-action="avatar-pick">${icon('user-plus', 14)}上传头像</button>
            <button class="btn btn-soft btn-sm${me.avatar ? '' : ' is-hidden'}" type="button" data-action="avatar-remove" id="avatar-remove-btn">${icon('trash', 14)}移除头像</button>
            <input type="file" id="avatar-file" accept="image/png,image/jpeg,image/webp" hidden>
            <a class="btn btn-soft btn-sm" href="${u}" data-link>${icon('user', 14)}查看主页</a>
          </div>
          <span class="avatar-edit-hint">支持 JPG / PNG / WebP（原图 ≤ 5MB），会自动居中裁成 256×256 并压缩后保存</span>
        </div>
      </div>
    </div>
    <form class="settings-form" id="settings-form" novalidate>
      <label class="field">
        <span class="field-label">个人简介 <em>最多 120 字，显示在个人主页</em></span>
        <div class="textarea-counter">
          <textarea name="bio" id="settings-bio" rows="3" maxlength="120" placeholder="介绍一下你自己…">${escapeHtml(me.bio || '')}</textarea>
          <span class="counter" id="bio-count">${(me.bio || '').length}/120</span>
        </div>
      </label>
      <label class="field">
        <span class="field-label">签名档 <em>最多 80 字，显示在你发布的主题与每条回复下方</em></span>
        <div class="input-counter">
          <input name="signature" id="settings-signature" type="text" maxlength="80" value="${escapeHtml(me.signature || '')}" placeholder="例如：但行好事，莫问前程。" autocomplete="off">
          <span class="counter" id="signature-count">${(me.signature || '').length}/80</span>
        </div>
      </label>
      <p class="form-error" id="settings-error" role="alert" hidden></p>
      <div class="compose-actions">
        <a class="btn btn-soft" href="${u}" data-link>取消</a>
        <button class="btn btn-primary" type="submit" id="settings-submit">${icon('check', 15)}保存设置</button>
      </div>
    </form>
  </section>`
  return { title: pageTitle('个人设置'), html, rail: { kind: 'home' } }
}

/* ================================ 积分中心 / 通知中心 ================================ */

export async function renderCredits({ query }) {
  const page = parseInt(query.get('page') || '1', 10) || 1
  const data = await api('/me/credits?page=' + page)
  const ck = data.checkin
  const checked = !!ck.checked_today
  const streak = ck.streak || 0
  const nextStreak = ck.next_streak ?? (checked ? streak : streak + 1)
  const nextReward = ck.next_reward ?? 2 + Math.min(Math.max(nextStreak - 1, 0), 5)

  const rankRows = data.ranking
    .map(
      (r) => `<div class="credit-rank-row${r.is_me ? ' me' : ''}">
        <span class="credit-rank-num${r.rank <= 3 ? ' top' : ''}">${r.rank}</span>
        ${avatarHtml(r, 26)}
        <a class="credit-rank-name" href="/u/${encodeURIComponent(r.username)}" data-link>${escapeHtml(r.username)}</a>
        ${roleBadge(r.role)}
        <b class="credit-rank-score">${compactNumber(r.credits)}</b>
      </div>`
    )
    .join('')

  const logRows = data.logs.items.length
    ? data.logs.items
        .map(
          (l) => `<div class="credit-log-row">
            <span class="credit-log-icon">${icon('coins', 15)}</span>
            <div class="credit-log-main">
              <b>${escapeHtml(l.reason)}</b>
              <time>${fmtDateTime(l.created_at)}</time>
            </div>
            <b class="credit-log-delta">+${l.delta}</b>
          </div>`
        )
        .join('')
    : emptyState('coins', '还没有积分记录', '签到、发帖、回复或获得点赞都会产生积分流水。')

  const html = `<section class="card credits-hero">
    <div class="credits-hero-main">
      <span class="credits-hero-icon">${icon('coins', 26)}</span>
      <div class="credits-hero-text">
        <span class="credits-hero-label">我的积分</span>
        <b class="credits-hero-num">${compactNumber(data.credits)}</b>
        <span class="credits-hero-sub"><span>当前排名第 ${data.my_rank} 位</span><i class="sep">·</i><span>连续签到 ${streak} 天</span><i class="sep">·</i><span>累计签到 ${ck.total_days} 天</span></span>
      </div>
    </div>
    <div class="credits-hero-action">
      <button class="btn btn-primary checkin-btn${checked ? ' done' : ''}" type="button" data-action="checkin"${checked ? ' disabled' : ''}>
        ${checked ? `${icon('circle-check', 16)}今日已签到` : `${icon('gift', 16)}签到领 ${nextReward} 积分`}
      </button>
      <span class="credits-hero-hint">${checked ? `已连续签到 ${streak} 天，明天再来` : `今天是连续签到第 ${nextStreak} 天`}</span>
    </div>
  </section>
  <div class="credits-grid">
    <section class="card credits-card">
      <div class="card-head">
        <span class="head-icon">${icon('coins', 16)}</span>
        <h1 class="head-title">积分明细</h1>
        <span class="head-meta">共 ${data.logs.total} 条 · 第 ${data.logs.page}/${data.logs.pages} 页</span>
      </div>
      <div class="credit-logs">${logRows}</div>
      ${pager(data.logs.page, data.logs.pages, (p) => buildQuery('/credits', { page: p > 1 ? p : '' }))}
    </section>
    <div class="credits-side">
      <section class="card credits-card">
        <div class="card-head">
          <span class="head-icon">${icon('trophy', 16)}</span>
          <h2 class="head-title">积分排行</h2>
          <span class="head-meta">Top 10</span>
        </div>
        <div class="credit-ranks">${rankRows}</div>
      </section>
      <section class="card credits-card credit-rules">
        <div class="card-head">
          <span class="head-icon">${icon('info', 16)}</span>
          <h2 class="head-title">积分规则</h2>
        </div>
        <ul class="rule-list">
          <li>${icon('calendar-check', 14)}<span>每日签到 +2 分，连续签到每天多 +1，最高 +5（连续 6 天起每次 7 分）</span></li>
          <li>${icon('pen-line', 14)}<span>发布主题 +5 分</span></li>
          <li>${icon('message-circle', 14)}<span>发表回复 +1 分</span></li>
          <li>${icon('thumbs-up', 14)}<span>主题或回复被点赞 +1 分（取消点赞不扣分，给自己的内容点赞不重复奖励）</span></li>
        </ul>
      </section>
    </div>
  </div>`
  return { title: pageTitle('积分中心'), html, rail: { kind: 'home' } }
}

const NOTICE_TYPE_META = {
  reply: { label: '回复', icon: 'message-circle', color: '#3b82f6' },
  mention: { label: '提及', icon: 'at-sign', color: '#8b5cf6' },
  follow: { label: '关注', icon: 'user-plus', color: '#10b981' },
}

export async function renderNotifications({ query }) {
  const page = parseInt(query.get('page') || '1', 10) || 1
  const data = await api('/me/notifications?page=' + page)
  const items = data.items
    .map((n) => {
      const meta = NOTICE_TYPE_META[n.type] || NOTICE_TYPE_META.reply
      const actor = n.actor || { username: '已注销用户', color: '#94a3b8', role: 'user' }
      const href =
        n.type === 'follow'
          ? `/u/${encodeURIComponent(actor.username)}`
          : n.thread_id
            ? `/t/${n.thread_id}${n.reply_id ? `#reply-${n.reply_id}` : ''}`
            : '/notifications'
      let text
      if (n.type === 'follow') text = `<b>${escapeHtml(actor.username)}</b> 关注了你`
      else if (n.type === 'mention')
        text = `<b>${escapeHtml(actor.username)}</b> 在《${escapeHtml(n.thread_title || '已删除的主题')}》中 @ 了你`
      else text = `<b>${escapeHtml(actor.username)}</b> 回复了你的主题《${escapeHtml(n.thread_title || '已删除的主题')}》`
      return `<button class="notice-main${n.is_read ? '' : ' unread'}" type="button" data-action="notice-open" data-id="${n.id}" data-href="${href}">
        <span class="notice-avatar">${avatarHtml(actor, 34)}</span>
        <span class="notice-body">
          <span class="notice-text">${text}</span>
          ${n.content ? `<span class="notice-snippet">${escapeHtml(n.content)}</span>` : ''}
          <span class="notice-time">
            <span class="notice-kind" style="--kind:${meta.color}">${icon(meta.icon, 11)}${meta.label}</span>
            ${timeAgo(n.created_at)} · ${fmtDateTime(n.created_at)}
          </span>
        </span>
        ${n.is_read ? '' : '<span class="notice-dot" aria-label="未读"></span>'}
      </button>`
    })
    .join('')

  const html = `<section class="card notices-card">
    <div class="card-head">
      <span class="head-icon">${icon('bell', 16)}</span>
      <h1 class="head-title">通知中心</h1>
      <span class="head-meta">${data.unread > 0 ? `${data.unread} 条未读` : '全部已读'} · 共 ${data.total} 条</span>
      ${data.unread > 0 ? `<button class="btn btn-soft btn-sm notif-read-all" type="button" data-action="notice-read-all">${icon('check', 14)}全部标为已读</button>` : ''}
    </div>
    ${
      items
        ? `<div class="notice-list">${items}</div>`
        : emptyState('bell', '还没有通知', '当有人回复你的主题、在帖子里 @ 你或关注你时，会在这里提醒你。', `<a class="btn btn-primary btn-sm" href="/" data-link>${icon('home', 14)}去逛逛</a>`)
    }
    ${pager(data.page, data.pages, (p) => buildQuery('/notifications', { page: p > 1 ? p : '' }))}
  </section>`
  return { title: pageTitle('通知中心'), html, rail: { kind: 'home' } }
}

/* ================================ 管理后台 ================================ */

const ADMIN_TABS = [
  { key: 'overview', label: '站点概览', icon: 'layout-grid', href: '/admin' },
  { key: 'threads', label: '主题管理', icon: 'message-square', href: '/admin?tab=threads' },
  { key: 'replies', label: '回复管理', icon: 'message-circle', href: '/admin?tab=replies' },
  { key: 'users', label: '用户管理', icon: 'users', href: '/admin?tab=users' },
  { key: 'boards', label: '版块管理', icon: 'layers', href: '/admin?tab=boards' },
  { key: 'settings', label: '站点设置', icon: 'settings', href: '/admin?tab=settings' },
]

const WEEKDAYS_CN = ['日', '一', '二', '三', '四', '五', '六']

function greetingByHour(hour) {
  if (hour < 6) return '夜深了'
  if (hour < 9) return '早上好'
  if (hour < 12) return '上午好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

function adminGreeting() {
  const now = new Date()
  return {
    hello: `${greetingByHour(now.getHours())}，${state.user?.username || '管理员'}`,
    dateText: `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 · 星期${WEEKDAYS_CN[now.getDay()]}`,
  }
}

function adminShell(tab, head, bodyHtml) {
  const s = state.meta?.stats || {}
  const boardTotal = (state.meta?.sections || []).reduce((a, sec) => a + (sec.boards?.length || 0), 0)
  const navCounts = { threads: s.threads, replies: s.replies, users: s.users, boards: boardTotal }
  const items = ADMIN_TABS.map((t) => {
    const badge = ['threads', 'replies', 'users', 'boards'].includes(t.key)
      ? `<span class="adm-nav-count">${compactNumber(navCounts[t.key] ?? 0)}</span>`
      : ''
    return `<a class="adm-nav-item${t.key === tab ? ' active' : ''}" href="${t.href}" data-link${t.key === tab ? ' aria-current="page"' : ''}>${icon(t.icon, 16)}<span class="adm-nav-label">${t.label}</span>${badge}</a>`
  }).join('')
  const u = state.user
  return `<div class="adm-shell">
    <aside class="adm-side">
      <div class="adm-side-brand">
        <span class="adm-side-logo">${icon('shield', 18)}</span>
        <div class="adm-side-brand-text"><b>管理后台</b><span>${escapeHtml(siteName())} · 控制台</span></div>
      </div>
      <nav class="adm-nav" aria-label="后台导航">
        <span class="adm-nav-title">管理模块</span>
        ${items}
      </nav>
      <div class="adm-side-foot">
        <div class="adm-side-user">
          ${avatarHtml(u, 30)}
          <div class="adm-side-user-text"><b>${escapeHtml(u.username)}</b><span>管理员</span></div>
        </div>
        <a class="adm-side-link" href="/" data-link>${icon('home', 15)}<span>返回前台</span></a>
      </div>
    </aside>
    <div class="adm-content">
      <header class="adm-head">
        <div class="adm-head-main">
          <h1 class="adm-head-title">${escapeHtml(head.title)}</h1>
          <p class="adm-head-sub">${head.sub || ''}</p>
        </div>
        ${head.actions ? `<div class="adm-head-actions">${head.actions}</div>` : ''}
      </header>
      ${bodyHtml}
    </div>
  </div>`
}

export function renderAdminForbidden() {
  const html = `<section class="card notfound">
    ${emptyState(
      'lock',
      '无权访问管理后台',
      '管理后台仅对管理员开放。如果你认为这是一个误判，请联系站点管理员。',
      `<div class="nf-actions"><a class="btn btn-primary btn-sm" href="/" data-link>${icon('home', 14)}返回首页</a><a class="btn btn-soft btn-sm" href="/login?next=%2Fadmin" data-link>${icon('user', 14)}切换账号</a></div>`
    )}
  </section>`
  return { title: pageTitle('无权访问'), html, rail: { kind: 'home' } }
}

function statTile(t) {
  return `<div class="stat-tile">
    <span class="stat-icon" style="--sc:${t.color}">${icon(t.icon, 18)}</span>
    <div class="stat-text">
      <span class="stat-label">${escapeHtml(t.label)}</span>
      <b class="stat-value">${t.value}</b>
      <em class="stat-sub">${escapeHtml(t.sub)}</em>
    </div>
  </div>`
}

function adminFlagBadges(t) {
  const flags = [
    t.is_pinned ? `<span class="flag-badge flag-pin">${icon('pin', 10)}置顶</span>` : '',
    t.is_essence ? `<span class="flag-badge flag-essence">${icon('sparkles', 10)}精华</span>` : '',
    t.is_locked ? `<span class="flag-badge flag-lock">${icon('lock', 10)}锁定</span>` : '',
  ].join('')
  return flags || '<span class="flag-none">正常</span>'
}

function trendCard(trend) {
  const max = Math.max(1, ...trend.map((d) => Math.max(d.threads, d.replies)))
  const sumT = trend.reduce((a, d) => a + d.threads, 0)
  const sumR = trend.reduce((a, d) => a + d.replies, 0)
  const cols = trend
    .map((d) => {
      const ht = d.threads ? Math.max(7, Math.round((d.threads / max) * 100)) : 0
      const hr = d.replies ? Math.max(7, Math.round((d.replies / max) * 100)) : 0
      return `<div class="trend-col" title="${d.full}：${d.threads} 篇主题 / ${d.replies} 条回复">
        <div class="trend-bars">
          <span class="trend-bar trend-bar-threads" style="height:${ht}%"></span>
          <span class="trend-bar trend-bar-replies" style="height:${hr}%"></span>
        </div>
        <span class="trend-day${d.isToday ? ' today' : ''}">${d.isToday ? '今天' : d.weekday}</span>
        <span class="trend-date">${escapeHtml(d.date)}</span>
      </div>`
    })
    .join('')

  return `<section class="card adm-panel">
    <div class="card-head">
      <span class="head-icon">${icon('flame', 16)}</span>
      <h2 class="head-title">近 7 天活跃趋势</h2>
      <span class="head-meta">合计 ${sumT} 篇主题 · ${sumR} 条回复</span>
      <div class="trend-legend">
        <span class="trend-key"><i class="threads"></i>主题</span>
        <span class="trend-key"><i class="replies"></i>回复</span>
      </div>
    </div>
    <div class="trend-chart" role="img" aria-label="近 7 天每天发布的主题与回复数量">${cols}</div>
  </section>`
}

async function renderAdminOverview() {
  const data = await api('/admin/overview')
  const s = data.stats
  const avgReplies = s.threads ? (s.replies / s.threads).toFixed(1) : '0'
  const { hello, dateText } = adminGreeting()

  const tiles = [
    { label: '主题总数', value: compactNumber(s.threads), icon: 'message-square', color: '#3b82f6', sub: `今日 +${s.todayThreads}` },
    { label: '回复总数', value: compactNumber(s.replies), icon: 'message-circle', color: '#10b981', sub: `今日 +${s.todayReplies}` },
    { label: '注册用户', value: compactNumber(s.users), icon: 'users', color: '#8b5cf6', sub: `今日 +${s.todayUsers}` },
    { label: '管理员', value: compactNumber(s.admins), icon: 'shield', color: '#f59e0b', sub: '拥有管理权限' },
    { label: '累计点赞', value: compactNumber(s.likes), icon: 'thumbs-up', color: '#ec4899', sub: '主题与回复' },
    { label: '篇均回复', value: avgReplies, icon: 'zap', color: '#0ea5e9', sub: '回复总数 ÷ 主题总数' },
  ]

  const threadsHtml = data.recentThreads.length
    ? `<div class="adm-list">${data.recentThreads
        .map(
          (t) => `<a class="adm-row" href="/t/${t.id}" data-link>
            <span class="adm-dot" style="background:${escapeHtml(t.board_color)}"></span>
            <span class="adm-row-main">
              <b class="adm-row-title">${escapeHtml(t.title)}</b>
              <span class="adm-row-meta">${escapeHtml(t.author.username)} · ${escapeHtml(t.board_name)} · ${timeAgo(t.created_at)}</span>
            </span>
            <span class="adm-flags">
              ${t.is_pinned ? `<span class="flag-badge flag-pin">${icon('pin', 10)}置顶</span>` : ''}
              ${t.is_essence ? `<span class="flag-badge flag-essence">${icon('sparkles', 10)}精华</span>` : ''}
              ${t.is_locked ? `<span class="flag-badge flag-lock">${icon('lock', 10)}锁定</span>` : ''}
            </span>
            <span class="adm-row-side" title="回复数">${icon('message-circle', 12)}${t.replies_count}</span>
          </a>`
        )
        .join('')}</div>`
    : emptyState('inbox', '还没有主题', '前台还没有人发布主题。')

  const usersHtml = data.recentUsers.length
    ? `<div class="adm-list">${data.recentUsers
        .map(
          (u) => `<a class="adm-row" href="/u/${encodeURIComponent(u.username)}" data-link>
            ${avatarHtml(u, 28)}
            <span class="adm-row-main">
              <b class="adm-row-title">${escapeHtml(u.username)}${u.role === 'admin' ? ` <span class="role-badge role-admin">管理员</span>` : ''}</b>
              <span class="adm-row-meta">${fmtDate(u.created_at)} 加入 · ${u.threads} 主题 · ${u.replies} 回复</span>
            </span>
            <span class="adm-row-side">${icon('chevron-right', 14)}</span>
          </a>`
        )
        .join('')}</div>`
    : emptyState('users', '还没有用户', '')

  const repliesHtml = data.recentReplies.length
    ? `<div class="adm-list">${data.recentReplies
        .map(
          (r) => `<a class="adm-row" href="/t/${r.thread_id}#reply-${r.id}" data-link>
            ${avatarHtml(r.author, 28)}
            <span class="adm-row-main">
              <b class="adm-row-title adm-row-excerpt">${escapeHtml(r.excerpt)}</b>
              <span class="adm-row-meta">${escapeHtml(r.author.username)} 回复了《${escapeHtml(r.thread_title)}》 · ${timeAgo(r.created_at)}</span>
            </span>
            <span class="adm-row-side">#${r.floor}</span>
          </a>`
        )
        .join('')}</div>`
    : emptyState('message-square', '还没有回复', '')

  const statusItems = [
    { label: '置顶主题', value: s.pinnedThreads, icon: 'pin', color: '#3b82f6', href: '/admin?tab=threads&filter=pinned' },
    { label: '精华主题', value: s.essenceThreads, icon: 'sparkles', color: '#f59e0b', href: '/admin?tab=threads&filter=essence' },
    { label: '锁定主题', value: s.lockedThreads, icon: 'lock', color: '#ef4444', href: '/admin?tab=threads&filter=locked' },
    { label: '零回复主题', value: s.zeroReplyThreads, icon: 'message-circle', color: '#10b981', href: '/admin?tab=threads&filter=zero' },
    { label: '封禁用户', value: s.bannedUsers, icon: 'ban', color: '#f43f5e', href: '/admin?tab=users&filter=banned' },
  ]
  const statusHtml = `<div class="adm-status-grid">${statusItems
    .map(
      (it) => `<a class="adm-status" href="${it.href}" data-link>
        <span class="adm-status-icon" style="--sc:${it.color}">${icon(it.icon, 16)}</span>
        <span class="adm-status-text"><b>${compactNumber(it.value ?? 0)}</b><span>${it.label}</span></span>
        ${icon('chevron-right', 14, 'adm-status-arrow')}
      </a>`
    )
    .join('')}</div>`

  const head = {
    title: '站点概览',
    sub: `${escapeHtml(hello)} · ${dateText} · 今日新增 ${s.todayThreads} 篇主题、${s.todayReplies} 条回复、${s.todayUsers} 位用户`,
    actions: `<button class="btn btn-soft btn-sm" type="button" data-action="reload">${icon('refresh-cw', 14)}刷新数据</button><a class="btn btn-primary btn-sm" href="/new" data-link>${icon('pen-line', 14)}发布主题</a>`,
  }

  const body = `<section class="card adm-panel">
      <div class="card-head">
        <span class="head-icon">${icon('zap', 16)}</span>
        <h2 class="head-title">站点数据</h2>
        <span class="head-meta">实时统计 · 今日按北京时间计算</span>
      </div>
      <div class="admin-stats">${tiles.map(statTile).join('')}</div>
    </section>

    ${trendCard(data.trend || [])}

    <div class="adm-grid">
      <section class="card adm-panel">
        <div class="card-head">
          <span class="head-icon">${icon('clock', 16)}</span>
          <h2 class="head-title">最新主题</h2>
          <span class="head-meta">最近 ${data.recentThreads.length} 篇</span>
          <a class="adm-more" href="/admin?tab=threads" data-link>全部主题${icon('chevron-right', 13)}</a>
        </div>
        ${threadsHtml}
      </section>

      <section class="card adm-panel">
        <div class="card-head">
          <span class="head-icon">${icon('message-square', 16)}</span>
          <h2 class="head-title">最新回复</h2>
          <span class="head-meta">最近 ${data.recentReplies.length} 条</span>
          <a class="adm-more" href="/admin?tab=replies" data-link>全部回复${icon('chevron-right', 13)}</a>
        </div>
        ${repliesHtml}
      </section>

      <section class="card adm-panel">
        <div class="card-head">
          <span class="head-icon">${icon('layers', 16)}</span>
          <h2 class="head-title">内容状态</h2>
          <span class="head-meta">点击查看对应主题</span>
        </div>
        ${statusHtml}
        <p class="adm-status-note">${icon('info', 13)}<span>删除主题会同时移除其下全部回复与点赞；批量操作可在主题管理中完成。</span></p>
      </section>

      <section class="card adm-panel">
        <div class="card-head">
          <span class="head-icon">${icon('users', 16)}</span>
          <h2 class="head-title">新注册用户</h2>
          <span class="head-meta">最近 ${data.recentUsers.length} 位</span>
          <a class="adm-more" href="/admin?tab=users" data-link>全部用户${icon('chevron-right', 13)}</a>
        </div>
        ${usersHtml}
      </section>
    </div>`

  return { head, body }
}

async function renderAdminThreads(query) {
  const q = (query.get('q') || '').trim().slice(0, 40)
  const filterRaw = query.get('filter') || ''
  const filter = ['pinned', 'essence', 'locked', 'zero'].includes(filterRaw) ? filterRaw : ''
  const page = parseInt(query.get('page') || '1', 10) || 1
  const qs = new URLSearchParams({ page: String(page) })
  if (q) qs.set('q', q)
  if (filter) qs.set('filter', filter)
  const data = await api('/admin/threads?' + qs.toString())
  const counts = data.counts || {}

  const filterDefs = [
    { key: '', label: '全部', icon: 'inbox', count: counts.all },
    { key: 'pinned', label: '置顶', icon: 'pin', count: counts.pinned },
    { key: 'essence', label: '精华', icon: 'sparkles', count: counts.essence },
    { key: 'locked', label: '锁定', icon: 'lock', count: counts.locked },
    { key: 'zero', label: '零回复', icon: 'message-circle', count: counts.zero },
  ]
  const filterTabs = filterDefs
    .map(
      (f) => `<a class="adm-filter${f.key === filter ? ' active' : ''}" href="${buildQuery('/admin', { tab: 'threads', filter: f.key, q })}" data-link${f.key === filter ? ' aria-current="true"' : ''}>${icon(f.icon, 13)}<span>${f.label}</span><b>${compactNumber(f.count ?? 0)}</b></a>`
    )
    .join('')
  const filterLabel = (filterDefs.find((f) => f.key === filter) || filterDefs[0]).label

  const rows = data.items
    .map((t) => {
      const act = (flag, on, iconName, label) =>
        `<button class="icon-act${on ? ' active' : ''}" type="button" title="${on ? '取消' : ''}${label}" aria-label="${on ? '取消' : ''}${label}" data-action="admin-flag" data-id="${t.id}" data-flag="${flag}" data-value="${on ? 0 : 1}">${icon(iconName, 14)}</button>`
      return `<tr>
        <td class="adm-check-cell"><input class="adm-check" type="checkbox" data-thread-id="${t.id}" data-title="${escapeHtml(t.title)}" data-pinned="${t.is_pinned ? 1 : 0}" data-essence="${t.is_essence ? 1 : 0}" data-locked="${t.is_locked ? 1 : 0}" aria-label="选择主题：${escapeHtml(t.title)}"></td>
        <td class="adm-col-title">
          <a class="adm-title" href="/t/${t.id}" data-link title="${escapeHtml(t.title)}">${escapeHtml(t.title)}</a>
          <div class="adm-meta-row">
            <span class="chip" style="--chip:${escapeHtml(t.board.color)}">${escapeHtml(t.board.name)}</span>
            ${adminFlagBadges(t)}
            <span class="adm-sub-inline">#${t.id} · ${fmtDateTime(t.created_at)}</span>
          </div>
        </td>
        <td><a class="adm-author" href="/u/${encodeURIComponent(t.author.username)}" data-link>${avatarHtml(t.author, 20)}<span>${escapeHtml(t.author.username)}</span></a></td>
        <td>
          <span class="adm-nums">
            <span title="回复数">${icon('message-circle', 12)}${t.replies_count}</span>
            <span title="浏览量">${icon('eye', 12)}${compactNumber(t.views)}</span>
            <span title="点赞数">${icon('thumbs-up', 12)}${t.likes}</span>
          </span>
        </td>
        <td>
          <div class="adm-actions">
            ${act('is_pinned', t.is_pinned, 'pin', '置顶')}
            ${act('is_essence', t.is_essence, 'sparkles', '加精')}
            ${act('is_locked', t.is_locked, 'lock', '锁定')}
            <button class="icon-act danger" type="button" title="删除主题" aria-label="删除主题" data-action="delete-thread" data-id="${t.id}">${icon('trash', 14)}</button>
          </div>
        </td>
      </tr>`
    })
    .join('')

  const tableHtml = data.items.length
    ? `<div class="adm-table-wrap">
        <table class="adm-table adm-table-threads">
          <colgroup><col style="width:2.6rem"><col><col style="width:6.8rem"><col style="width:7.6rem"><col style="width:9.4rem"></colgroup>
          <thead><tr><th class="adm-check-cell"><input type="checkbox" id="adm-check-all" aria-label="全选当前页主题"></th><th>主题</th><th>作者</th><th>数据</th><th>操作</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`
    : emptyState(
        'search',
        q ? '没有匹配的主题' : filter ? `没有「${filterLabel}」主题` : '还没有主题',
        q ? `没有找到与「${q}」相关的主题，换个关键词或筛选条件试试。` : filter ? '当前筛选条件下没有主题，切换其他状态看看。' : '前台还没有人发布主题。'
      )

  const head = {
    title: '主题管理',
    sub: `共 ${data.total} 篇主题 · ${filter === '' ? '全部状态' : filterLabel}${q ? ` · 搜索「${escapeHtml(q)}」` : ''} · 第 ${data.page}/${data.pages} 页`,
    actions: `<a class="btn btn-soft btn-sm" href="/new" data-link>${icon('plus', 14)}发布主题</a>`,
  }

  const body = `<section class="card feed">
    <form class="adm-toolbar" id="admin-thread-search" novalidate>
      <label class="adm-search">${icon('search', 15)}<input name="q" type="search" value="${escapeHtml(q)}" maxlength="40" placeholder="搜索主题标题或作者用户名…" autocomplete="off"></label>
      <button class="btn btn-soft btn-sm" type="submit">${icon('search', 14)}搜索</button>
      ${q ? `<a class="btn btn-soft btn-sm" href="${buildQuery('/admin', { tab: 'threads', filter })}" data-link>清除搜索</a>` : ''}
      <input type="hidden" name="filter" value="${escapeHtml(filter)}">
      <span class="adm-toolbar-note">行内按钮即时生效；勾选多篇可批量处理</span>
    </form>
    <div class="adm-filters" role="tablist" aria-label="按状态筛选主题">${filterTabs}</div>
    <div class="adm-batchbar" id="adm-batchbar" hidden>
      <span class="adm-batch-info">${icon('circle-check', 15)}已选 <b id="adm-sel-count">0</b> 篇主题</span>
      <div class="adm-batch-actions">
        <button class="mini-btn" type="button" data-action="admin-batch" data-flag="pin"><span data-batch-label>置顶</span></button>
        <button class="mini-btn" type="button" data-action="admin-batch" data-flag="essence"><span data-batch-label>加精</span></button>
        <button class="mini-btn" type="button" data-action="admin-batch" data-flag="lock"><span data-batch-label>锁定</span></button>
        <button class="mini-btn danger" type="button" data-action="admin-batch" data-flag="delete">${icon('trash', 13)}<span>删除</span></button>
      </div>
      <button class="adm-batch-clear" type="button" data-action="admin-clear-sel">清空选择</button>
    </div>
    ${tableHtml}
    ${pager(data.page, data.pages, (p) => buildQuery('/admin', { tab: 'threads', filter, q, page: p > 1 ? p : '' }))}
  </section>`

  return { head, body }
}

async function renderAdminReplies(query) {
  const q = (query.get('q') || '').trim().slice(0, 40)
  const page = parseInt(query.get('page') || '1', 10) || 1
  const qs = new URLSearchParams({ page: String(page) })
  if (q) qs.set('q', q)
  const data = await api('/admin/replies?' + qs.toString())

  const rows = data.items
    .map(
      (r) => `<tr>
        <td class="adm-col-reply">
          <p class="adm-reply-text" title="${escapeHtml(r.excerpt)}">${escapeHtml(r.excerpt)}</p>
          <div class="adm-meta-row">
            <a class="adm-reply-thread" href="/t/${r.thread.id}#reply-${r.id}" data-link title="${escapeHtml(r.thread.title)}">${icon('message-square', 12)}<span>${escapeHtml(r.thread.title)}</span></a>
            <span class="adm-sub-inline" title="${fmtDateTime(r.created_at)}">#${r.floor}${r.quote_username ? ` · 引用 @${escapeHtml(r.quote_username)}` : ''} · ${timeAgo(r.created_at)}</span>
          </div>
        </td>
        <td><a class="adm-author" href="/u/${encodeURIComponent(r.author.username)}" data-link>${avatarHtml(r.author, 20)}<span>${escapeHtml(r.author.username)}</span></a></td>
        <td><span class="adm-nums"><span title="点赞数">${icon('thumbs-up', 12)}${r.likes}</span></span></td>
        <td>
          <div class="adm-actions">
            <a class="icon-act" href="/t/${r.thread.id}#reply-${r.id}" data-link title="查看原帖" aria-label="查看原帖">${icon('external', 14)}</a>
            <button class="icon-act danger" type="button" title="删除回复" aria-label="删除回复" data-action="delete-reply" data-id="${r.id}">${icon('trash', 14)}</button>
          </div>
        </td>
      </tr>`
    )
    .join('')

  const tableHtml = data.items.length
    ? `<div class="adm-table-wrap">
        <table class="adm-table adm-table-replies">
          <colgroup><col><col style="width:7rem"><col style="width:4.6rem"><col style="width:5.6rem"></colgroup>
          <thead><tr><th>回复内容</th><th>作者</th><th>点赞</th><th>操作</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`
    : emptyState('search', q ? '没有匹配的回复' : '还没有回复', q ? `没有找到与「${q}」相关的回复，换个关键词试试。` : '前台还没有人发表回复。')

  const head = {
    title: '回复管理',
    sub: `共 ${data.total} 条回复${q ? ` · 搜索「${escapeHtml(q)}」` : ''} · 第 ${data.page}/${data.pages} 页`,
  }

  const body = `<section class="card feed">
    <form class="adm-toolbar" id="admin-reply-search" novalidate>
      <label class="adm-search">${icon('search', 15)}<input name="q" type="search" value="${escapeHtml(q)}" maxlength="40" placeholder="搜索回复内容、主题标题或用户名…" autocomplete="off"></label>
      <button class="btn btn-soft btn-sm" type="submit">${icon('search', 14)}搜索</button>
      ${q ? `<a class="btn btn-soft btn-sm" href="/admin?tab=replies" data-link>清除</a>` : ''}
      <span class="adm-toolbar-note">删除回复后，所在主题的楼层会自动重新编号</span>
    </form>
    ${tableHtml}
    ${pager(data.page, data.pages, (p) => buildQuery('/admin', { tab: 'replies', q, page: p > 1 ? p : '' }))}
  </section>`

  return { head, body }
}

async function renderAdminUsers(query) {
  const q = (query.get('q') || '').trim().slice(0, 24)
  const filterRaw = query.get('filter') || ''
  const filter = filterRaw === 'banned' ? 'banned' : ''
  const roleRaw = query.get('role') || ''
  const role = !filter && ['admin', 'user'].includes(roleRaw) ? roleRaw : ''
  const page = parseInt(query.get('page') || '1', 10) || 1
  const qs = new URLSearchParams({ page: String(page) })
  if (q) qs.set('q', q)
  if (role) qs.set('role', role)
  if (filter) qs.set('filter', filter)
  const data = await api('/admin/users?' + qs.toString())
  const me = state.user
  const counts = data.counts || {}

  const filterDefs = [
    { key: 'all', label: '全部', icon: 'users', count: counts.all, role: '', filter: '' },
    { key: 'admin', label: '管理员', icon: 'shield', count: counts.admins, role: 'admin', filter: '' },
    { key: 'user', label: '普通用户', icon: 'user', count: counts.users, role: 'user', filter: '' },
    { key: 'banned', label: '已封禁', icon: 'ban', count: counts.banned, role: '', filter: 'banned' },
  ]
  const activeKey = filter === 'banned' ? 'banned' : role === 'admin' ? 'admin' : role === 'user' ? 'user' : 'all'
  const filterTabs = filterDefs
    .map(
      (f) => `<a class="adm-filter${f.key === activeKey ? ' active' : ''}" href="${buildQuery('/admin', { tab: 'users', role: f.role, filter: f.filter, q })}" data-link${f.key === activeKey ? ' aria-current="true"' : ''}>${icon(f.icon, 13)}<span>${f.label}</span><b>${compactNumber(f.count ?? 0)}</b></a>`
    )
    .join('')
  const filterLabel = (filterDefs.find((f) => f.key === activeKey) || filterDefs[0]).label

  const rows = data.items
    .map((u) => {
      const isSelf = me && me.id === u.id
      const roleNext = u.role === 'admin' ? 'user' : 'admin'
      const banUntil = u.banned_until < 0 ? '永久封禁' : `封禁至 ${fmtDateTime(u.banned_until)}`
      const actions = isSelf
        ? '<span class="adm-self-tag">当前登录账号</span>'
        : `<button class="mini-btn" type="button" data-action="admin-role" data-id="${u.id}" data-role="${roleNext}" data-name="${escapeHtml(u.username)}">${icon(roleNext === 'admin' ? 'shield' : 'user', 13)}<span>${roleNext === 'admin' ? '设为管理员' : '取消管理员'}</span></button>
           <button class="mini-btn" type="button" data-action="admin-reset-password" data-id="${u.id}" data-name="${escapeHtml(u.username)}">${icon('key', 13)}<span>重置密码</span></button>
           ${u.role === 'admin'
             ? ''
             : u.banned
               ? `<button class="mini-btn" type="button" data-action="admin-unban" data-id="${u.id}" data-name="${escapeHtml(u.username)}">${icon('circle-check', 13)}<span>解除封禁</span></button>`
               : `<button class="mini-btn danger" type="button" data-action="admin-ban" data-id="${u.id}" data-name="${escapeHtml(u.username)}">${icon('ban', 13)}<span>封禁</span></button>`}
           <button class="mini-btn danger" type="button" data-action="admin-delete-user" data-id="${u.id}" data-name="${escapeHtml(u.username)}" data-threads="${u.threads}" data-replies="${u.replies}">${icon('trash', 13)}<span>删除</span></button>`
      return `<tr>
        <td>
          <div class="adm-user-cell">
            ${avatarHtml(u, 30)}
            <div class="adm-user-text">
              <div class="adm-user-line">
                <a class="adm-user-name" href="/u/${encodeURIComponent(u.username)}" data-link>${escapeHtml(u.username)}</a>
                ${u.role === 'admin' ? '<span class="role-badge role-admin">管理员</span>' : '<span class="role-badge role-user">普通用户</span>'}
                ${u.banned ? '<span class="role-badge role-banned">已封禁</span>' : ''}
              </div>
              <span class="adm-user-bio">${escapeHtml(u.bio || '还没有填写简介')}</span>
              ${u.banned ? `<span class="adm-user-bio adm-ban-note">${icon('ban', 11)}<span>${banUntil}${u.ban_reason ? ` · ${escapeHtml(u.ban_reason)}` : ''}</span></span>` : ''}
            </div>
          </div>
        </td>
        <td title="最近活跃：${fmtDateTime(u.last_seen_at)}">
          <span class="adm-time">${u.threads} 主题 · ${u.replies} 回复</span>
          <span class="adm-sub">${fmtDate(u.created_at)} 加入 · ${timeAgo(u.last_seen_at)}活跃</span>
        </td>
        <td><div class="adm-actions adm-user-actions">${actions}</div></td>
      </tr>`
    })
    .join('')

  const tableHtml = data.items.length
    ? `<div class="adm-table-wrap">
        <table class="adm-table adm-table-users">
          <colgroup><col><col style="width:11.6rem"><col style="width:21.5rem"></colgroup>
          <thead><tr><th>用户</th><th>内容与活跃</th><th>操作</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`
    : emptyState('users', '没有匹配的用户', q ? `没有找到用户名包含「${q}」的用户。` : filter === 'banned' ? '当前没有被封禁的用户。' : role ? '当前角色筛选下没有用户。' : '还没有注册用户。')

  const head = {
    title: '用户管理',
    sub: `共 ${data.total} 位用户 · ${filterLabel}${q ? ` · 搜索「${escapeHtml(q)}」` : ''} · 第 ${data.page}/${data.pages} 页`,
  }

  const body = `<section class="card feed">
    <form class="adm-toolbar" id="admin-user-search" novalidate>
      <label class="adm-search">${icon('search', 15)}<input name="q" type="search" value="${escapeHtml(q)}" maxlength="24" placeholder="按用户名搜索…" autocomplete="off"></label>
      <button class="btn btn-soft btn-sm" type="submit">${icon('search', 14)}搜索</button>
      ${q ? `<a class="btn btn-soft btn-sm" href="${buildQuery('/admin', { tab: 'users', role, filter })}" data-link>清除搜索</a>` : ''}
      <input type="hidden" name="role" value="${escapeHtml(role)}">
      <input type="hidden" name="filter" value="${escapeHtml(filter)}">
      <span class="adm-toolbar-note">封禁会立即清空该用户的登录会话；重置密码同样会使其重新登录</span>
    </form>
    <div class="adm-filters" role="tablist" aria-label="按角色或状态筛选用户">${filterTabs}</div>
    ${tableHtml}
    ${pager(data.page, data.pages, (p) => buildQuery('/admin', { tab: 'users', role, filter, q, page: p > 1 ? p : '' }))}
  </section>`

  return { head, body }
}

async function renderAdminSettings() {
  const data = await api('/admin/settings')
  const s = data.settings || {}
  const links = data.links || []

  const textFields = [
    { key: 'site_name', label: '站点名称', max: 20, hint: '显示在导航栏与页面标题' },
    { key: 'site_tagline', label: '站点标语', max: 30, hint: '用于首页默认标题后缀' },
    { key: 'site_summary', label: '站点简介', max: 60, hint: '右侧站点资料卡里的一句话介绍' },
    { key: 'footer_text', label: '页脚版权', max: 120, hint: '页脚最后一行文字' },
  ]
  const areaFields = [
    { key: 'announcement', label: '全站公告', max: 200, rows: 2, hint: '最多 200 字 · 留空则不显示，会展示在除后台外所有页面顶部' },
    { key: 'site_description', label: 'SEO 描述', max: 160, rows: 2, hint: '最多 160 字 · 写入页面 meta description 与 RSS' },
  ]

  const inputHtml = textFields
    .map(
      (f) => `<label class="field">
        <span class="field-label">${f.label} <em>最多 ${f.max} 字 · ${f.hint}</em></span>
        <div class="input-counter">
          <input name="${f.key}" type="text" maxlength="${f.max}" value="${escapeHtml(s[f.key] || '')}" data-counter="${f.key}" autocomplete="off">
          <span class="counter" id="count-${f.key}">${(s[f.key] || '').length}/${f.max}</span>
        </div>
      </label>`
    )
    .join('')

  const areaHtml = areaFields
    .map(
      (f) => `<label class="field">
        <span class="field-label">${f.label} <em>${f.hint}</em></span>
        <div class="textarea-counter">
          <textarea name="${f.key}" rows="${f.rows}" maxlength="${f.max}" data-counter="${f.key}">${escapeHtml(s[f.key] || '')}</textarea>
          <span class="counter" id="count-${f.key}">${(s[f.key] || '').length}/${f.max}</span>
        </div>
      </label>`
    )
    .join('')

  const linkRows = links
    .map(
      (l) => `<div class="adm-link-row">
        <div class="adm-link-main">
          <b>${escapeHtml(l.name)}</b>
          <a href="${escapeHtml(l.url)}" target="_blank" rel="noopener">${escapeHtml(l.url)}</a>
          ${l.description ? `<span class="adm-link-desc">${escapeHtml(l.description)}</span>` : ''}
        </div>
        <span class="adm-link-sort">排序 ${l.sort}</span>
        <div class="adm-actions">
          <button class="mini-btn" type="button" data-action="admin-link-edit" data-id="${l.id}" data-name="${escapeHtml(l.name)}" data-url="${escapeHtml(l.url)}" data-description="${escapeHtml(l.description || '')}" data-sort="${l.sort}">${icon('pencil', 13)}<span>编辑</span></button>
          <button class="mini-btn danger" type="button" data-action="admin-link-delete" data-id="${l.id}" data-name="${escapeHtml(l.name)}">${icon('trash', 13)}<span>删除</span></button>
        </div>
      </div>`
    )
    .join('')

  const head = {
    title: '站点设置',
    sub: '修改站点名称、公告、页脚与友情链接，保存后立即在前台生效',
  }

  const body = `<section class="card settings-card adm-settings-card">
    <div class="card-head">
      <span class="head-icon">${icon('settings', 16)}</span>
      <h2 class="head-title">基础信息</h2>
      <span class="head-meta">所有访客可见</span>
    </div>
    <form class="settings-form" id="admin-settings-form" novalidate>
      <div class="adm-settings-grid">${inputHtml}</div>
      ${areaHtml}
      <p class="form-error" id="admin-settings-error" role="alert" hidden></p>
      <div class="compose-actions">
        <button class="btn btn-primary" type="submit" id="admin-settings-submit">${icon('check', 15)}保存站点设置</button>
      </div>
    </form>
  </section>

  <section class="card feed adm-links-card">
    <div class="card-head">
      <span class="head-icon">${icon('link', 16)}</span>
      <h2 class="head-title">友情链接</h2>
      <span class="head-meta">共 ${links.length} 个 · 展示在首页页脚</span>
      <button class="btn btn-primary btn-sm" type="button" data-action="admin-link-new">${icon('plus', 14)}添加友链</button>
    </div>
    ${
      links.length
        ? `<div class="adm-link-list">${linkRows}</div>`
        : emptyState('link', '还没有友情链接', '添加友链后会展示在网站页脚，可随时编辑或删除。')
    }
  </section>`

  return { head, body }
}


/* ================================ 版块管理 ================================ */

export const BOARD_ICON_CHOICES = [
  'chat', 'message-circle', 'message-square', 'code', 'package', 'box', 'book', 'download', 'flame', 'sparkles',
  'tag', 'link', 'globe', 'cloud', 'server', 'layers', 'coffee', 'help', 'flag', 'crown', 'settings', 'shield',
  'zap', 'key', 'pen-line', 'filter', 'bar-chart', 'trophy', 'gift', 'megaphone', 'at-sign', 'bookmark',
  'smile', 'reply', 'home', 'inbox', 'user', 'users', 'clock', 'eye', 'pin', 'lock', 'thumbs-up', 'share', 'search',
]

async function renderAdminBoards() {
  const data = await api('/admin/boards')
  const sections = data.sections || []
  const boardTotal = data.board_total ?? sections.reduce((a, sec) => a + sec.boards.length, 0)
  const threadTotal = sections.reduce((a, sec) => a + (sec.thread_count || 0), 0)

  const sectionHtml = sections
    .map((sec) => {
      const boardRows = sec.boards.length
        ? sec.boards
            .map(
              (b) => `<div class="adm-board-row">
          <span class="adm-board-icon" style="--bc:${escapeHtml(b.color)}">${icon(b.icon, 17)}</span>
          <div class="adm-board-main">
            <div class="adm-board-name-line">
              <b class="adm-board-name">${escapeHtml(b.name)}</b>
              <code class="adm-slug">${escapeHtml(b.slug)}</code>
              <span class="adm-board-threads">${b.threads} 篇主题</span>
              <span class="adm-board-sort">排序 ${b.sort}</span>
            </div>
            ${b.description ? `<span class="adm-board-desc">${escapeHtml(b.description)}</span>` : '<span class="adm-board-desc muted">还没有版块说明</span>'}
          </div>
          <div class="adm-actions">
            <button class="mini-btn" type="button" data-action="admin-board-edit" data-id="${b.id}" data-section-id="${b.section_id}" data-name="${escapeHtml(b.name)}" data-slug="${escapeHtml(b.slug)}" data-description="${escapeHtml(b.description || '')}" data-icon="${escapeHtml(b.icon)}" data-color="${escapeHtml(b.color)}" data-sort="${b.sort}" data-threads="${b.threads}">${icon('pencil', 13)}<span>编辑</span></button>
            <button class="mini-btn danger" type="button" data-action="admin-board-delete" data-id="${b.id}" data-name="${escapeHtml(b.name)}" data-threads="${b.threads}">${icon('trash', 13)}<span>删除</span></button>
          </div>
        </div>`
            )
            .join('')
        : `<div class="adm-board-empty">${icon('box', 15)}<span>该分区还没有版块，点击右上角「新建版块」添加第一个版块。</span></div>`

      return `<section class="card adm-section-card">
        <div class="card-head adm-section-head">
          <span class="adm-section-dot" style="background:${escapeHtml(sec.color)}"></span>
          <h2 class="head-title">${escapeHtml(sec.name)}</h2>
          <code class="adm-slug">${escapeHtml(sec.slug)}</code>
          <span class="head-meta">${sec.boards.length} 个版块 · ${sec.thread_count} 篇主题 · 排序 ${sec.sort}</span>
          <div class="adm-section-actions">
            <button class="mini-btn" type="button" data-action="admin-section-edit" data-id="${sec.id}" data-name="${escapeHtml(sec.name)}" data-slug="${escapeHtml(sec.slug)}" data-color="${escapeHtml(sec.color)}" data-sort="${sec.sort}">${icon('pencil', 13)}<span>编辑分区</span></button>
            <button class="mini-btn danger" type="button" data-action="admin-section-delete" data-id="${sec.id}" data-name="${escapeHtml(sec.name)}" data-boards="${sec.boards.length}">${icon('trash', 13)}<span>删除分区</span></button>
            <button class="btn btn-primary btn-sm" type="button" data-action="admin-board-new" data-section-id="${sec.id}">${icon('plus', 14)}新建版块</button>
          </div>
        </div>
        <div class="adm-board-list">${boardRows}</div>
      </section>`
    })
    .join('')

  const head = {
    title: '版块管理',
    sub: `共 ${data.section_total ?? sections.length} 个分区 · ${boardTotal} 个版块 · ${threadTotal} 篇主题 · 修改后前台导航与发帖页立即生效`,
    actions: `<button class="btn btn-primary btn-sm" type="button" data-action="admin-section-new">${icon('plus', 14)}新建分区</button>`,
  }

  const body = sections.length
    ? `<div class="adm-boards-wrap">${sectionHtml}</div>`
    : `<section class="card feed">${emptyState(
        'layers',
        '还没有分区',
        '先创建一个分区，再在分区下添加版块，前台左侧导航与发帖页会自动同步。',
        `<button class="btn btn-primary btn-sm" type="button" data-action="admin-section-new">${icon('plus', 14)}新建分区</button>`
      )}</section>`

  return { head, body }
}

export async function renderAdmin({ query }) {
  if (!state.user || state.user.role !== 'admin') return renderAdminForbidden()
  const tabParam = query?.get('tab') || 'overview'
  const tab = ADMIN_TABS.some((t) => t.key === tabParam) ? tabParam : 'overview'
  let view
  if (tab === 'threads') view = await renderAdminThreads(query)
  else if (tab === 'replies') view = await renderAdminReplies(query)
  else if (tab === 'users') view = await renderAdminUsers(query)
  else if (tab === 'boards') view = await renderAdminBoards()
  else if (tab === 'settings') view = await renderAdminSettings()
  else view = await renderAdminOverview()
  const label = (ADMIN_TABS.find((t) => t.key === tab) || ADMIN_TABS[0]).label
  return { title: pageTitle(`${label} · 管理后台`), html: adminShell(tab, view.head, view.body), rail: { kind: 'home' }, layout: 'admin' }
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
  return { title: pageTitle('页面不存在'), html, rail: { kind: 'home' } }
}

export function renderErrorView(message) {
  const html = `<section class="card notfound">
    ${emptyState('alert', '加载失败', message || '服务暂时不可用，请稍后再试。', `<button class="btn btn-primary btn-sm" type="button" data-action="reload">${icon('zap', 14)}重新加载</button>`)}
  </section>`
  return { title: pageTitle('加载失败'), html, rail: { kind: 'home' } }
}
