// 生成 db/seed.sql（幂等：先清空再插入）
// 用法：node scripts/gen-seed.mjs
// 可用环境变量：SEED_ADMIN_PASSWORD（默认 admin123456）、SEED_DEMO_PASSWORD（默认 demo1234）
import { writeFileSync } from 'node:fs'
import { pbkdf2Sync, randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const NOW = Math.floor(Date.now() / 1000)
const ITER = 100000
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'admin123456'
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'demo1234'

function hashPassword(pw) {
  const salt = randomBytes(16)
  const hash = pbkdf2Sync(pw, salt, ITER, 32, 'sha256')
  return `pbkdf2$${ITER}$${salt.toString('base64')}$${hash.toString('base64')}`
}

/* ------------------------------------------------------------------ */
/* 分区 / 版块                                                         */
/* ------------------------------------------------------------------ */
const sections = [
  {
    name: '综合讨论', slug: 'general', color: '#3b82f6',
    boards: [
      { name: '社区公告', slug: 'announce', icon: 'megaphone', color: '#3b82f6', desc: '社区公告、活动与规则' },
      { name: '闲聊灌水', slug: 'chat', icon: 'coffee', color: '#0ea5e9', desc: '天南海北，随便聊聊' },
      { name: '新人报到', slug: 'intro', icon: 'sparkles', color: '#6366f1', desc: '新朋友来这里打个招呼' },
    ],
  },
  {
    name: '技术交流', slug: 'tech', color: '#10b981',
    boards: [
      { name: '前端开发', slug: 'frontend', icon: 'code', color: '#10b981', desc: 'HTML / CSS / JS / Astro' },
      { name: '后端与运维', slug: 'backend', icon: 'server', color: '#14b8a6', desc: '服务器、数据库与部署' },
      { name: 'Cloudflare 玩法', slug: 'cloudflare', icon: 'cloud', color: '#f97316', desc: 'Pages、Workers、D1 与 CDN' },
      { name: 'Typecho 专区', slug: 'typecho', icon: 'layers', color: '#8b5cf6', desc: '主题、插件与二次开发' },
    ],
  },
  {
    name: '资源分享', slug: 'share', color: '#f59e0b',
    boards: [
      { name: '软件工具', slug: 'tools', icon: 'box', color: '#f59e0b', desc: '好用的软件与效率工具' },
      { name: '源码模板', slug: 'source', icon: 'package', color: '#ef4444', desc: '开源项目、主题与模板' },
      { name: '教程文档', slug: 'docs', icon: 'book', color: '#eab308', desc: '图文教程与写作文档' },
    ],
  },
  {
    name: '互动互助', slug: 'community', color: '#ec4899',
    boards: [
      { name: '问答求助', slug: 'help', icon: 'help', color: '#ec4899', desc: '遇到问题？在这里提问' },
      { name: '站务反馈', slug: 'feedback', icon: 'flag', color: '#f43f5e', desc: '对社区的建议与反馈' },
    ],
  },
]

/* ------------------------------------------------------------------ */
/* 用户                                                                */
/* ------------------------------------------------------------------ */
const users = [
  { username: '羡鱼', role: 'admin', color: '#3b82f6', bio: '夫唯不争，故天下莫能与之争。', signature: '但行好事，莫问前程。', password: ADMIN_PASSWORD },
  { username: '林深', color: '#10b981', bio: '前端划水选手，Astro 爱好者。', signature: 'Astro / Cloudflare Pages 折腾中，博客缓慢更新。', password: DEMO_PASSWORD },
  { username: '晚风', color: '#f59e0b', bio: '白天写业务代码，晚上折腾服务器。', signature: '服务器只是手段，早睡才是目的。', password: DEMO_PASSWORD },
  { username: '阿澈', color: '#8b5cf6', bio: 'Cloudflare 全家桶重度用户。', signature: '', password: DEMO_PASSWORD },
  { username: '橘子汽水', color: '#ec4899', bio: '资源收集癖，看到好东西就想分享。', signature: '收藏了就等于学会了。', password: DEMO_PASSWORD },
  { username: '木子', color: '#14b8a6', bio: 'Typecho 老用户，主题折腾十年。', signature: 'Typecho 主题与插件，用爱发电。', password: DEMO_PASSWORD },
  { username: 'Kevin', color: '#f97316', bio: 'Full-stack developer / 独立开发者。', signature: '', password: DEMO_PASSWORD },
  { username: '小鹿', color: '#06b6d4', bio: '视觉传达在读，喜欢干净的界面。', signature: '少即是多，留白也是设计。', password: DEMO_PASSWORD },
  { username: '云帆', color: '#6366f1', bio: '运维工程师，专注省钱与自动化。', signature: '', password: DEMO_PASSWORD },
  { username: '半夏', color: '#ef4444', bio: '运营新人，技术是业余爱好。', signature: '', password: DEMO_PASSWORD },
]

/* ------------------------------------------------------------------ */
/* 主题与回复                                                          */
/* ------------------------------------------------------------------ */
const threads = [
  {
    board: 'announce', author: '羡鱼', pinned: true, daysAgo: 18, views: 4820, likesBy: ['林深', '晚风', '阿澈', '木子', 'Kevin', '小鹿', '云帆', '橘子汽水'],
    title: '【公告】羡鱼社区正式上线：发帖前请先读这份社区公约',
    tags: ['公告', '社区公约'],
    content: `欢迎来到 **羡鱼社区**！这里是一个围绕技术折腾、资源分享与日常交流的小而美的社区。

无论你是从 3x3 资源站一路跟过来的老朋友，还是偶然路过的新面孔，都希望你能在这里找到有用的内容，也愿意把自己的经验分享出来。

## 我们鼓励
- 真诚分享：原创教程、踩坑记录、好用的工具，都值得被看见
- 友善讨论：对事不对人，不同观点可以好好说
- 提问前先搜索：清晰的描述 + 复现步骤，会让你更快得到答案

## 我们不欢迎
- 任何违法违规、侵权或引流诈骗的内容
- 无意义的灌水刷屏、复制粘贴水回复
- 人身攻击与地域歧视

## 发帖小贴士
发帖时选择合适的**版块**，正文支持 Markdown：**加粗**、*斜体*、\`行内代码\`、代码块、引用和列表，写起来很顺手。封面图不填也没关系，系统会按版块自动生成一张。

> 夫唯不争，故天下莫能与之争。愿这里的每一次交流都有收获。

有任何建议欢迎到「站务反馈」发帖，我们会认真看每一条。`,
    replies: [
      { by: '林深', text: '支持！界面好清爽，祝社区越办越好 🎉', likes: ['晚风', '阿澈'] },
      { by: '晚风', text: '来了来了，先占个前排。公约写得很实在，尤其是「提问前先搜索」那一条。' },
      { by: '橘子汽水', text: '终于有论坛了，比群聊舒服多了，内容能沉淀下来。' },
      { by: '半夏', text: '新人报到，已经认真读完～' },
    ],
  },
  {
    board: 'announce', author: '羡鱼', pinned: true, daysAgo: 6, views: 1890, likesBy: ['林深', '橘子汽水', '小鹿', '云帆'],
    title: '【活动】12 月分享季：晒出你的年度折腾清单',
    tags: ['活动', '分享季'],
    content: `2026 年马上要翻篇了，这个十二月，想邀请大家做一件小事：**晒出你今年折腾过最满意的一样东西**。

它可以是：
1. 一个自己写的项目或主题
2. 一次成功的部署、迁移或省钱操作
3. 一件用起来很顺手的软件或硬件
4. 一段值得记录的踩坑经历

## 参与方式
在「闲聊灌水」版块发帖，标题加上 **【年度折腾】** 前缀，正文说清楚它是什么、解决了什么问题、你的真实体验即可，字数不限。

## 活动时间
即日起至 12 月 31 日 24:00。

所有参与帖都会获得「分享季」专属标签，优质内容会被置顶加精，并收录进年度合集。期待你的分享！`,
    replies: [
      { by: '阿澈', text: '必须参加，今年最满意的就是把博客迁到了 Cloudflare Pages，一分钱不花。', likes: ['羡鱼'] },
      { by: '木子', text: '我写一篇 Typecho 插件清单，正好整理一下。' },
      { by: '小鹿', text: '设计党可以参加吗，想分享今年换的一套工作流。' },
      { by: '羡鱼', text: '@小鹿 当然可以，任何让自己变顺手的东西都算。', quote: '小鹿', likes: ['小鹿'] },
    ],
  },
  {
    board: 'announce', author: '羡鱼', daysAgo: 42, views: 2310, likesBy: ['木子', 'Kevin', '云帆'],
    title: '社区等级与徽章规则说明（2026 版）',
    tags: ['规则', '徽章'],
    content: `为了让社区的氛围更清晰，这里说明一下目前的等级与徽章规则。

## 等级
等级只看你在社区里的真实贡献，不设付费加速：

| 等级 | 名称 | 达成条件 |
| --- | --- | --- |
| Lv.1 | 初来乍到 | 注册即得 |
| Lv.2 | 常驻居民 | 发布 3 篇主题或 10 条回复 |
| Lv.3 | 社区熟人 | 发布 10 篇主题或 50 条回复 |
| Lv.4 | 资深折腾家 | 获得 100 个点赞 |
| Lv.5 | 社区之光 | 由管理员手动授予 |

## 徽章
- **精华作者**：主题被加精
- **热心答主**：在问答区被采纳多次
- **分享达人**：在资源区持续分享原创内容

社区不显示在线人数、签到金币之类的虚数，所有统计都来自真实数据。用心的内容，自然会被看见。

如果你觉得规则有不合理的地方，欢迎到站务反馈一起讨论。`,
    replies: [
      { by: '木子', text: '不搞签到金币这点好评，清净。' },
      { by: 'Kevin', text: '等级条件挺合理的，不逼氪也不逼肝。' },
      { by: '云帆', text: 'Lv.4 需要 100 个赞，看来得认真写点干货了。' },
    ],
  },
  {
    board: 'chat', author: '林深', daysAgo: 3, views: 960, likesBy: ['晚风', '橘子汽水'],
    title: '你们现在主力浏览器是啥？Edge 还是 Chrome',
    tags: ['浏览器', '日常'],
    content: `前段时间把主力浏览器从 Chrome 换成了 Edge，同步和侧边栏都挺顺手，但最近又有点想折腾回 Chrome，主要是扩展生态还是更习惯。

想问问大家现在主力用哪个：
- Edge
- Chrome
- Firefox
- Arc 或其他

顺便说说理由，我最近在纠结要不要试试 Firefox 的分屏功能。`,
    poll: {
      multi: false,
      options: ['Edge', 'Chrome', 'Firefox', 'Arc', '其他 / 都用'],
      votes: { 晚风: 1, 阿澈: 3, 橘子汽水: 2, 木子: 1, Kevin: 1, 小鹿: 3, 云帆: 1, 半夏: 2 },
    },
    replies: [
      { by: '晚风', text: '主力 Chrome，工作电脑用 Edge，公司策略装不了别的。' },
      { by: '阿澈', text: 'Arc，用了就回不去了，侧边栏标签页太舒服。', likes: ['小鹿'] },
      { by: '橘子汽水', text: 'Firefox 分屏确实好用，但个别站点兼容还是差点意思。' },
      { by: '林深', text: '@阿澈 Arc 不是停止功能更新了吗，现在还在用？', quote: '阿澈' },
      { by: '阿澈', text: '@林深 还在维护，日常用没啥问题，主要是习惯了。', quote: '林深' },
    ],
  },
  {
    board: 'chat', author: '橘子汽水', daysAgo: 5, views: 740, likesBy: ['林深', '半夏'],
    title: '十二月了，今年折腾过最值的一件数码产品是什么',
    tags: ['数码', '年度折腾'],
    content: `先抛砖引玉：今年买了一块 1TB 的移动固态，把几台电脑的资料终于理顺了，剪辑素材也不用反复拷来拷去，属于是买了就后悔没早买。

你们的年度最值是什么？可以是键盘、显示器、路由器、NAS，也可以是一个软件订阅。`,
    replies: [
      { by: '云帆', text: '家里换了 2.5G 软路由，内网传文件终于跑满千兆了。' },
      { by: '晚风', text: '一把静音轴键盘，办公室和谐了很多。' },
      { by: '小鹿', text: '27 寸 4K 显示器，看字终于不糊了。', likes: ['橘子汽水', '林深'] },
    ],
  },
  {
    board: 'chat', author: '半夏', daysAgo: 1, views: 320, likesBy: ['林深', '晚风', '橘子汽水'],
    title: '有没有人和我一样，收藏夹永远比阅读速度快',
    tags: ['收藏夹', '共鸣'],
    content: `每次看到好文章、好教程，第一反应就是先收藏，心里想着「周末一定看」。结果周末过去了，收藏夹又厚了一层。

刚才翻了一下，收藏夹里躺着两百多个教程，真正打开读完的不到三成。

大家是怎么管理收藏的？有没有什么真正用得下去的办法。`,
    replies: [
      { by: '木子', text: '我是收藏完立刻看，看不完就直接删，逼自己做选择。' },
      { by: '阿澈', text: '每周固定一个时间清收藏，看完就记两句话摘要。' },
      { by: '林深', text: '同款焦虑，后来干脆只收藏能马上用上的，世界清净了。' },
      { by: '云帆', text: '丢进稍后读工具，三个月没动的批量删掉。', likes: ['半夏'] },
    ],
  },
  {
    board: 'intro', author: '半夏', daysAgo: 2, views: 410, likesBy: ['羡鱼', '林深', '小鹿'],
    title: '新人报到，从 3x3 资源站一路跟过来的',
    tags: ['新人', '报到'],
    content: `大家好，我是半夏，做运营的，技术是业余爱好。

从 3x3 找资源的时候发现了这个社区，看了一圈帖子氛围挺好，就注册了。

平时主要折腾个人博客、笔记工具和一些效率小玩意儿。水平很菜，但很喜欢动手试。

请大家多多关照，希望以后也能贡献点有用的帖子。`,
    replies: [
      { by: '羡鱼', text: '欢迎欢迎，社区就是因为有愿意动手的人才有意思。', likes: ['半夏'] },
      { by: '小鹿', text: '欢迎～可以先去闲聊版块转转，大家都很随意。' },
      { by: '橘子汽水', text: '同运营岗，握爪。' },
    ],
  },
  {
    board: 'intro', author: '小鹿', daysAgo: 9, views: 530, likesBy: ['林深', '橘子汽水'],
    title: '萌新报到～视觉设计方向，来学点 Cloudflare',
    tags: ['新人', '设计'],
    content: `Hi，大家叫我小鹿就行，视觉传达在读，平时喜欢做界面和排版。

注册主要是想学学怎么用 Cloudflare Pages 放自己的作品集，顺便看看大家怎么做个人站点。代码水平一般，但审美在线（大概）。

如果大家对界面设计有疑问，也可以来问我，互相帮忙～`,
    replies: [
      { by: '阿澈', text: '欢迎！部署站点遇到问题直接发 Cloudflare 版块，很快有人回。' },
      { by: '林深', text: '审美在线太重要了，前端欢迎你。', likes: ['小鹿'] },
      { by: '小鹿', text: '@阿澈 好嘞，已经看了一圈帖子，周末就动手试。', quote: '阿澈' },
    ],
  },
  {
    board: 'frontend', author: '林深', daysAgo: 4, views: 1280, essence: true, likesBy: ['晚风', '阿澈', '木子', '云帆', '小鹿'],
    title: 'Astro 5 + Fuwari 主题二次开发踩坑记录',
    tags: ['Astro', 'Fuwari', '主题'],
    resource: {
      name: 'Fuwari 二次开发补丁包（含示例配置）',
      url: 'https://github.com/9llll/Xy-blog/releases/latest',
      mode: 'credits', cost: 5, downloads: 31,
      note: '包含文中提到的全部配置片段与样式补丁，适配 Astro 5 + Fuwari，兑换后可反复下载。',
      buyers: ['橘子汽水', '半夏', '小鹿'],
    },
    content: `给自己的资源站做了套新皮，基于 Astro 5 和 Fuwari 主题改的，记录几个踩过的坑，给后来人省点时间。

## 1. 三栏布局的写法
桌面端是典型的三列：左边分类导航，中间内容，右边资料卡。用 CSS Grid 一行搞定：

\`\`\`css
.layout {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr) 264px;
  gap: 1rem;
}
\`\`\`

注意中间那一列一定要写 **minmax(0, 1fr)**，否则内容里的长标题会把网格撑爆。

## 2. 主题色用 oklch
Fuwari 的配色都基于一个 hue 变量，换一个数字整站的气质就变了，深色模式只需要换亮度，非常好维护。

## 3. 图片占位
卡片图片较多时，先渲染渐变底色占位，图片加载完再淡入，列表的视觉抖动会少很多。

## 小结
Astro 的构建速度确实快，改一行热更新几乎无感。准备下一步把评论和搜索接一下，有同在做资源站的朋友欢迎交流。`,
    replies: [
      { by: '阿澈', text: 'minmax(0, 1fr) 这个坑我也踩过，长链接直接撑破布局。', likes: ['林深'] },
      { by: '晚风', text: 'oklch 换 hue 确实好玩，回头拿我博客试试。' },
      { by: '小鹿', text: '排版很干净！右边资料卡的渐变色和头像叠层处理得很舒服。', likes: ['林深'] },
      { by: '林深', text: '@小鹿 谢谢！参考了你的配色建议。', quote: '小鹿' },
      { by: '木子', text: '搜索和评论接上了吗？想看看方案。' },
    ],
  },
  {
    board: 'frontend', author: '晚风', daysAgo: 8, views: 860, likesBy: ['林深', '小鹿'],
    title: '2026 年了，还值得用的轻量 CSS 方案有哪些',
    tags: ['CSS', '方案'],
    content: `最近要把一个老后台重写，不想上重型框架，想听听大家现在写样式的主流选择：

- 原生 CSS + 变量，手写少量工具类
- Tailwind CSS
- UnoCSS
- 其他原子化或 CSS-in-JS

我的诉求很简单：包体积小、类名可读、团队新人容易上手。大家实际项目里都在用哪种？`,
    replies: [
      { by: '林深', text: '小项目原生 CSS 变量 + 少量工具类就够了，我现在连 Tailwind 都懒得装。' },
      { by: '阿澈', text: 'UnoCSS 按需生成，体积很友好，配置也灵活。', likes: ['晚风'] },
      { by: '小鹿', text: '设计还原多的项目我还是推荐 Tailwind，设计 token 对得很齐。' },
    ],
  },
  {
    board: 'frontend', author: '阿澈', daysAgo: 12, views: 700, likesBy: ['林深', '晚风', 'Kevin'],
    title: '用原生 JS 写 SPA 路由，其实没想象中那么难',
    tags: ['JavaScript', '路由'],
    content: `上个月用原生 JS 写了一个小站，没用任何框架，记录一下 History 路由的核心逻辑，其实二十行就能跑起来。

核心就三件事：
1. 拦截站内链接点击，用 \`history.pushState\` 改地址
2. 监听 \`popstate\` 处理后进退
3. 根据 \`location.pathname\` 渲染对应视图

\`\`\`js
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="/"]')
  if (!a || a.target === '_blank' || e.metaKey) return
  e.preventDefault()
  history.pushState(null, '', a.href)
  render(location.pathname)
})
\`\`\`

如果部署在 Cloudflare Pages，只要没有 404.html，未匹配的路径会自动回落到 index.html，服务端不用做任何配置。

当然复杂交互还是交给框架，但小站用原生真的轻快。`,
    replies: [
      { by: '林深', text: 'Pages 的 SPA 回落这点确实省心，之前还专门配 _redirects，后来发现不需要。' },
      { by: 'Kevin', text: '建议再补一个滚动位置恢复，不然后退体验会差一点。', likes: ['阿澈'] },
      { by: '阿澈', text: '@Kevin 对，我后来加了 scrollRestoration，好多了。', quote: 'Kevin' },
    ],
  },
  {
    board: 'backend', author: '云帆', daysAgo: 5, views: 1150, essence: true, likesBy: ['林深', '阿澈', 'Kevin', '晚风', '半夏'],
    title: 'D1 数据库本地开发和线上迁移的完整流程',
    tags: ['D1', 'SQLite', '开发'],
    resource: {
      name: 'D1 迁移命令速查表（Markdown）',
      url: 'https://github.com/9llll/CFbbs/blob/main/db/migrate-v1.5.sql',
      mode: 'direct', downloads: 46,
      note: '把文中用到的 wrangler 命令整理成一页速查表，无需登录、无需积分，点击即可下载。',
    },
    content: `最近几个小项目都用 D1，把本地开发和线上同步的流程整理了一下，照着做基本不会出错。

## 初始化
\`\`\`bash
wrangler d1 create my-db
wrangler d1 execute my-db --local --file=schema.sql
\`\`\`

## 分页查询
D1 的 SQL 就是 SQLite，分页用 LIMIT 和 OFFSET 即可，记得另外查一次总数：

\`\`\`sql
SELECT id, title, replies_count FROM threads ORDER BY created_at DESC LIMIT 12 OFFSET 0
\`\`\`

## 线上执行
\`\`\`bash
wrangler d1 execute my-db --remote --file=schema.sql
\`\`\`

## 几个注意点
- D1 单次查询最多返回 1000 行左右，列表务必分页
- 批量写入用 batch，比循环单条快很多
- 建表语句写成幂等的 CREATE TABLE IF NOT EXISTS，重复执行不慌
- 本地的 sqlite 文件在 .wrangler/state 目录下，删掉就是重置

目前用下来免费额度对中小站点完全够用。`,
    replies: [
      { by: '阿澈', text: 'batch 这点很关键，之前循环插入被限流了。', likes: ['云帆'] },
      { by: 'Kevin', text: '想问下本地数据能直接导到线上吗？' },
      { by: '云帆', text: '@Kevin 用 wrangler d1 export 导出 sql，再 --remote --file 执行就行。', quote: 'Kevin', likes: ['Kevin'] },
      { by: '晚风', text: '收藏了，回头照着迁一下我的旧数据。' },
    ],
  },
  {
    board: 'backend', author: '晚风', daysAgo: 10, views: 1420, likesBy: ['云帆', '阿澈', '木子', '橘子汽水'],
    title: '自建服务器迁移到 Serverless：成本从 60/月 降到 0',
    tags: ['服务器', '成本', '迁移'],
    resource: {
      name: 'Serverless 迁移检查清单（PDF）',
      url: 'https://github.com/9llll/CFbbs/releases/latest',
      mode: 'reply', downloads: 52,
      note: '从域名解析、环境变量到回滚预案共 18 项，回复本帖后即可获取下载链接。',
    },
    content: `之前博客和一个下载站放在一台 2C2G 的 VPS 上，每月 60 块，还要操心续费和备份。上个月索性全迁到了 Cloudflare 的免费套餐。

## 迁了什么
- 静态站点迁到 Pages，构建部署自动完成
- 评论和数据迁到 D1，免费额度对小站绰绰有余
- 定时任务交给 Cron Triggers
- 图片压缩后直接进仓库，不折腾对象存储

## 实际体验
访问速度比原来单线 VPS 稳，尤其是晚高峰。唯一要适应的是调试方式变了，本地用 wrangler 起服务，和线上环境基本一致。

## 代价
- 强依赖 Cloudflare，要有心理准备
- 国内访问速度看线路，这个见仁见智
- 免费额度虽香，但要有用量监控

总体算下来一年省 700 多，还不用半夜担心服务器宕机。`,
    replies: [
      { by: '云帆', text: '同路线，省下来的钱拿去续域名了。', likes: ['晚风'] },
      { by: '阿澈', text: '国内访问的话建议配个自定义域名，比 pages.dev 稳。' },
      { by: '橘子汽水', text: '下载站的大文件放哪？直接进仓库会不会太大？' },
      { by: '晚风', text: '@橘子汽水 大文件我走对象存储，小文件才进仓库，仓库别塞超过几百 MB。', quote: '橘子汽水' },
    ],
  },
  {
    board: 'backend', author: '木子', daysAgo: 15, views: 680, likesBy: ['云帆', '晚风'],
    title: 'Nginx 反代踩坑：WebSocket 频繁断开',
    tags: ['Nginx', 'WebSocket'],
    content: `帮朋友配一个反代，前端页面都正常，就是 WebSocket 连接隔几十秒就断一次，重连后又能用一会儿，非常规律。

后来抓包发现是 Nginx 默认的 proxy_read_timeout 只有 60 秒，空闲连接直接被掐了。在 location 里补了几行就好了：

\`\`\`nginx
proxy_http_version 1.1
proxy_set_header Upgrade $http_upgrade
proxy_set_header Connection "upgrade"
proxy_read_timeout 3600s
\`\`\`

记录一下，给后面遇到同样问题的朋友省点时间。如果还断，可以再检查一下上游服务自己的心跳配置。`,
    replies: [
      { by: '云帆', text: '经典问题，我一般还会顺手把 proxy_buffering 关掉。', likes: ['木子'] },
      { by: '林深', text: '收藏，之前也遇到过，以为是服务端 bug 排查了半天。' },
    ],
  },
  {
    board: 'cloudflare', author: '阿澈', daysAgo: 3, views: 1680, essence: true, likesBy: ['林深', '晚风', '云帆', '木子', 'Kevin', '羡鱼'],
    title: 'Pages Functions + D1 从零搭一个论坛，需要几步？',
    tags: ['Pages', 'D1', '教程'],
    content: `最近在折腾用 Cloudflare 全家桶搭一个轻论坛，不用买服务器，也不用管数据库运维。把整体思路写下来，给同样想动手的朋友参考。

## 技术选型
- **前端**：纯静态 HTML + CSS + 原生 JS，不需要构建
- **接口**：Pages Functions，放在仓库的 functions 目录，文件路径就是路由
- **数据**：D1，本质是 SQLite，绑定名叫 DB

## 目录大概长这样
\`\`\`
public/              静态页面和资源
functions/
  api/[[path]].js    所有 /api/* 请求
  feed.xml.js        RSS
db/schema.sql
wrangler.toml
\`\`\`

## 最关键的三件事
1. 在 wrangler.toml 里声明 D1 绑定和 pages_build_output_dir，本地和线上共用一份配置
2. 会话用 HttpOnly Cookie，数据库里只存 token 的哈希
3. 所有用户输入先转义再渲染，Markdown 自己写一个小的安全渲染器

## 部署
\`\`\`bash
wrangler pages deploy public --project-name 你的项目名
\`\`\`

后面有空把我写的几个接口细节也发出来，包括分页、点赞和楼中楼。`,
    replies: [
      { by: '云帆', text: '纯原生不构建这个思路好，改完直接推，省心。', likes: ['阿澈'] },
      { by: '林深', text: '蹲一个点赞去重的实现，之前一直没想好表怎么设计。' },
      { by: '阿澈', text: '@林深 就是一张 likes 表，用户 + 类型 + 目标 id 做联合主键，插之前查一下就行。', quote: '林深', likes: ['林深', '云帆'] },
      { by: '木子', text: 'Functions 的冷启动怎么样？体感上有延迟吗？' },
      { by: '阿澈', text: '@木子 免费版第一次请求可能要几百毫秒，之后基本无感。', quote: '木子' },
      { by: '羡鱼', text: '写得清楚，加精了，期待后续。', likes: ['阿澈'] },
    ],
  },
  {
    board: 'cloudflare', author: '云帆', daysAgo: 7, views: 1340, likesBy: ['阿澈', '晚风', '林深'],
    title: 'Workers 免费额度到底够不够用？实测一个月的数据',
    tags: ['Workers', '实测'],
    content: `站点挂在 Workers 上跑了一个月，把用量面板的数据记了一下，给纠结免费额度够不够的朋友一个参考。

## 我的用量
- 日均请求：约 2000 次
- 月请求总量：约 6 万次，免费额度是每天 10 万次
- CPU 时间：单次请求平均 3 毫秒左右，离上限还非常远

## 结论
对个人博客、小型论坛这个量级，免费额度基本用不完。真正需要注意的是 **D1 的读写行数**，如果列表接口每次都全表扫描，消耗会快很多，所以要老老实实建索引、做分页。

## 什么情况会超
- 图片或大文件直接走 Worker 代理（走 CDN 缓存可以缓解）
- 接口被爬虫高频刷（加个简单的限流或缓存）
- 循环里逐条查数据库（改成一次 JOIN 或 IN 查询）

如果你也在用，欢迎贴出自己的用量，大家一起参考。`,
    replies: [
      { by: '阿澈', text: '循环单条查询是最容易踩的，我一开始就是这么把额度吃掉的。', likes: ['云帆'] },
      { by: '晚风', text: '列表接口加个 Cache API 缓存 60 秒，基本就稳了。' },
      { by: '林深', text: '干货，收藏了。' },
    ],
  },
  {
    board: 'cloudflare', author: 'Kevin', daysAgo: 14, views: 2010, likesBy: ['阿澈', '云帆'],
    title: '优选 IP 现在还有用吗？聊聊国内访问的几种做法',
    tags: ['CDN', '优选'],
    content: `以前为了国内访问速度，很多人会用优选 IP 或者自选节点，这几年环境变了不少，想开个帖聊聊大家现在的做法。

我自己试过的几种：
1. 直接默认线路，访问稍慢但省心
2. 自定义域名 + 某些线路优化
3. 套一层第三方加速

体验下来其实差别没有想象中大，可能和地区运营商关系更大。想听听大家现在是怎么配的，尤其是移动和电信的差异。`,
    replies: [
      { by: '阿澈', text: '看地区，我这边电信直连还行，移动晚高峰会慢一些。' },
      { by: '云帆', text: '静态资源做好缓存比折腾线路收益更大。' },
      { by: 'Kevin', text: '@云帆 有道理，回源少了体验自然稳定。', quote: '云帆' },
    ],
  },
  {
    board: 'cloudflare', author: '小鹿', daysAgo: 20, views: 620, likesBy: ['阿澈', '云帆'],
    title: '用 Cloudflare Access 给后台加一层门禁，比想象中简单',
    tags: ['Access', '安全'],
    content: `给自己部署的后台管理页面加了一层保护，用的 Cloudflare Access，免费版支持 50 个用户，个人用足够了。

配置流程大概是：
1. 域名接入 Cloudflare
2. 在 Zero Trust 里新建一个 Self-hosted 应用，指向后台路径
3. 建一条策略，允许指定邮箱验证码登录
4. 保存，访问后台路径时就会先跳到验证页

整个过程十几分钟，代码一行没改。再也不用把后台地址藏在奇怪路径里了。`,
    replies: [
      { by: '阿澈', text: 'Access 是真的省事，还能和 GitHub 登录打通。', likes: ['小鹿'] },
      { by: '云帆', text: '注意保持一个应急通道，万一验证服务出问题不至于把自己锁在外面。' },
    ],
  },
  {
    board: 'typecho', author: '木子', daysAgo: 4, views: 980, likesBy: ['晚风', '羡鱼'],
    title: 'Joe 主题 2.0.14 升级后，付费阅读的兼容问题',
    tags: ['Joe', '付费阅读', '升级'],
    content: `昨天把站点的 Joe 主题升到了 2.0.14，升级后付费阅读那块显示有点问题：未付费的文章摘要后面多出了一段空白，移动端更明显。

排查下来是旧版插件里替换摘要的过滤钩子优先级和新版主题冲突了，调整一下优先级就好了：

\`\`\`php
add_filter('the_content', 'your_paywall_filter', 12)
\`\`\`

把优先级从默认的 10 改成 12，让它在主题处理之后执行，空白就消失了。

如果你们升级后也遇到类似现象，可以先检查一下钩子顺序。有遇到其他问题的也欢迎补充分享。`,
    replies: [
      { by: '晚风', text: '正打算升级，先收藏避坑。', likes: ['木子'] },
      { by: '羡鱼', text: '优先级冲突是升级时的老问题了，可以顺手把插件里所有钩子都过一遍。' },
      { by: '木子', text: '@羡鱼 确实，已经全部检查了一遍。', quote: '羡鱼' },
    ],
  },
  {
    board: 'typecho', author: '木子', daysAgo: 11, views: 1120, likesBy: ['林深', '橘子汽水', '云帆'],
    title: '分享一套自用的 Typecho 插件清单（持续更新）',
    tags: ['插件', '清单'],
    resource: {
      name: '自用 Typecho 插件合集（打包）',
      url: 'https://github.com/9llll/CFbbs/releases/latest',
      mode: 'reply', downloads: 38,
      note: '清单里全部插件的最新版压缩包，回复本帖后即可下载，解压密码见正文末尾。',
    },
    content: `玩 Typecho 这么多年，插件装装卸卸，最后留下来一直在用的其实就这几个，分享给有需要的人：

## 内容增强
- 代码高亮：主题自带就够用，没带的装一个轻量的
- 图片灯箱：点开大图，体验提升明显
- 文章目录：长文必备

## 功能向
- 付费阅读与付费下载：按需启用
- 下载链接检测：资源站必备，失效链接能及时提示
- 邮件通知：有人评论时提醒一下

## 维护向
- 数据库备份：定时导出，心里踏实
- 访问统计：不追求花哨，看个大概就行

原则就是能少装就少装，插件越多升级越头疼。大家有什么私藏的好插件，也欢迎补充。`,
    replies: [
      { by: '橘子汽水', text: '下载链接检测确实刚需，之前的资源失效了大半年才发现。' },
      { by: '羡鱼', text: '同感，插件贵精不贵多，装之前先想清楚是不是真的需要。', likes: ['木子'] },
      { by: '林深', text: '备份插件有推荐吗？我想自动传到对象存储。' },
    ],
  },
  {
    board: 'typecho', author: 'Kevin', daysAgo: 22, views: 760, likesBy: ['木子', '晚风'],
    title: '整理了一份主题数据库表结构，方便二次开发',
    tags: ['数据库', '二次开发'],
    content: `最近在做一个自己的主题，把数据库里常用的表结构整理了一遍，写在这里备查，也方便想二次开发的朋友。

核心就几张表：配置、文章、分类、标签、评论、用户、附件。更麻烦的是主题自带的业务表，比如订单、下载记录、链接分组这些，表名一般不统一，需要看具体主题的 install 文件。

我的建议是：
1. 先画一张 ER 图，搞清楚表之间的关联
2. 业务表统一用前缀，避免和核心表混淆
3. 新加字段先想好默认值，升级时不容易出事

如果大家有整理过自己主题的表结构，欢迎贴在回复里，互相参考。`,
    replies: [
      { by: '木子', text: '前缀统一这点太重要了，之前几个主题的表混在一起，排查起来要命。', likes: ['Kevin'] },
      { by: '晚风', text: '建议再加一条：给常用查询字段建索引，数据量上来后差别很明显。' },
    ],
  },
  {
    board: 'tools', author: '橘子汽水', daysAgo: 2, views: 880, likesBy: ['林深', '晚风', '小鹿', '半夏'],
    title: '推荐几个这两年一直在用的效率小工具',
    tags: ['效率', '软件'],
    resource: {
      name: '效率工具清单与配置备份',
      url: 'https://github.com/9llll/CFbbs/releases/latest',
      mode: 'direct', downloads: 64,
      note: '包含文中所有工具的官网地址、便携版说明与我的配置文件，所有人可直接下载。',
    },
    content: `不是广告，纯粹是用了两年以上、到现在还在每天打开的软件，按用途分类：

## 截图与贴图
**Snipaste**：截图、贴图到屏幕上，写教程或者对照资料时特别顺手，免费版就够用。

## 文本与剪贴板
**Ditto**：剪贴板历史，复制过的内容随时翻出来，支持搜索，Windows 上用了好多年。

## 快速启动
**PowerToys Run**：装完 PowerToys 自带的启动器，\`Alt + 空格\` 直接搜程序、文件，几乎替代了开始菜单。

## 文件搜索
**Everything**：本地文件秒搜，配合快捷键，找文件再也不用一层层点进去。

你们的常驻工具有哪些？欢迎补充，我最近还想找个好用的笔记软件。`,
    replies: [
      { by: '晚风', text: 'PowerToys 的窗口布局也很香，分屏一键搞定。', likes: ['橘子汽水'] },
      { by: '小鹿', text: '设计向补一个，压缩图片用 Squoosh 网页版就够，不用装软件。' },
      { by: '半夏', text: '笔记可以试试 Obsidian，本地 markdown 存着很安心。' },
      { by: '橘子汽水', text: '@半夏 一直想试 Obsidian，就是怕插件装太多又折腾半天。', quote: '半夏', likes: ['半夏'] },
    ],
  },
  {
    board: 'tools', author: '晚风', daysAgo: 13, views: 590, likesBy: ['橘子汽水'],
    title: 'Windows 右键菜单增强，哪家最不臃肿？',
    tags: ['Windows', '右键菜单'],
    content: `系统重装后想装个右键菜单工具，主要诉求：新建 Markdown 文件、复制文件路径、偶尔转换一下图片格式。

看了几个，有的功能很全但要装一堆服务，有的又太简陋。大家现在用的都是什么？最好是轻量、不弹广告，国产软件也能接受。`,
    replies: [
      { by: '橘子汽水', text: '一直用系统自带的，需要的功能用 PowerToys 补，装太多右键项反而更乱。', likes: ['晚风'] },
      { by: '林深', text: '同楼上，右键菜单越简洁越好。' },
    ],
  },
  {
    board: 'source', author: '羡鱼', daysAgo: 16, views: 1560, likesBy: ['林深', '晚风', '阿澈', '木子', 'Kevin', '橘子汽水', '云帆'],
    title: '整理了一份资源下载主题合集，持续更新（附选型建议）',
    tags: ['开源', '主题', '下载'],
    resource: {
      name: '资源下载主题合集（源码 + 选型对比表）',
      url: 'https://github.com/9llll/Xy-blog/releases/latest',
      mode: 'credits', cost: 10, downloads: 57,
      note: '含主题压缩包、三维度选型对比表与本地部署笔记，解压密码 xianyu，兑换一次永久可下载。',
      buyers: ['林深', '晚风', '阿澈', '木子', 'Kevin', '橘子汽水'],
    },
    content: `经常有朋友问资源站用什么主题好，干脆开个帖长期整理。先说我自己的选型原则：

1. **看维护频率**：作者还在更新的优先，不然升级 PHP 就是噩梦
2. **看功能必要性**：付费下载、下载限速、链接检测这些是不是刚需
3. **看性能**：主题自带一堆外部资源的，加载会很难看

## 目前整理到的类型
- **综合型**：功能全面，适合起步
- **轻量型**：只保留核心功能，适合做内容
- **资源下载型**：围绕下载链接、演示图和付费做设计

后续会把用过的主题逐一补上优缺点和适用场景。也欢迎大家在回复里推荐自己用过的，我整理到主楼里。

## 整理好的清单与下载
[hide]
- 主题合集仓库（持续更新）：https://github.com/9llll/Xy-blog
- 选型对比表：按维护频率、功能、性能三个维度打分
- 本地部署笔记：Pages + D1 一套跑通只要半小时

下载压缩包解压密码：\`xianyu\`
[/hide]`,
    replies: [
      { by: '木子', text: '补充一点：资源站一定要有失效链接反馈机制，不然维护成本很高。', likes: ['羡鱼'] },
      { by: '阿澈', text: '性能那块深有体会，有的主题首屏加载几十个外部请求。' },
      { by: '橘子汽水', text: '蹲一个更新，最近正想换主题。' },
    ],
  },
  {
    board: 'source', author: 'Kevin', daysAgo: 19, views: 690, likesBy: ['林深'],
    title: '用 Astro 重写了自己的博客，顺便开源了主题',
    tags: ['开源', '博客'],
    content: `之前的博客是好几年前用框架写的，依赖升级一次崩一次，索性用 Astro 整个重写了一遍，现在构建一次只要几秒，页面也是纯静态。

几个改动：
- 全部页面静态生成，文章用 Markdown 管理
- 深色模式纯 CSS 变量实现，不闪屏
- 评论换成了轻量的自托管方案

代码已经放到了自己的仓库里，等整理完文档就开源出来。想问问大家开源前会准备哪些东西？许可证、README、示例站点？还是直接仓库一放就行？`,
    replies: [
      { by: '林深', text: '至少要有 README 和截图，能让人一眼看懂长什么样、怎么跑起来。', likes: ['Kevin'] },
      { by: '阿澈', text: '许可证别忘了选，不然别人不敢用。' },
      { by: '木子', text: '期待开源，到时候一定来试用。' },
    ],
  },
  {
    board: 'docs', author: '林深', daysAgo: 6, views: 1450, essence: true, likesBy: ['晚风', '阿澈', '云帆', '木子'],
    title: '手把手：用 GitHub Actions 自动部署到 Cloudflare Pages',
    tags: ['GitHub Actions', 'Pages', '部署'],
    resource: {
      name: 'GitHub Actions 部署 workflow 模板',
      url: 'https://github.com/9llll/CFbbs/blob/main/.github/workflows/deploy.yml',
      mode: 'direct', downloads: 73,
      note: '复制即可用的最小 workflow，替换项目名与分支就能跑，直接下载。',
    },
    content: `代码托管在 GitHub，又想让每次推送自动上线，有两条路：Cloudflare 控制台直接连仓库，或者自己写 GitHub Actions。前者省事，后者灵活，这篇讲后者的最小配置。

## 第一步：准备两个密钥
在 Cloudflare 控制台创建一个 API Token（权限选 Pages 编辑），再拿到账号 ID。把它们存到 GitHub 仓库的 Secrets 里：\`CLOUDFLARE_API_TOKEN\` 和 \`CLOUDFLARE_ACCOUNT_ID\`。

## 第二步：写 workflow
\`\`\`yaml
name: Deploy
on:
  push:
    branches: [main]
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: cloudflare/wrangler-action@v3
        with:
          apiToken: \${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: \${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: pages deploy public --project-name cfbbs
\`\`\`

## 第三步：检查 wrangler 配置
项目根目录放好 \`wrangler.toml\`，写清 \`pages_build_output_dir\` 和 D1 绑定，Actions 里就不用重复配置绑定关系了。

推送一次代码，看到 Actions 绿了，站点也就更新了。首次部署后记得在 Cloudflare 控制台把 D1 绑定再核对一眼。`,
    replies: [
      { by: '云帆', text: 'wrangler-action 记得锁一下版本，之前用 latest 遇到过一次不兼容。', likes: ['林深'] },
      { by: '晚风', text: '如果同时用控制台连仓库和 Actions 部署会不会冲突？' },
      { by: '林深', text: '@晚风 会，二选一就行，不然两边互相覆盖。', quote: '晚风' },
      { by: '阿澈', text: '收藏，回头把现有的手动部署换成 Actions。', likes: ['林深'] },
    ],
  },
  {
    board: 'docs', author: '小鹿', daysAgo: 17, views: 540, likesBy: ['林深', '木子'],
    title: 'Markdown 写作规范：让排版稳定又好看',
    tags: ['Markdown', '写作'],
    content: `写东西久了发现，排版乱往往不是工具的问题，而是没有约定。分享几条我自己坚持的小习惯：

1. **标题只用两级**：正文里用二级和三级标题，结构最清晰
2. **段落之间空一行**：很多渲染器不空行就不换段
3. **列表前空一行**：否则可能被识别成段落的一部分
4. **代码块标语言**：高亮更好看，也方便别人复制
5. **引用用来放结论**：一段话里最想让人记住的，放进引用块

另外，中英文之间加空格、句子末尾统一用中文标点，观感会好很多。这些都不是硬性规定，但坚持下来，文章读起来确实更舒服。`,
    replies: [
      { by: '木子', text: '中英文之间加空格这条太真实了，排版强迫症福音。', likes: ['小鹿'] },
      { by: '林深', text: '第 3 条踩过，列表紧贴段落结果全乱了。' },
    ],
  },
  {
    board: 'help', author: '半夏', daysAgo: 0.4, views: 260,
    title: '求问：D1 查询超过 100 条记录要怎么分页才优雅？',
    tags: ['D1', '分页', '求助'],
    content: `在照着教程做一个列表页，数据一多就懵了。现在写的是：

\`\`\`sql
SELECT * FROM threads ORDER BY created_at DESC LIMIT 12 OFFSET 0
\`\`\`

想请教三个问题：
1. 总条数是不是每次都要单独 COUNT 一次？
2. OFFSET 很大时会不会很慢？
3. 有没有推荐的分页参数校验方式？

第一次用 D1，之前只写过一点点 MySQL，求大佬们指点。`,
    replies: [
      { by: '云帆', text: '1. 需要单独 count，但可以接受；2. 数据量大时 OFFSET 确实会慢，不过几千条内还好；3. page 取正整数，limit 设个上限比如 50。', likes: ['半夏', '林深'] },
      { by: '阿澈', text: '补充一下，前面查列表时别 SELECT *，把正文这种大字段排除掉，会快不少。', likes: ['半夏'] },
      { by: '云帆', text: '@阿澈 对，列表页只查标题和统计字段最省。', quote: '阿澈' },
    ],
  },
  {
    board: 'help', author: '林深', daysAgo: 9, views: 720, likesBy: ['半夏', '云帆'],
    title: '网站被恶意刷接口，Cloudflare 上怎么限流最省事？',
    tags: ['限流', '安全', '求助'],
    content: `昨晚接口突然多了很多奇怪的请求，像是脚本在批量试探登录，日志里 IP 换得很快。

现在临时把接口加了个人机验证，但体验不太好。想问下 Cloudflare 上有没有更合适的做法：
- WAF 的自定义规则？
- 限流规则？
- 还是在代码里自己计数？

预算有限，最好在免费额度内能解决，谢谢大家。`,
    replies: [
      { by: '阿澈', text: '免费计划有一条限流规则可以用，按路径 + IP 做阈值，够用。', likes: ['林深'] },
      { by: '云帆', text: '代码里也可以对登录失败做计数和延迟，双保险。' },
      { by: '林深', text: '@阿澈 @云帆 明白了，我去把限流规则配上，再给登录接口加个失败次数限制。', quote: '阿澈', likes: ['云帆'] },
    ],
  },
  {
    board: 'feedback', author: '半夏', daysAgo: 1.3, views: 380, likesBy: ['小鹿'],
    title: '手机上看两列卡片有点挤，建议小屏改成一列',
    tags: ['建议', '移动端'],
    content: `用手机刷帖子的时候发现卡片是两列排的，标题稍微长一点就换行成好几行，看着有点挤。

建议小屏直接一列，封面图缩小一点或者做成左右结构都行。纯个人感受，供参考。`,
    replies: [
      { by: '小鹿', text: '同感，小屏一列阅读节奏会舒服很多。', likes: ['半夏'] },
      { by: '羡鱼', text: '收到，已经排在这次迭代里了，感谢反馈。', likes: ['半夏', '小鹿'] },
    ],
  },
  {
    board: 'feedback', author: '小鹿', daysAgo: 21, views: 450, likesBy: ['林深'],
    title: '希望深色模式可以跟随系统自动切换',
    tags: ['建议', '深色模式'],
    content: `现在深色模式要手动点右上角的按钮切换，晚上忘了切会被亮瞎。

如果能默认跟随系统，再允许手动覆盖（记住选择），就完美了。`,
    replies: [
      { by: '羡鱼', text: '已经加上了：首次访问跟随系统，手动切换后会记住你的选择。', likes: ['小鹿'] },
      { by: '林深', text: '效率真高，赞。' },
    ],
  },
]

/* ------------------------------------------------------------------ */
/* 关注 / 收藏                                                         */
/* ------------------------------------------------------------------ */
// [关注者, 被关注者]
const follows = [
  ['林深', '羡鱼'],
  ['晚风', '林深'],
  ['阿澈', '云帆'],
  ['小鹿', '羡鱼'],
  ['半夏', '林深'],
  ['橘子汽水', '小鹿'],
  ['木子', '羡鱼'],
  ['羡鱼', '林深'],
  ['云帆', '阿澈'],
]
// [收藏者, 主题序号（与 threads 数组顺序一致，从 1 开始）]
const favorites = [
  ['林深', 1],
  ['林深', 9],
  ['林深', 15],
  ['晚风', 4],
  ['晚风', 12],
  ['阿澈', 15],
  ['半夏', 27],
  ['橘子汽水', 24],
  ['小鹿', 1],
  ['木子', 20],
]

/* ------------------------------------------------------------------ */
/* 站点设置 / 友情链接                                                  */
/* ------------------------------------------------------------------ */
const settingsRows = [
  ['site_name', '羡鱼社区'],
  ['site_tagline', '分享 · 交流 · 互助'],
  ['site_summary', '一个安静的技术交流社区，聊技术、分享资源、记录日常折腾。'],
  ['site_description', '羡鱼社区是一个围绕技术折腾、资源分享与日常交流的小而美的论坛，涵盖 Cloudflare、Typecho、前端开发、资源分享与互助问答。'],
  ['footer_text', '© 2026 羡鱼社区. All Rights Reserved.'],
  ['announcement', '欢迎来到羡鱼社区！发帖前请先阅读置顶的社区公约，友善交流、认真分享。'],
]
const friendLinks = [
  { name: '3x3 资源站', url: 'https://www.3x3.top/', description: '资源与工具分享站' },
  { name: 'Xy-blog', url: 'https://x.3x3.top/', description: 'Astro + Fuwari 资源下载博客' },
  { name: 'CFbbs 源码', url: 'https://github.com/9llll/CFbbs', description: '本项目开源仓库' },
]

/* ------------------------------------------------------------------ */
/* 积分 / 签到 / 通知预计算                                             */
/* ------------------------------------------------------------------ */
const DAY = 86400
const cstDayKey = (ts) => new Date((ts + 8 * 3600) * 1000).toISOString().slice(0, 10)
const mentionNames = (text) => {
  const found = []
  const re = /@([\u4e00-\u9fa5A-Za-z0-9_]{2,16})/g
  let m
  while ((m = re.exec(String(text || '')))) {
    if (!found.includes(m[1])) found.push(m[1])
  }
  return found
}
const snippetText = (text, max = 80) =>
  String(text || '')
    .replace(/\[hide(?:=[^\]]*)?\][\s\S]*?\[\/hide\]/gi, ' [隐藏内容] ')
    .replace(/[*`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

const creditMap = new Map(users.map((u) => [u.username, 0]))
const creditLogRows = []
const checkinRows = []
users.forEach((u, i) => {
  // 每位用户最近一次签到在 1–4 天前，连续 5–8 天（manually 不含今天，便于演示“今日签到”）
  const latestAgo = 1 + (i % 4)
  const len = 5 + (i % 4)
  for (let k = 1; k <= len; k++) {
    const ago = latestAgo + (len - k)
    const ts = NOW - ago * DAY
    const reward = 2 + Math.min(k - 1, 5)
    checkinRows.push({ username: u.username, day: cstDayKey(ts), streak: k, credits: reward, created_at: ts })
    creditLogRows.push({ username: u.username, delta: reward, reason: `每日签到（连续 ${k} 天）`, ts })
  }
})
const contentStat = new Map(users.map((u) => [u.username, { threads: 0, replies: 0, likes: 0 }]))
threads.forEach((t) => {
  const ts = contentStat.get(t.author)
  if (ts) {
    ts.threads += 1
    ts.likes += (t.likesBy || []).length
  }
  ;(t.replies || []).forEach((r) => {
    const rs = contentStat.get(r.by)
    if (rs) {
      rs.replies += 1
      rs.likes += (r.likes || []).length
    }
  })
})
users.forEach((u) => {
  const st = contentStat.get(u.username)
  if (st.threads) creditLogRows.push({ username: u.username, delta: st.threads * 5, reason: `发布主题 ×${st.threads}`, ts: NOW - 2 * DAY })
  if (st.replies) creditLogRows.push({ username: u.username, delta: st.replies, reason: `发表回复 ×${st.replies}`, ts: NOW - DAY })
  if (st.likes) creditLogRows.push({ username: u.username, delta: st.likes, reason: `内容获赞 ×${st.likes}`, ts: NOW - 43200 })
})

// 积分下载的兑换记录：买家扣分、作者得分（与 /resources/:id/download 接口的结算规则一致）
const resourceUnlockRows = []
threads.forEach((t, ti) => {
  const r = t.resource
  if (!r || r.mode !== 'credits') return
  const id = ti + 1
  const created = NOW - Math.round((t.daysAgo || 1) * 86400)
  ;(r.buyers || []).forEach((buyer, bi) => {
    if (!users.some((u) => u.username === buyer)) throw new Error('未知资源购买用户: ' + buyer)
    const ts = Math.min(NOW - 3600, created + (bi + 1) * 7200)
    resourceUnlockRows.push({ username: buyer, resourceId: id, credits: r.cost, ts })
    creditLogRows.push({ username: buyer, delta: -r.cost, reason: `下载资源：${r.name}`, ts })
    creditLogRows.push({ username: t.author, delta: r.cost, reason: `资源被下载：${r.name}`, ts })
  })
})
creditLogRows.forEach((l) => creditMap.set(l.username, creditMap.get(l.username) + l.delta))

/* ------------------------------------------------------------------ */
/* 生成 SQL                                                            */
/* ------------------------------------------------------------------ */
const q = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replaceAll("'", "''")}'`)
const int = (v) => String(Math.trunc(Number(v)))

const out = []
out.push('-- 本文件由 scripts/gen-seed.mjs 自动生成，请勿手工修改。')
out.push('-- 生成时间戳：' + NOW)
out.push('DELETE FROM notifications;')
out.push('DELETE FROM credit_logs;')
out.push('DELETE FROM checkins;')
out.push('DELETE FROM friend_links;')
out.push('DELETE FROM settings;')
out.push('DELETE FROM resource_unlocks;')
out.push('DELETE FROM resource_downloads;')
out.push('DELETE FROM thread_resources;')
out.push('DELETE FROM poll_votes;')
out.push('DELETE FROM poll_options;')
out.push('DELETE FROM polls;')
out.push('DELETE FROM favorites;')
out.push('DELETE FROM follows;')
out.push('DELETE FROM likes;')
out.push('DELETE FROM replies;')
out.push('DELETE FROM thread_tags;')
out.push('DELETE FROM threads;')
out.push('DELETE FROM boards;')
out.push('DELETE FROM sections;')
out.push('DELETE FROM sessions;')
out.push('DELETE FROM users;')
out.push("DELETE FROM sqlite_sequence WHERE name IN ('users','sections','boards','threads','replies','poll_options','poll_votes','notifications','credit_logs','friend_links','thread_resources','resource_downloads');")
out.push('')

const userId = new Map()
const boardId = new Map()
let sectionId = 0
let boardSeq = 0

out.push('-- 用户')
users.forEach((u, i) => {
  const id = i + 1
  userId.set(u.username, id)
  const created = NOW - (400 - i * 17) * 86400
  const seen = NOW - (i + 1) * 137
  out.push(
    `INSERT INTO users (id, username, password_hash, bio, signature, role, color, credits, created_at, last_seen_at) VALUES (${id}, ${q(u.username)}, ${q(hashPassword(u.password))}, ${q(u.bio)}, ${q(u.signature || '')}, ${q(u.role || 'user')}, ${q(u.color)}, ${int(creditMap.get(u.username) || 0)}, ${int(created)}, ${int(seen)});`
  )
})
out.push('')

out.push('-- 签到与积分流水')
checkinRows.forEach((c) => {
  out.push(`INSERT INTO checkins (user_id, day, streak, credits, created_at) VALUES (${userId.get(c.username)}, ${q(c.day)}, ${c.streak}, ${c.credits}, ${int(c.created_at)});`)
})
creditLogRows.forEach((l) => {
  out.push(`INSERT INTO credit_logs (user_id, delta, reason, created_at) VALUES (${userId.get(l.username)}, ${l.delta}, ${q(l.reason)}, ${int(l.ts)});`)
})
out.push('')

out.push('-- 分区与版块')
sections.forEach((sec, si) => {
  sectionId = si + 1
  const sCreated = 0
  out.push(`INSERT INTO sections (id, name, slug, color, sort) VALUES (${sectionId}, ${q(sec.name)}, ${q(sec.slug)}, ${q(sec.color)}, ${si + 1});`)
  sec.boards.forEach((b, bi) => {
    boardSeq += 1
    boardId.set(b.slug, boardSeq)
    out.push(
      `INSERT INTO boards (id, section_id, name, slug, description, icon, color, sort) VALUES (${boardSeq}, ${sectionId}, ${q(b.name)}, ${q(b.slug)}, ${q(b.desc)}, ${q(b.icon)}, ${q(b.color)}, ${bi + 1});`
    )
  })
})
out.push('')

out.push('-- 主题、标签、回复、点赞')
let replySeq = 0
let likeSeq = 0
let pollOptionSeq = 0
let pollVoteSeq = 0
const likeRows = []
const replyLikeRows = []
const notifRows = []
const stats = { threads: 0, replies: 0, likes: 0, polls: 0, pollVotes: 0, resources: 0 }

threads.forEach((t, ti) => {
  const id = ti + 1
  const bid = boardId.get(t.board)
  const uid = userId.get(t.author)
  if (!bid) throw new Error('未知版块: ' + t.board)
  if (!uid) throw new Error('未知用户: ' + t.author)
  const created = NOW - Math.round((t.daysAgo || 1) * 86400)
  const replies = t.replies || []
  const n = replies.length
  const span = NOW - created - 120
  const replyTimes = replies.map((_, i) => Math.min(NOW - 60 + i, created + Math.round((span * (i + 1)) / (n + 1))))
  const lastReply = n ? replyTimes[n - 1] : created
  const threadLikes = t.likesBy || []
  const tags = t.tags || []

  out.push(
    `INSERT INTO threads (id, board_id, user_id, title, content, cover, tags, is_pinned, is_essence, is_locked, views, likes, replies_count, created_at, last_reply_at) VALUES (${id}, ${bid}, ${uid}, ${q(t.title)}, ${q(t.content)}, NULL, ${q(JSON.stringify(tags))}, ${t.pinned ? 1 : 0}, ${t.essence ? 1 : 0}, ${t.locked ? 1 : 0}, ${int(t.views || 0)}, ${int(threadLikes.length)}, ${int(n)}, ${int(created)}, ${int(lastReply)});`
  )
  tags.forEach((tag) => out.push(`INSERT INTO thread_tags (thread_id, tag) VALUES (${id}, ${q(tag)});`))

  // 资源下载（可选）
  if (t.resource) {
    const r = t.resource
    if (!['direct', 'reply', 'credits'].includes(r.mode)) throw new Error('未知资源模式: ' + r.mode)
    if (r.mode === 'credits' && !(r.cost >= 1)) throw new Error('积分下载必须设置价格: ' + r.name)
    out.push(
      `INSERT INTO thread_resources (id, thread_id, user_id, name, url, mode, cost, note, downloads, created_at) VALUES (${id}, ${id}, ${uid}, ${q(r.name)}, ${q(r.url)}, ${q(r.mode)}, ${int(r.mode === 'credits' ? r.cost : 0)}, ${q(r.note || '')}, ${int(r.downloads || 0)}, ${int(created + 300)});`
    )
    stats.resources += 1
  }

  // 投票（可选）
  if (t.poll) {
    const optionIds = []
    out.push(`INSERT INTO polls (thread_id, is_multi, created_at) VALUES (${id}, ${t.poll.multi ? 1 : 0}, ${int(created)});`)
    t.poll.options.forEach((text, oi) => {
      pollOptionSeq += 1
      optionIds.push(pollOptionSeq)
      out.push(`INSERT INTO poll_options (id, thread_id, text, sort) VALUES (${pollOptionSeq}, ${id}, ${q(text)}, ${oi + 1});`)
    })
    const votes = t.poll.votes || {}
    let vi = 0
    Object.entries(votes).forEach(([uname, oi]) => {
      const vu = userId.get(uname)
      if (!vu) throw new Error('未知投票用户: ' + uname)
      if (optionIds[oi] === undefined) throw new Error('投票选项下标越界: ' + oi)
      pollVoteSeq += 1
      vi += 1
      out.push(
        `INSERT INTO poll_votes (id, thread_id, option_id, user_id, created_at) VALUES (${pollVoteSeq}, ${id}, ${optionIds[oi]}, ${vu}, ${int(created + 1800 * vi)});`
      )
      stats.pollVotes += 1
    })
    stats.polls += 1
  }

  threadLikes.forEach((uname) => {
    const lu = userId.get(uname)
    if (!lu) throw new Error('未知点赞用户: ' + uname)
    likeRows.push(`(${lu}, 'thread', ${id}, ${int(created + 3600)})`)
  })

  replies.forEach((r, ri) => {
    replySeq += 1
    const ru = userId.get(r.by)
    if (!ru) throw new Error('未知回复用户: ' + r.by)
    const rLikes = r.likes || []
    out.push(
      `INSERT INTO replies (id, thread_id, user_id, content, quote_username, likes, floor, created_at) VALUES (${replySeq}, ${id}, ${ru}, ${q(r.text)}, ${r.quote ? q(r.quote) : 'NULL'}, ${int(rLikes.length)}, ${ri + 1}, ${int(replyTimes[ri])});`
    )
    rLikes.forEach((uname) => {
      const lu = userId.get(uname)
      if (!lu) throw new Error('未知点赞用户: ' + uname)
      replyLikeRows.push(`(${lu}, 'reply', ${replySeq}, ${int(replyTimes[ri] + 1800)})`)
    })
    // 通知：回复主题作者；回复里 @ 到的其他用户
    if (r.by !== t.author) {
      notifRows.push({ user: t.author, actor: r.by, type: 'reply', threadId: id, replyId: replySeq, content: snippetText(r.text), createdAt: replyTimes[ri] })
    }
    mentionNames(r.text).forEach((mn) => {
      if (mn === r.by || mn === t.author || !userId.has(mn)) return
      notifRows.push({ user: mn, actor: r.by, type: 'mention', threadId: id, replyId: replySeq, content: snippetText(r.text), createdAt: replyTimes[ri] })
    })
  })

  stats.threads += 1
  stats.replies += n
  stats.likes += threadLikes.length + replies.reduce((a, r) => a + (r.likes || []).length, 0)
})

out.push('')
out.push('-- 点赞记录')
const allLikes = [...likeRows, ...replyLikeRows]
for (let i = 0; i < allLikes.length; i += 40) {
  out.push(`INSERT OR IGNORE INTO likes (user_id, target_type, target_id, created_at) VALUES ${allLikes.slice(i, i + 40).join(', ')};`)
}
out.push('')

out.push('-- 积分下载解锁记录')
resourceUnlockRows.forEach((u) => {
  out.push(`INSERT INTO resource_unlocks (resource_id, user_id, credits, created_at) VALUES (${u.resourceId}, ${userId.get(u.username)}, ${u.credits}, ${int(u.ts)});`)
})

out.push('-- 关注与收藏')
follows.forEach(([a, b], i) => {
  const fa = userId.get(a)
  const fb = userId.get(b)
  if (!fa || !fb) throw new Error('未知关注用户: ' + a + ' / ' + b)
  const ts = NOW - (60 - i) * 3600
  out.push(`INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (${fa}, ${fb}, ${int(ts)});`)
  notifRows.push({ user: b, actor: a, type: 'follow', threadId: null, replyId: null, content: '', createdAt: ts })
})
favorites.forEach(([a, tid], i) => {
  const fu = userId.get(a)
  if (!fu) throw new Error('未知收藏用户: ' + a)
  if (tid < 1 || tid > threads.length) throw new Error('收藏主题序号越界: ' + tid)
  out.push(`INSERT OR IGNORE INTO favorites (user_id, thread_id, created_at) VALUES (${fu}, ${tid}, ${int(NOW - (40 - i) * 1800)});`)
})
out.push('')

out.push('-- 站内通知（3 天前的标为已读）')
notifRows.forEach((n) => {
  if (!userId.has(n.user) || !userId.has(n.actor)) throw new Error('未知通知用户: ' + n.user + ' / ' + n.actor)
  const read = n.createdAt < NOW - 3 * 86400 ? 1 : 0
  out.push(
    `INSERT INTO notifications (user_id, actor_id, type, thread_id, reply_id, content, is_read, created_at) VALUES (${userId.get(n.user)}, ${userId.get(n.actor)}, ${q(n.type)}, ${n.threadId === null ? 'NULL' : int(n.threadId)}, ${n.replyId === null ? 'NULL' : int(n.replyId)}, ${q(n.content)}, ${read}, ${int(n.createdAt)});`
  )
})
out.push('')

out.push('-- 站点设置与友情链接')
settingsRows.forEach(([key, value]) => {
  out.push(`INSERT INTO settings (key, value) VALUES (${q(key)}, ${q(value)});`)
})
friendLinks.forEach((l, i) => {
  out.push(`INSERT INTO friend_links (id, name, url, description, sort, created_at) VALUES (${i + 1}, ${q(l.name)}, ${q(l.url)}, ${q(l.description)}, ${i + 1}, ${int(NOW - (20 - i) * 86400)});`)
})
out.push('')

writeFileSync(join(ROOT, 'db', 'seed.sql'), out.join('\n') + '\n', 'utf8')

const kb = (Buffer.byteLength(out.join('\n')) / 1024).toFixed(1)
console.log(`seed.sql 已生成：${stats.threads} 主题 / ${stats.replies} 回复 / ${allLikes.length} 点赞 / ${stats.polls} 投票（${stats.pollVotes} 票） / ${follows.length} 关注 / ${favorites.length} 收藏 / ${checkinRows.length} 签到 / ${creditLogRows.length} 积分流水 / ${notifRows.length} 通知 / ${friendLinks.length} 友链 / ${stats.resources} 资源（${resourceUnlockRows.length} 次积分兑换） / ${kb} KB`)
console.log(`管理员账号：羡鱼 / ${ADMIN_PASSWORD}`)
console.log(`演示用户密码：${DEMO_PASSWORD}（${users.filter((u) => u.role !== 'admin').map((u) => u.username).join('、')}）`)
