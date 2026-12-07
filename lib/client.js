/**
 * 生成页内联的客户端运行时。
 * 保持为字符串而不是单独模块：它会被原样塞进每个单文件 HTML。
 */
export const CLIENT_JS = `
const DATA = __DATA__;
const PARSER = __PARSER__;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const mem = {};
const escHtml = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get() { try { const t = localStorage.getItem(DATA.key); return t ? JSON.parse(t) : null } catch (e) { return mem[DATA.key] || null } },
  set(v) { try { localStorage.setItem(DATA.key, JSON.stringify(v)) } catch (e) { mem[DATA.key] = v } },
};
let state = store.get() || { entries: DATA.entries.slice(), big: false, speak: true };
if (!state.entries) state.entries = DATA.entries.slice();
if (!state.settings) state.settings = {};
if (!Array.isArray(state.reviewKnown)) state.reviewKnown = [];
if (typeof state.gameBest !== 'number') state.gameBest = 0;
let filter = '全部', query = '';

function applyLook() {
  const st = state.settings || {};
  const root = document.documentElement.style;
  if (st.accent) {
    root.setProperty('--accent', st.accent);
    if (st.accent2) root.setProperty('--accent2', st.accent2);
  }
  if (st.radius != null) root.setProperty('--radius', st.radius + 'px');
  document.body.classList.toggle('compact', !!st.compact);
  document.body.classList.toggle('big', !!st.big);
  $$('[data-radius]').forEach(b => b.classList.toggle('on', String(st.radius) === b.dataset.radius));
  $$('.swatch').forEach(b => b.classList.toggle('on', b.dataset.accent === st.accent));
  const c = $('[data-toggle="compact"]'); if (c) c.classList.toggle('on', !!st.compact);
  const g = $('[data-toggle="big"]'); if (g) g.classList.toggle('on', !!st.big);
  const sp = $('[data-toggle="speak"]'); if (sp) sp.classList.toggle('on', state.speak !== false);
}

function money(n, unit) { return n == null ? '—' : n + (unit || ''); }
function stats() {
  const es = state.entries;
  const src = DATA.salesCat ? es.filter(e => e.cat === DATA.salesCat) : es;
  const amounts = src.map(e => e.amount).filter(n => typeof n === 'number');
  const total = amounts.length
    ? Math.round((DATA.metricMode === 'max' ? Math.max(...amounts) : amounts.reduce((a, b) => a + b, 0)) * 100) / 100
    : null;
  const byCat = {};
  src.forEach(e => { byCat[e.cat || '其他'] = (byCat[e.cat || '其他'] || 0) + (typeof e.amount === 'number' ? e.amount : 1); });
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
  const today = new Date(); const same = t => { const d = new Date(t); return d.toDateString() === today.toDateString(); };
  return { total, unit: DATA.unit, count: es.length, today: es.filter(e => same(e.ts)).length, top: top ? top[0] : null, byCat };
}
function toast(msg) { const t = $('.toast'); if (!t) return; t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 1800); }
function persist() { store.set(state); }

function rowNode(e) {
  const li = document.createElement('li'); li.className = 'row'; li.dataset.id = e.id;
  const main = document.createElement('div'); main.className = 'main';
  const t = document.createElement('div'); t.className = 't'; t.textContent = e.title || '未命名';
  const meta = [e.cat || '默认'];
  if (e.qty != null) meta.push(String(e.qty));
  if (e.customer) meta.push(e.customer);
  if (e.note) meta.push(e.note);
  const m = document.createElement('div'); m.className = 'm'; m.textContent = meta.join(' · ');
  main.append(t, m);
  const amt = document.createElement('div'); amt.className = 'amt'; amt.textContent = e.amount == null ? '' : money(e.amount, DATA.unit);
  const del = document.createElement('button'); del.className = 'del'; del.textContent = '×'; del.dataset.del = e.id; del.setAttribute('aria-label', '删除');
  li.append(main, amt, del);
  return li;
}
function fillList(sel, list) {
  const box = $(sel); if (!box) return;
  box.innerHTML = '';
  if (!list.length) { const d = document.createElement('div'); d.className = 'empty'; d.innerHTML = '<b>还没有记录</b>点上面的按钮记第一笔。'; box.append(d); return; }
  const ul = document.createElement('ul'); ul.className = 'rows'; list.forEach(e => ul.append(rowNode(e)));
  box.append(ul);
}
function applyTransform(text, op) {
  const lines = text.split(/\\r?\\n/).map((line) => line.trim()).filter(Boolean);
  if (op === '排序') return lines.slice().sort().join('\\n');
  if (op === '统计') return '行数 ' + lines.length + ' · 字符数 ' + text.length;
  if (op === '清理空白') return lines.join('\\n');
  return Array.from(new Set(lines)).join('\\n');
}
let timerHandle = null;
function startTimer(seconds) {
  clearInterval(timerHandle);
  let left = Number(seconds) || 90;
  const tick = () => {
    const text = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
    $$('[data-timer]').forEach((node) => { node.textContent = text });
    if (left <= 0) {
      clearInterval(timerHandle);
      timerHandle = null;
      toast('时间到，起来练下一组');
      return;
    }
    left -= 1;
  };
  tick();
  timerHandle = setInterval(tick, 1000);
}
let gameTimer = null;
let gameScore = 0;
let gameLeft = 0;
function startGame(seconds) {
  clearInterval(gameTimer);
  gameScore = 0;
  gameLeft = Number(seconds) || 30;
  const score = $('[data-game-score]');
  const time = $('[data-game-time]');
  const start = $('[data-game-start]');
  const click = $('[data-game-click]');
  if (score) score.textContent = '0';
  if (time) time.textContent = gameLeft + ' 秒';
  if (start) start.classList.add('hide');
  if (click) click.classList.remove('hide');
  gameTimer = setInterval(() => {
    gameLeft -= 1;
    if (time) time.textContent = gameLeft + ' 秒';
    if (gameLeft <= 0) {
      clearInterval(gameTimer);
      gameTimer = null;
      if (click) click.classList.add('hide');
      if (start) { start.classList.remove('hide'); start.textContent = '再来一局'; }
      if (gameScore > (state.gameBest || 0)) { state.gameBest = gameScore; persist(); }
      const best = $('[data-game-best]'); if (best) best.textContent = '历史最高：' + (state.gameBest || 0) + ' 分';
      toast('时间到，本局 ' + gameScore + ' 分');
    }
  }, 1000);
}
function renderFeatureBlocks() {
  const blocks = DATA.featureBlocks || [];
  for (const block of blocks) {
    const host = $('[data-feature-block="' + block.id + '"]');
    if (!host) continue;
    const cfg = block.config || {};
    let html = '<div class="note">这个功能块暂时没有数据。</div>';
    if (block.type === 'transform') {
      const ops = cfg.operations || ['去重'];
      html = '<div class="card"><h3>' + escHtml(block.title || '输入与结果') + '</h3><label class="field"><span class="lb">' + escHtml(cfg.inputLabel || '粘贴文本') + '</span><textarea data-transform-input rows="7" placeholder="每行一条，粘进来"></textarea></label><label class="field"><span class="lb">处理方式</span><select data-transform-op>' + ops.map((op) => '<option>' + escHtml(op) + '</option>').join('') + '</select></label><button class="btn block" data-transform-run>开始处理</button><pre class="card" data-transform-output style="white-space:pre-wrap;margin-top:12px">结果会出现在这里。</pre><button class="btn ghost block" data-transform-copy>复制结果</button></div>';
    } else if (block.type === 'checklist') {
      const items = cfg.items || [];
      const today = new Date().toDateString();
      const done = new Set(state.entries.filter(e => new Date(e[cfg.dateField || 'ts']).toDateString() === today).map(e => e[cfg.itemField || 'title']));
      html = '<div class="card"><h3>' + escHtml(block.title || '今天要做的') + '</h3><div class="rows">' + items.map(item => '<button class="btn ' + (done.has(item) ? 'solid' : 'ghost') + ' block" data-check-item="' + escHtml(item) + '">' + (done.has(item) ? '✓ ' : '○ ') + escHtml(item) + '</button>').join('') + '</div></div>';
    } else if (block.type === 'flashcards') {
      const known = new Set(state.reviewKnown || []);
      const cards = state.entries.slice(0, Number(cfg.limit || 10));
      html = '<div class="card"><h3>' + escHtml(block.title || '今日复习') + '</h3><div class="rows">' + (cards.length ? cards.map(e => '<div class="row" data-review-item="' + escHtml(e.id) + '"><div class="main"><div class="t">' + escHtml(e[cfg.frontField || 'title'] || '—') + '</div><div class="m" data-review-answer data-answer="' + escHtml(e[cfg.backField || 'note'] || '') + '">' + (known.has(e.id) ? '已掌握' : '点「看答案」') + '</div></div><button class="btn ghost" data-review-flip>看答案</button><button class="btn" data-review-known>会了</button></div>').join('') : '<div class="note">今天没有要复习的卡片。</div>') + '</div></div>';
    } else if (block.type === 'clicker') {
      const seconds = Number(cfg.duration || 30);
      html = '<div class="card"><h3>' + escHtml(block.title || '30 秒挑战') + '</h3><div class="bignum"><span data-game-score>0</span><small>分</small></div><p class="note" data-game-time>' + seconds + ' 秒，开始后点按钮</p><button class="btn block" data-game-start>开始挑战</button><button class="btn block hide" data-game-click>点我 +1</button><p class="note" data-game-best>历史最高：' + (state.gameBest || 0) + ' 分</p></div>';
    } else if (block.type === 'repeat') {
      const last = state.entries[0] || {};
      const line = [last.title || '—', last.amount != null ? money(last.amount, cfg.unit || '') : '', last.cat || ''].filter(Boolean).join(' · ');
      html = '<div class="card"><h3>' + escHtml(block.title || '照上次') + '</h3><p class="note">上次：' + escHtml(line) + '</p><button class="btn block" data-repeat-last>把上次填回来</button></div>';
    } else if (block.type === 'timer') {
      const seconds = Number(cfg.seconds || 90);
      html = '<div class="card"><h3>' + escHtml(block.title || '计时') + '</h3><div class="bignum"><span data-timer>' + String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0') + '</span><small>' + escHtml(cfg.label || '') + '</small></div><button class="btn block" data-start-timer>开始 ' + seconds + ' 秒</button></div>';
    } else if (block.type === 'inventory') {
      const stock = new Map();
      for (const e of state.entries) {
        const item = e[cfg.itemField || 'title'] || '';
        if (!item) continue;
        const qty = Number(e[cfg.qtyField || 'qty']) || 0;
        const cat = e[cfg.categoryField || 'cat'] || '';
        const delta = (cfg.inCategories || []).includes(cat) ? qty : (cfg.outCategories || []).includes(cat) ? -qty : 0;
        stock.set(item, (stock.get(item) || 0) + delta);
      }
      const rows = Array.from(stock.entries()).sort((a, b) => a[1] - b[1]);
      const low = rows.filter(([, q]) => q <= Number(cfg.threshold == null ? 5 : cfg.threshold));
      html = '<div class="card"><h3>库存</h3><table class="dataTable"><thead><tr><th>品项</th><th>数量</th><th>状态</th></tr></thead><tbody>' + (rows.length ? rows.map(([item, q]) => '<tr><td>' + escHtml(item) + '</td><td style="text-align:right">' + escHtml(q) + '</td><td>' + (q <= Number(cfg.threshold == null ? 5 : cfg.threshold) ? '<span style="color:#a33b32">要补货</span>' : '正常') + '</td></tr>').join('') : '<tr><td colspan="3" class="note">还没有库存记录。</td></tr>') + '</tbody></table></div><div class="card"><h3>补货清单</h3><div class="rows">' + (low.length ? low.map(([item, q]) => '<div class="row"><div class="main"><div class="t">' + escHtml(item) + '</div><div class="m">低于或接近阈值 ' + escHtml(cfg.threshold == null ? 5 : cfg.threshold) + '</div></div><div class="amt">' + escHtml(q) + '</div></div>').join('') : '<div class="note">暂时不用补货。</div>') + '</div></div>';
    } else if (block.type === 'receivables') {
      const open = state.entries.filter(e => (e[cfg.categoryField || 'cat'] || '') === (cfg.openCategory || '赊账') && !e.settled);
      const grouped = new Map();
      for (const e of open) {
        const party = e[cfg.partyField || 'customer'] || '未写名字';
        grouped.set(party, (grouped.get(party) || 0) + (Number(e[cfg.amountField || 'amount']) || 0));
      }
      html = '<div class="card"><h3>未结赊账</h3><div class="rows">' + (grouped.size ? Array.from(grouped.entries()).sort((a, b) => b[1] - a[1]).map(([party, amount]) => '<div class="row"><div class="main"><div class="t">' + escHtml(party) + '</div><div class="m">未结金额</div></div><div class="amt">' + escHtml(money(amount, ' 元')) + '</div></div>').join('') : '<div class="note">没有未结赊账。</div>') + '</div></div>';
    } else if (block.type === 'series') {
      const rows = state.entries.filter(e => typeof e[cfg.valueField || 'amount'] === 'number').slice(-Number(cfg.limit || 8)).reverse();
      const max = Math.max(1, ...rows.map(e => Math.abs(Number(e[cfg.valueField || 'amount']))));
      html = '<div class="card"><h3>最近记录</h3><div class="bars">' + (rows.length ? rows.map(e => '<div class="bar"><span>' + escHtml(e[cfg.labelField || 'title'] || '—') + '</span><span class="track"><span class="fill" style="width:' + Math.max(4, Math.round((Math.abs(Number(e[cfg.valueField || 'amount'])) / max) * 100)) + '%"></span></span><span class="n">' + escHtml(money(Number(e[cfg.valueField || 'amount']), cfg.unit || '')) + '</span></div>').join('') : '<div class="note">还没有足够的数据。</div>') + '</div></div>';
    } else if (block.type === 'progress') {
      const today = new Date().toDateString();
      const done = state.entries.filter(e => new Date(e[cfg.dateField || 'ts']).toDateString() === today).length;
      const target = Number(cfg.target || 20);
      html = '<div class="card"><div class="bignum"><span>' + done + '</span><small>/ ' + target + ' ' + escHtml(cfg.unit || '') + '</small></div><div class="bar"><span class="track"><span class="fill" style="width:' + Math.min(100, Math.round((done / target) * 100)) + '%"></span></span></div><p class="note">今天已经完成 ' + done + ' 条，继续保持。</p></div>';
    } else if (block.type === 'calendar') {
      const groups = new Map();
      for (const e of state.entries.slice(-Number(cfg.limit || 30))) {
        const key = new Date(e[cfg.dateField || 'ts']).toLocaleDateString('zh-CN');
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(e.title || '未命名');
      }
      html = '<div class="card"><h3>最近记录</h3><div class="rows">' + (groups.size ? Array.from(groups.entries()).map(([date, names]) => '<div class="row"><div class="main"><div class="t">' + escHtml(date) + '</div><div class="m">' + escHtml(names.join('、')) + '</div></div><div class="amt">' + names.length + '</div></div>').join('') : '<div class="note">还没有记录。</div>') + '</div></div>';
    } else if (block.type === 'streak') {
      const days = new Set(state.entries.map(e => new Date(e[cfg.dateField || 'ts']).toDateString()));
      let streak = 0; const cursor = new Date();
      while (days.has(cursor.toDateString())) { streak += 1; cursor.setDate(cursor.getDate() - 1); }
      html = '<div class="card"><div class="bignum"><span>' + streak + '</span><small>天连续</small></div><p class="note">断一天不清零，今天继续就算数。</p></div>';
    } else if (block.type === 'best') {
      const values = state.entries.map(e => Number(e[cfg.valueField || 'amount'])).filter(n => Number.isFinite(n));
      html = '<div class="card"><div class="bignum"><span>' + (values.length ? Math.max(...values) : '—') + '</span><small>' + escHtml(cfg.unit || '') + '</small></div><p class="note">目前的最好成绩。</p></div>';
    }
    host.innerHTML = html;
  }
}
function render() {
  const s = stats();
  const unit = s.unit || '';
  $$('[data-home-stat]').forEach(n => { n.textContent = ''; });
  const statVals = $$('.stat .v');
  if (statVals.length >= 3) {
    if (s.total != null) {
      statVals[0].textContent = money(s.total, unit ? ' ' + unit : '')
      statVals[1].textContent = String(s.count)
    } else {
      statVals[0].textContent = String(s.count)
      statVals[1].textContent = String(s.today)
    }
    statVals[2].textContent = s.top || '—'
  }
  const setK = (k, v) => $$('[data-k="' + k + '"]').forEach(n => { n.textContent = v })
  setK('total', s.total == null ? String(s.count) : money(s.total, unit ? ' ' + unit : ''))
  setK('count', String(s.count))
  setK('today', String(s.today))
  setK('top', s.top || '—')
  const recent = state.entries.slice(0, DATA.dense ? 12 : 4);
  fillList('[data-list="recent"]', recent);
  fillList('[data-list="all"]', filtered());
  const summ = buildSummary(s);
  $$('[data-summary]').forEach(n => { n.textContent = summ; });
  $$('[data-bars]').forEach(bars => {
    const rows = Object.entries(s.byCat).sort((a, b) => b[1] - a[1]);
    const max = rows.length ? rows[0][1] : 1;
    bars.innerHTML = '';
    if (!rows.length) bars.innerHTML = '<div class="note">还没有数据。</div>';
    rows.forEach(([k, v]) => {
      const d = document.createElement('div'); d.className = 'bar';
      const a = document.createElement('span'); a.textContent = k;
      const track = document.createElement('span'); track.className = 'track';
      const fill = document.createElement('span'); fill.className = 'fill'; fill.style.width = Math.max(4, Math.round(v / max * 100)) + '%';
      track.append(fill);
      const n = document.createElement('span'); n.className = 'n'; n.textContent = Math.round(v * 100) / 100;
      d.append(a, track, n); bars.append(d);
    });
  });
  $$('table tbody').forEach(t => { t.innerHTML = ''; recent.forEach(e => { const tr = document.createElement('tr'); [e.title, e.cat, e.amount == null ? '—' : money(e.amount, unit)].forEach(v => { const td = document.createElement('td'); td.textContent = v; tr.append(td); }); t.append(tr); }); });
  renderFeatureBlocks();
}
function buildSummary(s) {
  const parts = [];
  const totalLabel = DATA.metricMode === 'max' ? '最高分' : '合计';
  if (s.total != null) parts.push(totalLabel + ' ' + money(s.total, s.unit ? ' ' + s.unit : ''));
  parts.push('共 ' + s.count + ' 条');
  if (s.top) parts.push('最多的是' + s.top);
  return DATA.appNoun + '：' + parts.join('，') + '。';
}
function filtered() {
  return state.entries.filter(e => (filter === '全部' || e.cat === filter) && (!query || ((e.title + ' ' + (e.cat || '') + ' ' + (e.note || '')).toLowerCase().includes(query.toLowerCase()))));
}
function add(e) {
  e.id = 'u' + Date.now().toString(36);
  e.ts = Date.now();
  state.entries.unshift(e); persist(); render(); toast('记上了：' + (e.title || '一条'));
  go('list');
}
function go(id) {
  $$('.screen').forEach(s => s.classList.toggle('on', s.dataset.screen === id));
  $$('[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === id));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-go],[data-del],[data-cat],[data-chip],[data-toggle],[data-accent],[data-radius],[data-export],[data-export-csv],[data-clear],[data-speak],[data-copy],[data-voice],[data-add],[data-cmd-add],[data-repeat-last],[data-start-timer],[data-transform-run],[data-transform-copy],[data-check-item],[data-review-flip],[data-review-known],[data-game-start],[data-game-click]');
  if (!t) return;
  if (t.dataset.go) { go(t.dataset.go); return; }
  if (t.dataset.del) { state.entries = state.entries.filter(e => e.id !== t.dataset.del); persist(); render(); toast('删掉了'); return; }
  if (t.dataset.cat) { filter = t.dataset.cat; $$('[data-cat]').forEach(c => c.classList.toggle('on', c === t)); render(); return; }
  if (t.dataset.chip) { const f = $('[data-field="title"]') || $('[data-field="note"]') || $('[data-cmd]'); if (f) f.value = t.dataset.chip; return; }
  if (t.dataset.toggle) {
    const k = t.dataset.toggle; const on = t.classList.toggle('on');
    state.settings = state.settings || {};
    if (k === 'big') state.settings.big = on;
    if (k === 'compact') state.settings.compact = on;
    if (k === 'speak') state.speak = on;
    persist(); applyLook(); return;
  }
  if (t.hasAttribute('data-accent')) {
    state.settings = { ...(state.settings || {}), accent: t.dataset.accent, accent2: t.dataset.accent2 };
    persist(); applyLook(); return;
  }
  if (t.hasAttribute('data-radius')) {
    state.settings = { ...(state.settings || {}), radius: Number(t.dataset.radius) };
    persist(); applyLook(); return;
  }
  if (t.hasAttribute('data-speak')) { speak(buildSummary(stats())); return; }
  if (t.hasAttribute('data-copy')) { copy(buildSummary(stats())); return; }
  if (t.hasAttribute('data-export-csv')) { exportCsv(); return; }
  if (t.hasAttribute('data-export')) { exportJson(); return; }
  if (t.hasAttribute('data-clear')) { if (confirm('确定清空所有记录？导出过的文件不受影响。')) { state.entries = []; persist(); render(); toast('已清空'); } return; }
  if (t.hasAttribute('data-voice')) { voice(); return; }
  if (t.hasAttribute('data-repeat-last')) {
    const last = state.entries[0];
    if (!last) { toast('还没有可复制的记录'); return; }
    const repeat = (DATA.featureBlocks || []).find((block) => block.type === 'repeat');
    for (const key of (repeat && repeat.config && repeat.config.copyFields) || []) {
      const field = $('[data-field="' + key + '"]');
      if (field) field.value = last[key] == null ? '' : last[key];
    }
    if (!$('[data-field="title"]')) {
      const cmd = $('[data-cmd]');
      if (cmd) cmd.value = [last.title || '', last.amount == null ? '' : last.amount].filter(Boolean).join(' ');
    }
    go('compose');
    toast('上次的填好了，改两个数就开练');
    return;
  }
  if (t.hasAttribute('data-start-timer')) {
    const timer = (DATA.featureBlocks || []).find((block) => block.type === 'timer');
    startTimer(timer && timer.config && timer.config.seconds ? timer.config.seconds : 90);
    return;
  }
  if (t.hasAttribute('data-game-start')) {
    const game = (DATA.featureBlocks || []).find((block) => block.type === 'clicker');
    startGame(game && game.config && game.config.duration ? game.config.duration : 30);
    return;
  }
  if (t.hasAttribute('data-game-click')) {
    gameScore += 1;
    const score = $('[data-game-score]');
    if (score) score.textContent = String(gameScore);
    return;
  }
  if (t.hasAttribute('data-transform-run')) {
    const host = t.closest('[data-feature-block]');
    const input = host && host.querySelector('[data-transform-input]');
    const select = host && host.querySelector('[data-transform-op]');
    const output = host && host.querySelector('[data-transform-output]');
    if (input && output) output.textContent = applyTransform(input.value, select ? select.value : '去重');
    return;
  }
  if (t.hasAttribute('data-transform-copy')) {
    const host = t.closest('[data-feature-block]');
    const output = host && host.querySelector('[data-transform-output]');
    if (output) copy(output.textContent);
    return;
  }
  if (t.hasAttribute('data-check-item')) {
    const item = t.dataset.checkItem;
    const today = new Date().toDateString();
    const sameDay = state.entries.filter(e => e.title === item && new Date(e.ts).toDateString() === today);
    if (sameDay.length) state.entries = state.entries.filter(e => !(e.title === item && new Date(e.ts).toDateString() === today));
    else state.entries.unshift({ id: 'h' + Date.now().toString(36), title: item, cat: '打卡', amount: null, note: '', ts: Date.now() });
    persist(); render(); toast(sameDay.length ? '撤销了 ' + item : '完成 ' + item);
    return;
  }
  if (t.hasAttribute('data-review-flip')) {
    const row = t.closest('[data-review-item]');
    const answer = row && row.querySelector('[data-review-answer]');
    if (answer) answer.textContent = answer.dataset.answer || '（没有答案）';
    return;
  }
  if (t.hasAttribute('data-review-known')) {
    const row = t.closest('[data-review-item]');
    const id = row && row.dataset.reviewItem;
    if (id && !state.reviewKnown.includes(id)) state.reviewKnown.push(id);
    persist(); renderFeatureBlocks(); toast('记下了，明天再见');
    return;
  }
  if (t.hasAttribute('data-add')) { addFromFields(); return; }
  if (t.hasAttribute('data-cmd-add')) { addFromCommand(); return; }
});
function readFields() {
  const e = { title: '', cat: '', amount: null, note: '' };
  $$('[data-field]').forEach(f => { const k = f.dataset.field; const v = f.value; if (k === 'amount' || k === 'qty') e[k] = v === '' ? null : Number(v); else e[k] = v; });
  return e;
}
function addFromFields() {
  const e = readFields();
  if (!e.title) { const f = $('[data-field="title"]'); if (f) { f.focus(); toast('先写一句是什么'); return; } }
  if (!e.cat && DATA.fields.find(f => f.key === 'cat')) e.cat = DATA.fields.find(f => f.key === 'cat').options[0];
  add(e);
}
function addFromCommand() {
  const input = $('[data-cmd]');
  const parsed = PARSER(input ? input.value : '');
  const e = { title: parsed.item || (input ? input.value : ''), amount: parsed.amount, qty: parsed.qty, note: parsed.qty ? parsed.qty + (parsed.unit || '') : '', cat: parsed.kind === 'in' ? '进货' : parsed.kind === 'out' ? '卖出' : '' };
  if (!e.title && e.amount == null) { toast('我没听清，再说一遍'); return; }
  add(e);
}
function addFromPending() {}
function speak(text) {
  if (state.speak === false) { toast('朗读已关闭，可在设置里打开'); return; }
  try { const u = new SpeechSynthesisUtterance(text); u.lang = 'zh-CN'; u.rate = 0.95; speechSynthesis.cancel(); speechSynthesis.speak(u); toast('正在念…'); } catch (e) { toast('这台设备不支持朗读'); }
}
function copy(text) {
  const done = () => toast('复制好了，去粘吧');
  if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done).catch(() => fallback()); return; }
  fallback();
  function fallback() { const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('复制失败，手动选一下'); } ta.remove(); }
}
function exportJson() {
  const text = JSON.stringify({ app: DATA.appNoun, exportedAt: new Date().toISOString(), entries: state.entries }, null, 2)
  download(text, DATA.key + '.json', 'application/json')
}
function exportCsv() {
  const rows = [['标题', '分类', '金额', '备注', '时间']]
  state.entries.forEach(e => rows.push([e.title || '', e.cat || '', e.amount == null ? '' : e.amount, e.note || '', new Date(e.ts).toLocaleString('zh-CN')]))
  const csv = '\\uFEFF' + rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\\r\\n')
  download(csv, DATA.key + '.csv', 'text/csv')
}
function download(text, name, type) {
  try {
    const blob = new Blob([text], { type })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); toast('已导出 ' + name)
  } catch (e) { copy(text) }
}
function voice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('这浏览器不支持语音，直接用键盘也一样快'); return; }
  try {
    const r = new SR(); r.lang = 'zh-CN'; r.interimResults = false; r.maxAlternatives = 1;
    toast('听着呢，说完自动记');
    r.onresult = ev => {
      const text = ev.results[0][0].transcript;
      const p = PARSER(text);
      const e = { title: p.item || text, amount: p.amount, note: p.qty ? p.qty + (p.unit || '') : '', cat: p.kind === 'in' ? '进货' : p.kind === 'out' ? '卖出' : '' };
      add(e);
    };
    r.onerror = () => toast('没听清，再说一遍或直接打字');
    r.start();
  } catch (e) { toast('语音启动失败，用键盘吧'); }
}
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.matches('[data-search]')) { query = t.value; render(); }
  if (t.matches('[data-cmd]')) {
    const p = PARSER(t.value);
    const box = $('[data-cmd-preview]');
    if (!box) return;
    if (!t.value.trim()) { box.textContent = '我先听着，你打完我告诉你听懂了啥。'; return; }
    const bits = [];
    if (p.item) bits.push('东西：' + p.item);
    if (p.amount != null) bits.push('钱：' + p.amount + ' 元');
    if (p.qty != null) bits.push('数量：' + p.qty + (p.unit || ''));
    if (p.kind) bits.push('方向：' + ({ in: '进货/支出', out: '卖出/收入' }[p.kind] || p.kind));
    box.textContent = bits.length ? '听懂了 → ' + bits.join('　') + '（不对就改一下再按）' : '这句还没听明白，补个数字或品名。';
  }
});
document.addEventListener('submit', ev => { ev.preventDefault(); addFromFields(); });
const want = new URLSearchParams(location.search).get('screen');
if (want && document.querySelector('.screen[data-screen="' + want + '"]')) go(want);
applyLook();
render();
`
