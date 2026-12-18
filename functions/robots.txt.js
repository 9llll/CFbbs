// robots.txt（动态生成，Sitemap 使用当前访问域名）
export async function onRequestGet({ request }) {
  const origin = new URL(request.url).origin
  const body = `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${origin}/sitemap.xml
`
  return new Response(body, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  })
}
