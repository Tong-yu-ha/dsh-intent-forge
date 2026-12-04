/**
 * 一句中文口语 → 一条结构化记录。
 *
 *   "西瓜三块五走了二十斤"  → {item:'西瓜', amount:3.5, qty:20, unit:'斤', kind:'out'}
 *   "进货苹果两百四"        → {item:'苹果', amount:240, kind:'in'}
 *
 * 纯函数、无依赖：同一个函数既在 Node 里被单测，也被 toString() 内联进
 * 每个原型页面，保证「说一句就记上」在浏览器里跑的是同一套逻辑。
 */
export function parseSpoken(text) {
  const raw = String(text == null ? '' : text).trim()
  const out = { raw, item: '', amount: null, qty: null, unit: '', kind: '', confidence: 0 }
  if (!raw) return out

  const digits = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }
  const units = { 十: 10, 百: 100, 千: 1000, 万: 10000 }

  function cnToNum(s) {
    if (/^\d+(\.\d+)?$/.test(s)) return Number(s)
    let total = 0
    let digit = 0
    let lastUnit = 0
    let seen = false
    for (const ch of s) {
      if (digits[ch] !== undefined) {
        digit = digits[ch]
        seen = true
      } else if (units[ch]) {
        const u = units[ch]
        total += (digit || 1) * u
        lastUnit = u
        digit = 0
        seen = true
      } else {
        return null
      }
    }
    if (!seen) return null
    if (digit) total += lastUnit && lastUnit >= 10 ? digit * (lastUnit / 10) : digit
    return total
  }

  const NUM = '(?:\\d+(?:\\.\\d+)?|[零〇一二两三四五六七八九十百千万]+)'

  // 钱：三块五 / 36 块 8 毛 / 3.5 元
  const moneyRe = new RegExp(`(${NUM})\\s*(?:块|元)(?:\\s*(半|[零〇一二两三四五六七八九])\\s*(?:毛|角)?)?`)
  const money = moneyRe.exec(raw)
  if (money) {
    const main = cnToNum(money[1])
    if (main != null) {
      let value = main
      if (money[2] === '半') value += 0.5
      else if (money[2]) {
        const tail = digits[money[2]]
        if (tail !== undefined) value += tail / 10
      }
      out.amount = Math.round(value * 100) / 100
    }
  }

  // 数量：二十斤 / 2 箱。一句话里出现多次时，取最后一个（「两块五一斤，走了三斤」→ 3 斤）
  const qtySrc = `(${NUM})\\s*(斤|公斤|千克|个|箱|袋|瓶|份|杯|件|把|盒|包)`
  const qtyRe = new RegExp(qtySrc)
  const qtyReG = new RegExp(qtySrc, 'g')
  const qtyAll = [...raw.matchAll(qtyReG)]
  const qty = qtyAll.length ? qtyAll[qtyAll.length - 1] : null
  if (qty) {
    const n = cnToNum(qty[1])
    if (n != null) {
      out.qty = n
      out.unit = qty[2]
    }
  }

  // 去掉钱和数量，剩下的里面找「两百四」这种裸数字
  let rest = raw.replace(moneyRe, ' ').replace(qtyReG, ' ')
  if (out.amount == null) {
    const bareRe = new RegExp(`(${NUM})(?=\\s*(?:$|[，,。.!！?？、]))`)
    const bare = bareRe.exec(rest)
    if (bare) {
      const n = cnToNum(bare[1])
      if (n != null) out.amount = n
      rest = rest.replace(bareRe, ' ')
    }
  }

  const outWords = ['卖出', '走了', '出货', '收入', '卖']
  const inWords = ['进货', '采购', '买入', '买了', '买', '进', '花', '支出', '付']
  const lower = raw.toLowerCase()
  if (inWords.some((w) => lower.includes(w))) out.kind = 'in'
  if (outWords.some((w) => lower.includes(w))) out.kind = 'out'

  // 品名：砍掉方向词、口头尾巴和标点
  let item = rest
    .replace(/(卖出|进货|采购|买了|卖了|走了|出货|收入|支出|一共|总共|大概|差不多|今天|刚刚|记一下|记一笔|买|卖|进)/g, ' ')
    .replace(/[了着过]/g, ' ')
    .replace(/[，,。.!！?？~～、:：]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (item.length > 12) item = item.slice(0, 12)
  out.item = item

  let score = 0
  if (out.item) score += 0.4
  if (out.amount != null) score += 0.3
  if (out.qty != null) score += 0.15
  if (out.kind) score += 0.15
  out.confidence = Number(Math.min(1, score).toFixed(2))
  return out
}

/** 金额/数量 → 这句人话，供首页与朗读共用。 */
export function summarySentence(stats, appNoun) {
  const parts = []
  if (stats.total != null) parts.push(`总计 ${stats.total}`)
  if (stats.count != null) parts.push(`${stats.count} 笔`)
  if (stats.top) parts.push(`最多的是${stats.top}`)
  return parts.length ? `${appNoun}今天：${parts.join('，')}` : `${appNoun}还没有记录`
}