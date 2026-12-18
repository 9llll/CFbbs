// 站点地图：/sitemap.xml
import { escapeXml } from './_lib/util.js'

function ymd(ts) {
  return new Date(ts * 1000).toISOString().slice(0, 10)
}

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin
  const [threadsRes, usersRes] = await Promise.all([
    env.DB.prepare('SELECT id, last_reply_at, created_at FROM threads ORDER BY created_at DESC LIMIT 2000').all(),
    env.DB.prepare('SELECT username FROM users ORDER BY id ASC LIMIT 500').all(),
  ])

  const urls = [
    `  <url><loc>${escapeXml(origin)}/</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>`,
    `  <url><loc>${escapeXml(origin)}/search</loc><changefreq>weekly</changefreq><priority>0.3</priority></url>`,
  ]
  for (const t of threadsRes.results || []) {
    urls.push(
      `  <url><loc>${escapeXml(`${origin}/t/${t.id}`)}</loc><lastmod>${ymd(t.last_reply_at || t.created_at)}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`
    )
  }
  for (const u of usersRes.results || []) {
    urls.push(
      `  <url><loc>${escapeXml(`${origin}/u/${encodeURIComponent(u.username)}`)}</loc><changefreq>weekly</changefreq><priority>0.4</priority></url>`
    )
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`
  return new Response(xml, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=600',
    },
  })
}
