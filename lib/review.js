/**
 * 交付自检：不看「需求问得够不够」，只看「这批东西能不能直接交货」。
 *
 * 100 分制，九个维度，门槛 95。低于 95 不改分数、不藏问题，直接把缺的那几项
 * 写在工具返回里，下一轮接着补。
 *
 * 跑法（对任意一批产物）：node scripts/review.mjs <run目录>
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const read = (file) => {
  try { return readFileSync(file, 'utf8') } catch { return '' }
}

/** 递归收集可读文本文件：隐私检查不能只看根目录那五个。 */
function textFiles(dir, limit = 400) {
  const out = []
  const walk = (d) => {
    if (out.length >= limit) return
    let names = []
    try { names = readdirSync(d) } catch { return }
    for (const name of names) {
      if (out.length >= limit) return
      const p = join(d, name)
      try {
        const st = statSync(p)
        if (st.isDirectory()) walk(p)
        else if (st.size < 1000000 && /\.(html|md|json|txt|csv|js)$/i.test(name)) out.push(p)
      } catch {}
    }
  }
  walk(dir)
  return out
}

const PERSONAL = new RegExp([
  'ton' + 'gyu',
  'D:' + '\\\\我的',
  'C:' + '\\\\Users' + '\\\\',
  'gho_[A-Za-z0-9]{10,}',
  'sk-[A-Za-z0-9]{16,}',
].join('|'), 'i')

function dim(id, weight, label, run) {
  let ratio = 0
  let issues = []
  try {
    const res = run()
    if (typeof res === 'number') ratio = Math.max(0, Math.min(1, res))
    else if (res && typeof res === 'object') {
      ratio = Math.max(0, Math.min(1, Number(res.ratio) || 0))
      issues = res.issues || []
    }
  } catch (error) {
    issues = [String(error && error.message)]
  }
  return { id, weight, label, ratio, issues, points: Number((weight * ratio).toFixed(1)) }
}

export function reviewRun(dir) {
  const manifest = JSON.parse(read(join(dir, 'run.json')) || '{}')
  const variants = Array.isArray(manifest.variants) ? manifest.variants : []
  const brief = manifest.brief || {}
  const styleIds = variants.map((v) => v.id)
  const expectedStyles = Math.max(Number(manifest.expectedStyles) || 0, styleIds.length)

  const dims = [
    dim('variants', 15, '每套原型都能独立打开', () => {
      const issues = []
      const onDisk = (() => {
        try {
          return readdirSync(join(dir, 'variants')).filter((n) => {
            try { return statSync(join(dir, 'variants', n)).isDirectory() } catch { return false }
          })
        } catch { return [] }
      })()
      const missingDir = styleIds.filter((id) => !onDisk.includes(id))
      const extraDir = onDisk.filter((id) => !styleIds.includes(id))
      if (styleIds.length < expectedStyles) issues.push(`应有 ${expectedStyles} 套，清单只剩 ${styleIds.length} 套`)
      for (const id of missingDir) issues.push(`清单里有 ${id}，但目录不见了`)
      for (const id of extraDir) issues.push(`目录里有 ${id}，但清单里没登记`)
      let ok = 0
      for (const id of styleIds) {
        const html = read(join(dir, 'variants', id, 'index.html'))
        if (!html) { issues.push(`清单里有 ${id}，但它的 index.html 不见了`); continue }
        const script = html.match(/<script>([\s\S]*?)<\/script>/i)
        if (!script) { issues.push(`${id} 缺内联脚本，页面不会有交互`); continue }
        try {
          new Function(script[1])
        } catch (error) {
          issues.push(`${id} 内联脚本语法错误：${error.message}`)
          continue
        }
        const good = /<!doctype html>/i.test(html) && html.includes('data-screen') && html.includes('localStorage') && html.includes('name="viewport"')
        if (good) ok += 1
        else issues.push(`${id} 缺 doctype / 切页 / 存储降级 / viewport 之一`)
      }
      const total = Math.max(expectedStyles, styleIds.length, onDisk.length, 1)
      return { ratio: ok / total, issues }
    }),

    dim('traceability', 10, '每条需求和功能都有页面落点', () => {
      const must = Array.isArray(brief.mustHave) ? brief.mustHave : []
      const features = (Array.isArray(brief.featureBlocks) ? brief.featureBlocks : [])
        .flatMap((block) => block.featureIds || [block.id])
        .filter(Boolean)
      const missing = []
      for (const id of styleIds) {
        const html = read(join(dir, 'variants', id, 'index.html'))
        const requirements = new Set([...html.matchAll(/data-requirement="([^"]+)"/g)].map((m) => m[1]))
        const featureSet = new Set([...html.matchAll(/data-feature="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)))
        for (const item of must) if (!requirements.has(item.id)) missing.push(`${id} 缺需求标记 ${item.id}`)
        for (const feature of features) if (!featureSet.has(feature)) missing.push(`${id} 缺功能标记 ${feature}`)
      }
      const total = styleIds.length * (must.length + features.length) || 1
      return { ratio: (total - missing.length) / total, issues: missing.slice(0, 10) }
    }),

    dim('entry', 10, '推荐方案可直接双击', () => {
      const start = join(dir, 'START-HERE.html')
      const first = styleIds[0] ? read(join(dir, 'variants', styleIds[0], 'index.html')) : ''
      if (!existsSync(start)) return { ratio: 0, issues: ['缺 START-HERE.html'] }
      if (first && read(start) !== first) return { ratio: 0.5, issues: ['START-HERE 与推荐方案不一致'] }
      return 1
    }),

    dim('gallery', 10, '方案墙能串起所有方案', () => {
      const gallery = read(join(dir, 'gallery.html'))
      if (!gallery) return { ratio: 0, issues: ['缺 gallery.html'] }
      const refs = new Set([...gallery.matchAll(/variants\/([a-z0-9_-]+)\/index\.html/gi)].map((m) => m[1]))
      const issues = []
      for (const id of styleIds) if (!refs.has(id)) issues.push(`方案墙缺 ${id}`)
      for (const id of refs) {
        if (!styleIds.includes(id)) issues.push(`方案墙引用了清单里没有的 ${id}`)
        else if (!existsSync(join(dir, 'variants', id, 'index.html'))) issues.push(`方案墙指向的 ${id} 目录里没有页面`)
      }
      return { ratio: issues.length ? 0.4 : 1, issues }
    }),

    dim('brief', 15, '简报八件套齐全', () => {
      const need = [
        ['goal', brief.goal && brief.goal.length > 8],
        ['users', brief.users],
        ['scenario', Array.isArray(brief.scenario) && brief.scenario.length >= 2],
        ['mustHave', Array.isArray(brief.mustHave) && brief.mustHave.length >= 3],
        ['outOfScope', Array.isArray(brief.outOfScope) && brief.outOfScope.length >= 2],
        ['acceptance', Array.isArray(brief.acceptance) && brief.acceptance.length >= 3],
        ['risks', Array.isArray(brief.risks) && brief.risks.length >= 2],
        ['constraints', Array.isArray(brief.constraints) && brief.constraints.length >= 2],
      ]
      const missing = need.filter(([, ok]) => !ok).map(([k]) => k)
      return { ratio: (need.length - missing.length) / need.length, issues: missing.map((k) => `简报缺 ${k}`) }
    }),

    dim('audit-trail', 10, '过程可审计', () => {
      const issues = []
      if (!existsSync(join(dir, 'SCORECARD.md'))) issues.push('缺 SCORECARD.md')
      const rounds = (() => { try { return readdirSync(join(dir, 'rounds')).filter((f) => /^r\d+\.json$/.test(f)) } catch { return [] } })()
      if (!rounds.length) issues.push('缺 rounds/r*.json')
      if (!existsSync(join(dir, 'BRIEF.md'))) issues.push('缺 BRIEF.md')
      return { ratio: 1 - issues.length / 3, issues }
    }),

    dim('prompts', 10, '提示词包覆盖每套方案', () => {
      const pack = read(join(dir, 'PROMPT-PACK.md'))
      if (!pack) return { ratio: 0, issues: ['缺 PROMPT-PACK.md'] }
      const missing = styleIds.filter((id) => {
        const name = (variants.find((v) => v.id === id) || {}).name || id
        return !pack.includes(name) && !pack.includes(id)
      })
      return { ratio: missing.length ? (styleIds.length - missing.length) / styleIds.length : 1, issues: missing.map((id) => `提示词缺 ${id}`) }
    }),

    dim('self-contained', 10, '原型不依赖网络', () => {
      const bad = []
      for (const id of styleIds) {
        const html = read(join(dir, 'variants', id, 'index.html'))
        if (/<script[^>]+src=/i.test(html) || /<link[^>]+href=/i.test(html) || /src="https?:/i.test(html)) bad.push(id)
      }
      return { ratio: bad.length ? 0.3 : 1, issues: bad.map((id) => `${id} 引了外部资源`) }
    }),

    dim('mobile', 5, '手机能用', () => {
      const sample = styleIds[0] ? read(join(dir, 'variants', styleIds[0], 'index.html')) : ''
      const ok = sample.includes('name="viewport"') && sample.includes('min-height:46px')
      return { ratio: ok ? 1 : 0.5, issues: ok ? [] : ['缺 viewport 或触控尺寸'] }
    }),

    dim('privacy', 5, '不含个人路径与密钥', () => {
      const files = textFiles(dir).map(read)
      const hit = files.some((t) => PERSONAL.test(t) || PERSONAL.test(t.replace(/\\\\/g, '\\')))
      return { ratio: hit ? 0 : 1, issues: hit ? ['产物里出现了个人路径/密钥特征'] : [] }
    }),
  ]

  const raw = dims.reduce((s, d) => s + d.points, 0)
  // 一票否决：结构性缺失（缺原型/入口/清单不一致）或任一维低于 60%，总分再高也不算过
  const critical = dims.some((d) => ['variants', 'entry', 'gallery', 'traceability'].includes(d.id) && d.ratio < 1)
  const weak = dims.filter((d) => d.ratio < 0.6)
  const failed = critical || weak.length > 0
  const score = Number((failed ? Math.min(raw, 89.9) : raw).toFixed(1))
  const issues = dims.flatMap((d) => d.issues)
  return {
    score,
    threshold: 95,
    pass: score >= 95 && !failed,
    critical,
    weak: weak.map((d) => d.id),
    dims: dims.map(({ id, label, weight, points, ratio }) => ({ id, label, weight, points, ratio: Number(ratio.toFixed(2)) })),
    issues,
    checkedAt: new Date().toISOString(),
  }
}

export function reviewSummary(review) {
  const failed = review.dims.filter((d) => d.ratio < 1)
  const head = `交付自检：${review.score}/100（门槛 ${review.threshold}）${review.pass ? ' 通过' : ' 未达标'}`
  if (review.critical) return `${head}\n⚠ 结构性缺失，按不合格处理：${review.issues.slice(0, 3).join('；')}`
  if (review.weak?.length) return `${head}\n⚠ 有维度低于 60%，按不合格处理：${review.weak.join('、')}`
  if (!failed.length) return head
  return `${head}\n未满项：${failed.map((d) => `${d.label} ${d.points}/${d.weight}`).join('；')}`
}