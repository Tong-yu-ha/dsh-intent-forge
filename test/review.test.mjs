import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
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

test('内联脚本语法错误会被自检判为不合格', async () => {
  const out = await start.execute({ wish: '我想弄个记账的', outDir: root })
  const manifest = JSON.parse(readFileSync(join(out.dir, 'run.json'), 'utf8'))
  const victim = manifest.variants[0].id
  const file = join(out.dir, 'variants', victim, 'index.html')
  const html = readFileSync(file, 'utf8')
  writeFileSync(file, html.replace('</script>', 'const broken =\n</script>'), 'utf8')
  const review = reviewRun(out.dir)
  assert.equal(review.pass, false)
  assert.ok(review.issues.some((i) => i.includes('内联脚本语法错误')), review.issues.join('；'))
})

test('BRIEF.mustHave 里新增一条页面没有的需求，traceability 会判不合格', async () => {
  const out = await start.execute({ wish: '我想弄个记账的', outDir: root })
  const manifestPath = join(out.dir, 'run.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  manifest.brief.mustHave.push({ id: 'not-rendered-feature', title: '页面没有的功能', why: '用来测试需求追踪', weight: 5 })
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8')
  const review = reviewRun(out.dir)
  assert.equal(review.pass, false)
  assert.ok(review.issues.some((i) => i.includes('not-rendered-feature')), review.issues.join('；'))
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
    writeFileSync(p, 'broken', 'utf8')
    const review = reviewRun(out.dir)
    assert.ok(review.issues.some((i) => i.includes('START-HERE')), review.issues.join('；'))
  } finally {
    writeFileSync(p, original, 'utf8')
  }
})

test('删掉整套目录 + 抹清单 + 清方案墙引用，仍然判不合格', async () => {
  const out = await start.execute({ wish: '我想弄个记账的', outDir: root })
  const manifestPath = join(out.dir, 'run.json')
  const galleryPath = join(out.dir, 'gallery.html')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const victim = manifest.variants[1]
  rmSync(join(out.dir, 'variants', victim.id), { recursive: true, force: true })
  manifest.variants = manifest.variants.filter((v) => v.id !== victim.id)
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8')
  writeFileSync(galleryPath, readFileSync(galleryPath, 'utf8').replaceAll(`variants/${victim.id}/index.html`, 'variants/gone/index.html'), 'utf8')
  const review = reviewRun(out.dir)
  assert.equal(review.pass, false, `清掉引用后仍拿到 ${review.score}`)
  assert.ok(review.issues.some((i) => i.includes('应有') || i.includes(victim.id)), review.issues.join('；'))
})

test('个人路径藏在某套原型里也要被抓到', async () => {
  const out = await start.execute({ wish: '我想弄个记账的', outDir: root })
  const manifest = JSON.parse(readFileSync(join(out.dir, 'run.json'), 'utf8'))
  const victim = manifest.variants[2].id
  const file = join(out.dir, 'variants', victim, 'index.html')
  writeFileSync(file, readFileSync(file, 'utf8') + '\n<!-- C:\\Users\\someone\\Desktop -->\n', 'utf8')
  const review = reviewRun(out.dir)
  assert.equal(review.pass, false)
  assert.ok(review.weak.includes('privacy'), JSON.stringify(review.weak))
})

test('产物里混进个人路径，隐私项一票否决', async () => {
  const out = await start.execute({ wish: '我想弄个记账的', outDir: root })
  const manifestPath = join(out.dir, 'run.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  manifest.brief.goal = `备份到 C:\\Users\\someone\\Desktop 里`
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8')
  const review = reviewRun(out.dir)
  assert.equal(review.pass, false)
  assert.ok(review.weak.includes('privacy'), JSON.stringify(review.weak))
})