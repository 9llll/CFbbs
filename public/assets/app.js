// 应用入口：路由、全局壳层（导航 / 分区 / 右侧栏 / 抽屉）、事件委托
import { api } from './api.js'
import { icon, brandMark } from './icons.js'
import { escapeHtml, avatarHtml, buildQuery, toast, randomPassword } from './util.js'
import { renderMarkdown } from './markdown.js'
import { state, setUser, setViewMode } from './store.js'
import * as views from './views.js'

const THEME_KEY = 'xy-theme'
let currentRail = { kind: 'home' }
let quoteTarget = null
let renderToken = 0

const $ = (id) => document.getElementById(id)

/* ------------------------------ 主题（浅色 / 深色） ------------------------------ */

function getPreferredTheme() {
  const saved = localStorage.getItem(THEME_KEY)
  if (saved === 'dark' || saved === 'light') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme)
  const btn = $('theme-btn')
  if (btn) {
    btn.innerHTML = theme === 'dark' ? icon('sun', 18) : icon('moon', 18)
    btn.setAttribute('aria-label', theme === 'dark' ? '切换到浅色模式' : '切换到深色模式')
  }
}

function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'
  localStorage.setItem(THEME_KEY, next)
  applyTheme(next)
}

/* ------------------------------ 导航栏账号区 ------------------------------ */

function renderNavAuth() {
  const el = $('nav-auth')
  const u = state.user
  // 顶部通知铃铛与未读角标（未登录时隐藏）
  const bell = $('nav-bell')
  const badge = $('nav-unread')
  if (bell) bell.hidden = !u
  if (badge) {
    const n = u ? u.unread || 0 : 0
    badge.hidden = n <= 0
    badge.textContent = n > 99 ? '99+' : String(n)
  }
  if (!el) return
  if (!u) {
    el.innerHTML = `<a class="btn-login" href="/login" data-link>登录</a>`
    return
  }
  const unread = u.unread || 0
  el.innerHTML = `<div class="user-menu" id="user-menu">
    <button class="user-trigger" type="button" data-action="toggle-dropdown" aria-haspopup="menu" aria-expanded="false" aria-label="账号菜单">
      ${avatarHtml(u, 32)}${icon('chevron-down', 14, 'user-caret')}
    </button>
    <div class="nav-panel user-panel" role="menu">
      <div class="user-panel-head">
        ${avatarHtml(u, 38)}
        <div class="user-panel-meta">
          <b>${escapeHtml(u.username)}</b>
          <span>${u.role === 'admin' ? '管理员' : '社区成员'} · ${u.credits ?? 0} 积分</span>
        </div>
      </div>
      <div class="panel-sep"></div>
      <a class="panel-item" href="/notifications" data-link role="menuitem">${icon('bell', 15)}通知中心${unread > 0 ? `<span class="panel-badge">${unread > 99 ? '99+' : unread}</span>` : ''}</a>
      <a class="panel-item" href="/credits" data-link role="menuitem">${icon('coins', 15)}积分中心</a>
      <a class="panel-item" href="/u/${encodeURIComponent(u.username)}" data-link role="menuitem">${icon('user', 15)}个人主页</a>
      <a class="panel-item" href="/favorites" data-link role="menuitem">${icon('bookmark', 15)}我的收藏</a>
      <a class="panel-item" href="/settings" data-link role="menuitem">${icon('settings', 15)}个人设置</a>
      <a class="panel-item" href="/new" data-link role="menuitem">${icon('pen-line', 15)}发布主题</a>
      ${u.role === 'admin' ? `<a class="panel-item" href="/admin" data-link role="menuitem">${icon('shield', 15)}管理后台</a>` : ''}
      <button class="panel-item danger" type="button" data-action="logout" role="menuitem">${icon('log-out', 15)}退出登录</button>
    </div>
  </div>`
}

/* ------------------------------ 左侧分区导航 ------------------------------ */

function catListHtml(compact = false) {
  const meta = state.meta
  if (!meta) return ''
  const q = new URLSearchParams(location.search)
  const isHome = location.pathname === '/' || location.pathname === ''
  const activeBoard = isHome ? q.get('board') || '' : ''
  const activeSection = isHome ? q.get('section') || '' : ''
  return meta.sections
    .map((sec) => {
      const secActive = isHome && !activeBoard && activeSection === sec.slug
      const secCount = (sec.boards || []).reduce((a, b) => a + (b.thread_count || 0), 0)
      const head = `<a class="cat-item${secActive ? ' active' : ''}" href="/?section=${encodeURIComponent(sec.slug)}" data-link>
          <span class="cat-dot" style="background:${escapeHtml(sec.color)}"></span>
          <span class="cat-name">${escapeHtml(sec.name)}</span>
          <span class="cat-count">${secCount}</span>
        </a>`
      const subs = (sec.boards || [])
        .map((b) => {
          const active = isHome && activeBoard === b.slug
          return `<a class="cat-item cat-sub${active ? ' active' : ''}" href="/?board=${encodeURIComponent(b.slug)}" data-link>
            <span class="cat-dot" style="background:${escapeHtml(b.color)}"></span>
            <span class="cat-name">${escapeHtml(b.name)}</span>
            <span class="cat-count">${b.thread_count}</span>
          </a>`
        })
        .join('')
      return `<div class="cat-group">${head}${subs}</div>`
    })
    .join('')
}

function renderLeftNav() {
  const el = $('left-nav')
  if (!el) return
  el.innerHTML = `<section class="card side-card">
    <div class="card-head">
      <span class="head-icon">${icon('layout-grid', 15)}</span>
      <h2 class="head-title">社区分区</h2>
    </div>
    <nav class="cat-list" aria-label="社区分区">${catListHtml()}</nav>
  </section>`
}

/* ------------------------------ 移动端抽屉 ------------------------------ */

function renderDrawer() {
  const root = $('drawer-root')
  if (!root) return
  const u = state.user
  const siteName = state.meta?.settings?.site_name || '羡鱼社区'
  const account = u
    ? `<div class="drawer-user">${avatarHtml(u, 38)}<div><b>${escapeHtml(u.username)}</b><span>${u.role === 'admin' ? '管理员' : '社区成员'} · ${u.credits ?? 0} 积分</span></div></div>
       <a class="drawer-link" href="/new" data-link>${icon('pen-line', 16)}发布主题</a>
       <a class="drawer-link" href="/notifications" data-link>${icon('bell', 16)}通知中心${u.unread > 0 ? `<span class="drawer-badge">${u.unread > 99 ? '99+' : u.unread}</span>` : ''}</a>
       <a class="drawer-link" href="/credits" data-link>${icon('coins', 16)}积分中心</a>
       <a class="drawer-link" href="/u/${encodeURIComponent(u.username)}" data-link>${icon('user', 16)}个人主页</a>
       <a class="drawer-link" href="/favorites" data-link>${icon('bookmark', 16)}我的收藏</a>
       <a class="drawer-link" href="/settings" data-link>${icon('settings', 16)}个人设置</a>
       ${u.role === 'admin' ? `<a class="drawer-link" href="/admin" data-link>${icon('shield', 16)}管理后台</a>` : ''}
       <button class="drawer-link danger" type="button" data-action="logout">${icon('log-out', 16)}退出登录</button>`
    : `<div class="drawer-auth">
         <a class="btn btn-primary" href="/login" data-link>登录</a>
         <a class="btn btn-soft" href="/register" data-link>注册</a>
       </div>`

  root.innerHTML = `<div class="drawer-backdrop" data-action="close-drawer"></div>
    <aside class="drawer-panel" id="drawer-panel" role="dialog" aria-modal="true" aria-label="导航菜单">
      <div class="drawer-head">
        <a class="brand" href="/" data-link>
          <span class="brand-mark">${brandMark(20)}</span>
          <span class="brand-name">${escapeHtml(siteName)}</span>
        </a>
        <button class="icon-btn" type="button" data-action="close-drawer" aria-label="关闭菜单">${icon('x', 18)}</button>
      </div>
      <div class="drawer-scroll">
        <div class="drawer-links">
          <a class="drawer-link" href="/" data-link>${icon('home', 16)}首页</a>
          <a class="drawer-link" href="/?sort=hot" data-link>${icon('flame', 16)}热门讨论</a>
          <a class="drawer-link" href="/?sort=essence" data-link>${icon('sparkles', 16)}精华帖</a>
          <a class="drawer-link" href="/search" data-link>${icon('search', 16)}搜索</a>
        </div>
        <div class="drawer-section-title">社区分区</div>
        <nav class="drawer-cats" aria-label="社区分区">${catListHtml(true)}</nav>
        <div class="drawer-section-title">账号</div>
        <div class="drawer-account">${account}</div>
      </div>
    </aside>`
}

function openDrawer() {
  renderDrawer()
  const root = $('drawer-root')
  requestAnimationFrame(() => {
    document.body.classList.add('drawer-open')
    root.querySelector('.drawer-panel')?.classList.add('open')
    root.querySelector('.drawer-backdrop')?.classList.add('open')
  })
}

function closeDrawer() {
  if (!document.body.classList.contains('drawer-open')) return
  document.body.classList.remove('drawer-open')
  const root = $('drawer-root')
  if (!root) return
  root.querySelector('.drawer-panel')?.classList.remove('open')
  root.querySelector('.drawer-backdrop')?.classList.remove('open')
  setTimeout(() => {
    if (!document.body.classList.contains('drawer-open')) root.innerHTML = ''
  }, 260)
}

/* ------------------------------ 下拉菜单 ------------------------------ */

function closeDropdowns(except = null) {
  document.querySelectorAll('.nav-dropdown.open, .user-menu.open').forEach((el) => {
    if (el === except) return
    el.classList.remove('open')
    const btn = el.querySelector('[aria-haspopup]')
    if (btn) btn.setAttribute('aria-expanded', 'false')
  })
}

/* ------------------------------ 路由 ------------------------------ */

function parseRoute() {
  const pathname = location.pathname.replace(/\/+$/, '') || '/'
  const query = new URLSearchParams(location.search)
  if (pathname === '/') return { name: 'home', query }
  let m = pathname.match(/^\/t\/(\d+)\/edit$/)
  if (m) return { name: 'edit', id: parseInt(m[1], 10), query }
  m = pathname.match(/^\/t\/(\d+)$/)
  if (m) return { name: 'thread', id: parseInt(m[1], 10), query }
  m = pathname.match(/^\/u\/([^/]+)$/)
  if (m) {
    let username = m[1]
    try {
      username = decodeURIComponent(username)
    } catch {}
    return { name: 'user', username, query }
  }
  if (pathname === '/new') return { name: 'new', query }
  if (pathname === '/login') return { name: 'auth', mode: 'login', query }
  if (pathname === '/register') return { name: 'auth', mode: 'register', query }
  if (pathname === '/search') return { name: 'search', query }
  if (pathname === '/favorites') return { name: 'favorites', query }
  if (pathname === '/settings') return { name: 'settings', query }
  if (pathname === '/credits') return { name: 'credits', query }
  if (pathname === '/notifications') return { name: 'notifications', query }
  if (pathname === '/admin') return { name: 'admin', query }
  return { name: 'notfound', query }
}

function navigate(path, opts = {}) {
  const url = new URL(path, location.origin)
  if (url.origin !== location.origin) return
  history[opts.replace ? 'replaceState' : 'pushState'](null, '', url.pathname + url.search + url.hash)
  renderRoute({ scrollTop: !url.hash })
}

function scrollToHash(hash) {
  if (!hash || hash.length < 2) return
  const el = document.getElementById(hash.slice(1))
  if (!el) return
  requestAnimationFrame(() => {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.classList.add('flash')
    setTimeout(() => el.classList.remove('flash'), 1800)
  })
}

function highlightNav(route) {
  const isHot = route.name === 'home' && route.query.get('sort') === 'hot'
  document.querySelectorAll('.nav-center .nav-link[data-nav]').forEach((a) => {
    const key = a.dataset.nav
    const active = (key === 'home' && route.name === 'home' && !isHot) || (key === 'hot' && isHot)
    a.classList.toggle('active', active)
  })
}

async function renderRoute({ scrollTop = true } = {}) {
  const token = ++renderToken
  let route = parseRoute()
  closeModal()
  closeDropdowns()
  closeDrawer()
  if (scrollTop) window.scrollTo(0, 0)

  // 未登录访问发布页 / 我的收藏 / 个人设置 / 积分 / 通知 / 管理后台 → 去登录
  const loginNeeded =
    route.name === 'new' ||
    route.name === 'edit' ||
    route.name === 'favorites' ||
    route.name === 'settings' ||
    route.name === 'credits' ||
    route.name === 'notifications' ||
    route.name === 'admin'
  if (loginNeeded && !state.user) {
    const next = encodeURIComponent(route.name === 'admin' ? '/admin' + (location.search || '') : location.pathname + location.search)
    history.replaceState(null, '', `/login?next=${next}`)
    route = parseRoute()
  }
  // 已登录访问登录/注册页 → 回首页或 next
  if (route.name === 'auth' && state.user) {
    const nextRaw = route.query.get('next') || '/'
    const next = nextRaw.startsWith('/') && !nextRaw.startsWith('//') ? nextRaw : '/'
    history.replaceState(null, '', next)
    route = parseRoute()
  }
  highlightNav(route)

  let view
  try {
    if (route.name === 'home') view = await views.renderHome({ query: route.query })
    else if (route.name === 'thread') view = await views.renderThread({ id: route.id })
    else if (route.name === 'edit') view = await views.renderEdit({ id: route.id })
    else if (route.name === 'user') view = await views.renderUser({ username: route.username })
    else if (route.name === 'new') view = views.renderCompose({ query: route.query })
    else if (route.name === 'auth') view = views.renderAuth({ mode: route.mode, query: route.query })
    else if (route.name === 'search') view = await views.renderSearch({ query: route.query })
    else if (route.name === 'favorites') view = await views.renderFavorites({ query: route.query })
    else if (route.name === 'settings') view = views.renderSettings()
    else if (route.name === 'credits') view = await views.renderCredits({ query: route.query })
    else if (route.name === 'notifications') view = await views.renderNotifications({ query: route.query })
    else if (route.name === 'admin') view = await views.renderAdmin({ query: route.query })
    else view = views.renderNotFound()
  } catch (err) {
    if (token !== renderToken) return
    if (err && err.status === 404 && (route.name === 'thread' || route.name === 'edit')) {
      view = views.renderNotFound('这篇主题不存在，可能已被删除。')
    } else if (err && err.status === 404 && route.name === 'user') {
      view = views.renderNotFound('这位用户不存在，可能用户名有误。')
    } else if (err && err.status === 403 && route.name === 'admin') {
      view = views.renderAdminForbidden()
    } else {
      console.error('[route]', err)
      view = views.renderErrorView(err && err.message)
    }
  }
  if (token !== renderToken) return

  document.title = view.title
  document.body.classList.toggle('admin-layout', view.layout === 'admin')
  const noticeHtml = view.layout === 'admin' ? '' : views.siteNoticeHtml()
  $('main').innerHTML = noticeHtml + view.html
  currentRail = view.rail || { kind: 'home' }
  $('right-rail').innerHTML = views.renderRightRail(currentRail)
  renderLeftNav()
  applySiteSettings()
  quoteTarget = null
  bindCoverFallbacks()
  if (location.hash) scrollToHash(location.hash)
}

function reloadRoute(opts = {}) {
  return renderRoute({ scrollTop: false, ...opts })
}

/* ------------------------------ 数据刷新 ------------------------------ */

async function refreshMeta() {
  try {
    state.meta = await api('/meta')
    renderLeftNav()
    applySiteSettings()
    if (currentRail.kind !== 'thread') {
      $('right-rail').innerHTML = views.renderRightRail(currentRail)
    }
  } catch {
    /* 忽略：下次导航会重新获取 */
  }
}

// 把后台保存的站点设置应用到静态外壳：品牌名、meta 描述、页脚与友链
function applySiteSettings() {
  const s = state.meta?.settings || {}
  const name = s.site_name || '羡鱼社区'
  document.querySelectorAll('.navbar .brand-name').forEach((el) => {
    el.textContent = name
  })
  const brand = document.querySelector('.navbar .brand')
  if (brand) brand.setAttribute('aria-label', `${name} 首页`)
  const desc = document.querySelector('meta[name="description"]')
  if (desc && s.site_description) desc.setAttribute('content', s.site_description)
  const rss = document.querySelector('link[rel="alternate"][type="application/rss+xml"]')
  if (rss) rss.setAttribute('title', name)
  const footerCopy = $('footer-copy')
  if (footerCopy) footerCopy.textContent = s.footer_text || `© 2026 ${name}. All Rights Reserved.`
  const friends = $('footer-friends')
  const links = state.meta?.links || []
  if (friends) {
    friends.innerHTML = links
      .map((l) => `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener">${escapeHtml(l.name)}</a>`)
      .join('<span class="sep">/</span>')
  }
  const sep = $('footer-friend-sep')
  if (sep) sep.hidden = links.length === 0
}

function bindCoverFallbacks() {
  document.querySelectorAll('img.js-cover-img').forEach((img) => {
    if (img.dataset.bound) return
    img.dataset.bound = '1'
    img.addEventListener('error', () => {
      img.style.display = 'none'
    })
  })
}

/* ------------------------------ 交互操作 ------------------------------ */

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {}
    ta.remove()
    return ok
  }
}

function goLogin() {
  const next = encodeURIComponent(location.pathname + location.search)
  navigate(`/login?next=${next}`)
}

async function toggleLike(type, id, btn) {
  if (!state.user) {
    toast('登录后才能点赞哦', 'info')
    goLogin()
    return
  }
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    const res = await api(`/${type === 'thread' ? 'threads' : 'replies'}/${id}/like`, { method: 'POST' })
    btn.classList.toggle('active', res.liked)
    btn.setAttribute('aria-pressed', String(res.liked))
    const countEl = btn.querySelector('.like-count')
    if (countEl) countEl.textContent = type === 'thread' ? String(res.likes) : res.likes > 0 ? String(res.likes) : '赞'
    if (type === 'thread') {
      const likeStat = document.querySelector('.article-stats [data-stat="likes"] b')
      if (likeStat) likeStat.textContent = String(res.likes)
    }
  } catch (err) {
    toast(err.message || '操作失败，请稍后再试', 'error')
  } finally {
    delete btn.dataset.busy
  }
}

function startQuote(btn) {
  if (!state.user) {
    toast('登录后才能回复哦', 'info')
    goLogin()
    return
  }
  const form = $('reply-form')
  if (!form) return
  quoteTarget = { username: btn.dataset.username, floor: btn.dataset.floor }
  const bar = $('quote-bar')
  const txt = $('quote-text')
  if (bar && txt) {
    txt.textContent = `引用 #${quoteTarget.floor} @${quoteTarget.username} 的回复`
    bar.hidden = false
  }
  const ta = $('reply-content')
  if (ta) {
    ta.focus()
    ta.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

function cancelQuote() {
  quoteTarget = null
  const bar = $('quote-bar')
  if (bar) bar.hidden = true
}

async function deleteReply(id) {
  const inAdmin = parseRoute().name === 'admin'
  if (!window.confirm('确定删除这条回复吗？删除后楼层会重新编号。')) return
  try {
    const res = await api(`/replies/${id}`, { method: 'DELETE' })
    toast('回复已删除', 'success')
    await refreshMeta()
    if (inAdmin) {
      await reloadRoute()
      return
    }
    history.replaceState(null, '', `/t/${res.thread_id}`)
    await reloadRoute()
  } catch (err) {
    toast(err.message || '删除失败', 'error')
  }
}

async function deleteThread(id) {
  if (!window.confirm('确定删除这篇主题吗？主题下的所有回复也会一并删除，且无法恢复。')) return
  try {
    await api(`/threads/${id}`, { method: 'DELETE' })
    toast('主题已删除', 'success')
    await refreshMeta()
    if (parseRoute().name === 'admin') await reloadRoute()
    else navigate('/')
  } catch (err) {
    toast(err.message || '删除失败', 'error')
  }
}

async function adminSetRole(btn) {
  const id = btn.dataset.id
  const name = btn.dataset.name || ''
  const role = btn.dataset.role
  const label = role === 'admin' ? `确定将「${name}」设为管理员吗？对方将可以置顶、加精、锁定和删除任意内容。` : `确定取消「${name}」的管理员身份吗？`
  if (!window.confirm(label)) return
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    await api(`/admin/users/${id}`, { method: 'PATCH', body: { role } })
    toast(role === 'admin' ? `已将 ${name} 设为管理员` : `已取消 ${name} 的管理员身份`, 'success')
    await reloadRoute()
  } catch (err) {
    toast(err.message || '操作失败', 'error')
  } finally {
    delete btn.dataset.busy
  }
}

async function adminDeleteUser(btn) {
  const { id, name = '', threads = '0', replies = '0' } = btn.dataset
  const extra = Number(threads) + Number(replies) > 0 ? `其名下的 ${threads} 篇主题、${replies} 条回复及所有点赞也会一并删除，` : '该账号的登录会话会被立即清空，'
  if (!window.confirm(`确定删除用户「${name}」吗？${extra}且无法恢复。`)) return
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    await api(`/admin/users/${id}`, { method: 'DELETE' })
    toast(`用户 ${name} 已删除`, 'success')
    refreshMeta()
    await reloadRoute()
  } catch (err) {
    toast(err.message || '删除失败', 'error')
    delete btn.dataset.busy
  }
}

async function adminFlag(btn) {
  const id = btn.dataset.id
  const flag = btn.dataset.flag
  const value = btn.dataset.value === '1'
  try {
    await api(`/threads/${id}`, { method: 'PATCH', body: { [flag]: value } })
    const label = flag === 'is_pinned' ? (value ? '已置顶' : '已取消置顶') : flag === 'is_essence' ? (value ? '已加精' : '已取消精华') : value ? '已锁定' : '已解锁'
    toast(label, 'success')
    await refreshMeta()
    await reloadRoute()
  } catch (err) {
    toast(err.message || '操作失败', 'error')
  }
}

/* ------------------------------ 收藏 / 投票 / 关注 / 表情 ------------------------------ */

async function toggleFavorite(btn) {
  if (!state.user) {
    toast('登录后才能收藏主题', 'info')
    goLogin()
    return
  }
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    const res = await api(`/threads/${btn.dataset.id}/favorite`, { method: 'POST' })
    btn.classList.toggle('active', res.favorited)
    btn.setAttribute('aria-pressed', String(res.favorited))
    const label = btn.querySelector('.fav-label')
    if (label) label.textContent = res.favorited ? '已收藏' : '收藏'
    let count = btn.querySelector('.fav-count')
    if (res.favorites_count > 0) {
      if (!count) {
        count = document.createElement('b')
        count.className = 'fav-count'
        btn.appendChild(count)
      }
      count.textContent = String(res.favorites_count)
    } else if (count) {
      count.remove()
    }
    toast(res.favorited ? '已收藏，可在「我的收藏」中查看' : '已取消收藏', 'success')
  } catch (err) {
    toast(err.message || '操作失败', 'error')
  } finally {
    delete btn.dataset.busy
  }
}

async function pollOption(btn) {
  if (!state.user) {
    toast('登录后才能参与投票', 'info')
    goLogin()
    return
  }
  const card = btn.closest('.poll-card')
  if (!card || btn.disabled) return
  // 多选：先在本地切换选中状态，再由「提交投票」统一提交
  if (card.dataset.multi === '1') {
    const on = btn.classList.toggle('selected')
    btn.setAttribute('aria-pressed', String(on))
    return
  }
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    await api(`/threads/${card.dataset.thread}/vote`, { method: 'POST', body: { option_ids: [Number(btn.dataset.id)] } })
    toast('投票成功', 'success')
    await reloadRoute()
  } catch (err) {
    toast(err.message || '投票失败', 'error')
    delete btn.dataset.busy
  }
}

async function pollSubmit(btn) {
  const card = btn.closest('.poll-card')
  if (!card) return
  const ids = Array.from(card.querySelectorAll('.poll-option.selected')).map((el) => Number(el.dataset.id))
  if (!ids.length) {
    toast('请至少选择一个选项', 'info')
    return
  }
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    await api(`/threads/${card.dataset.thread}/vote`, { method: 'POST', body: { option_ids: ids } })
    toast('投票成功', 'success')
    await reloadRoute()
  } catch (err) {
    toast(err.message || '投票失败', 'error')
    delete btn.dataset.busy
  }
}

async function toggleFollow(btn) {
  if (!state.user) {
    toast('登录后才能关注用户', 'info')
    goLogin()
    return
  }
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    const res = await api(`/users/${encodeURIComponent(btn.dataset.username)}/follow`, { method: 'POST' })
    btn.classList.toggle('active', res.following)
    btn.setAttribute('aria-pressed', String(res.following))
    btn.dataset.following = res.following ? '1' : '0'
    btn.innerHTML = `${icon(res.following ? 'user-check' : 'user-plus', 14)}<span class="follow-label">${res.following ? '已关注' : '关注'}</span>`
    const cnt = document.querySelector('.js-follower-count')
    if (cnt) cnt.textContent = String(res.followers)
    toast(res.following ? `已关注 ${btn.dataset.username}` : `已取消关注 ${btn.dataset.username}`, 'success')
  } catch (err) {
    toast(err.message || '操作失败', 'error')
  } finally {
    delete btn.dataset.busy
  }
}

function toggleEmoji(btn) {
  const panel = $('emoji-panel')
  if (!panel) return
  const show = panel.hidden
  panel.hidden = !show
  btn.setAttribute('aria-expanded', String(show))
}

function insertEmoji(btn) {
  const ta = $('reply-content')
  if (!ta) return
  const emoji = btn.dataset.emoji || ''
  const start = ta.selectionStart ?? ta.value.length
  const end = ta.selectionEnd ?? ta.value.length
  ta.value = ta.value.slice(0, start) + emoji + ta.value.slice(end)
  const pos = start + emoji.length
  ta.focus()
  ta.setSelectionRange(pos, pos)
  ta.dispatchEvent(new Event('input', { bubbles: true }))
}

function pollAddOption() {
  const wrap = $('poll-options-edit')
  if (!wrap) return
  const rows = wrap.querySelectorAll('.poll-opt-row')
  if (rows.length >= 8) {
    toast('投票最多支持 8 个选项', 'info')
    return
  }
  const row = document.createElement('div')
  row.className = 'poll-opt-row'
  row.innerHTML = `<input class="text-input poll-opt-input" type="text" maxlength="40" placeholder="选项 ${rows.length + 1}" autocomplete="off"><button type="button" class="icon-act danger" data-action="poll-remove-option" aria-label="删除该选项" title="删除该选项">${icon('x', 14)}</button>`
  wrap.appendChild(row)
  row.querySelector('input')?.focus()
}

function pollRemoveOption(btn) {
  const wrap = $('poll-options-edit')
  if (!wrap) return
  const rows = wrap.querySelectorAll('.poll-opt-row')
  if (rows.length <= 2) {
    toast('投票至少需要 2 个选项', 'info')
    return
  }
  btn.closest('.poll-opt-row')?.remove()
  wrap.querySelectorAll('.poll-opt-row input').forEach((inp, i) => {
    inp.placeholder = `选项 ${i + 1}`
  })
}

function togglePollFields(checkbox) {
  const fields = $('poll-fields')
  if (!fields) return
  fields.hidden = !checkbox.checked
  if (checkbox.checked) $('poll-options-edit')?.querySelector('input')?.focus()
}

function insertHide() {
  const ta = $('compose-content')
  if (!ta) return
  const start = ta.selectionStart ?? 0
  const end = ta.selectionEnd ?? 0
  const selected = ta.value.slice(start, end) || '在这里填写回复后可见的内容'
  const wrapped = `[hide]\n${selected}\n[/hide]`
  ta.value = ta.value.slice(0, start) + wrapped + ta.value.slice(end)
  ta.focus()
  const innerStart = start + '[hide]\n'.length
  ta.setSelectionRange(innerStart, innerStart + selected.length)
  toast('已插入回复可见内容块，读者回复本帖后即可查看', 'info')
}

/* ------------------------------ 管理后台交互 ------------------------------ */

const BATCH_TEXT = {
  pin: { on: '置顶', off: '取消置顶', doneOn: '已置顶', doneOff: '已取消置顶' },
  essence: { on: '加精', off: '取消精华', doneOn: '已加精', doneOff: '已取消精华' },
  lock: { on: '锁定', off: '解锁', doneOn: '已锁定', doneOff: '已解锁' },
}

function getCheckedThreads() {
  return Array.from(document.querySelectorAll('.adm-check:checked'))
}

function updateBatchBar() {
  const bar = $('adm-batchbar')
  if (!bar) return
  const checks = Array.from(document.querySelectorAll('.adm-check'))
  const selected = checks.filter((c) => c.checked)
  const count = selected.length
  const counter = $('adm-sel-count')
  if (counter) counter.textContent = String(count)
  bar.hidden = count === 0
  const all = $('adm-check-all')
  if (all) {
    all.checked = checks.length > 0 && count === checks.length
    all.indeterminate = count > 0 && count < checks.length
  }
  bar.querySelectorAll('[data-batch-label]').forEach((labelEl) => {
    const btn = labelEl.closest('[data-action="admin-batch"]')
    const flag = btn?.dataset.flag
    const text = BATCH_TEXT[flag]
    if (!text) return
    const dataKey = flag === 'pin' ? 'pinned' : flag
    const allOn = selected.every((c) => c.dataset[dataKey] === '1')
    labelEl.textContent = allOn ? text.off : text.on
    btn.dataset.mode = allOn ? 'off' : 'on'
    btn.classList.toggle('active', allOn)
  })
}

function adminClearSelection() {
  document.querySelectorAll('.adm-check').forEach((c) => {
    c.checked = false
  })
  updateBatchBar()
}

async function adminBatch(btn) {
  const flag = btn.dataset.flag
  const ids = getCheckedThreads().map((c) => Number(c.dataset.threadId))
  if (!ids.length) return
  const text = BATCH_TEXT[flag]
  let action
  let confirmText
  if (flag === 'delete') {
    action = 'delete'
    confirmText = `确定删除选中的 ${ids.length} 篇主题吗？这些主题下的全部回复与点赞也会一并删除，且无法恢复。`
  } else if (text) {
    const on = btn.dataset.mode !== 'off'
    action = on ? flag : `un${flag}`
    confirmText = on
      ? `确定对选中的 ${ids.length} 篇主题执行「${text.on}」吗？`
      : `确定取消选中的 ${ids.length} 篇主题的「${text.on}」吗？`
  } else {
    return
  }
  if (!window.confirm(confirmText)) return
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    const res = await api('/admin/threads/batch', { method: 'POST', body: { ids, action } })
    const affected = res.affected ?? ids.length
    let done
    if (flag === 'delete') done = `已删除 ${affected} 篇主题`
    else done = `${action.startsWith('un') ? text.doneOff : text.doneOn}（${affected} 篇）`
    toast(done, 'success')
    await refreshMeta()
    await reloadRoute()
  } catch (err) {
    toast(err.message || '批量操作失败', 'error')
    delete btn.dataset.busy
  }
}

function openModal(html) {
  const root = $('modal-root')
  if (!root) return
  root.innerHTML = `<div class="modal-backdrop"><div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">${html}</div></div>`
  document.body.classList.add('modal-open')
  const focusEl = root.querySelector('input')
  if (focusEl) {
    setTimeout(() => {
      focusEl.focus()
      if (focusEl.select) focusEl.select()
    }, 30)
  }
}

function closeModal() {
  const root = $('modal-root')
  if (!root || !root.innerHTML) return
  root.innerHTML = ''
  document.body.classList.remove('modal-open')
}

function adminResetPassword(btn) {
  const { id, name = '' } = btn.dataset
  const pwd = randomPassword(10)
  openModal(`<div class="modal-head">
      <span class="modal-icon">${icon('key', 18)}</span>
      <div class="modal-head-text">
        <h3 class="modal-title" id="modal-title">重置密码</h3>
        <p class="modal-sub">为用户「${escapeHtml(name)}」设置一个新的登录密码</p>
      </div>
      <button class="icon-btn modal-x" type="button" data-action="modal-close" aria-label="关闭">${icon('x', 16)}</button>
    </div>
    <form class="modal-form" id="admin-reset-form" data-id="${escapeHtml(String(id))}" data-name="${escapeHtml(name)}" novalidate>
      <label class="modal-label" for="reset-password">新密码</label>
      <div class="modal-input-row">
        <input class="text-input" id="reset-password" name="password" type="text" value="${pwd}" minlength="6" maxlength="72" autocomplete="off" spellcheck="false">
        <button class="btn btn-soft btn-sm" type="button" data-action="modal-gen-password">${icon('refresh-cw', 14)}换一个</button>
      </div>
      <p class="modal-hint">${icon('info', 13)}<span>6–72 位字符。保存后该用户的所有登录会话会立即失效，需要用新密码重新登录；请通过可信渠道告知对方。</span></p>
      <p class="form-error" id="reset-error" hidden></p>
      <div class="modal-actions">
        <button class="btn btn-soft btn-sm" type="button" data-action="modal-close">取消</button>
        <button class="btn btn-primary btn-sm" type="submit" id="reset-submit">${icon('check', 14)}确认重置</button>
      </div>
    </form>`)
}

async function submitResetPassword(form) {
  const { id, name = '' } = form.dataset
  const password = form.password.value.trim()
  const errEl = $('reset-error')
  if (errEl) errEl.hidden = true
  if (password.length < 6 || password.length > 72) {
    if (errEl) {
      errEl.textContent = '密码长度需在 6-72 位之间'
      errEl.hidden = false
    }
    form.password.focus()
    return
  }
  const submitBtn = $('reset-submit')
  if (submitBtn) {
    submitBtn.disabled = true
    submitBtn.textContent = '保存中…'
  }
  try {
    await api(`/admin/users/${encodeURIComponent(id)}/password`, { method: 'POST', body: { password } })
    closeModal()
    toast(`已将「${name}」的密码重置为 ${password}，原登录会话已失效`, 'success', 6000)
  } catch (err) {
    if (errEl) {
      errEl.textContent = err.message || '重置失败，请稍后再试'
      errEl.hidden = false
    }
    if (submitBtn) {
      submitBtn.disabled = false
      submitBtn.innerHTML = `${icon('check', 14)}确认重置`
    }
  }
}

function adminBan(btn) {
  const { id, name = '' } = btn.dataset
  openModal(`<div class="modal-head">
      <span class="modal-icon danger">${icon('ban', 18)}</span>
      <div class="modal-head-text">
        <h3 class="modal-title" id="modal-title">封禁用户</h3>
        <p class="modal-sub">封禁「${escapeHtml(name)}」后，对方将立即退出登录，且无法登录、发帖或回复</p>
      </div>
      <button class="icon-btn modal-x" type="button" data-action="modal-close" aria-label="关闭">${icon('x', 16)}</button>
    </div>
    <form class="modal-form" id="admin-ban-form" data-id="${escapeHtml(String(id))}" data-name="${escapeHtml(name)}" novalidate>
      <label class="modal-label" for="ban-days">封禁时长</label>
      <select class="text-input" id="ban-days" name="days">
        <option value="1">1 天</option>
        <option value="3">3 天</option>
        <option value="7" selected>7 天</option>
        <option value="30">30 天</option>
        <option value="0">永久封禁</option>
      </select>
      <label class="modal-label" for="ban-reason">封禁原因</label>
      <input class="text-input" id="ban-reason" name="reason" type="text" maxlength="80" value="违反社区规则" autocomplete="off">
      <p class="modal-hint">${icon('info', 13)}<span>原因会展示在对方登录时的提示以及个人主页的封禁标识旁；封禁可随时解除。</span></p>
      <p class="form-error" id="ban-error" hidden></p>
      <div class="modal-actions">
        <button class="btn btn-soft btn-sm" type="button" data-action="modal-close">取消</button>
        <button class="btn btn-danger btn-sm" type="submit" id="ban-submit">${icon('ban', 14)}确认封禁</button>
      </div>
    </form>`)
}

async function submitBan(form) {
  const { id, name = '' } = form.dataset
  const days = parseInt(form.elements.namedItem('days')?.value, 10)
  const reason = form.reason.value.trim()
  const errEl = $('ban-error')
  if (errEl) errEl.hidden = true
  if (!Number.isInteger(days) || days < 0) {
    if (errEl) {
      errEl.textContent = '请选择封禁时长'
      errEl.hidden = false
    }
    return
  }
  const submitBtn = $('ban-submit')
  if (submitBtn) {
    submitBtn.disabled = true
    submitBtn.textContent = '处理中…'
  }
  try {
    await api(`/admin/users/${encodeURIComponent(id)}/ban`, { method: 'POST', body: { days, reason } })
    closeModal()
    toast(`已封禁「${name}」${days === 0 ? '（永久）' : ` ${days} 天`}，其登录会话已失效`, 'success', 4200)
    await reloadRoute()
  } catch (err) {
    if (errEl) {
      errEl.textContent = err.message || '封禁失败，请稍后再试'
      errEl.hidden = false
    }
    if (submitBtn) {
      submitBtn.disabled = false
      submitBtn.innerHTML = `${icon('ban', 14)}确认封禁`
    }
  }
}

async function adminUnban(btn) {
  const { id, name = '' } = btn.dataset
  if (!window.confirm(`确定解除对「${name}」的封禁吗？解除后对方可以立即重新登录。`)) return
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    await api(`/admin/users/${encodeURIComponent(id)}/unban`, { method: 'POST' })
    toast(`已解除对「${name}」的封禁`, 'success')
    await reloadRoute()
  } catch (err) {
    toast(err.message || '操作失败', 'error')
    delete btn.dataset.busy
  }
}

async function submitSettings(form) {
  const bio = form.bio.value.trim()
  const signature = form.signature.value.trim()
  const errEl = $('settings-error')
  const btn = $('settings-submit')
  if (errEl) errEl.hidden = true
  if (bio.length > 120) return showFormError('settings-error', '个人简介最多 120 字')
  if (signature.length > 80) return showFormError('settings-error', '签名档最多 80 字')
  btn.disabled = true
  btn.textContent = '保存中…'
  try {
    const res = await api('/auth/me', { method: 'PATCH', body: { bio, signature } })
    setUser(res.user)
    renderNavAuth()
    toast('个人设置已保存', 'success')
  } catch (err) {
    showFormError('settings-error', err.message || '保存失败，请稍后再试')
  } finally {
    btn.disabled = false
    btn.innerHTML = `${icon('check', 15)}保存设置`
  }
}

/* ------------------------------ 签到 / 通知 / 后台站点设置 ------------------------------ */

async function doCheckin(btn) {
  if (!state.user) {
    toast('登录后才能签到', 'info')
    goLogin()
    return
  }
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    const res = await api('/me/checkin', { method: 'POST', body: {} })
    state.user.credits = res.credits
    state.user.checked_in_today = true
    state.user.checkin_streak = res.streak
    renderNavAuth()
    toast(`签到成功，获得 ${res.reward} 积分（连续签到 ${res.streak} 天）`, 'success')
  } catch (err) {
    if (err && err.status === 409) {
      // 已在其他页面签到过：同步最新状态
      try {
        const me = await api('/auth/me')
        if (me.user) {
          setUser(me.user)
          renderNavAuth()
        }
      } catch {}
    }
    toast(err.message || '签到失败，请稍后再试', 'error')
  } finally {
    delete btn.dataset.busy
  }
  if (parseRoute().name === 'credits') await reloadRoute()
  else if ($('right-rail')) $('right-rail').innerHTML = views.renderRightRail(currentRail)
}

async function openNotice(btn) {
  const id = parseInt(btn.dataset.id, 10)
  const href = btn.dataset.href || '/notifications'
  if (Number.isInteger(id) && id > 0) {
    try {
      const res = await api('/me/notifications/read', { method: 'POST', body: { id } })
      if (state.user) {
        state.user.unread = res.unread
        renderNavAuth()
      }
    } catch {}
  }
  if (href.startsWith('/')) navigate(href)
}

async function readAllNotices(btn) {
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    const res = await api('/me/notifications/read', { method: 'POST', body: { all: true } })
    if (state.user) {
      state.user.unread = res.unread
      renderNavAuth()
    }
    toast('已全部标为已读', 'success')
    await reloadRoute()
  } catch (err) {
    toast(err.message || '操作失败', 'error')
    delete btn.dataset.busy
  }
}

function openLinkModal(link) {
  const editing = !!(link && String(link.id || '').length)
  const esc = (v) => escapeHtml(v == null ? '' : String(v))
  openModal(`<div class="modal-head">
      <span class="modal-icon">${icon('link', 18)}</span>
      <div class="modal-head-text">
        <h3 class="modal-title" id="modal-title">${editing ? '编辑友情链接' : '添加友情链接'}</h3>
        <p class="modal-sub">${editing ? '修改后立即在页脚生效' : '保存后立即展示在首页页脚'}</p>
      </div>
      <button class="icon-btn modal-x" type="button" data-action="modal-close" aria-label="关闭">${icon('x', 16)}</button>
    </div>
    <form class="modal-form" id="admin-link-form" data-id="${editing ? esc(link.id) : ''}" novalidate>
      <label class="modal-label" for="link-name">站点名称</label>
      <input class="text-input" id="link-name" name="name" type="text" maxlength="20" value="${esc(link?.name)}" placeholder="例如：3x3 资源站" autocomplete="off">
      <label class="modal-label" for="link-url">站点地址</label>
      <input class="text-input" id="link-url" name="url" type="text" maxlength="300" value="${esc(link?.url)}" placeholder="https://example.com" autocomplete="off" spellcheck="false">
      <label class="modal-label" for="link-desc">一句话描述（可选）</label>
      <input class="text-input" id="link-desc" name="description" type="text" maxlength="60" value="${esc(link?.description)}" placeholder="例如：资源与工具分享站" autocomplete="off">
      <label class="modal-label" for="link-sort">排序（数字越小越靠前）</label>
      <input class="text-input" id="link-sort" name="sort" type="number" min="0" max="9999" value="${editing ? esc(link.sort) : ''}" placeholder="留空则自动排在最后">
      <p class="form-error" id="link-error" hidden></p>
      <div class="modal-actions">
        <button class="btn btn-soft btn-sm" type="button" data-action="modal-close">取消</button>
        <button class="btn btn-primary btn-sm" type="submit" id="link-submit">${icon('check', 14)}${editing ? '保存修改' : '添加友链'}</button>
      </div>
    </form>`)
}

function adminLinkNew() {
  openLinkModal(null)
}

function adminLinkEdit(btn) {
  const { id, name = '', url = '', description = '', sort = '' } = btn.dataset
  openLinkModal({ id, name, url, description, sort })
}

async function submitLink(form) {
  const id = form.dataset.id
  const errEl = $('link-error')
  if (errEl) errEl.hidden = true
  const name = form.elements.namedItem('name').value.trim()
  const url = form.elements.namedItem('url').value.trim()
  const description = form.elements.namedItem('description').value.trim()
  const sortRaw = form.elements.namedItem('sort').value.trim()
  if (!name) return showFormError('link-error', '请填写站点名称')
  if (!/^https?:\/\//i.test(url)) return showFormError('link-error', '站点地址需要以 http:// 或 https:// 开头')
  const payload = { name, url, description }
  if (sortRaw !== '') payload.sort = Number(sortRaw)
  const btn = $('link-submit')
  if (btn) {
    btn.disabled = true
    btn.textContent = '保存中…'
  }
  try {
    await api(id ? `/admin/links/${encodeURIComponent(id)}` : '/admin/links', {
      method: id ? 'PATCH' : 'POST',
      body: payload,
    })
    closeModal()
    toast(id ? '友链已更新' : '友链已添加', 'success')
    await refreshMeta()
    await reloadRoute()
  } catch (err) {
    showFormError('link-error', err.message || '保存失败，请稍后再试')
    if (btn) {
      btn.disabled = false
      btn.innerHTML = `${icon('check', 14)}${id ? '保存修改' : '添加友链'}`
    }
  }
}

async function adminLinkDelete(btn) {
  const { id, name = '' } = btn.dataset
  if (!window.confirm(`确定删除友情链接「${name}」吗？删除后页脚将不再展示。`)) return
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    await api(`/admin/links/${encodeURIComponent(id)}`, { method: 'DELETE' })
    toast(`已删除友链「${name}」`, 'success')
    await refreshMeta()
    await reloadRoute()
  } catch (err) {
    toast(err.message || '删除失败', 'error')
    delete btn.dataset.busy
  }
}

async function submitAdminSettings(form) {
  const keys = ['site_name', 'site_tagline', 'site_summary', 'site_description', 'footer_text', 'announcement']
  const settings = {}
  keys.forEach((k) => {
    const el = form.elements.namedItem(k)
    if (el) settings[k] = el.value
  })
  const errEl = $('admin-settings-error')
  if (errEl) errEl.hidden = true
  if (!settings.site_name.trim()) return showFormError('admin-settings-error', '站点名称不能为空')
  const btn = $('admin-settings-submit')
  if (btn) {
    btn.disabled = true
    btn.textContent = '保存中…'
  }
  try {
    await api('/admin/settings', { method: 'PUT', body: { settings } })
    await refreshMeta()
    toast('站点设置已保存并生效', 'success')
    await reloadRoute()
  } catch (err) {
    showFormError('admin-settings-error', err.message || '保存失败，请稍后再试')
  } finally {
    if (btn) {
      btn.disabled = false
      btn.innerHTML = `${icon('check', 15)}保存站点设置`
    }
  }
}

function toggleTags(btn) {
  const card = $('tags-card')
  const body = $('tags-body')
  if (!card || !body) return
  const expanded = body.classList.toggle('expanded')
  const label = btn.querySelector('.tags-toggle-text')
  if (label) label.textContent = expanded ? '收起' : '更多'
  btn.setAttribute('aria-expanded', String(expanded))
}

function focusReply() {
  const ta = $('reply-content')
  if (ta) {
    ta.focus()
    ta.scrollIntoView({ behavior: 'smooth', block: 'center' })
  } else {
    const note = document.querySelector('.editor-note')
    if (note) note.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

function switchEditorTab(tab) {
  const form = $('compose-form')
  if (!form) return
  const ta = $('compose-content')
  const prev = $('compose-preview')
  form.querySelectorAll('[data-editor-tab]').forEach((b) => b.classList.toggle('active', b.dataset.editorTab === tab))
  if (tab === 'preview') {
    const text = ta.value.trim()
    prev.innerHTML = text ? renderMarkdown(text) : '<p class="preview-empty">还没有内容，先写点什么吧。</p>'
    prev.hidden = false
    ta.hidden = true
  } else {
    ta.hidden = false
    prev.hidden = true
  }
}

async function doLogout() {
  try {
    await api('/auth/logout', { method: 'POST' })
  } catch {}
  setUser(null)
  renderNavAuth()
  closeDropdowns()
  closeDrawer()
  toast('已退出登录', 'success')
  if (['new', 'admin', 'edit'].includes(parseRoute().name)) navigate('/', { replace: true })
  else await reloadRoute()
  refreshMeta()
}

/* ------------------------------ 表单提交 ------------------------------ */

function showFormError(id, message) {
  const el = $(id)
  if (!el) return
  el.textContent = message
  el.hidden = false
}

async function submitAuth(form) {
  const mode = form.dataset.mode
  const next = form.dataset.next || '/'
  const username = form.username.value.trim()
  const password = form.password.value
  const errEl = $('auth-error')
  const btn = $('auth-submit')
  if (errEl) errEl.hidden = true

  if (!username) return showFormError('auth-error', '请输入用户名')
  if (mode === 'register') {
    if (!/^[\u4e00-\u9fa5A-Za-z0-9_]{2,16}$/.test(username)) return showFormError('auth-error', '用户名需为 2-16 位中文、字母、数字或下划线')
    if (password.length < 6 || password.length > 72) return showFormError('auth-error', '密码长度需在 6-72 位之间')
    if (password !== form.password2.value) return showFormError('auth-error', '两次输入的密码不一致')
  } else if (!password) {
    return showFormError('auth-error', '请输入密码')
  }

  btn.disabled = true
  btn.textContent = mode === 'register' ? '注册中…' : '登录中…'
  try {
    const res = await api(mode === 'register' ? '/auth/register' : '/auth/login', { method: 'POST', body: { username, password } })
    setUser(res.user)
    renderNavAuth()
    toast(mode === 'register' ? `注册成功，欢迎 ${res.user.username}！` : `欢迎回来，${res.user.username}`, 'success')
    refreshMeta()
    navigate(next, { replace: true })
  } catch (err) {
    showFormError('auth-error', err.message || '操作失败，请稍后再试')
    btn.disabled = false
    btn.textContent = mode === 'register' ? '注册并登录' : '登录'
  }
}

async function submitCompose(form) {
  const editId = form.dataset.editId || ''
  const isEdit = !!editId
  const board = isEdit ? '' : form.board?.value || ''
  const title = form.title.value.trim()
  const content = form.content.value.trim()
  const tags = form.tags.value.trim()
  const cover = (form.cover?.value || '').trim()
  const errEl = $('compose-error')
  const btn = $('compose-submit')
  if (errEl) errEl.hidden = true

  if (!isEdit && !board) return showFormError('compose-error', '请选择要发布到的版块')
  if (title.length < 4) return showFormError('compose-error', '标题至少需要 4 个字')
  if (content.length < 2) return showFormError('compose-error', '正文内容不能为空')
  if (cover && !/^https?:\/\//i.test(cover)) return showFormError('compose-error', '封面图地址需要以 http:// 或 https:// 开头')

  // 可选投票：仅新建主题时提交
  let poll
  if (!isEdit && $('poll-enable')?.checked) {
    const options = Array.from(form.querySelectorAll('.poll-opt-input')).map((i) => i.value.trim()).filter(Boolean)
    if (options.length < 2) return showFormError('compose-error', '投票至少需要填写 2 个有效选项')
    if (options.length > 8) return showFormError('compose-error', '投票最多支持 8 个选项')
    if (new Set(options).size !== options.length) return showFormError('compose-error', '投票选项不能重复')
    poll = { multi: !!$('poll-multi')?.checked, options }
  }

  // 可选资源：新建时可附加；编辑时可新增或修改已有资源（已有资源的下载地址留空表示保持不变）
  let resourcePayload = null
  if ($('resource-enable')?.checked) {
    const existingRes = isEdit && form.dataset.hasResource === '1'
    const rName = (form.elements.namedItem('resource_name')?.value || '').trim()
    const rUrl = (form.elements.namedItem('resource_url')?.value || '').trim()
    const modeEl = form.querySelector('input[name="resource_mode"]:checked')
    const rMode = modeEl ? modeEl.value : ''
    const rCostRaw = (form.elements.namedItem('resource_cost')?.value || '').trim()
    const rNote = (form.elements.namedItem('resource_note')?.value || '').trim()
    if (!rName) return showFormError('compose-error', '请填写资源名称')
    if (!existingRes && !/^https?:\/\//i.test(rUrl)) return showFormError('compose-error', '资源下载地址需要以 http:// 或 https:// 开头')
    if (rUrl && !/^https?:\/\//i.test(rUrl)) return showFormError('compose-error', '资源下载地址需要以 http:// 或 https:// 开头')
    if (!['direct', 'credits', 'reply'].includes(rMode)) return showFormError('compose-error', '请选择资源下载方式')
    resourcePayload = { name: rName, mode: rMode, note: rNote }
    if (rUrl) resourcePayload.url = rUrl
    if (rMode === 'credits') {
      const cost = Number(rCostRaw)
      if (!Number.isInteger(cost) || cost < 1 || cost > 999) return showFormError('compose-error', '积分下载需要填写 1–999 的整数积分')
      resourcePayload.cost = cost
    }
  }

  const defaultLabel = isEdit ? `${icon('check', 15)}保存修改` : `${icon('arrow-up', 15)}发布主题`
  btn.disabled = true
  btn.textContent = isEdit ? '保存中…' : '发布中…'
  try {
    const payload = { title, content, tags, cover }
    if (!isEdit) payload.board = board
    if (poll) payload.poll = poll
    if (resourcePayload) payload.resource = resourcePayload
    if (isEdit) {
      await api(`/threads/${editId}`, { method: 'PATCH', body: payload })
      toast('主题已更新', 'success')
      refreshMeta()
      navigate(`/t/${editId}`, { replace: true })
    } else {
      const res = await api('/threads', { method: 'POST', body: payload })
      toast('主题发布成功', 'success')
      refreshMeta()
      navigate(`/t/${res.id}`, { replace: true })
    }
  } catch (err) {
    showFormError('compose-error', err.message || (isEdit ? '保存失败，请稍后再试' : '发布失败，请稍后再试'))
    btn.disabled = false
    btn.innerHTML = defaultLabel
  }
}

async function submitReply(form) {
  const threadId = form.dataset.thread
  const ta = $('reply-content')
  const content = ta.value.trim()
  if (content.length < 2) {
    toast('回复内容不能为空', 'info')
    ta.focus()
    return
  }
  const btn = $('reply-submit')
  btn.disabled = true
  btn.textContent = '发送中…'
  try {
    const body = { content }
    if (quoteTarget) body.quote = quoteTarget.username
    const res = await api(`/threads/${threadId}/replies`, { method: 'POST', body })
    quoteTarget = null
    toast('回复成功', 'success')
    refreshMeta()
    history.replaceState(null, '', `/t/${threadId}#reply-${res.reply.id}`)
    await reloadRoute()
  } catch (err) {
    toast(err.message || '回复失败，请稍后再试', 'error')
    btn.disabled = false
    btn.innerHTML = `${icon('message-circle', 14)}发表回复`
  }
}

/* ------------------------------ 资源下载 ------------------------------ */

function openExternalUrl(url) {
  if (!/^https?:\/\//i.test(url || '')) {
    toast('下载地址无效，请联系作者', 'error')
    return false
  }
  const a = document.createElement('a')
  a.href = url
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  return true
}

async function downloadResource(btn) {
  if (btn.dataset.busy) return
  const id = parseInt(btn.dataset.id, 10)
  if (!Number.isInteger(id) || id <= 0) return
  btn.dataset.busy = '1'
  const prevHtml = btn.innerHTML
  btn.disabled = true
  if (/支付/.test(btn.textContent || '')) btn.textContent = '兑换中…'
  try {
    const res = await api(`/resources/${id}/download`, { method: 'POST', body: {} })
    if (state.user && typeof res.credits === 'number') {
      state.user.credits = res.credits
      renderNavAuth()
    }
    openExternalUrl(res.url)
    toast(res.charged > 0 ? `已支付 ${res.charged} 积分，开始下载` : '已开始下载', 'success')
    // 重新渲染主题页：更新资源卡片（已兑换 / 下载次数）与右侧栏积分
    if (parseRoute().name === 'thread') await reloadRoute()
    else delete btn.dataset.busy
  } catch (err) {
    toast(err.message || '下载失败，请稍后再试', 'error')
    btn.disabled = false
    btn.innerHTML = prevHtml
    delete btn.dataset.busy
    // 登录失效 / 积分或回复状态已变化时同步最新状态
    if ([400, 401, 403].includes(err.status)) {
      try {
        const me = await api('/auth/me')
        setUser(me.user)
        renderNavAuth()
      } catch {}
      if (err.status === 401) {
        goLogin()
        return
      }
      if (parseRoute().name === 'thread') await reloadRoute()
    }
  }
}

/* ------------------------------ 全局事件 ------------------------------ */


/* ------------------------------ 头像上传 ------------------------------ */

const AVATAR_INPUT_MAX = 5 * 1024 * 1024
const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp']

function applyAvatarState(user) {
  if (!user) return
  setUser(user)
  renderNavAuth()
  const prev = $('avatar-preview')
  if (prev) prev.innerHTML = avatarHtml(user, 72)
  const rm = $('avatar-remove-btn')
  if (rm) rm.classList.toggle('is-hidden', !user.avatar)
}

function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('图片无法读取，请换一张试试'))
    }
    img.src = url
  })
}

// 居中裁剪为 256×256 正方形，优先输出 WebP（无透明需求也兼容），不支持时退回 JPEG
function canvasAvatarDataUrl(img) {
  const size = 256
  const sw = img.naturalWidth || img.width
  const sh = img.naturalHeight || img.height
  if (!sw || !sh) throw new Error('图片尺寸异常')
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器不支持图片处理')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  const side = Math.min(sw, sh)
  const sx = (sw - side) / 2
  const sy = (sh - side) / 2
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
  let out = canvas.toDataURL('image/webp', 0.86)
  if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', 0.88)
  return out
}

async function handleAvatarFile(input) {
  const file = input.files && input.files[0]
  input.value = ''
  if (!file) return
  if (!AVATAR_TYPES.includes(file.type)) {
    toast('仅支持 JPG / PNG / WebP 图片', 'error')
    return
  }
  if (file.size > AVATAR_INPUT_MAX) {
    toast('图片太大了，请选择 5MB 以内的图片', 'error')
    return
  }
  const pickBtn = document.querySelector('[data-action="avatar-pick"]')
  if (pickBtn) {
    pickBtn.disabled = true
    pickBtn.textContent = '处理中…'
  }
  try {
    const img = await loadImageFile(file)
    const dataUrl = canvasAvatarDataUrl(img)
    const res = await api('/me/avatar', { method: 'POST', body: { avatar: dataUrl } })
    applyAvatarState(res.user)
    toast('头像已更新', 'success')
  } catch (err) {
    toast(err.message || '头像上传失败，请稍后再试', 'error')
  } finally {
    if (pickBtn) {
      pickBtn.disabled = false
      pickBtn.innerHTML = `${icon('user-plus', 14)}上传头像`
    }
  }
}

async function avatarRemove(btn) {
  if (!state.user || !state.user.avatar) return
  if (!window.confirm('确定移除当前头像吗？移除后将恢复为用户名首字头像。')) return
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  btn.disabled = true
  try {
    const res = await api('/me/avatar', { method: 'DELETE' })
    applyAvatarState(res.user)
    toast('头像已移除', 'success')
  } catch (err) {
    toast(err.message || '移除失败，请稍后再试', 'error')
  } finally {
    btn.disabled = false
    delete btn.dataset.busy
  }
}

/* ------------------------------ 后台：分区与版块管理 ------------------------------ */

function openSectionModal(sec) {
  const editing = !!(sec && sec.id)
  const esc = (v) => escapeHtml(v == null ? '' : String(v))
  const color = /^#[0-9a-fA-F]{6}$/.test(sec?.color || '') ? sec.color : '#3b82f6'
  openModal(`<div class="modal-head">
      <span class="modal-icon">${icon('layers', 18)}</span>
      <div class="modal-head-text">
        <h3 class="modal-title" id="modal-title">${editing ? '编辑分区' : '新建分区'}</h3>
        <p class="modal-sub">${editing ? '修改后前台左侧导航立即同步' : '分区用于对版块分组，显示在首页左侧导航'}</p>
      </div>
      <button class="icon-btn modal-x" type="button" data-action="modal-close" aria-label="关闭">${icon('x', 16)}</button>
    </div>
    <form class="modal-form" id="section-form" data-id="${editing ? esc(sec.id) : ''}" novalidate>
      <label class="modal-label" for="section-name">分区名称</label>
      <input class="text-input" id="section-name" name="name" type="text" maxlength="20" value="${esc(sec?.name)}" placeholder="例如：技术交流" autocomplete="off">
      <label class="modal-label" for="section-slug">分区标识（URL 参数）</label>
      <input class="text-input" id="section-slug" name="slug" type="text" maxlength="30" value="${esc(sec?.slug)}" placeholder="例如：tech（小写字母 / 数字 / 连字符）" autocomplete="off" spellcheck="false">
      <div class="modal-grid-2">
        <label class="modal-field"><span class="modal-label">主题色</span><input class="modal-color" id="section-color" name="color" type="color" value="${color}"></label>
        <label class="modal-field"><span class="modal-label">排序（越小越靠前）</span><input class="text-input" id="section-sort" name="sort" type="number" min="0" max="9999" value="${editing ? esc(sec.sort) : ''}" placeholder="留空则排在最后"></label>
      </div>
      <p class="form-error" id="section-error" hidden></p>
      <div class="modal-actions">
        <button class="btn btn-soft btn-sm" type="button" data-action="modal-close">取消</button>
        <button class="btn btn-primary btn-sm" type="submit" id="section-submit">${icon('check', 14)}${editing ? '保存修改' : '创建分区'}</button>
      </div>
    </form>`)
}

async function submitSectionForm(form) {
  const id = form.dataset.id
  const name = form.elements.namedItem('name').value.trim()
  const slug = form.elements.namedItem('slug').value.trim().toLowerCase()
  const color = form.elements.namedItem('color').value
  const sortRaw = form.elements.namedItem('sort').value.trim()
  if (!name) return showFormError('section-error', '请填写分区名称')
  if (!/^[a-z0-9][a-z0-9-]{1,29}$/.test(slug)) return showFormError('section-error', '分区标识需为 2–30 位小写字母、数字或连字符，且以字母或数字开头')
  const payload = { name, slug, color, sort: sortRaw === '' ? '' : Number(sortRaw) }
  const btn = $('section-submit')
  if (btn) {
    btn.disabled = true
    btn.textContent = '保存中…'
  }
  try {
    await api(id ? `/admin/sections/${encodeURIComponent(id)}` : '/admin/sections', {
      method: id ? 'PATCH' : 'POST',
      body: payload,
    })
    closeModal()
    toast(id ? '分区已更新' : '分区已创建', 'success')
    await refreshMeta()
    await reloadRoute()
  } catch (err) {
    showFormError('section-error', err.message || '保存失败，请稍后再试')
    if (btn) {
      btn.disabled = false
      btn.innerHTML = `${icon('check', 14)}${id ? '保存修改' : '创建分区'}`
    }
  }
}

async function deleteSection(btn) {
  const { id, name = '', boards = '0' } = btn.dataset
  if (Number(boards) > 0) {
    toast(`「${name}」下还有 ${boards} 个版块，请先删除或移走这些版块`, 'error')
    return
  }
  if (!window.confirm(`确定删除分区「${name}」吗？删除后前台左侧导航不再展示该分区。`)) return
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    await api(`/admin/sections/${encodeURIComponent(id)}`, { method: 'DELETE' })
    toast(`已删除分区「${name}」`, 'success')
    await refreshMeta()
    await reloadRoute()
  } catch (err) {
    toast(err.message || '删除失败', 'error')
    delete btn.dataset.busy
  }
}

function openBoardModal(board, sectionId) {
  const editing = !!(board && board.id)
  const sections = state.meta?.sections || []
  if (!sections.length) {
    toast('请先创建分区，再添加版块', 'info')
    return
  }
  const esc = (v) => escapeHtml(v == null ? '' : String(v))
  const currentSectionId = editing ? Number(board.sectionId) : Number(sectionId) || sections[0].id
  const sectionOpts = sections
    .map((sec) => `<option value="${sec.id}"${sec.id === currentSectionId ? ' selected' : ''}>${escapeHtml(sec.name)}${sec.boards?.length ? `（${sec.boards.length} 个版块）` : '（空分区）'}</option>`)
    .join('')
  const iconSel = board && views.BOARD_ICON_CHOICES.includes(board.icon) ? board.icon : 'chat'
  const iconOpts = views.BOARD_ICON_CHOICES.map((k) => `<option value="${k}"${k === iconSel ? ' selected' : ''}>${k}</option>`).join('')
  const color = /^#[0-9a-fA-F]{6}$/.test(board?.color || '') ? board.color : '#3b82f6'
  openModal(`<div class="modal-head">
      <span class="modal-icon">${icon('box', 18)}</span>
      <div class="modal-head-text">
        <h3 class="modal-title" id="modal-title">${editing ? '编辑版块' : '新建版块'}</h3>
        <p class="modal-sub">${editing ? '修改后前台导航、发帖页与筛选立即同步' : '版块归属某个分区，发布主题时按版块选择'}</p>
      </div>
      <button class="icon-btn modal-x" type="button" data-action="modal-close" aria-label="关闭">${icon('x', 16)}</button>
    </div>
    <form class="modal-form" id="board-form" data-id="${editing ? esc(board.id) : ''}" novalidate>
      <label class="modal-label" for="board-section">所属分区</label>
      <select class="text-input" id="board-section" name="section_id">${sectionOpts}</select>
      <div class="modal-grid-2">
        <label class="modal-field"><span class="modal-label">版块名称</span><input class="text-input" id="board-name" name="name" type="text" maxlength="20" value="${esc(board?.name)}" placeholder="例如：技术问答" autocomplete="off"></label>
        <label class="modal-field"><span class="modal-label">版块标识</span><input class="text-input" id="board-slug" name="slug" type="text" maxlength="30" value="${esc(board?.slug)}" placeholder="例如：ask" autocomplete="off" spellcheck="false"></label>
      </div>
      <label class="modal-label" for="board-desc">版块说明（可选）</label>
      <input class="text-input" id="board-desc" name="description" type="text" maxlength="80" value="${esc(board?.description)}" placeholder="一句话说明这个版块讨论什么" autocomplete="off">
      <div class="modal-grid-3">
        <label class="modal-field"><span class="modal-label">图标</span><select class="text-input" id="board-icon" name="icon">${iconOpts}</select></label>
        <label class="modal-field"><span class="modal-label">主题色</span><input class="modal-color" id="board-color" name="color" type="color" value="${color}"></label>
        <label class="modal-field"><span class="modal-label">排序</span><input class="text-input" id="board-sort" name="sort" type="number" min="0" max="9999" value="${editing ? esc(board.sort) : ''}" placeholder="留空排最后"></label>
      </div>
      <p class="modal-hint">${icon('info', 13)}<span>版块标识用于前台筛选与发帖提交（2–30 位小写字母 / 数字 / 连字符）；有主题的版块需先清空主题才能删除。</span></p>
      <p class="form-error" id="board-error" hidden></p>
      <div class="modal-actions">
        <button class="btn btn-soft btn-sm" type="button" data-action="modal-close">取消</button>
        <button class="btn btn-primary btn-sm" type="submit" id="board-submit">${icon('check', 14)}${editing ? '保存修改' : '创建版块'}</button>
      </div>
    </form>`)
}

async function submitBoardForm(form) {
  const id = form.dataset.id
  const sectionVal = form.elements.namedItem('section_id').value
  const name = form.elements.namedItem('name').value.trim()
  const slug = form.elements.namedItem('slug').value.trim().toLowerCase()
  const description = form.elements.namedItem('description').value.trim()
  const iconName = form.elements.namedItem('icon').value
  const color = form.elements.namedItem('color').value
  const sortRaw = form.elements.namedItem('sort').value.trim()
  if (!sectionVal) return showFormError('board-error', '请选择所属分区')
  if (!name) return showFormError('board-error', '请填写版块名称')
  if (!/^[a-z0-9][a-z0-9-]{1,29}$/.test(slug)) return showFormError('board-error', '版块标识需为 2–30 位小写字母、数字或连字符，且以字母或数字开头')
  const payload = {
    section_id: Number(sectionVal), name, slug, description, icon: iconName, color,
    sort: sortRaw === '' ? (id ? '' : undefined) : Number(sortRaw),
  }
  if (payload.sort === undefined) delete payload.sort
  const btn = $('board-submit')
  if (btn) {
    btn.disabled = true
    btn.textContent = '保存中…'
  }
  try {
    await api(id ? `/admin/boards/${encodeURIComponent(id)}` : '/admin/boards', {
      method: id ? 'PATCH' : 'POST',
      body: payload,
    })
    closeModal()
    toast(id ? '版块已更新' : '版块已创建', 'success')
    await refreshMeta()
    await reloadRoute()
  } catch (err) {
    showFormError('board-error', err.message || '保存失败，请稍后再试')
    if (btn) {
      btn.disabled = false
      btn.innerHTML = `${icon('check', 14)}${id ? '保存修改' : '创建版块'}`
    }
  }
}

async function deleteBoard(btn) {
  const { id, name = '', threads = '0' } = btn.dataset
  if (Number(threads) > 0) {
    toast(`「${name}」下还有 ${threads} 篇主题，不能直接删除`, 'error')
    return
  }
  if (!window.confirm(`确定删除版块「${name}」吗？删除后前台导航不再展示该版块。`)) return
  if (btn.dataset.busy) return
  btn.dataset.busy = '1'
  try {
    await api(`/admin/boards/${encodeURIComponent(id)}`, { method: 'DELETE' })
    toast(`已删除版块「${name}」`, 'success')
    await refreshMeta()
    await reloadRoute()
  } catch (err) {
    toast(err.message || '删除失败', 'error')
    delete btn.dataset.busy
  }
}

function bindEvents() {
  document.addEventListener('click', async (e) => {
    // 点击弹窗遮罩关闭
    if (e.target.classList && e.target.classList.contains('modal-backdrop')) {
      closeModal()
      return
    }

    // 编辑/预览切换
    const tabBtn = e.target.closest('[data-editor-tab]')
    if (tabBtn) {
      switchEditorTab(tabBtn.dataset.editorTab)
      return
    }

    // 站内链接拦截
    const link = e.target.closest('a[href]')
    if (link && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      const href = link.getAttribute('href')
      const target = link.getAttribute('target')
      if (href && href.startsWith('/') && !href.startsWith('//') && !target && !link.hasAttribute('download')) {
        e.preventDefault()
        navigate(href)
        return
      }
    }

    const actionEl = e.target.closest('[data-action]')
    if (!actionEl) {
      closeDropdowns()
      return
    }
    const action = actionEl.dataset.action

    switch (action) {
      case 'toggle-theme':
        toggleTheme()
        break
      case 'toggle-drawer':
        openDrawer()
        break
      case 'close-drawer':
        closeDrawer()
        break
      case 'toggle-dropdown': {
        const wrap = actionEl.closest('.nav-dropdown, .user-menu')
        if (!wrap) break
        const willOpen = !wrap.classList.contains('open')
        closeDropdowns(wrap)
        wrap.classList.toggle('open', willOpen)
        actionEl.setAttribute('aria-expanded', String(willOpen))
        break
      }
      case 'logout':
        await doLogout()
        break
      case 'like-thread':
        await toggleLike('thread', actionEl.dataset.id, actionEl)
        break
      case 'like-reply':
        await toggleLike('reply', actionEl.dataset.id, actionEl)
        break
      case 'toggle-favorite':
        await toggleFavorite(actionEl)
        break
      case 'poll-option':
        await pollOption(actionEl)
        break
      case 'poll-submit':
        await pollSubmit(actionEl)
        break
      case 'toggle-follow':
        await toggleFollow(actionEl)
        break
      case 'toggle-emoji':
        toggleEmoji(actionEl)
        break
      case 'insert-emoji':
        insertEmoji(actionEl)
        break
      case 'poll-add-option':
        pollAddOption()
        break
      case 'poll-remove-option':
        pollRemoveOption(actionEl)
        break
      case 'insert-hide':
        insertHide()
        break
      case 'checkin':
        await doCheckin(actionEl)
        break
      case 'notice-open':
        await openNotice(actionEl)
        break
      case 'notice-read-all':
        await readAllNotices(actionEl)
        break
      case 'avatar-pick':
        $('avatar-file')?.click()
        break
      case 'avatar-remove':
        await avatarRemove(actionEl)
        break
      case 'admin-section-new':
        openSectionModal(null)
        break
      case 'admin-section-edit':
        openSectionModal(actionEl.dataset)
        break
      case 'admin-section-delete':
        await deleteSection(actionEl)
        break
      case 'admin-board-new':
        openBoardModal(null, actionEl.dataset.sectionId)
        break
      case 'admin-board-edit':
        openBoardModal(actionEl.dataset)
        break
      case 'admin-board-delete':
        await deleteBoard(actionEl)
        break
      case 'admin-link-new':
        adminLinkNew()
        break
      case 'admin-link-edit':
        adminLinkEdit(actionEl)
        break
      case 'admin-link-delete':
        await adminLinkDelete(actionEl)
        break
      case 'admin-ban':
        adminBan(actionEl)
        break
      case 'admin-unban':
        await adminUnban(actionEl)
        break
      case 'quote-reply':
        startQuote(actionEl)
        break
      case 'cancel-quote':
        cancelQuote()
        break
      case 'delete-reply':
        await deleteReply(actionEl.dataset.id)
        break
      case 'delete-thread':
        await deleteThread(actionEl.dataset.id)
        break
      case 'admin-flag':
        await adminFlag(actionEl)
        break
      case 'admin-batch':
        await adminBatch(actionEl)
        break
      case 'admin-clear-sel':
        adminClearSelection()
        break
      case 'admin-role':
        await adminSetRole(actionEl)
        break
      case 'admin-reset-password':
        adminResetPassword(actionEl)
        break
      case 'admin-delete-user':
        await adminDeleteUser(actionEl)
        break
      case 'modal-close':
        closeModal()
        break
      case 'modal-gen-password': {
        const input = $('reset-password')
        if (input) {
          input.value = randomPassword(10)
          input.focus()
          input.select()
        }
        break
      }
      case 'copy-link': {
        const ok = await copyText(location.href)
        toast(ok ? '链接已复制到剪贴板' : '复制失败，请手动复制地址栏链接', ok ? 'success' : 'error')
        break
      }
      case 'copy-code': {
        const code = actionEl.closest('.md-code')?.querySelector('code')?.textContent || ''
        const ok = await copyText(code)
        toast(ok ? '代码已复制' : '复制失败', ok ? 'success' : 'error')
        break
      }
      case 'focus-reply':
        focusReply()
        break
      case 'download-resource':
        await downloadResource(actionEl)
        break
      case 'toggle-tags':
        toggleTags(actionEl)
        break
      case 'set-view': {
        const mode = actionEl.dataset.view === 'list' ? 'list' : 'card'
        if (state.view === mode) break
        setViewMode(mode)
        await reloadRoute()
        break
      }
      case 'reload':
        reloadRoute()
        break
      default:
        break
    }
  })

  document.addEventListener('submit', async (e) => {
    const form = e.target
    if (!(form instanceof HTMLFormElement)) return
    if (form.id === 'auth-form') {
      e.preventDefault()
      await submitAuth(form)
    } else if (form.id === 'compose-form') {
      e.preventDefault()
      await submitCompose(form)
    } else if (form.id === 'reply-form') {
      e.preventDefault()
      await submitReply(form)
    } else if (form.id === 'search-form') {
      e.preventDefault()
      const q = form.q.value.trim()
      if (!q) {
        toast('请输入搜索关键词', 'info')
        form.q.focus()
        return
      }
      navigate(buildQuery('/search', { q }))
    } else if (form.id === 'admin-thread-search') {
      e.preventDefault()
      navigate(buildQuery('/admin', { tab: 'threads', q: form.q.value.trim(), filter: form.elements.namedItem('filter')?.value || '' }))
    } else if (form.id === 'admin-user-search') {
      e.preventDefault()
      navigate(buildQuery('/admin', { tab: 'users', q: form.q.value.trim(), role: form.elements.namedItem('role')?.value || '' }))
    } else if (form.id === 'admin-reply-search') {
      e.preventDefault()
      navigate(buildQuery('/admin', { tab: 'replies', q: form.q.value.trim() }))
    } else if (form.id === 'admin-reset-form') {
      e.preventDefault()
      await submitResetPassword(form)
    } else if (form.id === 'admin-ban-form') {
      e.preventDefault()
      await submitBan(form)
    } else if (form.id === 'admin-link-form') {
      e.preventDefault()
      await submitLink(form)
    } else if (form.id === 'section-form') {
      e.preventDefault()
      await submitSectionForm(form)
    } else if (form.id === 'board-form') {
      e.preventDefault()
      await submitBoardForm(form)
    } else if (form.id === 'admin-settings-form') {
      e.preventDefault()
      await submitAdminSettings(form)
    } else if (form.id === 'settings-form') {
      e.preventDefault()
      await submitSettings(form)
    }
  })

  document.addEventListener('change', async (e) => {
    const target = e.target
    if (!target || !target.classList) return
    if (target.id === 'avatar-file') {
      await handleAvatarFile(target)
    } else if (target.id === 'adm-check-all') {
      document.querySelectorAll('.adm-check').forEach((c) => {
        c.checked = target.checked
      })
      updateBatchBar()
    } else if (target.classList.contains('adm-check')) {
      updateBatchBar()
    } else if (target.id === 'poll-enable') {
      togglePollFields(target)
    } else if (target.id === 'resource-enable') {
      const fields = $('resource-fields')
      if (fields) fields.hidden = !target.checked
    } else if (target.name === 'resource_mode' && target.type === 'radio') {
      const costField = $('resource-cost-field')
      if (costField) costField.hidden = target.value !== 'credits'
    }
  })

  document.addEventListener('input', (e) => {
    if (e.target.matches && e.target.matches('#compose-form input[name="title"]')) {
      const counter = $('title-count')
      if (counter) counter.textContent = `${e.target.value.length}/80`
    } else if (e.target.matches && e.target.matches('#compose-form input[name="resource_name"]')) {
      const counter = $('resource-name-count')
      if (counter) counter.textContent = `${e.target.value.length}/60`
    } else if (e.target.id === 'settings-bio') {
      const counter = $('bio-count')
      if (counter) counter.textContent = `${e.target.value.length}/120`
    } else if (e.target.id === 'settings-signature') {
      const counter = $('signature-count')
      if (counter) counter.textContent = `${e.target.value.length}/80`
    } else if (e.target.matches && e.target.matches('[data-counter]')) {
      const counter = $('count-' + e.target.dataset.counter)
      if (counter) counter.textContent = `${e.target.value.length}/${e.target.maxLength}`
    }
  })

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal()
      closeDrawer()
      closeDropdowns()
      return
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      if (e.target.id === 'reply-content') {
        const form = $('reply-form')
        if (form) form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      } else if (e.target.id === 'compose-content') {
        const form = $('compose-form')
        if (form) form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      }
    }
  })

  window.addEventListener('popstate', () => {
    renderRoute({ scrollTop: false })
  })
}

/* ------------------------------ 启动 ------------------------------ */

async function boot() {
  applyTheme(getPreferredTheme())
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (!localStorage.getItem(THEME_KEY)) applyTheme(getPreferredTheme())
  })
  bindEvents()

  try {
    const [me, meta] = await Promise.all([api('/auth/me').catch(() => ({ user: null })), api('/meta')])
    setUser(me.user)
    state.meta = meta
  } catch (err) {
    console.error('[boot]', err)
  }

  renderNavAuth()
  renderLeftNav()
  applySiteSettings()
  await renderRoute()
}

boot()
