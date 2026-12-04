# dsh-intent-forge · 意图锻造炉

> 一句大白话进去，几套能点开就用的界面出来。
> 一个 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 插件，给「不会写提示词、自己也说不清要什么」的人用。

插件同时扮演两个角色：**架构师**把模糊需求写成结构化简报；**模拟用户**用第一人称挑刺，逼着简报长肉。用户不用当架构师，只需要看完说一句「太花」「字小」。

纯 ESM、零运行时依赖、Node ≥ 22。

![纸感极简](docs/preview/paper.png)

## 它怎么跑

```
一句大白话
   │  analyze：领域 / 用户 / 平台 / 否定词 / 范围
   ▼
Architect 写第一版简报（故意留白）
   ├─ Advocate：扮演用户挑刺，提「记一笔要三秒」「别让我注册」
   ├─ Revise：合并、去重、复杂度封顶（必须项 ≤ 7）
   └─ Score：8 维打分，≥ 0.78 收敛，最多 4 轮
   ▼
5 套单文件原型 + 简报 + 提示词包 + 每轮审计
```

**评分不让自己给自己发奖**：架构师填的默认项只按 50% 计入；复读打折；验收必须可判定；灌水按长度反向惩罚；打乱字段顺序、改轮次，分数不变（有单测）。

## 安装

```bash
# 在 DSH profile（默认 ~/.dsh/profiles/desktop）里：
#   dependencies 加 "dsh-intent-forge": "link:<本仓库绝对路径>"
#   dsh.profile.bundles 追加 "dsh-intent-forge"
pnpm install
# 重启 DSH 生效
```

加载后注册三个工具，不需要账号、key 或额外服务：

| 工具 | 说什么 | 得到什么 |
| --- | --- | --- |
| `forge_start` | 「帮我的水果店弄个能算账、提醒进货的东西」 | 5 套方案 + 简报 + 方案墙 |
| `forge_revise` | 「太花哨，字太小」 | 换一批结构不同的方案（旧的保留） |
| `forge_status` | 「之前生成的放哪了」 | 批次列表 / 单批详情 |

## 产物

```
<intent-forge-runs>/run-xxxxxxxx-20261204-192519/
  START-HERE.html      推荐方案，双击直接用
  open.cmd             Windows 双击打开推荐方案
  gallery.html         方案墙：并排预览 + 每套的提示词
  BRIEF.md             结构化简报
  SCORECARD.md         每轮模拟用户说了什么、分数怎么涨的
  PROMPT-PACK.md       每套一段可直接粘给别的 AI 的提示词
  run.json             机器可读的完整记录
  rounds/r1.json …     每轮快照
  variants/<style>/index.html
```

![方案墙](docs/preview/gallery.png)

## 七种风格，每批取 5 种

| id | 名字 | 骨架 | 密度 | 录入 |
| --- | --- | --- | --- | --- |
| `paper` | 纸感 · 极简 | 居中单栏 | 稀疏 | 表单 |
| `aurora` | 极光 · 玻璃 | 悬浮 Dock | 中等 | 点选 |
| `terminal` | 终端 · 仪表盘 | 左侧竖栏 | 密集 | 一句话 |
| `editorial` | 杂志 · 分栏 | 非对称两栏 | 稀疏 | 表单 |
| `candy` | 糖果 · 手账 | 大号底部 Tab | 中等 | 点选 |
| `brutalist` | 粗野 · 海报 | 海报式 | 稀疏 | 一句话 |
| `mono` | 冷静 · 企业 | 窄图标栏 + 表格 | 密集 | 表单 |

差异是结构级的（骨架 / 密度 / 录入模型），单测断言五套骨架互不相同、HTML 长度不相等。

![终端·一句话记账](docs/preview/terminal.png)

## 原型里真能用的东西

- 增删记录，首页数字与统计实时变；分类筛选、搜索；
- 一句话记账：中文口语解析（「西瓜三块五走了二十斤」→ 品名 / 金额 / 数量 / 方向）；
- 语音输入（浏览器支持时），不支持会明确提示；
- 朗读小结、大字模式、导出 JSON；
- `localStorage` 失败自动退回内存，不白屏；
- 手机竖屏优先、点击区 ≥ 44px、单文件零外部请求、离线可用。

## 设计取舍

- **先给一套能用的，再给备选**：不想挑的人双击 `START-HERE.html` 就走；`forge_revise` 之后推荐位永远留在第一。
- **不向用户提问**：模拟用户自己回答，只有必须真人拍板的极少项进 `openQuestions`，不阻塞出方案。
- **产出是可交互原型 + 可执行简报 + 提示词**，不是后端；要接着开发，把提示词包粘给任意 AI。
- **不联网、不上传、无遥测**。

## 开发

```bash
node --test                    # 26 条单测：收敛、顺序无关、XSS、路径穿越、单文件、结构差异
node scripts/smoke.mjs         # 看几个典型需求的收敛曲线
node scripts/selftest.mjs .    # 假 ctx 跑真实工具注册与执行
node scripts/preflight.mjs .   # 提交前自检：BOM / 个人路径 / 密钥 / import 落地
```

## 已知限制

- 领域包覆盖 8 类常见需求 + 通用兜底，没见过的领域会落到「单功能工具」骨架，简报偏通用。
- 口语解析覆盖金额 / 数量 / 方向；复杂句式会取最后一个数量，可能需手动改。
- 语音输入依赖浏览器 Web Speech API，离线或部分浏览器不可用。

MIT