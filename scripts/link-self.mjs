/**
 * 打印「已经填好绝对路径」的安装片段，省得用户自己拼 link: 路径。
 *   node scripts/link-self.mjs
 */
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = resolve(fileURLToPath(new URL('../', import.meta.url))).replace(/\\/g, '/')
const profile = 'C:/Users/<你>/.dsh/profiles/desktop/package.json'

console.log(`仓库路径：${repo}\n`)
console.log('1) 打开 profile 的 package.json：')
console.log(`   ${profile}\n`)
console.log('2) dependencies 里加这一行（保留原有内容）：')
console.log(`   "dsh-intent-forge": "link:${repo}",\n`)
console.log('3) dsh.profile.bundles 数组里加这一项：')
console.log('   "dsh-intent-forge"\n')
console.log('4) 装依赖并重启 DSH：')
console.log('   cd $env:USERPROFILE\\.dsh\\profiles\\desktop')
console.log('   pnpm install')