// 通用校验与文本处理

export const AVATAR_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316', '#14b8a6', '#6366f1', '#ef4444']

export const USERNAME_RE = /^[\u4e00-\u9fa5A-Za-z0-9_]{2,16}$/

export function pickColor(username) {
  let h = 0
  for (const ch of String(username)) h = (h * 31 + ch.codePointAt(0)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

// 去除控制字符、统一换行、裁剪长度
export function cleanText(input, max = 20000) {
  if (typeof input !== 'string') return ''
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim()
    .slice(0, max)
}

export function cleanLine(input, max = 200) {
  return cleanText(input, max * 2).replace(/\s+/g, ' ').trim().slice(0, max)
}

export function normalizeTags(input) {
  let list = []
  if (Array.isArray(input)) list = input
  else if (typeof input === 'string') list = input.split(/[,，、]/)
  const out = []
  for (let raw of list) {
    if (typeof raw !== 'string') continue
    let t = raw.replace(/^#+/, '').replace(/\s+/g, ' ').trim()
    if (!t) continue
    t = t.slice(0, 12)
    if (!out.includes(t)) out.push(t)
    if (out.length >= 5) break
  }
  return out
}

export function pageParam(value, fallback = 1) {
  const n = parseInt(value, 10)
  if (!Number.isFinite(n) || n < 1) return fallback
  return Math.min(n, 100000)
}

export function isValidHttpUrl(value) {
  if (typeof value !== 'string') return false
  try {
    const u = new URL(value)
    return u.protocol === 'https:' || u.protocol === 'http:'
  } catch {
    return false
  }
}

// 把 Markdown 粗略转成纯文本摘要（列表、RSS 用）
export function stripMarkdown(md, max = 100) {
  let s = String(md || '')
  s = s.replace(/```[\s\S]*?```/g, ' ')
  s = s.replace(/`([^`]*)`/g, '$1')
  s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
  s = s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  s = s.replace(/^\s{0,3}#{1,6}\s+/gm, '')
  s = s.replace(/^\s{0,3}>\s?/gm, '')
  s = s.replace(/^\s{0,3}([-*+]|\d+\.)\s+/gm, '')
  s = s.replace(/^\s*\|?[\s:|-]+\|[\s:|-]*$/gm, ' ')
  s = s.replace(/\|/g, ' ')
  s = s.replace(/(\*\*|__)(.*?)\1/g, '$2')
  s = s.replace(/(\*|_)(.*?)\1/g, '$2')
  s = s.replace(/~~(.*?)~~/g, '$1')
  s = s.replace(/\s+/g, ' ').trim()
  return s.slice(0, max)
}

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export const SITE_SETTING_DEFAULTS = {
  site_name: '羡鱼社区',
  site_tagline: '分享 · 交流 · 互助',
  site_summary: '一个安静的技术交流社区，聊技术、分享资源、记录日常折腾。',
  site_description: '羡鱼社区是一个围绕技术折腾、资源分享与日常交流的小而美的论坛，涵盖 Cloudflare、Typecho、前端开发、资源分享与互助问答。',
  footer_text: '© 2026 羡鱼社区. All Rights Reserved.',
  announcement: '',
}

// 将 settings 表的行合并到默认值上（只取已知键）
export function settingsFromRows(rows) {
  const out = { ...SITE_SETTING_DEFAULTS }
  for (const r of rows || []) {
    if (r && Object.prototype.hasOwnProperty.call(SITE_SETTING_DEFAULTS, r.key)) out[r.key] = r.value ?? ''
  }
  return out
}

export async function loadSettings(env) {
  try {
    const res = await env.DB.prepare('SELECT key, value FROM settings').all()
    return settingsFromRows(res.results || [])
  } catch {
    return { ...SITE_SETTING_DEFAULTS }
  }
}

export function rowToListItem(r) {
  let tags = []
  try {
    tags = JSON.parse(r.tags || '[]')
  } catch {
    tags = []
  }
  return {
    id: r.id,
    title: r.title,
    excerpt: stripMarkdown(r.content, 96),
    cover: r.cover || null,
    tags: Array.isArray(tags) ? tags : [],
    is_pinned: !!r.is_pinned,
    is_essence: !!r.is_essence,
    is_locked: !!r.is_locked,
    has_poll: !!r.has_poll,
    resource: r.resource_mode ? { mode: r.resource_mode, cost: r.resource_cost || 0 } : null,
    views: r.views,
    likes: r.likes,
    replies_count: r.replies_count,
    created_at: r.created_at,
    last_reply_at: r.last_reply_at || r.created_at,
    board: {
      name: r.board_name,
      slug: r.board_slug,
      color: r.board_color,
      icon: r.board_icon,
      section: { name: r.section_name, slug: r.section_slug, color: r.section_color },
    },
    author: {
      username: r.author_username, color: r.author_color, role: r.author_role,
      avatar: avatarUrlFor({ username: r.author_username, avatar_has: r.author_has_avatar, avatar_ver: r.author_avatar_ver }),
    },
  }
}

export const THREAD_LIST_SELECT = `
  SELECT t.id, t.title, t.content, t.cover, t.tags, t.is_pinned, t.is_essence, t.is_locked,
         EXISTS (SELECT 1 FROM polls p WHERE p.thread_id = t.id) AS has_poll,
         (SELECT tr.mode FROM thread_resources tr WHERE tr.thread_id = t.id) AS resource_mode,
         (SELECT tr.cost FROM thread_resources tr WHERE tr.thread_id = t.id) AS resource_cost,
         t.views, t.likes, t.replies_count, t.created_at, t.last_reply_at,
         b.name AS board_name, b.slug AS board_slug, b.color AS board_color, b.icon AS board_icon,
         s.name AS section_name, s.slug AS section_slug, s.color AS section_color,
         u.username AS author_username, u.color AS author_color, u.role AS author_role,
         (u.avatar IS NOT NULL) AS author_has_avatar, u.avatar_ver AS author_avatar_ver
  FROM threads t
  JOIN boards b ON b.id = t.board_id
  JOIN sections s ON s.id = b.section_id
  JOIN users u ON u.id = t.user_id
`

// 用户头像地址：仅在已上传头像时返回带版本号的接口地址（数据存在 users.avatar，查询时用 avatar_has 标记避免取大字段）
export function avatarUrlFor(row) {
  if (!row) return null
  const has = row.avatar_has !== undefined ? row.avatar_has : row.avatar
  if (!has) return null
  return `/api/users/${encodeURIComponent(row.username)}/avatar?v=${Number(row.avatar_ver) || 0}`
}
