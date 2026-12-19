// 前端通用工具：转义、时间、头像、颜色、提示

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function pad2(n) {
  return n < 10 ? '0' + n : '' + n
}

export function fmtDate(ts) {
  const d = new Date(ts * 1000)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function fmtDateTime(ts) {
  const d = new Date(ts * 1000)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function timeAgo(ts) {
  const diff = Math.floor(Date.now() / 1000) - ts
  if (diff < 60) return '刚刚'
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`
  if (diff < 86400 * 2) return '昨天'
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} 天前`
  return fmtDate(ts)
}

export function compactNumber(n) {
  n = Number(n) || 0
  if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + 'w'
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k'
  return String(n)
}

export function hexToRgb(hex) {
  let h = String(hex || '').replace('#', '').trim()
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return { r: 59, g: 130, b: 246 }
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) }
}

export function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function mixHex(hex, target, weight) {
  const a = hexToRgb(hex)
  const b = hexToRgb(target)
  const m = (x, y) => Math.round(x * (1 - weight) + y * weight)
  const to2 = (v) => v.toString(16).padStart(2, '0')
  return `#${to2(m(a.r, b.r))}${to2(m(a.g, b.g))}${to2(m(a.b, b.b))}`
}

// 根据背景色亮度选择可读的文字色
export function readableText(hex) {
  const { r, g, b } = hexToRgb(hex)
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return lum > 0.66 ? '#0f172a' : '#ffffff'
}

export function avatarHtml(user, size = 24, extraClass = '') {
  const name = (user && user.username) || '?'
  const ch = Array.from(name.trim())[0] || '?'
  const color = (user && user.color) || '#3b82f6'
  const avatar = user && typeof user.avatar === 'string' && user.avatar ? user.avatar : ''
  const fontSize = Math.max(10, Math.round(size * 0.46))
  // 已上传头像时在首字底色上叠加图片层：图片加载失败会自行移除，露出首字兜底
  const img = avatar
    ? `<img class="avatar-img" src="${escapeHtml(avatar)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`
    : ''
  return `<span class="avatar${avatar ? ' avatar-has-img' : ''}${extraClass ? ' ' + extraClass : ''}" style="width:${size}px;height:${size}px;font-size:${fontSize}px;background:${escapeHtml(color)};color:${readableText(color)}" aria-hidden="true">${escapeHtml(ch.toUpperCase())}${img}</span>`
}

export function roleBadge(role) {
  if (role === 'admin') return '<span class="role-badge role-admin">管理员</span>'
  return ''
}

export function debounce(fn, wait = 250) {
  let timer = null
  return (...args) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), wait)
  }
}

// 生成随机密码（去掉 0/O/1/l/I 等易混淆字符）
export function randomPassword(length = 10) {
  const chars = 'abcdefghjkmnpqrstuvwxyzACDEFGHJKLMNPQRSTUVWXYZ23456789'
  const out = []
  try {
    const buf = new Uint8Array(length)
    crypto.getRandomValues(buf)
    for (let i = 0; i < length; i++) out.push(chars[buf[i] % chars.length])
  } catch {
    for (let i = 0; i < length; i++) out.push(chars[Math.floor(Math.random() * chars.length)])
  }
  return out.join('')
}

export function buildQuery(base, params) {
  const usp = new URLSearchParams()
  for (const [k, v] of Object.entries(params || {})) {
    if (v !== undefined && v !== null && v !== '' && v !== false) usp.set(k, v)
  }
  const s = usp.toString()
  return s ? `${base}?${s}` : base
}

export function toast(message, type = 'info', duration = 2600) {
  const root = document.getElementById('toast-root')
  if (!root) return
  const node = document.createElement('div')
  node.className = `toast toast-${type}`
  node.setAttribute('role', 'status')
  node.textContent = message
  root.appendChild(node)
  requestAnimationFrame(() => node.classList.add('show'))
  setTimeout(() => {
    node.classList.remove('show')
    setTimeout(() => node.remove(), 260)
  }, duration)
}
