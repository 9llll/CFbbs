// RSS 2.0 订阅源：/feed.xml
import { escapeXml, stripMarkdown, loadSettings } from './_lib/util.js'

function rfc822(ts) {
  return new Date(ts * 1000).toUTCString()
}

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin
  const site = await loadSettings(env)
  const { results } = await env.DB.prepare(
    `SELECT t.id, t.title, t.content, t.created_at, u.username, s.name AS section_name
     FROM threads t
     JOIN users u ON u.id = t.user_id
     JOIN boards b ON b.id = t.board_id
     JOIN sections s ON s.id = b.section_id
     ORDER BY t.created_at DESC LIMIT 30`
  ).all()

  const items = (results || [])
    .map((r) => {
      const link = `${origin}/t/${r.id}`
      return `    <item>
      <title>${escapeXml(r.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${rfc822(r.created_at)}</pubDate>
      <category>${escapeXml(r.section_name)}</category>
      <author>${escapeXml(r.username)}</author>
      <description>${escapeXml(stripMarkdown(r.content, 180))}</description>
    </item>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(site.site_name)}</title>
    <link>${escapeXml(origin)}/</link>
    <atom:link href="${escapeXml(origin)}/feed.xml" rel="self" type="application/rss+xml" />
    <description>${escapeXml(site.site_description)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${rfc822(Math.floor(Date.now() / 1000))}</lastBuildDate>
${items}
  </channel>
</rss>
`
  return new Response(xml, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  })
}
