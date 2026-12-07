/**
 * 提交 / 发布前自检。用法：node scripts/preflight.mjs <repoRoot>
 *
 * 查四类东西：
 *   1. JSON 能解析、没有 BOM（BOM 会让宿主 JSON.parse 直接失败）
 *   2. 必备文件在
 *   3. 源码里没有个人路径、账号、密钥
 *   4. 每个相对 import 都能落地
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const root = resolve(process.argv[2] || '.')
const problems = []
const checks = []

const REQUIRED = [
  'package.json',
  'cordis.patch.yml',
  'LICENSE',
  'README.md',
  'CHANGELOG.md',
  'icon.png',
  'assets/icon.svg',
  'docs/preview/hero.png',
  'lib/index.js',
  'lib/engine.js',
  'lib/variants.js',
  'lib/client.js',
  'lib/store.js',
  'lib/domains.js',
  'lib/parse.js',
  'lib/features.js',
  'scripts/audit.mjs',
  'scripts/smoke-ui.mjs',
]

const FORBIDDEN = [
  { re: /tongyu/i, why: '出现个人账号名' },
  { re: /D:\\\\我的|D:\/我的|我的\\文档/i, why: '出现个人目录' },
  { re: /C:\\\\Users\\\\[^\\\s]+/i, why: '出现本机用户目录' },
  { re: /gho_[A-Za-z0-9]{10,}/, why: '出现 GitHub token' },
  { re: /sk-[A-Za-z0-9]{16,}/, why: '出现模型 key' },
  { re: /3546953604401185/, why: '出现个人 UID' },
  { re: /BEGIN (RSA |OPENSSH )?PRIVATE KEY/, why: '出现私钥' },
]

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git' || name === 'demo-runs') continue
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

for (const rel of REQUIRED) {
  if (!existsSync(join(root, rel))) problems.push(`缺文件：${rel}`)
}
checks.push(`必备文件 ${REQUIRED.length} 项`)

const files = walk(root).filter((f) => /\.(js|mjs|json|md|ya?ml|cmd|txt)$/i.test(f))
const SKIP_SCAN = new Set([
  join('scripts', 'preflight.mjs'),
  join('scripts', 'audit.mjs'),
  join('test', 'review.test.mjs'),
])
for (const file of files) {
  const rel = file.slice(root.length + 1)
  if (SKIP_SCAN.has(rel)) continue
  const buf = readFileSync(file)
  if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) problems.push(`BOM：${rel}`)
  const text = buf.toString('utf8')
  if (text.includes('\uFFFD')) problems.push(`坏字节（U+FFFD）：${rel}`)
  if (/\.json$/i.test(file)) {
    try { JSON.parse(text) } catch (e) { problems.push(`JSON 解析失败：${rel} — ${e.message}`) }
  }
  for (const rule of FORBIDDEN) {
    if (rule.re.test(text)) problems.push(`${rule.why}：${rel}`)
  }
}
checks.push(`扫描 ${files.length} 个文件（JSON / BOM / 个人路径 / 密钥）`)

let imports = 0
for (const file of files.filter((f) => /\.(js|mjs)$/.test(f))) {
  const text = readFileSync(file, 'utf8')
  for (const m of text.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
    imports += 1
    const target = resolve(dirname(file), m[1])
    if (!existsSync(target)) problems.push(`import 落不了地：${file.slice(root.length + 1)} → ${m[1]}`)
  }
}
checks.push(`相对 import ${imports} 条`)

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
if (!pkg.dsh?.manifestVersion) problems.push('package.json 缺 dsh.manifestVersion')
if (!pkg.exports?.['.']) problems.push('package.json 缺 exports["."]')
if (!pkg.files?.includes('lib')) problems.push('package.json files 里没有 lib')

console.log('自检项：')
for (const c of checks) console.log(`  ✓ ${c}`)
if (problems.length) {
  console.log('\n发现问题：')
  for (const p of problems) console.log(`  ✗ ${p}`)
  process.exit(1)
}
console.log('\n全部通过。')