/**
 * 端到端自检：用假 ctx 跑真实的工具注册与执行，不依赖 DSH 宿主。
 *   node scripts/selftest.mjs [outDir]
 */
import { apply } from '../lib/index.js'
import { fileURLToPath } from 'node:url'

const arg = process.argv[2]
const outDir = arg && arg !== '.' ? arg : fileURLToPath(new URL('../demo-runs/', import.meta.url))
const tools = []
apply({ tools: { register: (t) => tools.push(t) } })
console.log('registered tools:', tools.map((t) => t.name).join(', '))

const start = tools.find((t) => t.name === 'forge_start')
const revise = tools.find((t) => t.name === 'forge_revise')
const status = tools.find((t) => t.name === 'forge_status')

const out = await start.execute({ wish: '帮我的水果店弄个能算账、提醒进货的东西', outDir })
if (out.error) throw new Error(out.error)
console.log('run dir:', out.dir)
console.log('score:', out.score.total, 'converged:', out.converged, 'rounds:', out.rounds)
console.log('variants:', out.variants.map((v) => `${v.id}(${v.frame})`).join(', '))
console.log('render:', start.output.render({}, out)[0].text)

const r2 = await revise.execute({ runId: out.runId, rebuild: undefined, reject: '太花哨，字太小，看不清', outDir })
if (r2.error) throw new Error(r2.error)
console.log('revise score:', r2.score.total, 'banned:', r2.banned.join(','), 'variants:', r2.variants.map((v) => v.id).join(','))

const st = await status.execute({ outDir })
console.log('status runs:', st.runs.length)