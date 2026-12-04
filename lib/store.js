/**
 * 落盘：每个 run 一个目录，原子写，路径全程校验。
 * 任何来自用户输入的东西都不直接进文件名。
 */

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

export function shortHash(text) {
  return createHash('sha1').update(String(text)).digest('hex').slice(0, 8)
}

/** 只留 ascii 词，其余全部走哈希。保证 ^[a-z0-9-]{6,48}$。 */
export function safeSlug(text) {
  const ascii = String(text || '')
    .toLowerCase()
    .match(/[a-z0-9]+/g)
  let base = ascii ? ascii.join('-').slice(0, 24) : 'run'
  if (RESERVED.test(base)) base = `_${base}`
  return `${base}-${shortHash(text)}`.slice(0, 48)
}

export function assertInside(root, target) {
  const r = resolve(root)
  const t = resolve(target)
  if (t !== r && !t.startsWith(r + sep)) throw new Error(`路径越界：${t} 不在 ${r} 内`)
  return t
}

function stamp(d = new Date()) {
  const p = (n, w = 2) => String(n).padStart(w, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

export function writeAtomic(file, content) {
  const dir = dirname(file)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  const tmp = `${file}.tmp-${process.pid}-${Date.now().toString(36)}`
  writeFileSync(tmp, content, 'utf8')
  renameSync(tmp, file)
}

/** 同秒并发也不会撞：目录已存在就加随机后缀。 */
export function makeRunDir(root, slug) {
  const base = resolve(root)
  if (!existsSync(base)) mkdirSync(base, { recursive: true })
  const id = `${slug}-${stamp()}`
  let dir = assertInside(base, join(base, id))
  if (existsSync(dir)) dir = assertInside(base, join(base, `${id}-${Math.random().toString(36).slice(2, 6)}`))
  mkdirSync(dir, { recursive: false })
  return dir
}

const OPEN_CMD = '@echo off\r\nstart "" "%~dp0START-HERE.html"\r\n'

export function writeRunArtifacts({ dir, result, variants, prompts, files, generation = 1, derivedFrom = null, expectedStyles = null }) {
  const { brief, score } = result
  mkdirSync(join(dir, 'rounds'), { recursive: true })

  const variantMeta = []
  for (const v of variants) {
    const vdir = join(dir, 'variants', v.style.id)
    mkdirSync(vdir, { recursive: true })
    writeAtomic(join(vdir, 'index.html'), v.html)
    variantMeta.push({
      id: v.style.id,
      name: v.style.name,
      tagline: v.style.tagline,
      frame: v.style.frame,
      density: v.style.density,
      interaction: v.style.interaction,
      path: `variants/${v.style.id}/index.html`,
      recommended: Boolean(v.recommended),
    })
  }

  // START-HERE = 第一套（推荐），让「不想挑」的人双击就能用
  writeAtomic(join(dir, 'START-HERE.html'), variants[0].html)
  writeAtomic(join(dir, 'index.html'), files.gallery)
  writeAtomic(join(dir, 'gallery.html'), files.gallery)
  writeAtomic(join(dir, 'BRIEF.md'), files.briefMd)
  writeAtomic(join(dir, 'SCORECARD.md'), files.scoreMd)
  writeAtomic(join(dir, 'PROMPT-PACK.md'), files.promptPack)
  writeAtomic(join(dir, 'open.cmd'), OPEN_CMD)
  writeAtomic(join(dir, 'README.txt'), [
    '双击 open.cmd 或 START-HERE.html 直接用推荐方案；',
    '想看全部方案双击 gallery.html；',
    '改需求回来找 AI 说一句哪里不满意，会再出一批。',
    '',
  ].join('\r\n'))

  for (const r of result.rounds) {
    writeAtomic(join(dir, 'rounds', `r${r.round}.json`), `${JSON.stringify({ score: r.score, critique: r.critique, brief: r.brief }, null, 2)}\n`)
  }

  const manifest = {
    schema: 1,
    generation,
    derivedFrom,
    createdAt: new Date().toISOString(),
    expectedStyles: expectedStyles || variants.length,
    seed: result.seed,
    converged: result.converged,
    score,
    brief,
    variants: variantMeta,
  }
  writeAtomic(join(dir, 'run.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  return manifest
}

export function loadRun(root, runId) {
  const base = resolve(root)
  if (!/^[a-z0-9-]{6,64}$/i.test(String(runId || ''))) throw new Error('runId 不合法')
  const dir = assertInside(base, join(base, runId))
  const file = join(dir, 'run.json')
  if (!existsSync(file)) throw new Error(`找不到运行记录：${runId}`)
  return { dir, manifest: JSON.parse(readFileSync(file, 'utf8')) }
}

export function listRuns(root, limit = 20) {
  const base = resolve(root)
  if (!existsSync(base)) return []
  const out = []
  for (const name of readdirSync(base)) {
    if (!/^[a-z0-9-]{6,64}$/i.test(name)) continue
    const dir = join(base, name)
    try {
      if (!statSync(dir).isDirectory()) continue
      const manifest = JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8'))
      out.push({
        runId: name,
        createdAt: manifest.createdAt,
        title: manifest.brief?.title,
        score: manifest.score?.total ?? '—',
        generation: manifest.generation || 1,
        variants: manifest.variants?.length || 0,
        dir,
      })
    } catch {}
  }
  return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, limit)
}

export function ensureDir(p) {
  if (!existsSync(p)) mkdirSync(p, { recursive: true })
  return p
}