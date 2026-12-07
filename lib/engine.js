/**
 * The forge engine: pure functions, no IO, no network.
 *
 *   analyze(wish)  →  signals
 *   makeBrief()    →  Brief          (architect)
 *   advocate()     →  critique       (simulated user agent, speaks in first person)
 *   revise()       →  Brief'         (merge, dedupe, cap complexity)
 *   scoreBrief()   →  Score          (8 dimensions + penalties)
 *   clarify()      →  full loop, auditable round by round
 *
 * Determinism matters: same wish + same seed ⇒ same run. That is what makes the
 * "simulated user" testable instead of theatre.
 */

import { ARCHETYPES, DOMAINS, GENERIC, KEYWORDS, STYLE_HINTS } from './domains.js'

/* ------------------------------------------------------------------ utils */

export function hash32(str) {
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clean = (s = '') => String(s).replace(/\s+/g, ' ').trim()
const uniq = (arr) => [...new Set(arr.filter(Boolean))]

function takeSeed(list, n, rand) {
  const pool = [...list]
  const out = []
  while (pool.length && out.length < n) {
    const i = Math.floor(rand() * pool.length)
    out.push(pool.splice(i, 1)[0])
  }
  return out
}

/* ---------------------------------------------------------------- analyze */

const PLATFORM_RULES = [
  { key: 'mobile', label: '手机', words: ['手机', '安卓', 'android', 'ios', 'iphone', '小程序', '微信里', '竖屏'] },
  { key: 'desktop', label: '电脑', words: ['电脑', '桌面', 'exe', 'windows', 'pc'] },
  { key: 'web', label: '网页', words: ['网页', '网站', '浏览器', 'web', '在线'] },
]

const AUDIENCE_RULES = [
  { key: 'self', label: '我自己', words: ['我', '自己', '个人', '自用'] },
  { key: 'customers', label: '我的客户', words: ['客户', '顾客', '用户', '大家', '客人', '熟客'] },
  { key: 'team', label: '我和同事', words: ['同事', '团队', '员工', '我们'] },
]

const VAGUE = ['不知道', '随便', '看着办', '你决定', '都行', '差不多', '说不好', '大概', '搞一个', '弄一个', '整一个']

export function analyze(wish) {
  const text = clean(wish)
  const lower = text.toLowerCase()

  const domainScores = {}
  for (const [key, words] of Object.entries(KEYWORDS)) {
    let hits = 0
    for (const w of words) if (lower.includes(w.toLowerCase())) hits += 1
    domainScores[key] = hits
  }
  const ranked = Object.entries(domainScores).sort((a, b) => b[1] - a[1])
  let domainKey = 'generic'
  if (ranked[0] && ranked[0][1] > 0) domainKey = ranked[0][0]
  const domain = DOMAINS[domainKey] || GENERIC
  const secondary = ranked[1] && ranked[1][1] >= Math.max(1, ranked[0][1] * 0.6) ? ranked[1][0] : null

  // 「不要打卡 / 别让我注册」——否定词是需求，不是噪音
  const negations = []
  for (const m of text.matchAll(/(?:不想要|不要|不想|不用|别)([^，。,.!！?？\s]{1,8})/g)) {
    const term = m[1].replace(/^(让|我|给|再|老是)+/, '').slice(0, 6)
    if (term) negations.push(term)
  }

  let platform = '手机 + 网页'
  for (const rule of PLATFORM_RULES) {
    if (rule.words.some((w) => lower.includes(w))) { platform = rule.label; break }
  }

  let audience = '我自己'
  for (const rule of AUDIENCE_RULES) {
    if (rule.key !== 'self' && rule.words.some((w) => lower.includes(w))) { audience = rule.label; break }
  }
  if (domainKey === 'shop') audience = audience === '我自己' ? '我和熟客' : audience

  const styleMentions = []
  for (const [style, words] of Object.entries(STYLE_HINTS)) {
    if (words.some((w) => lower.includes(w))) styleMentions.push(style)
  }

  const vagueHits = VAGUE.filter((w) => lower.includes(w))
  const huge = /(微信|平台|系统|商城|app store|一套|完整|全流程|生态)/i.test(text) && text.length < 60
  const money = /(收费|赚钱|卖|付费|订阅|会员|变现)/.test(text)

  return {
    wish: text,
    domainKey,
    domainLabel: domain.label,
    archetype: domain.archetype,
    domainScores,
    secondaryDomain: secondary,
    negations,
    platform,
    audience,
    styleMentions,
    vagueHits,
    huge,
    monetize: money,
    brevity: text.length,
    matchedKeywords: ranked[0] ? ranked[0][1] : 0,
    confidence: !ranked[0] || ranked[0][1] === 0 ? 0.35 : Math.min(0.55 + ranked[0][1] * 0.1, 0.95),
  }
}

/**
 * 从一句话里抽取「分组 + 条目」清单（只用于 docs 领域）。
 * 能抽到就渲染真实条目，抽不到走领域示例。
 */
export function extractCollection(wish) {
  const text = String(wish || '')
  const groupNames = []
  const gm = text.match(/(?:分成|分为|分作)\s*([^。！？!?]*?)\s*[一二三四五六七八九十百\d]*\s*个?\s*(?:层|大类|大块|组别|个组|个部分|部分|类|块)/)
  if (gm) {
    groupNames.push(
      ...gm[1]
        .split(/[/、,，\s]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .filter((s) => !/^[一二三四五六七八九十百\d]+$/.test(s)),
    )
  }
  const im = text.match(/(?:分别是|包括|涵盖|包含)[:：]?\s*([^。！？!?\n]*?)(?:分成|分为|分作|。|！|？|$)/)
  const itemNames = []
  if (im) {
    itemNames.push(
      ...im[1]
        .split(/[、,，]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .filter((s) => !/^(?:十九|[一二三四五六七八九十百\d]+)\s*门/.test(s))
        .filter((s) => s.length >= 2),
    )
  }
  const cleaned = itemNames.map((s) => s.replace(/^(?:有|即|包括|涵盖|包含)[:：]?\s*/, '').trim()).filter(Boolean)
  const groups = []
  if (cleaned.length) {
    const names = groupNames.length ? groupNames : ['目录']
    const per = Math.ceil(cleaned.length / names.length)
    names.forEach((name, i) => {
      groups.push({ name, items: cleaned.slice(i * per, (i + 1) * per).map((title) => ({ title })) })
    })
  }
  return { groups, ok: groups.length > 0 && groups.some((g) => g.items.length) }
}

/* ----------------------------------------------------------------- brief */

export function makeBrief(signals, rand = rng(hash32(signals.wish))) {
  const domain = DOMAINS[signals.domainKey] || GENERIC
  const arche = ARCHETYPES[domain.archetype] || ARCHETYPES.tool
  const seeds = takeSeed(domain.scenarioSeeds, 2, rand)
  const negated = signals.negations || []
  const blockedByUser = (n) => negated.some((t) => n.say.includes(t) || n.feature.includes(t))
  const must = takeSeed(domain.latentNeeds, 3, rand)
    .filter((n) => !blockedByUser(n))
    .map((n) => ({
      id: n.id,
      title: n.feature,
      why: n.say,
      weight: n.weight,
    }))
  // 每个方案都必须能导出，不然「验收要 Excel 打开」在原型里没有落点（文档站无记录可导出，跳过）
  if (domain.key !== 'docs' && !must.some((m) => m.id === 'export')) {
    must.push({ id: 'export', title: '一键导出 CSV / JSON', why: '数据得能拿走，不然哪天不用了全没了', weight: 7 })
  }

  const brief = {
    id: hash32(`${signals.wish}|brief`).toString(16),
    wish: signals.wish,
    title: `${domain.appNoun} · ${signals.wish.slice(0, 12)}${signals.wish.length > 12 ? '…' : ''}`,
    domainKey: domain.key,
    domainLabel: domain.label,
    archetype: arche.id,
    featureBlocks: domain.featureBlocks || [],
    appNoun: domain.appNoun,
    entryNoun: domain.entryNoun,
    goal: domain.goal,
    users: `${signals.audience}（${signals.platform}为主）`,
    scenario: uniq([...seeds, `想不起来上次${domain.entryNoun}记了啥的时候`]),
    mustHave: must,
    niceToHave: [],
    outOfScope: uniq([...domain.outOfScopeDefaults, ...negated.map((t) => `不做「${t}」`)]),
    constraints: [...domain.constraintDefaults],
    acceptance: takeSeed(domain.acceptanceSeeds, 2, rand),
    risks: takeSeed(domain.risks, 2, rand),
    openQuestions: [],
    tone: domain.tone,
    themeHint: signals.styleMentions[0] || domain.themeHint,
    monetize: signals.monetize,
    platform: signals.platform,
    audience: signals.audience,
    round: 1,
    // 哪些东西是「我替你先定的」：评分时只按 0.5 计入，避免自己写的东西自己给自己打分。
    origin: {
      scenario: 3,
      features: must.length,
      boundary: domain.outOfScopeDefaults.length,
      constraints: domain.constraintDefaults.length,
      acceptance: 2,
      risk: 2,
    },
  }

  if (signals.huge) {
    brief.scopeTiers = [
      {
        name: '周末版',
        promise: '一个人、一个屏幕、一件事做透',
        includes: ['单用户、本地存储', '核心流程 1 条', '无账号无后端'],
      },
      {
        name: '两周版',
        promise: '加上数据沉淀与导出，能长期用',
        includes: ['本地数据库 + 导出', '设置与个性化', '弱网可用'],
      },
      {
        name: '完整版',
        promise: '多端、多人、可运营',
        includes: ['账号与同步', '多角色权限', '运营后台'],
      },
    ]
    brief.outOfScope.push('一次性做完「完整版」——先跑通周末版再谈')
    brief.openQuestions.push('完整版需要团队与预算，先按周末版验证是否真有人用')
  }

  if (signals.vagueHits.length) {
    brief.openQuestions.push(
      `你说过「${signals.vagueHits[0]}」——这一条我按最常见用法先定了，做出来你看着改`,
    )
  }

  if (signals.brevity < 8) {
    brief.goal = `${domain.goal}（你的描述很短，我先按最常见场景补全）`
  }
  if (signals.secondaryDomain && DOMAINS[signals.secondaryDomain]) {
    brief.openQuestions.push(
      `你还提到了「${DOMAINS[signals.secondaryDomain].label}」，这一版先只做「${domain.label}」的主流程，另一个等这版用顺了再加`,
    )
  }
  brief.negations = negated
  if (domain.key === 'docs') brief.collection = extractCollection(signals.wish)

  return brief
}

/* --------------------------------------------------------------- advocate */

function coverage(brief, domain) {
  const have = new Set(brief.mustHave.map((m) => m.id))
  const negated = brief.negations || []
  const blocked = (n) => negated.some((t) => n.say.includes(t) || n.feature.includes(t))
  const top = [...domain.latentNeeds].filter((n) => !blocked(n)).sort((a, b) => b.weight - a.weight).slice(0, 6)
  const covered = top.filter((n) => have.has(n.id))
  const total = top.reduce((s, n) => s + n.weight, 0)
  const got = covered.reduce((s, n) => s + n.weight, 0)
  return { ratio: total ? got / total : 0, top, covered: covered.map((n) => n.id) }
}

const GENERIC_POLISH = {
  scenario: ['在手机上临时要弄一下', '重复做同一件事做烦了', '想把结果直接发给别人'],
  constraints: ['按钮不小于 44px，单手能点到', '断网也能用，数据不离开这台设备', '首屏不用等，打开就能操作', '不弹通知、不打扰'],
  acceptance: ['从打开到完成主流程不超过 3 步', '关掉再打开，之前的东西还在', '第一次用的人 30 秒内能自己完成', '出错时告诉我是哪一步、怎么改'],
  risks: ['输入不规整时直接报错，用户就跑了', '功能越加越多，首屏变得没法看'],
}

/**
 * The simulated user. It never asks the real user anything; it answers on their
 * behalf, in their voice, and hands the architect concrete patches.
 */
export function advocate(brief, { round = 2, rand = rng(hash32(brief.id + round)) } = {}) {
  const domain = DOMAINS[brief.domainKey] || GENERIC
  const cov = coverage(brief, domain)
  const unmet = cov.top.filter((n) => !cov.covered.includes(n.id))
  const quota = round <= 2 ? 3 : 2
  const picked = [...unmet].sort((a, b) => b.weight - a.weight).slice(0, quota)

  const voice = []
  const objections = []
  const patches = { mustHave: [], niceToHave: [], scenario: [], acceptance: [], outOfScope: [], constraints: [], risks: [], dealBreakers: [] }

  for (const need of picked) {
    patches.mustHave.push({ id: need.id, title: need.feature, why: need.say, weight: need.weight })
    voice.push(need.say)
    if (need.dim === 'scenario') patches.scenario.push(need.say.replace(/[。！]$/, ''))
    if (need.dim === 'constraints') patches.constraints.push(need.feature)
  }

  // deal-breakers: at most two new ones per round, phrased as boundaries
  const known = new Set(brief.outOfScope)
  const breakers = takeSeed(domain.dealBreakers.filter((b) => !known.has(b)), 2, rand)
  for (const b of breakers) {
    patches.dealBreakers.push(b)
    objections.push(`有一条我得说清楚：${b}，那我就不用。`)
  }

  // complexity protest — the thing novice users actually say
  if (brief.mustHave.length + patches.mustHave.length > 7) {
    objections.push('你给我的功能太多了，我记不住，能不能就留最常用的那几个？')
    patches.trimTo = 7
  }

  // acceptance: what would make the user trust it
  if (round >= 2 && patches.acceptance.length === 0) {
    patches.acceptance.push(`我随便点两下也不能出错（${brief.entryNoun}不能丢）`)
  }
  if (round >= 3) {
    patches.acceptance.push('断网、关掉再打开，之前记的都还在')
  }

  // 打磨轮：潜需求覆盖完之后，用户还会补场景 / 验收 / 硬要求 / 担心的事
  const ok = (s) => !(brief.negations || []).some((t) => s.includes(t))
  const pickNew = (pool, have) => [...pool].find((x) => !have.includes(x) && ok(x))

  if (brief.scenario.length < 4) {
    const s = pickNew([...domain.scenarioSeeds, ...GENERIC_POLISH.scenario], brief.scenario)
    if (s) {
      patches.scenario.push(s)
      voice.push(`我一般是这样用的：${s}`)
    }
  }
  if (brief.acceptance.length < 4) {
    const a = pickNew([...domain.acceptanceSeeds, ...GENERIC_POLISH.acceptance], brief.acceptance)
    if (a) {
      patches.acceptance.push(a)
      voice.push(`验收我就认一条：${a}`)
    }
  }
  if (brief.constraints.length < 5) {
    const c = pickNew([...domain.constraintDefaults, ...GENERIC_POLISH.constraints], brief.constraints)
    if (c) {
      patches.constraints.push(c)
      voice.push(`还有个硬要求：${c}`)
    }
  }
  if (brief.risks.length < 3) {
    const r = pickNew([...domain.risks, ...GENERIC_POLISH.risks], brief.risks)
    if (r) patches.risks.push(r)
  }

  const satisfaction = Math.min(0.98, cov.ratio + picked.length * 0.06)
  return {
    round,
    persona: `${brief.audience}，主要用${brief.platform}`,
    voice,
    objections,
    patches,
    satisfaction: Number(satisfaction.toFixed(2)),
    coveredNeeds: cov.covered,
    notes: picked.length ? [] : ['该领域的高权重潜需求已经覆盖完了，剩下的是打磨。'],
  }
}

/* ---------------------------------------------------------------- revise */

function mergeUnique(list, additions, key = (x) => (typeof x === 'string' ? x : x.title)) {
  const seen = new Map()
  for (const item of list) seen.set(key(item), item)
  for (const item of additions || []) {
    const k = key(item)
    if (!seen.has(k)) seen.set(k, item)
  }
  return [...seen.values()]
}

export function revise(brief, critique) {
  const p = critique.patches || {}
  const next = {
    ...brief,
    mustHave: mergeUnique(brief.mustHave, p.mustHave, (m) => m.id || m.title),
    niceToHave: mergeUnique(brief.niceToHave, p.niceToHave, (m) => m.id || m.title),
    scenario: uniq([...brief.scenario, ...(p.scenario || [])]).slice(0, 5),
    acceptance: uniq([...brief.acceptance, ...(p.acceptance || [])]).slice(0, 5),
    outOfScope: uniq([...brief.outOfScope, ...(p.outOfScope || [])]).slice(0, 8),
    constraints: uniq([...brief.constraints, ...(p.constraints || [])]).slice(0, 6),
    risks: uniq([...brief.risks, ...(p.risks || [])]).slice(0, 5),
    dealBreakers: uniq([...(brief.dealBreakers || []), ...(p.dealBreakers || [])]).slice(0, 6),
    round: brief.round + 1,
    history: [...(brief.history || []), { round: critique.round, voice: critique.voice, objections: critique.objections }],
  }

  // complexity cap: keep the heaviest 7 must-haves, demote the rest
  const cap = p.trimTo || 7
  if (next.mustHave.length > cap) {
    const sorted = [...next.mustHave].sort((a, b) => (b.weight || 5) - (a.weight || 5))
    const keep = sorted.slice(0, cap)
    const drop = sorted.slice(cap)
    next.mustHave = keep
    next.niceToHave = mergeUnique(next.niceToHave, drop.map((d) => ({ ...d, why: `${d.why}（先记着，之后再做）` })))
    next.acceptance = uniq([...next.acceptance, '常用功能都在第一屏，不常用的收进「更多」']).slice(0, 5)
  }
  return next
}

/* ----------------------------------------------------------------- score */

const DIM_WEIGHTS = {
  goal: 0.16,
  user: 0.1,
  scenario: 0.14,
  features: 0.22,
  boundary: 0.1,
  constraints: 0.1,
  acceptance: 0.12,
  risk: 0.06,
}

/** 只有「模拟用户逼出来的新增」才算满分证据；架构师先填的默认值只算 50%。 */
const DEFAULT_CREDIT = 0.5

function earned(count, origin, target) {
  const fresh = Math.max(0, count - Math.min(count, origin))
  const credit = Math.min(count, origin) * DEFAULT_CREDIT
  return Math.min(1, (credit + fresh) / Math.max(1, target))
}

/** 复读机检测：同一句话抄八遍不算八个需求。 */
function uniqueness(items) {
  const vals = items.map((x) => (typeof x === 'string' ? x.trim() : JSON.stringify(x)))
  return Math.max(0.25, new Set(vals).size / Math.max(1, vals.length))
}

const MEASURABLE = /\d|≤|≥|以内|不超过|至少|实时|保留|完整|导出|复制|保存|出现|显示|不丢|不报错|一步|两步/

function measurability(items) {
  if (!items.length) return 0
  return items.filter((s) => MEASURABLE.test(s)).length / items.length
}

export function scoreBrief(brief) {
  const domain = DOMAINS[brief.domainKey] || GENERIC
  const o = brief.origin || { scenario: 2, features: 2, boundary: 2, constraints: 2, acceptance: 1, risk: 1 }
  const featTarget = Math.min(6, Math.max(4, domain.latentNeeds.length - 2))

  const dims = {
    goal: clean(brief.goal).length >= 10 && !/^tbd$/i.test(clean(brief.goal)) ? 1 : 0.4,
    user: clean(brief.users).length >= 6 && !/^tbd$/i.test(clean(brief.users)) ? 1 : 0.5,
    scenario: earned(brief.scenario.length, o.scenario, 4) * uniqueness(brief.scenario),
    features:
      earned(brief.mustHave.length, o.features, featTarget) *
      (brief.mustHave.every((m) => m.why && m.why.length > 4) ? 1 : 0.85) *
      uniqueness(brief.mustHave.map((m) => m.why || '')),
    boundary: earned(brief.outOfScope.length, o.boundary, 4) * uniqueness(brief.outOfScope),
    constraints: earned(brief.constraints.length, o.constraints, 4) * uniqueness(brief.constraints),
    acceptance: earned(brief.acceptance.length, o.acceptance, 4) * uniqueness(brief.acceptance) * Math.max(0.3, measurability(brief.acceptance)),
    risk: earned(brief.risks.length, o.risk, 3) * uniqueness(brief.risks),
  }

  const penalties = {}
  if (brief.wish.length < 8 && brief.domainKey === 'generic') penalties.vagueWish = 0.08
  if (brief.domainKey === 'generic') penalties.genericDomain = 0.04
  if (brief.mustHave.length > 7) penalties.tooManyFeatures = 0.06
  if (brief.acceptance.some((a) => a.length < 6)) penalties.weakAcceptance = 0.03

  // 灌水惩罚：把 8 个维度全填成车轱辘话，长度会暴涨，分数反而被压下去。
  const blob = [
    brief.goal,
    brief.users,
    ...brief.scenario,
    ...brief.mustHave.map((m) => `${m.title}${m.why}`),
    ...brief.outOfScope,
    ...brief.constraints,
    ...brief.acceptance,
    ...brief.risks,
  ].join('')
  const lengthCap = Math.min(1, 1200 / Math.max(120, blob.length))

  let total = 0
  for (const [k, w] of Object.entries(DIM_WEIGHTS)) total += (dims[k] || 0) * w
  total = (total - Object.values(penalties).reduce((s, v) => s + v, 0)) * lengthCap

  return {
    total: Number(Math.max(0, Math.min(1, total)).toFixed(3)),
    dims: Object.fromEntries(Object.entries(dims).map(([k, v]) => [k, Number(v.toFixed(2))])),
    penalties: { ...penalties, ...(lengthCap < 0.95 ? { filler: Number((1 - lengthCap).toFixed(2)) } : {}) },
    lengthCap: Number(lengthCap.toFixed(2)),
    threshold: 0.78,
  }
}

/* ---------------------------------------------------------------- clarify */

export function clarify(wish, opts = {}) {
  const maxRounds = Math.max(1, Math.min(8, Number(opts.maxRounds) || 4))
  const seed = hash32(`${wish}|${opts.seed || 'v1'}`)
  const rand = rng(seed)
  const signals = analyze(wish)
  let brief = makeBrief(signals, rand)
  let score = scoreBrief(brief)
  const rounds = [
    {
      round: 1,
      brief,
      score,
      critique: null,
      note: 'architect 只根据你的原话写的第一版，故意留白',
    },
  ]

  for (let r = 2; r <= maxRounds && score.total < score.threshold; r += 1) {
    const critique = advocate(brief, { round: r, rand: rng(seed ^ hash32(`r${r}`)) })
    brief = revise(brief, critique)
    score = scoreBrief(brief)
    rounds.push({ round: r, brief, score, critique })
  }

  brief.round = rounds.length
  return {
    signals,
    brief,
    score,
    rounds,
    converged: score.total >= score.threshold,
    seed: seed.toString(16),
  }
}

/* ------------------------------------------------------------- text forms */

export function briefToMarkdown(brief, score) {
  const lines = [
    `# ${brief.title}`,
    '',
    `> 原始一句话：${brief.wish}`,
    `> 收敛评分：**${score.total}** / 阈值 ${score.threshold}　·　第 ${brief.round} 轮`,
    '',
    '## 一句话目标',
    brief.goal,
    '',
    '## 给谁用',
    brief.users,
    '',
    '## 在什么场景下打开',
    ...brief.scenario.map((s) => `- ${s}`),
    '',
    '## 必须有（按重要度）',
    ...brief.mustHave.map((m, i) => `${i + 1}. **${m.title}** —— ${m.why}`),
    '',
  ]
  if (brief.niceToHave.length) {
    lines.push('## 可以有（本轮不做也不影响使用）', ...brief.niceToHave.map((m) => `- ${m.title}`), '')
  }
  lines.push(
    '## 明确不做',
    ...brief.outOfScope.map((s) => `- ${s}`),
    '',
  )
  if (brief.dealBreakers?.length) {
    lines.push('## 对方明确不接受（踩了就没人用）', ...brief.dealBreakers.map((s) => `- ${s}`), '')
  }
  if (brief.featureBlocks?.length) {
    lines.push('## 领域功能块', ...brief.featureBlocks.map((block) => `- ${block.label || block.id}：${block.type}（${(block.featureIds || []).join('、')}）`), '')
  }
  lines.push(
    '## 硬约束',
    ...brief.constraints.map((s) => `- ${s}`),
    '',
    '## 怎样算做完（验收）',
    ...brief.acceptance.map((s, i) => `${i + 1}. ${s}`),
    '',
    '## 已知风险',
    ...brief.risks.map((s) => `- ${s}`),
  )
  if (brief.openQuestions?.length) {
    lines.push('', '## 需要真人拍板的（不阻塞出方案）', ...brief.openQuestions.map((s) => `- ${s}`))
  }
  if (brief.scopeTiers) {
    lines.push('', '## 范围分档（你提的东西太大，先切片）')
    for (const t of brief.scopeTiers) lines.push(`- **${t.name}**：${t.promise}（${t.includes.join('、')}）`)
  }
  lines.push('', '## 评分明细', '| 维度 | 得分 |', '| --- | --- |')
  for (const [k, v] of Object.entries(score.dims)) lines.push(`| ${k} | ${v} |`)
  if (Object.keys(score.penalties).length) {
    lines.push('', `扣分：${Object.entries(score.penalties).map(([k, v]) => `${k} −${v}`).join('，')}`)
  }
  return `${lines.join('\n')}\n`
}

export function scoreToMarkdown(result) {
  const { rounds, score } = result
  const lines = [
    '# 收敛过程（每一轮都是模拟用户在挑刺）',
    '',
    '| 轮次 | 评分 | 覆盖了哪些潜需求 | 这一轮用户说了什么 |',
    '| --- | --- | --- | --- |',
  ]
  for (const r of rounds) {
    const covered = r.critique ? r.critique.coveredNeeds.join('、') || '—' : '—'
    const voice = r.critique ? r.critique.voice[0] || '—' : '第一版，还没挑刺'
    lines.push(`| ${r.round} | ${r.score.total} | ${covered} | ${voice} |`)
  }
  lines.push('', `最终：**${score.total}**，${score.total >= score.threshold ? '已收敛' : '未到阈值，但可按当前版本出方案'}。`)
  lines.push('', '> 说明：模拟用户只根据 persona 和领域常识替真人回答，不向真人提问；它提的每一条都能在 BRIEF.md 的功能列表里找到落点。')
  return `${lines.join('\n')}\n`
}

export function promptPack(brief, style) {
  const must = brief.mustHave.map((m) => `- ${m.title}（因为：${m.why}）`).join('\n')
  return `你是一名产品设计师兼前端工程师。请按下面的简报，做一个可直接使用的「${brief.appNoun}」单页应用。

## 目标
${brief.goal}

## 用户
${brief.users}

## 使用场景
${brief.scenario.map((s) => `- ${s}`).join('\n')}

## 必须做到
${must}

## 明确不做
${brief.outOfScope.map((s) => `- ${s}`).join('\n')}

## 领域功能块
${(brief.featureBlocks || []).map((block) => `- ${block.label || block.id}：${block.type}（${(block.featureIds || []).join('、')}）`).join('\n') || '- 无额外功能块'}

## 约束
${brief.constraints.map((s) => `- ${s}`).join('\n')}

## 验收标准
${brief.acceptance.map((s, i) => `${i + 1}. ${s}`).join('\n')}

## 视觉方向：${style.name}（${style.tagline}）
- 关键词：${style.keywords.join('、')}
- 主色 ${style.tokens.accent}，底色 ${style.tokens.bg}，文字 ${style.tokens.fg}
- 圆角 ${style.tokens.radius}，字体 ${style.tokens.fontBody}
- 布局：${style.layoutNote}

## 交付要求
1. 单个 HTML 文件，内联 CSS/JS，不引外部依赖，双击即可打开。
2. 手机竖屏优先，所有可点区域 ≥ 44px。
3. 数据存 localStorage，刷新不丢。
4. 首屏就是主流程，不要登录页、不要引导页。
5. 中文文案，写人话，不用「赋能 / 闭环 / 生态」这类词。
6. 完成后自查：验收标准逐条对照，缺哪条补哪条。
`
}