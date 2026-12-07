import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { apply, interpretFeedback } from '../lib/index.js'
import { clarify, makeBrief, analyze } from '../lib/engine.js'

const root = mkdtempSync(join(tmpdir(), 'forge-tools-'))
process.on('exit', () => {
  try { rmSync(root, { recursive: true, force: true }) } catch {}
})

const tools = []
apply({ tools: { register: (t) => tools.push(t) } }, { configFile: join(root, 'config.json') })
const byName = (n) => tools.find((t) => t.name === n)

test('三个工具都注册上了，且都带参数 schema', () => {
  assert.deepEqual(tools.map((t) => t.name).sort(), ['forge_revise', 'forge_start', 'forge_status'])
  for (const t of tools) {
    assert.equal(typeof t.execute, 'function')
    assert.equal(t.parameters.type, 'object')
  }
})

test('forge_start 空 wish 会返回明确错误，不生成空批次', async () => {
  const out = await byName('forge_start').execute({ wish: '   ', outDir: root })
  assert.ok(out.error)
  const text = byName('forge_start').output.render({}, out)[0].text
  assert.ok(text.startsWith('失败：'))
})

test('forge_revise 兼容没有 featureBlocks / roundSummaries 的旧 run', async () => {
  const first = await byName('forge_start').execute({ wish: '我想弄个记账的', outDir: root })
  const file = join(first.dir, 'run.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  delete manifest.brief.featureBlocks
  delete manifest.roundSummaries
  delete manifest.expectedStyles
  writeFileSync(file, JSON.stringify(manifest, null, 2), 'utf8')
  const revised = await byName('forge_revise').execute({ runId: first.runId, reject: '太花', outDir: root })
  assert.ok(!revised.error, revised.error)
  assert.equal(revised.quality.pass, true, revised.quality.issues.join('；'))
})

test('forge_start 的渲染文本带 runId，模型下一轮才能带上它', async () => {
  const out = await byName('forge_start').execute({ wish: '我想弄个记账的', outDir: root })
  assert.equal(out.ok, true)
  const text = byName('forge_start').output.render({}, out)[0].text
  assert.ok(text.includes(`runId：${out.runId}`), text.slice(0, 80))
  assert.ok(text.includes('START-HERE.html'))
})

test('forge_revise 什么都不说时拒绝空转，并给出下一步', async () => {
  const started = await byName('forge_start').execute({ wish: '我想弄个记账的', outDir: root })
  const bad = await byName('forge_revise').execute({ runId: started.runId, outDir: root })
  assert.ok(bad.error, '应当报错')
  assert.ok(bad.hint.includes('太花') || bad.hint.includes('runId'), bad.hint)
  const text = byName('forge_revise').output.render({}, bad)[0].text
  assert.ok(text.startsWith('失败：'))
  assert.ok(text.includes('比如'))
})

test('forge_revise 找不到 runId 时列出可用批次', async () => {
  const bad = await byName('forge_revise').execute({ runId: 'run-doesnotexist-000000', reject: '太花', outDir: root })
  assert.ok(bad.error)
  assert.ok(bad.hint.includes('可用 runId') || bad.hint.includes('还没有批次'), bad.hint)
})

test('中文风格名也能解除黑名单', () => {
  const brief = makeBrief(analyze('我想弄个记账的'))
  const { banned } = interpretFeedback(brief, { reject: '太暗，看不清' })
  assert.ok(banned.includes('terminal'))
  assert.ok(banned.includes('aurora'))
  const { banned: after } = interpretFeedback(brief, { reject: '太暗，看不清', likes: '喜欢极光那种感觉' })
  assert.ok(!after.includes('aurora'), '说喜欢极光就不该再排除 aurora')
})

test('forge_status 对缺字段的旧 run.json 不崩', async () => {
  const started = await byName('forge_start').execute({ wish: '我想背单词', outDir: root })
  const out = await byName('forge_status').execute({ runId: started.runId, outDir: root })
  assert.ok(out.score)
  const text = byName('forge_status').output.render({}, out)[0].text
  assert.ok(text.includes('方案'))
})

test('说喜欢哪套会被记住，下一批优先给', async () => {
  const first = await byName('forge_start').execute({ wish: '我想练深蹲', outDir: root })
  assert.equal(first.variants[0].id, 'terminal', '健身领域默认先给终端那套')
  await byName('forge_revise').execute({ runId: first.runId, likes: '喜欢纸感那种感觉', outDir: root })
  const second = await byName('forge_start').execute({ wish: '我想练卧推', outDir: root })
  assert.equal(second.variants[0].id, 'paper', '说过喜欢纸感之后应优先给纸感')
})

test('forge_revise 不传 outDir 也能找回上一批', async () => {
  const dir = join(root, 'custom-root')
  const first = await byName('forge_start').execute({ wish: '我想弄个记账的', outDir: dir })
  const revised = await byName('forge_revise').execute({ runId: first.runId, reject: '太花' })
  assert.ok(!revised.error, revised.error)
  assert.equal(revised.variants[0].id, 'paper')
})

test('forge_revise 的喜欢风格当前批次就优先给', async () => {
  const first = await byName('forge_start').execute({ wish: '我想练深蹲', outDir: join(root, 'like-root') })
  const revised = await byName('forge_revise').execute({ runId: first.runId, likes: '喜欢纸感那种感觉', outDir: join(root, 'like-root') })
  assert.equal(revised.variants[0].id, 'paper')
})

test('否定多个风格后实际出几套就按几套验收，不误判不合格', async () => {
  const dir = join(root, 'ban-root')
  const first = await byName('forge_start').execute({ wish: '我想弄个记账的', outDir: dir })
  const revised = await byName('forge_revise').execute({ runId: first.runId, reject: '太花，太暗，看不清', outDir: dir })
  assert.equal(revised.variants.length, 4)
  assert.equal(revised.quality.pass, true, revised.quality.issues.join('；'))
})