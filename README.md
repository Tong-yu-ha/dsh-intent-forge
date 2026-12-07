<p align="center">
  <img src="assets/icon.svg" width="104" height="104" alt="dsh-intent-forge" />
</p>

<h1 align="center">dsh-intent-forge · 意图锻造炉</h1>

<p align="center">
  不用会写提示词：说一句「我想弄个记账的」，它自己当架构师、自己扮演用户挑刺，<br/>
  最后给你 5 个能直接点开的界面。
</p>

![一句话进去，五套界面出来](docs/preview/hero.png)

> **先说明一件事**：上面和下面所有界面截图，都是这个插件**生成出来的产物**，不是插件本身。
> 插件本体是 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 对话里的 3 个工具，自己没有界面。

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2f6f4f?style=flat-square" alt="MIT" /></a>
  <img src="https://img.shields.io/badge/node-%E2%89%A522-3c873a?style=flat-square" alt="node" />
  <img src="https://img.shields.io/badge/tests-passing-2f6f4f?style=flat-square" alt="tests" />
  <a href="https://github.com/Tong-yu-ha/dsh-intent-forge/releases"><img src="https://img.shields.io/github/v/release/Tong-yu-ha/dsh-intent-forge?style=flat-square&color=7c5cff" alt="release" /></a>
</p>

---

## 30 秒上手

```powershell
# 1) 在本仓库文件夹里打开 PowerShell（Shift+右键 → 在此处打开 PowerShell 窗口），然后：
node scripts/link-self.mjs --write
#    脚本会自动改 profile（先备份，并打印回滚命令），不需要手拼 JSON

# 2) 装依赖并重启 DSH
cd $env:USERPROFILE\.dsh\profiles\desktop
pnpm install
```

脚本找不到 profile 时，用 `--profile <package.json 路径>` 指定；只想看该加什么，去掉 `--write` 即可。

重启后在对话里说：**「帮我的水果店弄个能算账、提醒进货的东西」**，模型会调用 `forge_start`，几十毫秒后给你：

- 一个推荐方案 `START-HERE.html`（双击就用）
- 一个方案墙 `gallery.html`（5 套并排预览）
- 一份简报 `BRIEF.md` 和一段可直接粘给别的 AI 的提示词

![真实交互：记一笔、列表更新、统计刷新](docs/preview/demo.gif)

*上面是真实操作录屏：首页 → 记一笔 → 填好 → 提交 → 统计。不是动效稿。*

---

## 它到底做了什么

| 你给的 | 它还你的 |
| --- | --- |
| 「我想弄个记账的」 | 目标、用户、使用场景、6 条必须功能、4 条验收标准、3 件明确不做 |
| 「别太复杂」 | 复杂度封顶：必须功能 ≤ 7，首屏只留三块信息 |
| 「太花，字小」 | 换一批**骨架不同**的方案，推荐位永远先给最稳的那套 |
| 一句口语「西瓜三块五走了二十斤」 | 品名=西瓜、金额=3.5、数量=20 斤、方向=卖出，直接入账 |

同一份简报，五种骨架：居中单栏 / 悬浮 Dock / 左侧竖栏 / 非对称两栏 / 大号 Tab。
差异在结构，不在配色——单测会断言五套方案的 DOM 骨架和 HTML 长度都不相同。

---

## 验收：95 / 100 才交货

这套标准不只管这个插件，也不只管这个仓库——写代码、写文档、做数据、做调研都按同一把尺子：领域包声明的每条需求和每个功能块都必须能在生成页面上找到 `data-requirement` / `data-feature` 落点，缺一条就不算交付。
**九维打分，低于 95 算没做完，任一维低于 60% 直接不合格。**

| 维度 | 权重 | 一句话标准 |
| --- | --- | --- |
| 对齐 | 15 | 交付的是你原话里那件事，不是邻近的另一件 |
| 正确 | 20 | 跑得起来、算得对、有来源、测试过 |
| 完整 | 15 | 每块都在，空输入/失败/越界有交代 |
| 可用 | 15 | 陌生人三步内能用，命令可复制，没有占位符 |
| 证据 | 10 | 截图/日志/测试/回读记录，能复现 |
| 呈现 | 10 | 首屏给结论，结构清楚，不堆术语 |
| 稳健 | 5 | 失败有提示，限制写明白 |
| 隐私 | 5 | 无个人路径、账号、密钥 |
| 可维护 | 5 | 结构能改，有日志，有自检 |

插件每生成一批，都会跑一次九维自检，结果写进 `run.json` 的 `quality` 字段，并在工具返回里打出来：
`交付自检：96/100（门槛 95）通过`。没到 95 会把未满项列出来。

完整标准：[docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)。自己跑：

```bash
node scripts/review.mjs <run目录>
```

> 注意两个数字别混：`0.78` 是「需求问够了没有」的简报完整度；`95/100` 才是「能不能交货」。
> 前者是过程，后者是验收。

---

## 安装

### 前置

| 项 | 要求 | 说明 |
| --- | --- | --- |
| DeepSeek Harness | ≥ 0.2.2 | 本机在 `0.2.2-rc.3` 上验证；更老的版本没有 `tools` 服务 |
| Node.js | ≥ 22 | 插件用了 ESM 与 `node:test` |
| pnpm | 任意近期版本 | DSH 自带的那份就够 |

### 方式 A：本地链接（推荐）

装在 DSH 的 desktop profile 里。打开 `package.json`，**加**下面两段（不是覆盖整个文件）：

```jsonc
{
  "dependencies": {
    // ……原有的依赖保留……
    "dsh-intent-forge": "link:D:/tools/dsh-intent-forge"
  },
  "dsh": {
    "profile": {
      "bundles": [
        // ……原有的 bundle 保留……
        "dsh-intent-forge"
      ]
    }
  }
}
```

`link:` 后面换成第 1 步拿到的绝对路径，正斜杠即可。

然后：

```powershell
cd $env:USERPROFILE\.dsh\profiles\desktop
pnpm install
# 完全退出 DSH 再启动（新 bundle 不会热加载）
```

### 方式 B：Release 压缩包

从 [Releases](https://github.com/Tong-yu-ha/dsh-intent-forge/releases) 下载 `dsh-intent-forge-<版本>.zip`，解压到任意目录，再按方式 A 把 `link:` 指向解压目录。

### 怎么确认装上了

1. 重启 DSH，新建一个会话；
2. 说一句「我想弄个记账的」；
3. 正常情况下会出现一次 `forge_start` 调用，返回里带 `runId`、评分和 5 个方案路径；
4. 到 `~/intent-forge-runs/` 下能看到对应目录（Windows 是 `C:\Users\<你>\intent-forge-runs`）。

没出现的话，按顺序查：`package.json` 的 `bundles` 是否加了、`pnpm install` 是否真的完成、是否完全重启而不是只刷新页面。

### 卸载

删掉 `package.json` 里那两处引用，然后 `pnpm install`，重启 DSH。产物目录不会自动删，自己决定留不留。

---

## 三个工具

| 工具 | 什么时候用 | 说什么 |
| --- | --- | --- |
| `forge_start` | 只有一句模糊需求 | 「我想弄个记账的」「帮小店弄个能算账的东西」 |
| `forge_revise` | 对结果不满意 | 「太花哨，字太小」「不喜欢这个风格，要能导出」 |
| `forge_status` | 想知道生成过什么 | 「之前生成的放哪了」 |

### `forge_start`

```json
{
  "wish": "我想弄个记账的，最好手机上能用，别太复杂",
  "maxRounds": 4,
  "styles": 5,
  "outDir": "D:\\runs\\intent-forge"
}
```

`wish` 是唯一的必填项，写口语就行，不用整理。`maxRounds` 默认 4，`styles` 默认 5（上限 7），`outDir` 省略时用配置里的默认值。

返回（节选）：

```json
{
  "runId": "run-90d29813-20261204-192519",
  "score": { "total": 0.818, "threshold": 0.78 },
  "converged": true,
  "rounds": 2,
  "variants": [
    { "id": "paper", "name": "纸感 · 极简", "path": ".../variants/paper/index.html" }
  ],
  "startHere": ".../START-HERE.html",
  "gallery": ".../gallery.html"
}
```

### `forge_revise`

```json
{
  "runId": "run-90d29813-20261204-192519",
  "reject": "太花哨，字太小，在店里看着费劲",
  "likes": "纸感那套还行",
  "note": "最好能一键导出"
}
```

`reject` 会同时改简报和风格黑名单：说「太花」会排除糖果和极光，说「太暗/看不清」会排除终端和深色方案；说「字小」会把字号、行高写进硬约束。新批次写到新目录，旧批次原样保留。

### `forge_status`

```json
{ "runId": "run-90d29813-20261204-192519" }
```

省略 `runId` 就列出最近 20 批。

### 一次真实调用（节选）

> 你说：帮我的水果店弄个能算账、提醒进货的东西

工具在对话里渲染出来的内容：

```text
已生成 5 套方案（第 1 批），收敛评分 0.822 / 0.78。

先双击这个：…/run-ca12245a-20261204-190728/START-HERE.html
全部方案：…/run-ca12245a-20261204-190728/gallery.html
文字简报：…/run-ca12245a-20261204-190728/BRIEF.md

方案清单：
  1. 纸感 · 极简 —— 白底黑字，一栏到底，太阳底下也看得清
  2. 极光 · 玻璃 —— 深色渐变 + 毛玻璃卡片，悬浮操作栏，看着就贵
  3. 终端 · 仪表盘 —— 黑底等宽数字，左侧竖栏，像在盯一块电表
  4. 杂志 · 分栏 —— 超大标题 + 非对称两栏，像翻开一本生活周刊
  5. 糖果 · 手账 —— 奶油底加大圆角，贴纸标签，点着玩玩着就记完了

模拟用户说的话：
  「什么快卖完了你得提醒我，别等客人来了没有。」
  「我微信收款用惯了，你别让我改。」
  「我一只手拿货一只手点手机。」
```

这几句抱怨不是随机文案：每一条都对应简报里的一条必须功能（库存提醒 / 不替代收款 / 单手可达）。

---

## 产物长什么样

默认落在 `~/intent-forge-runs/`（可用 `outDir` 或环境变量 `INTENT_FORGE_OUT` 改）：

```
run-90d29813-20261204-192519/
├─ START-HERE.html          推荐方案，双击就能用（就是第一套的副本）
├─ open.cmd                 Windows 双击打开推荐方案
├─ gallery.html             方案墙：5 套并排预览 + 每套的提示词 + 复制按钮
├─ BRIEF.md                 结构化简报：给人看的那份
├─ SCORECARD.md             每轮模拟用户说了什么、分数怎么涨的
├─ PROMPT-PACK.md           每套方案一段提示词，可粘给任意 AI 继续做
├─ run.json                 机器可读的完整记录（简报、评分、方案清单）
├─ rounds/r1.json …         每轮快照，可审计
└─ variants/
   ├─ paper/index.html
   ├─ aurora/index.html
   ├─ terminal/index.html
   ├─ editorial/index.html
   └─ candy/index.html
```

每个 `variants/<style>/index.html` 都是**单文件**：内联 CSS/JS、零外部请求、断网可用、双击打开。

---

## 七种风格

每批默认取 5 种；`forge_revise` 会换顺序、换组合，被否掉的风格进黑名单。

| id | 名字 | 骨架 | 信息密度 | 录入方式 | 适合 |
| --- | --- | --- | --- | --- | --- |
| `paper` | 纸感 · 极简 | 居中单栏 680px | 稀疏 | 表单 | 看不清小字、户外使用 |
| `aurora` | 极光 · 玻璃 | 悬浮 Dock + 毛玻璃 | 中等 | 点选 | 想要「高级感」 |
| `terminal` | 终端 · 仪表盘 | 左侧竖栏 + KPI 网格 | 密集 | 一句话 | 天天看数字 |
| `editorial` | 杂志 · 分栏 | 非对称 5:3 两栏 | 稀疏 | 表单 | 内容、报告类 |
| `candy` | 糖果 · 手账 | 大号底部 Tab | 中等 | 点选 | 轻松、非正式 |
| `brutalist` | 粗野 · 海报 | 海报式大字号 | 稀疏 | 一句话 | 要冲击力、招牌感 |
| `mono` | 冷静 · 企业 | 窄图标栏 + 密表格 | 密集 | 表单 | 内部工具、表格多 |

![纸感方案](docs/preview/paper.png)
![终端方案的一句话记账](docs/preview/terminal.png)

---

## 原型里真能用的东西

- 增删记录，首页数字和统计实时变；分类筛选、搜索；
- 一句话记账：中文口语解析（「西瓜三块五走了二十斤」→ 品名 / 金额 / 数量 / 方向）；
- **外观在设置里调**：6 种强调色、圆角（直角 / 小 / 大）、紧凑模式、大字模式，改完写进本地存储，下次打开还在——不是靠多生成一套版本；
- 语音输入、朗读小结、导出 JSON；
- `localStorage` 失败自动退回内存，不白屏；
- 手机竖屏优先、点击区 ≥ 44px、单文件零外部请求、离线可用。

![设置页](docs/preview/settings.png)

---

## 配置

| 键 | 默认 | 作用 |
| --- | --- | --- |
| `outDir` | `~/intent-forge-runs` | 产物根目录 |
| `maxRounds` | `4` | 澄清循环最多几轮 |
| `styles` | `5` | 每批生成几套（2–7） |

配置文件位置：

- Windows：`%LOCALAPPDATA%\dsh-intent-forge\config.json`
- 其他系统：`~/.dsh-intent-forge/config.json`

环境变量 `INTENT_FORGE_OUT` 优先级最高。工具参数里的 `outDir` 又高于配置。

---

## 它是怎么收敛的

```
一句大白话
   │  analyze：领域 / 使用者 / 平台 / 否定词 / 范围
   ▼
Architect 写第一版简报（故意留白，默认项只算半步证据）
   │
   ├─ Advocate：扮演目标用户，用第一人称挑刺
   │            「我记一笔最多三秒，多点两下我就懒得记了」
   │            「要我注册，我扭头就走」
   ├─ Revise：合并补丁、去重、复杂度封顶 7 项
   └─ Score：8 维加权，默认项按 50% 计入，≥ 0.78 收敛
   ▼
5 套原型 + 简报 + 提示词 + 每轮快照
```

评分只做四件事，避免「自己写的东西自己给满分」：

1. **默认项打折**：架构师自己填的场景、约束、验收，只按 50% 计入；模拟用户逼出来的新增才算满。
2. **复读打折**：同一句话抄八遍，去重率会把这一维压下去。
3. **验收要可判定**：带数字、比较或具体动作（≤ 3 步、能导出、断网还在），否则打折。
4. **灌水反向惩罚**：把八维全填成车轱辘话，长度上限会反过来扣分。

评分函数不读轮次、不看数组顺序——打乱字段、把 `round` 改成 9，分数不变（有单测）。

### 一轮真实记录

来自 `SCORECARD.md`：

| 轮次 | 评分 | 这一轮用户说了什么 |
| --- | --- | --- |
| 1 | 0.518 | 第一版，还没挑刺 |
| 2 | 0.818 | 「我记一笔最多三秒，多点两下我就懒得记了。」 |

第二轮之后，简报里多了「首页固定大按钮、金额键盘自动弹出、分类默认上次用的」，这条就是从那句抱怨落下来的。

---

## 跟「直接让 AI 写个页面」有什么不同

| | 直接说「帮我写个记账页面」 | 这个插件 |
| --- | --- | --- |
| 需求澄清 | 你不说，它不问，直接开写 | 自己补全，还自己挑刺 |
| 方案数量 | 一次一个，改到满意为止 | 一次五套，骨架不同 |
| 需求文档 | 无 | `BRIEF.md`：目标 / 场景 / 必须 / 不做 / 验收 |
| 可审计 | 无 | `SCORECARD.md` + `rounds/*.json` |
| 验收 | 靠感觉 | 4 条可判定标准写进简报 |
| 换方向 | 重开一段对话 | 一句「太花」，换一批结构 |

它不替代模型写代码，它替代的是「**你不知道该怎么说**」这一步。

---

## FAQ

**Q：要联网吗？会上传我的东西吗？**
不要，也不会上传。插件本身不发起网络请求；生成的页面零外部资源，断网可用。语音输入用的是浏览器的 Web Speech API，那一步是否联网取决于浏览器实现。

**Q：数据存在哪？**
原型页面的数据在浏览器 `localStorage`，键名是 `forge:<简报id>:<风格id>`。换浏览器或清缓存会丢，设置页有「导出 JSON」。插件本身只把产物写到本机目录。

**Q：支持哪些领域？**
内置 9 类：记账、健身、学习、小店经营、内容创作、单功能工具、小游戏、习惯打卡、知识/文档站；其它落「单功能工具」骨架，简报会偏通用但仍是完整的一份。

**Q：生成要多久？**
纯本地计算，没有模型调用。本机一次 `forge_start`（4 轮澄清 + 5 套渲染 + 落盘）在 1 秒内完成。

**Q：能直接变成真 App 吗？**
不能。它给的是可交互原型 + 可执行简报 + 提示词。要继续开发，把 `PROMPT-PACK.md` 里对应那段粘给任意 AI 或开发者，简报就是验收标准。

**Q：中文口语识别不准怎么办？**
命令模式下会实时显示「听懂了 → 东西 / 钱 / 数量 / 方向」，不对就改一句再按；也可以用表单模式直接填。复杂句式（「一斤两块五，买了三斤半」）会取最后一个数量。

**Q：能加自己的领域吗？**
可以。`lib/domains.js` 里加一个对象：关键词、字段、示例数据、潜需求（带用户原话）、deal-breaker、验收种子。不用改引擎。

**Q：为什么不做成网页应用？**
因为它要解决的是「在对话里说不清」这件事，住在对话里比另开一个网页少一步。产物本身是网页，双击就能看。

---

## 已知限制

- 领域包是人工整理的，覆盖 9 类常见需求；没见过的领域会落到通用骨架。
- 口语解析覆盖金额 / 数量 / 方向，复杂句式和方言词会漏。
- 原型是界面与交互原型，不含后端、账号、同步。
- 语音输入依赖浏览器 Web Speech API，离线或部分浏览器不可用。
- `file://` 下不同浏览器的 `localStorage` 策略不同；失败时会退回内存，关掉页面就没了，重要数据请导出。

---

## 开发与测试

```bash
node --test                    # 全部单测（脚本会打印实际条数）
node scripts/smoke.mjs         # 看典型需求的收敛曲线
node scripts/selftest.mjs      # 用假 ctx 跑真实工具注册与执行（默认写 demo-runs/）
node scripts/smoke-ui.mjs <run目录>  # 可选：无头 Edge 验证生成页脚本与录入
node scripts/audit.mjs .       # 用插件自己的逻辑审这个仓库，低于 0.85 退出码 1
node scripts/preflight.mjs .   # 提交前自检：BOM / 个人路径 / 密钥 / import 落地
```

| 文件 | 职责 |
| --- | --- |
| `lib/index.js` | 插件半边：注册 3 个工具、读配置、串流程 |
| `lib/engine.js` | 纯函数：analyze / makeBrief / advocate / revise / score / clarify |
| `lib/domains.js` | 领域包：关键词、字段、潜需求、deal-breaker、验收种子 |
| `lib/variants.js` | 七种风格定义 + 单文件 HTML 渲染 + 方案墙 |
| `lib/features.js` | 功能块注册表：类型校验、配置归一化、服务端功能块渲染 |
| `lib/client.js` | 生成页内联的客户端运行时（独立成文件，避免模板转义踩坑） |
| `lib/store.js` | 落盘：slug 消毒、路径越界断言、原子写、run.json |
| `lib/parse.js` | 中文口语 → 结构化记录（同一份代码内联进每个原型） |
| `scripts/audit.mjs` | 把「潜需求 → 证据 → 覆盖率」搬到仓库自审 |

踩过的坑都记在 [docs/MISTAKES.md](docs/MISTAKES.md)：每一条都写了「为什么没发现」和「现在由什么兜住」。

`audit.mjs` 是拿插件自己的方法审自己：每个需求都带一句「用户会怎么抱怨」和一条只看文件就能验证的证据；低于阈值就退出码 1。

---

## 更新日志

见 [CHANGELOG.md](CHANGELOG.md)。当前版本 **0.4.8**。

## License

[MIT](LICENSE)