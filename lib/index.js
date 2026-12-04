/**
 * dsh-intent-forge — host half.
 *
 * 三个工具：
 *   forge_start   一句大白话 → 澄清循环 → 一批不同结构的原型
 *   forge_revise  一句「哪里不满意」→ 换一批（不是换配色）
 *   forge_status  看已经生成了什么
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'

import { DOMAINS, GENERIC } from './domains.js'
import { briefToMarkdown, clarify, promptPack, revise, scoreBrief, scoreToMarkdown } from './engine.js'
import { reviewRun, reviewSummary } from './review.js'
import { STYLE_BY_ID, pickStyles, renderGallery, renderVariant, sampleEntries } from './variants.js'
import { listRuns, loadRun, makeRunDir, safeSlug, writeAtomic, writeRunArtifacts } from './store.js'

export const name = 'intent-forge'
export const Config = undefined
export const inject = ['tools']

const BASE = process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'dsh-intent-forge') : join(homedir(), '.dsh-intent-forge')
const DEFAULT_CONFIG_FILE = join(BASE, 'config.json')

const DEFAULTS = {
  outDir: process.env.INTENT_FORGE_OUT || join(homedir(), 'intent-forge-runs'),
  maxRounds: 4,
  styles: 5,
}

const cfg = { ...DEFAULTS }
const configPath = () => cfg.configFile || DEFAULT_CONFIG_FILE

function readConfig() {
  try {
    const file = configPath()
    if (!existsSync(file)) return {}
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function saveConfig(patch) {
  try {
    const file = configPath()
    if (!existsSync(dirname(file))) mkdirSync(dirname(file), { recursive: true })
    const next = { ...readConfig(), ...patch }
    writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  } catch {}
}

/* 偏好记录：只记「喜欢/否掉哪种风格」，存在本机配置里，不上传。 */
function readPrefs() {
  const p = readConfig().prefs
  return { liked: {}, rejected: {}, ...(p && typeof p === 'object' ? p : {}) }
}

function bumpPrefs({ liked = [], rejected = [] }) {
  const prefs = readPrefs()
  for (const id of liked) {
    prefs.liked[id] = (prefs.liked[id] || 0) + 1
    delete prefs.rejected[id]
  }
  for (const id of rejected) prefs.rejected[id] = (prefs.rejected[id] || 0) + 1
  saveConfig({ prefs })
  return prefs
}

function topLiked() {
  const { liked, rejected } = readPrefs()
  return Object.entries(liked)
    .map(([id, n]) => [id, n - (rejected[id] || 0)])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])[0]?.[0] || null
}

function rejectedStyles() {
  const { rejected } = readPrefs()
  return Object.keys(rejected).filter((id) => Boolean(STYLE_BY_ID[id]))
}

/** 记住 run 的根目录，forge_revise 不带 outDir 时还能找到上一批。 */
function rememberRun(dir) {
  const runId = basename(dir)
  const current = readConfig()
  const recentRuns = { ...(current.recentRuns && typeof current.recentRuns === 'object' ? current.recentRuns : {}) }
  recentRuns[runId] = { root: dirname(dir), at: new Date().toISOString() }
  const trimmed = Object.fromEntries(
    Object.entries(recentRuns)
      .sort((a, b) => String(b[1].at).localeCompare(String(a[1].at)))
      .slice(0, 20),
  )
  saveConfig({ recentRuns: trimmed })
}

function knownRoot(runId) {
  const recent = readConfig().recentRuns
  const hit = recent && recent[runId]
  return hit && typeof hit.root === 'string' ? hit.root : null
}

const STYLE_ALIASES = {
  纸感: 'paper', 极简: 'paper',
  极光: 'aurora', 玻璃: 'aurora',
  终端: 'terminal', 仪表盘: 'terminal',
  杂志: 'editorial', 分栏: 'editorial',
  糖果: 'candy', 手账: 'candy',
  粗野: 'brutalist', 海报: 'brutalist',
  冷静: 'mono', 企业: 'mono',
}

function stylesInText(text = '') {
  const out = new Set()
  for (const [alias, id] of Object.entries(STYLE_ALIASES)) if (text.includes(alias)) out.add(id)
  for (const id of Object.keys(STYLE_BY_ID)) if (text.toLowerCase().includes(id)) out.add(id)
  return [...out]
}

/** 「太花」「字小」这类反馈 → 简报补丁 + 风格黑名单。 */
export function interpretFeedback(brief, { reject = '', likes = '', note = '' } = {}) {
  const text = `${reject} ${note}`.toLowerCase()
  const banned = new Set()
  const constraints = []
  const acceptance = []
  const outOfScope = []

  const rules = [
    { re: /(太花|花哨|太亮|刺眼|花里胡哨)/, ban: ['candy', 'aurora'], add: '配色收敛，全页强调色不超过两个' },
    { re: /(太暗|黑乎乎|看不清|深色)/, ban: ['terminal', 'aurora'], add: '浅底深字，户外也看得清' },
    { re: /(字小|看不清字|老花|眼花了)/, ban: [], add: '正文 ≥ 17px，关键数字 ≥ 28px，行高 ≥ 1.7' },
    { re: /(太挤|信息太多|太复杂|功能多|学不会)/, ban: [], add: '首屏只留三块信息，其余收进第二屏' },
    { re: /(太空|太素|没设计感|太普通)/, ban: [], add: '至少一处强视觉记忆点（大标题/主色块/图形）' },
    { re: /(手机|单手|拿不稳)/, ban: [], add: '单手可操作，主按钮在拇指区' },
  ]

  for (const rule of rules) {
    if (!rule.re.test(text)) continue
    rule.ban.forEach((s) => banned.add(s))
    if (rule.add) constraints.push(rule.add)
  }

  if (/(导出|备份|数据给我)/.test(text)) acceptance.push('所有记录一键导出为 JSON，导出后能再导入')
  if (/(登录|注册|账号)/.test(text)) outOfScope.push('任何形式的登录注册')
  if (/(广告|弹窗)/.test(text)) outOfScope.push('任何广告位与弹窗')
  if (/(语音|说一句|说话)/.test(text)) acceptance.push('支持说一句话直接记一条，听错可改')

  for (const id of Object.keys(STYLE_BY_ID)) {
    if (likes.toLowerCase().includes(id)) banned.delete(id)
  }
  for (const [alias, id] of Object.entries(STYLE_ALIASES)) {
    if (likes.includes(alias)) banned.delete(id)
  }

  const next = revise(
    { ...brief, round: brief.round || 1 },
    {
      round: (brief.round || 1) + 1,
      voice: note ? [note] : [],
      objections: reject ? [reject] : [],
      patches: {
        constraints,
        acceptance,
        outOfScope,
        scenario: note && note.length > 4 ? [note] : [],
      },
    },
  )
  next.feedbackLog = [...(brief.feedbackLog || []), { at: new Date().toISOString(), reject, likes, note }]
  return { brief: next, banned: [...banned] }
}

function buildFiles(brief, result, variants, styles) {
  const prompts = Object.fromEntries(variants.map((v) => [v.style.id, promptPack(brief, v.style)]))
  const promptPackMd = [
    '# 提示词包（可以直接粘给任何 AI）',
    '',
    '每套方案一份。想自己继续做，就把对应那段整段复制走。',
    '',
    ...styles.map((s) => `## ${s.name}\n\n\`\`\`text\n${prompts[s.id]}\n\`\`\`\n`),
  ].join('\n')

  const gallery = renderGallery({
    brief,
    variants,
    score: result.score,
    prompts,
    generation: result.round ? 1 : 1,
  })

  return {
    gallery,
    promptPack: promptPackMd,
    briefMd: briefToMarkdown(brief, result.score),
    scoreMd: scoreToMarkdown(result),
    prompts,
  }
}

function makeVariants(brief, count, { preferred, generation, exclude }) {
  const styles = pickStyles(count, { preferred, generation, exclude })
  const entries = sampleEntries(brief)
  return styles.map((style, i) => ({
    style,
    recommended: i === 0,
    ...renderVariant({ brief, style, entries }),
  }))
}

function summaryPayload({ dir, manifest, variants, result, files }) {
  return {
    ok: true,
    runId: basename(dir),
    dir,
    gallery: join(dir, 'gallery.html'),
    startHere: join(dir, 'START-HERE.html'),
    openCmd: join(dir, 'open.cmd'),
    briefFile: join(dir, 'BRIEF.md'),
    score: result.score,
    converged: result.converged,
    rounds: result.rounds.length,
    generation: manifest.generation,
    quality: manifest.quality || null,
    variants: variants.map((v) => ({ id: v.style.id, name: v.style.name, tagline: v.style.tagline, frame: v.style.frame, path: join(dir, 'variants', v.style.id, 'index.html') })),
    objections: result.rounds.flatMap((r) => (r.critique ? r.critique.objections : [])).slice(0, 4),
    voice: result.rounds.flatMap((r) => (r.critique ? r.critique.voice : [])).slice(0, 4),
    briefMarkdown: files.briefMd,
  }
}

function textOut(value) {
  if (value.error) {
    const lines = [`失败：${value.error}`]
    if (value.hint) lines.push(value.hint)
    return [{ type: 'text', text: lines.join('\n') }]
  }
  const lines = [
    `runId：${value.runId}（下次说「不满意」时要带这个）`,
    `已生成 ${value.variants.length} 套方案（第 ${value.generation} 批），简报完整度 ${value.score.total} / ${value.score.threshold}。`,
    ...(value.quality ? [reviewSummary(value.quality)] : []),
    '',
    `先双击这个：${value.startHere}`,
    `全部方案：${value.gallery}`,
    `文字简报：${value.briefFile}`,
    '',
    '方案清单：',
    ...value.variants.map((v, i) => `  ${i + 1}. ${v.name} —— ${v.tagline}\n     ${v.path}`),
  ]
  if (value.banned?.length) lines.push('', `这一批排除了：${value.banned.join('、')}`)
  if (value.voice?.length) {
    lines.push('', '模拟用户说的话：', ...value.voice.map((v) => `  「${v}」`))
  }
  lines.push('', '不满意就直说哪儿不对（太花 / 字小 / 太挤 / 要能导出 / 不喜欢某个风格），我换一批结构，不是换颜色。')
  return [{ type: 'text', text: lines.join('\n') }]
}

export function apply(ctx, pluginConfig = {}) {
  Object.assign(cfg, pluginConfig || {}, readConfig())
  const tools = ctx.tools
  if (!tools || typeof tools.register !== 'function') return

  // 撞名或宿主形状变化时，不能让整个插件因一次 throw 而不加载
  const register = (def) => {
    try {
      tools.register(def)
    } catch (error) {
      console.error(`[dsh-intent-forge] 注册工具失败 ${def && def.name}:`, error && error.message ? error.message : error)
    }
  }

  const resolveRoot = (args) => String(args?.outDir || cfg.outDir)

  register({
    name: 'forge_start',
    description:
      '把一句模糊需求（例如「我想弄个记账的」「帮小店做个能算账的东西」）变成多个不同风格、可直接打开使用的界面方案。插件会自己当架构师，用一个模拟用户智能体替用户提意见、自己迭代收敛，不反问用户。输出：推荐方案 START-HERE.html、方案墙 gallery.html、简报 BRIEF.md、提示词包。',
    parameters: {
      type: 'object',
      properties: {
        wish: { type: 'string', description: '用户的原话，越口语越好，不需要整理' },
        maxRounds: { type: 'number', description: '澄清最多几轮，默认 4' },
        styles: { type: 'number', description: '生成几套方案，默认 5（最多 7）' },
        outDir: { type: 'string', description: '产物目录，省略用配置里的默认值' },
      },
      required: ['wish'],
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render(_args, value) {
        return textOut(value || {})
      },
    },
    execute: async (args) => {
      try {
        const wish = String(args?.wish || '').trim().slice(0, 2000)
        if (!wish) return { error: '需要一句需求，哪怕只有「记账」两个字' }
        const result = clarify(wish, { maxRounds: args?.maxRounds || cfg.maxRounds })
        const count = Math.max(2, Math.min(7, Number(args?.styles) || cfg.styles))
        const root = resolveRoot(args)
        const variants = makeVariants(result.brief, count, {
          preferred: topLiked() || result.brief.themeHint,
          generation: 1,
          exclude: rejectedStyles(),
        })
        const files = buildFiles(result.brief, result, variants, variants.map((v) => v.style))
        const dir = makeRunDir(root, safeSlug(wish))
        const manifest = writeRunArtifacts({ dir, result, variants, prompts: files.prompts, files, generation: 1, expectedStyles: variants.length })
        manifest.roundSummaries = result.rounds.map((r) => ({
          round: r.round,
          score: r.score,
          critique: r.critique ? { voice: r.critique.voice, objections: r.critique.objections, coveredNeeds: r.critique.coveredNeeds, satisfaction: r.critique.satisfaction } : null,
        }))
        manifest.quality = reviewRun(dir)
        writeAtomic(join(dir, 'run.json'), `${JSON.stringify(manifest, null, 2)}\n`)
        rememberRun(dir)
        return summaryPayload({ dir, manifest, variants, result, files })
      } catch (error) {
        return { error: error && error.message ? error.message : String(error) }
      }
    },
  })

  register({
    name: 'forge_revise',
    description:
      '对已生成的方案不满意时用：给一句直白反馈（太花、字太小、太挤、要能导出、不喜欢某个风格），插件会重新当架构师调整简报，并换一批结构不同的方案（新一代，旧方案保留）。',
    parameters: {
      type: 'object',
      properties: {
        runId: { type: 'string', description: '上一次生成的目录名（forge_start 返回的 runId）' },
        reject: { type: 'string', description: '哪里不满意，用户原话' },
        likes: { type: 'string', description: '喜欢哪一套或哪种感觉，可空' },
        note: { type: 'string', description: '补充要求，可空' },
        styles: { type: 'number', description: '这一批出几套，默认同上一次' },
        outDir: { type: 'string', description: '产物根目录，默认同上一次' },
      },
      required: ['runId'],
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render(_args, value) {
        return textOut(value || {})
      },
    },
    execute: async (args) => {
      const runId = String(args?.runId || '')
      const root = args?.outDir ? String(args.outDir) : knownRoot(runId) || cfg.outDir
      try {
        const reject = String(args?.reject || '')
        const likes = String(args?.likes || '')
        const note = String(args?.note || '')
        if (!reject && !likes && !note) {
          return { error: '至少给一句哪里不满意', hint: '比如「太花，字小」或「喜欢纸感那套」——只说 runId 我会再出一批雷同的。' }
        }
        const { manifest } = loadRun(root, runId)
        const baseBrief = manifest.brief
        const { brief, banned } = interpretFeedback(baseBrief, { reject, likes, note })
        const likedNow = stylesInText(likes)
        bumpPrefs({ liked: likedNow, rejected: banned })
        const generation = (manifest.generation || 1) + 1
        const score = scoreBrief(brief)
        const roundSummaries = [...(manifest.roundSummaries || [])]
        const nextRound = (roundSummaries.at(-1)?.round || 0) + 1
        roundSummaries.push({
          round: nextRound,
          score,
          critique: {
            voice: [reject || note].filter(Boolean),
            objections: reject ? [reject] : [],
            coveredNeeds: [],
            satisfaction: null,
          },
        })
        brief.round = nextRound
        const result = {
          brief,
          score,
          converged: score.total >= score.threshold,
          seed: manifest.seed,
          rounds: roundSummaries,
        }
        const count = Math.max(2, Math.min(7, Number(args?.styles) || (manifest.variants || []).length || cfg.styles))
        const excluded = [...new Set([...banned, ...rejectedStyles().filter((id) => !likedNow.includes(id))])]
        const variants = makeVariants(brief, count, {
          preferred: likedNow[0] || topLiked() || brief.themeHint,
          generation,
          exclude: excluded,
        })
        const files = buildFiles(brief, result, variants, variants.map((v) => v.style))
        const dir = makeRunDir(root, safeSlug(`${baseBrief.wish}-g${generation}`))
        const nextManifest = writeRunArtifacts({
          dir,
          result,
          variants,
          prompts: files.prompts,
          files,
          generation,
          expectedStyles: variants.length,
          derivedFrom: basename(runId),
        })
        nextManifest.roundSummaries = roundSummaries
        nextManifest.quality = reviewRun(dir)
        writeAtomic(join(dir, 'run.json'), `${JSON.stringify(nextManifest, null, 2)}\n`)
        rememberRun(dir)
        const payload = summaryPayload({ dir, manifest: nextManifest, variants, result, files })
        payload.banned = banned
        payload.feedback = { reject, likes, note }
        return payload
      } catch (error) {
        const available = listRuns(root, 8).map((r) => r.runId)
        return {
          error: error && error.message ? error.message : String(error),
          hint: available.length
            ? `可用 runId：${available.join('、')}`
            : `产物目录 ${root} 下还没有批次，先调 forge_start。`,
        }
      }
    },
  })

  register({
    name: 'forge_status',
    description: '列出已经生成过的方案批次（目录、评分、方案数），或查看指定批次的详情与文件路径。',
    parameters: {
      type: 'object',
      properties: {
        runId: { type: 'string', description: '省略则列出全部' },
        outDir: { type: 'string', description: '产物根目录' },
      },
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render(_args, value) {
        if (value.error) return [{ type: 'text', text: `失败：${value.error}` }]
        if (value.runs) {
          if (!value.runs.length) return [{ type: 'text', text: `还没有任何批次。产物目录：${value.root}` }]
          return [
            {
              type: 'text',
              text: [`共 ${value.runs.length} 批（最近在前）：`, ...value.runs.map((r) => `  ${r.runId} · ${r.title || '—'} · 评分 ${r.score} · ${r.variants} 套 · 第 ${r.generation} 批\n    ${r.dir}`)].join('\n'),
            },
          ]
        }
        return [{ type: 'text', text: `批次 ${value.runId}\n评分 ${value.score.total}\n推荐方案 ${value.startHere}\n方案墙 ${value.gallery}\n方案：\n${value.variants.map((v) => `  - ${v.name}：${v.path}`).join('\n')}` }]
      },
    },
    execute: async (args) => {
      try {
        const runId = String(args?.runId || '')
        const root = args?.outDir ? String(args.outDir) : knownRoot(runId) || cfg.outDir
        if (!runId) return { runs: listRuns(root, 20), root }
        const { dir, manifest } = loadRun(root, runId)
        const score = manifest.score || { total: '—', threshold: '—' }
        const variants = Array.isArray(manifest.variants) ? manifest.variants : []
        return {
          runId: basename(dir),
          dir,
          score,
          startHere: join(dir, 'START-HERE.html'),
          gallery: join(dir, 'gallery.html'),
          variants: variants.map((v) => ({ name: v.name, path: join(dir, v.path) })),
        }
      } catch (error) {
        return { error: error && error.message ? error.message : String(error) }
      }
    },
  })
}

export const config = cfg