// HTTP 小工具：统一 JSON 响应、Cookie 读取、请求体解析

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers,
    },
  })
}

export function fail(message, status = 400, extra = {}) {
  return json({ error: message, ...extra }, status)
}

export function getCookie(request, name) {
  const header = request.headers.get('cookie')
  if (!header) return null
  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim())
      } catch {
        return part.slice(idx + 1).trim()
      }
    }
  }
  return null
}

export async function readBody(request) {
  const type = request.headers.get('content-type') || ''
  if (!type.includes('application/json')) return {}
  try {
    const data = await request.json()
    return data && typeof data === 'object' ? data : {}
  } catch {
    return {}
  }
}

// 简单的同源校验：浏览器带 Origin 时必须与当前站点一致
export function isSameOrigin(request) {
  const origin = request.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === new URL(request.url).host
  } catch {
    return false
  }
}

export function clientIp(request) {
  return request.headers.get('cf-connecting-ip') || ''
}
