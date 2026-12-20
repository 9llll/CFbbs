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

/* ---------------- 管理后台 ---------------- */
section('管理后台 / 权限 / 用户管理')
{
  const testUserB = `测试乙${stamp}`
  const regB = await req('/api/auth/register', { method: 'POST', body: { username: testUserB, password: testPass } })
  check('注册第二个测试用户成功', regB.status === 201 && regB.cookie.startsWith('xy_sid='))
  const cookieB = regB.cookie
  const idB = regB.data.user.id

  const anon = await req('/api/admin/overview')
  check('未登录访问管理后台被拒绝 401', anon.status === 401)
  const noAdmin1 = await req('/api/admin/overview', { cookie: cookieB })
  check('普通用户访问概览被拒绝 403', noAdmin1.status === 403)
  const noAdmin2 = await req('/api/admin/users', { cookie: cookieB })
  check('普通用户访问用户列表被拒绝 403', noAdmin2.status === 403)

  const ov = await req('/api/admin/overview', { cookie: adminCookie })
  check(
    '管理员概览：统计正确（12 用户 / 31 主题 / 1 管理员）',
    ov.status === 200 && ov.data.stats?.users === 12 && ov.data.stats?.threads === 31 && ov.data.stats?.admins === 1,
    JSON.stringify(ov.data.stats)
  )
  check('概览包含最新主题 / 用户 / 回复', ov.data.recentThreads?.length === 6 && ov.data.recentUsers?.length === 6 && ov.data.recentReplies?.length === 6)

  const at = await req('/api/admin/threads', { cookie: adminCookie })
  check('管理员主题列表：15 条 / 共 31', at.status === 200 && at.data.items?.length === 15 && at.data.total === 31 && at.data.pages === 3)
  check('主题列表包含版块与作者字段', typeof at.data.items?.[0]?.board?.name === 'string' && typeof at.data.items?.[0]?.author?.username === 'string')
  const atq = await req('/api/admin/threads?q=' + encodeURIComponent('Cloudflare'), { cookie: adminCookie })
  check('后台按关键词筛选主题', atq.status === 200 && atq.data.total >= 2 && atq.data.items.every((t) => t.title.toLowerCase().includes('cloudflare')))
  const atq2 = await req('/api/admin/threads?q=' + encodeURIComponent('云帆'), { cookie: adminCookie })
  check('后台按作者用户名筛选主题', atq2.status === 200 && atq2.data.total >= 1 && atq2.data.items.every((t) => t.author.username === '云帆'))

  const au = await req('/api/admin/users', { cookie: adminCookie })
  const adminRow = au.data.items?.find((u) => u.username === '羡鱼')
  check('用户列表：12 位且含管理员与测试账号', au.status === 200 && au.data.total === 12 && adminRow?.role === 'admin' && au.data.items?.some((u) => u.username === testUserB))
  check('用户列表包含内容统计字段', typeof adminRow?.threads === 'number' && typeof adminRow?.replies === 'number')
  const auq = await req('/api/admin/users?q=' + encodeURIComponent(testUserB), { cookie: adminCookie })
  check('后台按用户名搜索', auq.status === 200 && auq.data.total === 1 && auq.data.items[0].id === idB)

  const badRole = await req(`/api/admin/users/${idB}`, { method: 'PATCH', cookie: adminCookie, body: { role: 'superman' } })
  check('非法角色参数被拒绝 400', badRole.status === 400)
  const promoLack = await req(`/api/admin/users/${idB}`, { method: 'PATCH', cookie: cookieB, body: { role: 'admin' } })
  check('普通用户自行提升权限被拒绝 403', promoLack.status === 403)

  const promo = await req(`/api/admin/users/${idB}`, { method: 'PATCH', cookie: adminCookie, body: { role: 'admin' } })
  check('管理员将用户设为管理员', promo.status === 200 && promo.data.user?.role === 'admin')
  const meB = await req('/api/auth/me', { cookie: cookieB })
  check('角色变更立即生效', meB.data.user?.role === 'admin')
  const bAdmin = await req('/api/admin/overview', { cookie: cookieB })
  check('新管理员可以访问后台', bAdmin.status === 200)

  const demote = await req(`/api/admin/users/${idB}`, { method: 'PATCH', cookie: adminCookie, body: { role: 'user' } })
  check('管理员取消对方管理员身份', demote.status === 200 && demote.data.user?.role === 'user')
  const bNoAdmin = await req('/api/admin/users', { cookie: cookieB })
  check('被取消后立即失去后台权限 403', bNoAdmin.status === 403)

  const selfDemote = await req('/api/admin/users/1', { method: 'PATCH', cookie: adminCookie, body: { role: 'user' } })
  check('管理员不能取消自己的身份 400', selfDemote.status === 400)
  const selfDelete = await req('/api/admin/users/1', { method: 'DELETE', cookie: adminCookie })
  check('管理员不能删除自己 400', selfDelete.status === 400)
  const delByUser = await req('/api/admin/users/2', { method: 'DELETE', cookie: cookieB })
  check('普通用户删除他人被拒绝 403', delByUser.status === 403)
  const del404 = await req('/api/admin/users/99999', { method: 'DELETE', cookie: adminCookie })
  check('删除不存在的用户 404', del404.status === 404)

  // 级联删除：B 发主题 + 在主题 2 下回复，然后管理员删除 B
  const t2before = await req('/api/threads/2')
  const beforeCount = t2before.data.thread.replies_count
  const bThread = await req('/api/threads', { method: 'POST', cookie: cookieB, body: { board: 'chat', title: '【冒烟测试】待删除用户发布的主题', content: '正文内容' } })
  check('测试用户 B 发帖成功', bThread.status === 201)
  const bReply = await req('/api/threads/2/replies', { method: 'POST', cookie: cookieB, body: { content: '用户 B 在主题 2 下的回复' } })
  check('测试用户 B 回复主题 2 成功', bReply.status === 201 && bReply.data.reply.floor === beforeCount + 1)

  const delUser = await req(`/api/admin/users/${idB}`, { method: 'DELETE', cookie: adminCookie })
  check('管理员删除用户成功并返回清理的主题数', delUser.status === 200 && delUser.data.ok === true && delUser.data.deletedThreads === 1)
  const goneThread = await req(`/api/threads/${bThread.data.id}`)
  check('被删用户的主题随之删除 404', goneThread.status === 404)
  const t2after = await req('/api/threads/2')
  check(
    '被删用户在他人主题下的回复被移除且楼层重排',
    t2after.data.thread.replies_count === beforeCount &&
      t2after.data.replies.length === beforeCount &&
      t2after.data.replies.every((r, i) => r.floor === i + 1),
    `count=${t2after.data.thread.replies_count} replies=${t2after.data.replies.length}`
  )
  const meBAfter = await req('/api/auth/me', { cookie: cookieB })
  check('被删用户的会话立即失效', meBAfter.data.user === null)
  const userGone = await req('/api/users/' + encodeURIComponent(testUserB))
  check('被删用户的个人主页 404', userGone.status === 404)
  const searchGone = await req('/api/admin/users?q=' + encodeURIComponent(testUserB), { cookie: adminCookie })
  check('用户列表中不再出现被删用户', searchGone.data.total === 0)
}

section('管理后台 / 趋势 / 筛选与批量 / 回复管理 / 重置密码')
{
  const testUserC = `测试丙${stamp}`
  const regC = await req('/api/auth/register', { method: 'POST', body: { username: testUserC, password: testPass } })
  check('注册第三个测试用户成功', regC.status === 201 && regC.cookie.startsWith('xy_sid='))
  const cookieC = regC.cookie
  const idC = regC.data.user.id

  // 未登录 / 普通用户越权
  const noAuth1 = await req('/api/admin/replies')
  const noAuth2 = await req('/api/admin/threads/batch', { method: 'POST', body: { ids: [1], action: 'pin' } })
  const noAuth3 = await req('/api/admin/users/1/password', { method: 'POST', body: { password: 'whatever123' } })
  check('未登录访问回复管理被拒绝 401', noAuth1.status === 401)
  check('未登录调用批量操作被拒绝 401', noAuth2.status === 401)
  check('未登录调用重置密码被拒绝 401', noAuth3.status === 401)
  const noAdmin1 = await req('/api/admin/replies', { cookie: cookieC })
  const noAdmin2 = await req('/api/admin/threads/batch', { method: 'POST', cookie: cookieC, body: { ids: [1], action: 'pin' } })
  const noAdmin3 = await req('/api/admin/users/1/password', { method: 'POST', cookie: cookieC, body: { password: 'whatever123' } })
  check('普通用户访问回复管理被拒绝 403', noAdmin1.status === 403)
  check('普通用户批量操作被拒绝 403', noAdmin2.status === 403)
  check('普通用户重置密码被拒绝 403', noAdmin3.status === 403)

  // 概览：趋势与内容状态
  const ov = await req('/api/admin/overview', { cookie: adminCookie })
  const trend = ov.data.trend || []
  check('概览返回 7 天趋势数组', ov.status === 200 && trend.length === 7 && trend.every((d) => /^\d{2}-\d{2}$/.test(d.date) && /^周[日一二三四五六]$/.test(d.weekday) && typeof d.threads === 'number' && typeof d.replies === 'number'))
  check('趋势最后一天为今天', trend[6]?.isToday === true && trend[0]?.isToday === false)
  check(
    '概览包含内容状态统计（置顶 2 / 精华 4）',
    ov.data.stats.pinnedThreads === 2 && ov.data.stats.essenceThreads === 4 && typeof ov.data.stats.lockedThreads === 'number' && typeof ov.data.stats.zeroReplyThreads === 'number',
    JSON.stringify({ p: ov.data.stats.pinnedThreads, e: ov.data.stats.essenceThreads })
  )

  // 主题筛选与计数
  const fEssence = await req('/api/admin/threads?filter=essence', { cookie: adminCookie })
  check('主题筛选：精华 = 4 且全部为精华', fEssence.status === 200 && fEssence.data.total === 4 && fEssence.data.items.every((t) => t.is_essence))
  const fPinned = await req('/api/admin/threads?filter=pinned', { cookie: adminCookie })
  check('主题筛选：置顶 = 2 且全部为置顶', fPinned.data.total === 2 && fPinned.data.items.every((t) => t.is_pinned))
  const fLocked = await req('/api/admin/threads?filter=locked', { cookie: adminCookie })
  check('主题筛选：锁定 = 0 且返回空列表', fLocked.data.total === 0 && fLocked.data.items.length === 0)
  const fZero = await req('/api/admin/threads?filter=zero', { cookie: adminCookie })
  check('主题筛选：零回复数与概览一致', fZero.data.total === ov.data.stats.zeroReplyThreads && fZero.data.counts?.zero === ov.data.stats.zeroReplyThreads)
  check(
    '主题筛选计数完整（31 / 2 / 4 / 0）',
    fEssence.data.counts?.all === 31 && fEssence.data.counts?.pinned === 2 && fEssence.data.counts?.essence === 4 && fEssence.data.counts?.locked === 0
  )
  const fCombo = await req('/api/admin/threads?filter=essence&q=Cloudflare', { cookie: adminCookie })
  check('主题筛选与搜索组合生效', fCombo.data.total >= 1 && fCombo.data.items.every((t) => t.is_essence && /cloudflare/i.test(t.title)))

  // 批量操作
  const tA = await req('/api/threads', { method: 'POST', cookie: cookieC, body: { board: 'chat', title: '【冒烟测试】批量操作主题 A', content: '正文内容' } })
  const tB = await req('/api/threads', { method: 'POST', cookie: cookieC, body: { board: 'chat', title: '【冒烟测试】批量操作主题 B', content: '正文内容' } })
  check('创建两篇批量测试主题', tA.status === 201 && tB.status === 201)
  const ids = [tA.data.id, tB.data.id]
  const batchEmpty = await req('/api/admin/threads/batch', { method: 'POST', cookie: adminCookie, body: { ids: [], action: 'pin' } })
  check('批量操作空选择被拒绝 400', batchEmpty.status === 400)
  const batchBad = await req('/api/admin/threads/batch', { method: 'POST', cookie: adminCookie, body: { ids, action: 'explode' } })
  check('批量操作未知动作被拒绝 400', batchBad.status === 400)

  const bPin = await req('/api/admin/threads/batch', { method: 'POST', cookie: adminCookie, body: { ids, action: 'pin' } })
  const afterPin = await req('/api/admin/threads?filter=pinned', { cookie: adminCookie })
  check('批量置顶 2 篇生效', bPin.status === 200 && bPin.data.affected === 2 && ids.every((id) => afterPin.data.items.some((t) => t.id === id && t.is_pinned)))
  const bUnpin = await req('/api/admin/threads/batch', { method: 'POST', cookie: adminCookie, body: { ids, action: 'unpin' } })
  const afterUnpin = await req('/api/admin/threads?filter=pinned', { cookie: adminCookie })
  check('批量取消置顶生效', bUnpin.data.affected === 2 && afterUnpin.data.total === 2 && !ids.some((id) => afterUnpin.data.items.some((t) => t.id === id)))
  const bEssence = await req('/api/admin/threads/batch', { method: 'POST', cookie: adminCookie, body: { ids, action: 'essence' } })
  const bLock = await req('/api/admin/threads/batch', { method: 'POST', cookie: adminCookie, body: { ids, action: 'lock' } })
  const afterLock = await req('/api/admin/threads?filter=locked', { cookie: adminCookie })
  check('批量加精 + 锁定生效', bEssence.data.affected === 2 && bLock.data.affected === 2 && afterLock.data.total === 2 && afterLock.data.items.every((t) => t.is_locked && t.is_essence))
  const lockedReply = await req(`/api/threads/${ids[0]}/replies`, { method: 'POST', cookie: cookieC, body: { content: '锁定后不应能回复' } })
  check('批量锁定后主题不可回复 403', lockedReply.status === 403)
  const bDelete = await req('/api/admin/threads/batch', { method: 'POST', cookie: adminCookie, body: { ids, action: 'delete' } })
  const goneA = await req(`/api/threads/${ids[0]}`)
  const goneB = await req(`/api/threads/${ids[1]}`)
  check('批量删除 2 篇主题并级联清理', bDelete.status === 200 && bDelete.data.affected === 2 && goneA.status === 404 && goneB.status === 404)

  // 回复管理
  const replies1 = await req('/api/admin/replies', { cookie: adminCookie })
  check('回复列表：15 条 / 共 100 条', replies1.status === 200 && replies1.data.items?.length === 15 && replies1.data.total === 100 && replies1.data.pages === 7)
  const r0 = replies1.data.items?.[0]
  check('回复列表包含主题、作者与摘要字段', typeof r0?.thread?.id === 'number' && typeof r0?.thread?.title === 'string' && typeof r0?.author?.username === 'string' && typeof r0?.excerpt === 'string' && typeof r0?.floor === 'number')
  const rSearch = await req('/api/admin/replies?q=' + encodeURIComponent('D1'), { cookie: adminCookie })
  check('回复按关键词搜索', rSearch.status === 200 && rSearch.data.total >= 5 && rSearch.data.items.every((r) => /d1/i.test(r.excerpt) || /d1/i.test(r.thread.title) || /d1/i.test(r.author.username)))

  const cReply = await req('/api/threads/3/replies', { method: 'POST', cookie: cookieC, body: { content: '【冒烟测试】待管理员删除的回复' } })
  check('测试用户发表回复成功', cReply.status === 201)
  const rAfterPost = await req('/api/admin/replies?q=' + encodeURIComponent('待管理员删除的回复'), { cookie: adminCookie })
  check('后台回复搜索命中新回复', rAfterPost.data.total === 1 && rAfterPost.data.items[0].id === cReply.data.reply.id && rAfterPost.data.items[0].thread.id === 3)
  const delReply = await req(`/api/replies/${cReply.data.reply.id}`, { method: 'DELETE', cookie: adminCookie })
  const t3 = await req('/api/threads/3')
  check('管理员在后台删除回复并重排楼层', delReply.status === 200 && t3.data.thread.replies_count === t3.data.replies.length && t3.data.replies.every((r, i) => r.floor === i + 1))

  // 用户角色筛选
  const uAdmins = await req('/api/admin/users?role=admin', { cookie: adminCookie })
  check('用户筛选：管理员 1 位', uAdmins.status === 200 && uAdmins.data.total === 1 && uAdmins.data.items[0].role === 'admin')
  const uNormal = await req('/api/admin/users?role=user', { cookie: adminCookie })
  check('用户筛选：普通用户与计数一致', uNormal.data.total === uNormal.data.counts?.users && uNormal.data.items.every((u) => u.role === 'user') && uNormal.data.counts?.all === uAdmins.data.counts?.all)
  const uAll = await req('/api/admin/users', { cookie: adminCookie })
  check('用户计数 = 管理员 + 普通用户', uAll.data.counts?.all === uAll.data.counts?.admins + uAll.data.counts?.users && uAll.data.counts?.admins === 1)

  // 重置密码
  const badPwd = await req(`/api/admin/users/${idC}/password`, { method: 'POST', cookie: adminCookie, body: { password: '123' } })
  check('重置密码过短被拒绝 400', badPwd.status === 400)
  const pwd404 = await req('/api/admin/users/99999/password', { method: 'POST', cookie: adminCookie, body: { password: 'newpass888' } })
  check('重置不存在用户的密码 404', pwd404.status === 404)
  const reset = await req(`/api/admin/users/${idC}/password`, { method: 'POST', cookie: adminCookie, body: { password: 'newpass888' } })
  check('管理员重置用户密码成功', reset.status === 200 && reset.data.ok === true)
  const meCOld = await req('/api/auth/me', { cookie: cookieC })
  check('重置密码后旧会话立即失效', meCOld.data.user === null)
  const oldLogin = await req('/api/auth/login', { method: 'POST', body: { username: testUserC, password: testPass } })
  check('重置后旧密码无法登录 401', oldLogin.status === 401)
  const newLogin = await req('/api/auth/login', { method: 'POST', body: { username: testUserC, password: 'newpass888' } })
  check('重置后新密码登录成功', newLogin.status === 200 && newLogin.data.user?.username === testUserC)

  // 清理测试账号
  const delC = await req(`/api/admin/users/${idC}`, { method: 'DELETE', cookie: adminCookie })
  check('清理测试账号成功', delC.status === 200 && delC.data.ok === true)
  const goneC = await req('/api/admin/users?q=' + encodeURIComponent(testUserC), { cookie: adminCookie })
  check('测试账号已从用户列表移除', goneC.data.total === 0)
}

/* ---------------- v1.3 互动增强 ---------------- */
section('互动增强 / 投票 / 回复可见')
let idD = 0
let testUserD = ''
let pollCleanup = null
{
  const pollT = await req('/api/threads/4')
  const poll = pollT.data.thread.poll
  check('投票主题返回 poll 数据（5 选项 / 8 人参与）', !!poll && poll.is_multi === false && poll.options.length === 5 && poll.total_voters === 8 && poll.total_votes === 8)
  check('未登录查看投票：my_votes 为空', Array.isArray(poll.my_votes) && poll.my_votes.length === 0)

  const voteNoAuth = await req('/api/threads/4/vote', { method: 'POST', body: { option_ids: [poll.options[0].id] } })
  check('未登录投票 401', voteNoAuth.status === 401)

  testUserD = `测试丁${stamp}`
  const regD = await req('/api/auth/register', { method: 'POST', body: { username: testUserD, password: testPass } })
  check('注册互动测试用户成功', regD.status === 201 && regD.cookie.startsWith('xy_sid='))
  const cookieD = regD.cookie
  idD = regD.data.user.id

  // 单选投票、改投与参数校验
  const optEdge = poll.options[0].id
  const optChrome = poll.options[1].id
  const v1 = await req('/api/threads/4/vote', { method: 'POST', cookie: cookieD, body: { option_ids: [optEdge] } })
  check(
    '单选投票成功并计入',
    v1.status === 200 && v1.data.poll.my_votes.includes(optEdge) && v1.data.poll.total_voters === 9 && v1.data.poll.options.find((o) => o.id === optEdge).votes === 1
  )
  const v2 = await req('/api/threads/4/vote', { method: 'POST', cookie: cookieD, body: { option_ids: [optChrome] } })
  check(
    '单选改投：旧票被替换',
    v2.data.poll.my_votes.length === 1 &&
      v2.data.poll.my_votes[0] === optChrome &&
      v2.data.poll.options.find((o) => o.id === optEdge).votes === 0 &&
      v2.data.poll.options.find((o) => o.id === optChrome).votes === 5 &&
      v2.data.poll.total_voters === 9
  )
  const vBad = await req('/api/threads/4/vote', { method: 'POST', cookie: cookieD, body: { option_ids: [optEdge, optChrome] } })
  check('单选提交多个选项被拒绝 400', vBad.status === 400)
  const vBad2 = await req('/api/threads/4/vote', { method: 'POST', cookie: cookieD, body: { option_ids: [99999] } })
  check('不存在的选项被拒绝 400', vBad2.status === 400)
  const vEmpty = await req('/api/threads/4/vote', { method: 'POST', cookie: cookieD, body: { option_ids: [] } })
  check('空选项被拒绝 400', vEmpty.status === 400)
  const t1c = await req('/api/threads/1/vote', { method: 'POST', cookie: cookieD, body: { option_ids: [1] } })
  check('对没有投票的主题投票 404', t1c.status === 404)

  // 创建投票的校验
  const pShort = await req('/api/threads', { method: 'POST', cookie: cookieD, body: { board: 'chat', title: '【冒烟测试】投票校验', content: '正文内容', poll: { options: ['唯一选项'] } } })
  check('投票仅 1 个选项被拒绝 400', pShort.status === 400)
  const pDup = await req('/api/threads', { method: 'POST', cookie: cookieD, body: { board: 'chat', title: '【冒烟测试】投票校验', content: '正文内容', poll: { options: ['A', 'A'] } } })
  check('投票选项重复被拒绝 400', pDup.status === 400)
  const pMany = await req('/api/threads', {
    method: 'POST',
    cookie: cookieD,
    body: { board: 'chat', title: '【冒烟测试】投票校验', content: '正文内容', poll: { options: Array.from({ length: 9 }, (_, i) => '选项' + (i + 1)) } },
  })
  check('投票超过 8 个选项被拒绝 400', pMany.status === 400)

  // 多选投票
  const createdPoll = await req('/api/threads', {
    method: 'POST',
    cookie: cookieD,
    body: { board: 'chat', title: '【冒烟测试】多选投票主题', content: '欢迎投票', poll: { multi: true, options: ['甲', '乙', '丙'] } },
  })
  check('创建多选投票主题成功 201', createdPoll.status === 201)
  const tpid = createdPoll.data.id
  const tp = await req(`/api/threads/${tpid}`, { cookie: cookieD })
  const mp = tp.data.thread.poll
  check('多选投票初始化正确', !!mp && mp.is_multi === true && mp.options.length === 3 && mp.total_voters === 0 && mp.options.every((o) => o.votes === 0))
  const mv1 = await req(`/api/threads/${tpid}/vote`, { method: 'POST', cookie: cookieD, body: { option_ids: [mp.options[0].id, mp.options[1].id] } })
  check('多选投票可同时选 2 项', mv1.status === 200 && mv1.data.poll.my_votes.length === 2 && mv1.data.poll.total_voters === 1 && mv1.data.poll.total_votes === 2)
  const mv2 = await req(`/api/threads/${tpid}/vote`, { method: 'POST', cookie: cookieD, body: { option_ids: [mp.options[2].id] } })
  check('多选重新提交会覆盖旧选择', mv2.data.poll.my_votes.length === 1 && mv2.data.poll.my_votes[0] === mp.options[2].id && mv2.data.poll.total_votes === 1)
  const listPoll = await req('/api/threads?limit=24')
  check(
    '列表项带有投票标记 has_poll',
    listPoll.data.items.some((t) => t.id === tpid && t.has_poll === true) &&
      listPoll.data.items.some((t) => t.id === 4 && t.has_poll === true) &&
      listPoll.data.items.some((t) => t.id === 1 && t.has_poll === false)
  )
  pollCleanup = { tpid, cookieD }

  // 回复可见
  const guestHidden = await req('/api/threads/24')
  check(
    '未回复访客：隐藏内容被服务端掩码',
    guestHidden.data.thread.has_hidden === true && guestHidden.data.thread.hidden_locked === true && guestHidden.data.thread.content.includes('[[HIDE_LOCKED]]') && !guestHidden.data.thread.content.includes('xianyu')
  )
  const unlockBefore = await req('/api/threads/24', { cookie: cookieD })
  check('已登录未回复：仍为锁定状态', unlockBefore.data.thread.hidden_locked === true && !unlockBefore.data.thread.content.includes('xianyu'))
  const hiddenAuthor = await req('/api/threads/24', { cookie: adminCookie })
  check('作者 / 管理员直接可见隐藏内容', hiddenAuthor.data.thread.hidden_locked === false && hiddenAuthor.data.thread.content.includes('[hide]') && hiddenAuthor.data.thread.content.includes('xianyu'))
  const replyUnlock = await req('/api/threads/24/replies', { method: 'POST', cookie: cookieD, body: { content: '回复解锁隐藏内容' } })
  check('回复隐藏主题成功', replyUnlock.status === 201)
  const unlockAfter = await req('/api/threads/24', { cookie: cookieD })
  check('回复后隐藏内容自动解锁', unlockAfter.data.thread.hidden_locked === false && unlockAfter.data.thread.content.includes('xianyu') && unlockAfter.data.thread.has_hidden === true)
  const guestAgain = await req('/api/threads/24')
  check('其他访客仍处于锁定状态', guestAgain.data.thread.hidden_locked === true && !guestAgain.data.thread.content.includes('xianyu'))
  const hiddenReplyDel = await req(`/api/replies/${replyUnlock.data.reply.id}`, { method: 'DELETE', cookie: cookieD })
  const lockedAgain = await req('/api/threads/24', { cookie: cookieD })
  check('删除解锁回复后重新锁定', hiddenReplyDel.status === 200 && lockedAgain.data.thread.hidden_locked === true)

  // 收藏
  const favNoAuth = await req('/api/threads/3/favorite', { method: 'POST' })
  check('未登录收藏 401', favNoAuth.status === 401)
  const fav1 = await req('/api/threads/3/favorite', { method: 'POST', cookie: cookieD })
  check('收藏主题成功并返回收藏数', fav1.status === 200 && fav1.data.favorited === true && fav1.data.favorites_count === 1)
  const favThread = await req('/api/threads/3', { cookie: cookieD })
  check('主题详情返回 favorited 与收藏数', favThread.data.thread.favorited === true && favThread.data.thread.favorites_count === 1)
  const favGuest = await req('/api/threads/3')
  check('未登录查看主题：favorited 为 false', favGuest.data.thread.favorited === false)
  const myFavs = await req('/api/me/favorites', { cookie: cookieD })
  check('我的收藏列表包含刚收藏的主题', myFavs.status === 200 && myFavs.data.total === 1 && myFavs.data.items[0].id === 3)
  const myFavsNoAuth = await req('/api/me/favorites')
  check('未登录访问我的收藏 401', myFavsNoAuth.status === 401)
  const fav2 = await req('/api/threads/3/favorite', { method: 'POST', cookie: cookieD })
  const myFavs2 = await req('/api/me/favorites', { cookie: cookieD })
  check('再次收藏取消并移出列表', fav2.data.favorited === false && fav2.data.favorites_count === 0 && myFavs2.data.total === 0)

  // 关注
  const uLinshen = encodeURIComponent('林深')
  const followNoAuth = await req(`/api/users/${uLinshen}/follow`, { method: 'POST' })
  check('未登录关注 401', followNoAuth.status === 401)
  const followSelf = await req(`/api/users/${encodeURIComponent(testUserD)}/follow`, { method: 'POST', cookie: cookieD })
  check('不能关注自己 400', followSelf.status === 400)
  const follow1 = await req(`/api/users/${uLinshen}/follow`, { method: 'POST', cookie: cookieD })
  check('关注用户成功并返回粉丝数', follow1.status === 200 && follow1.data.following === true && follow1.data.followers === 4)
  const uPage = await req(`/api/users/${uLinshen}`, { cookie: cookieD })
  check('用户主页返回关注状态与粉丝/关注数', uPage.data.user.following === true && uPage.data.user.stats.followers === 4 && uPage.data.user.stats.following === 1)
  const uPageGuest = await req(`/api/users/${uLinshen}`)
  check('未登录查看用户主页 following 为 false', uPageGuest.data.user.following === false)
  const follow2 = await req(`/api/users/${uLinshen}/follow`, { method: 'POST', cookie: cookieD })
  check('再次关注取消关注', follow2.data.following === false && follow2.data.followers === 3)
  const follow404 = await req('/api/users/no_such_user_xyz/follow', { method: 'POST', cookie: cookieD })
  check('关注不存在的用户 404', follow404.status === 404)

  // 签名档
  const sigPatch = await req('/api/auth/me', { method: 'PATCH', cookie: cookieD, body: { bio: '互动测试员', signature: '签名档测试内容' } })
  check('更新简介与签名档成功', sigPatch.status === 200 && sigPatch.data.user.signature === '签名档测试内容' && sigPatch.data.user.bio === '互动测试员')
  const meD = await req('/api/auth/me', { cookie: cookieD })
  check('me 返回签名档', meD.data.user.signature === '签名档测试内容')
  const replyD = await req('/api/threads/1/replies', { method: 'POST', cookie: cookieD, body: { content: '带签名的回复' } })
  check('回复返回作者签名档', replyD.status === 201 && replyD.data.reply.author.signature === '签名档测试内容')
  const t1sig = await req('/api/threads/1')
  const rd = t1sig.data.replies.find((r) => r.id === replyD.data.reply.id)
  check('主题详情回复包含签名档', !!rd && rd.author.signature === '签名档测试内容')
  const longSig = await req('/api/auth/me', { method: 'PATCH', cookie: cookieD, body: { signature: '长'.repeat(200) } })
  check('超长签名档被裁剪到 80 字', longSig.status === 200 && longSig.data.user.signature.length === 80)
  await req('/api/auth/me', { method: 'PATCH', cookie: cookieD, body: { signature: '签名档测试内容' } })
  const delReplyD = await req(`/api/replies/${replyD.data.reply.id}`, { method: 'DELETE', cookie: cookieD })
  check('清理带签名的回复', delReplyD.status === 200)
}

section('管理后台 / 封禁（小黑屋）')
{
  const cookieD = pollCleanup.cookieD
  const banNoAuth = await req(`/api/admin/users/${idD}/ban`, { method: 'POST', body: { days: 1, reason: 'x' } })
  check('未登录封禁 401', banNoAuth.status === 401)
  const ovBefore = await req('/api/admin/overview', { cookie: adminCookie })
  check('概览返回封禁人数（初始 0）', ovBefore.data.stats.bannedUsers === 0)

  const banSelf = await req('/api/admin/users/1/ban', { method: 'POST', cookie: adminCookie, body: { days: 1 } })
  check('不能封禁自己 400', banSelf.status === 400)
  const badDays = await req(`/api/admin/users/${idD}/ban`, { method: 'POST', cookie: adminCookie, body: { days: -1 } })
  check('非法封禁时长被拒绝 400', badDays.status === 400)
  const ban404 = await req('/api/admin/users/99999/ban', { method: 'POST', cookie: adminCookie, body: { days: 1 } })
  check('封禁不存在的用户 404', ban404.status === 404)

  // 管理员账号不可被封禁
  await req(`/api/admin/users/${idD}`, { method: 'PATCH', cookie: adminCookie, body: { role: 'admin' } })
  const banAdminTarget = await req(`/api/admin/users/${idD}/ban`, { method: 'POST', cookie: adminCookie, body: { days: 1 } })
  check('不能封禁管理员账号 400', banAdminTarget.status === 400)
  const demoteD = await req(`/api/admin/users/${idD}`, { method: 'PATCH', cookie: adminCookie, body: { role: 'user' } })
  check('还原测试用户为普通用户', demoteD.status === 200)

  const nowSec = Math.floor(Date.now() / 1000)
  const ban1 = await req(`/api/admin/users/${idD}/ban`, { method: 'POST', cookie: adminCookie, body: { days: 7, reason: '刷屏测试' } })
  check('封禁用户成功（7 天）', ban1.status === 200 && ban1.data.ok === true && ban1.data.user.banned_until > nowSec + 6 * 86400 && ban1.data.user.banned_until <= nowSec + 8 * 86400)
  const meDAfterBan = await req('/api/auth/me', { cookie: cookieD })
  check('封禁后旧会话立即失效', meDAfterBan.data.user === null)
  const loginD = await req('/api/auth/login', { method: 'POST', body: { username: testUserD, password: testPass } })
  check('被封禁用户登录被拒绝 403 且提示原因', loginD.status === 403 && String(loginD.data.error).includes('封禁') && String(loginD.data.error).includes('刷屏测试'))
  const postD = await req('/api/threads', { method: 'POST', cookie: cookieD, body: { board: 'chat', title: '封禁后发帖测试', content: '正文内容' } })
  check('被封禁用户无法发帖 401', postD.status === 401)
  const bans = await req('/api/admin/users?filter=banned', { cookie: adminCookie })
  check(
    '后台封禁筛选：1 位且信息完整',
    bans.status === 200 && bans.data.total === 1 && bans.data.items[0].id === idD && bans.data.items[0].banned === true && bans.data.items[0].ban_reason === '刷屏测试' && bans.data.counts?.banned === 1
  )
  const ovBan = await req('/api/admin/overview', { cookie: adminCookie })
  check('概览统计包含封禁人数', ovBan.data.stats.bannedUsers === 1)
  const uBanPage = await req(`/api/users/${encodeURIComponent(testUserD)}`)
  check('被封禁用户主页展示封禁信息', uBanPage.data.user.banned === true && uBanPage.data.user.ban_reason === '刷屏测试')

  const unban1 = await req(`/api/admin/users/${idD}/unban`, { method: 'POST', cookie: adminCookie })
  check('解除封禁成功', unban1.status === 200 && unban1.data.user.banned_until === 0)
  const loginD2 = await req('/api/auth/login', { method: 'POST', body: { username: testUserD, password: testPass } })
  check('解封后可以重新登录', loginD2.status === 200 && loginD2.data.user.username === testUserD)
  const banPerm = await req(`/api/admin/users/${idD}/ban`, { method: 'POST', cookie: adminCookie, body: { days: 0, reason: '' } })
  check('永久封禁（默认原因）', banPerm.status === 200 && banPerm.data.user.banned_until === -1 && banPerm.data.user.ban_reason === '违反社区规则')
  const unban2 = await req(`/api/admin/users/${idD}/unban`, { method: 'POST', cookie: adminCookie })
  check('再次解除封禁成功', unban2.status === 200)

  // 清理：删多选投票主题 + 删测试用户 D（其投票记录随之清理）
  const delPoll = await req(`/api/threads/${pollCleanup.tpid}`, { method: 'DELETE', cookie: adminCookie })
  check('删除多选投票主题成功', delPoll.status === 200)
  const pollGone = await req(`/api/threads/${pollCleanup.tpid}/vote`, { method: 'POST', cookie: adminCookie, body: { option_ids: [1] } })
  check('已删主题的投票接口 404', pollGone.status === 404)
  const delD = await req(`/api/admin/users/${idD}`, { method: 'DELETE', cookie: adminCookie })
  check('清理互动测试用户成功', delD.status === 200)
  const pollRestored = await req('/api/threads/4')
  check('清理后投票主题恢复 8 人参与', pollRestored.data.thread.poll.total_voters === 8 && pollRestored.data.thread.poll.total_votes === 8)
}

/* ---------------- v1.4 签到 / 积分 / 通知 / 站点设置 ---------------- */
section('站点设置与友情链接 / 公开读取')
{
  const meta = await req('/api/meta')
  const st = meta.data.settings || {}
  check('meta 返回站点设置（默认 6 项）', st.site_name === '羡鱼社区' && st.site_tagline === '分享 · 交流 · 互助' && st.site_summary.includes('技术交流社区') && st.site_description.length > 20 && st.footer_text === '© 2026 羡鱼社区. All Rights Reserved.' && st.announcement.includes('欢迎来到羡鱼社区'), JSON.stringify(st))
  check('meta 返回 3 条友情链接且字段完整', Array.isArray(meta.data.links) && meta.data.links.length === 3 && meta.data.links[0].name === '3x3 资源站' && meta.data.links[0].url === 'https://www.3x3.top/' && meta.data.links.every((l) => l.id > 0 && typeof l.description === 'string'))
  const feed = await req('/feed.xml')
  check('feed.xml 使用站点名称与描述', String(feed.data).includes('<title>羡鱼社区</title>') && String(feed.data).includes('<description>羡鱼社区是一个围绕技术折腾'))
}

section('签到与积分')
const testUserE = `测试戊${stamp}`
const testUserF = `测试己${stamp}`
let cookieE = ''
let cookieF = ''
let idE = 0
let idF = 0
let notifF = 0
let replyId1 = 0
let tidE = 0
{
  const noAuth = await Promise.all([
    req('/api/me/checkin', { method: 'POST' }),
    req('/api/me/credits'),
    req('/api/me/notifications'),
    req('/api/me/notifications/read', { method: 'POST', body: { all: true } }),
  ])
  check('未登录访问签到 / 积分 / 通知 / 已读 均 401', noAuth.every((r) => r.status === 401))

  const regE = await req('/api/auth/register', { method: 'POST', body: { username: testUserE, password: testPass } })
  check('注册签到测试用户成功（初始 0 积分）', regE.status === 201 && regE.data.user.credits === 0 && regE.data.user.unread === 0 && regE.data.user.checked_in_today === false && regE.data.user.checkin_streak === 0)
  cookieE = regE.cookie
  idE = regE.data.user.id

  const ck1 = await req('/api/me/checkin', { method: 'POST', cookie: cookieE })
  check('首次签到成功：+2 分，连续 1 天', ck1.status === 200 && ck1.data.ok === true && ck1.data.reward === 2 && ck1.data.streak === 1 && ck1.data.credits === 2 && ck1.data.checked_in_today === true)
  const ck2 = await req('/api/me/checkin', { method: 'POST', cookie: cookieE })
  check('重复签到被拒绝 409', ck2.status === 409 && String(ck2.data.error).includes('已经签到'))
  const meE = await req('/api/auth/me', { cookie: cookieE })
  check('me 同步签到状态', meE.data.user.credits === 2 && meE.data.user.checked_in_today === true && meE.data.user.checkin_streak === 1 && meE.data.user.unread === 0)

  let rankE = 0
  const cr = await req('/api/me/credits', { cookie: cookieE })
  rankE = cr.data.my_rank
  check(
    '积分中心：余额 / 排名 / 签到状态正确',
    cr.status === 200 && cr.data.credits === 2 && rankE > 10 && cr.data.ranking.every((r) => r.credits > 2) && cr.data.checkin.checked_today === true && cr.data.checkin.streak === 1 && cr.data.checkin.total_days === 1,
    JSON.stringify({ c: cr.data.credits, r: rankE, ck: cr.data.checkin })
  )
  check('积分排行 Top10 与种子一致且不含测试用户', cr.data.ranking.length === 10 && cr.data.ranking[0].username === '羡鱼' && cr.data.ranking[0].credits === 137 && cr.data.ranking[0].rank === 1 && cr.data.ranking.every((r) => r.is_me === false))
  check('签到流水 +2 且原因正确', cr.data.logs.total === 1 && cr.data.logs.items[0].delta === 2 && cr.data.logs.items[0].reason === '每日签到（连续 1 天）')

  const regF = await req('/api/auth/register', { method: 'POST', body: { username: testUserF, password: testPass } })
  check('注册第二个测试用户成功', regF.status === 201 && regF.data.user.credits === 0)
  cookieF = regF.cookie
  idF = regF.data.user.id
  const ckF = await req('/api/me/checkin', { method: 'POST', cookie: cookieF })
  const crF = await req('/api/me/credits', { cookie: cookieF })
  check('第二个用户签到 +2 且排名靠后', ckF.status === 200 && ckF.data.credits === 2 && crF.data.my_rank === rankE + 1 && crF.data.checkin.total_days === 1, JSON.stringify({ r: crF.data.my_rank, rankE }))
}

section('发帖 / 回复 / 提及通知与积分')
{
  const threadTitle = '【冒烟测试】积分与通知测试主题'
  const created = await req('/api/threads', {
    method: 'POST',
    cookie: cookieE,
    body: { board: 'chat', title: threadTitle, content: `@${testUserF} 来看一下这篇测试主题。 @${testUserE} 自言自语。\n[hide]机密内容XYZ[/hide]\n结束。` },
  })
  check('发帖成功（正文含 @ 与隐藏内容）', created.status === 201 && created.data.id > 0)
  tidE = created.data.id

  const crE1 = await req('/api/me/credits', { cookie: cookieE })
  check('发布主题 +5 积分并入流水', crE1.data.credits === 7 && crE1.data.logs.total === 2 && crE1.data.logs.items[0].delta === 5 && crE1.data.logs.items[0].reason === '发布主题')
  const meE1 = await req('/api/auth/me', { cookie: cookieE })
  check('提及自己不产生通知', meE1.data.user.unread === 0)

  const nf1 = await req('/api/me/notifications', { cookie: cookieF })
  const itemF = nf1.data.items?.[0]
  check(
    '被 @ 的用户收到 mention 通知且隐藏内容不泄露',
    nf1.status === 200 && nf1.data.total === 1 && nf1.data.unread === 1 && itemF.type === 'mention' && itemF.actor.username === testUserE && itemF.thread_id === tidE && itemF.reply_id === null && itemF.thread_title === threadTitle && itemF.is_read === false,
    JSON.stringify(itemF)
  )
  check('通知摘要掩码隐藏内容', itemF.content.includes('隐藏内容') && itemF.content.includes('@' + testUserF) && !itemF.content.includes('XYZ') && !itemF.content.includes('机密内容'), itemF.content)
  notifF = itemF.id

  const stealRead = await req('/api/me/notifications/read', { method: 'POST', cookie: cookieE, body: { id: notifF } })
  check('不能将他人的通知标为已读 404', stealRead.status === 404)
  const fRead = await req('/api/me/notifications/read', { method: 'POST', cookie: cookieF, body: { id: notifF } })
  check('单条标为已读：未读数归零', fRead.status === 200 && fRead.data.ok === true && fRead.data.unread === 0)
  const nf2 = await req('/api/me/notifications', { cookie: cookieF })
  check('已读通知仍在列表中且 is_read 为 true', nf2.data.total === 1 && nf2.data.unread === 0 && nf2.data.items[0].is_read === true)

  // 回复楼主：楼主只收到 1 条 reply 通知（@ 不重复提醒同一人）
  const r1 = await req(`/api/threads/${tidE}/replies`, { method: 'POST', cookie: cookieF, body: { content: `收到 @${testUserE} 已经查看。` } })
  check('回复主题成功', r1.status === 201)
  replyId1 = r1.data.reply.id
  const crF1 = await req('/api/me/credits', { cookie: cookieF })
  check('发表回复 +1 积分并入流水', crF1.data.credits === 3 && crF1.data.logs.total === 2 && crF1.data.logs.items[0].delta === 1 && crF1.data.logs.items[0].reason === '发表回复')
  const ne1 = await req('/api/me/notifications', { cookie: cookieE })
  const replyItem = ne1.data.items?.[0]
  check(
    '楼主收到 reply 通知且 @ 提醒去重',
    ne1.data.total === 1 && ne1.data.unread === 1 && replyItem.type === 'reply' && replyItem.actor.username === testUserF && replyItem.thread_id === tidE && replyItem.reply_id === replyId1 && replyItem.is_read === false,
    JSON.stringify({ total: ne1.data.total, unread: ne1.data.unread, t: replyItem?.type })
  )

  // 在他人主题下回复并 @ 测试用户 E → E 收到 mention 通知；删除回复后通知被级联清理
  const r2 = await req('/api/threads/2/replies', { method: 'POST', cookie: cookieF, body: { content: `@${testUserE} 顺便看看主题 2 的讨论。` } })
  check('在种子主题下回复并 @ 成功', r2.status === 201)
  const crF2 = await req('/api/me/credits', { cookie: cookieF })
  check('第二条回复再 +1 积分', crF2.data.credits === 4 && crF2.data.logs.total === 3)
  const ne2 = await req('/api/me/notifications', { cookie: cookieE })
  check(
    '回复中的 @ 生成 mention 通知（带主题标题）',
    ne2.data.total === 2 && ne2.data.unread === 2 && ne2.data.items[0].type === 'mention' && ne2.data.items[0].thread_id === 2 && ne2.data.items[0].thread_title.length > 0 && ne2.data.items[0].reply_id === r2.data.reply.id && ne2.data.items[0].content.includes('@' + testUserE),
    JSON.stringify(ne2.data.items?.[0])
  )
  const delR2 = await req(`/api/replies/${r2.data.reply.id}`, { method: 'DELETE', cookie: cookieF })
  const ne3 = await req('/api/me/notifications', { cookie: cookieE })
  const crF3 = await req('/api/me/credits', { cookie: cookieF })
  check('删除回复后对应通知被清理且积分不扣回', delR2.status === 200 && ne3.data.total === 1 && ne3.data.unread === 1 && crF3.data.credits === 4 && crF3.data.logs.total === 3, JSON.stringify({ t: ne3.data.total, c: crF3.data.credits }))

  // 单条已读 / 全部已读 / 参数校验
  const readBad = await req('/api/me/notifications/read', { method: 'POST', cookie: cookieE, body: {} })
  check('已读接口缺少 id 被拒绝 400', readBad.status === 400)
  const read404 = await req('/api/me/notifications/read', { method: 'POST', cookie: cookieE, body: { id: 999999 } })
  check('已读不存在的通知 404', read404.status === 404)
  const readOne = await req('/api/me/notifications/read', { method: 'POST', cookie: cookieE, body: { id: replyItem.id } })
  check('单条标为已读：未读数归零', readOne.status === 200 && readOne.data.unread === 0)
  const readAgain = await req('/api/me/notifications/read', { method: 'POST', cookie: cookieE, body: { id: replyItem.id } })
  check('重复标记同一条通知保持幂等', readAgain.status === 200 && readAgain.data.unread === 0)
  const ne4 = await req('/api/me/notifications', { cookie: cookieE })
  check('通知中心：列表标记已读且未读数一致', ne4.data.unread === 0 && ne4.data.items[0].is_read === true)

  // 关注通知
  const fol1 = await req(`/api/users/${encodeURIComponent(testUserE)}/follow`, { method: 'POST', cookie: cookieF })
  check('关注用户成功并生成 follow 通知', fol1.status === 200 && fol1.data.following === true && fol1.data.followers === 1)
  const ne5 = await req('/api/me/notifications', { cookie: cookieE })
  check(
    'follow 通知字段正确',
    ne5.data.total === 2 && ne5.data.unread === 1 && ne5.data.items[0].type === 'follow' && ne5.data.items[0].actor.username === testUserF && ne5.data.items[0].thread_id === null && ne5.data.items[0].is_read === false,
    JSON.stringify(ne5.data.items?.[0])
  )
  const meEUnread = await req('/api/auth/me', { cookie: cookieE })
  check('me 返回未读通知数 1', meEUnread.data.user.unread === 1)
  const readAll = await req('/api/me/notifications/read', { method: 'POST', cookie: cookieE, body: { all: true } })
  check('全部标为已读成功', readAll.status === 200 && readAll.data.unread === 0)
  const ne6 = await req('/api/me/notifications', { cookie: cookieE })
  check('全部已读后列表无未读项', ne6.data.unread === 0 && ne6.data.items.every((n) => n.is_read === true))
  const folOff = await req(`/api/users/${encodeURIComponent(testUserE)}/follow`, { method: 'POST', cookie: cookieF })
  check('取消关注成功', folOff.status === 200 && folOff.data.following === false && folOff.data.followers === 0)
  const ne7 = await req('/api/me/notifications', { cookie: cookieE })
  check('取消关注不会删除历史 follow 通知', ne7.data.total === 2 && ne7.data.unread === 0)
}

section('点赞积分与积分流水一致性')
{
  // 主题获赞：+1；取消点赞不扣回；重复点赞不重复加
  const like1 = await req(`/api/threads/${tidE}/like`, { method: 'POST', cookie: cookieF })
  const crE1 = await req('/api/me/credits', { cookie: cookieE })
  check('主题被点赞：作者 +1 分并入流水', like1.data.liked === true && crE1.data.credits === 8 && crE1.data.logs.total === 3 && crE1.data.logs.items[0].delta === 1 && crE1.data.logs.items[0].reason === '主题获赞', JSON.stringify({ c: crE1.data.credits, t: crE1.data.logs.total }))
  const unlike1 = await req(`/api/threads/${tidE}/like`, { method: 'POST', cookie: cookieF })
  const crE2 = await req('/api/me/credits', { cookie: cookieE })
  check('取消点赞：计数还原且积分不扣回', unlike1.data.liked === false && crE2.data.credits === 8 && crE2.data.logs.total === 3)
  const like2 = await req(`/api/threads/${tidE}/like`, { method: 'POST', cookie: cookieF })
  const crE3 = await req('/api/me/credits', { cookie: cookieE })
  check('再次点赞：作者再 +1 分', like2.data.liked === true && crE3.data.credits === 9 && crE3.data.logs.total === 4)

  // 自赞不奖励
  const selfLike = await req(`/api/threads/${tidE}/like`, { method: 'POST', cookie: cookieE })
  const selfUnlike = await req(`/api/threads/${tidE}/like`, { method: 'POST', cookie: cookieE })
  const crE4 = await req('/api/me/credits', { cookie: cookieE })
  check('给自己点赞不奖励积分', selfLike.data.liked === true && selfUnlike.data.liked === false && crE4.data.credits === 9 && crE4.data.logs.total === 4)

  // 回复获赞（回复作者 F +1）
  const likeReply = await req(`/api/replies/${replyId1}/like`, { method: 'POST', cookie: cookieE })
  const crF1 = await req('/api/me/credits', { cookie: cookieF })
  check('回复被点赞：回复作者 +1 分并入流水', likeReply.data.liked === true && crF1.data.credits === 5 && crF1.data.logs.total === 4 && crF1.data.logs.items[0].reason === '回复获赞' && crF1.data.logs.items[0].delta === 1, JSON.stringify({ c: crF1.data.credits, t: crF1.data.logs.total, r: crF1.data.logs.items[0]?.reason }))
  const unlikeReply = await req(`/api/replies/${replyId1}/like`, { method: 'POST', cookie: cookieE })
  const crF2 = await req('/api/me/credits', { cookie: cookieF })
  check('取消回复点赞：积分不扣回', unlikeReply.data.liked === false && crF2.data.credits === 5 && crF2.data.logs.total === 4)

  // 流水合计 = 当前余额
  const eLogs = await req('/api/me/credits', { cookie: cookieE })
  const sumE = eLogs.data.logs.items.reduce((a, l) => a + l.delta, 0)
  const fLogs = await req('/api/me/credits', { cookie: cookieF })
  const sumF = fLogs.data.logs.items.reduce((a, l) => a + l.delta, 0)
  check('积分流水合计与余额一致', sumE === eLogs.data.credits && eLogs.data.logs.total === 4 && sumF === fLogs.data.credits && fLogs.data.logs.total === 4, JSON.stringify({ sumE, cE: eLogs.data.credits, sumF, cF: fLogs.data.credits }))
  check('积分日志分页信息完整', eLogs.data.logs.page === 1 && eLogs.data.logs.pages === 1 && eLogs.data.logs.pageSize === 12)
}

section('管理后台：站点设置与友情链接')
{
  const orig = await req('/api/admin/settings', { cookie: adminCookie })
  const origSettings = orig.data.settings
  const origLinks = orig.data.links

  const guestGet = await req('/api/admin/settings')
  const guestPost = await req('/api/admin/links', { method: 'POST', body: { name: '访客', url: 'https://example.com/' } })
  check('未登录访问站点设置 / 友链管理 401', guestGet.status === 401 && guestPost.status === 401)
  const userDenied = await Promise.all([
    req('/api/admin/settings', { cookie: cookieE }),
    req('/api/admin/settings', { method: 'PUT', cookie: cookieE, body: { settings: { site_tagline: '越权' } } }),
    req('/api/admin/links', { method: 'POST', cookie: cookieE, body: { name: '越权', url: 'https://example.com/' } }),
    req('/api/admin/links/1', { method: 'PATCH', cookie: cookieE, body: { name: '越权' } }),
    req('/api/admin/links/1', { method: 'DELETE', cookie: cookieE }),
  ])
  check('普通用户访问站点设置 / 友链管理均 403', userDenied.every((r) => r.status === 403))

  check(
    '管理员获取站点设置与 3 条友链',
    orig.status === 200 && origSettings.site_name === '羡鱼社区' && origSettings.site_tagline === '分享 · 交流 · 互助' && origLinks.length === 3 && origLinks[0].sort === 1 && origLinks[2].sort === 3,
    JSON.stringify({ s: origSettings?.site_name, l: origLinks?.length })
  )

  const noWrap = await req('/api/admin/settings', { method: 'PUT', cookie: adminCookie, body: { site_tagline: '缺少 settings 包裹' } })
  check('设置参数缺少 settings 包裹被拒绝 400', noWrap.status === 400)
  const emptyPut = await req('/api/admin/settings', { method: 'PUT', cookie: adminCookie, body: { settings: {} } })
  check('空设置被拒绝 400', emptyPut.status === 400)
  const emptyName = await req('/api/admin/settings', { method: 'PUT', cookie: adminCookie, body: { settings: { site_name: '   ' } } })
  check('站点名称为空被拒绝 400', emptyName.status === 400)
  const savePut = await req('/api/admin/settings', {
    method: 'PUT',
    cookie: adminCookie,
    body: { settings: { site_name: '冒烟测试站', site_tagline: '测'.repeat(40), announcement: '冒烟测试公告', unknown_key: '应被忽略' } },
  })
  check(
    '保存站点设置成功（超长裁剪、未知键忽略）',
    savePut.status === 200 && savePut.data.ok === true && savePut.data.settings.site_name === '冒烟测试站' && savePut.data.settings.site_tagline.length === 30 && savePut.data.settings.announcement === '冒烟测试公告' && savePut.data.settings.unknown_key === undefined && savePut.data.settings.site_summary === origSettings.site_summary,
    JSON.stringify(savePut.data.settings)
  )
  const metaAfter = await req('/api/meta')
  check('meta 实时反映新站点设置', metaAfter.data.settings.site_name === '冒烟测试站' && metaAfter.data.settings.announcement === '冒烟测试公告' && metaAfter.data.settings.site_tagline === '测'.repeat(30))
  const feedAfter = await req('/feed.xml')
  check('feed.xml 标题随站点名称变化', String(feedAfter.data).includes('<title>冒烟测试站</title>'))
  const restorePut = await req('/api/admin/settings', { method: 'PUT', cookie: adminCookie, body: { settings: origSettings } })
  const metaRestored = await req('/api/meta')
  check('恢复站点设置成功', restorePut.status === 200 && metaRestored.data.settings.site_name === '羡鱼社区' && metaRestored.data.settings.site_tagline === '分享 · 交流 · 互助' && metaRestored.data.settings.announcement === origSettings.announcement)

  // 友情链接 CRUD
  const badUrl = await req('/api/admin/links', { method: 'POST', cookie: adminCookie, body: { name: '坏链接', url: 'javascript:alert(1)' } })
  check('非法友链地址被拒绝 400', badUrl.status === 400)
  const noName = await req('/api/admin/links', { method: 'POST', cookie: adminCookie, body: { url: 'https://example.com/' } })
  check('缺少友链名称被拒绝 400', noName.status === 400)
  const badSort = await req('/api/admin/links', { method: 'POST', cookie: adminCookie, body: { name: '坏排序', url: 'https://example.com/', sort: 10000 } })
  check('非法排序值被拒绝 400', badSort.status === 400)
  const addLink = await req('/api/admin/links', { method: 'POST', cookie: adminCookie, body: { name: '冒烟测试友链', url: 'https://example.com/smoke', description: '临时友链' } })
  const linkId = addLink.data.link?.id
  check('新增友链成功 201 且未给排序时自动排到最后', addLink.status === 201 && addLink.data.ok === true && linkId > 0 && addLink.data.link.sort === 4 && addLink.data.link.description === '临时友链', JSON.stringify(addLink.data))
  const meta4 = await req('/api/meta')
  check('meta 返回 4 条友链且包含新友链', meta4.data.links.length === 4 && meta4.data.links[3].id === linkId && meta4.data.links[3].name === '冒烟测试友链' && meta4.data.links[3].url === 'https://example.com/smoke')

  const patchLink = await req(`/api/admin/links/${linkId}`, { method: 'PATCH', cookie: adminCookie, body: { name: '冒烟测试友链（改）', sort: 0 } })
  check(
    '编辑友链支持部分字段更新',
    patchLink.status === 200 && patchLink.data.link.name === '冒烟测试友链（改）' && patchLink.data.link.sort === 0 && patchLink.data.link.url === 'https://example.com/smoke' && patchLink.data.link.description === '临时友链',
    JSON.stringify(patchLink.data)
  )
  const metaFirst = await req('/api/meta')
  check('排序调整后新友链排在最前', metaFirst.data.links[0].id === linkId && metaFirst.data.links[0].name === '冒烟测试友链（改）')
  const patchBad = await req(`/api/admin/links/${linkId}`, { method: 'PATCH', cookie: adminCookie, body: { url: 'ftp://example.com' } })
  check('编辑为非法地址被拒绝 400', patchBad.status === 400)
  const patch404 = await req('/api/admin/links/999999', { method: 'PATCH', cookie: adminCookie, body: { name: '不存在' } })
  check('编辑不存在的友链 404', patch404.status === 404)
  const delLink = await req(`/api/admin/links/${linkId}`, { method: 'DELETE', cookie: adminCookie })
  const meta3 = await req('/api/meta')
  check('删除友链成功且 meta 恢复 3 条', delLink.status === 200 && meta3.data.links.length === 3 && meta3.data.links.every((l) => l.id !== linkId))
  const delAgain = await req(`/api/admin/links/${linkId}`, { method: 'DELETE', cookie: adminCookie })
  check('重复删除友链 404', delAgain.status === 404)
}

section('清理 v1.4 测试数据')
{
  const delThread = await req(`/api/threads/${tidE}`, { method: 'DELETE', cookie: adminCookie })
  check('管理员删除测试主题成功', delThread.status === 200)
  const neAfter = await req('/api/me/notifications', { cookie: cookieE })
  const nfAfter = await req('/api/me/notifications', { cookie: cookieF })
  check(
    '主题删除后相关通知被级联清理（仅保留无主题的 follow 通知）',
    neAfter.status === 200 && neAfter.data.total === 1 && neAfter.data.items[0].type === 'follow' && nfAfter.status === 200 && nfAfter.data.total === 0,
    JSON.stringify({ e: neAfter.data.total, f: nfAfter.data.total })
  )
  const delE = await req(`/api/admin/users/${idE}`, { method: 'DELETE', cookie: adminCookie })
  const delF = await req(`/api/admin/users/${idF}`, { method: 'DELETE', cookie: adminCookie })
  check('删除两个测试用户成功', delE.status === 200 && delF.status === 200)
  const goneE = await req('/api/users/' + encodeURIComponent(testUserE))
  const goneF = await req('/api/users/' + encodeURIComponent(testUserF))
  check('被删测试用户主页 404', goneE.status === 404 && goneF.status === 404)
  const final1 = await req('/api/meta')
  const final2 = await req('/api/admin/settings', { cookie: adminCookie })
  check('清理后种子数据与站点设置恢复原状', final1.data.stats.threads === 31 && final1.data.links.length === 3 && final1.data.settings.site_name === '羡鱼社区' && final2.data.settings.site_tagline === '分享 · 交流 · 互助' && final2.data.links.length === 3)
}

/* ---------------- v1.5 资源下载（直接下载 / 积分下载 / 回复下载） ---------------- */
section('资源下载：种子数据与公开读取')
{
  const all = []
  for (const page of [1, 2]) {
    const r = await req(`/api/threads?limit=24&page=${page}`)
    all.push(...(r.data.items || []))
  }
  const withRes = all.filter((t) => t.resource)
  const map = Object.fromEntries(withRes.map((t) => [t.id, `${t.resource.mode}:${t.resource.cost}`]))
  check(
    '列表返回 7 个带资源的主题且模式 / 积分正确',
    all.length === 31 && withRes.length === 7 && map[9] === 'credits:5' && map[12] === 'direct:0' && map[13] === 'reply:0' && map[20] === 'reply:0' && map[22] === 'direct:0' && map[24] === 'credits:10' && map[26] === 'direct:0',
    JSON.stringify(map)
  )
  check('无资源主题的 resource 为 null', all.filter((t) => !t.resource).length === 24)

  const guestC = await req('/api/threads/24')
  const rc = guestC.data.thread.resource
  check(
    '游客查看积分资源：未解锁、不泄露下载地址',
    !!rc && rc.id === 24 && rc.mode === 'credits' && rc.cost === 10 && rc.unlocked === false && rc.lock_reason === 'credits' && rc.purchased === false && rc.owner === false && rc.url === undefined && rc.downloads >= 57 && rc.name.includes('资源下载主题合集') && rc.note.length > 10,
    JSON.stringify(rc)
  )
  const guestR = await req('/api/threads/13')
  check('游客查看回复资源：锁定原因 reply 且无地址', guestR.data.thread.resource?.unlocked === false && guestR.data.thread.resource?.lock_reason === 'reply' && guestR.data.thread.resource?.url === undefined)
  const guestD = await req('/api/threads/22')
  check('游客查看直接下载资源：直接解锁', guestD.data.thread.resource?.unlocked === true && guestD.data.thread.resource?.lock_reason === null && guestD.data.thread.resource?.url === undefined)
  const noRes = await req('/api/threads/1')
  check('未附加资源的主题 resource 为 null', noRes.data.thread.resource === null)

  const adminC = await req('/api/threads/24', { cookie: adminCookie })
  check('作者 / 管理员查看自己的资源：已解锁并标记 owner', adminC.data.thread.resource?.unlocked === true && adminC.data.thread.resource?.owner === true && adminC.data.thread.resource?.lock_reason === null)
  const adminOther = await req('/api/threads/9', { cookie: adminCookie })
  check('管理员查看他人积分资源：免费解锁（非 owner）', adminOther.data.thread.resource?.unlocked === true && adminOther.data.thread.resource?.owner === false && adminOther.data.thread.resource?.purchased === false)

  const buyer = await req('/api/auth/login', { method: 'POST', body: { username: '橘子汽水', password: 'demo1234' } })
  const boughtC = await req('/api/threads/24', { cookie: buyer.cookie })
  const boughtR = await req('/api/threads/9', { cookie: buyer.cookie })
  check(
    '种子买家查看已兑换资源：purchased / unlocked',
    buyer.status === 200 && boughtC.data.thread.resource?.unlocked === true && boughtC.data.thread.resource?.purchased === true && boughtC.data.thread.resource?.owner === false && boughtR.data.thread.resource?.unlocked === true && boughtR.data.thread.resource?.purchased === true
  )
}

section('资源下载：创建校验、三种下载方式与积分结算')
const testUserG = `测试庚${stamp}`
const testUserH = `测试辛${stamp}`
{
  const regG = await req('/api/auth/register', { method: 'POST', body: { username: testUserG, password: testPass } })
  const regH = await req('/api/auth/register', { method: 'POST', body: { username: testUserH, password: testPass } })
  const cookieG = regG.cookie
  const cookieH = regH.cookie
  const idG = regG.data.user?.id || 0
  const idH = regH.data.user?.id || 0
  check('注册两个资源测试用户（初始 0 积分）', regG.status === 201 && regH.status === 201 && regG.data.user.credits === 0 && regH.data.user.credits === 0)
  await req('/api/me/checkin', { method: 'POST', cookie: cookieG }) // G +2
  await req('/api/me/checkin', { method: 'POST', cookie: cookieH }) // H +2

  // 创建资源时的参数校验（失败不应产生主题）
  const title = '【冒烟测试】资源下载校验主题'
  const content = '资源下载校验测试正文内容。'
  const bads = []
  bads.push(await req('/api/threads', { method: 'POST', cookie: cookieG, body: { board: 'source', title, content, resource: { name: '   ', url: 'https://example.com/a.zip', mode: 'direct' } } }))
  bads.push(await req('/api/threads', { method: 'POST', cookie: cookieG, body: { board: 'source', title, content, resource: { name: '坏地址', url: 'javascript:alert(1)', mode: 'direct' } } }))
  bads.push(await req('/api/threads', { method: 'POST', cookie: cookieG, body: { board: 'source', title, content, resource: { name: '坏模式', url: 'https://example.com/a.zip', mode: 'vip' } } }))
  bads.push(await req('/api/threads', { method: 'POST', cookie: cookieG, body: { board: 'source', title, content, resource: { name: '零积分', url: 'https://example.com/a.zip', mode: 'credits', cost: 0 } } }))
  bads.push(await req('/api/threads', { method: 'POST', cookie: cookieG, body: { board: 'source', title, content, resource: { name: '天价积分', url: 'https://example.com/a.zip', mode: 'credits', cost: 1000 } } }))
  bads.push(await req('/api/threads', { method: 'POST', cookie: cookieG, body: { board: 'source', title, content, resource: { name: '小数积分', url: 'https://example.com/a.zip', mode: 'credits', cost: 1.5 } } }))
  bads.push(await req('/api/threads', { method: 'POST', cookie: cookieG, body: { board: 'source', title, content, resource: { name: '缺积分', url: 'https://example.com/a.zip', mode: 'credits' } } }))
  check('非法资源参数被拒绝 400（名称 / 地址 / 模式 / 积分）', bads.every((r) => r.status === 400), bads.map((r) => r.status).join(','))
  const meta0 = await req('/api/meta')
  check('校验失败不产生主题或资源（仍为 31 篇）', meta0.data.stats.threads === 31)

  // 创建三种下载方式的主题
  const t1 = await req('/api/threads', { method: 'POST', cookie: cookieG, body: { board: 'source', title: '【冒烟测试】直接下载资源主题', content: '直接下载测试正文内容。', resource: { name: '冒烟直链资源包', url: 'https://example.com/smoke/direct.zip', mode: 'direct', cost: 99, note: '直接下载测试说明' } } })
  const t2 = await req('/api/threads', { method: 'POST', cookie: cookieG, body: { board: 'source', title: '【冒烟测试】回复下载资源主题', content: '回复下载测试正文内容。', resource: { name: '冒烟回复解锁资源', url: 'https://example.com/smoke/reply.zip', mode: 'reply', note: '回复后可见下载链接' } } })
  const t3 = await req('/api/threads', { method: 'POST', cookie: cookieG, body: { board: 'source', title: '【冒烟测试】积分下载资源主题', content: '积分下载测试正文内容。', resource: { name: '冒烟积分兑换资源', url: 'https://example.com/smoke/credits.zip', mode: 'credits', cost: 4, note: '4 积分永久兑换' } } })
  check('创建三种模式的资源主题成功 201', t1.status === 201 && t2.status === 201 && t3.status === 201 && t1.data.id > 31)
  const tid1 = t1.data.id
  const tid2 = t2.data.id
  const tid3 = t3.data.id
  const gAfterPost = await req('/api/auth/me', { cookie: cookieG })
  check('发帖并附加资源仍只加 5 积分（G 共 17）', gAfterPost.data.user.credits === 17)

  const d1 = await req(`/api/threads/${tid1}`, { cookie: cookieG })
  const r1 = d1.data.thread.resource
  check(
    '资源字段完整（非积分模式忽略传入的 cost）',
    r1 && r1.mode === 'direct' && r1.cost === 0 && r1.name === '冒烟直链资源包' && r1.note === '直接下载测试说明' && r1.downloads === 0 && r1.owner === true && r1.unlocked === true && r1.url === undefined,
    JSON.stringify(r1)
  )
  const r2id = (await req(`/api/threads/${tid2}`, { cookie: cookieG })).data.thread.resource.id
  const r3id = (await req(`/api/threads/${tid3}`, { cookie: cookieG })).data.thread.resource.id

  // 直接下载：游客与登录用户均可，不计积分
  const directGuest = await req(`/api/resources/${r1.id}/download`, { method: 'POST' })
  check(
    '直接下载：游客可下载并获得地址，下载数 +1',
    directGuest.status === 200 && directGuest.data.ok === true && directGuest.data.url === 'https://example.com/smoke/direct.zip' && directGuest.data.mode === 'direct' && directGuest.data.charged === 0 && directGuest.data.downloads === 1 && directGuest.data.credits === undefined,
    JSON.stringify(directGuest.data)
  )
  const directH = await req(`/api/resources/${r1.id}/download`, { method: 'POST', cookie: cookieH })
  check('直接下载：登录用户下载不扣积分', directH.status === 200 && directH.data.charged === 0 && directH.data.credits === 2 && directH.data.downloads === 2)
  const guestMethod = await req(`/api/resources/${r1.id}/download`)
  check('资源下载接口仅支持 POST（GET 405）', guestMethod.status === 405)
  const missingRes = await req('/api/resources/999999/download', { method: 'POST' })
  check('下载不存在的资源 404', missingRes.status === 404)

  // 回复下载：未回复锁定 → 回复后解锁并可下载
  const guestReply = await req(`/api/resources/${r2id}/download`, { method: 'POST' })
  check('回复下载：未登录 401 且提示登录', guestReply.status === 401 && guestReply.data.reason === 'login')
  const lockedDetail = await req(`/api/threads/${tid2}`, { cookie: cookieH })
  check('回复下载：未回复时详情锁定且不含地址', lockedDetail.data.thread.resource.unlocked === false && lockedDetail.data.thread.resource.lock_reason === 'reply' && lockedDetail.data.thread.resource.url === undefined && !JSON.stringify(lockedDetail.data.thread.resource).includes('reply.zip'))
  const replyLocked = await req(`/api/resources/${r2id}/download`, { method: 'POST', cookie: cookieH })
  check('回复下载：未回复直接下载 403', replyLocked.status === 403 && replyLocked.data.reason === 'reply' && String(replyLocked.data.error).includes('回复'))
  const rep2 = await req(`/api/threads/${tid2}/replies`, { method: 'POST', cookie: cookieH, body: { content: '回复解锁资源下载，谢谢分享。' } })
  check('回复资源主题成功（H +1 积分 → 3）', rep2.status === 201 && (await req('/api/auth/me', { cookie: cookieH })).data.user.credits === 3)
  const unlockedDetail = await req(`/api/threads/${tid2}`, { cookie: cookieH })
  check('回复后详情解锁（lock_reason 为 null）', unlockedDetail.data.thread.resource.unlocked === true && unlockedDetail.data.thread.resource.lock_reason === null && unlockedDetail.data.thread.resource.purchased === false)
  const replyOk = await req(`/api/resources/${r2id}/download`, { method: 'POST', cookie: cookieH })
  check('回复下载：解锁后返回地址且不扣积分', replyOk.status === 200 && replyOk.data.url === 'https://example.com/smoke/reply.zip' && replyOk.data.charged === 0 && replyOk.data.credits === 3 && replyOk.data.downloads === 1)

  // 积分下载：余额不足 → 发帖赚分 → 兑换成功 → 重复下载免费
  const lockedCredits = await req(`/api/threads/${tid3}`, { cookie: cookieH })
  check('积分下载：未兑换时详情锁定且不含地址', lockedCredits.data.thread.resource.unlocked === false && lockedCredits.data.thread.resource.lock_reason === 'credits' && lockedCredits.data.thread.resource.purchased === false && !JSON.stringify(lockedCredits.data.thread.resource).includes('credits.zip'))
  const guestCredits = await req(`/api/resources/${r3id}/download`, { method: 'POST' })
  check('积分下载：未登录 401 且提示登录', guestCredits.status === 401 && guestCredits.data.reason === 'login')
  const poor = await req(`/api/resources/${r3id}/download`, { method: 'POST', cookie: cookieH })
  check(
    '积分下载：积分不足被拒绝 400（当前 3，需要 4）',
    poor.status === 400 && poor.data.reason === 'credits' && poor.data.credits === 3 && poor.data.cost === 4 && String(poor.data.error).includes('还差 1') && (await req('/api/auth/me', { cookie: cookieH })).data.user.credits === 3,
    JSON.stringify(poor.data)
  )
  const stillLocked = await req(`/api/threads/${tid3}`, { cookie: cookieH })
  check('余额不足时不会解锁资源', stillLocked.data.thread.resource.unlocked === false && (await req('/api/auth/me', { cookie: cookieG })).data.user.credits === 17)

  const tH = await req('/api/threads', { method: 'POST', cookie: cookieH, body: { board: 'chat', title: '【冒烟测试】积分下载用户赚积分的主题', content: '为了攒积分兑换资源而发布的主题正文。' } })
  check('H 发帖 +5 积分（余额 8）', tH.status === 201 && (await req('/api/auth/me', { cookie: cookieH })).data.user.credits === 8)

  const paid = await req(`/api/resources/${r3id}/download`, { method: 'POST', cookie: cookieH })
  check(
    '积分下载：首次兑换扣 4 积分并返回下载地址',
    paid.status === 200 && paid.data.url === 'https://example.com/smoke/credits.zip' && paid.data.charged === 4 && paid.data.credits === 4 && paid.data.downloads === 1,
    JSON.stringify(paid.data)
  )
  const crH1 = await req('/api/me/credits', { cookie: cookieH })
  const sumH1 = crH1.data.logs.items.reduce((a, l) => a + l.delta, 0)
  check(
    '买家积分流水：-4 下载资源，余额与流水一致',
    crH1.data.credits === 4 && crH1.data.logs.total === 4 && crH1.data.logs.items[0].delta === -4 && crH1.data.logs.items[0].reason === '下载资源：冒烟积分兑换资源' && sumH1 === 4,
    JSON.stringify({ c: crH1.data.credits, t: crH1.data.logs.total, top: crH1.data.logs.items[0] })
  )
  const crG1 = await req('/api/me/credits', { cookie: cookieG })
  const sumG1 = crG1.data.logs.items.reduce((a, l) => a + l.delta, 0)
  check(
    '作者积分流水：+4 资源被下载，余额 21 且流水一致',
    crG1.data.credits === 21 && crG1.data.logs.total === 5 && crG1.data.logs.items[0].delta === 4 && crG1.data.logs.items[0].reason === '资源被下载：冒烟积分兑换资源' && sumG1 === 21,
    JSON.stringify({ c: crG1.data.credits, t: crG1.data.logs.total, top: crG1.data.logs.items[0] })
  )
  const boughtDetail = await req(`/api/threads/${tid3}`, { cookie: cookieH })
  check('兑换后详情解锁并标记 purchased（仍不返回地址）', boughtDetail.data.thread.resource.unlocked === true && boughtDetail.data.thread.resource.purchased === true && boughtDetail.data.thread.resource.lock_reason === null && boughtDetail.data.thread.resource.url === undefined)

  const again = await req(`/api/resources/${r3id}/download`, { method: 'POST', cookie: cookieH })
  const crH2 = await req('/api/me/credits', { cookie: cookieH })
  check('重复下载已兑换资源不再扣分、不新增流水', again.status === 200 && again.data.charged === 0 && again.data.credits === 4 && again.data.downloads === 2 && crH2.data.logs.total === 4 && crH2.data.credits === 4)

  const ownerFree = await req(`/api/resources/${r3id}/download`, { method: 'POST', cookie: cookieG })
  const ownerReply = await req(`/api/resources/${r2id}/download`, { method: 'POST', cookie: cookieG })
  const crG2 = await req('/api/me/credits', { cookie: cookieG })
  check(
    '作者下载自己的资源始终免费（积分 / 回复模式均不扣分不记流水）',
    ownerFree.status === 200 && ownerFree.data.charged === 0 && ownerFree.data.credits === 21 && ownerFree.data.downloads === 3 && ownerReply.status === 200 && ownerReply.data.charged === 0 && ownerReply.data.downloads === 2 && crG2.data.logs.total === 5,
    JSON.stringify({ f: ownerFree.data, r: ownerReply.data })
  )
  const adminReplyDetail = await req(`/api/threads/${tid2}`, { cookie: adminCookie })
  check('管理员未回复也能解锁回复下载资源', adminReplyDetail.data.thread.resource.unlocked === true && adminReplyDetail.data.thread.resource.owner === false)

  // 删除回复后回复下载重新锁定
  const delRep = await req(`/api/replies/${rep2.data.reply.id}`, { method: 'DELETE', cookie: cookieH })
  const relocked = await req(`/api/threads/${tid2}`, { cookie: cookieH })
  const afterDelRep = await req(`/api/resources/${r2id}/download`, { method: 'POST', cookie: cookieH })
  check('删除回复后回复下载重新锁定 403', delRep.status === 200 && relocked.data.thread.resource.unlocked === false && relocked.data.thread.resource.lock_reason === 'reply' && afterDelRep.status === 403)

  // 级联清理：批量删主题 / 作者删主题 / 删除用户
  const batchDel = await req('/api/admin/threads/batch', { method: 'POST', cookie: adminCookie, body: { ids: [tid1, tid2], action: 'delete' } })
  const d1Gone = await req(`/api/resources/${r1.id}/download`, { method: 'POST' })
  const d2Gone = await req(`/api/resources/${r2id}/download`, { method: 'POST', cookie: cookieH })
  check('后台批量删除主题后资源接口 404', batchDel.status === 200 && batchDel.data.affected === 2 && d1Gone.status === 404 && d2Gone.status === 404)
  const delT3 = await req(`/api/threads/${tid3}`, { method: 'DELETE', cookie: cookieG })
  const d3Gone = await req(`/api/resources/${r3id}/download`, { method: 'POST', cookie: cookieH })
  check('作者删除主题后其资源 404（已兑换记录随之清理）', delT3.status === 200 && d3Gone.status === 404)
  const delG = await req(`/api/admin/users/${idG}`, { method: 'DELETE', cookie: adminCookie })
  const delH = await req(`/api/admin/users/${idH}`, { method: 'DELETE', cookie: adminCookie })
  const metaEnd = await req('/api/meta')
  const tHDetail = await req(`/api/threads/${tH.data.id}`)
  check(
    '删除资源测试用户及其主题后恢复 31 篇主题 / 100 条回复',
    delG.status === 200 && delH.status === 200 && tHDetail.status === 404 && metaEnd.data.stats.threads === 31 && metaEnd.data.stats.replies === 100,
    JSON.stringify(metaEnd.data.stats)
  )
}

/* ---------------- v1.6 主题发布后编辑 ---------------- */
section('主题编辑：权限、校验与取数')
{
  const metaBefore = await req('/api/meta')
  const baseUsers = metaBefore.data.stats.users
  const baseThreads = metaBefore.data.stats.threads
  const baseReplies = metaBefore.data.stats.replies

  const editUserA = `编辑甲${stamp}`
  const editUserB = `编辑乙${stamp}`
  const regA = await req('/api/auth/register', { method: 'POST', body: { username: editUserA, password: testPass } })
  const regB = await req('/api/auth/register', { method: 'POST', body: { username: editUserB, password: testPass } })
  const cookieA = regA.cookie
  const cookieB = regB.cookie
  const idA = regA.data.user?.id || 0
  const idB = regB.data.user?.id || 0
  check(
    '注册两位编辑测试用户（初始 0 积分）',
    regA.status === 201 && regB.status === 201 && regA.data.user?.credits === 0 && regB.data.user?.credits === 0 && !!cookieA && !!cookieB
  )

  // A 发布带资源的主题
  const initTitle = '【冒烟测试】可编辑主题初始标题'
  const initContent = '这是初始正文内容，用来验证主题发布后的编辑功能。'
  const create = await req('/api/threads', {
    method: 'POST',
    cookie: cookieA,
    body: {
      board: 'source',
      title: initTitle,
      content: initContent,
      tags: '编辑, 初版',
      cover: 'https://example.com/smoke/cover-a.png',
      resource: { name: '初始资源包', url: 'https://example.com/smoke/edit-v1.zip', mode: 'reply', note: '初始资源说明' },
    },
  })
  const tid = create.data.id
  check('作者发布带资源主题成功（+5 积分）', create.status === 201 && tid > 0 && (await req('/api/auth/me', { cookie: cookieA })).data.user.credits === 5)

  const initialDetail = await req(`/api/threads/${tid}`)
  const initResId = initialDetail.data.thread.resource?.id
  const v0 = initialDetail.data.thread.views
  const editGet1 = await req(`/api/threads/${tid}?edit=1`, { cookie: cookieA })
  const editGet2 = await req(`/api/threads/${tid}?edit=1`, { cookie: cookieA })
  check(
    '编辑页取数（?edit=1）返回完整字段且不计浏览量',
    editGet1.status === 200 &&
      editGet1.data.thread.views === v0 &&
      editGet2.data.thread.views === v0 &&
      editGet1.data.thread.title === initTitle &&
      editGet1.data.thread.content === initContent &&
      editGet1.data.thread.cover === 'https://example.com/smoke/cover-a.png' &&
      JSON.stringify(editGet1.data.thread.tags) === JSON.stringify(['编辑', '初版']) &&
      editGet1.data.thread.resource?.id === initResId &&
      editGet1.data.thread.resource?.mode === 'reply' &&
      editGet1.data.thread.resource?.name === '初始资源包' &&
      editGet1.data.thread.resource?.url === undefined &&
      editGet1.data.thread.edited_at === null,
    JSON.stringify({ v0, v1: editGet1.data.thread.views, r: editGet1.data.thread.resource })
  )
  const normalDetail = await req(`/api/threads/${tid}`)
  check('普通详情访问仍正常累计浏览量', normalDetail.data.thread.views === v0 + 1)

  // 权限：未登录 401；非作者 403；作者不可改管理标识
  const anonPatch = await req(`/api/threads/${tid}`, { method: 'PATCH', body: { title: '匿名修改标题测试' } })
  const otherPatch = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieB, body: { title: '他人修改标题测试', content: '他人修改正文' } })
  const otherResPatch = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieB, body: { resource: { name: '他人改资源', url: 'https://example.com/smoke/hack.zip', mode: 'direct' } } })
  const otherFlag = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieB, body: { is_pinned: true } })
  const authorFlag = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { is_locked: true } })
  check(
    '未登录编辑 401；非作者 / 非管理员编辑内容、资源与标识均 403',
    anonPatch.status === 401 && otherPatch.status === 403 && otherResPatch.status === 403 && otherFlag.status === 403 && authorFlag.status === 403,
    [anonPatch.status, otherPatch.status, otherResPatch.status, otherFlag.status, authorFlag.status].join(',')
  )

  // 参数校验（失败不得改动主题或资源）
  const emptyPatch = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: {} })
  const shortTitle = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { title: 'abc' } })
  const emptyContent = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { content: '   ' } })
  const badCover = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { cover: 'javascript:alert(1)' } })
  const badRes = await Promise.all([
    req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { resource: { name: '', url: 'https://example.com/a.zip', mode: 'direct' } } }),
    req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { resource: { name: '改', url: 'ftp://example.com/a.zip', mode: 'direct' } } }),
    req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { resource: { name: '改', mode: 'vip' } } }),
    req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { resource: { name: '改', mode: 'credits', cost: 0 } } }),
    req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { resource: null } }),
  ])
  check('空修改 / 过短标题 / 空正文 / 非法封面 均返回 400', emptyPatch.status === 400 && shortTitle.status === 400 && emptyContent.status === 400 && badCover.status === 400)
  check('非法资源修改（空名 / 非法地址 / 非法模式 / 0 积分 / 移除资源）均返回 400', badRes.every((r) => r.status === 400), badRes.map((r) => r.status).join(','))
  const afterBad = await req(`/api/threads/${tid}?edit=1`)
  check(
    '校验失败不会改动主题与资源',
    afterBad.data.thread.title === initTitle &&
      afterBad.data.thread.content === initContent &&
      afterBad.data.thread.cover === 'https://example.com/smoke/cover-a.png' &&
      afterBad.data.thread.resource?.name === '初始资源包' &&
      afterBad.data.thread.resource?.mode === 'reply' &&
      afterBad.data.thread.edited_at === null
  )

  // 作者完整编辑：标题 / 正文 / 标签 / 封面清空 / 资源改价
  const notifBBefore = (await req('/api/me/notifications', { cookie: cookieB })).data.total
  const editedTitle = '【冒烟测试】可编辑主题修改后的标题'
  const editedContent = `编辑后的正文内容，包含 @${editUserB} 提及，但编辑不应重复发送通知。`
  const edit1 = await req(`/api/threads/${tid}`, {
    method: 'PATCH',
    cookie: cookieA,
    body: {
      title: editedTitle,
      content: editedContent,
      tags: '编辑, 更新',
      cover: '',
      resource: { name: '更新后的资源包', url: 'https://example.com/smoke/edit-v2.zip', mode: 'credits', cost: 6, note: '更新后的资源说明' },
    },
  })
  check(
    '作者编辑标题 / 正文 / 标签 / 封面 / 资源成功并记录编辑时间',
    edit1.status === 200 && edit1.data.ok === true && typeof edit1.data.edited_at === 'number' && edit1.data.edited_at > 0 && edit1.data.flags.is_pinned === false && edit1.data.flags.is_locked === false,
    JSON.stringify(edit1.data)
  )
  const edit1Detail = await req(`/api/threads/${tid}?edit=1`, { cookie: cookieA })
  const t1 = edit1Detail.data.thread
  check(
    '编辑后详情同步更新（标题 / 正文 / 标签 / 封面清空 / edited_at）',
    t1.title === editedTitle && t1.content === editedContent && JSON.stringify(t1.tags) === JSON.stringify(['编辑', '更新']) && t1.cover === null && t1.edited_at === edit1.data.edited_at,
    JSON.stringify({ title: t1.title, tags: t1.tags, cover: t1.cover, e: t1.edited_at })
  )
  check(
    '编辑后资源原地更新：id 不变、模式与价格生效、仍不回显下载地址',
    t1.resource?.id === initResId && t1.resource?.name === '更新后的资源包' && t1.resource?.mode === 'credits' && t1.resource?.cost === 6 && t1.resource?.note === '更新后的资源说明' && t1.resource?.downloads === 0 && t1.resource?.url === undefined,
    JSON.stringify(t1.resource)
  )
  const meAfterEdit1 = await req('/api/auth/me', { cookie: cookieA })
  const creditsAfterEdit1 = await req('/api/me/credits', { cookie: cookieA })
  const notifBAfter = (await req('/api/me/notifications', { cookie: cookieB })).data.total
  check(
    '编辑不加积分、不新增流水、不重复发 @ 提及通知',
    meAfterEdit1.data.user.credits === 5 && creditsAfterEdit1.data.logs.total === 1 && notifBAfter === notifBBefore,
    JSON.stringify({ credits: meAfterEdit1.data.user.credits, logs: creditsAfterEdit1.data.logs.total, nb: notifBAfter })
  )
  const tagNew = await req('/api/threads?tag=' + encodeURIComponent('更新'))
  const tagOld = await req('/api/threads?tag=' + encodeURIComponent('初版'))
  check('thread_tags 同步替换（新标签命中、旧标签不再命中）', tagNew.data.items.some((x) => x.id === tid) && !tagOld.data.items.some((x) => x.id === tid))

  // 买家乙攒积分 → 按 6 积分兑换 → 作者改价 / 改模式后已兑换买家仍可下载
  await req('/api/me/checkin', { method: 'POST', cookie: cookieB }) // B +2
  const bPost = await req('/api/threads', { method: 'POST', cookie: cookieB, body: { board: 'chat', title: '【冒烟测试】编辑测试买家攒积分主题', content: '用于攒积分购买资源。' } })
  check('买家乙签到并发帖后积分为 7', bPost.status === 201 && (await req('/api/auth/me', { cookie: cookieB })).data.user.credits === 7)

  const buy1 = await req(`/api/resources/${initResId}/download`, { method: 'POST', cookie: cookieB })
  check('买家按编辑后的 6 积分兑换资源成功', buy1.status === 200 && buy1.data.url === 'https://example.com/smoke/edit-v2.zip' && buy1.data.charged === 6 && buy1.data.credits === 1, JSON.stringify(buy1.data))
  const detailB = await req(`/api/threads/${tid}`, { cookie: cookieB })
  check(
    '买家查看详情：已解锁、purchased 并返回实付积分',
    detailB.data.thread.resource?.unlocked === true && detailB.data.thread.resource?.purchased === true && detailB.data.thread.resource?.paid_credits === 6 && detailB.data.thread.resource?.lock_reason === null
  )

  const edit2 = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { resource: { name: '更新后的资源包（改价）', mode: 'credits', cost: 9, note: '二次编辑' } } })
  const detailB2 = await req(`/api/threads/${tid}`, { cookie: cookieB })
  const buy2 = await req(`/api/resources/${initResId}/download`, { method: 'POST', cookie: cookieB })
  check(
    '再次编辑资源可省略下载地址（沿用原地址）并调整价格',
    edit2.status === 200 && detailB2.data.thread.resource?.name === '更新后的资源包（改价）' && detailB2.data.thread.resource?.cost === 9 && detailB2.data.thread.resource?.url === undefined && detailB2.data.thread.resource?.paid_credits === 6,
    JSON.stringify(detailB2.data.thread.resource)
  )
  check('已兑换买家在改价后重复下载免费且仍指向原地址', buy2.status === 200 && buy2.data.charged === 0 && buy2.data.url === 'https://example.com/smoke/edit-v2.zip' && buy2.data.credits === 1 && buy2.data.downloads === 2)

  const edit3 = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { resource: { name: '更新后的资源包（改价）', mode: 'reply', note: '二次编辑' } } })
  const buy3 = await req(`/api/resources/${initResId}/download`, { method: 'POST', cookie: cookieB })
  const guestReply = await req(`/api/resources/${initResId}/download`, { method: 'POST' })
  const guestReplyDetail = await req(`/api/threads/${tid}`)
  check('资源改为回复下载后：已兑换买家仍免费下载', edit3.status === 200 && buy3.status === 200 && buy3.data.charged === 0 && buy3.data.url === 'https://example.com/smoke/edit-v2.zip' && buy3.data.downloads === 3)
  check(
    '资源改为回复下载后：游客未登录不可下载且详情锁定',
    guestReply.status === 401 && guestReply.data.reason === 'login' && guestReplyDetail.data.thread.resource?.unlocked === false && guestReplyDetail.data.thread.resource?.lock_reason === 'reply' && guestReplyDetail.data.thread.resource?.url === undefined
  )

  // 锁定与管理员编辑
  const editedAtBeforeLock = edit3.data.edited_at
  const lockRes = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: adminCookie, body: { is_locked: true } })
  const lockDetail = await req(`/api/threads/${tid}?edit=1`)
  check('管理员锁定主题不改动最后编辑时间', lockRes.status === 200 && lockRes.data.flags.is_locked === true && typeof editedAtBeforeLock === 'number' && lockDetail.data.thread.edited_at === editedAtBeforeLock)
  const lockedAuthorEdit = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { title: '锁定期间作者修改标题' } })
  const lockedAuthorResEdit = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { resource: { name: '锁定期间改资源', mode: 'direct' } } })
  check('主题锁定后作者不能编辑内容或资源（403）', lockedAuthorEdit.status === 403 && lockedAuthorResEdit.status === 403)
  await new Promise((r) => setTimeout(r, 1100))
  const adminEditTitle = '【冒烟测试】管理员编辑后的锁定主题标题'
  const adminEdit = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: adminCookie, body: { title: adminEditTitle } })
  const adminEditDetail = await req(`/api/threads/${tid}?edit=1`, { cookie: cookieA })
  check(
    '管理员可编辑被锁定主题（仅改标题时保留正文 / 标签 / 资源）',
    adminEdit.status === 200 &&
      adminEditDetail.data.thread.title === adminEditTitle &&
      adminEditDetail.data.thread.content === editedContent &&
      JSON.stringify(adminEditDetail.data.thread.tags) === JSON.stringify(['编辑', '更新']) &&
      adminEditDetail.data.thread.resource?.name === '更新后的资源包（改价）' &&
      adminEditDetail.data.thread.edited_at === adminEdit.data.edited_at &&
      adminEdit.data.edited_at > editedAtBeforeLock,
    JSON.stringify({ e1: editedAtBeforeLock, e2: adminEdit.data.edited_at })
  )
  const adminUnlock = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: adminCookie, body: { is_locked: false } })
  const unlockedDetail = await req(`/api/threads/${tid}?edit=1`)
  check('解锁不改动编辑时间', adminUnlock.status === 200 && adminUnlock.data.flags.is_locked === false && unlockedDetail.data.thread.edited_at === adminEdit.data.edited_at)
  const authorEditAgain = await req(`/api/threads/${tid}`, { method: 'PATCH', cookie: cookieA, body: { title: editedTitle } })
  check('解锁后作者恢复编辑权限', authorEditAgain.status === 200 && typeof authorEditAgain.data.edited_at === 'number')

  // 编辑时新增 / 保留资源（原本没有资源的主题）
  const noResTitle = '【冒烟测试】编辑时新增资源的主题'
  const createNoRes = await req('/api/threads', { method: 'POST', cookie: cookieA, body: { board: 'source', title: noResTitle, content: '发布时没有资源的主题正文。', tags: '编辑' } })
  const tid2 = createNoRes.data.id
  const addResBad = await req(`/api/threads/${tid2}`, { method: 'PATCH', cookie: cookieA, body: { resource: { name: '新资源', url: 'not-a-url', mode: 'direct' } } })
  const addResMissingUrl = await req(`/api/threads/${tid2}`, { method: 'PATCH', cookie: cookieA, body: { resource: { name: '缺地址新资源', mode: 'direct' } } })
  const addRes = await req(`/api/threads/${tid2}`, { method: 'PATCH', cookie: cookieA, body: { resource: { name: '编辑时新增的直接下载资源', url: 'https://example.com/smoke/edit-added.zip', mode: 'direct', note: '编辑新增' } } })
  const addDetail = await req(`/api/threads/${tid2}?edit=1`)
  const addedResId = addDetail.data.thread.resource?.id
  const guestAdded = await req(`/api/resources/${addedResId}/download`, { method: 'POST' })
  check(
    '编辑时可为原本没有资源的主题新增资源（非法地址 / 缺地址被拒绝，其余字段保留）',
    createNoRes.status === 201 &&
      addResBad.status === 400 &&
      addResMissingUrl.status === 400 &&
      addRes.status === 200 &&
      addDetail.data.thread.title === noResTitle &&
      addDetail.data.thread.content === '发布时没有资源的主题正文。' &&
      JSON.stringify(addDetail.data.thread.tags) === JSON.stringify(['编辑']) &&
      addDetail.data.thread.resource?.name === '编辑时新增的直接下载资源' &&
      addDetail.data.thread.resource?.mode === 'direct' &&
      addDetail.data.thread.resource?.cost === 0 &&
      addDetail.data.thread.resource?.note === '编辑新增' &&
      addDetail.data.thread.resource?.url === undefined &&
      addDetail.data.thread.edited_at === addRes.data.edited_at,
    JSON.stringify({ status: addRes.status, d: addDetail.data.thread })
  )
  check('编辑新增的资源可被游客直接下载', guestAdded.status === 200 && guestAdded.data.url === 'https://example.com/smoke/edit-added.zip' && guestAdded.data.charged === 0)
  const rmRes = await req(`/api/threads/${tid2}`, { method: 'PATCH', cookie: cookieA, body: { resource: null } })
  const afterRm = await req(`/api/threads/${tid2}?edit=1`)
  check('编辑不允许移除已附加资源（400 且资源保留）', rmRes.status === 400 && afterRm.data.thread.resource?.id === addedResId)

  // 清理：删除编辑测试用户应级联清理其主题、资源与解锁
  const delA = await req(`/api/admin/users/${idA}`, { method: 'DELETE', cookie: adminCookie })
  const delB = await req(`/api/admin/users/${idB}`, { method: 'DELETE', cookie: adminCookie })
  const goneA = await req(`/api/threads/${tid}`)
  const goneB = await req(`/api/threads/${tid2}`)
  const resGone = await req(`/api/resources/${initResId}/download`, { method: 'POST' })
  const metaEnd = await req('/api/meta')
  check(
    '删除编辑测试用户后主题 / 资源级联清理，数据恢复测试前规模',
    delA.status === 200 &&
      delB.status === 200 &&
      goneA.status === 404 &&
      goneB.status === 404 &&
      resGone.status === 404 &&
      metaEnd.data.stats.threads === baseThreads &&
      metaEnd.data.stats.users === baseUsers &&
      metaEnd.data.stats.replies === baseReplies,
    JSON.stringify({ end: metaEnd.data.stats, base: { u: baseUsers, t: baseThreads, r: baseReplies } })
  )
}


/* ---------------- v1.7 头像上传 + 版块管理 ---------------- */
const TINY_PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
const TINY_PNG_URL = `data:image/png;base64,${TINY_PNG_B64}`

section('头像上传与展示')
{
  const avUser = `头像员${stamp}`
  const reg = await req('/api/auth/register', { method: 'POST', body: { username: avUser, password: testPass } })
  const avCookie = reg.cookie
  const avId = reg.data.user?.id
  const avEnc = encodeURIComponent(avUser)
  check('注册头像测试用户（初始无头像）', reg.status === 201 && reg.data.user?.avatar === null && reg.data.user?.credits === 0)

  const anonUpload = await req('/api/me/avatar', { method: 'POST', body: { avatar: TINY_PNG_URL } })
  const anonRemove = await req('/api/me/avatar', { method: 'DELETE' })
  check('未登录上传 / 移除头像均 401', anonUpload.status === 401 && anonRemove.status === 401)

  const bads = await Promise.all([
    req('/api/me/avatar', { method: 'POST', cookie: avCookie, body: { avatar: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' } }),
    req('/api/me/avatar', { method: 'POST', cookie: avCookie, body: { avatar: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' } }),
    req('/api/me/avatar', { method: 'POST', cookie: avCookie, body: { avatar: TINY_PNG_URL.replace('image/png', 'image/jpeg') } }),
    req('/api/me/avatar', { method: 'POST', cookie: avCookie, body: { avatar: 'data:image/png;base64,' + 'A'.repeat(420000) } }),
    req('/api/me/avatar', { method: 'POST', cookie: avCookie, body: { avatar: '' } }),
    req('/api/me/avatar', { method: 'POST', cookie: avCookie, body: {} }),
  ])
  check('非法头像（SVG / GIF / 格式不符 / 超过 300KB / 空值 / 缺参数）均 400', bads.every((r) => r.status === 400), bads.map((r) => r.status).join(','))
  const stillNone = await req('/api/auth/me', { cookie: avCookie })
  check('校验失败不会写入头像', stillNone.data.user?.avatar === null)

  const up1 = await req('/api/me/avatar', { method: 'POST', cookie: avCookie, body: { avatar: TINY_PNG_URL } })
  const avUrl1 = up1.data.user?.avatar
  check(
    '上传 PNG 头像成功：写入 R2 对象存储并返回带版本号的地址',
    up1.status === 200 && up1.data.storage === 'r2' && avUrl1 === `/api/users/${avEnc}/avatar?v=1`,
    JSON.stringify({ storage: up1.data.storage, user: up1.data.user })
  )
  const up2 = await req('/api/me/avatar', { method: 'POST', cookie: avCookie, body: { avatar: TINY_PNG_URL } })
  const avUrl2 = up2.data.user?.avatar
  check('再次上传版本号递增（缓存失效）', up2.status === 200 && avUrl2 === `/api/users/${avEnc}/avatar?v=2`)
  const oldObjRes = await fetch(BASE + avUrl1)
  await oldObjRes.arrayBuffer()
  check('旧版本地址仍解析到最新头像（版本号仅用于缓存失效）', oldObjRes.status === 200, String(oldObjRes.status))

  const getRes = await fetch(BASE + avUrl2)
  const getBuf = await getRes.arrayBuffer()
  check(
    '头像接口从 R2 返回真实图片（类型 / 长度 / 强缓存 / ETag）',
    getRes.status === 200 && getRes.headers.get('content-type') === 'image/png' && getBuf.byteLength === 70 && getRes.headers.get('cache-control') === 'public, max-age=31536000, immutable' && !!getRes.headers.get('etag') && getRes.headers.get('x-content-type-options') === 'nosniff',
    `${getRes.status} ${getRes.headers.get('content-type')} ${getBuf.byteLength} etag=${getRes.headers.get('etag')}`
  )
  const headRes = await fetch(BASE + avUrl2, { method: 'HEAD' })
  check('头像接口支持 HEAD', headRes.status === 200 && headRes.headers.get('content-length') === '70')
  const noneAvatar = await req('/api/users/' + encodeURIComponent('林深') + '/avatar')
  check('未上传头像的用户头像接口 404', noneAvatar.status === 404)

  // 展示位：主题列表 / 详情 / 回复 / 用户主页 / 通知 / 后台列表 / 积分排行
  const avThread = await req('/api/threads', { method: 'POST', cookie: avCookie, body: { board: 'chat', title: `【冒烟测试】头像展示${stamp}`, content: '用于验证头像在主题列表、详情与回复中展示。' } })
  const avTid = avThread.data.id
  const avSelfReply = await req(`/api/threads/${avTid}/replies`, { method: 'POST', cookie: avCookie, body: { content: '头像测试回复，验证回复头像展示。' } })
  await req('/api/threads/24/replies', { method: 'POST', cookie: avCookie, body: { content: '回复管理员主题，验证通知头像展示。' } })
  const list = await req('/api/threads?q=' + encodeURIComponent(`头像展示${stamp}`))
  check('主题列表作者带头像地址', list.data.items?.[0]?.author?.avatar === avUrl2, JSON.stringify(list.data.items?.[0]?.author))
  const detail = await req(`/api/threads/${avTid}`)
  check(
    '主题详情作者与回复作者带头像地址',
    avSelfReply.status === 201 && detail.data.thread.author?.avatar === avUrl2 && detail.data.replies?.[0]?.author?.avatar === avUrl2,
    JSON.stringify({ a: detail.data.thread.author, r: detail.data.replies })
  )
  const prof = await req('/api/users/' + avEnc)
  check('用户主页返回头像地址', prof.data.user?.avatar === avUrl2)
  const notifAdm = await req('/api/me/notifications', { cookie: adminCookie })
  const nAct = notifAdm.data.items?.find((n) => n.actor?.username === avUser)
  check('通知列表的触发者带头像地址', nAct?.actor?.avatar === avUrl2, JSON.stringify(nAct))
  const admUsers = await req('/api/admin/users?q=' + avEnc, { cookie: adminCookie })
  check('后台用户列表带头像地址', admUsers.data.items?.[0]?.avatar === avUrl2)
  const admThreads = await req('/api/admin/threads?q=' + encodeURIComponent(`头像展示${stamp}`), { cookie: adminCookie })
  check('后台主题列表作者带头像地址', admThreads.data.items?.[0]?.author?.avatar === avUrl2)

  const admUp = await req('/api/me/avatar', { method: 'POST', cookie: adminCookie, body: { avatar: TINY_PNG_URL } })
  const admAvUrl = admUp.data.user?.avatar
  const credits = await req('/api/me/credits', { cookie: adminCookie })
  const myRank = credits.data.ranking?.find((r) => r.is_me)
  check('积分排行带头像地址', !!admAvUrl && myRank?.avatar === admAvUrl, JSON.stringify(myRank))
  const admRm = await req('/api/me/avatar', { method: 'DELETE', cookie: adminCookie })
  check('移除管理员头像', admRm.status === 200 && admRm.data.user?.avatar === null)

  const rm = await req('/api/me/avatar', { method: 'DELETE', cookie: avCookie })
  const detailAfter = await req(`/api/threads/${avTid}`)
  const oldAv = await req(avUrl2)
  check('移除头像后恢复首字头像且旧地址 404', rm.status === 200 && rm.data.user?.avatar === null && detailAfter.data.thread.author?.avatar === null && oldAv.status === 404)

  // 历史 data URL 头像迁移到 R2（仅管理员），当前数据已在 R2，迁移数量应为 0
  const migAnon = await req('/api/admin/storage/migrate-avatars', { method: 'POST' })
  const migUser = await req('/api/admin/storage/migrate-avatars', { method: 'POST', cookie: avCookie })
  const migAdm = await req('/api/admin/storage/migrate-avatars', { method: 'POST', cookie: adminCookie })
  check(
    '头像迁移接口：未登录 401 / 普通用户 403 / 管理员可调用且无遗留数据',
    migAnon.status === 401 && migUser.status === 403 && migAdm.status === 200 && migAdm.data.ok === true && migAdm.data.storage === 'r2' && migAdm.data.migrated === 0 && migAdm.data.failed === 0,
    JSON.stringify({ anon: migAnon.status, user: migUser.status, adm: migAdm.data })
  )

  // 给待删除用户重新上传头像，验证删除用户会清理其 R2 头像对象
  await req('/api/me/avatar', { method: 'POST', cookie: avCookie, body: { avatar: TINY_PNG_URL } })
  await req(`/api/threads/${avTid}`, { method: 'DELETE', cookie: avCookie })
  const delAvUser = await req(`/api/admin/users/${avId}`, { method: 'DELETE', cookie: adminCookie })
  const goneUser = await req('/api/users/' + avEnc)
  check('删除头像测试用户后其头像与主页不可访问', delAvUser.status === 200 && goneUser.status === 404)
}

section('版块与分区管理')
{
  const meta0 = await req('/api/meta')
  const base = meta0.data.stats
  const pmUser = `版块员${stamp}`
  const regPm = await req('/api/auth/register', { method: 'POST', body: { username: pmUser, password: testPass } })
  const pmCookie = regPm.cookie
  const pmId = regPm.data.user?.id

  const boardsRes = await req('/api/admin/boards', { cookie: adminCookie })
  check(
    'GET /admin/boards 返回 4 分区 / 12 版块',
    boardsRes.status === 200 && boardsRes.data.sections?.length === 4 && boardsRes.data.board_total === 12 && boardsRes.data.sections.every((s) => Array.isArray(s.boards)),
    JSON.stringify({ s: boardsRes.data.sections?.length, b: boardsRes.data.board_total })
  )
  const anonBoards = await req('/api/admin/boards')
  const userBoards = await req('/api/admin/boards', { cookie: pmCookie })
  const userCreateSec = await req('/api/admin/sections', { method: 'POST', cookie: pmCookie, body: { name: '越权', slug: 'hack-sec' } })
  const userCreateBoard = await req('/api/admin/boards', { method: 'POST', cookie: pmCookie, body: { section_id: 1, name: '越权', slug: 'hack-board' } })
  const userPatchSec = await req('/api/admin/sections/1', { method: 'PATCH', cookie: pmCookie, body: { name: '越权' } })
  const userDelSec = await req('/api/admin/sections/1', { method: 'DELETE', cookie: pmCookie })
  check(
    '未登录 401 / 普通用户访问与修改分区版块均 403',
    anonBoards.status === 401 && userBoards.status === 403 && userCreateSec.status === 403 && userCreateBoard.status === 403 && userPatchSec.status === 403 && userDelSec.status === 403,
    [anonBoards.status, userBoards.status, userCreateSec.status, userCreateBoard.status, userPatchSec.status, userDelSec.status].join(',')
  )

  const secSlug = `v17s${stamp}`
  const badSec = await Promise.all([
    req('/api/admin/sections', { method: 'POST', cookie: adminCookie, body: { name: '', slug: 'valid-slug' } }),
    req('/api/admin/sections', { method: 'POST', cookie: adminCookie, body: { name: '测试', slug: 'Bad Slug' } }),
    req('/api/admin/sections', { method: 'POST', cookie: adminCookie, body: { name: '测试', slug: 'a' } }),
    req('/api/admin/sections', { method: 'POST', cookie: adminCookie, body: { name: '测试', slug: 'valid-slug-2', color: 'red' } }),
    req('/api/admin/sections', { method: 'POST', cookie: adminCookie, body: { name: '测试', slug: 'valid-slug-3', sort: 10000 } }),
  ])
  check('新建分区校验（空名 / 非法标识 / 过短标识 / 非法颜色 / 越界排序）均 400', badSec.every((r) => r.status === 400), badSec.map((r) => r.status).join(','))
  const createSec = await req('/api/admin/sections', { method: 'POST', cookie: adminCookie, body: { name: `测试分区${stamp}`, slug: secSlug, color: '#10b981' } })
  const secId = createSec.data.section?.id
  check('新建分区成功并自动排到最后', createSec.status === 201 && secId > 0 && createSec.data.section.color === '#10b981' && createSec.data.section.sort >= 4, JSON.stringify(createSec.data.section))
  const dupSec = await req('/api/admin/sections', { method: 'POST', cookie: adminCookie, body: { name: '重复分区', slug: secSlug } })
  check('分区标识重复返回 409', dupSec.status === 409)

  const secPatchEmpty = await req(`/api/admin/sections/${secId}`, { method: 'PATCH', cookie: adminCookie, body: {} })
  const secPatchDup = await req(`/api/admin/sections/${secId}`, { method: 'PATCH', cookie: adminCookie, body: { slug: 'tech' } })
  const secPatch404 = await req('/api/admin/sections/999999', { method: 'PATCH', cookie: adminCookie, body: { name: '不存在' } })
  check('分区编辑：空修改 400 / 标识冲突 409 / 不存在 404', secPatchEmpty.status === 400 && secPatchDup.status === 409 && secPatch404.status === 404, [secPatchEmpty.status, secPatchDup.status, secPatch404.status].join(','))
  const newSecName = `分区改名${stamp}`
  const secPatch = await req(`/api/admin/sections/${secId}`, { method: 'PATCH', cookie: adminCookie, body: { name: newSecName, color: '#8b5cf6', sort: 9 } })
  check('编辑分区名称 / 颜色 / 排序成功', secPatch.status === 200 && secPatch.data.section?.name === newSecName && secPatch.data.section.color === '#8b5cf6' && secPatch.data.section.sort === 9, JSON.stringify(secPatch.data.section))

  const boardSlug = `v17b${stamp}`
  const badBoard = await Promise.all([
    req('/api/admin/boards', { method: 'POST', cookie: adminCookie, body: { name: '无分区', slug: 'no-sec-board' } }),
    req('/api/admin/boards', { method: 'POST', cookie: adminCookie, body: { section_id: 999999, name: '坏分区', slug: 'bad-sec-board' } }),
    req('/api/admin/boards', { method: 'POST', cookie: adminCookie, body: { section_id: secId, name: '', slug: 'empty-name-board' } }),
    req('/api/admin/boards', { method: 'POST', cookie: adminCookie, body: { section_id: secId, name: '坏标识', slug: 'Bad_Board' } }),
    req('/api/admin/boards', { method: 'POST', cookie: adminCookie, body: { section_id: secId, name: '坏颜色', slug: 'bad-color-board', color: 'blue' } }),
    req('/api/admin/boards', { method: 'POST', cookie: adminCookie, body: { section_id: secId, name: '坏图标', slug: 'bad-icon-board', icon: 'not-an-icon' } }),
    req('/api/admin/boards', { method: 'POST', cookie: adminCookie, body: { section_id: secId, name: '坏排序', slug: 'bad-sort-board', sort: -1 } }),
  ])
  check('新建版块校验（缺分区 / 分区不存在 / 空名 / 非法标识 / 非法颜色 / 非法图标 / 越界排序）均 400', badBoard.every((r) => r.status === 400), badBoard.map((r) => r.status).join(','))
  const dupBoard = await req('/api/admin/boards', { method: 'POST', cookie: adminCookie, body: { section_id: secId, name: '重复版块', slug: 'cloudflare' } })
  check('版块标识重复返回 409', dupBoard.status === 409)
  const createBoard = await req('/api/admin/boards', { method: 'POST', cookie: adminCookie, body: { section_id: secId, name: `测试版块${stamp}`, slug: boardSlug, description: '用于验证后台版块管理', icon: 'code', color: '#f59e0b' } })
  const boardId = createBoard.data.board?.id
  check('新建版块成功（默认排到最后）', createBoard.status === 201 && boardId > 0 && createBoard.data.board.icon === 'code' && createBoard.data.board.color === '#f59e0b' && createBoard.data.board.threads === 0 && createBoard.data.board.sort >= 4, JSON.stringify(createBoard.data.board))

  const metaAfter = await req('/api/meta')
  const secInMeta = metaAfter.data.sections?.find((s) => s.id === secId)
  const boardInMeta = secInMeta?.boards?.find((b) => b.id === boardId)
  check('前台 /meta 立即出现新分区与版块', !!secInMeta && secInMeta.name === newSecName && secInMeta.color === '#8b5cf6' && boardInMeta?.slug === boardSlug && boardInMeta.description === '用于验证后台版块管理' && boardInMeta.thread_count === 0)

  const boardPatchBad = await Promise.all([
    req(`/api/admin/boards/${boardId}`, { method: 'PATCH', cookie: adminCookie, body: {} }),
    req(`/api/admin/boards/${boardId}`, { method: 'PATCH', cookie: adminCookie, body: { icon: 'bad' } }),
    req(`/api/admin/boards/${boardId}`, { method: 'PATCH', cookie: adminCookie, body: { slug: 'cloudflare' } }),
    req(`/api/admin/boards/${boardId}`, { method: 'PATCH', cookie: adminCookie, body: { section_id: 999999 } }),
    req('/api/admin/boards/999999', { method: 'PATCH', cookie: adminCookie, body: { name: '不存在' } }),
  ])
  check(
    '版块编辑：空修改 / 非法图标 400、标识冲突 409、分区不存在 400、版块不存在 404',
    boardPatchBad[0].status === 400 && boardPatchBad[1].status === 400 && boardPatchBad[2].status === 409 && boardPatchBad[3].status === 400 && boardPatchBad[4].status === 404,
    boardPatchBad.map((r) => r.status).join(',')
  )

  const boardNewName = `版块改名${stamp}`
  const boardPatch = await req(`/api/admin/boards/${boardId}`, { method: 'PATCH', cookie: adminCookie, body: { name: boardNewName, description: '更新后的版块说明', icon: 'flame', color: '#ef4444', sort: 2 } })
  check(
    '编辑版块名称 / 说明 / 图标 / 颜色 / 排序成功',
    boardPatch.status === 200 && boardPatch.data.board?.name === boardNewName && boardPatch.data.board.icon === 'flame' && boardPatch.data.board.color === '#ef4444' && boardPatch.data.board.sort === 2 && boardPatch.data.board.description === '更新后的版块说明',
    JSON.stringify(boardPatch.data.board)
  )
  const moveAway = await req(`/api/admin/boards/${boardId}`, { method: 'PATCH', cookie: adminCookie, body: { section_id: 1 } })
  const metaMoved = await req('/api/meta')
  const inSec1 = metaMoved.data.sections.find((s) => s.id === 1)?.boards?.some((b) => b.id === boardId)
  const moveBack = await req(`/api/admin/boards/${boardId}`, { method: 'PATCH', cookie: adminCookie, body: { section_id: secId } })
  check('版块可跨分区移动', moveAway.status === 200 && moveAway.data.board?.section_id === 1 && inSec1 === true && moveBack.status === 200 && moveBack.data.board?.section_id === secId)

  const pmThread = await req('/api/threads', { method: 'POST', cookie: pmCookie, body: { board: boardSlug, title: `【冒烟测试】新版块发帖${stamp}`, content: '在新创建并改名后的版块下发帖，验证导航筛选与详情。' } })
  const pmTid = pmThread.data.id
  const pmDetail = await req(`/api/threads/${pmTid}`)
  const byBoardNew = await req('/api/threads?board=' + boardSlug)
  const bySecNew = await req('/api/threads?section=' + secSlug)
  check(
    '新分区 / 新改名版块可直接发帖并按版块、分区筛选命中',
    pmThread.status === 201 && pmDetail.status === 200 && pmDetail.data.thread.board?.name === boardNewName && pmDetail.data.thread.board.icon === 'flame' && pmDetail.data.thread.board.color === '#ef4444' && pmDetail.data.thread.board.section?.name === newSecName && byBoardNew.data.total === 1 && bySecNew.data.total === 1,
    JSON.stringify(pmDetail.data.thread?.board)
  )

  const delNonEmptyBoard = await req(`/api/admin/boards/${boardId}`, { method: 'DELETE', cookie: adminCookie })
  const delNonEmptySec = await req(`/api/admin/sections/${secId}`, { method: 'DELETE', cookie: adminCookie })
  check('有主题的版块与含版块的分区均不可删除（400）', delNonEmptyBoard.status === 400 && delNonEmptySec.status === 400, `${delNonEmptyBoard.status},${delNonEmptySec.status}`)

  await req(`/api/threads/${pmTid}`, { method: 'DELETE', cookie: pmCookie })
  const delBoard = await req(`/api/admin/boards/${boardId}`, { method: 'DELETE', cookie: adminCookie })
  const delBoardAgain = await req(`/api/admin/boards/${boardId}`, { method: 'DELETE', cookie: adminCookie })
  const delSec = await req(`/api/admin/sections/${secId}`, { method: 'DELETE', cookie: adminCookie })
  const delSecAgain = await req(`/api/admin/sections/${secId}`, { method: 'DELETE', cookie: adminCookie })
  check('清空主题后可删除版块与分区（重复删除 404）', delBoard.status === 200 && delBoardAgain.status === 404 && delSec.status === 200 && delSecAgain.status === 404, [delBoard.status, delBoardAgain.status, delSec.status, delSecAgain.status].join(','))

  const metaEnd = await req('/api/meta')
  const boardsEnd = await req('/api/admin/boards', { cookie: adminCookie })
  const delPm = await req(`/api/admin/users/${pmId}`, { method: 'DELETE', cookie: adminCookie })
  const metaFinal = await req('/api/meta')
  check(
    '删除后分区 / 版块 / 主题 / 用户统计恢复基线',
    metaEnd.data.sections?.length === 4 && boardsEnd.data.board_total === 12 && delPm.status === 200 && metaFinal.data.stats.threads === base.threads && metaFinal.data.stats.users === base.users && metaFinal.data.stats.replies === base.replies,
    JSON.stringify({ s: metaEnd.data.sections?.length, b: boardsEnd.data.board_total, end: metaFinal.data.stats, base })
  )
}

console.log(`\n结果：${pass} 通过，${fail} 失败`)
if (fail) {
  console.log('失败项：')
  failures.forEach((f) => console.log(' - ' + f))
  process.exit(1)
}
console.log(`测试账号：${testUser} / ${testPass}`)
