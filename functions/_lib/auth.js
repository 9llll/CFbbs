// 账号与会话：PBKDF2-SHA256 密码哈希 + 数据库只存 token 哈希的 HttpOnly Cookie 会话
import { getCookie } from './http.js'

const COOKIE_NAME = 'xy_sid'
const SESSION_DAYS = 30
const ITERATIONS = 100000
const KEY_LEN = 32
const enc = new TextEncoder()

function b64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let s = ''
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i])
  return btoa(s)
}

function unb64(str) {
  const bin = atob(str)
  const arr = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
  return arr
}

function toHex(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let s = ''
  for (let i = 0; i < arr.length; i++) s += arr[i].toString(16).padStart(2, '0')
  return s
}

async function derive(password, salt, iterations, bytes) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, bytes * 8)
  return new Uint8Array(bits)
}

// 格式：pbkdf2$<迭代次数>$<salt base64>$<hash base64>
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const hash = await derive(password, salt, ITERATIONS, KEY_LEN)
  return `pbkdf2$${ITERATIONS}$${b64(salt)}$${b64(hash)}`
}

export async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$')
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false
  const iterations = parseInt(parts[1], 10)
  if (!Number.isFinite(iterations) || iterations < 1000 || iterations > 2000000) return false
  let salt, expected
  try {
    salt = unb64(parts[2])
    expected = unb64(parts[3])
  } catch {
    return false
  }
  const actual = await derive(password, salt, iterations, expected.length)
  if (actual.length !== expected.length) return false
  let diff = 0
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i]
  return diff === 0
}

async function sha256Hex(text) {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text))))
}

function randomToken() {
  return toHex(crypto.getRandomValues(new Uint8Array(32)))
}

function cookieAttrs(request, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
}

export async function createSession(env, userId, request) {
  const token = randomToken()
  const now = Math.floor(Date.now() / 1000)
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256Hex(token), userId, now, now + SESSION_DAYS * 86400)
    .run()
  return `${COOKIE_NAME}=${token}; ${cookieAttrs(request, SESSION_DAYS * 86400)}`
}

// 封禁状态：0 = 正常；-1 = 永久；正数 = 解封时间戳（秒）
export function isBanActive(bannedUntil, now = Math.floor(Date.now() / 1000)) {
  const v = Number(bannedUntil) || 0
  return v !== 0 && (v < 0 || v > now)
}

export async function getSessionUser(env, request) {
  const token = getCookie(request, COOKIE_NAME)
  if (!token) return null
  const hash = await sha256Hex(token)
  const row = await env.DB.prepare(
    `SELECT u.id, u.username, u.role, u.color, u.bio, u.signature, u.credits, u.banned_until, u.created_at, s.expires_at,
            (u.avatar IS NOT NULL) AS avatar_has, u.avatar_ver
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`
  )
    .bind(hash)
    .first()
  if (!row) return null
  if (row.expires_at < Math.floor(Date.now() / 1000)) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(hash).run()
    return null
  }
  // 被封禁的账号视为未登录：所有写操作都会要求重新登录，而登录接口会给出封禁原因
  if (isBanActive(row.banned_until)) return null
  return {
    id: row.id, username: row.username, role: row.role, color: row.color, bio: row.bio,
    signature: row.signature || '', credits: row.credits ?? 0, created_at: row.created_at,
    avatar_has: row.avatar_has, avatar_ver: row.avatar_ver,
  }
}

export async function destroySession(env, request) {
  const token = getCookie(request, COOKIE_NAME)
  if (token) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run()
  }
  return `${COOKIE_NAME}=; ${cookieAttrs(request, 0)}`
}
