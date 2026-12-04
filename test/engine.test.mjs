import test from 'node:test'
import assert from 'node:assert/strict'

import { analyze, briefToMarkdown, clarify, makeBrief, revise, scoreBrief, advocate } from '../lib/engine.js'

test('关键词能落到对的领域', () => {
  assert.equal(analyze('我想弄个记账的').domainKey, 'ledger')
  assert.equal(analyze('帮我的水果店算账、提醒进货').domainKey, 'shop')
  assert.equal(analyze('每天背单词老坚持不下来').domainKey, 'study')
  assert.equal(analyze('做个三十秒一局的小游戏').domainKey, 'game')
  assert.equal(analyze('🙂').domainKey, 'generic')
})

test('同一句话同 seed，结果完全一致', () => {
  const a = clarify('我想弄个记账的', { maxRounds: 4 })
  const b = clarify('我想弄个记账的', { maxRounds: 4 })
  assert.deepEqual(a.brief, b.brief)
  assert.deepEqual(
    a.rounds.map((r) => r.score.total),
    b.rounds.map((r) => r.score.total),
  )
})

test('评分随轮次上升，且最终要么收敛要么用满轮数', () => {
  for (const wish of ['我想弄个记账的', '帮我的水果店算账、提醒进货', '做个像微信那样的东西']) {
    const r = clarify(wish, { maxRounds: 4 })
    const scores = r.rounds.map((x) => x.score.total)
    for (let i = 1; i < scores.length; i += 1) {
      assert.ok(scores[i] >= scores[i - 1] - 0.02, `${wish}: 分数倒退 ${scores}`)
    }
    assert.ok(r.converged || r.rounds.length === 4, `${wish}: 没收敛也没跑满`)
    assert.ok(scores.at(-1) > scores[0], `${wish}: 澄清没有带来任何提升`)
  }
})

test('简报结构完整：至少 5 个必须项、3 条验收、3 条不做', () => {
  const { brief } = clarify('我想弄个记账的', { maxRounds: 4 })
  assert.ok(brief.mustHave.length >= 5)
  assert.ok(brief.acceptance.length >= 3)
  assert.ok(brief.outOfScope.length >= 3)
  assert.ok(brief.mustHave.every((m) => m.why && m.why.length > 4))
  assert.ok(brief.mustHave.length <= 7, '复杂度封顶失效')
})

test('评分与数组顺序无关，也不看轮次', () => {
  const brief = makeBrief(analyze('帮我的水果店算账、提醒进货'))
  const base = scoreBrief(brief)
  const shuffled = {
    ...brief,
    round: 9,
    scenario: [...brief.scenario].reverse(),
    mustHave: [...brief.mustHave].reverse(),
    acceptance: [...brief.acceptance].reverse(),
    outOfScope: [...brief.outOfScope].reverse(),
  }
  assert.equal(scoreBrief(shuffled).total, base.total)
})

test('删掉一条验收，分数必须下降', () => {
  const brief = makeBrief(analyze('我想弄个记账的'))
  brief.acceptance = [...brief.acceptance, '从打开到记完一笔不超过 3 步']
  const before = scoreBrief(brief).total
  const after = scoreBrief({ ...brief, acceptance: brief.acceptance.slice(0, -1) }).total
  assert.ok(after < before, `${after} 不应 >= ${before}`)
})

test('灌水简报拿不到高分', () => {
  const brief = makeBrief(analyze('记账'))
  brief.goal = 'TBD'
  brief.users = 'TBD'
  brief.scenario = Array.from({ length: 8 }, () => '各种场景都要支持，好用就行，我也说不清。')
  brief.acceptance = Array.from({ length: 8 }, () => '好用，稳定，不出错，用户满意。')
  brief.mustHave = Array.from({ length: 3 }, () => ({ id: 'x', title: 'TBD', why: 'TBD', weight: 1 }))
  const score = scoreBrief(brief)
  assert.ok(score.total < 0.5, `灌水简报得分过高：${score.total}`)
})

test('说不要什么，就会进「不做」', () => {
  const r = clarify('不要打卡，不要排行榜，别让我注册', { maxRounds: 4 })
  const text = r.brief.outOfScope.join('|')
  assert.ok(text.includes('打卡') || text.includes('排行榜') || text.includes('注册'), text)
})

test('张口就要一个平台，会被切成三档范围', () => {
  const r = clarify('做个像微信那样的东西', { maxRounds: 4 })
  assert.ok(Array.isArray(r.brief.scopeTiers))
  assert.equal(r.brief.scopeTiers.length, 3)
})

test('空输入也能兜底出一份简报', () => {
  const r = clarify('🙂', { maxRounds: 3 })
  assert.ok(r.brief.goal.length > 4)
  assert.ok(r.brief.mustHave.length >= 1)
})

test('模拟用户每次说话都带具体落点', () => {
  const brief = makeBrief(analyze('我想弄个记账的'))
  const c = advocate(brief, { round: 2 })
  assert.ok(c.voice.length > 0)
  assert.ok(c.patches.mustHave.every((m) => m.title && m.why))
  assert.ok(c.satisfaction >= 0 && c.satisfaction <= 1)
})

test('revise 不丢原有信息', () => {
  const brief = makeBrief(analyze('我想弄个记账的'))
  const before = brief.mustHave.length
  const next = revise(brief, { round: 2, voice: [], objections: [], patches: { mustHave: [{ id: 'new', title: '语音记账', why: '我手上有水', weight: 6 }] } })
  assert.equal(next.mustHave.length, before + 1)
  assert.ok(next.history.length === 1)
})

test('简报能导出成人能读的 Markdown', () => {
  const r = clarify('我想弄个记账的', { maxRounds: 3 })
  const md = briefToMarkdown(r.brief, r.score)
  assert.ok(md.includes('## 一句话目标'))
  assert.ok(md.includes('## 明确不做'))
  assert.ok(md.includes('评分明细'))
  assert.ok(!md.includes('undefined'))
})