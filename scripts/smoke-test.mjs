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

console.log(`\n结果：${pass} 通过，${fail} 失败`)
if (fail) {
  console.log('失败项：')
  failures.forEach((f) => console.log(' - ' + f))
  process.exit(1)
}
console.log(`测试账号：${testUser} / ${testPass}`)
