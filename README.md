# 羡鱼社区 · CFbbs

一个部署在 **Cloudflare Pages + D1** 上的轻量论坛。前端是无构建的纯静态 SPA，后端是 Pages Functions（单一路由），数据存放在 D1（SQLite）。界面布局参考 [www.3x3.top](https://www.3x3.top/) 的 Fuwari 风格：悬浮圆角导航栏、三栏布局（分区导航 / 主题卡片流 / 个人信息栏）、蓝白配色并支持深色模式。

- 线上地址：<https://cfbbs-ada.pages.dev>
- 源码仓库：<https://github.com/9llll/CFbbs>
- Cloudflare Pages 项目：`cfbbs`（生产分支 `main`）
- D1 数据库：`cfbbs-db`（绑定名 `DB`，区域 APAC）

## 功能

**浏览**
- 首页主题流：最新 / 热门 / 精华三种排序，分页；支持**卡片视图 / 列表视图**一键切换（偏好保存在浏览器本地）；卡片封面为程序按版块配色生成的渐变图案（可选填写自定义封面 URL）
- 左侧「社区分区」：4 个分区、13 个版块，带主题数量；支持按分区 / 版块 / 标签筛选
- 右侧栏：站点资料卡（主题 / 会员 / 回复统计）、快捷入口（最新 / 热门 / 发帖 / 我的）、热门标签（可展开）、主题页显示作者卡 + 热门主题
- 主题详情：Markdown 渲染（标题、列表、表格、引用、代码块 + 复制按钮、图片、链接、@提及、`[hide]…[/hide]` 回复可见区块）、置顶 / 精华 / 锁定标记、浏览量、点赞、收藏、复制链接
- 回复楼层（#1、#2…）、引用回复、回复点赞、楼主标识、管理员标识、作者签名档
- **投票帖**：发帖时可附加投票（2–8 个选项，支持单选 / 多选，选项去重、每项 ≤ 40 字）；主题页展示投票卡片、票数进度条与参与人数，登录用户可投票 / 改投 / 覆盖多选（已锁定主题不可投票）；列表项带「投票」标记
- **回复可见**：发帖编辑器一键插入 `[hide]…[/hide]`；服务端对未解锁访客将区块替换为占位标记（响应中绝不包含隐藏原文），作者、管理员与已回复该主题的用户可见；回复后自动解锁
- **收藏与关注**：主题页收藏 / 取消收藏，导航账号菜单与抽屉入口进入「我的收藏」（卡片 / 列表视图切换、分页）；用户主页可关注 / 取消关注，显示粉丝与关注数、签名档与封禁状态
- **个人设置**（`/settings`）：修改个人简介（≤ 120 字）与签名档（≤ 80 字，展示于主题正文底部、回复与用户主页）
- 回复编辑器支持表情选择器（40 个常用表情一键插入），编辑 / 预览工具条内含「回复可见」按钮
- 全局搜索（标题 + 正文）、用户主页（资料、主题、最近回复）
- RSS（`/feed.xml`）、站点地图（`/sitemap.xml`）、`robots.txt`，页面标题随路由变化

**账号与发帖**
- 注册 / 登录 / 退出，HttpOnly + SameSite=Lax 会话 Cookie（30 天），PBKDF2-SHA256（100000 次迭代）密码哈希
- 发布主题：选择版块、标题（4–80 字）、正文（Markdown，支持编辑 / 预览切换、插入回复可见区块）、标签（最多 5 个）、可选封面链接、可选投票（单选 / 多选）
- 个人设置：修改个人简介与签名档
- 删除自己的主题 / 回复（管理员可删任意内容）；管理员可置顶、加精、锁定主题

**管理后台（`/admin`，仅管理员）**
- 顶部导航的账号下拉菜单在管理员登录时会出现「管理后台」入口；未登录访问会跳转登录，普通用户访问返回无权限页面，所有 `/api/admin/*` 接口服务端二次校验角色
- 独立后台布局：隐藏前台分区与右侧栏，使用专属侧边导航（站点概览 / 主题管理 / 回复管理 / 用户管理，带内容数量）与内容区，移动端自动折叠为横向标签条
- **站点概览**：七项实时统计（主题 / 回复 / 用户 / 管理员 / 封禁用户 / 点赞 / 篇均回复，含今日新增，按北京时间）、近 7 天发帖与回复柱状趋势、内容状态卡片（置顶 / 精华 / 锁定 / 零回复，可点击直达对应筛选列表）、最新主题、最新回复与新注册用户
- **主题管理**：按状态筛选（全部 / 置顶 / 精华 / 锁定 / 零回复，带数量）、按标题或作者搜索、分页；行内可一键置顶 / 加精 / 锁定 / 删除；勾选多篇后可在批量栏批量置顶、加精、锁定（按钮会根据所选主题状态在「置顶 / 取消置顶」等之间切换）或批量删除（级联清理回复、标签与点赞）
- **回复管理**：全部回复列表（内容摘要、所属主题与楼层、作者、点赞数、时间），支持按回复内容、主题标题或用户名搜索、分页，可跳转原帖或直接删除（删除后自动重排楼层并校正回复数）
- **用户管理（含小黑屋）**：按状态筛选（全部 / 管理员 / 普通用户 / 已封禁，带数量）、按用户名搜索、分页；可设为管理员 / 取消管理员（不能取消自己的身份，且始终保留至少一名管理员）、重置用户密码（自动生成 10 位随机密码或手动填写，保存后立即清空该用户全部会话）、**封禁 / 解除封禁**（可选 1 / 3 / 7 / 30 天或永久，填写原因；封禁立即清空该用户全部会话，旧会话与登录均被拒绝并返回封禁原因，用户主页显示封禁横幅；不能封禁管理员或自己）、删除用户（同时清理其全部主题、回复、点赞、收藏、关注、投票与会话，并重排受影响主题的回复楼层）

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
│  ├─ _lib/{http,auth,util}.js # Cookie / 会话 / 密码哈希 / 校验与查询辅助
│  ├─ feed.xml.js              # RSS
│  ├─ sitemap.xml.js           # 站点地图
│  └─ robots.txt.js
├─ db/
│  ├─ schema.sql               # 表结构（幂等，可重复执行）
│  ├─ migrate-v1.3.sql         # 旧库升级到 v1.3 的增量迁移（新增字段与新表）
│  └─ seed.sql                 # 演示数据（先 DELETE 再 INSERT，可重复执行）
├─ scripts/
│  ├─ gen-seed.mjs             # 生成 db/seed.sql
│  ├─ smoke-test.mjs           # 接口冒烟测试（197 项）
│  └─ set-password.mjs         # 重置账号密码
├─ wrangler.toml               # Pages 配置 + D1 绑定
└─ .github/workflows/deploy.yml# 可选：push 即自动部署
```

## 数据表

`users`（含 `signature`、`banned_until`、`ban_reason`）、`sections`、`boards`、`threads`、`thread_tags`、`replies`、`likes`、`sessions`、`favorites`、`follows`、`polls`、`poll_options`、`poll_votes`，索引与约束见 `db/schema.sql`。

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
# 从 v1.2 等旧版本升级：先执行增量迁移（新库可跳过，schema.sql 已包含全部结构）
npx wrangler d1 execute cfbbs-db --remote --file=db/migrate-v1.3.sql

# 1. 初始化线上 D1（首次或需要重置数据时执行；会清空并重建演示数据）
npm run db:remote

# 2. 部署到 Cloudflare Pages（项目 cfbbs，生产分支 main）
npm run deploy
```

`wrangler.toml` 已声明 D1 绑定（`DB → cfbbs-db`），部署时会自动生效；若在 Cloudflare 控制台新建了同名项目，请确认 Pages 项目的生产分支为 `main`，并保留 `wrangler.toml` 中的绑定。

**自动部署（可选）**：仓库已带 `.github/workflows/deploy.yml`。在 GitHub 仓库 `Settings → Secrets and variables → Actions` 添加 `CLOUDFLARE_API_TOKEN`（权限 Cloudflare Pages: Edit）与 `CLOUDFLARE_ACCOUNT_ID` 后，push 到 `main` 即自动部署。

**绑定自定义域名**：Cloudflare 控制台 → Workers & Pages → `cfbbs` → Custom domains 添加域名并完成 DNS 解析即可。

## 接口一览

所有接口以 `/api` 为前缀，请求 / 响应均为 JSON；写操作需登录并携带同源 Cookie。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/meta` | 分区 / 版块树、站点统计、热门标签 |
| GET | `/threads` | 主题列表：`page` `sort=latest\|hot\|essence` `board` `section` `tag` `author` `q` `limit` |
| POST | `/threads` | 发布主题（登录）；可带 `poll: { multi, options[] }` 创建投票（2–8 项） |
| GET | `/threads/:id` | 主题详情 + 回复 + 投票 + 收藏状态（浏览量 +1；未解锁时隐藏区块返回占位标记） |
| PATCH | `/threads/:id` | 置顶 / 加精 / 锁定（管理员） |
| DELETE | `/threads/:id` | 删除主题（作者或管理员；级联清理回复、投票、收藏等） |
| POST | `/threads/:id/like` | 点赞 / 取消点赞 |
| POST | `/threads/:id/favorite` | 收藏 / 取消收藏（登录） |
| POST | `/threads/:id/vote` | 投票 / 改投：`{ option_ids: [..] }`，提交即替换本人全部投票记录（登录，已锁定主题不可投票） |
| POST | `/threads/:id/replies` | 发表回复（已锁定主题不可回复） |
| DELETE | `/replies/:id` | 删除回复（作者或管理员） |
| POST | `/replies/:id/like` | 回复点赞 / 取消 |
| GET | `/users/:username` | 用户资料（含签名档、封禁状态、粉丝 / 关注数、关注状态）、主题、最近回复 |
| POST | `/users/:username/follow` | 关注 / 取消关注（登录） |
| GET | `/me/favorites` | 我的收藏列表：`page`（登录） |
| POST | `/auth/register` | 注册（用户名 2–16 位中文 / 字母 / 数字 / 下划线，密码 6–72 位） |
| POST | `/auth/login` | 登录（被封禁账号返回 403 与封禁原因） |
| POST | `/auth/logout` | 退出 |
| GET | `/auth/me` | 当前登录用户 |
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
| DELETE | `/admin/users/:id` | 删除用户及其全部内容（管理员） |

## 自定义

- **站点名称 / 标语**：搜索 `羡鱼社区`（`public/index.html`、`public/assets/views.js`、`functions/feed.xml.js`）。
- **配色**：`public/assets/style.css` 顶部 `:root` / `[data-theme='dark']` 中的 oklch 变量（`--primary` 色相默认 250，即参考站的蓝色系）。
- **版块与内容**：修改 `scripts/gen-seed.mjs` 后执行 `npm run seed:gen`，再执行 `npm run db:remote`（注意：会重置线上数据）。
- **主题数量默认每页 12 条**，接口 `limit` 上限 24。
