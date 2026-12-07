/**
 * 功能块注册表。
 *
 * 领域包只声明 `featureBlocks`，这里负责：
 *   1. 校验块类型和必填字段
 *   2. 把配置归一化
 *   3. 把块渲染成页面 section
 *
 * 新增一种能力只需要在这里注册 type 并加一个 render 分支；
 * variants.js 不需要知道库存、赊账、复习卡片这些领域概念。
 */

const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

const fmt = (n, unit = '') => (n == null ? '—' : `${n}${unit}`)

export const FEATURE_TYPES = Object.freeze({
  transform: { label: '输入与结果' },
  checklist: { label: '今日清单' },
  flashcards: { label: '复习卡片' },
  clicker: { label: '点击挑战' },
  inventory: { label: '库存与补货' },
  repeat: { label: '照上次' },
  timer: { label: '倒计时' },
  receivables: { label: '应收台账' },
  series: { label: '趋势' },
  progress: { label: '进度' },
  calendar: { label: '日历' },
  streak: { label: '连续天数' },
  best: { label: '最佳成绩' },
})

export function validateFeatureBlocks(blocks) {
  const valid = []
  const errors = []
  for (const [index, block] of (Array.isArray(blocks) ? blocks : []).entries()) {
    if (!block || typeof block !== 'object') {
      errors.push(`featureBlocks[${index}] 不是对象`)
      continue
    }
    if (!block.id || typeof block.id !== 'string') {
      errors.push(`featureBlocks[${index}] 缺 id`)
      continue
    }
    if (!block.type || !FEATURE_TYPES[block.type]) {
      errors.push(`${block.id} 的类型 ${block.type || '(空)'} 未注册`)
      continue
    }
    if (!block.screen || typeof block.screen !== 'string') {
      errors.push(`${block.id} 缺 screen`)
      continue
    }
    valid.push({
      ...block,
      featureIds: Array.isArray(block.featureIds) && block.featureIds.length ? block.featureIds : [block.id],
      config: block.config && typeof block.config === 'object' ? block.config : {},
    })
  }
  return { blocks: valid, errors }
}

export function normalizeFeatureBlocks(blocks) {
  return validateFeatureBlocks(blocks).blocks
}

export function renderFeatureBlock(block, entries) {
  const title = `<div class="kicker">${esc(block.label || block.id)}</div><h2 class="h1" style="font-size:clamp(26px,6vw,34px)">${esc(block.title || block.label || block.id)}</h2>`
  const cfg = block.config || {}
  const body = (() => {
    if (block.type === 'transform') {
      const ops = cfg.operations || ['去重']
      return `<div class="card"><h3>${esc(block.title || '输入与结果')}</h3><label class="field"><span class="lb">${esc(cfg.inputLabel || '粘贴文本')}</span><textarea data-transform-input rows="7" placeholder="每行一条，粘进来"></textarea></label><label class="field"><span class="lb">处理方式</span><select data-transform-op>${ops.map((op) => `<option>${esc(op)}</option>`).join('')}</select></label><button class="btn block" data-transform-run>开始处理</button><pre class="card" data-transform-output style="white-space:pre-wrap;margin-top:12px">结果会出现在这里。</pre><button class="btn ghost block" data-transform-copy>复制结果</button></div>`
    }
    if (block.type === 'checklist') {
      const items = cfg.items || []
      const today = new Date().toDateString()
      const done = new Set(entries.filter((e) => new Date(e[cfg.dateField || 'ts']).toDateString() === today).map((e) => e[cfg.itemField || 'title']))
      return `<div class="card"><h3>${esc(block.title || '今天要做的')}</h3><div class="rows">${items.map((item) => `<button class="btn ${done.has(item) ? 'solid' : 'ghost'} block" data-check-item="${esc(item)}">${done.has(item) ? '✓ ' : '○ '}${esc(item)}</button>`).join('')}</div></div>`
    }
    if (block.type === 'flashcards') {
      const cards = entries.slice(0, Number(cfg.limit || 10))
      return `<div class="card"><h3>${esc(block.title || '今日复习')}</h3><div class="rows">${cards.map((e) => `<div class="row" data-review-item="${esc(e.id)}"><div class="main"><div class="t">${esc(e[cfg.frontField || 'title'] || '—')}</div><div class="m" data-review-answer data-answer="${esc(e[cfg.backField || 'note'] || '')}">点「看答案」</div></div><button class="btn ghost" data-review-flip>看答案</button><button class="btn" data-review-known>会了</button></div>`).join('') || '<div class="note">今天没有要复习的卡片。</div>'}</div></div>`
    }
    if (block.type === 'clicker') {
      const seconds = Number(cfg.duration || 30)
      return `<div class="card"><h3>${esc(block.title || '30 秒挑战')}</h3><div class="bignum"><span data-game-score>0</span><small>分</small></div><p class="note" data-game-time>${seconds} 秒，开始后点按钮</p><button class="btn block" data-game-start>开始挑战</button><button class="btn block hide" data-game-click>点我 +1</button><p class="note" data-game-best>历史最高：0 分</p></div>`
    }
    if (block.type === 'inventory') {
      const stock = new Map()
      for (const e of entries) {
        const item = e[cfg.itemField || 'title'] || ''
        if (!item) continue
        const qty = Number(e[cfg.qtyField || 'qty']) || 0
        const cat = e[cfg.categoryField || 'cat'] || ''
        const delta = (cfg.inCategories || []).includes(cat) ? qty : (cfg.outCategories || []).includes(cat) ? -qty : 0
        stock.set(item, (stock.get(item) || 0) + delta)
      }
      const rows = [...stock.entries()].sort((a, b) => a[1] - b[1])
      const threshold = Number(cfg.threshold == null ? 5 : cfg.threshold)
      return `<div class="card"><h3>库存</h3><table class="dataTable"><thead><tr><th>品项</th><th>数量</th><th>状态</th></tr></thead><tbody>${rows.map(([item, q]) => `<tr><td>${esc(item)}</td><td style="text-align:right">${esc(String(q))}</td><td>${q <= threshold ? '<span style="color:#a33b32">要补货</span>' : '正常'}</td></tr>`).join('') || '<tr><td colspan="3" class="note">还没有库存记录。</td></tr>'}</tbody></table></div><div class="card" data-feature="restock"><h3>补货清单</h3><div class="rows">${rows.filter(([, q]) => q <= threshold).map(([item, q]) => `<div class="row"><div class="main"><div class="t">${esc(item)}</div><div class="m">低于或接近阈值 ${esc(String(threshold))}</div></div><div class="amt">${esc(String(q))}</div></div>`).join('') || '<div class="note">暂时不用补货。</div>'}</div></div>`
    }
    if (block.type === 'repeat') {
      const last = entries[0] || {}
      return `<div class="card"><h3>${esc(block.title || '照上次')}</h3><p class="note">上次：${esc(last.title || '—')}${last.amount != null ? ` · ${esc(fmt(last.amount, cfg.unit || ''))}` : ''}${last.cat ? ` · ${esc(last.cat)}` : ''}</p><button class="btn block" data-repeat-last>把上次填回来</button></div>`
    }
    if (block.type === 'timer') {
      const seconds = Number(cfg.seconds || 90)
      return `<div class="card"><h3>${esc(block.title || '计时')}</h3><div class="bignum"><span data-timer>${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}</span><small>${esc(cfg.label || '')}</small></div><button class="btn block" data-start-timer>开始 ${seconds} 秒</button></div>`
    }
    if (block.type === 'receivables') {
      const open = entries.filter((e) => (e[cfg.categoryField || 'cat'] || '') === (cfg.openCategory || '赊账') && !e.settled)
      const grouped = new Map()
      for (const e of open) {
        const party = e[cfg.partyField || 'customer'] || '未写名字'
        grouped.set(party, (grouped.get(party) || 0) + (Number(e[cfg.amountField || 'amount']) || 0))
      }
      return `<div class="card"><h3>未结赊账</h3><div class="rows">${[...grouped.entries()].sort((a, b) => b[1] - a[1]).map(([party, amount]) => `<div class="row"><div class="main"><div class="t">${esc(party)}</div><div class="m">未结金额</div></div><div class="amt">${esc(fmt(amount, ' 元'))}</div></div>`).join('') || '<div class="note">没有未结赊账。</div>'}</div></div>`
    }
    if (block.type === 'series') {
      const rows = entries.filter((e) => typeof e[cfg.valueField || 'amount'] === 'number').slice(-Number(cfg.limit || 8)).reverse()
      const max = Math.max(1, ...rows.map((e) => Math.abs(Number(e[cfg.valueField || 'amount']))))
      return `<div class="card"><h3>最近记录</h3><div class="bars">${rows.map((e) => `<div class="bar"><span>${esc(e[cfg.labelField || 'title'] || '—')}</span><span class="track"><span class="fill" style="width:${Math.max(4, Math.round((Math.abs(Number(e[cfg.valueField || 'amount'])) / max) * 100))}%"></span></span><span class="n">${esc(fmt(Number(e[cfg.valueField || 'amount']), cfg.unit || ''))}</span></div>`).join('') || '<div class="note">还没有足够的数据。</div>'}</div></div>`
    }
    if (block.type === 'progress') {
      const today = new Date().toDateString()
      const done = entries.filter((e) => new Date(e[cfg.dateField || 'ts']).toDateString() === today).length
      const target = Number(cfg.target || 20)
      return `<div class="card"><div class="bignum"><span>${done}</span><small>/ ${target} ${esc(cfg.unit || '')}</small></div><div class="bar"><span class="track"><span class="fill" style="width:${Math.min(100, Math.round((done / target) * 100))}%"></span></span></div><p class="note">今天已经完成 ${done} 条，继续保持。</p></div>`
    }
    if (block.type === 'calendar') {
      const groups = new Map()
      for (const e of entries.slice(-Number(cfg.limit || 30))) {
        const key = new Date(e[cfg.dateField || 'ts']).toLocaleDateString('zh-CN')
        if (!groups.has(key)) groups.set(key, [])
        groups.get(key).push(e.title || '未命名')
      }
      return `<div class="card"><h3>最近记录</h3><div class="rows">${[...groups.entries()].map(([date, names]) => `<div class="row"><div class="main"><div class="t">${esc(date)}</div><div class="m">${esc(names.join('、'))}</div></div><div class="amt">${names.length}</div></div>`).join('') || '<div class="note">还没有记录。</div>'}</div></div>`
    }
    if (block.type === 'streak') {
      const days = new Set(entries.map((e) => new Date(e[cfg.dateField || 'ts']).toDateString()))
      let streak = 0
      const cursor = new Date()
      while (days.has(cursor.toDateString())) { streak += 1; cursor.setDate(cursor.getDate() - 1) }
      return `<div class="card"><div class="bignum"><span>${streak}</span><small>天连续</small></div><p class="note">断一天不清零，今天继续就算数。</p></div>`
    }
    if (block.type === 'best') {
      const values = entries.map((e) => Number(e[cfg.valueField || 'amount'])).filter((n) => Number.isFinite(n))
      return `<div class="card"><div class="bignum"><span>${values.length ? Math.max(...values) : '—'}</span><small>${esc(cfg.unit || '')}</small></div><p class="note">目前的最好成绩。</p></div>`
    }
    return '<div class="note">这个领域还没有可用的功能块。</div>'
  })()
  return `<section class="screen" data-screen="${esc(block.screen || block.id)}" data-feature="${esc((block.featureIds || [block.id]).join(' '))}">${title}<div data-feature-block="${esc(block.id)}">${body}</div></section>`
}
