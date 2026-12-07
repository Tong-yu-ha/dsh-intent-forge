/**
 * 可选的浏览器冒烟：启动无头 Edge，打开一批产物，验证脚本能执行、主流程能录入。
 *
 *   node scripts/smoke-ui.mjs <run目录>
 *
 * 没有 Edge 或没有图形环境时会明确跳过，不作为发布硬依赖。
 */
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'

const runDir = process.argv[2] && resolve(process.argv[2])
if (!runDir || !existsSync(join(runDir, 'variants'))) {
  console.error('用法：node scripts/smoke-ui.mjs <run目录>')
  process.exit(2)
}
const manifest = (() => {
  try { return JSON.parse(readFileSync(join(runDir, 'run.json'), 'utf8')) } catch { return {} }
})()
const expectedFeatures = (manifest.brief?.featureBlocks || []).map((block) => block.id)

const candidates = [
  process.env.EDGE_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/microsoft-edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)
const browser = candidates.find((p) => existsSync(p))
if (!browser) {
  console.log('跳过：没有找到 Edge/Chrome，可在 EDGE_PATH 指定浏览器路径。')
  process.exit(0)
}

const profile = mkdtempSync(join(tmpdir(), 'intent-forge-edge-'))
const port = 9300 + (process.pid % 500)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const child = spawn(browser, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' })

let ws
let id = 0
const pending = new Map()
async function send(method, params = {}) {
  const n = ++id
  return new Promise((resolvePromise) => {
    pending.set(n, resolvePromise)
    ws.send(JSON.stringify({ id: n, method, params }))
  })
}
async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (res.result?.exceptionDetails) throw new Error(res.result.exceptionDetails.exception?.description || res.result.exceptionDetails.text)
  return res.result?.result?.value
}
async function navigate(url) {
  await send('Page.navigate', { url })
  await sleep(350)
}
function styles() {
  return readdirSync(join(runDir, 'variants')).filter((id) => statSync(join(runDir, 'variants', id, 'index.html')).isFile())
}
function urlFor(id) {
  return pathToFileURL(join(runDir, 'variants', id, 'index.html')).href
}

try {
  let targets = []
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`)
      targets = await res.json()
      if (targets.some((t) => t.type === 'page' && t.webSocketDebuggerUrl)) break
    } catch {}
    await sleep(150)
  }
  const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)
  if (!page) throw new Error('浏览器没有暴露可调试页面')
  ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolvePromise, reject) => {
    ws.addEventListener('open', resolvePromise)
    ws.addEventListener('error', reject)
  })
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data)
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg)
      pending.delete(msg.id)
    }
  })
  await send('Page.enable')
  await send('Runtime.enable')

  const checks = []
  const modes = []
  for (const id of styles()) {
    await navigate(urlFor(id))
    const runtime = await evaluate(`({ state: typeof state, parser: typeof PARSER, data: typeof DATA })`)
    if (runtime.state !== 'object' || runtime.parser !== 'function') {
      throw new Error(`${id} 的页面脚本没有执行：${JSON.stringify(runtime)}`)
    }
    checks.push(`${id}: script ok`)
    const featureState = await evaluate(`({
      blocks: [...document.querySelectorAll('[data-feature-block]')].map((node) => node.dataset.featureBlock),
      markers: [...document.querySelectorAll('[data-feature]')].map((node) => node.dataset.feature)
    })`)
    const missingFeatures = expectedFeatures.filter((feature) => !featureState.blocks.includes(feature) && !featureState.markers.includes(feature))
    if (missingFeatures.length) throw new Error(`${id} 缺功能块：${missingFeatures.join(', ')}`)
    const mode = await evaluate(`document.querySelector('[data-screen="compose"] form') ? 'form' : document.querySelector('[data-screen="compose"] [data-cmd]') ? 'command' : document.querySelector('[data-screen="compose"] [data-chip]') ? 'chips' : 'unknown'`)
    modes.push(`${id}:${mode}`)
  }
  console.log(`modes: ${modes.join(', ')}`)

  // 三种录入模式各验证一条：chips / form / command
  for (const id of styles()) {
    await navigate(urlFor(id))
    const mode = await evaluate(`document.querySelector('[data-screen="compose"] form') ? 'form' : document.querySelector('[data-screen="compose"] [data-cmd]') ? 'command' : document.querySelector('[data-screen="compose"] [data-chip]') ? 'chips' : 'unknown'`)
    if (mode === 'chips') {
      await evaluate(`(() => { document.querySelector('[data-chip]')?.click(); document.querySelector('[data-add]')?.click(); return true })()`)
      const title = await evaluate(`document.querySelector('[data-list="all"] .row .t')?.textContent || ''`)
      if (!title || title === '未命名') throw new Error(`${id} chips 录入仍是未命名`)
      checks.push(`${id}: chips 录入 ok (${title})`)
      break
    }
  }
  for (const id of styles()) {
    await navigate(urlFor(id))
    const mode = await evaluate(`document.querySelector('[data-screen="compose"] form') ? 'form' : document.querySelector('[data-screen="compose"] [data-cmd]') ? 'command' : document.querySelector('[data-screen="compose"] [data-chip]') ? 'chips' : 'unknown'`)
    if (mode === 'form') {
      await evaluate(`(() => { const f = document.querySelector('[data-field="title"]'); if (f) f.value = '烟测记录'; document.querySelector('[data-screen="compose"] form')?.requestSubmit(); return true })()`)
      const title = await evaluate(`document.querySelector('[data-list="all"] .row .t')?.textContent || ''`)
      if (!title || title === '未命名') throw new Error(`${id} 表单录入失败`)
      checks.push(`${id}: form 录入 ok (${title})`)
      break
    }
  }
  for (const id of styles()) {
    await navigate(urlFor(id))
    const mode = await evaluate(`document.querySelector('[data-screen="compose"] form') ? 'form' : document.querySelector('[data-screen="compose"] [data-cmd]') ? 'command' : document.querySelector('[data-screen="compose"] [data-chip]') ? 'chips' : 'unknown'`)
    if (mode === 'command') {
      await evaluate(`(() => { const f = document.querySelector('[data-cmd]'); if (f) f.value = '西瓜三块五走了二十斤'; document.querySelector('[data-cmd-add]')?.click(); return true })()`)
      const title = await evaluate(`document.querySelector('[data-list="all"] .row .t')?.textContent || ''`)
      if (!title) throw new Error(`${id} 命令录入失败`)
      checks.push(`${id}: command 录入 ok (${title})`)
      break
    }
  }

  console.log(checks.join('\n'))
  console.log(`UI smoke passed: ${styles().length} variants`)
} finally {
  try { ws?.close() } catch {}
  try { child.kill() } catch {}
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 3 }) } catch {}
}
