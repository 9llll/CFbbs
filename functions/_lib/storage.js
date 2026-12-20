// 对象存储（Cloudflare R2）工具层
// 用户上传的文件（头像等）写入 R2，D1 只保存短对象 key 与元数据，避免数据库被二进制内容撑大。
// 若部署环境没有绑定 FILES，调用方会回退到旧的 D1 data URL 存储方式。

export const AVATAR_KEY_PREFIX = 'avatars/'

const EXT_BY_MIME = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

// 当前环境是否已绑定可用的 R2 桶（env.FILES）
export function hasObjectStore(env) {
  const b = env && env.FILES
  return !!(b && typeof b.get === 'function' && typeof b.put === 'function' && typeof b.delete === 'function')
}

// 是否为 R2 头像对象 key（旧数据是 data:image/... 的 data URL，不算）
export function isAvatarKey(value) {
  return typeof value === 'string' && value.startsWith(AVATAR_KEY_PREFIX)
}

// 生成不可猜测的头像对象 key：avatars/{userId}/{随机串}.{ext}
export function makeAvatarKey(userId, mime) {
  const ext = EXT_BY_MIME[mime] || 'bin'
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 16)
  return `${AVATAR_KEY_PREFIX}${userId}/${rand}.${ext}`
}

export async function putAvatarObject(env, key, bytes, mime) {
  await env.FILES.put(key, bytes, {
    httpMetadata: {
      contentType: mime,
      // 访问地址带 ?v={avatar_ver}，内容变化时版本号会递增，可以安全地长期缓存
      cacheControl: 'public, max-age=31536000, immutable',
    },
  })
}

// 静默删除 R2 头像对象；清理失败不影响主流程
export async function deleteAvatarObject(env, stored) {
  if (!isAvatarKey(stored) || !hasObjectStore(env)) return false
  try {
    await env.FILES.delete(stored)
    return true
  } catch {
    return false
  }
}
