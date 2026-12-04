import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'

import { assertInside, loadRun, makeRunDir, safeSlug, writeRunArtifacts } from '../lib/store.js'
import { clarify } from '../lib/engine.js'
import { pickStyles, renderVariant, sampleEntries } from '../lib/variants.js'

const root = mkdtempSync(join(tmpdir(), 'forge-test-'))
process.on('exit', () => {
  try { rmSync(root, { recursive: true, force: true }) } catch {}
})

test('slug 不会带出路径符号，也不会撞 Windows 保留名', () => {
  for (const input of ['../../etc/passwd', 'CON', 'NUL', '<script>alert(1)</script>', 'a'.repeat(500), '中文需求']) {
    const slug = safeSlug(input)
    assert.match(slug, /^[a-z0-9_-]{6,48}$/, `${input} → ${slug}`)
    assert.equal(slug.includes('..'), false)
    assert.equal(slug.includes('/'), false)
    assert.equal(slug.includes('\\'), false)
  }
  assert.notEqual(safeSlug('CON'), 'CON')
})

test('路径越界会被拒绝', () => {
  assert.throws(() => assertInside(root, join(root, '..', 'outside')))
  assert.throws(() => loadRun(root, '../../etc'), /不合法/)
})

test('同一秒内连续建目录也不会撞名', () => {
  const a = makeRunDir(root, 'same-second')
  const b = makeRunDir(root, 'same-second')
  assert.notEqual(a, b)
  assert.ok(a.startsWith(resolve(root) + sep))
  assert.ok(b.startsWith(resolve(root) + sep))
})

test('写一批产物：文件齐、START-HERE 就是第一套、run.json 可读', () => {
  const result = clarify('帮我的水果店算账、提醒进货', { maxRounds: 3 })
  const entries = sampleEntries(result.brief)
  const variants = pickStyles(5, { preferred: result.brief.themeHint }).map((style, i) => ({
    style,
    recommended: i === 0,
    ...renderVariant({ brief: result.brief, style, entries }),
  }))
  const files = {
    gallery: '<!doctype html><title>gallery</title>',
    briefMd: '# brief',
    scoreMd: '# score',
    promptPack: '# prompts',
    prompts: {},
  }
  const dir = makeRunDir(root, safeSlug('水果店'))
  const manifest = writeRunArtifacts({ dir, result, variants, prompts: {}, files, generation: 1 })

  for (const f of ['gallery.html', 'index.html', 'BRIEF.md', 'SCORECARD.md', 'PROMPT-PACK.md', 'open.cmd', 'README.txt', 'run.json']) {
    assert.ok(existsSync(join(dir, f)), `缺 ${f}`)
  }
  assert.equal(readFileSync(join(dir, 'START-HERE.html'), 'utf8').length, variants[0].html.length)
  assert.equal(manifest.variants.length, 5)
  assert.equal(manifest.variants[0].recommended, true)

  const loaded = loadRun(root, manifest && dir.split(sep).pop())
  assert.equal(loaded.manifest.brief.domainKey, 'shop')
  assert.ok(existsSync(join(dir, 'rounds', 'r1.json')))
})

test('runId 不合法时不会读到 root 之外', () => {
  assert.throws(() => loadRun(root, '..'), /不合法/)
  assert.throws(() => loadRun(root, 'not-exists-but-valid'), /找不到/)
})