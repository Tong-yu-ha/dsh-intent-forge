/**
 * 方案渲染器：一份简报 → N 个单文件 HTML 原型。
 *
 * 五个（实为七个）风格不是换配色：每个风格声明 frame（骨架）、density（信息密度）、
 * interaction（录入方式），页面结构随之不同。所有页面内联 CSS/JS，双击可开。
 */

import { ARCHETYPES, DOMAINS, GENERIC } from './domains.js'
import { parseSpoken } from './parse.js'
import { normalizeFeatureBlocks, renderFeatureBlock } from './features.js'
import { CLIENT_JS } from './client.js'

const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

const ICONS = { home: '◉', compose: '＋', list: '☰', insights: '▤', settings: '⚙' }
const CANDY_ICONS = { home: '🏠', compose: '➕', list: '📒', insights: '📈', settings: '⚙️' }

export const STYLES = [
  {
    id: 'paper',
    name: '纸感 · 极简',
    tagline: '白底黑字，一栏到底，太阳底下也看得清',
    frame: 'centered',
    density: 'sparse',
    interaction: 'form',
    keywords: ['留白', '衬线标题', '细线分隔', '克制'],
    layoutNote: '居中单栏 680px，顶部文字导航，内容自上而下一口气读完',
    tokens: {
      bg: '#f6f2e9', fg: '#211f1b', muted: '#6f6a60', card: '#fffdf7', accent: '#2f6f4f',
      accent2: '#b96a3c', line: 'rgba(33,31,27,.14)', radius: '8px',
      fontBody: "'PingFang SC','Noto Sans SC',system-ui,-apple-system,'Segoe UI',sans-serif",
      fontDisplay: "Georgia,'Songti SC','SimSun',serif",
      shadow: 'none',
    },
  },
  {
    id: 'aurora',
    name: '极光 · 玻璃',
    tagline: '深色渐变 + 毛玻璃卡片，悬浮操作栏，看着就贵',
    frame: 'dock',
    density: 'medium',
    interaction: 'chips',
    keywords: ['渐变', '毛玻璃', '发光', '大圆角'],
    layoutNote: '全屏渐变背景，卡片浮在光晕上，底部悬浮 Dock 切换',
    tokens: {
      bg: '#080b1a', fg: '#eef1ff', muted: '#9aa3c7', card: 'rgba(255,255,255,.07)', accent: '#7c5cff',
      accent2: '#22d3ee', line: 'rgba(255,255,255,.14)', radius: '22px',
      fontBody: "'PingFang SC','Noto Sans SC',system-ui,sans-serif",
      fontDisplay: "'PingFang SC','Noto Sans SC',system-ui,sans-serif",
      shadow: '0 18px 50px rgba(0,0,0,.35)',
    },
  },
  {
    id: 'terminal',
    name: '终端 · 仪表盘',
    tagline: '黑底等宽数字，左侧竖栏，像在盯一块电表',
    frame: 'rail',
    density: 'dense',
    interaction: 'command',
    keywords: ['暗色', '等宽', 'KPI 网格', '表格行'],
    layoutNote: '左侧 220px 竖栏常驻，右侧 2×3 KPI 网格 + 表格，零圆角',
    tokens: {
      bg: '#0b0f0c', fg: '#d6f5cf', muted: '#7d9a7a', card: '#111712', accent: '#a3ff12',
      accent2: '#41d1ff', line: 'rgba(163,255,18,.18)', radius: '0px',
      fontBody: "'JetBrains Mono','Cascadia Mono',Consolas,'Noto Sans SC',monospace",
      fontDisplay: "'JetBrains Mono','Cascadia Mono',Consolas,monospace",
      shadow: 'none',
    },
  },
  {
    id: 'editorial',
    name: '杂志 · 分栏',
    tagline: '超大标题 + 非对称两栏，像翻开一本生活周刊',
    frame: 'split',
    density: 'sparse',
    interaction: 'form',
    keywords: ['大标题', '非对称', '红色点缀', '编号列表'],
    layoutNote: '顶部 64px 标题压满，正文 5:3 两栏，右侧常驻「本期数字」',
    tokens: {
      bg: '#fbf8f3', fg: '#161412', muted: '#6b645c', card: '#ffffff', accent: '#c2261c',
      accent2: '#1c1a17', line: 'rgba(22,20,18,.16)', radius: '0px',
      fontBody: "'PingFang SC','Noto Sans SC',system-ui,sans-serif",
      fontDisplay: "Georgia,'Songti SC',serif",
      shadow: 'none',
    },
  },
  {
    id: 'candy',
    name: '糖果 · 手账',
    tagline: '奶油底加大圆角，贴纸标签，点着玩玩着就记完了',
    frame: 'chunky',
    density: 'medium',
    interaction: 'chips',
    keywords: ['奶油色', '超大圆角', '贴纸', 'emoji'],
    layoutNote: '顶部问候语 + 大号底部 Tab，卡片像贴纸一样叠着',
    tokens: {
      bg: '#fff6ee', fg: '#3b2a2a', muted: '#9b7f7a', card: '#ffffff', accent: '#ff6b8a',
      accent2: '#ffb703', line: 'rgba(59,42,42,.12)', radius: '28px',
      fontBody: "'PingFang SC','Noto Sans SC',system-ui,sans-serif",
      fontDisplay: "'PingFang SC','Noto Sans SC',system-ui,sans-serif",
      shadow: '0 10px 0 rgba(255,107,138,.16)',
    },
  },
  {
    id: 'brutalist',
    name: '粗野 · 海报',
    tagline: '黑框白底大黄块，字大到隔壁桌都看得见',
    frame: 'poster',
    density: 'sparse',
    interaction: 'command',
    keywords: ['硬边', '黑框', '大黄', '巨型字'],
    layoutNote: '满屏海报式排布，3px 黑边容器，按钮带偏移硬阴影',
    tokens: {
      bg: '#f2f0e6', fg: '#0a0a0a', muted: '#4a4a4a', card: '#ffffff', accent: '#ffe600',
      accent2: '#0a0a0a', line: '#0a0a0a', radius: '0px',
      fontBody: "'PingFang SC','Noto Sans SC',system-ui,sans-serif",
      fontDisplay: "'Arial Black','PingFang SC',system-ui,sans-serif",
      shadow: '6px 6px 0 #0a0a0a',
    },
  },
  {
    id: 'mono',
    name: '冷静 · 企业',
    tagline: '蓝灰配色、窄侧栏、密表格，像公司内部系统但不难用',
    frame: 'dense',
    density: 'dense',
    interaction: 'form',
    keywords: ['蓝灰', '窄侧栏', '密表格', '克制'],
    layoutNote: '56px 图标侧栏 + 顶部工具条 + 紧凑表格，一屏看 12 条',
    tokens: {
      bg: '#f4f6f9', fg: '#1d2733', muted: '#6b7a8c', card: '#ffffff', accent: '#2563eb',
      accent2: '#0ea5a4', line: 'rgba(29,39,51,.12)', radius: '6px',
      fontBody: "'PingFang SC','Noto Sans SC',system-ui,sans-serif",
      fontDisplay: "'PingFang SC','Noto Sans SC',system-ui,sans-serif",
      shadow: '0 1px 2px rgba(29,39,51,.08)',
    },
  },
]

export const STYLE_BY_ID = Object.fromEntries(STYLES.map((s) => [s.id, s]))

/** 推荐风格优先，其余按稳定顺序补齐；generation 每加一轮整体错位；exclude 是黑名单。 */
export function pickStyles(count = 5, { preferred = 'paper', generation = 1, exclude = [] } = {}) {
  const banned = new Set(exclude)
  const order = STYLES.map((s) => s.id).filter((id) => !banned.has(id))
  if (!order.length) order.push('paper')
  const start = Math.max(0, order.indexOf(preferred))
  const rotated = [...order.slice(start), ...order.slice(0, start)]
  // 新一代只换「备选」的顺序，推荐位永远留在第一个：用户说「字小」时不能再甩一套密集版给他。
  const shifted = generation > 1 && rotated.length > 2 ? [rotated[0], ...rotated.slice(2), rotated[1]] : rotated
  return shifted.slice(0, Math.max(1, Math.min(count, STYLES.length))).map((id) => STYLE_BY_ID[id])
}

/** 领域包里的示例数据，时间相对「现在」。 */
export function sampleEntries(brief, now = Date.now()) {
  const pack = DOMAINS[brief.domainKey] || GENERIC
  return buildEntries(pack, now)
}

/* ------------------------------------------------------------------ data */

function buildEntries(pack, now = Date.now()) {
  return (pack.samples || []).map((s, i) => ({
    id: `s${i}`,
    title: s.title,
    cat: s.cat || '',
    amount: s.amount == null ? null : s.amount,
    qty: s.qty == null ? null : s.qty,
    customer: s.customer || '',
    settled: Boolean(s.settled),
    note: s.note || '',
    ts: now - (s.daysAgo || 0) * 86400000,
  }))
}

function computeStats(entries, unit, { salesOnly = false, metricMode = 'sum' } = {}) {
  const moneySource = salesOnly ? entries.filter((e) => e.cat === '卖出') : entries
  const amounts = moneySource.map((e) => e.amount).filter((n) => typeof n === 'number' && Number.isFinite(n))
  const total = amounts.length
    ? (metricMode === 'max' ? Math.max(...amounts) : amounts.reduce((a, b) => a + b, 0))
    : null
  const byCat = {}
  for (const e of moneySource) byCat[e.cat || '其他'] = (byCat[e.cat || '其他'] || 0) + (typeof e.amount === 'number' ? e.amount : 1)
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0]
  const today = new Date()
  const isToday = (ts) => {
    const d = new Date(ts)
    return d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate()
  }
  return {
    total: total == null ? null : Math.round(total * 100) / 100,
    unit: unit || '',
    count: entries.length,
    today: entries.filter((e) => isToday(e.ts)).length,
    top: top ? top[0] : null,
    byCat,
  }
}

const fmt = (n, unit = '') => (n == null ? '—' : `${n}${unit}`)

/* ------------------------------------------------------------------- css */

const BASE_CSS = `
*,*::before,*::after{box-sizing:border-box}
:root{--bg:#f6f2e9;--fg:#211f1b;--muted:#6f6a60;--card:#fff;--accent:#2f6f4f;--accent2:#b96a3c;--line:rgba(0,0,0,.14);--radius:8px;--shadow:none;--fb:system-ui;--fd:Georgia,serif}
html,body{margin:0;padding:0}
body{background:var(--bg);color:var(--fg);font-family:var(--fb);font-size:16px;line-height:1.6;-webkit-font-smoothing:antialiased}
body.big{font-size:19px}
h1,h2,h3{font-family:var(--fd);margin:0;line-height:1.15;font-weight:600}
button,input,select,textarea{font:inherit;color:inherit}
button{cursor:pointer;background:none;border:0}
ul{list-style:none;margin:0;padding:0}
a{color:var(--accent)}
.wrap{width:100%;max-width:760px;margin:0 auto;padding:0 18px}
.screen{display:none}
.screen.on{display:block;animation:fade .18s ease-out}
@keyframes fade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.kicker{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:22px 0 6px}
.h1{font-size:clamp(30px,7vw,44px);margin:0 0 6px}
.lead{color:var(--muted);margin:0 0 18px;max-width:46ch}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin:14px 0 18px}
.stat{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:14px 14px 12px;box-shadow:var(--shadow)}
.stat .k{font-size:12px;color:var(--muted);letter-spacing:.04em}
.stat .v{font-size:clamp(22px,5vw,30px);font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums}
.stat .s{font-size:12px;color:var(--muted)}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:16px;box-shadow:var(--shadow)}
.card+.card{margin-top:12px}
.card h3{font-size:17px;margin-bottom:10px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 16px;border-radius:var(--radius);background:var(--accent);color:#fff;font-weight:600;border:1px solid transparent}
.btn.ghost{background:transparent;color:var(--fg);border-color:var(--line)}
.btn.block{width:100%}
.btn:active{transform:translateY(1px)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 14px}
.chip{padding:7px 12px;border-radius:999px;border:1px solid var(--line);font-size:13px;background:transparent}
.chip.on{background:var(--accent);color:#fff;border-color:var(--accent)}
.field{display:block;margin:0 0 12px}
.field .lb{display:block;font-size:13px;color:var(--muted);margin-bottom:6px}
.field input,.field select,.field textarea{width:100%;min-height:48px;padding:10px 12px;border:1px solid var(--line);border-radius:var(--radius);background:var(--card);outline:none}
.field input:focus,.field select:focus,.field textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 18%,transparent)}
.search{width:100%;min-height:46px;padding:10px 12px;border:1px solid var(--line);border-radius:var(--radius);background:var(--card);margin:6px 0 12px}
.rows{display:flex;flex-direction:column}
.row{display:flex;align-items:center;gap:12px;padding:13px 4px;border-bottom:1px solid var(--line)}
.row:last-child{border-bottom:0}
.row .main{flex:1;min-width:0}
.row .t{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row .m{font-size:12.5px;color:var(--muted)}
.row .amt{font-variant-numeric:tabular-nums;font-weight:700;white-space:nowrap}
.row .del{width:34px;height:34px;border-radius:50%;color:var(--muted);font-size:18px;line-height:1;opacity:.55}
.row .del:hover{opacity:1;background:color-mix(in srgb,var(--accent) 12%,transparent)}
.empty{padding:28px 8px;text-align:center;color:var(--muted)}
.empty b{display:block;color:var(--fg);margin-bottom:4px}
.bars{display:flex;flex-direction:column;gap:10px;margin-top:8px}
.bar{display:grid;grid-template-columns:76px 1fr 52px;align-items:center;gap:10px;font-size:13px}
.bar .track{height:10px;background:color-mix(in srgb,var(--fg) 8%,transparent);border-radius:99px;overflow:hidden}
.bar .fill{height:100%;background:var(--accent);border-radius:99px}
.bar .n{text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}
.toggle{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 0;border-bottom:1px solid var(--line)}
.toggle:last-child{border-bottom:0}
.toggle small{display:block;color:var(--muted);font-size:12.5px;max-width:34ch}
.sw{width:48px;height:28px;border-radius:99px;background:color-mix(in srgb,var(--fg) 18%,transparent);position:relative;flex:none;transition:.15s}
.sw::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:var(--card);transition:.15s}
.sw.on{background:var(--accent)}
.sw.on::after{left:23px}
.toast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%) translateY(12px);background:var(--fg);color:var(--bg);padding:10px 16px;border-radius:99px;font-size:13.5px;opacity:0;pointer-events:none;transition:.2s;z-index:99;max-width:86vw;text-align:center}
.toast.on{opacity:1;transform:translateX(-50%)}
.note{font-size:12px;color:var(--muted);line-height:1.7}
.formula{font-size:12.5px;color:var(--muted);border-left:3px solid var(--accent);padding-left:10px;margin:10px 0}
.hide{display:none!important}
.voice{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.voice .hint{font-size:12.5px;color:var(--muted)}
.swatches{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0 14px}
.swatch{width:34px;height:34px;border-radius:50%;border:2px solid transparent;box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)}
.swatch.on{border-color:var(--fg)}
body.compact .row{padding:9px 2px}
body.compact .card{padding:12px}
body.compact .stat{padding:10px}
body.compact .h1{font-size:clamp(24px,5vw,32px)}
.bigtext{font-size:clamp(20px,4.6vw,26px);font-weight:700;line-height:1.4}
.bignum{display:flex;align-items:baseline;gap:12px;margin:6px 0 2px}
.bignum span{font:600 clamp(44px,12vw,72px)/1 var(--fd);letter-spacing:-.02em}
.bignum small{font-size:13px;color:var(--muted)}
.ledgerline{font-size:13px;color:var(--muted);letter-spacing:.02em}
.rule{height:1px;background:var(--line);margin:18px 0}
.orbHero{position:relative;overflow:hidden;border-radius:24px;padding:26px 20px 24px;margin-top:8px;border:1px solid var(--line);background:rgba(255,255,255,.04)}
.orb{position:absolute;width:340px;height:340px;right:-110px;top:-130px;background:radial-gradient(circle at 35% 35%,var(--accent),transparent 65%);filter:blur(14px);opacity:.55}
.hugeRow{display:flex;gap:28px;margin:16px 0 18px;flex-wrap:wrap;position:relative}
.hugeRow b{display:block;font-size:clamp(34px,9vw,52px);line-height:1;font-variant-numeric:tabular-nums}
.hugeRow span{font-size:12px;color:var(--muted)}
.kpiGrid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin:12px 0 16px}
.kpiGrid>div{border:1px solid var(--line);padding:10px 12px}
.kpiGrid span{display:block;font-size:11px;color:var(--muted);letter-spacing:.08em}
.kpiGrid b{font-size:22px;font-variant-numeric:tabular-nums}
.bodyCopy{font-size:17px;line-height:1.7;max-width:34ch;margin:8px 0 16px}
.indexList{list-style:none;margin:18px 0 0;padding:0}
.indexList li{display:grid;grid-template-columns:34px 1fr auto;gap:10px;align-items:baseline;padding:12px 0;border-top:1px solid var(--line)}
.indexList .no{font-family:var(--fd);color:var(--accent);font-size:15px}
.indexList b{font-size:16px}
.indexList small{display:block;color:var(--muted);font-size:12px}
.indexList em{font-style:normal;font-family:var(--fd);font-size:16px}
.indexEmpty{color:var(--muted);font-size:14px}
.greetBig{font-family:var(--fd);font-size:clamp(30px,8vw,40px);font-weight:700;margin:6px 0 4px}
.tileGrid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0 14px}
.tile{border-radius:20px;padding:14px;display:flex;flex-direction:column;gap:4px}
.tile span{font-size:11.5px;opacity:.75}
.tile b{font-size:clamp(22px,6vw,28px)}
.t1{background:#ffe0e7}
.t2{background:#fff0c2}
.t3{background:#e6f4ff;grid-column:1/-1}
.stickerRow{display:flex;align-items:center;gap:10px;margin:4px 0 16px}
.sticker{font-size:11px;background:var(--accent);color:#fff;padding:4px 9px;border-radius:999px;transform:rotate(-3deg)}
.posterNum{font-family:var(--fd);font-size:clamp(64px,20vw,120px);line-height:.9;letter-spacing:-.04em;margin:8px 0 0}
.posterCap{font-size:12px;text-transform:uppercase;letter-spacing:.08em;border-bottom:3px solid var(--fg);padding-bottom:10px;margin-bottom:14px}
.hugeBtn{width:100%;min-height:58px;font-size:17px}
.posterRows{margin-top:16px}
.posterRow{display:flex;justify-content:space-between;gap:12px;padding:11px 0;border-top:2px solid var(--fg);font-weight:600}
.filterBar{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid var(--line);padding-bottom:8px;margin-bottom:10px}
.dataTable{width:100%;border-collapse:collapse;font-size:13.5px}
.dataTable th{text-align:left;font-size:11px;letter-spacing:.06em;color:var(--muted);padding:8px 6px;border-bottom:1px solid var(--line)}
.dataTable td{padding:9px 6px;border-bottom:1px solid var(--line)}
.kpiStrip{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
.kpiStrip>div{border:1px solid var(--line);padding:8px 12px;min-width:118px}
.kpiStrip span{display:block;font-size:11px;color:var(--muted)}
.kpiStrip b{font-size:18px}
.asideStats{display:flex;flex-direction:column;gap:10px}
.asideStats>div{border-top:2px solid var(--fg);padding-top:8px}
.asideStats span{display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.asideStats b{font-family:var(--fd);font-size:26px;line-height:1.2}
@media (max-width:520px){.wrap{padding:0 14px}.stats{grid-template-columns:1fr 1fr}.hugeRow{gap:18px}}
`

const FRAME_CSS = {
  centered: `
.f-centered .topbar{display:flex;align-items:center;justify-content:space-between;padding:18px 0 10px;border-bottom:1px solid var(--line);gap:10px}
.f-centered .brand{display:flex;align-items:center;gap:10px;font-weight:600;flex:none}
.f-centered .mark{width:30px;height:30px;border:1px solid var(--fg);border-radius:50%;display:grid;place-items:center;font-size:12px}
.f-centered .topnav{display:flex;gap:2px;overflow:auto;scrollbar-width:none;flex:1;min-width:0;justify-content:flex-end}
.f-centered .topnav::-webkit-scrollbar{display:none}
.f-centered .tlink{padding:6px 8px;color:var(--muted);font-size:13px;border-bottom:2px solid transparent;flex:none;white-space:nowrap}
.f-centered .tlink .ico{margin-right:3px;opacity:.7}
.f-centered .foot{padding:26px 0 40px;color:var(--muted);font-size:12px;border-top:1px solid var(--line);margin-top:30px}
.f-centered .hero{padding:26px 0 6px}
.f-centered .row{padding:14px 2px}
`,
  dock: `
.s-aurora{background:radial-gradient(1200px 600px at 15% -10%,color-mix(in srgb,var(--accent) 55%,transparent),transparent 60%),radial-gradient(900px 500px at 110% 10%,color-mix(in srgb,var(--accent2) 40%,transparent),transparent 55%),var(--bg);min-height:100vh}
.s-aurora .stage{max-width:820px;margin:0 auto;padding:26px 18px 130px}
.s-aurora .brand{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:13px}
.s-aurora .mark{width:30px;height:30px;border-radius:10px;background:linear-gradient(140deg,var(--accent),var(--accent2));display:grid;place-items:center;color:#fff;font-size:12px}
.s-aurora .hero{padding:18px 0 8px}
.s-aurora .h1{background:linear-gradient(100deg,#fff,#c9c3ff 60%,#8ff0ff);-webkit-background-clip:text;background-clip:text;color:transparent}
.s-aurora .card{backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
.s-aurora .stat{backdrop-filter:blur(14px);background:rgba(255,255,255,.06)}
.s-aurora .dock{position:fixed;left:50%;transform:translateX(-50%);bottom:18px;display:flex;gap:6px;padding:8px;border-radius:26px;background:rgba(18,20,40,.72);backdrop-filter:blur(24px);border:1px solid rgba(255,255,255,.14);z-index:20}
.s-aurora .dlink{width:58px;height:48px;border-radius:18px;display:grid;place-items:center;color:var(--muted);font-size:15px}
.s-aurora .dlink.on{background:linear-gradient(140deg,var(--accent),var(--accent2));color:#fff}
.s-aurora .dlink .lbl{display:none}
.s-aurora .row{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);border-radius:16px;padding:12px 14px;margin-bottom:8px}
`,
  rail: `
.s-terminal{display:flex;min-height:100vh}
.s-terminal .rail{width:210px;flex:none;border-right:1px solid var(--line);padding:18px 12px;position:sticky;top:0;height:100vh}
.s-terminal .brand{display:flex;align-items:center;gap:9px;font-size:14px;margin-bottom:22px;letter-spacing:.06em}
.s-terminal .mark{width:26px;height:26px;border:1px solid var(--accent);color:var(--accent);display:grid;place-items:center;font-size:11px}
.s-terminal .tlink{display:flex;align-items:center;gap:10px;padding:10px 10px;color:var(--muted);font-size:13.5px;width:100%;text-align:left;border-left:2px solid transparent}
.s-terminal .tlink.on{color:var(--accent);border-color:var(--accent);background:rgba(163,255,18,.05)}
.s-terminal .main{flex:1;min-width:0;padding:14px 22px 40px}
.s-terminal .kicker{margin-top:10px}
.s-terminal .stats{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.s-terminal .stat{padding:10px 12px}
.s-terminal .stat .v{font-size:22px;color:var(--accent)}
.s-terminal .row{border-bottom:1px dashed var(--line);padding:10px 2px}
.s-terminal .row .t{font-weight:500}
.s-terminal .card{border-style:dashed}
.s-terminal .bar .fill{background:var(--accent)}
.s-terminal .btn{background:transparent;border:1px solid var(--accent);color:var(--accent)}
@media (max-width:700px){.s-terminal{display:block}.s-terminal .rail{width:auto;height:auto;position:static;display:flex;align-items:center;gap:10px;overflow:visible;border-right:0;border-bottom:1px solid var(--line);padding:10px 12px}.s-terminal .rail nav{display:flex;gap:2px;overflow:auto;flex:1;min-width:0}.s-terminal .rail .note{display:none}.s-terminal .brand{margin:0}.s-terminal .tlink{width:auto;border-left:0;border-bottom:2px solid transparent;white-space:nowrap;padding:8px 10px;flex:none}.s-terminal .stats{grid-template-columns:1fr 1fr}}
`,
  split: `
.s-editorial .masthead{border-bottom:2px solid var(--fg);padding:22px 0 12px;margin-bottom:6px}
.s-editorial .brand{display:flex;justify-content:space-between;align-items:baseline;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted)}
.s-editorial .h1{font-size:clamp(38px,9vw,72px);letter-spacing:-.02em;margin:12px 0 6px}
.s-editorial .topnav{display:flex;gap:18px;overflow:auto;padding:10px 0 4px;border-top:1px solid var(--line);margin-top:14px}
.s-editorial .tlink{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);white-space:nowrap;padding-bottom:3px}
.s-editorial .tlink.on{color:var(--fg);box-shadow:inset 0 -2px 0 var(--accent)}
.s-editorial .split{display:grid;grid-template-columns:5fr 3fr;gap:34px;padding:22px 0 40px}
.s-editorial .asideCol{border-left:1px solid var(--line);padding-left:24px}
.s-editorial .stat{border:0;border-top:2px solid var(--fg);border-radius:0;padding:10px 0}
.s-editorial .card{border:0;border-top:1px solid var(--line);border-radius:0;padding:16px 0}
.s-editorial .row{border-bottom:1px solid var(--line);padding:14px 0}
.s-editorial .row .amt{font-family:var(--fd);font-size:18px}
.s-editorial .btn{border-radius:0;background:var(--fg);color:var(--bg)}
.s-editorial .chip{border-radius:0}
.s-editorial .num{font-family:var(--fd);font-size:34px;color:var(--accent);line-height:1}
.s-editorial [data-screen="home"] .hero h1{display:none}
.s-editorial [data-screen="home"] .hero{padding-top:6px}
@media (max-width:760px){.s-editorial .split{grid-template-columns:1fr;gap:8px}.s-editorial .asideCol{border-left:0;padding-left:0;border-top:1px solid var(--line);margin-top:18px}}
`,
  chunky: `
.s-candy{background:radial-gradient(600px 300px at 10% 0%,#ffe3ec,transparent 60%),radial-gradient(500px 300px at 100% 10%,#fff0c2,transparent 55%),var(--bg);min-height:100vh}
.s-candy .app{max-width:720px;margin:0 auto;padding:20px 16px 110px}
.s-candy .greet{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 0 4px}
.s-candy .brand{display:flex;align-items:center;gap:10px;font-weight:700}
.s-candy .mark{width:38px;height:38px;border-radius:14px;background:var(--accent);color:#fff;display:grid;place-items:center;font-size:16px;box-shadow:0 6px 0 rgba(255,107,138,.28)}
.s-candy .h1{font-size:clamp(28px,7vw,38px)}
.s-candy .card{border:0;box-shadow:0 8px 0 rgba(59,42,42,.06)}
.s-candy .stat{border:0;background:linear-gradient(160deg,#fff,#fff8f4);box-shadow:0 6px 0 rgba(255,107,138,.12)}
.s-candy .tabs{position:fixed;left:50%;transform:translateX(-50%);bottom:14px;display:flex;gap:6px;background:#fff;border-radius:26px;padding:8px;box-shadow:0 12px 30px rgba(59,42,42,.16);z-index:20}
.s-candy .dlink{width:56px;height:46px;border-radius:18px;display:grid;place-items:center;font-size:15px;color:var(--muted)}
.s-candy .dlink.on{background:var(--accent);color:#fff}
.s-candy .dlink .lbl{display:none}
.s-candy .chip{border:0;background:#fff;box-shadow:0 4px 0 rgba(59,42,42,.08);border-radius:999px;font-weight:600}
.s-candy .chip.on{background:var(--accent);color:#fff}
.s-candy .row{background:#fff;border:0;border-radius:20px;padding:12px 14px;margin-bottom:9px;box-shadow:0 5px 0 rgba(59,42,42,.06)}
.s-candy .btn{border-radius:999px;box-shadow:0 6px 0 rgba(255,107,138,.28)}
`,
  poster: `
.s-brutalist{background:var(--bg)}
.s-brutalist .poster{max-width:860px;margin:0 auto;padding:22px 18px 46px}
.s-brutalist .topbar{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid var(--fg);padding-bottom:12px}
.s-brutalist .brand{display:flex;align-items:center;gap:10px;font-weight:800;letter-spacing:-.02em;font-size:18px}
.s-brutalist .mark{width:34px;height:34px;background:var(--accent);border:3px solid var(--fg);display:grid;place-items:center;font-size:12px;font-weight:800}
.s-brutalist .topnav{display:flex;gap:6px;overflow:auto}
.s-brutalist .tlink{padding:8px 10px;border:2px solid var(--fg);font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;background:#fff;white-space:nowrap}
.s-brutalist .tlink.on{background:var(--accent)}
.s-brutalist .hero{padding:26px 0 10px}
.s-brutalist .h1{font-size:clamp(40px,11vw,88px);line-height:.92;letter-spacing:-.04em;text-transform:uppercase}
.s-brutalist .card{border:3px solid var(--fg);box-shadow:var(--shadow);border-radius:0}
.s-brutalist .stat{border:3px solid var(--fg);box-shadow:5px 5px 0 var(--fg);border-radius:0;background:#fff}
.s-brutalist .stat .v{font-size:34px;font-weight:900}
.s-brutalist .btn{border:3px solid var(--fg);background:var(--accent);color:var(--fg);font-weight:900;box-shadow:5px 5px 0 var(--fg);border-radius:0;text-transform:uppercase;letter-spacing:.04em}
.s-brutalist .chip{border:2px solid var(--fg);background:#fff;border-radius:0;font-weight:800}
.s-brutalist .row{border-bottom:2px solid var(--fg);padding:12px 0}
.s-brutalist .field input,.s-brutalist .field select{border:3px solid var(--fg);border-radius:0}
`,
  dense: `
.s-mono{display:flex;min-height:100vh;background:var(--bg)}
.s-mono .side{width:56px;flex:none;border-right:1px solid var(--line);background:#fff;padding:12px 0;display:flex;flex-direction:column;align-items:center;gap:4px;position:sticky;top:0;height:100vh}
.s-mono .brand{width:36px;height:36px;border-radius:8px;background:var(--accent);color:#fff;display:grid;place-items:center;font-size:12px;font-weight:700;margin-bottom:8px}
.s-mono .tlink{width:40px;height:40px;border-radius:8px;display:grid;place-items:center;color:var(--muted);font-size:15px}
.s-mono .tlink.on{background:color-mix(in srgb,var(--accent) 12%,#fff);color:var(--accent)}
.s-mono .lbl{display:none}
.s-mono .body{flex:1;min-width:0}
.s-mono .toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 20px;background:#fff;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:5}
.s-mono .blurb{font-size:13px;color:var(--muted)}
.s-mono .main{padding:14px 20px 40px;max-width:980px}
.s-mono .h1{font-size:22px}
.s-mono .stats{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.s-mono .stat{padding:10px 12px}
.s-mono .stat .v{font-size:20px}
.s-mono .row{padding:8px 2px;font-size:14px}
.s-mono .row .t{font-weight:500}
.s-mono table{width:100%;border-collapse:collapse;font-size:13px}
.s-mono th{text-align:left;font-weight:600;color:var(--muted);padding:8px 6px;border-bottom:1px solid var(--line)}
.s-mono td{padding:8px 6px;border-bottom:1px solid var(--line)}
@media (max-width:640px){.s-mono .stats{grid-template-columns:1fr 1fr}.s-mono .side{width:46px}.s-mono .main{padding:12px}}
`,
}

const THEME_CSS = (s) => `
:root{--bg:${s.tokens.bg};--fg:${s.tokens.fg};--muted:${s.tokens.muted};--card:${s.tokens.card};--accent:${s.tokens.accent};--accent2:${s.tokens.accent2};--line:${s.tokens.line};--radius:${s.tokens.radius};--shadow:${s.tokens.shadow};--fb:${s.tokens.fontBody};--fd:${s.tokens.fontDisplay}}
${FRAME_CSS[s.frame] || ''}
`

/* ----------------------------------------------------------------- blocks */

function navHtml(style, screens) {
  const icons = style.id === 'candy' ? CANDY_ICONS : ICONS
  return screens
    .map(
      (s, i) =>
        `<button class="${style.frame === 'dock' || style.frame === 'chunky' ? 'dlink' : style.frame === 'dense' ? 'tlink' : 'tlink'}${i === 0 ? ' on' : ''}" data-go="${s.id}" aria-label="${esc(s.label)}"><span class="ico">${icons[s.id] || '•'}</span><span class="lbl">${esc(s.label)}</span></button>`,
    )
    .join('')
}

function statHtml(brief, stats) {
  const m = brief.metrics
  const items = []
  if (stats.total != null) {
    items.push({ k: m.total, v: fmt(stats.total, stats.unit ? ` ${stats.unit}` : ''), s: stats.unit === '元' ? '合计' : '累计' })
    items.push({ k: m.count, v: String(stats.count), s: `今天 ${stats.today}` })
  } else {
    items.push({ k: m.count, v: String(stats.count), s: '全部' })
    items.push({ k: '今天', v: String(stats.today), s: brief.entryNoun })
  }
  items.push({ k: m.top, v: stats.top || '—', s: '按次数/金额' })
  return `<div class="stats">${items.map((i) => `<div class="stat"><div class="k">${esc(i.k)}</div><div class="v">${esc(i.v)}</div><div class="s">${esc(i.s)}</div></div>`).join('')}</div>`
}

function rowHtml(e, brief, unit) {
  const meta = [e.cat || '默认']
  if (e.qty != null) meta.push(String(e.qty))
  if (e.customer) meta.push(e.customer)
  if (e.note) meta.push(e.note)
  return `<li class="row" data-id="${esc(e.id)}">
    <div class="main"><div class="t">${esc(e.title || '未命名')}</div><div class="m">${esc(meta.join(' · '))}</div></div>
    <div class="amt">${e.amount == null ? '' : esc(fmt(e.amount, unit))}</div>
    <button class="del" data-del="${esc(e.id)}" aria-label="删除">×</button>
  </li>`
}

function emptyHtml(brief) {
  return `<div class="empty"><b>还没有${esc(brief.entryNoun)}</b>点下面的大按钮，记第一${esc(brief.entryNoun)}。</div>`
}

function homeHtml(brief, style, stats, entries) {
  const unit = stats.unit
  const recent = entries.slice(0, style.density === 'dense' ? 12 : 4)
  const list = recent.length
    ? `<ul class="rows" data-list="recent">${recent.map((e) => rowHtml(e, brief, unit)).join('')}</ul>`
    : emptyHtml(brief)
  const totalText = stats.total == null ? String(stats.count) : fmt(stats.total, unit)
  const kicker = esc(brief.kicker || '今天')

  const templates = {
    centered: () => `<div class="hero">
      <div class="kicker">${kicker}</div>
      <div class="bignum"><span data-k="total">${esc(totalText)}</span><small>${esc(brief.metrics.total)}</small></div>
      <div class="ledgerline"><span data-k="count">${stats.count}</span> 笔 · 今天 <span data-k="today">${stats.today}</span> · 最多 <span data-k="top">${esc(stats.top || '—')}</span></div>
      <p class="lead">${esc(brief.goal)}</p>
      <button class="btn" data-go="compose">${esc(brief.primary)}</button>
    </div>
    <div class="rule"></div>
    <div class="kicker">${esc(brief.recentTitle)}</div>
    ${list}`,

    dock: () => `<div class="orbHero">
      <div class="orb" aria-hidden="true"></div>
      <div class="kicker">${kicker}</div>
      <h1 class="h1">${esc(brief.goal)}</h1>
      <div class="hugeRow">
        <div><b data-k="total">${esc(totalText)}</b><span>${esc(brief.metrics.total)}</span></div>
        <div><b data-k="count">${stats.count}</b><span>${esc(brief.metrics.count)}</span></div>
      </div>
      <button class="btn" data-go="compose">${esc(brief.primary)}</button>
    </div>
    <div class="kicker">${esc(brief.recentTitle)}</div>
    ${list}`,

    rail: () => `<div class="kicker">TODAY / ${esc(brief.appNoun)}</div>
    <div class="kpiGrid">
      <div><span>${esc(brief.metrics.total)}</span><b data-k="total">${esc(totalText)}</b></div>
      <div><span>${esc(brief.metrics.count)}</span><b data-k="count">${stats.count}</b></div>
      <div><span>今天</span><b data-k="today">${stats.today}</b></div>
      <div><span>${esc(brief.metrics.top)}</span><b data-k="top">${esc(stats.top || '—')}</b></div>
    </div>
    <div class="card"><h3>${esc(brief.recentTitle)}</h3>${list}</div>
    <div class="card"><h3>分布</h3><div class="bars" data-bars>${barsHtml(stats)}</div></div>`,

    split: () => `<div class="kicker">${kicker}</div>
    <p class="bodyCopy">${esc(brief.goal)}</p>
    <button class="btn" data-go="compose">${esc(brief.primary)}</button>
    <ol class="indexList">${(recent.length ? recent : []).map((e, i) => `<li>
      <span class="no">${String(i + 1).padStart(2, '0')}</span>
      <span class="ix"><b>${esc(e.title || '未命名')}</b><small>${esc(e.cat || '默认')}</small></span>
      <em>${e.amount == null ? '' : esc(fmt(e.amount, unit))}</em>
    </li>`).join('') || `<li class="indexEmpty">${esc(brief.recentTitle)}还是空的</li>`}</ol>`,

    chunky: () => `<div class="greetBig">${kicker}</div>
    <p class="lead">${esc(brief.goal)}</p>
    <div class="tileGrid">
      <div class="tile t1"><span>${esc(brief.metrics.total)}</span><b data-k="total">${esc(totalText)}</b></div>
      <div class="tile t2"><span>${esc(brief.metrics.count)}</span><b data-k="count">${stats.count}</b></div>
      <div class="tile t3"><span>今天</span><b data-k="today">${stats.today}</b></div>
    </div>
    <button class="btn" data-go="compose">${esc(brief.primary)}</button>
    <div class="stickerRow"><span class="sticker">${esc(brief.metrics.top)}</span><b data-k="top">${esc(stats.top || '—')}</b></div>
    ${list}`,

    poster: () => `<div class="posterNum" data-k="total">${esc(totalText)}</div>
    <div class="posterCap">${esc(brief.metrics.total)} / <span data-k="count">${stats.count}</span> 笔 / 今天 <span data-k="today">${stats.today}</span></div>
    <button class="btn hugeBtn" data-go="compose">${esc(brief.primary)}</button>
    <div class="posterRows">${recent.map((e) => `<div class="posterRow"><span>${esc(e.title || '未命名')}</span><b>${e.amount == null ? '' : esc(fmt(e.amount, unit))}</b></div>`).join('')}</div>`,

    dense: () => `<div class="filterBar"><span class="kicker">${kicker}</span><span class="note">把今天的都记上，别攒着</span></div>
    <table class="dataTable"><thead><tr><th>${esc(brief.appNoun)}</th><th>分类</th><th style="text-align:right">数值</th></tr></thead>
    <tbody>${recent.map((e) => `<tr><td>${esc(e.title || '未命名')}</td><td>${esc(e.cat || '')}</td><td style="text-align:right">${e.amount == null ? '—' : esc(fmt(e.amount, unit))}</td></tr>`).join('')}</tbody></table>
    <div class="kpiStrip">
      <div><span>${esc(brief.metrics.total)}</span><b data-k="total">${esc(totalText)}</b></div>
      <div><span>${esc(brief.metrics.count)}</span><b data-k="count">${stats.count}</b></div>
      <div><span>今天</span><b data-k="today">${stats.today}</b></div>
    </div>`,
  }

  const body = (templates[style.frame] || templates.centered)()
  return `<section class="screen on" data-screen="home">${body}</section>`
}

function barsHtml(stats) {
  const rows = Object.entries(stats.byCat).sort((a, b) => b[1] - a[1])
  const max = rows.length ? rows[0][1] : 1
  if (!rows.length) return '<div class="note">还没有数据。</div>'
  return rows
    .map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><span class="track"><span class="fill" style="width:${Math.max(4, Math.round((v / max) * 100))}%"></span></span><span class="n">${esc(String(Math.round(v * 100) / 100))}</span></div>`)
    .join('')
}

function fieldsHtml(fields) {
  return fields
    .map((f) => {
      const lb = `<span class="lb">${esc(f.label)}</span>`
      if (f.type === 'select') {
        return `<label class="field">${lb}<select data-field="${f.key}">${(f.options || []).map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>`
      }
      return `<label class="field">${lb}<input data-field="${f.key}" type="${f.type === 'number' ? 'number' : 'text'}" inputmode="${f.type === 'number' ? 'decimal' : 'text'}" placeholder="${esc(f.placeholder || '')}" /></label>`
    })
    .join('')
}

function composeHtml(brief, style) {
  const voiceBtn = `<div class="voice"><button class="btn ghost" data-voice data-feature="voice">🎙 按住说一句</button><span class="hint" data-voice-hint>比如「${esc(brief.voiceExample || '西瓜三块五走了二十斤')}」</span></div>`
  const head = `<div class="kicker">快速记录</div><h2 class="h1" style="font-size:clamp(26px,6vw,34px)">${esc(brief.composeTitle)}</h2><p class="lead">${esc(brief.composeLead)}</p>`

  if (style.interaction === 'command') {
    return `<section class="screen" data-screen="compose">
      ${head}
      <div class="card">
        ${voiceBtn}
        <label class="field" style="margin-top:14px"><span class="lb">说一句话，或者直接打</span>
          <input data-cmd placeholder="${esc(brief.voiceExample || '买早餐八块')}" autocomplete="off" /></label>
        <div class="note" data-cmd-preview>我先听着，你打完我告诉你听懂了啥。</div>
        <div class="chips" data-cmd-actions><button class="btn block" data-cmd-add>就记这一笔</button></div>
      </div>
      <div class="card"><h3>常记的</h3><div class="chips">${brief.quickChips.map((c) => `<button class="chip" data-chip="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
    </section>`
  }

  if (style.interaction === 'chips') {
    const titleField = brief.fields.find((f) => f.key === 'title') || { label: '内容', placeholder: '比如 早餐' }
    return `<section class="screen" data-screen="compose">
      ${head}
      <div class="card">
        ${voiceBtn}
        <div class="kicker" style="margin-top:16px">点一下就填</div>
        <div class="chips">${brief.quickChips.map((c) => `<button class="chip" data-chip="${esc(c)}">${esc(c)}</button>`).join('')}</div>
        <label class="field"><span class="lb">${esc(titleField.label)}</span><input data-field="title" placeholder="${esc(titleField.placeholder || '比如 早餐')}" /></label>
        ${brief.hasMoney ? `<label class="field"><span class="lb">${esc(brief.amountLabel)}</span><input data-field="amount" type="number" inputmode="decimal" placeholder="0" /></label>` : ''}
        <label class="field"><span class="lb">备注</span><input data-field="note" placeholder="可选" /></label>
        <button class="btn block" data-add>${esc(brief.primary)}</button>
      </div>
    </section>`
  }

  return `<section class="screen" data-screen="compose">
    ${head}
    <div class="card">
      ${voiceBtn}
      <form data-form style="margin-top:14px">
        ${fieldsHtml(brief.fields)}
        <button class="btn block" type="submit">${esc(brief.primary)}</button>
      </form>
    </div>
  </section>`
}

function listHtml(brief, style, entries) {
  const cats = [...new Set(entries.map((e) => e.cat).filter(Boolean))]
  return `<section class="screen" data-screen="list">
    <div class="kicker">全部</div><h2 class="h1" style="font-size:clamp(26px,6vw,34px)">${esc(brief.listTitle)}</h2>
    <input class="search" data-search data-feature="search" placeholder="搜标题、分类或备注" />
    <div class="chips" data-filter>${['全部', ...cats].map((c, i) => `<button class="chip${i === 0 ? ' on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <div data-list-wrap>${entries.length ? `<ul class="rows" data-list="all">${entries.map((e) => rowHtml(e, brief, brief.unit)).join('')}</ul>` : emptyHtml(brief)}</div>
  </section>`
}

function insightsHtml(brief, stats) {
  const rows = Object.entries(stats.byCat).sort((a, b) => b[1] - a[1])
  const max = rows.length ? rows[0][1] : 1
  return `<section class="screen" data-screen="insights">
    <div class="kicker">一眼看清</div><h2 class="h1" style="font-size:clamp(26px,6vw,34px)">${esc(brief.insightTitle)}</h2>
    <p class="lead" data-summary>${esc(brief.summaryText || '')}</p>
    <div class="chips"><button class="btn ghost" data-speak>🔊 念给我听</button><button class="btn ghost" data-copy>复制这段</button></div>
    <div class="card"><h3>分类占比</h3><div class="bars" data-bars>${rows
      .map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><span class="track"><span class="fill" style="width:${Math.max(4, Math.round((v / max) * 100))}%"></span></span><span class="n">${esc(String(Math.round(v * 100) / 100))}</span></div>`)
      .join('') || '<div class="note">还没有数据。</div>'}</div></div>
    <div class="card"><h3>你在意的事</h3><ul class="rows">${brief.mustHave.map((m, i) => `<li class="row" data-requirement="${esc(m.id)}"><div class="main"><div class="t">${i + 1}. ${esc(m.title)}</div><div class="m">${esc(m.why)}</div></div></li>`).join('')}</ul></div>
  </section>`
}

function settingsHtml(brief) {
  const swatches = [
    ['#2f6f4f', '#b96a3c', '森林绿'],
    ['#7c5cff', '#22d3ee', '极光紫'],
    ['#2563eb', '#0ea5a4', '冷静蓝'],
    ['#c2261c', '#1c1a17', '杂志红'],
    ['#ff6b8a', '#ffb703', '糖果粉'],
    ['#111111', '#ffd166', '墨黑'],
  ]
    .map(([c, c2, name]) => `<button class="swatch" data-accent="${c}" data-accent2="${c2}" title="${name}" aria-label="${name}" style="background:${c}"></button>`)
    .join('')

  return `<section class="screen" data-screen="settings">
    <div class="kicker">设置</div><h2 class="h1" style="font-size:clamp(26px,6vw,34px)">怎么用着舒服</h2>
    <div class="card">
      <h3>外观</h3>
      <div class="note" style="margin-bottom:6px">同一套东西，调成你顺眼的样子。改完自动记住。</div>
      <div class="kicker">强调色</div>
      <div class="swatches" data-accent-pick>${swatches}</div>
      <div class="kicker">圆角</div>
      <div class="chips" data-radius-pick>
        <button class="chip" data-radius="0">直角</button>
        <button class="chip" data-radius="10">小圆角</button>
        <button class="chip" data-radius="20">大圆角</button>
      </div>
      <div class="toggle"><div><b>紧凑模式</b><small>一屏多看两行，适合天天翻</small></div><button class="sw" data-toggle="compact" aria-label="紧凑模式"></button></div>
      <div class="toggle"><div><b>大字模式</b><small>给看不清小字的人，字号整体放大</small></div><button class="sw" data-toggle="big" aria-label="大字模式"></button></div>
    </div>
    <div class="card">
      <div class="toggle"><div><b>念给我听</b><small>统计页可以朗读当天小结</small></div><button class="sw on" data-toggle="speak" aria-label="朗读"></button></div>
      <div class="toggle" data-feature="offline"><div><b>离线可用</b><small>所有数据只存在这台设备上，不联网也能记</small></div><span class="note">已开启 · 本地</span></div>
    </div>
    <div class="card"><h3>数据</h3>
      <p class="note" data-feature="no-account">存放位置：浏览器本地存储（localStorage）。换浏览器或清理缓存会丢，重要数据请导出。没有账号、没有上传。</p>
      <button class="btn ghost block" data-export-csv data-feature="export">导出 CSV（Excel 能打开）</button>
      <button class="btn ghost block" data-export data-feature="export" style="margin-top:10px">导出全部数据（JSON）</button>
      <button class="btn ghost block" data-clear style="margin-top:10px">清空所有记录</button>
    </div>
    <div class="card"><h3>关于</h3><p class="note">${esc(brief.appNoun)} · 由 dsh-intent-forge 根据「${esc(brief.wish)}」生成的原型。没有任何账号、广告、上传。</p></div>
  </section>`
}

function featureBlocksFor(brief) {
  return normalizeFeatureBlocks(brief.featureBlocks)
}

function featureScreensFor(brief, entries) {
  return featureBlocksFor(brief).map((block) => renderFeatureBlock(block, entries)).join('')
}

function screensFor(brief, style, stats, entries) {
  return [homeHtml(brief, style, stats, entries), composeHtml(brief, style), listHtml(brief, style, entries), insightsHtml(brief, stats), settingsHtml(brief), featureScreensFor(brief, entries)].join('')
}

function shell(style, brief, screens, stats) {
  const unit = stats?.unit || ''
  const totalText = stats?.total == null ? String(stats?.count ?? '—') : fmt(stats.total, unit)
  const aside = `<div class="asideStats">
      <div><span>${esc(brief.metrics.total)}</span><b data-k="total">${esc(totalText)}</b></div>
      <div><span>${esc(brief.metrics.count)}</span><b data-k="count">${stats?.count ?? 0}</b></div>
      <div><span>今天</span><b data-k="today">${stats?.today ?? 0}</b></div>
      <div><span>${esc(brief.metrics.top)}</span><b data-k="top">${esc(stats?.top || '—')}</b></div>
    </div>`
  const nav = navHtml(style, brief.screens)
  const brand = `<div class="brand"><span class="mark">${esc(brief.appNoun.slice(0, 1))}</span><span class="brandName">${esc(brief.appNoun)}</span></div>`
  if (style.frame === 'centered') {
    return `<div class="page wrap"><header class="topbar">${brand}<nav class="topnav">${nav}</nav></header><main class="main">${screens}</main><footer class="foot">本地原型 · 无账号 · 数据只存这台设备</footer></div>`
  }
  if (style.frame === 'dock') {
    return `<div class="stage"><header class="heroTop"><div class="brand"><span class="mark">${esc(brief.appNoun.slice(0, 2))}</span><span>${esc(brief.appNoun)}</span></div></header><main>${screens}</main></div><nav class="dock">${nav}</nav>`
  }
  if (style.frame === 'rail') {
    return `<aside class="rail">${brand}<nav>${nav}</nav><div class="note" style="margin-top:auto">v0.1</div></aside><main class="main">${screens}</main>`
  }
  if (style.frame === 'split') {
    return `<div class="wrap"><header class="masthead"><div class="brand"><span>${esc(brief.appNoun)}</span><span>${new Date().getFullYear()} · 第 1 期</span></div><h1 class="h1">${esc(brief.appNoun)}</h1><nav class="topnav">${nav}</nav></header><div class="split"><main class="mainCol">${screens}</main><aside class="asideCol"><div class="kicker">本期数字</div>${aside}<div class="card" style="margin-top:18px"><h3>这一期在解决</h3><p class="note">${esc(brief.goal)}</p></div></aside></div></div>`
  }
  if (style.frame === 'chunky') {
    return `<div class="app"><header class="greet">${brand}<span class="note">本地 · 离线</span></header><main>${screens}</main><nav class="tabs">${nav}</nav></div>`
  }
  if (style.frame === 'poster') {
    return `<div class="poster"><header class="topbar">${brand}<nav class="topnav">${nav}</nav></header><main>${screens}</main></div>`
  }
  return `<aside class="side">${brand}<nav>${nav}</nav></aside><div class="body"><header class="toolbar"><div class="blurb">${esc(brief.appNoun)} · 本地 · 无账号</div><button class="btn ghost" data-go="compose">${esc(brief.primary)}</button></header><main class="main">${screens}</main></div>`
}

/* ------------------------------------------------------------------- js */



/* --------------------------------------------------------------- render */

function briefForRender(brief, pack) {
  const unitMap = { amount: pack.fields.find((f) => f.key === 'amount')?.unit || '' }
  const hasMoney = pack.fields.some((f) => f.key === 'amount')
  const metrics = pack.metrics
  const baseScreens = (ARCHETYPES[brief.archetype] || ARCHETYPES.tool).screens
  const extraScreens = (pack.featureBlocks || []).map((block) => ({ id: block.screen, label: block.label || block.id }))
  const screens = baseScreens.concat(extraScreens.filter((screen) => !baseScreens.some((base) => base.id === screen.id)))
  return {
    ...brief,
    metrics,
    fields: pack.fields,
    featureBlocks: pack.featureBlocks || [],
    screens,
    primary: (ARCHETYPES[brief.archetype] || ARCHETYPES.tool).primary,
    appNoun: brief.appNoun,
    listTitle: brief.listTitle || `${brief.entryNoun}明细`,
    recentTitle: brief.recentTitle || `最近${brief.entryNoun}`,
    homeTitle: brief.homeTitle || (brief.archetype === 'tool' ? '工作台' : '今天'),
    composeTitle: brief.composeTitle || `记一${brief.entryNoun}`,
    composeLead: brief.composeLead || '能少填一个是一个，剩下的我来补。',
    insightTitle: brief.insightTitle || '这个月怎么样',
    kicker: (ARCHETYPES[brief.archetype] || ARCHETYPES.tool).homeKicker,
    hasMoney,
    unit: unitMap.amount,
    amountLabel: pack.fields.find((f) => f.key === 'amount')?.label || '金额',
    quickChips: pack.samples.slice(0, 4).map((s) => s.title),
    voiceExample: pack.samples[0]
      ? `${pack.samples[0].title}${pack.samples[0].amount != null ? ` ${pack.samples[0].amount} 块` : ''}`
      : '随便说一句',
    formula: pack.formula || (hasMoney ? '口径：合计 = 所有已记录条目相加，不猜、不补、不联网。' : ''),
    salesCat: pack.salesCat || '',
  }
}

export function renderVariant({ brief, style, entries }) {
  if (brief.archetype === 'docs') return renderDocsVariant({ brief, style, entries })
  const pack = DOMAINS[brief.domainKey] || GENERIC
  const view = briefForRender(brief, pack)
  const stats = computeStats(entries, view.unit, { salesOnly: Boolean(view.salesCat), metricMode: pack.metricMode || 'sum' })
  const screens = screensFor(view, style, stats, entries)
  const html = [
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />',
    `<title>${esc(brief.appNoun)} · ${esc(style.name)}</title>`,
    `<style>${BASE_CSS}${THEME_CSS(style)}</style></head>`,
    `<body class="f-${style.frame} s-${style.id} d-${style.density}">`,
    shell(style, view, screens, stats),
    '<div class="toast" role="status"></div>',
    `<script>${CLIENT_JS.replace('__DATA__', JSON.stringify({
      key: `forge:${brief.id}:${style.id}`,
      appNoun: brief.appNoun,
      entryNoun: brief.entryNoun,
      unit: view.unit,
      fields: pack.fields,
      entries,
      salesCat: view.salesCat || '',
      metricMode: pack.metricMode || 'sum',
      featureBlocks: view.featureBlocks || [],
      dense: style.density === 'dense',
    }).replace(/</g, '\\u003c')).replace('__PARSER__', parseSpoken.toString())}</script>`,
    '</body></html>',
  ].join('\n')
  return { html, view, stats }
}

/* ------------------------------------------------------- docs variant */

const DOCS_CHAPTERS = [
  '基本概念与定义', '核心原理', '典型方法与流程', '计算与推导', '实例与例题', '常见易错点', '扩展与延伸', '本章小结',
]

function renderDocsVariant({ brief, style, entries }) {
  const collection = (brief.collection && brief.collection.groups?.length)
    ? brief.collection
    : { groups: [{ name: '目录', items: (entries || []).map((e) => ({ title: e.title || '未命名条目' })) }] }
  const groups = collection.groups.filter((g) => g.items && g.items.length)
  const flat = []
  groups.forEach((g) => g.items.forEach((item, j) => flat.push({ title: item.title, group: g.name, j })))

  const accent = style.tokens.accent
  const fontDisplay = style.tokens.fontDisplay
  const fontBody = style.tokens.fontBody

  const css = `
*,*::before,*::after{box-sizing:border-box}
:root{--bg:#f7f7f5;--surface:#ffffff;--surface2:#f0efec;--fg:#1c1e21;--muted:#5b6470;--line:#e6e4df;--line-strong:#d4d1ca;--accent:${accent};--accent-soft:color-mix(in srgb,${accent} 12%,transparent);--code-bg:#f3f4f6;--code-fg:#24292f;--ex-bg:#f2f6f2;--ex-line:#c7dcc7;--ex-head:#3a6b3c;--hw-bg:#f4f2fa;--hw-line:#d4cceb;--hw-head:#5b4b8f;--warn-bg:#fdf3e7;--warn-line:#e7c58f;--warn-text:#8a5a1a;--radius:${style.tokens.radius};--fd:${fontDisplay};--fb:${fontBody};--mono:'SF Mono','Cascadia Code',Consolas,'Courier New',monospace}
html[data-theme="dark"]{--bg:#0e1116;--surface:#161a20;--surface2:#1c2128;--fg:#e6e9ee;--muted:#8b949e;--line:#262c34;--line-strong:#323944;--code-bg:#10151b;--code-fg:#d8dee7;--ex-bg:#142017;--ex-line:#2f4a34;--ex-head:#7aa87c;--hw-bg:#1a1624;--hw-line:#474063;--hw-head:#a294d1;--warn-bg:#221a10;--warn-line:#6e5833;--warn-text:#d9a85c;--surface2:#1b2129}
html,body{margin:0;padding:0}
body{background:var(--bg);color:var(--fg);font-family:var(--fb);font-size:16px;line-height:1.7;-webkit-font-smoothing:antialiased}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
.shell{display:flex;min-height:100vh}
.sidebar{width:280px;flex:0 0 280px;height:100vh;position:sticky;top:0;background:var(--surface);border-right:1px solid var(--line);display:flex;flex-direction:column;overflow-y:auto}
.brand{padding:22px 22px 16px;border-bottom:1px solid var(--line)}
.brand .kicker{font-size:11px;letter-spacing:.18em;color:var(--muted);text-transform:uppercase}
.brand h2{font-size:18px;margin:6px 0 0;font-weight:650}
.brand .sub{display:block;font-size:12px;color:var(--muted);font-weight:400;margin-top:2px}
.nav{padding:8px 0}
.nav-group{padding:6px 0}
.nav-head{padding:9px 22px;font-size:12px;letter-spacing:.14em;color:var(--muted);display:flex;align-items:center;gap:8px}
.nav-head .dot{width:7px;height:7px;border-radius:50%;background:var(--line-strong)}
.nav-item{display:block;padding:6px 22px 6px 38px;color:var(--muted);font-size:14px;border-left:2px solid transparent;line-height:1.45;min-height:46px;align-content:center}
.nav-item:hover{background:var(--surface2);color:var(--fg);text-decoration:none}
.nav-item.on{color:var(--fg);border-left-color:var(--accent);background:var(--accent-soft);font-weight:550}
.side-foot{padding:16px 22px;font-size:12px;color:var(--muted);border-top:1px solid var(--line);margin-top:auto}
.main{flex:1;min-width:0;display:flex;flex-direction:column}
.topbar{height:60px;flex:0 0 60px;display:flex;align-items:center;gap:14px;padding:0 26px;border-bottom:1px solid var(--line);background:var(--surface);position:sticky;top:0;z-index:10}
.crumbs{font-size:13px;color:var(--muted);flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.crumbs b{color:var(--fg);font-weight:550}
.theme-btn{border:1px solid var(--line-strong);background:var(--surface);color:var(--muted);padding:7px 14px;border-radius:8px;font-size:13px;cursor:pointer;min-height:46px}
.theme-btn:hover{border-color:var(--accent);color:var(--accent)}
.content{padding:0 0 120px;max-width:880px;width:100%;margin:0 auto}
.home{padding:44px 44px 0}
.hero{padding-bottom:30px;border-bottom:1px solid var(--line)}
.hero .eyebrow{font-size:12px;letter-spacing:.22em;color:var(--accent);text-transform:uppercase}
.hero h1{font-family:var(--fd);font-size:32px;font-weight:700;margin:12px 0 12px;line-height:1.25}
.hero p{font-size:15px;color:var(--muted);max-width:60ch;margin:0}
.layer{margin-top:38px}
.layer-title{display:flex;align-items:baseline;gap:12px;margin-bottom:14px}
.layer-title .idx{font-family:var(--fd);font-size:15px;color:var(--muted);font-style:italic}
.layer-title h3{font-size:19px;font-weight:650;margin:0}
.layer-title .cnt{font-size:12px;color:var(--muted)}
.grid{display:grid;grid-template-columns:1fr;gap:10px}
.doc-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:16px 20px;display:block;color:inherit;min-height:46px}
.doc-card:hover{text-decoration:none;border-color:var(--line-strong)}
.doc-card .cn{display:flex;align-items:center;gap:10px}
.doc-card .serial{font-family:var(--fd);color:var(--muted);font-size:13px;font-style:italic;flex:none}
.doc-card h4{font-size:15px;font-weight:600;margin:0}
.doc-article{padding:40px 44px 80px}
.doc-head .doc-crumb{font-size:13px;color:var(--muted);margin-bottom:14px}
.doc-head h1{font-family:var(--fd);font-size:30px;font-weight:700;margin:4px 0 0;line-height:1.25}
.doc-head .sub{margin-top:6px;color:var(--muted)}
.doc-toc{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:18px 22px;margin:26px 0 8px}
.doc-toc-title{font-size:12px;letter-spacing:.14em;color:var(--muted);margin-bottom:10px}
.doc-toc ol{margin:0;padding-left:20px}
.doc-toc li{font-size:14px;color:var(--muted);margin:4px 0}
.doc-prose{margin-top:28px;font-family:var(--fd);font-size:17px;line-height:1.85}
.doc-prose h2{font-family:var(--fb);font-size:21px;font-weight:700;margin:40px 0 14px}
.doc-prose p{margin:0 0 15px}
.doc-prose strong{font-family:var(--fb);font-weight:600}
.doc-formula{text-align:center;font-family:var(--fd);font-style:italic;font-size:18px;padding:15px 12px;margin:18px auto;max-width:620px}
.doc-fn{margin-right:8px;font-style:normal;font-size:13px;color:var(--muted);font-family:var(--fb)}
.doc-table-wrap{overflow-x:auto;margin:18px 0}
.doc-table{border-collapse:collapse;width:100%;font-family:var(--fb);font-size:14px}
.doc-table th,.doc-table td{border:1px solid var(--line-strong);padding:8px 13px;text-align:left}
.doc-table th{background:var(--surface2);font-weight:600}
.doc-table caption{caption-side:top;text-align:left;font-size:13px;color:var(--muted);padding-bottom:8px}
.doc-code{background:var(--code-bg);color:var(--code-fg);border-radius:10px;padding:15px 18px;overflow-x:auto;font-family:var(--mono);font-size:13.5px;line-height:1.6;margin:18px 0}
.doc-example,.doc-hw,.doc-warn{border-radius:10px;padding:18px 22px;margin:20px 0;font-family:var(--fb)}
.doc-example{background:var(--ex-bg);border:1px solid var(--ex-line)}
.doc-example .doc-ex-head{color:var(--ex-head);font-weight:650;font-size:14px;margin-bottom:8px}
.doc-hw{background:var(--hw-bg);border:1px solid var(--hw-line)}
.doc-hw .doc-hw-head{color:var(--hw-head);font-weight:650;font-size:14px;margin-bottom:8px}
.doc-warn{background:var(--warn-bg);border:1px solid var(--warn-line);color:var(--warn-text)}
.doc-warn .doc-warn-head{font-weight:650;font-size:14px;margin-bottom:6px}
.doc-sol{margin-top:8px}
.doc-tail{margin-top:26px;color:var(--muted);font-size:14px}
.doc-must{margin-top:40px;border-top:1px solid var(--line);padding-top:20px}
.doc-must h3{font-family:var(--fb);font-size:15px;margin:0 0 12px}
.doc-must ul{list-style:none;margin:0;padding:0}
.doc-must li{font-size:13.5px;color:var(--muted);margin:7px 0;padding-left:18px;position:relative}
.doc-must li::before{content:"·";position:absolute;left:4px}
@media(max-width:820px){.sidebar{position:fixed;left:-280px;transition:left .2s;z-index:50}.sidebar.open{left:0}.content{max-width:none}.home{padding:28px 18px 0}.doc-article{padding:28px 18px 60px}.topbar{padding:0 14px}.hero h1{font-size:26px}}
.menu-btn{display:none;border:1px solid var(--line-strong);background:var(--surface);color:var(--muted);padding:6px 12px;border-radius:8px;cursor:pointer;font-size:14px;min-height:46px}
@media(max-width:820px){.menu-btn{display:inline-block}}
.scrim{display:none}
@media(max-width:820px){.scrim{display:block;position:fixed;inset:0;background:rgba(0,0,0,.35);opacity:0;pointer-events:none;transition:.2s;z-index:40}.scrim.show{opacity:1;pointer-events:auto}}
`

  const home = `<section class="screen on" data-screen="home">
    <div class="home">
      <div class="hero">
        <div class="eyebrow">Documentation · Knowledge Base</div>
        <h1>${esc(brief.appNoun)}</h1>
        <p>${esc(brief.goal)}</p>
        <p class="sub" style="margin-top:10px;color:var(--muted)">共 ${flat.length} 条 · ${groups.length} 个分组 · 深浅色可切换</p>
      </div>
      ${groups.map((g, gi) => `<section class="layer">
        <div class="layer-title"><span class="idx">${String(gi + 1).padStart(2, '0')}</span><h3>${esc(g.name)}</h3><span class="cnt">${g.items.length} 条</span></div>
        <div class="grid">${g.items.map((item, ji) => {
          const idx = flat.findIndex((f) => f.group === g.name && f.j === ji)
          return `<a class="doc-card" href="#/i/${idx}"><div class="cn"><span class="serial">${String(idx + 1).padStart(2, '0')}</span><h4>${esc(item.title)}</h4></div></a>`
        }).join('')}</div>
      </section>`).join('')}
      <div class="doc-must" data-screen="home">
        <h3>这一版在解决的事</h3>
        <ul>${brief.mustHave.map((m) => `<li data-requirement="${esc(m.id)}">${esc(m.title)} —— ${esc(m.why)}</li>`).join('')}</ul>
      </div>
    </div>
  </section>`

  const article = `<section class="screen" data-screen="article"><div class="doc-article" id="articleRoot"></div></section>`

  const data = JSON.stringify({
    key: `forge:${brief.id}:${style.id}`,
    appNoun: brief.appNoun,
    goal: brief.goal,
    groups,
    flat: flat.map((f) => ({ title: f.title, group: f.group })),
    mustHave: brief.mustHave.map((m) => ({ id: m.id, title: m.title, why: m.why })),
  }).replace(/</g, '\\u003c')

  const js = `
const DATA = ${data}
const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
let theme = 'light'
try { theme = localStorage.getItem(DATA.key + ':theme') || (matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') } catch (e) {}
function applyTheme(t) { theme = t; document.documentElement.setAttribute('data-theme', t); document.getElementById('themeBtn').textContent = t === 'dark' ? '浅色' : '深色'; try { localStorage.setItem(DATA.key + ':theme', t) } catch (e) {} }

function renderNav(current) {
  const el = document.getElementById('nav')
  let html = ''
  let n = 0
  DATA.groups.forEach((g) => {
    html += '<div class="nav-group"><div class="nav-head"><span class="dot"></span>' + escHtml(g.name) + '</div>'
    g.items.forEach((item) => {
      const idx = n++
      html += '<a class="nav-item' + (current === idx ? ' on' : '') + '" href="#/i/' + idx + '">' + escHtml(item.title) + '</a>'
    })
    html += '</div>'
  })
  el.innerHTML = html
}

function renderHome() {
  document.querySelector('.screen[data-screen="home"]').classList.add('on')
  document.querySelector('.screen[data-screen="article"]').classList.remove('on')
  document.getElementById('crumbs').innerHTML = '目录'
  renderNav(-1)
}

function renderArticle(idx) {
  const f = DATA.flat[idx]
  if (!f) { renderHome(); return }
  document.querySelector('.screen[data-screen="home"]').classList.remove('on')
  document.querySelector('.screen[data-screen="article"]').classList.add('on')
  document.getElementById('crumbs').innerHTML = '目录 / ' + escHtml(f.group) + ' / <b>' + escHtml(f.title) + '</b>'
  renderNav(idx)
  const root = document.getElementById('articleRoot')
  root.innerHTML = '<header class="doc-head"><div class="doc-crumb">' + escHtml(f.group) + ' · 第 ' + (idx + 1) + ' 条 / 共 ' + DATA.flat.length + ' 条</div><h1>' + escHtml(f.title) + '</h1></header>'
    + '<nav class="doc-toc"><div class="doc-toc-title">本章目录</div><ol>' + ${JSON.stringify(DOCS_CHAPTERS)}.map((c, i) => '<li>' + String(i + 1).padStart(2, '0') + ' · ' + escHtml(c) + '</li>').join('') + '</ol></nav>'
    + '<div class="doc-prose"><h2>1.1&nbsp; 开篇</h2><p>本节围绕「' + escHtml(f.title) + '」展开，先给<strong>定义</strong>，再讲<strong>核心方法</strong>，最后落到<strong>易错点</strong>与可套用的例子。</p>'
    + '<div class="doc-formula"><span class="doc-fn">(1-1)</span>f(x) = A · sin(ωt + φ)</div>'
    + '<div class="doc-table-wrap"><table class="doc-table"><caption>表 1-1&nbsp; 关键概念对照</caption><thead><tr><th>概念</th><th>含义</th><th>备注</th></tr></thead><tbody><tr><td>对象</td><td>「' + escHtml(f.title) + '」的基本实体</td><td>定义见正文</td></tr><tr><td>度量</td><td>由对象派生的量</td><td>单位待定</td></tr><tr><td>约束</td><td>边界条件</td><td>易错区</td></tr></tbody></table></div>'
    + '<pre class="doc-code"># 「' + escHtml(f.title) + '」方法骨架（伪代码，正文待填充）\\ndef solve(x):\\n    y = do_step(x)\\n    return verify(y)</pre>'
    + '<div class="doc-example"><div class="doc-ex-head">【例 1-1】</div><p>给定「' + escHtml(f.title) + '」的一组输入，求对应输出。</p><p class="doc-sol"><strong>解：</strong>按方法逐步代入得到结果（正文待填充）。</p></div>'
    + '<div class="doc-hw"><div class="doc-hw-head">⧉ 练习题</div><p>1. 复述「' + escHtml(f.title) + '」的核心定义，并各举一个正例与反例。</p><p>2. 完成一个最小可运行示例，并写出验证步骤。</p></div>'
    + '<div class="doc-warn"><div class="doc-warn-head">⚠ 易错提示</div><p>常见错误是把「定义」与「度量」混为一谈：先定义，再谈度量（正文待填充）。</p></div>'
    + '<p class="doc-tail">—— 「' + escHtml(f.title) + '」正文骨架 · 完整长文按此排版系统逐章填充。</p></div>'
  try { localStorage.setItem(DATA.key + ':last', String(idx)) } catch (e) {}
  window.scrollTo(0, 0)
}

function route() {
  const h = location.hash
  const m = h.match(/^#\\/i\\/(\\d+)$/)
  if (m) renderArticle(Number(m[1]))
  else renderHome()
  const sb = document.getElementById('sidebar'); sb.classList.remove('open'); document.getElementById('scrim').classList.remove('show')
}

document.getElementById('themeBtn').addEventListener('click', () => applyTheme(theme === 'dark' ? 'light' : 'dark'))
document.getElementById('menuBtn').addEventListener('click', () => { document.getElementById('sidebar').classList.add('open'); document.getElementById('scrim').classList.add('show') })
document.getElementById('scrim').addEventListener('click', () => { document.getElementById('sidebar').classList.remove('open'); document.getElementById('scrim').classList.remove('show') })
window.addEventListener('hashchange', route)
applyTheme(theme)
route()
`

  const html = [
    '<!doctype html><html lang="zh-CN" data-theme="light"><head><meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />',
    `<title>${esc(brief.appNoun)} · ${esc(style.name)}</title>`,
    `<style>${css}</style></head>`,
    '<body><div class="scrim" id="scrim"></div><div class="shell">',
    `<aside class="sidebar" id="sidebar"><div class="brand"><div class="kicker">Documentation</div><h2>${esc(brief.appNoun)}</h2><span class="sub">${flat.length} 条 · ${groups.length} 组</span></div><div class="nav" id="nav"></div><div class="side-foot">本地原型 · 无账号 · 离线可读</div></aside>`,
    `<div class="main"><header class="topbar"><button class="menu-btn" id="menuBtn">☰</button><div class="crumbs" id="crumbs">目录</div><button class="theme-btn" id="themeBtn">深色</button></header><div class="content">${home}${article}</div></div>`,
    '</div>',
    `<script>${js}</script>`,
    '</body></html>',
  ].join('\n')

  return {
    html,
    view: { ...brief, screens: (ARCHETYPES.docs || { screens: [] }).screens },
    stats: {},
  }
}

/* -------------------------------------------------------------- gallery */

function structuralDiff(variants) {
  if (variants.length < 2) return 100
  const keys = ['frame', 'density', 'interaction']
  let total = 0
  let pairs = 0
  for (let i = 0; i < variants.length; i += 1) {
    for (let j = i + 1; j < variants.length; j += 1) {
      const a = variants[i].style
      const b = variants[j].style
      total += keys.filter((key) => a[key] !== b[key]).length / keys.length
      pairs += 1
    }
  }
  return pairs ? Math.round((total / pairs) * 100) : 0
}

export function renderGallery({ brief, variants, score, prompts }) {
  const cards = variants
    .map((v) => {
      const s = v.style
      return `<article class="vcard">
      <div class="phone"><iframe src="variants/${esc(s.id)}/index.html" title="${esc(s.name)}" loading="lazy"></iframe></div>
      <div class="vbody">
        <div class="vk">${esc(v.recommended ? '★ 默认推荐' : s.frame + ' / ' + s.density)}</div>
        <h3>${esc(s.name)}</h3>
        <p>${esc(s.tagline)}</p>
        <div class="tags"><span>${esc(s.frame)}</span><span>${esc(s.density)}</span><span>录入：${esc({ form: '表单', chips: '点选', command: '一句话' }[s.interaction])}</span></div>
        <a class="open" href="variants/${esc(s.id)}/index.html">打开这个方案 →</a>
        <textarea class="hide" data-prompt>${esc(prompts[s.id] || '')}</textarea>
        <button class="copy" data-copy-prompt>复制这套的提示词</button>
      </div>
    </article>`
    })
    .join('')

  const diff = structuralDiff(variants)
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>方案墙 · ${esc(brief.appNoun)}</title>
<style>
:root{--bg:#f4f1ea;--fg:#1d1b18;--muted:#6b655c;--line:rgba(29,27,24,.12);--accent:#2f6f4f;--card:#fff}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font-family:'PingFang SC','Noto Sans SC',system-ui,sans-serif;line-height:1.6}
.wrap{max-width:1180px;margin:0 auto;padding:34px 20px 70px}
header{border-bottom:1px solid var(--line);padding-bottom:18px;margin-bottom:26px}
.kicker{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}
h1{font-family:Georgia,'Songti SC',serif;font-size:clamp(30px,5vw,48px);margin:6px 0 8px;line-height:1.1}
.lead{color:var(--muted);max-width:60ch;margin:0}
.score{display:inline-flex;gap:8px;align-items:center;padding:6px 12px;border:1px solid var(--line);border-radius:99px;font-size:13px;margin-top:14px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:22px}
.vcard{background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}
.phone{height:460px;overflow:hidden;background:#e9e5dc;position:relative}
.phone iframe{width:390px;height:844px;transform:scale(.72);transform-origin:top left;border:0}
.hide{display:none}
.vbody{padding:16px 18px 18px}
.vk{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
h3{margin:4px 0 6px;font-size:19px}
.vbody p{margin:0 0 10px;color:var(--muted);font-size:14px}
.tags{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.tags span{font-size:11px;padding:3px 8px;border:1px solid var(--line);border-radius:99px;color:var(--muted)}
.open{font-weight:600;text-decoration:none;color:var(--accent)}
.copy{margin-top:10px;display:block;width:100%;padding:9px;border:1px solid var(--line);border-radius:8px;background:transparent;font:inherit;font-size:13px;cursor:pointer}
.note{color:var(--muted);font-size:13px;margin-top:26px;border-top:1px solid var(--line);padding-top:16px}
.toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:var(--fg);color:var(--bg);padding:9px 16px;border-radius:99px;opacity:0;transition:.2s;font-size:13px}
.toast.on{opacity:1}
a.home{display:inline-block;margin-top:10px;font-size:13px;color:var(--muted)}
@media(max-width:480px){.phone iframe{transform:scale(.62)}}
</style></head><body><div class="wrap">
<header>
  <div class="kicker">dsh-intent-forge · 方案墙</div>
  <h1>${esc(brief.title)}</h1>
  <p class="lead">${esc(brief.goal)}</p>
  <div class="score">收敛评分 ${score.total} / ${score.threshold} · ${variants.length} 套方案 · 结构差异度 ${diff}%</div>
  <p class="note" style="margin:10px 0 0">原始一句话：「${esc(brief.wish)}」。每套都是单文件，双击就能用；先点开带 ★ 的那套。</p>
</header>
<div class="grid">${cards}</div>
<p class="note">不满意就说一句哪里不对（比如「太花」「按钮太小」「我要能导出」），forge_revise 会换一批结构和风格，而不是把同一套换个颜色。</p>
</div><div class="toast"></div>
<script>
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-copy-prompt]'); if(!b) return;
  const ta=b.parentElement.querySelector('[data-prompt]');
  const text=ta?ta.value:'';
  try{ await navigator.clipboard.writeText(text) }catch(err){ const x=document.createElement('textarea'); x.value=text; document.body.append(x); x.select(); document.execCommand('copy'); x.remove(); }
  const old=b.textContent; b.textContent='已复制'; setTimeout(()=>b.textContent=old,1500);
});
</script></body></html>\n`
}