import test from 'node:test'
import assert from 'node:assert/strict'

import { analyze, clarify, extractCollection } from '../lib/engine.js'
import { STYLES, renderVariant, sampleEntries } from '../lib/variants.js'

const WISH = '给我做一个机械电子工程 19 门课的知识库网站。要有真东西：19 门课分别是工程力学、电路分析、模拟电子技术、数字电子技术、机械制图与CAD、机械设计基础、机械制造技术、机械精度设计、电机与拖动、传感器与检测、液压气压传动、PLC应用技术、电气控制技术、机电一体化系统、数控技术、机器人技术、C语言与单片机、机器视觉、组态与HMI，分成基础/机械/驱动检测/控制/综合五个层。首页要一眼看出这是大工程，点进去每门课是一篇长文，能切深色浅色。'

test('知识库 / 文档站被识别为 docs 领域', () => {
  assert.equal(analyze(WISH).domainKey, 'docs')
  assert.equal(analyze(WISH).archetype, 'docs')
  assert.equal(analyze('给我做一个教程文档站').domainKey, 'docs')
  assert.equal(analyze('帮我做一个在线手册').domainKey, 'docs')
})

test('原有关键词领域不被 docs 抢走', () => {
  assert.equal(analyze('我想弄个记账的').domainKey, 'ledger')
  assert.equal(analyze('每天背单词老坚持不下来').domainKey, 'study')
  assert.equal(analyze('帮我的水果店算账、提醒进货').domainKey, 'shop')
})

test('从一句话抽出分组与条目清单', () => {
  const c = extractCollection(WISH)
  assert.equal(c.ok, true)
  const titles = c.groups.flatMap((g) => g.items.map((i) => i.title))
  assert.ok(titles.length >= 15, `条目数 ${titles.length}`)
  assert.equal(titles[0], '工程力学')
  assert.equal(titles.at(-1), '组态与HMI')
  const groupNames = c.groups.map((g) => g.name)
  assert.equal(groupNames.length, 5)
  assert.ok(groupNames.includes('基础') && groupNames.includes('综合'))
})

test('抽不到清单时不算 docs 集合', () => {
  assert.equal(extractCollection('我想弄个记账的').ok, false)
})

test('docs 简报带上 collection 且不硬塞导出', () => {
  const { brief } = clarify(WISH, { maxRounds: 4 })
  assert.equal(brief.domainKey, 'docs')
  assert.ok(brief.collection && brief.collection.ok)
  assert.equal(brief.mustHave.some((m) => m.id === 'export'), false, '文档站不应强制导出 CSV')
})

test('docs 渲染成文档站而不是操作型小工具', () => {
  const { brief } = clarify(WISH, { maxRounds: 4 })
  const entries = sampleEntries(brief)
  const { html } = renderVariant({ brief, style: STYLES[0], entries })
  assert.ok(html.includes('<title>知识库 ·'), '标题应带 appNoun「知识库」')
  assert.ok(html.includes('工程力学'), '应包含抽取到的真实条目名')
  assert.ok(html.includes('data-screen="home"') && html.includes('data-screen="article"'))
  assert.ok(html.includes('localStorage'), '要有主题/进度记忆')
  assert.ok(html.includes('doc-formula'), '要有公式块')
  assert.ok(html.includes('data-theme'), '要有深浅色切换')
  for (const bad of ['开始处理', '示例条目', '打卡本', '记一笔', '工作台']) {
    assert.equal(html.includes(bad), false, `不应出现「${bad}」`)
  }
})

test('docs 每套内联脚本语法合法、零外部资源，且满足交付自检约定', () => {
  const { brief } = clarify(WISH, { maxRounds: 4 })
  const entries = sampleEntries(brief)
  for (let i = 0; i < 4; i += 1) {
    const style = STYLES[i]
    const { html } = renderVariant({ brief, style, entries })
    assert.equal(/<script[^>]+src=/i.test(html), false, `${style.id} 引了外部脚本`)
    assert.equal(/<link[^>]+href=/i.test(html), false, `${style.id} 引了外部样式`)
    assert.ok(html.includes('name="viewport"'), `${style.id} 缺 viewport`)
    assert.ok(html.includes('min-height:46px'), `${style.id} 缺触控尺寸`)
    const script = html.match(/<script>([\s\S]*?)<\/script>/)
    assert.ok(script, `${style.id} 缺内联脚本`)
    assert.doesNotThrow(() => new Function(script[1]), `${style.id} 内联脚本有语法错误`)
  }
})

test('docs 的 mustHave 每条都有 data-requirement 落点', () => {
  const { brief } = clarify(WISH, { maxRounds: 4 })
  const entries = sampleEntries(brief)
  const { html } = renderVariant({ brief, style: STYLES[0], entries })
  assert.ok(brief.mustHave.length >= 3)
  for (const m of brief.mustHave) {
    assert.ok(html.includes(`data-requirement="${m.id}"`), `缺 ${m.id} 的落点`)
  }
})

test('docs 渲染转义用户输入，不注入可执行标签', () => {
  const { brief } = clarify(WISH, { maxRounds: 4 })
  brief.appNoun = '"><img src=x onerror=alert(1)>'
  brief.goal = '</script><script>alert(1)</script>'
  const entries = sampleEntries(brief)
  const { html } = renderVariant({ brief, style: STYLES[0], entries })
  assert.equal(html.includes('<img src=x onerror'), false)
  assert.equal(html.includes('</script><script>'), false)
  assert.ok(html.includes('&lt;img'), '应看到被转义后的文本')
})