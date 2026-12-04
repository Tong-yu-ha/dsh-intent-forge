import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { apply } from '../lib/index.js'
import { reviewRun } from '../lib/review.js'

const root = mkdtempSync(join(tmpdir(), 'forge-review-'))
process.on('exit', () => {
  try { rmSync(root, { recursive: true, force: true }) } catch {}
})

const tools = []
apply({ tools: { register: (t) => tools.push(t) } })
const start = tools.find((t) => t.name === 'forge_start')

test('一批正常产物应当 ≥ 95 分', async () => {
  const out = await start.execute({ wish: '帮我的水果店弄个能算账、提醒进货的东西', outDir: root })
  const review = reviewRun(out.dir)
  assert.ok(review.score >= 95, `只有 ${review.score}：${review.issues.join('；')}`)
  assert.equal(review.pass, true)
  const dims = Object.fromEntries(review.dims.map((d) => [d.id, d.ratio]))
  for (const [id, ratio] of Object.entries(dims)) assert.equal(ratio, 1, `${id} 未满`)
})

test('quality 写进 run.json，工具返回里也能看到', async () => {
  const out = await start.execute({ wish: '我想背单词但老坚持不下来', outDir: root })
  const manifest = JSON.parse(readFileSync(join(out.dir, 'run.json'), 'utf8'))
  assert.ok(manifest.quality)
  assert.ok(manifest.quality.score >= 95)
  const text = start.output.render({}, out)[0].text
  assert.ok(/交付自检：\d+(\.\d+)?\/100/.test(text), text)
})

test('删掉一套原型，分数必须掉到 95 以下并指出缺哪套', async () => {
  const out = await start.execute({ wish: '我想弄个记账的', outDir: root })
  const manifest = JSON.parse(readFileSync(join(out.dir, 'run.json'), 'utf8'))
  const victim = manifest.variants[1]
  unlinkSync(join(out.dir, 'variants', victim.id, 'index.html'))
  const review = reviewRun(out.dir)
  assert.ok(review.score < 95, `缺文件还拿了 ${review.score}`)
  assert.equal(review.pass, false)
  assert.ok(review.issues.some((i) => i.includes(victim.id)), review.issues.join('；'))
})

test('破坏了推荐入口，会被单独扣分', async () => {
  const out = await start.execute({ wish: '我想养成喝水的习惯', outDir: root })
  const p = join(out.dir, 'START-HERE.html')
  const original = readFileSync(p, 'utf8')
  try {
    const fs = await import('node:fs')
    fs.writeFileSync(p, 'broken', 'utf8')
    const review = reviewRun(out.dir)
    assert.ok(review.issues.some((i) => i.includes('START-HERE')), review.issues.join('；'))
  } finally {
    const fs = await import('node:fs')
    fs.writeFileSync(p, original, 'utf8')
  }
})