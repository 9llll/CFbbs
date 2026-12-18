// 全局状态（登录用户 + 站点元信息）
export const state = {
  user: null,
  meta: null,
}

export function setUser(user) {
  state.user = user || null
}

export function findBoard(slug) {
  for (const s of state.meta?.sections || []) {
    for (const b of s.boards || []) {
      if (b.slug === slug) return { board: b, section: s }
    }
  }
  return null
}
