/* 解題工作台：積木區＋執行面板。練習、測驗、老師批改共用 */
'use strict';
function createBench(root, o) {
  // o: {pid, style, xml, tests, judge(results, xml) , onChange(xml, style), switchStyle, judgeLabel, extraButtons}
  root.classList.add('bench');
  root.innerHTML = h`
  <div class="b-bar">
    ${o.switchStyle ? h`<div class="seg" role="group" aria-label="積木版本"><button data-style="scratch">Scratch</button><button data-style="blockly">Blockly</button></div>` : h`<span class="tag">${styleName(o.style)} 版</span>`}
    <span class="sep"></span>
    <button class="icon-btn" data-a="undo" title="復原" aria-label="復原">${icon('undo')}</button><button class="icon-btn" data-a="redo" title="重做" aria-label="重做">${icon('redo')}</button>
    <button class="icon-btn" data-a="out" title="縮小" aria-label="縮小">${icon('minus')}</button><button class="icon-btn" data-a="in" title="放大" aria-label="放大">${icon('plus')}</button><button class="icon-btn" data-a="fit" title="全部顯示" aria-label="全部顯示">${icon('fit')}</button>
    <div class="menu"><button class="icon-btn" data-a="more" aria-label="更多功能" aria-expanded="false">${icon('more')}</button><div class="pop" hidden>
      <button data-a="open">開啟檔案（.sb3、.xml）</button><button data-a="sb3">存成 Scratch 檔（.sb3）</button><button data-a="save">存成積木檔（.xml）</button><button data-a="code">看程式碼</button>${o.readonlyClear ? '' : h`<button data-a="clear">清空工作區</button>`}</div></div>
    <span class="saved" aria-live="polite"></span><span class="grow"></span>
    <button class="btn" data-a="run">${icon('play')}試跑</button>
    ${o.judge ? h`<button class="btn primary" data-a="judge">${icon('check')}${o.judgeLabel || '檢查答案'}</button>` : ''}
  </div>
  <div class="b-stage"></div>
  <div class="b-dock" data-open="0">
    <div class="d-tabs" role="tablist"><button role="tab" data-tab="run" aria-selected="true">試跑</button>${o.judge ? h`<button role="tab" data-tab="res" aria-selected="false">測資結果<span class="cnt"></span></button>` : ''}<span class="grow"></span><button class="icon-btn" data-a="dock" aria-label="展開或收起面板">${icon('down')}</button></div>
    <div class="d-body">
      <section data-p="run" class="runp">
        <div class="r-in"><label for="tape">輸入資料 <small>一行一個</small></label><div class="chips">${o.tests.slice(0, 8).map((t, i) => h`<button class="chip" data-s="${i}">測資 ${i + 1}</button>`)}</div><textarea id="tape" spellcheck="false"></textarea></div>
        <div class="r-out"><div class="r-ctl"><button class="btn sm" data-a="go">${icon('play')}直接跑</button><button class="btn sm" data-a="slow">${icon('slow')}慢慢跑</button><button class="btn sm" data-a="step">${icon('step')}一步一步</button><label class="spd" hidden>速度<input type="range" min="1" max="10" value="2"></label><button class="btn sm danger" data-a="stop" hidden>${icon('stop')}停止</button></div><div class="log" aria-live="polite"><p class="muted">按「試跑」看看程式會輸出什麼。「慢慢跑」會把正在執行的積木亮起來。</p></div></div>
        <div class="r-var"><b>變數</b><div class="vars"><p class="muted">慢慢跑的時候，這裡會顯示每個變數現在的值。</p></div></div>
      </section>
      <section data-p="res" class="resp" hidden><p class="muted">按「${o.judgeLabel || '檢查答案'}」用全部測資檢查。</p></section>
    </div>
  </div>`.s;
  if (o.side) { o.side.append($('.b-dock', root)); root = o.scope; } // 自學版：試跑和測資結果放在右邊的題目面板
  const stage = $('.b-stage', root), dock = $('.b-dock', root), log = $('.log', root), varsEl = $('.vars', root), tape = $('#tape', root), res = $('.resp', root), savedEl = $('.saved', root);
  const B = { ws: null, style: o.style, results: null }; let job = null, loading = false, last = null;
  const inputsOf = (t) => { const a = Judge.split(t.s); return t.n == null ? a : a.slice(0, t.n); };
  if (o.tests[0]) tape.value = inputsOf(o.tests[0]).join('\n');

  const emit = () => { if (!B.ws || loading || !o.onChange) return; const x = CB.save(B.ws); if (x === last) return; last = x; o.onChange(x, B.style); };
  const changed = debounce(emit, 900);
  function mount(style, xml, dirty) {
    if (B.ws) { B.flush(); B.ws.dispose(); stage.innerHTML = ''; }
    loading = true; B.style = style; B.ws = CB.inject(stage, style);
    try { CB.load(B.ws, xml); } catch (e) { UI.toast('積木檔讀不進來，已換成空白工作區', 'bad'); CB.load(B.ws, ''); }
    last = dirty ? null : CB.save(B.ws);
    $$('[data-style]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.style === style));
    B.ws.addChangeListener((e) => {
      if (e.type === Blockly.Events.SELECTED) o.onSelect && o.onSelect(e.newElementId);
      if (e.isUiEvent || e.type === Blockly.Events.FINISHED_LOADING) return;
      changed(); savedEl.textContent = '';
    });
    setTimeout(() => { loading = false; home(); if (dirty) changed(); }, 60);
  }
  /** 把程式的開頭移到看得到的位置 */
  function home() {
    const t = B.ws && B.ws.getTopBlocks(true)[0]; if (!t) return;
    const p = t.getRelativeToSurfaceXY(), m = B.ws.getMetrics(); B.ws.scroll(m.absoluteLeft * 0 + 30 - p.x * B.ws.scale, 26 - p.y * B.ws.scale);
  }
  B.flush = () => { changed.cancel(); emit(); };
  B.xml = () => CB.save(B.ws);
  B.setXml = (xml) => { loading = true; CB.load(B.ws, xml); setTimeout(() => { loading = false; home(); changed(); }, 60); };
  B.mount = mount; B.saved = (t) => { savedEl.textContent = t; };
  B.destroy = () => { stopRun(); B.flush(); removeEventListener('resize', size); removeEventListener('pagehide', B.flush); document.removeEventListener('visibilitychange', onHide); if (B.ws) B.ws.dispose(); B.ws = null; };
  const size = () => B.ws && Blockly.svgResize(B.ws);
  addEventListener('resize', size);
  const onHide = () => { if (document.visibilityState === 'hidden') B.flush(); };
  addEventListener('pagehide', B.flush); document.addEventListener('visibilitychange', onHide);

  function openDock(tab) {
    if (tab) { $$('.d-tabs [role=tab]', root).forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab)); $$('[data-p]', dock).forEach((p) => { p.hidden = p.dataset.p !== tab; }); }
    dock.dataset.open = '1'; if (tab && o.onDock) o.onDock(tab); size();
  }
  function stopRun() { if (job) job.stop(); }
  function guard() { const w = CB.precheck(B.ws); if (w) UI.toast(w, 'bad'); return !w; }
  async function run(mode) {
    if (job) return; openDock('run'); CB.activate(B.ws);
    if (CB.count(B.ws) === 0) return UI.toast(CB.precheck(B.ws), 'bad');
    let code; try { code = CB.code(B.ws, mode !== 'go'); } catch (e) { return UI.toast('有積木沒有接好，檢查一下有沒有空格', 'bad'); }
    const data = tape.value.replace(/\n+$/, ''), lines = data === '' ? [] : data.split('\n').map((x) => x.replace(/\r$/, ''));
    log.innerHTML = ''; varsEl.innerHTML = ''; let nIn = 0, old = {}, shown = 0;
    const add = (cls, label, text) => { if (++shown > 400) return; const d = document.createElement('div'); d.className = 'io-' + cls; d.innerHTML = h`<i>${label}</i><span>${text === '' ? h`<em>（空白）</em>` : text}</span>`.s; log.append(d); log.scrollTop = log.scrollHeight; };
    const delay = () => Math.round(900 / Math.pow(1.45, +$('.spd input', root).value));
    const ctl = (on_) => { $$('[data-a=go],[data-a=slow]', dock).forEach((b) => { b.disabled = on_; }); $('[data-a=run]', root).disabled = on_; $('[data-a=step]', dock).disabled = on_ && mode !== 'step'; $('[data-a=stop]', root).hidden = !on_; $('.spd', root).hidden = !(on_ && mode === 'slow'); };
    ctl(true);
    job = Judge.run(code, {
      tape: lines, inputs: lines.length, live: true, delay: mode === 'slow' ? delay() : 0, step: mode === 'step', timeout: mode === 'step' ? 0 : 8000,
      on: (m) => {
        if (m.type === 'io') { if (m.io[0] === 'in') { nIn++; add(nIn > lines.length ? 'bad' : 'in', nIn > lines.length ? '沒有資料了' : '讀入', m.io[1]); } else add('out', '輸出', m.io[1]); }
        if (m.type === 'print') add('msg', '訊息', m.text);
        if (m.type === 'hl' && B.ws) { B.ws.highlightBlock(m.id); varsEl.innerHTML = Object.entries(m.vars).map(([k, v]) => h`<div class="${old[k] !== undefined && old[k] !== v ? 'hot' : ''}"><i>${k}</i><b>${v}</b></div>`.s).join(''); old = m.vars; }
      },
    });
    if (mode === 'slow') $('.spd input', root).oninput = () => job && job.speed(delay(), false);
    const r = await job.promise; job = null; if (!B.ws) return; B.ws.highlightBlock(null); ctl(false);
    if (r.stopped) add('end', '停止', '已經停下來了'); else if (r.error) add('bad', '出錯', Judge.verdict({ s: lines.join(';'), n: lines.length }, r).why || r.error);
    else add('end', '完成', lines.length > nIn ? `跑完了，還有 ${lines.length - nIn} 筆輸入沒有讀` : '跑完了');
  }
  const val = (a) => a.length ? h`<ol class="vals">${a.slice(0, 80).map((v) => h`<li>${v === '' ? h`<em>空白</em>` : v}</li>`)}${a.length > 80 ? h`<li>…共 ${a.length} 個</li>` : ''}</ol>` : h`<p class="muted">（沒有）</p>`;
  function showResults(R, sel) {
    const ok = R.filter((v) => v && v.ok).length, n = o.tests.length; $('.cnt', root).textContent = ` ${ok}/${n}`;
    const v = R[sel];
    res.innerHTML = h`<div class="dots">${o.tests.map((t, i) => h`<button data-r="${i}" class="${R[i] ? R[i].ok ? 'ok' : 'no' : 'wait'}" aria-pressed="${i === sel}">${R[i] ? icon(R[i].ok ? 'check' : 'x') : ''}測資 ${i + 1}</button>`)}</div>
      ${v ? h`<div class="vd ${v.ok ? 'ok' : 'no'}">${v.ok ? h`<p class="why">這組答對了。${v.note ? h`<span class="muted">（${v.note}）</span>` : ''}</p>` : h`<p class="why">${v.why}${v.note ? h`<br><span class="muted">這組在檢查：${v.note}</span>` : ''}</p>`}
        <div class="cmp"><div><b>輸入</b>${val(v.inputs)}</div><div><b>你的輸出</b>${diff(v.outs, v.want)}</div><div><b>正確輸出</b>${val(v.want)}</div></div>
        ${v.ok ? '' : h`<button class="btn sm" data-replay="${sel}">${icon('slow')}用這組慢慢跑</button>`}</div>` : ''}`.s;
  }
  const diff = (a, w) => a.length ? h`<ol class="vals">${a.slice(0, 80).map((v, i) => h`<li class="${v === w[i] ? '' : 'bad'}">${v === '' ? h`<em>空白</em>` : v}</li>`)}</ol>` : h`<p class="muted">（沒有輸出）</p>`;
  B.judge = async (quiet) => {
    if (!quiet && !guard()) return null;
    stopRun(); openDock('res'); let code; const xml = CB.save(B.ws);
    try { code = CB.code(B.ws); } catch (e) { UI.toast('有積木沒有接好，檢查一下有沒有空格', 'bad'); return null; }
    const R = []; showResults(R, -1);
    await Judge.all(code, o.tests, (v, i) => { R[i] = v; showResults(R, -1); });
    const bad = R.findIndex((v) => !v.ok); B.results = R; showResults(R, bad < 0 ? 0 : bad);
    return { results: R, passed: R.filter((v) => v.ok).length, total: R.length, why: bad < 0 ? '' : R[bad].why, xml, style: B.style };
  };

  root.addEventListener('click', async (e) => {
    const t = e.target.closest('button'); const pop = $('.pop', root), mb = $('[data-a=more]', root);
    if (!t || !root.contains(t)) { pop.hidden = true; return; }
    const a = t.dataset.a; if (a !== 'more') { pop.hidden = true; mb.setAttribute('aria-expanded', 'false'); }
    if (t.dataset.style && t.dataset.style !== B.style) { stopRun(); return o.switchStyle(t.dataset.style); }
    if (t.dataset.tab) return openDock(t.dataset.tab);
    if (t.dataset.s) { tape.value = inputsOf(o.tests[+t.dataset.s]).join('\n'); return; }
    if (t.dataset.r && B.results) return showResults(B.results, +t.dataset.r);
    if (t.dataset.replay) { tape.value = inputsOf(o.tests[+t.dataset.replay]).join('\n'); return run('slow'); }
    const ws = B.ws, zoom = (d) => { ws.markFocused(); ws.zoomCenter(d); };
    if (a === 'undo') ws.undo(false); if (a === 'redo') ws.undo(true); if (a === 'in') zoom(1); if (a === 'out') zoom(-1); if (a === 'fit') { ws.zoomToFit(); if (ws.scale > 1) ws.setScale(1); home(); }
    if (a === 'more') { pop.hidden = !pop.hidden; mb.setAttribute('aria-expanded', String(!pop.hidden)); }
    if (a === 'dock') { dock.dataset.open = dock.dataset.open === '1' ? '0' : '1'; size(); }
    if (a === 'run' || a === 'go') run('go'); if (a === 'slow') run('slow'); if (a === 'stop') stopRun();
    if (a === 'step') job ? job.step() : run('step');
    if (a === 'judge') busy(t, async () => { const r = await B.judge(); if (r) await o.judge(r); });
    if (a === 'clear') { if (await UI.confirm('要清空工作區嗎？清空後可以按「復原」救回來。', '清空', true)) { Blockly.Events.setGroup(true); ws.getTopBlocks(false).forEach((b) => b.type !== 'javascript_start_scratch' ? b.dispose(false) : b.getNextBlock() && b.getNextBlock().dispose(false)); Blockly.Events.setGroup(false); } }
    if (a === 'save') download(`${o.name || '積木'}_${styleName(B.style)}.xml`, CB.save(ws), 'text/xml');
    if (a === 'sb3') {
      if (B.style !== 'scratch') return UI.toast('.sb3 是 Scratch 的檔案。先切換到 Scratch 版，再存檔。', 'bad');
      if (!guard()) return; Ways.saveSb3(CB.save(ws), o.name || '積木');
    }
    if (a === 'code') { UI.modal('程式碼（JavaScript）', h`<pre class="code">${CB.code(ws).replace(/await __in\(/g, '輸入(').replace(/await __out\(/g, '輸出(').replace(/_E[0-9A-F]_[0-9A-F_]+/g, (m) => { try { return decodeURIComponent(m.replace(/_([0-9A-F]{2})/g, '%$1')); } catch (x) { return m; } })}</pre>`, { wide: 1 }); }
    if (a === 'open') {
      const f = await pickFile('.sb3,.xml,text/xml'); if (!f) return;
      if (/\.sb3$/i.test(f.name)) {
        if (f.size > 20000000) return UI.toast('檔案太大了', 'bad');
        let r, x, lost; try { r = await SB3.read(new Uint8Array(await f.arrayBuffer())); const w = CB.headless('scratch', r.xml); lost = w.getTopBlocks(false).filter((b) => b.outputConnection).length; x = CB.save(w); w.dispose(); CB.activate(ws); } catch (er) { return UI.toast(er.message || '這個 Scratch 檔讀不進來', 'bad'); }
        if (CB.count(ws) && !await UI.confirm(`要用「${f.name}」取代現在的積木嗎？`, '取代')) return;
        if (B.style !== 'scratch') { if (!o.switchStyle) return UI.toast('這一份是 Blockly 版，不能放 Scratch 檔', 'bad'); o.switchStyle('scratch', x); } else B.setXml(x);
        const warn = [...r.warn, ...(lost ? [`有 ${lost} 塊積木在網頁平台接不回原來的空格，散落在旁邊了。例如「第幾個字」不能直接拿來加減，要先存進變數再算。`] : [])];
        return void UI.modal('Scratch 檔打開了', h`${warn.length ? h`<p><b>請檢查這些地方：</b></p><ul>${warn.map((y) => h`<li>${y}</li>`)}</ul>` : ''}<p>在這裡，每次「詢問」會拿到<b>一筆</b>資料。如果你的程式是一次讀一整行、再自己拆開，要改成一筆一筆讀，答案才會對。</p><p class="muted">最後要用「說出」把答案說出來。</p>`, { foot: h`<button class="btn primary" data-x>知道了</button>` });
      }
      const text = await f.text();
      if (f.size > 1500000 || !/^\s*(<\?xml[^>]*>\s*)?<xml/.test(text)) return UI.toast('這不是積木檔（.sb3 或 .xml）', 'bad');
      const st = CB.styleOf(text), body = text.replace(/^\s*<\?xml[^>]*>/, '');
      if (CB.count(ws) && !await UI.confirm(`要用「${f.name}」取代現在的積木嗎？`, '取代')) return;
      if (st !== B.style) { if (!o.switchStyle) return UI.toast(`這是 ${styleName(st)} 版的積木檔，跟目前的版本不同`, 'bad'); o.switchStyle(st, body); } else B.setXml(body);
    }
  });
  mount(o.style, o.xml); return B;
}
