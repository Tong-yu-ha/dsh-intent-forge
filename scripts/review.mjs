/**
 * 对任意一批产物做交付自检（100 分制，门槛 95）。
 *   node scripts/review.mjs <run目录>
 *   node scripts/review.mjs <产物根目录>   # 不传子目录时取最新一批
 */
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { reviewRun, reviewSummary } from '../lib/review.js'

const input = resolve(process.argv[2] || '.')
const pickRun = (dir) => {
  if (existsSync(join(dir, 'run.json'))) return dir
  const dirs = readdirSync(dir)
    .map((n) => join(dir, n))
    .filter((p) => { try { return statSync(p).isDirectory() && existsSync(join(p, 'run.json')) } catch { return false } })
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
  return dirs[0]
}

const dir = pickRun(input)
if (!dir) {
  console.error(`没找到带 run.json 的产物目录：${input}`)
  process.exit(2)
}

const review = reviewRun(dir)
console.log(`目录：${dir}`)
console.log(reviewSummary(review))
console.log('')
for (const d of review.dims) {
  console.log(`${d.ratio >= 1 ? '✓' : '△'} ${d.label.padEnd(14)} ${String(d.points).padStart(5)} / ${d.weight}`)
}
if (review.issues.length) {
  console.log('\n待补：')
  for (const issue of review.issues) console.log(`  - ${issue}`)
}
process.exit(review.pass ? 0 : 1)