/**
 * 安装助手：把本仓库链接进 DSH profile。
 *
 *   node scripts/link-self.mjs                  # 只打印该加的两段配置
 *   node scripts/link-self.mjs --write          # 自动改 profile（先备份），再提示 pnpm install
 *   node scripts/link-self.mjs --write --profile <path/to/package.json>
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const write = args.includes('--write')
const profileArg = args.indexOf('--profile') >= 0 ? args[args.indexOf('--profile') + 1] : null
const repo = resolve(fileURLToPath(new URL('../', import.meta.url))).replace(/\\/g, '/')
const profile = profileArg ? resolve(profileArg) : join(homedir(), '.dsh', 'profiles', 'desktop', 'package.json')
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
const backup = `${profile}.bak-intentforge-${stamp}`

console.log(`仓库路径：${repo}`)
console.log(`profile ：${profile}\n`)

if (!write) {
  console.log('dependencies 里加（保留原有内容）：')
  console.log(`  "dsh-intent-forge": "link:${repo}",\n`)
  console.log('dsh.profile.bundles 数组里加：')
  console.log('  "dsh-intent-forge"\n')
  console.log('改完执行：')
  console.log('  cd <profile 所在目录> && pnpm install')
  console.log('重启 DSH 生效。')
  console.log('\n想省掉手改，加 --write 再跑一次。')
  process.exit(0)
}

if (!existsSync(profile)) {
  console.error(`找不到 profile：${profile}`)
  console.error('用 --profile <path> 指定，或先确认 DSH 已经启动过一次。')
  process.exit(2)
}

const raw = readFileSync(profile, 'utf8')
let pkg
try {
  pkg = JSON.parse(raw)
} catch (error) {
  console.error(`profile 不是合法 JSON，未改动：${error.message}`)
  process.exit(2)
}

copyFileSync(profile, backup)
pkg.dependencies = pkg.dependencies || {}
pkg.dependencies['dsh-intent-forge'] = `link:${repo}`
pkg.dsh = pkg.dsh || {}
pkg.dsh.profile = pkg.dsh.profile || {}
pkg.dsh.profile.bundles = pkg.dsh.profile.bundles || []
if (!pkg.dsh.profile.bundles.includes('dsh-intent-forge')) pkg.dsh.profile.bundles.push('dsh-intent-forge')
writeFileSync(profile, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8')

console.log('已写入 profile。备份：')
console.log(`  ${backup}\n`)
console.log('接下来：')
console.log('  1) 到 profile 目录执行 pnpm install')
console.log('  2) 完全退出 DSH 再启动')
console.log('\n回滚一条命令：')
console.log(`  Copy-Item '${backup}' '${profile}' -Force`)