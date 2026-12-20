# 羡鱼社区 · CFbbs

一个部署在 **Cloudflare Pages + D1 + R2** 上的轻量论坛。前端是无构建的纯静态 SPA，后端是 Pages Functions（单一路由），文本与结构化数据存放在 D1（SQLite），用户上传的文件（头像等）存放在 R2 对象存储，D1 只保存短对象 key。界面布局参考 [www.3x3.top](https://www.3x3.top/) 的 Fuwari 风格：悬浮圆角导航栏、三栏布局（分区导航 / 主题卡片流 / 个人信息栏）、蓝白配色并支持深色模式。

- 线上地址：<https://cfbbs-ada.pages.dev>
- 当前版本：**v1.9**（首页视觉降噪：统一蓝白基调，降低封面与侧栏的色彩噪音）
- 源码仓库：<https://github.com/9llll/CFbbs>
- Cloudflare Pages 项目：`cfbbs`（生产分支 `main`）
- D1 数据库：`cfbbs-db`（绑定名 `DB`，区域 APAC）
- R2 存储桶：`cfbbs-files`（绑定名 `FILES`，存放头像等用户上传文件）

## 功能

**浏览**
- 首页主题流：最新 / 热门 / 精华三种排序，分页；支持**卡片视图 / 列表视图**一键切换（偏好保存在浏览器本地）；卡片封面为程序按版块配色生成的低饱和浅色图案（可选填写自定义封面 URL）
- 左侧「社区分区」：4 个分区、13 个版块，带主题数量；支持按分区 / 版块 / 标签筛选
- 右侧栏：站点资料卡（主题 / 会员 / 回复统计，读取后台站点设置）、每日签到卡（我的积分 / 连续签到天数 / 一键签到，未登录时提示登录签到）、快捷入口（最新 / 热门 / 发帖 / 我的）、热门标签（可展开）、主题页显示作者卡 + 热门主题
- 站点公告条（后台配置，留空则不显示，展示在内容区顶部）、页脚友情链接（后台维护，带 `/` 分隔）与自定义版权文案；导航栏品牌名、页面标题后缀、RSS 标题均跟随站点名称
- 导航栏铃铛入口：登录后显示未读通知数角标（超过 99 显示 `99+`），账号下拉菜单与移动端抽屉同步展示未读与积分
- 主题详情：分层清晰的阅读版式——头部（状态徽章、标题、作者 × 发布时间 ×「已编辑」、右侧浏览 / 回复 / 点赞统计）、正文、资源卡片、投票、标签、签名档、操作行（主操作点赞 / 收藏 / 回复，次要链接复制链接 / 编辑 / 删除，管理员操作条弱化为虚线浅底条），回复区卡片化与右栏作者卡同步整理；Markdown 渲染（标题、列表、表格、引用、代码块 + 复制按钮、图片、链接、@提及、`[hide]…[/hide]` 回复可见区块）
- 回复楼层（#1、#2…）、引用回复、回复点赞、楼主标识、管理员标识、作者签名档
- **投票帖**：发帖时可附加投票（2–8 个选项，支持单选 / 多选，选项去重、每项 ≤ 40 字）；主题页展示投票卡片、票数进度条与参与人数，登录用户可投票 / 改投 / 覆盖多选（已锁定主题不可投票）；列表项带「投票」标记
- **回复可见**：发帖编辑器一键插入 `[hide]…[/hide]`；服务端对未解锁访客将区块替换为占位标记（响应中绝不包含隐藏原文），作者、管理员与已回复该主题的用户可见；回复后自动解锁
- **收藏与关注**：主题页收藏 / 取消收藏，导航账号菜单与抽屉入口进入「我的收藏」（卡片 / 列表视图切换、分页）；用户主页可关注 / 取消关注，显示粉丝与关注数、签名档与封禁状态
- **个人设置**（`/settings`）：上传 / 移除头像（v1.7），修改个人简介（≤ 120 字）与签名档（≤ 80 字，展示于主题正文底部、回复与用户主页）
- 回复编辑器支持表情选择器（40 个常用表情一键插入），编辑 / 预览工具条内含「回复可见」按钮
- 全局搜索（标题 + 正文）、用户主页（资料、主题、最近回复）
- RSS（`/feed.xml`）、站点地图（`/sitemap.xml`）、`robots.txt`，页面标题随路由变化

**积分与通知（v1.4）**
- **每日签到**：每日一次（按北京时间自然日），连续签到奖励递增：第 1 天 +2、第 2 天 +3……第 5 天 +6，第 6 天起每次 +7；断签后从 +2 重新开始。重复签到返回 409
- **积分获取**：发布主题 +5、发表回复 +1、主题 / 回复被他人点赞 +1（取消点赞不扣回，自己给自己点赞不奖励）；每次变动写入积分流水
- **积分中心**（`/credits`）：当前积分、积分排名、连续签到 / 累计签到天数与一键签到按钮、积分明细（分页，12 条 / 页）、积分排行 Top 10（高亮自己）、积分规则说明
- **通知中心**（`/notifications`）：站内通知列表（回复 / 提及 / 关注三类，带未读标记与未读高亮）、单条点击即标为已读并跳转到对应主题回复或用户主页、「全部标为已读」、分页；未读数为 0 时导航铃铛角标自动隐藏
- **通知触发**：回复他人主题 → 通知楼主（`reply`）；回复或发帖正文中 `@用户名` → 通知被提及的用户（`mention`，同一回复中已收到楼主回复通知的人不重复提醒，提及自己不发通知）；关注用户 → 通知被关注者（`follow`）。通知摘要会先将 `[hide]…[/hide]` 区块替换为 `[隐藏内容]`，不会泄露隐藏正文
- 积分与通知随内容级联清理：删除主题 / 回复时同步删除相关通知；删除用户时清理其积分流水、签到记录与全部相关通知；积分余额与流水在「我的」各处实时同步（`/auth/me`、登录、注册、资料修改均返回 `credits` / `unread` / `checked_in_today` / `checkin_streak`）

**资源下载（v1.5）**
- 发帖时在「高级选项：附加资源下载」中可为主题附加 1 个资源：资源名称（≤ 60 字）、下载地址（需为 `http(s)://`）、下载方式三选一、资源说明（选填，≤ 100 字）；发布后可由作者或管理员随时编辑（见下）
- **直接下载**：所有访客（含未登录游客）点击即可获取下载地址，不扣积分、无需登录
- **积分下载**：价格 1–999 积分；买家首次下载时扣除积分并全部转给作者（买家记流水「下载资源：资源名」、作者记流水「资源被下载：资源名」），兑换后永久可重复下载且不再扣分；余额不足时提示还差多少积分并引导去签到赚积分
- **回复下载**：登录并回复本帖后解锁下载链接；删除回复后重新锁定
- 作者本人与管理员始终免费下载；主题详情接口在未解锁时**不返回下载地址**，下载地址统一由 `POST /api/resources/:id/download` 校验后下发，并累计下载次数
- 主题卡片 / 列表视图显示资源标记（`资源 · 直接下载` / `资源 · N 积分` / `资源 · 回复下载`）；主题页展示资源卡片（图标色条 + 标题 / 下载方式与价格 / 资源名 / 说明 / 状态说明，右侧为操作按钮与下载次数；按钮：立即下载 / 已兑换 · 立即下载 / 支付 N 积分下载 / 回复后下载 / 登录后 xx / 去签到赚积分）；回复下载未解锁时回复编辑器给出提示
- 级联清理：删除主题（含后台批量删除）或删除用户时同步清理其资源、解锁记录与下载记录；删除资源主题不影响双方已产生的积分流水

**首页视觉降噪（v1.9）**
- 封面改为低饱和版块色浅底 + 单色图标，去掉高饱和渐变与封面上的重复版块 / 分区文字；自定义封面图保持原样
- 列表视图：状态标记（置顶 / 精华 / 锁定）从封面移入标题行前，改为浅色小标签；元信息收敛为「作者 · 版块（色点 + 文字） · 标记 · 日期 · 数据」；缩略封面缩小并弱化
- 卡片视图：边框与标题字重更轻，版块名由彩色底标签改为「色点 + 文字」；置顶 / 精华角标改为浅底彩色字
- 投票 / 资源标记统一为描边弱标签，不再使用多种彩色底
- 左侧分区：仅保留分区级色点，子版块去掉彩色圆点并降低字重，计数弱化；信息流排序改为浅底文字页签
- 右侧栏：移除与顶部导航重复的「快捷入口」卡片；个人卡横幅改为浅色渐变（作者卡保留作者色相）、签到卡统计去底色、积分流水与排行入口保留
- 覆盖浅色 / 深色主题、桌面与移动端

**文件存储（v1.8）**
- 用户上传文件统一放到 R2 对象存储（`wrangler.toml` 中 `FILES → cfbbs-files`），D1 的 `users.avatar` 只保存短对象 key（`avatars/{userId}/{随机串}.{ext}`），不再把 base64 图片写进数据库
- 头像读取接口 `GET /api/users/:username/avatar` 直接从 R2 返回二进制（带 ETag 与强缓存头）；更换头像 / 移除头像 / 删除用户时同步删除旧 R2 对象，避免产生孤儿文件
- 历史 data URL 头像保持兼容（读取时自动解码）；管理员可调用 `POST /api/admin/storage/migrate-avatars` 一次性把遗留的 data URL 头像转存到 R2 并清空 D1 中的大字段
- 若部署环境未绑定 `FILES`（例如尚未创建 R2 桶），上传会自动回退为旧的 D1 data URL 方式（响应 `storage: 'd1'`），功能不中断

**头像与版块管理（v1.7）**
- **头像上传**：个人设置页选择 JPG / PNG / WebP 图片（原图 ≤ 5MB），浏览器自动居中裁成 256×256 并压缩为 WebP（不支持时退回 JPEG）后提交；服务端再校验 data URL 格式、真实文件头与 ≤ 300KB 体积，随后把二进制写入 R2，`users.avatar` 仅记录对象 key（未绑定 R2 时回退为 D1 data URL）
- 头像接口 `GET /api/users/:username/avatar?v=<版本>` 返回真实图片与强缓存头（上传 / 移除都会让 `avatar_ver` 自增使旧地址失效）；所有用户对象（主题列表、主题详情、回复、用户主页、通知、积分排行、后台列表、导航与抽屉）统一返回 `avatar` 地址，未上传时回退为用户名首字彩色头像
- 可一键移除头像恢复首字头像；删除用户时同步清理其 R2 头像对象
- **版块管理**（`/admin?tab=boards`）：新增后台「版块管理」模块，按分区卡片展示全部版块（图标、名称、标识、说明、主题数、排序），支持新建 / 编辑 / 删除**分区**（名称 ≤ 20 字、标识 2–30 位小写字母数字连字符、主题色、排序）与**版块**（所属分区、名称、标识、说明 ≤ 80 字、图标、主题色、排序），版块可跨分区移动
- 校验：名称必填、标识格式与唯一性（冲突 409）、颜色需为 `#RRGGBB`、排序 0–9999、图标白名单校验、版块所属分区必须存在；所有接口仅管理员可用（未登录 401、普通用户 403）
- 删除保护：有主题的版块、含版块的分区均不可删除（返回 400 并提示数量），避免误删内容
- 保存后 `/api/meta` 立即同步：前台左侧导航、首页筛选、发帖页版块选择、编辑页只读版块同步更新，无需重新部署

**主题编辑（v1.6）**
- 主题发布后，作者本人与管理员可进入 `/t/:id/edit` 再次编辑：标题（4–80 字）、正文（Markdown，≤ 20000 字）、标签（≤ 5 个）、封面链接，以及附加资源（可修改名称 / 下载地址 / 下载方式 / 价格 / 说明，原本没有资源的主题也可在编辑时新增资源）
- 资源下载地址在编辑页不回显；留空提交表示保持原地址不变，填写新的 `http(s)://` 地址则替换。暂不支持移除已附加的资源（可改为「直接下载」）
- 权限与限制：非作者 / 非管理员 403；主题被管理员锁定后仅管理员可编辑；作者不可修改置顶 / 精华 / 锁定标识，管理员可在编辑主题的同时切换这些标识；所在版块与已发布的投票不支持修改（编辑页以只读方式展示并提示）
- 编辑不重复奖励积分、不写入积分流水、不重新发送 `@` 提及通知；首次编辑起记录 `edited_at`（阅读页作者行显示「已编辑」，仅管理员调整标识不计入编辑时间）
- 已被积分兑换的资源在作者改价或改为其他下载方式后，已兑换买家仍可免费重复下载；未兑换访客按最新价格与方式处理
- 阅读页与编辑页在浅色 / 深色、桌面 / 移动端均做了信息层级与间距适配（左侧分区按组分隔、版块列表缩进弱化）

**账号与发帖**
- 注册 / 登录 / 退出，HttpOnly + SameSite=Lax 会话 Cookie（30 天），PBKDF2-SHA256（100000 次迭代）密码哈希
- 发布主题：选择版块、标题（4–80 字）、正文（Markdown，支持编辑 / 预览切换、插入回复可见区块）、标签（最多 5 个）、可选封面链接、可选投票（单选 / 多选）、可选资源下载（直接 / 积分 / 回复下载）；发布后可进入 `/t/:id/edit` 再次编辑（见「主题编辑」）
- 个人设置：上传 / 移除头像，修改个人简介与签名档
- 删除自己的主题 / 回复（管理员可删任意内容）；管理员可置顶、加精、锁定主题

**管理后台（`/admin`，仅管理员）**
- 顶部导航的账号下拉菜单在管理员登录时会出现「管理后台」入口；未登录访问会跳转登录，普通用户访问返回无权限页面，所有 `/api/admin/*` 接口服务端二次校验角色
- 独立后台布局：隐藏前台分区与右侧栏，使用专属侧边导航（站点概览 / 主题管理 / 回复管理 / 用户管理 / 版块管理 / 站点设置，带内容数量）与内容区，移动端自动折叠为横向标签条
- **站点概览**：七项实时统计（主题 / 回复 / 用户 / 管理员 / 封禁用户 / 点赞 / 篇均回复，含今日新增，按北京时间）、近 7 天发帖与回复柱状趋势、内容状态卡片（置顶 / 精华 / 锁定 / 零回复，可点击直达对应筛选列表）、最新主题、最新回复与新注册用户
- **主题管理**：按状态筛选（全部 / 置顶 / 精华 / 锁定 / 零回复，带数量）、按标题或作者搜索、分页；行内可一键置顶 / 加精 / 锁定 / 删除；勾选多篇后可在批量栏批量置顶、加精、锁定（按钮会根据所选主题状态在「置顶 / 取消置顶」等之间切换）或批量删除（级联清理回复、标签与点赞）
- **回复管理**：全部回复列表（内容摘要、所属主题与楼层、作者、点赞数、时间），支持按回复内容、主题标题或用户名搜索、分页，可跳转原帖或直接删除（删除后自动重排楼层并校正回复数）
- **用户管理（含小黑屋）**：按状态筛选（全部 / 管理员 / 普通用户 / 已封禁，带数量）、按用户名搜索、分页；可设为管理员 / 取消管理员（不能取消自己的身份，且始终保留至少一名管理员）、重置用户密码（自动生成 10 位随机密码或手动填写，保存后立即清空该用户全部会话）、**封禁 / 解除封禁**（可选 1 / 3 / 7 / 30 天或永久，填写原因；封禁立即清空该用户全部会话，旧会话与登录均被拒绝并返回封禁原因，用户主页显示封禁横幅；不能封禁管理员或自己）、删除用户（同时清理其全部主题、回复、点赞、收藏、关注、投票、积分流水、签到、通知与会话，并重排受影响主题的回复楼层）
- **版块管理**（`/admin?tab=boards`，v1.7）：分区与版块的新增 / 编辑 / 删除，支持图标与主题色选择、排序、跨分区移动；有内容的版块与含版块的分区禁止删除，保存后前台即时生效
- **站点设置**（`/admin?tab=settings`，v1.4）：集中配置 6 项站点信息——站点名称（≤ 20 字，必填）、站点标语（≤ 30 字）、站点简介（≤ 60 字，右栏资料卡）、页脚版权（≤ 120 字）、全站公告（≤ 200 字，留空不显示）、SEO 描述（≤ 160 字，写入 `meta description` 与 RSS），带实时字数统计，保存后前台立即生效（导航品牌、标题、公告条、页脚、RSS 同步更新）
- **友情链接管理**：在站点设置页新增 / 编辑 / 删除页脚友链（名称 ≤ 20 字必填、地址需为 `http(s)://`、描述 ≤ 60 字、排序 0–9999，留空自动排到最后），保存后页脚立即更新

**安全**
- 所有 SQL 使用参数绑定；LIKE 查询转义通配符
- 输出统一 HTML 转义；Markdown 使用自研安全渲染器（先转义再加白名单标签，不透传原始 HTML，链接仅允许 `http(s)://` 与站内 `/` 路径）
- 写操作校验同源 `Origin`，跨站请求返回 403
- 会话令牌只存 SHA-256 摘要，Cookie 在 HTTPS 下自动带 `Secure`

## 默认账号（首次部署时由 `db/seed.sql` 写入）

| 用户名 | 角色 | 密码 |
| --- | --- | --- |
| `羡鱼` | 管理员 | `admin123456` |
| `林深`、`晚风`、`阿澈`、`橘子汽水`、`木子`、`Kevin`、`小鹿`、`云帆`、`半夏` | 普通用户 | `demo1234` |

> 正式使用前请务必修改管理员密码，并视情况删除或重置演示账号：
>
> ```bash
> # 线上库（默认）；加 --local 则修改本地库
> node scripts/set-password.mjs 羡鱼 你的新密码
> ```
>
> 修改密码后会同时清空该账号的全部登录会话。也可以重新生成种子数据时用环境变量 `SEED_ADMIN_PASSWORD` / `SEED_DEMO_PASSWORD` 指定密码（`npm run seed:gen`）。

## 目录结构

```
cfbbs/
├─ public/                     # 静态资源（Pages 的构建输出目录）
│  ├─ index.html               # 应用外壳：导航栏、三栏骨架、主题预加载脚本
│  ├─ favicon.svg
│  └─ assets/
│     ├─ style.css             # 全部样式（oklch 变量、浅色 / 深色主题、响应式）
│     ├─ app.js                # 路由（History API）、全局事件委托、各交互逻辑
│     ├─ views.js              # 各页面渲染函数（首页 / 主题 / 发帖 / 登录 / 搜索 / 用户主页…）
│     ├─ markdown.js           # 安全的 Markdown 渲染器
│     ├─ icons.js              # 内联 SVG 图标集
│     ├─ util.js / api.js / store.js
├─ functions/                  # Cloudflare Pages Functions
│  ├─ api/[[path]].js          # 论坛 API 单一路由
│  ├─ _lib/{http,auth,util,storage}.js # Cookie / 会话 / 密码哈希 / 校验查询 / R2 对象存储辅助
│  ├─ feed.xml.js              # RSS
│  ├─ sitemap.xml.js           # 站点地图
│  └─ robots.txt.js
├─ db/
│  ├─ schema.sql               # 表结构（幂等，可重复执行）
│  ├─ migrate-v1.3.sql         # 升级到 v1.3 的增量迁移（投票、回复可见、收藏关注、签名档、封禁）
│  ├─ migrate-v1.4.sql         # 升级到 v1.4 的增量迁移（积分、签到、通知、站点设置、友情链接）
│  ├─ migrate-v1.5.sql         # 升级到 v1.5 的增量迁移（资源下载、积分解锁、下载记录）
│  ├─ migrate-v1.6.sql         # 升级到 v1.6 的增量迁移（主题最后编辑时间 edited_at）
│  ├─ migrate-v1.7.sql         # 升级到 v1.7 的增量迁移（用户头像 avatar / avatar_ver）
│  └─ seed.sql                 # 演示数据（先 DELETE 再 INSERT，可重复执行）
├─ scripts/
│  ├─ gen-seed.mjs             # 生成 db/seed.sql
│  ├─ smoke-test.mjs           # 接口冒烟测试（380 项）
│  └─ set-password.mjs         # 重置账号密码
├─ wrangler.toml               # Pages 配置 + D1 / R2 绑定
└─ .github/workflows/deploy.yml# 可选：push 即自动部署
```

## 数据表

`users`（含 `signature`、`banned_until`、`ban_reason`、`credits`、`avatar` 头像 R2 对象 key（兼容旧 data URL）与 `avatar_ver` 版本号）、`sections`、`boards`、`threads`（含 `edited_at` 最后编辑时间）、`thread_tags`、`replies`、`likes`、`sessions`、`favorites`、`follows`、`polls`、`poll_options`、`poll_votes`、`checkins`（每日签到，主键 `(user_id, day)` 保证每天一次）、`credit_logs`（积分流水）、`notifications`（站内通知）、`settings`（站点设置键值对）、`friend_links`（友情链接）、`thread_resources`（主题资源下载，`mode` 为 `direct` / `credits` / `reply`，`thread_id` 唯一）、`resource_unlocks`（积分下载解锁记录，主键 `(resource_id, user_id)`）、`resource_downloads`（资源下载记录，`user_id = 0` 表示游客），索引与约束见 `db/schema.sql`。

## 本地开发

需要 Node.js ≥ 18 与 Cloudflare 账号（`npx wrangler login` 一次即可）。

```bash
# 1. 初始化本地 D1（schema + 演示数据）
npm run db:local

# 2. 启动本地开发服务器（静态资源 + Functions + 本地 D1）
npm run dev
# 打开 http://127.0.0.1:8788

# 3. 可选：接口冒烟测试（会写入测试账号 / 主题，测试后可用 db:local 重置本地库）
node scripts/smoke-test.mjs
```

> 本地数据保存在项目根目录的 `.wrangler/state`（已在 `.gitignore` 中忽略）。

## 部署

```bash
# 从旧版本升级：先按顺序执行增量迁移（新库可跳过，schema.sql 已包含全部结构）
npx wrangler d1 execute cfbbs-db --remote --file=db/migrate-v1.3.sql
npx wrangler d1 execute cfbbs-db --remote --file=db/migrate-v1.4.sql
npx wrangler d1 execute cfbbs-db --remote --file=db/migrate-v1.5.sql
npx wrangler d1 execute cfbbs-db --remote --file=db/migrate-v1.6.sql
npx wrangler d1 execute cfbbs-db --remote --file=db/migrate-v1.7.sql

# 首次部署前创建 R2 存储桶（已存在可跳过）
npx wrangler r2 bucket create cfbbs-files

# 1. 初始化线上 D1（首次或需要重置数据时执行；会清空并重建演示数据）
npm run db:remote

# 2. 部署到 Cloudflare Pages（项目 cfbbs，生产分支 main）
npm run deploy
```

`wrangler.toml` 已声明 D1 绑定（`DB → cfbbs-db`）与 R2 绑定（`FILES → cfbbs-files`），部署时会自动生效；若在 Cloudflare 控制台新建了同名项目，请确认 Pages 项目的生产分支为 `main`，并保留 `wrangler.toml` 中的绑定。

**自动部署（可选）**：仓库已带 `.github/workflows/deploy.yml`。在 GitHub 仓库 `Settings → Secrets and variables → Actions` 添加 `CLOUDFLARE_API_TOKEN`（权限 Cloudflare Pages: Edit）与 `CLOUDFLARE_ACCOUNT_ID` 后，push 到 `main` 即自动部署。

**绑定自定义域名**：Cloudflare 控制台 → Workers & Pages → `cfbbs` → Custom domains 添加域名并完成 DNS 解析即可。

## 接口一览

所有接口以 `/api` 为前缀，请求 / 响应均为 JSON；写操作需登录并携带同源 Cookie。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/meta` | 分区 / 版块树、站点统计、热门标签、站点设置 `settings`（6 项）与页脚友链 `links` |
| GET | `/threads` | 主题列表：`page` `sort=latest\|hot\|essence` `board` `section` `tag` `author` `q` `limit` |
| POST | `/threads` | 发布主题（登录，+5 积分）；可带 `poll: { multi, options[] }` 创建投票（2–8 项）；可带 `resource: { name, url, mode, cost?, note? }` 附加资源下载（`mode`：`direct` \| `credits` \| `reply`，`credits` 需 `cost` 1–999 整数，非积分模式忽略 `cost`）；正文中 `@用户名` 会给被提及者发 `mention` 通知 |
| GET | `/threads/:id` | 主题详情 + 回复 + 投票 + 收藏状态 + `edited_at` + 资源状态 `resource`（`mode` / `cost` / `downloads` / `unlocked` / `lock_reason` / `purchased` / `paid_credits` / `owner`；未解锁时不返回下载地址；浏览量 +1）。带 `?edit=1` 供编辑页取数：不计浏览量 |
| PATCH | `/threads/:id` | 两组字段可单独或同时提交：**内容 / 资源**（作者或管理员；主题锁定后仅管理员）——`title` `content` `tags` `cover`（空字符串清空）`resource: { name, url?, mode, cost?, note? }`（已有资源省略 `url` 时沿用原地址；`resource: null` 不支持返回 400），编辑正文或资源时刷新 `edited_at`，不改积分与通知；**管理标识**（仅管理员）——`is_pinned` `is_essence` `is_locked`，不改 `edited_at`。返回 `{ ok, id, edited_at, flags }` |
| DELETE | `/threads/:id` | 删除主题（作者或管理员；级联清理回复、投票、收藏等） |
| POST | `/threads/:id/like` | 点赞 / 取消点赞（被他人点赞时作者 +1 积分，取消不扣回） |
| POST | `/threads/:id/favorite` | 收藏 / 取消收藏（登录） |
| POST | `/threads/:id/vote` | 投票 / 改投：`{ option_ids: [..] }`，提交即替换本人全部投票记录（登录，已锁定主题不可投票） |
| POST | `/threads/:id/replies` | 发表回复（已锁定主题不可回复，+1 积分；通知楼主并向被 `@` 的用户发 `mention` 通知） |
| POST | `/resources/:id/download` | 下载资源并返回 `{ url, name, mode, charged, downloads, credits? }`（下载次数 +1）：`direct` 游客可下；`reply` 需登录且回复过本帖，否则 401 / 403（`reason: 'login' \| 'reply'`）；`credits` 需登录，首次兑换扣买家 `cost` 积分并转给作者（双方各记一条积分流水，解锁永久有效），余额不足 400（`reason: 'credits'`、`credits`、`cost`）；作者与管理员免费；资源不存在 404 |
| DELETE | `/replies/:id` | 删除回复（作者或管理员；级联删除该回复产生的通知） |
| POST | `/replies/:id/like` | 回复点赞 / 取消（回复作者 +1 积分，取消不扣回） |
| GET | `/users/:username` | 用户资料（含头像 `avatar`、签名档、封禁状态、积分、粉丝 / 关注数、关注状态）、主题、最近回复 |
| GET | `/users/:username/avatar` | 用户头像图片（公开；带 `?v=` 时返回 `Cache-Control: immutable`，未上传或不存在 404，支持 HEAD） |
| POST | `/me/avatar` | 上传头像（登录）：`{ avatar: "data:image/(png\|jpeg\|webp);base64,..." }`，≤ 300KB 且文件头与声明格式一致；写入 R2 后返回 `{ ok, user, storage: 'r2' }`（未绑定 R2 时回退 D1，`storage: 'd1'`） |
| DELETE | `/me/avatar` | 移除头像（登录），删除 R2 对象、恢复首字头像并递增版本号 |
| POST | `/admin/storage/migrate-avatars` | 把历史 data URL 头像批量转存到 R2 并清空 D1 字段（管理员；未绑定 R2 返回 400）：返回 `{ ok, storage, total, migrated, skipped, failed }` |
| POST | `/users/:username/follow` | 关注 / 取消关注（登录；新关注时给被关注者发 `follow` 通知） |
| GET | `/me/favorites` | 我的收藏列表：`page`（登录） |
| POST | `/me/checkin` | 每日签到（登录，每个自然日一次）：返回 `{ ok, reward, streak, credits, checked_in_today }`，重复签到 409 |
| GET | `/me/credits` | 积分中心：`page`；返回 `credits`、`my_rank`、`checkin { checked_today, streak, total_days, next_streak, next_reward }`、`ranking`（Top 10）、`logs { items, page, pages, total, pageSize }`（登录） |
| GET | `/me/notifications` | 通知中心：`page`；返回 `items`（`type` 为 `reply` / `mention` / `follow`，含 `thread_title`、`actor`、`is_read`）、`unread`、`total`（登录） |
| POST | `/me/notifications/read` | 标记已读：`{ id }` 单条或 `{ all: true }` 全部，返回 `{ ok, unread }`（登录） |
| POST | `/auth/register` | 注册（用户名 2–16 位中文 / 字母 / 数字 / 下划线，密码 6–72 位） |
| POST | `/auth/login` | 登录（被封禁账号返回 403 与封禁原因） |
| POST | `/auth/logout` | 退出 |
| GET | `/auth/me` | 当前登录用户（含 `credits`、`unread`、`checked_in_today`、`checkin_streak`） |
| PATCH | `/auth/me` | 修改个人资料：`bio`（≤ 120 字）、`signature`（≤ 80 字），可单独或同时提交 |
| GET | `/admin/overview` | 管理后台概览：统计、近 7 天趋势、内容状态与最新主题 / 用户 / 回复（管理员） |
| GET | `/admin/threads` | 后台主题列表：`q`（标题或作者）`filter`（`pinned` / `essence` / `locked` / `zero`）`page`，返回各状态计数（管理员） |
| POST | `/admin/threads/batch` | 主题批量操作：`{ ids: [..], action: 'pin' \| 'unpin' \| 'essence' \| 'unessence' \| 'lock' \| 'unlock' \| 'delete' }`，单次最多 50 篇（管理员） |
| GET | `/admin/replies` | 后台回复列表：`q`（内容 / 主题标题 / 用户名）`page`（管理员） |
| GET | `/admin/users` | 后台用户列表：`q`（用户名）`role`（`admin` / `user`）`filter=banned` `page`，返回各角色与封禁计数（管理员） |
| PATCH | `/admin/users/:id` | 设置角色：`{ role: 'admin' \| 'user' }`（管理员） |
| POST | `/admin/users/:id/ban` | 封禁用户：`{ days, reason }`，`days` 取 0（永久）/ 1–3650，默认 7；`reason` ≤ 80 字；同时清空该用户全部会话（管理员） |
| POST | `/admin/users/:id/unban` | 解除封禁（管理员） |
| POST | `/admin/users/:id/password` | 重置用户密码：`{ password }`（6–72 位），同时清空该用户全部会话（管理员） |
| DELETE | `/admin/users/:id` | 删除用户及其全部内容（含积分流水、签到、通知与 R2 头像对象；管理员） |
| GET | `/admin/boards` | 分区与版块总览：`{ sections: [{ id, name, slug, color, sort, board_count, thread_count, boards: [{ id, section_id, name, slug, description, icon, color, sort, threads }] }], section_total, board_total }`（管理员） |
| POST | `/admin/sections` | 新建分区：`{ name, slug, color?, sort? }`（标识 2–30 位小写字母 / 数字 / 连字符，重复 409；管理员） |
| PATCH | `/admin/sections/:id` | 编辑分区（支持部分字段；管理员） |
| DELETE | `/admin/sections/:id` | 删除空分区（分区下仍有版块时 400；管理员） |
| POST | `/admin/boards` | 新建版块：`{ section_id, name, slug, description?, icon?, color?, sort? }`（图标需在白名单内；管理员） |
| PATCH | `/admin/boards/:id` | 编辑版块 / 移动分区（支持部分字段；管理员） |
| DELETE | `/admin/boards/:id` | 删除空版块（版块下仍有主题时 400；管理员） |
| GET | `/admin/settings` | 获取站点设置与全部友链：`{ settings, links }`（管理员） |
| PUT | `/admin/settings` | 保存站点设置：`{ settings: { site_name?, site_tagline?, site_summary?, footer_text?, announcement?, site_description? } }`，按字段上限裁剪，未知键忽略，`site_name` 不能为空（管理员） |
| POST | `/admin/links` | 新增友链：`{ name, url, description?, sort? }`，未传 `sort` 时自动排到最后（管理员） |
| PATCH | `/admin/links/:id` | 编辑友链（支持部分字段更新；管理员） |
| DELETE | `/admin/links/:id` | 删除友链（管理员） |

## 自定义

- **站点名称 / 标语 / 简介 / 公告 / 页脚 / SEO 描述与友情链接**：v1.4 起直接在后台「站点设置」中修改，无需改代码；修改后导航品牌、页面标题、公告条、页脚、RSS 与 `meta description` 立即生效（默认值见 `functions/_lib/util.js` 的 `SITE_SETTING_DEFAULTS` 与 `db/seed.sql`）。
- **配色**：`public/assets/style.css` 顶部 `:root` / `[data-theme='dark']` 中的 oklch 变量（`--primary` 色相默认 250，即参考站的蓝色系）。
- **版块与内容**：修改 `scripts/gen-seed.mjs` 后执行 `npm run seed:gen`，再执行 `npm run db:remote`（注意：会重置线上数据）。
- **主题数量默认每页 12 条**，接口 `limit` 上限 24。
