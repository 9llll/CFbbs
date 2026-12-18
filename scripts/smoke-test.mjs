// 本地接口冒烟测试：先启动 npm run dev，再运行 node scripts/smoke-test.mjs
// 仅用于开发自测，会写入测试数据（测试结束会清理主题与回复，但会留下一个测试账号）
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8788'

let pass = 0
let fail = 0
const failures = []

function check(name, cond, extra = '') {
  if (cond) {
    pass++
    console.log(`  ✓ ${name}`)
  } else {
    fail++
    failures.push(name + (extra ? ` — ${extra}` : ''))
    console.log(`  ✗ ${name}${extra ? ' — ' + extra : ''}`)
  }
}

async function req(path, { method = 'GET', body, cookie, headers = {} } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let data = null
  try {
    data = JSON.parse(text)
  } catch {
    data = text
  }
  const setCookie = res.headers.get('set-cookie') || ''
  return { status: res.status, data, cookie: setCookie ? setCookie.split(';')[0] : '', headers: res.headers }
}

function section(title) {
  console.log(`\n== ${title} ==`)
}

const stamp = Date.now().toString().slice(-6)
const testUser = `测试员${stamp}`
const testPass = 'test123456'

/* ---------------- 公共只读 ---------------- */
section('元信息与列表')
{
  const meta = await req('/api/meta')
  check('GET /api/meta 200', meta.status === 200)
  check('4 个分区 / 12 个版块', meta.data.sections?.length === 4 && meta.data.sections.reduce((a, s) => a + s.boards.length, 0) === 12)
  check('种子数据统计（31 主题）', meta.data.stats?.threads === 31, JSON.stringify(meta.data.stats))
  check('热门标签非空', Array.isArray(meta.data.hotTags) && meta.data.hotTags.length > 0)

  const list = await req('/api/threads')
  check('默认列表：12 条 / 共 31 / 3 页', list.data.items?.length === 12 && list.data.total === 31 && list.data.pages === 3)
  check('默认列表置顶优先', list.data.items?.[0]?.is_pinned === true)

  const page2 = await req('/api/threads?page=2')
  check('分页 page=2 生效', page2.data.page === 2 && page2.data.items.length === 12)
  const page9 = await req('/api/threads?page=999')
  check('越界分页回落到最后一页', page9.data.page === 3 && page9.data.items.length === 7)

  const hot = await req('/api/threads?sort=hot&limit=5')
  check('热门排序 limit=5', hot.data.items?.length === 5)
  const essence = await req('/api/threads?sort=essence')
  check('精华筛选全部为精华', essence.data.total > 0 && essence.data.items.every((t) => t.is_essence))

  const byBoard = await req('/api/threads?board=cloudflare')
  check('按版块筛选 cloudflare = 4', byBoard.data.total === 4)
  const bySection = await req('/api/threads?section=tech')
  check('按分区筛选 tech = 13', bySection.data.total === 13, String(bySection.data.total))
  const byTag = await req('/api/threads?tag=' + encodeURIComponent('D1'))
  check('按标签筛选 D1 >= 2', byTag.data.total >= 2)
  const byQuery = await req('/api/threads?q=' + encodeURIComponent('Cloudflare'))
  check('关键词搜索命中', byQuery.data.total >= 2)
  const inj = await req('/api/threads?q=' + encodeURIComponent("%' OR 1=1 --"))
  check('搜索参数被安全绑定（无注入）', inj.status === 200 && inj.data.total === 0)
}

section('主题详情与用户')
let thread1Likes = 0
{
  const t1 = await req('/api/threads/1')
  check('GET /api/threads/1 200', t1.status === 200 && t1.data.thread.id === 1)
  check('详情包含 4 条回复', t1.data.replies?.length === 4)
  check('作者统计字段存在', typeof t1.data.thread.author.stats?.threads === 'number')
  thread1Likes = t1.data.thread.likes
  const t1again = await req('/api/threads/1')
  check('浏览量递增', t1again.data.thread.views === t1.data.thread.views + 1)
  const missing = await req('/api/threads/99999')
  check('不存在的主题 404', missing.status === 404)

  const u = await req('/api/users/' + encodeURIComponent('云帆'))
  check('用户主页 200 且有统计', u.status === 200 && u.data.user.stats.threads >= 2 && Array.isArray(u.data.threads))
  const u404 = await req('/api/users/no_such_user_xyz')
  check('不存在的用户 404', u404.status === 404)

  const feed = await req('/feed.xml')
  check('/feed.xml 返回 XML', feed.status === 200 && String(feed.data).includes('<rss'))
  const sitemap = await req('/sitemap.xml')
  check('/sitemap.xml 返回 XML', sitemap.status === 200 && String(sitemap.data).includes('<urlset'))
  const robots = await req('/robots.txt')
  check('/robots.txt 含 Sitemap', robots.status === 200 && String(robots.data).includes('Sitemap:'))
}

/* ---------------- 账号与写操作 ---------------- */
section('注册 / 登录 / 会话')
let userCookie = ''
let adminCookie = ''
{
  const bad = await req('/api/auth/register', { method: 'POST', body: { username: 'a', password: '123' } })
  check('非法注册参数被拒绝 400', bad.status === 400)

  const reg = await req('/api/auth/register', { method: 'POST', body: { username: testUser, password: testPass } })
  check('注册成功 201 + Set-Cookie', reg.status === 201 && reg.cookie.startsWith('xy_sid=') && reg.data.user.username === testUser)
  userCookie = reg.cookie

  const dup = await req('/api/auth/register', { method: 'POST', body: { username: testUser, password: testPass } })
  check('重复用户名 409', dup.status === 409)

  const me = await req('/api/auth/me', { cookie: userCookie })
  check('me 返回当前用户', me.data.user?.username === testUser)

  const wrong = await req('/api/auth/login', { method: 'POST', body: { username: testUser, password: 'wrong-pass' } })
  check('错误密码 401', wrong.status === 401)

  const admin = await req('/api/auth/login', { method: 'POST', body: { username: '羡鱼', password: 'admin123456' } })
  check('管理员登录成功', admin.status === 200 && admin.data.user.role === 'admin' && admin.cookie.startsWith('xy_sid='))
  adminCookie = admin.cookie

  const evil = await req('/api/auth/login', { method: 'POST', body: { username: testUser, password: testPass }, headers: { origin: 'https://evil.example' } })
  check('跨站 Origin 被拒绝 403', evil.status === 403)
}

section('点赞 / 回复')
let createdReplyId = 0
{
  const noAuth = await req('/api/threads/1/like', { method: 'POST' })
  check('未登录点赞 401', noAuth.status === 401)

  const like1 = await req('/api/threads/1/like', { method: 'POST', cookie: userCookie })
  check('点赞成功且计数 +1', like1.status === 200 && like1.data.liked === true && like1.data.likes === thread1Likes + 1)
  const like2 = await req('/api/threads/1/like', { method: 'POST', cookie: userCookie })
  check('再次点赞取消且计数还原', like2.data.liked === false && like2.data.likes === thread1Likes)

  const emptyReply = await req('/api/threads/1/replies', { method: 'POST', cookie: userCookie, body: { content: ' ' } })
  check('空回复被拒绝 400', emptyReply.status === 400)

  const broken = await req('/api/threads/99999/replies', { method: 'POST', cookie: userCookie, body: { content: 'hello' } })
  check('回复不存在的主题 404', broken.status === 404)

  const reply = await req('/api/threads/1/replies', { method: 'POST', cookie: userCookie, body: { content: '这是一条来自冒烟测试的回复', quote: '林深' } })
  check('发表回复成功，楼层为 5', reply.status === 201 && reply.data.reply.floor === 5 && reply.data.reply.quote_username === '林深')
  createdReplyId = reply.data.reply.id

  const rLike1 = await req(`/api/replies/${createdReplyId}/like`, { method: 'POST', cookie: userCookie })
  check('回复点赞成功', rLike1.data.liked === true && rLike1.data.likes === 1)
  const rLike2 = await req(`/api/replies/${createdReplyId}/like`, { method: 'POST', cookie: userCookie })
  check('回复取消点赞', rLike2.data.liked === false && rLike2.data.likes === 0)

  const otherDel = await req(`/api/replies/${createdReplyId}`, { method: 'DELETE', cookie: userCookie })
  check('删除自己的回复成功', otherDel.status === 200)
  const t1 = await req('/api/threads/1')
  check('回复删除后数量还原为 4', t1.data.thread.replies_count === 4 && t1.data.replies.length === 4)
}

section('发帖 / 管理员操作 / 权限')
{
  const shortTitle = await req('/api/threads', { method: 'POST', cookie: userCookie, body: { board: 'chat', title: '短', content: '正文内容' } })
  check('过短标题被拒绝 400', shortTitle.status === 400)

  const badBoard = await req('/api/threads', { method: 'POST', cookie: userCookie, body: { board: 'nope', title: '这是一个合法的标题', content: '正文内容' } })
  check('不存在的版块被拒绝 400', badBoard.status === 400)

  const badCover = await req('/api/threads', { method: 'POST', cookie: userCookie, body: { board: 'chat', title: '这是一个合法的标题', content: '正文内容', cover: 'javascript:alert(1)' } })
  check('非法封面地址被拒绝 400', badCover.status === 400)

  const created = await req('/api/threads', { method: 'POST', cookie: userCookie, body: { board: 'chat', title: '【冒烟测试】临时主题，稍后删除', content: '正文 **加粗** `code`\n\n> 引用', tags: '测试, 冒烟, 测试' } })
  check('发帖成功 201', created.status === 201 && created.data.id > 0)
  const tid = created.data.id

  const detail = await req(`/api/threads/${tid}`)
  check('新主题可读取且标签去重', detail.status === 200 && detail.data.thread.tags.length === 2)

  const forbidden = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: userCookie, body: { is_pinned: true } })
  check('普通用户置顶被拒绝 403', forbidden.status === 403)

  const pin = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: adminCookie, body: { is_pinned: true, is_essence: true } })
  check('管理员置顶 + 加精成功', pin.status === 200 && pin.data.flags.is_pinned === true && pin.data.flags.is_essence === true)
  const pinList = await req('/api/threads?board=chat')
  check('置顶主题出现在版块列表顶部', pinList.data.items[0]?.id === tid && pinList.data.items[0]?.is_pinned === true)

  const lock = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: adminCookie, body: { is_locked: true } })
  check('管理员锁定主题', lock.data.flags.is_locked === true)
  const lockedReply = await req(`/api/threads/${tid}/replies`, { method: 'POST', cookie: userCookie, body: { content: '锁定后不能回复' } })
  check('锁定后回复被拒绝 403', lockedReply.status === 403)

  const delOther = await req(`/api/threads/${tid}`, { method: 'DELETE', cookie: adminCookie })
  check('管理员删除主题成功', delOther.status === 200)
  const gone = await req(`/api/threads/${tid}`)
  check('删除后主题 404', gone.status === 404)
}

section('个人资料 / 退出')
{
  const patch = await req('/api/auth/me', { method: 'PATCH', cookie: userCookie, body: { bio: '我是冒烟测试账号' } })
  check('更新简介成功', patch.status === 200 && patch.data.user.bio === '我是冒烟测试账号')

  const out = await req('/api/auth/logout', { method: 'POST', cookie: userCookie })
  check('退出登录成功', out.status === 200)
  const me = await req('/api/auth/me', { cookie: userCookie })
  check('退出后会话失效', me.data.user === null)
}

console.log(`\n结果：${pass} 通过，${fail} 失败`)
if (fail) {
  console.log('失败项：')
  failures.forEach((f) => console.log(' - ' + f))
  process.exit(1)
}
console.log(`测试账号：${testUser} / ${testPass}`)
