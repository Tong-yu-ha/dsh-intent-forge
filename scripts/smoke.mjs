/**
 * 开发用冒烟脚本：不经过 DSH，直接跑引擎看收敛曲线。
 *   node scripts/smoke.mjs
 */
import { clarify, scoreBrief, makeBrief, analyze } from '../lib/engine.js'
import { parseSpoken } from '../lib/parse.js'

const wishes = [
  '我想弄个记账的',
  '帮我的水果店弄个能算账、提醒进货的东西',
  '我想背单词但老坚持不下来',
  '做个像微信那样的东西',
  '做个高级感的东西',
  '记账+健身+学习三个都要，还能分享',
  '不要打卡，不要排行榜，别让我注册',
]

for (const w of wishes) {
  const r = clarify(w, { maxRounds: 4 })
  console.log(
    `${w}\n  domain=${r.brief.domainKey} rounds=${r.rounds.map((x) => x.score.total).join(' → ')} must=${r.brief.mustHave.length} acc=${r.brief.acceptance.length} conv=${r.converged}`,
  )
  if (process.env.DIMS) {
    for (const x of r.rounds) {
      console.log(`   r${x.round} dims=${JSON.stringify(x.score.dims)} penalty=${JSON.stringify(x.score.penalties)} cap=${x.score.lengthCap}`)
    }
  }
}

const filler = makeBrief(analyze('记账'))
filler.goal = filler.goal + '。'.repeat(400)
filler.users = filler.users + '。'.repeat(200)
filler.scenario = Array.from({ length: 8 }, () => '各种各样的场景都要支持，反正好用就行，我也说不太清楚。')
filler.acceptance = Array.from({ length: 8 }, () => '好用，稳定，不出错，用户满意。')
console.log('filler score =', scoreBrief(filler).total, scoreBrief(filler).penalties)

console.log(parseSpoken('西瓜三块五走了二十斤'))
console.log(parseSpoken('进货苹果两百四'))
console.log(parseSpoken('买早餐八块'))
console.log(parseSpoken('三十六块八毛卖了五箱'))