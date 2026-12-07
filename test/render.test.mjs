import test from 'node:test'
import assert from 'node:assert/strict'

import { analyze, makeBrief } from '../lib/engine.js'
import { DOMAINS } from '../lib/domains.js'
import { STYLES, pickStyles, renderGallery, renderVariant, sampleEntries } from '../lib/variants.js'

const baseBrief = makeBrief(analyze('帮我的水果店弄个能算账、提醒进货的东西'))
const entries = sampleEntries(baseBrief)

test('每个原型都是单文件，不引任何外部资源', () => {
  for (const style of pickStyles(5, { preferred: 'paper' })) {
    const { html } = renderVariant({ brief: baseBrief, style, entries })
    assert.equal(/<script[^>]+src=/i.test(html), false, `${style.id} 引了外部脚本`)
    assert.equal(/<link[^>]+href=/i.test(html), false, `${style.id} 引了外部样式`)
    assert.equal(/src="https?:/i.test(html), false, `${style.id} 引了网络资源`)
  }
})

test('用户输入里的脚本会被转义，不会变成可执行的标签', () => {
  const nasty = makeBrief(analyze('记账'))
  nasty.wish = '</script><img src=x onerror=alert(1)>'
  nasty.goal = '"><svg onload=alert(1)>'
  nasty.title = '<iframe srcdoc="<script>alert(1)</script>">'
  const { html } = renderVariant({ brief: nasty, style: STYLES[0], entries })
  assert.equal(/<img[^>]*onerror/i.test(html), false)
  assert.equal(/<svg[^>]*onload/i.test(html), false)
  assert.equal(html.includes('</script><img'), false)
  assert.ok(html.includes('&lt;img'), '至少应该看到被转义后的文本')
})

test('五套方案的骨架互不相同', () => {
  const styles = pickStyles(5, { preferred: 'paper' })
  assert.equal(new Set(styles.map((s) => s.frame)).size, 5)
  assert.ok(new Set(styles.map((s) => s.interaction)).size >= 2)
  const sizes = styles.map((s) => renderVariant({ brief: baseBrief, style: s, entries }).html.length)
  assert.equal(new Set(sizes).size, 5, '长度也完全一样就说明是换皮')
})

test('五套首页是五种构图，不是同一套卡片换色', () => {
  const styles = pickStyles(5, { preferred: 'paper' })
  const markers = []
  for (const style of styles) {
    const { html } = renderVariant({ brief: baseBrief, style, entries })
    const home = html.match(/data-screen="home">([\s\S]*?)<\/section>/)
    assert.ok(home, `${style.id} 没有首页`)
    const markersOf = ['bignum', 'orbHero', 'kpiGrid', 'indexList', 'tileGrid', 'posterNum', 'dataTable']
    const hit = markersOf.filter((m) => home[1].includes(m))
    assert.ok(hit.length > 0, `${style.id} 首页没有可识别的构图`)
    markers.push(hit.join('+'))
  }
  assert.equal(new Set(markers).size, 5, `构图重复：${markers.join(' / ')}`)
})

test('页面自带存储降级：localStorage 失败就退回内存', () => {
  const { html } = renderVariant({ brief: baseBrief, style: STYLES[0], entries })
  assert.ok(html.includes('localStorage.getItem'))
  assert.ok(html.includes('mem[DATA.key]'))
  assert.ok(html.includes('try {'))
})

test('大字号 / 朗读 / 导出 / 语音入口都在', () => {
  const { html } = renderVariant({ brief: baseBrief, style: STYLES[0], entries })
  for (const token of ['data-toggle="big"', 'data-speak', 'data-export', 'data-export-csv', 'exportCsv', 'data-voice', 'speechSynthesis', 'SpeechRecognition']) {
    assert.ok(html.includes(token), `缺 ${token}`)
  }
})

test('界面外观放在设置里调，不靠多出一套版本', () => {
  const { html } = renderVariant({ brief: baseBrief, style: STYLES[0], entries })
  for (const token of ['data-accent-pick', 'data-radius-pick', 'data-toggle="compact"', 'data-accent=', 'data-radius=', 'applyLook']) {
    assert.ok(html.includes(token), `缺 ${token}`)
  }
  assert.ok(html.includes("root.setProperty('--accent'"), '强调色要能落到 CSS 变量')
  assert.ok(html.includes("root.setProperty('--radius'"), '圆角要能落到 CSS 变量')
  assert.ok(html.includes('state.settings'), '设置要持久化')
})

test('chips 模式有标题字段，提交不会全部变成未命名', () => {
  for (const style of STYLES.filter((s) => s.interaction === 'chips')) {
    const { html } = renderVariant({ brief: baseBrief, style, entries })
    assert.ok(html.includes('data-field="title"'), `${style.id} 缺标题输入`)
  }
})

test('游戏领域的最高分按 max 聚合，而不是把每局分数相加', () => {
  const brief = makeBrief(analyze('做个三十秒一局的小游戏'))
  const gameEntries = sampleEntries(brief)
  const { stats } = renderVariant({ brief, style: STYLES[0], entries: gameEntries })
  assert.equal(stats.total, Math.max(...gameEntries.map((e) => e.amount)))
})

test('每个领域包声明的功能块都会渲染成带标记的页面', () => {
  const wishes = {
    ledger: '我想弄个记账的',
    fitness: '我想练深蹲',
    study: '我想背单词',
    shop: '帮我的水果店算账、提醒进货',
    content: '我想做内容创作',
    tool: '我想做个批量文本去重工具',
    game: '我想做个小游戏',
    habit: '我想打卡',
  }
  for (const [key, wish] of Object.entries(wishes)) {
    const brief = makeBrief(analyze(wish))
    const entries = sampleEntries(brief)
    for (const block of DOMAINS[key].featureBlocks) {
      const { html } = renderVariant({ brief, style: STYLES[0], entries })
      assert.ok(html.includes(`data-feature-block="${block.id}"`), `${key} 缺 ${block.id} 容器`)
      assert.ok(html.includes(`data-feature="${block.featureIds[0]}`), `${key} 缺 ${block.featureIds[0]} 标记`)
    }
  }
})

test('game 包有开始、点击得分和再来一局控件', () => {
  const brief = makeBrief(analyze('我想做个三十秒一局的小游戏'))
  const entries = sampleEntries(brief)
  const { html } = renderVariant({ brief, style: STYLES[0], entries })
  assert.ok(html.includes('data-feature-block="clicker"'))
  assert.ok(html.includes('data-game-start'))
  assert.ok(html.includes('data-game-click'))
})

test('study 包有复习卡片和看答案控件', () => {
  const brief = makeBrief(analyze('我想背单词，最好能按遗忘曲线复习'))
  const entries = sampleEntries(brief)
  const { html } = renderVariant({ brief, style: STYLES[0], entries })
  assert.ok(html.includes('data-feature-block="review"'))
  assert.ok(html.includes('data-review-flip'))
  assert.ok(html.includes('data-review-known'))
})

test('habit 包有可点击的今日清单', () => {
  const brief = makeBrief(analyze('我想每天打卡喝水、读书、早睡'))
  const entries = sampleEntries(brief)
  const { html } = renderVariant({ brief, style: STYLES[0], entries })
  assert.ok(html.includes('data-feature-block="daily-check"'))
  assert.ok(html.includes('data-check-item="喝水 8 杯"'))
})

test('tool 包有输入、处理、复制结果的通用控件', () => {
  const brief = makeBrief(analyze('我想做个批量文本去重工具'))
  const entries = sampleEntries(brief)
  const { html } = renderVariant({ brief, style: STYLES[0], entries })
  assert.ok(html.includes('data-feature-block="transform"'))
  assert.ok(html.includes('data-transform-input'))
  assert.ok(html.includes('data-transform-run'))
  assert.ok(html.includes('data-transform-copy'))
})

test('健身包有照上次练和组间休息的可用控件', () => {
  const brief = makeBrief(analyze('我想记录深蹲的重量和组数，还要组间休息'))
  const entries = sampleEntries(brief)
  const { html } = renderVariant({ brief, style: STYLES[0], entries })
  assert.ok(html.includes('data-feature-block="repeat-last"'))
  assert.ok(html.includes('data-repeat-last'))
  assert.ok(html.includes('data-feature-block="rest-timer"'))
  assert.ok(html.includes('data-start-timer'))
})

test('shop 库存块有实际库存数字和补货清单', () => {
  const brief = makeBrief(analyze('帮我的水果店弄个能算账、提醒进货的东西'))
  const entries = sampleEntries(brief)
  const { html } = renderVariant({ brief, style: STYLES[0], entries })
  assert.ok(html.includes('data-feature-block="inventory"'))
  assert.ok(html.includes('库存与补货'))
  assert.ok(html.includes('补货清单'))
  assert.ok(html.includes('苹果'))
})

test('gallery 链接到每一套方案，且没有未替换的模板占位符', () => {
  const variants = pickStyles(5, { preferred: 'paper' }).map((style, i) => ({
    style,
    recommended: i === 0,
    ...renderVariant({ brief: baseBrief, style, entries }),
  }))
  const gallery = renderGallery({ brief: baseBrief, variants, score: { total: 0.8, threshold: 0.78 }, prompts: {} })
  for (const v of variants) assert.ok(gallery.includes(`variants/${v.style.id}/index.html`), `缺 ${v.style.id}`)
  assert.equal(gallery.includes('__DATA__'), false)
  assert.equal(gallery.includes('__PARSER__'), false)
  const diff = Number((gallery.match(/结构差异度 (\d+)%/) || [])[1])
  assert.ok(diff > 50 && diff <= 100, `结构差异度应为真实百分比，实际 ${diff}`)
})

test('pickStyles 会尊重黑名单与推荐位', () => {
  const styles = pickStyles(3, { preferred: 'paper', exclude: ['paper'] })
  assert.ok(!styles.some((s) => s.id === 'paper'))
  assert.equal(styles[0].id, 'aurora')
})

test('命令模式的解析函数被内联进页面并可运行', () => {
  const style = STYLES.find((s) => s.interaction === 'command')
  const { html } = renderVariant({ brief: baseBrief, style, entries })
  assert.ok(html.includes('function parseSpoken'))
  assert.ok(html.includes('cnToNum'))
})

test('每套原型的内联脚本语法合法，改动后不会整页失去交互', () => {
  for (const style of STYLES) {
    const { html } = renderVariant({ brief: baseBrief, style, entries })
    const script = html.match(/<script>([\s\S]*?)<\/script>/)
    assert.ok(script, `${style.id} 没有内联脚本`)
    assert.doesNotThrow(() => new Function(script[1]), `${style.id} 的内联脚本有语法错误`)
  }
})