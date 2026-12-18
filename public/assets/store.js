// 全局状态（登录用户 + 站点元信息 + 列表展示方式）
const VIEW_KEY = 'xy-thread-view'

function readViewMode() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'card'
  } catch {
    return 'card'
  }
}

export const state = {
  user: null,
  meta: null,
  view: readViewMode(),
}

export function setUser(user) {
  state.user = user || null
}

export function getViewMode() {
  return state.view === 'list' ? 'list' : 'card'
}

export function setViewMode(mode) {
  state.view = mode === 'list' ? 'list' : 'card'
  try {
    localStorage.setItem(VIEW_KEY, state.view)
  } catch {
    /* 隐私模式等场景下忽略存储失败 */
  }
}

export function findBoard(slug) {
  for (const s of state.meta?.sections || []) {
    for (const b of s.boards || []) {
      if (b.slug === slug) return { board: b, section: s }
    }
  }
  return null
}
