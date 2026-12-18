#!/usr/bin/env node
// 重置论坛账号密码（默认操作线上 D1，加 --local 操作本地库）
// 用法：node scripts/set-password.mjs <用户名> <新密码> [--local]
// 例：  node scripts/set-password.mjs 羡鱼 MyNewPass123
//
// 说明：
//  - 密码哈希算法与 functions/_lib/auth.js 保持一致（PBKDF2-SHA256 / 100000 次 / 16 字节盐 / 32 字节输出）
//  - 修改成功后会同时清空该用户的全部登录会话（需要重新登录）
//  - 需要本机已登录 wrangler（npx wrangler whoami 可验证）

import { pbkdf2Sync, randomBytes } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const args = process.argv.slice(2)
const local = args.includes('--local')
const [username, password] = args.filter((a) => !a.startsWith('--'))

if (!username || !password) {
  console.error('用法：node scripts/set-password.mjs <用户名> <新密码> [--local]')
  process.exit(1)
}
if (Buffer.byteLength(password, 'utf8') < 8) {
  console.error('密码至少需要 8 个字符')
  process.exit(1)
}

const ITERATIONS = 100000
const KEY_LEN = 32
const salt = randomBytes(16)
const hash = pbkdf2Sync(password, salt, ITERATIONS, KEY_LEN, 'sha256')
const stored = `pbkdf2$${ITERATIONS}$${salt.toString('base64')}$${hash.toString('base64')}`

const esc = (s) => String(s).replace(/'/g, "''")
const target = local ? '--local' : '--remote'
const tmp = mkdtempSync(path.join(tmpdir(), 'cfbbs-pw-'))

function runSql(name, sql) {
  const file = path.join(tmp, name + '.sql')
  writeFileSync(file, sql + '\n', 'utf8')
  // Windows 下 .cmd 需经 shell 执行；SQL 已写入临时文件，命令行参数不含引号与空格，不会被 shell 曲解
  const res = spawnSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'cfbbs-db', target, '--file', file],
    { stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, CI: 'true' } }
  )
  if (res.status !== 0) {
    rmSync(tmp, { recursive: true, force: true })
    console.error('执行失败，请检查 wrangler 登录状态与网络后重试')
    process.exit(res.status || 1)
  }
}

console.log(`目标：${local ? '本地 D1' : '线上 D1（cfbbs-db）'}，账号：${username}`)
runSql('update', `UPDATE users SET password_hash = '${esc(stored)}' WHERE username = '${esc(username)}';`)
runSql('sessions', `DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = '${esc(username)}');`)
rmSync(tmp, { recursive: true, force: true })
console.log('完成：密码已更新（若用户名不存在则未修改任何数据），该账号的旧登录会话已全部失效。')
