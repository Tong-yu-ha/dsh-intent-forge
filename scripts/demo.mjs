/**
 * 生成演示批次：node scripts/demo.mjs [outDir]
 *
 * 第一批：记账需求 → 5 套
 * 第二批：同一需求收到「太花 / 字小」反馈 → 换一批结构
 * 第三批：换一个领域（背单词）验证领域包
 */
import { apply } from '../lib/index.js'

const outDir = process.argv[2] || new URL('../demo-runs/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const tools = []
apply({ tools: { register: (t) => tools.push(t) } })
const start = tools.find((t) => t.name === 'forge_start')
const revise = tools.find((t) => t.name === 'forge_revise')

const a = await start.execute({ wish: '我想弄个记账的，最好手机上能用，别太复杂', outDir })
if (a.error) throw new Error(a.error)
console.log(`A ${a.runId} score=${a.score.total} variants=${a.variants.map((v) => v.id).join(',')}`)
console.log(`  start ${a.startHere}`)

const b = await revise.execute({
  runId: a.runId,
  reject: '太花哨了，字太小，我在店里看着费劲',
  likes: '纸感那套还行',
  outDir,
})
if (b.error) throw new Error(b.error)
console.log(`B ${b.runId} score=${b.score.total} banned=${b.banned.join(',')} variants=${b.variants.map((v) => v.id).join(',')}`)
console.log(`  start ${b.startHere}`)

const c = await start.execute({ wish: '我想背单词，但是老坚持不下来，断一天就不想用了', outDir })
if (c.error) throw new Error(c.error)
console.log(`C ${c.runId} score=${c.score.total} variants=${c.variants.map((v) => v.id).join(',')}`)
console.log(`  start ${c.startHere}`)