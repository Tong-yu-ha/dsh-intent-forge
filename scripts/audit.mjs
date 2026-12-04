/**
 * 用插件自己的逻辑审插件仓库：把「潜在需求 → 证据 → 覆盖率」这套打分
 * 从 App 原型搬到仓库本身。跑法：
 *
 *   node scripts/audit.mjs .
 *
 * 每个需求都有：
 *   say   —— 一个真实访客/安装者会怎么抱怨（模拟用户口吻）
 *   check —— 只看文件就能验证的证据
 *   fix   —— 缺了该怎么补
 *
 * 输出：总分、未覆盖项、按权重排序的待办。低于 0.85 退出码 1。
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(process.argv[2] || '.')
const read = (rel) => {
  try { return readFileSync(join(root, rel), 'utf8') } catch { return '' }
}
const exists = (rel) => existsSync(join(root, rel))
const size = (rel) => {
  try { return statSync(join(root, rel)).size } catch { return 0 }
}
const list = (rel) => {
  try { return readdirSync(join(root, rel)) } catch { return [] }
}

const pkg = JSON.parse(read('package.json') || '{}')
const readme = read('README.md')
const h2 = (readme.match(/^##\s+/gm) || []).length
const has = (s) => (s ? 1 : 0)
const cjk = (readme.match(/[\u4e00-\u9fa5]/g) || []).length

const NEEDS = [
  {
    id: 'first-screen',
    weight: 10,
    say: '点进来三十秒，我得知道这是干嘛的、值不值得往下看。',
    check() {
      const head = readme.slice(0, 900)
      const ok = (/^#\s/m.test(head) || /<h1[\s>]/i.test(head)) && head.includes('>') && /!\[/.test(head)
      return ok ? 1 : 0.4
    },
    fix: 'README 前 900 字：标题 + 一句话定位 + 一张真实界面图 + 安装入口。',
  },
  {
    id: 'icon',
    weight: 9,
    say: '没图标的插件，我默认它是半成品。',
    check() {
      const hasPng = exists('icon.png') || exists('assets/icon-512.png')
      const hasSvg = exists('assets/icon.svg')
      const inPkg = Boolean(pkg.icon)
      return hasPng && hasSvg && inPkg ? 1 : hasPng || hasSvg ? 0.5 : 0
    },
    fix: '根目录 icon.png（512）+ assets/icon.svg + package.json 的 icon 字段 + 小尺寸 180/64/32。',
  },
  {
    id: 'readme-depth',
    weight: 10,
    say: '就这几段？安装、用法、产物、原理、限制，一样都没说全。',
    check() {
      const chars = readme.length
      if (chars > 9000 && h2 >= 12) return 1
      if (chars > 5000 && h2 >= 8) return 0.6
      return 0.3
    },
    fix: '把 README 写到 300+ 行、12 个以上二级标题，每节都给可执行内容而不是形容词。',
  },
  {
    id: 'badges',
    weight: 5,
    say: '我要一眼看到许可、Node 版本、测试是不是绿的、最新版本号。',
    check() {
      const n = (readme.match(/img\.shields\.io/g) || []).length
      return n >= 4 ? 1 : n >= 2 ? 0.5 : 0
    },
    fix: '加 license / node / tests / release 四枚 shields.io 徽章。',
  },
  {
    id: 'screenshots',
    weight: 8,
    say: '全是字，没有一张真界面，我不敢信它能跑。',
    check() {
      const files = list('docs/preview').filter((f) => /\.(png|jpg|webp)$/i.test(f))
      const referenced = files.filter((f) => readme.includes(f)).length
      if (files.length >= 4 && referenced >= 3) return 1
      if (files.length >= 2 && referenced >= 2) return 0.6
      return 0.2
    },
    fix: 'docs/preview 至少 4 张真截图（含手机竖屏与方案墙），README 里引用至少 3 张。',
  },
  {
    id: 'demo-gif',
    weight: 6,
    say: '图是静的，我想看它真的动起来。',
    check() {
      return exists('docs/preview/demo.gif') && readme.includes('demo.gif') ? 1 : 0
    },
    fix: '录一段 6 帧左右的 GIF：首页 → 记一笔 → 提交 → 列表 → 统计。',
  },
  {
    id: 'install',
    weight: 9,
    say: '我照着装，三步之内装不上就放弃。',
    check() {
      const ok = /##\s*安装/.test(readme) && /pnpm install/.test(readme) && /bundles/.test(readme) && /重启/.test(readme)
      return ok ? 1 : /##\s*安装/.test(readme) ? 0.5 : 0
    },
    fix: '安装一节写全：加到 profile 的 dependencies、bundles 追加、pnpm install、重启生效。',
  },
  {
    id: 'tools-doc',
    weight: 8,
    say: '装完我该说什么？模型什么时候会调它？',
    check() {
      const names = ['forge_start', 'forge_revise', 'forge_status']
      const hit = names.filter((n) => readme.includes(n)).length
      return hit === 3 && /参数/.test(readme) ? 1 : hit >= 2 ? 0.6 : 0
    },
    fix: '一张工具表（说什么 → 得到什么）+ 每个工具的参数示例。',
  },
  {
    id: 'architecture',
    weight: 7,
    say: '它凭什么能自己想明白？我得看到机制，不是口号。',
    check() {
      const ok = /```/.test(readme) && /(收敛|收敛条件|score|评分)/.test(readme) && /(Advocate|模拟用户)/.test(readme)
      return ok ? 1 : 0.4
    },
    fix: '一张流程代码块 + 评分防自嗨的三条硬规则。',
  },
  {
    id: 'output-tree',
    weight: 5,
    say: '跑完到底生成了什么？文件在哪？',
    check() {
      const ok = /START-HERE\.html/.test(readme) && /gallery\.html/.test(readme) && /BRIEF\.md/.test(readme)
      return ok ? 1 : 0.3
    },
    fix: '产物目录树，标清每个文件给谁看。',
  },
  {
    id: 'styles',
    weight: 5,
    say: '说是有好几种风格，到底哪几种、差在哪？',
    check() {
      const ids = ['paper', 'aurora', 'terminal', 'editorial', 'candy', 'brutalist', 'mono']
      const hit = ids.filter((id) => readme.includes(id)).length
      return hit >= 5 ? 1 : hit >= 3 ? 0.5 : 0
    },
    fix: '七种风格的表格：骨架 / 密度 / 录入方式。',
  },
  {
    id: 'faq',
    weight: 6,
    say: '我肯定有问题：要不要联网？会不会上传？跟我直接用 ChatGPT 有啥区别？',
    check() {
      const q = (readme.match(/^\*\*Q[:：]/gm) || []).length + (readme.match(/^###\s.*[？?]/gm) || []).length
      return q >= 5 ? 1 : q >= 2 ? 0.5 : 0
    },
    fix: 'FAQ 至少 5 问，正面回答联网、上传、与直接对话的区别、数据在哪。',
  },
  {
    id: 'compare',
    weight: 6,
    say: '这不就是让模型写个页面吗？我为什么不直接用 ChatGPT？',
    check() {
      return /(为什么不|和.*区别|对比|instead of|ChatGPT)/i.test(readme) ? 1 : 0
    },
    fix: '加一节「跟直接让 AI 写页面有什么不同」，用具体差异回答。',
  },
  {
    id: 'acceptance',
    weight: 4,
    say: '你说做完了，凭什么算做完？给我一把能复用的尺子。',
    check() {
      const doc = read('docs/ACCEPTANCE.md')
      return exists('docs/ACCEPTANCE.md') && /95/.test(doc) && /ACCEPTANCE\.md/.test(readme) && /(九|9).*维|维度/.test(doc) ? 1 : 0
    },
    fix: '一份通用验收标准（100 分制、95 门槛、九维），README 链接，脚本能跑。',
  },
  {
    id: 'limits',
    weight: 4,
    say: '你不敢写限制，我就默认你没试过边界。',
    check() {
      return /##\s*(已知限制|限制)/.test(readme) && /(语音|领域|解析)/.test(readme) ? 1 : 0
    },
    fix: '如实写限制：领域包覆盖、口语解析、语音依赖、原型不是后端。',
  },
  {
    id: 'changelog',
    weight: 4,
    say: '版本之间改了什么？我不敢升级。',
    check() {
      return exists('CHANGELOG.md') && /##\s*v?\d/.test(read('CHANGELOG.md')) ? 1 : 0
    },
    fix: 'CHANGELOG.md，按版本列新增/修复。',
  },
  {
    id: 'license',
    weight: 3,
    say: '能不能商用？',
    check() {
      return exists('LICENSE') && /MIT/.test(readme) && /MIT/.test(read('LICENSE')) ? 1 : 0
    },
    fix: 'LICENSE + README 末尾标明 MIT。',
  },
  {
    id: 'tests',
    weight: 7,
    say: '你说能跑，我怎么信？',
    check() {
      const files = list('test').filter((f) => /\.test\.mjs$/.test(f))
      return files.length >= 3 && /node --test/.test(read('package.json')) ? 1 : files.length ? 0.5 : 0
    },
    fix: '至少 3 个测试文件 + npm test 脚本，README 写出测试条数。',
  },
  {
    id: 'preflight',
    weight: 4,
    say: '发布前有没有自检？会不会把本机路径带出去？',
    check() {
      return exists('scripts/preflight.mjs') && /preflight/.test(readme) ? 1 : exists('scripts/preflight.mjs') ? 0.5 : 0
    },
    fix: 'preflight 脚本检查 BOM、个人路径、密钥、import 落地。',
  },
  {
    id: 'no-personal',
    weight: 9,
    say: '别把我电脑上的路径、账号、key 传到公开仓库。',
    check() {
      const files = ['README.md', 'package.json', 'lib/index.js', 'lib/engine.js', 'DESIGN.md'].map(read).join('\n')
      const bad = /tongyu|D:\\\\我的|C:\\\\Users\\\\|gho_[A-Za-z0-9]{10,}|sk-[A-Za-z0-9]{16,}/i.test(files)
      return bad ? 0 : 1
    },
    fix: '清掉个人路径与账号，提交作者用 noreply 邮箱。',
  },
  {
    id: 'chinese',
    weight: 5,
    say: '中文用户第一眼看到英文 README，还得开翻译。',
    check() {
      return cjk > 1500 && cjk > readme.length * 0.15 ? 1 : cjk > 500 ? 0.5 : 0
    },
    fix: 'README 以中文为主，英文只留一句链接。',
  },
  {
    id: 'structure',
    weight: 4,
    say: 'lib 里到底有哪些东西？以后我改得动吗？',
    check() {
      const need = ['lib/engine.js', 'lib/domains.js', 'lib/variants.js', 'lib/store.js', 'lib/parse.js']
      const hit = need.filter((f) => exists(f)).length
      return hit === need.length && /##\s*开发/.test(readme) ? 1 : hit >= 3 ? 0.6 : 0
    },
    fix: 'lib 按引擎/领域包/渲染/落盘/解析拆开，README 的「开发」一节说明各自职责。',
  },
]

let total = 0
let got = 0
const gaps = []
for (const need of NEEDS) {
  let v = 0
  try { v = Number(need.check()) || 0 } catch { v = 0 }
  total += need.weight
  got += need.weight * v
  if (v < 1) gaps.push({ ...need, v, missing: need.weight * (1 - v) })
}

const score = Number((got / total).toFixed(3))
const THRESHOLD = 0.85
const label = (v) => (v >= 1 ? '✓' : v > 0 ? '△' : '✗')

console.log(`自审对象：${root}`)
console.log(`README ${readme.length} 字 / ${h2} 个二级标题 / 中文 ${cjk} 字\n`)
console.log('| 需求 | 权重 | 状态 |')
console.log('| --- | --- | --- |')
for (const n of NEEDS) {
  const v = gaps.find((g) => g.id === n.id)?.v ?? 1
  console.log(`| ${n.id} | ${n.weight} | ${label(v)} |`)
}
console.log(`\n自审得分：${score} / 阈值 ${THRESHOLD}`)

if (gaps.length) {
  console.log('\n还缺什么（按权重排）：')
  for (const g of [...gaps].sort((a, b) => b.missing - a.missing)) {
    console.log(`\n- [${g.id}] 权重 ${g.weight}，当前 ${label(g.v)}`)
    console.log(`  用户会说：「${g.say}」`)
    console.log(`  补法：${g.fix}`)
  }
}

process.exit(score >= THRESHOLD ? 0 : 1)