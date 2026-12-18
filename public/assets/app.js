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
  if (!el) return
  const u = state.user
  if (!u) {
    el.innerHTML = `<a class="btn-login" href="/login" data-link>登录</a>`
    return
  }
  el.innerHTML = `<div class="user-menu" id="user-menu">
    <button class="user-trigger" type="button" data-action="toggle-dropdown" aria-haspopup="menu" aria-expanded="false" aria-label="账号菜单">
      ${avatarHtml(u, 32)}${icon('chevron-down', 14, 'user-caret')}
    </button>
    <div class="nav-panel user-panel" role="menu">
      <div class="user-panel-head">
        ${avatarHtml(u, 38)}
        <div class="user-panel-meta">
          <b>${escapeHtml(u.username)}</b>
          <span>${u.role === 'admin' ? '管理员' : '社区成员'}</span>
        </div>
      </div>
      <div class="panel-sep"></div>
      <a class="panel-item" href="/u/${encodeURIComponent(u.username)}" data-link role="menuitem">${icon('user', 15)}个人主页</a>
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
      return head + subs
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
  const account = u
    ? `<div class="drawer-user">${avatarHtml(u, 38)}<div><b>${escapeHtml(u.username)}</b><span>${u.role === 'admin' ? '管理员' : '社区成员'}</span></div></div>
       <a class="drawer-link" href="/new" data-link>${icon('pen-line', 16)}发布主题</a>
       <a class="drawer-link" href="/u/${encodeURIComponent(u.username)}" data-link>${icon('user', 16)}个人主页</a>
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
          <span class="brand-name">羡鱼社区</span>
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
  let m = pathname.match(/^\/t\/(\d+)$/)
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

  // 未登录访问发布页 / 管理后台 → 去登录
  if ((route.name === 'new' || route.name === 'admin') && !state.user) {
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
    else if (route.name === 'user') view = await views.renderUser({ username: route.username })
    else if (route.name === 'new') view = views.renderCompose({ query: route.query })
    else if (route.name === 'auth') view = views.renderAuth({ mode: route.mode, query: route.query })
    else if (route.name === 'search') view = await views.renderSearch({ query: route.query })
    else if (route.name === 'admin') view = await views.renderAdmin({ query: route.query })
    else view = views.renderNotFound()
  } catch (err) {
    if (token !== renderToken) return
    if (err && err.status === 404 && route.name === 'thread') {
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
  $('main').innerHTML = view.html
  currentRail = view.rail || { kind: 'home' }
  $('right-rail').innerHTML = views.renderRightRail(currentRail)
  renderLeftNav()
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
    if (currentRail.kind !== 'thread') {
      $('right-rail').innerHTML = views.renderRightRail(currentRail)
    }
  } catch {
    /* 忽略：下次导航会重新获取 */
  }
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
      const metas = document.querySelectorAll('.article-meta .meta-item')
      if (metas.length) metas[metas.length - 1].innerHTML = `${icon('thumbs-up', 13)}${res.likes}`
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
  if (parseRoute().name === 'new' || parseRoute().name === 'admin') navigate('/', { replace: true })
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
  const board = form.board.value
  const title = form.title.value.trim()
  const content = form.content.value.trim()
  const tags = form.tags.value.trim()
  const cover = (form.cover?.value || '').trim()
  const errEl = $('compose-error')
  const btn = $('compose-submit')
  if (errEl) errEl.hidden = true

  if (!board) return showFormError('compose-error', '请选择要发布到的版块')
  if (title.length < 4) return showFormError('compose-error', '标题至少需要 4 个字')
  if (content.length < 2) return showFormError('compose-error', '正文内容不能为空')
  if (cover && !/^https?:\/\//i.test(cover)) return showFormError('compose-error', '封面图地址需要以 http:// 或 https:// 开头')

  btn.disabled = true
  btn.textContent = '发布中…'
  try {
    const res = await api('/threads', { method: 'POST', body: { board, title, content, tags, cover } })
    toast('主题发布成功', 'success')
    refreshMeta()
    navigate(`/t/${res.id}`, { replace: true })
  } catch (err) {
    showFormError('compose-error', err.message || '发布失败，请稍后再试')
    btn.disabled = false
    btn.innerHTML = `${icon('arrow-up', 15)}发布主题`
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

/* ------------------------------ 全局事件 ------------------------------ */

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
    }
  })

  document.addEventListener('change', (e) => {
    const target = e.target
    if (!target || !target.classList) return
    if (target.id === 'adm-check-all') {
      document.querySelectorAll('.adm-check').forEach((c) => {
        c.checked = target.checked
      })
      updateBatchBar()
    } else if (target.classList.contains('adm-check')) {
      updateBatchBar()
    }
  })

  document.addEventListener('input', (e) => {
    if (e.target.matches && e.target.matches('#compose-form input[name="title"]')) {
      const counter = $('title-count')
      if (counter) counter.textContent = `${e.target.value.length}/80`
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
  await renderRoute()
}

boot()
