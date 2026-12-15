/* 不同的解題方式：量測、逐步追蹤、比較；以及網頁版與桌面版 Scratch 的核對 */
'use strict';
const Ways = (() => {
  const tapeOf = (t) => { const a = Judge.split(t.s); return t.n == null ? a : a.slice(0, t.n); };
  const use = (style, xml, fn) => { const ws = CB.headless(style, xml); try { return fn(ws); } finally { ws.dispose(); } };
  const biggest = (tests) => tests.reduce((a, b) => tapeOf(b).join().length > tapeOf(a).join().length ? b : a, tests[0]);

  /** 用了幾塊積木、幾個變數、跑最大的一組測資要執行幾個步驟 */
  async function measure(style, xml, tests) {
    const m = use(style, xml, (ws) => ({ blocks: CB.count(ws), vars: ws.getAllVariables().filter((v) => v.type !== 'NS' && v.type !== 'Boolean' && ws.getVariableUsesById(v.getId()).length).length, code: CB.code(ws, true) }));
    const tape = tapeOf(biggest(tests)), code = 'var __n=0;function __c(){__n++}\n' + m.code.replace(/await __hl\(/g, '__c(').replace(/, __vars\(\)\);/g, ');') + '\n__print("步"+__n);';
    const r = await Judge.run(code, { tape, inputs: tape.length }).promise, p = (r.prints || []).filter((x) => /^步\d+$/.test(x)).pop();
    return { blocks: m.blocks, vars: m.vars, steps: p ? +p.slice(1) : null };
  }

  /** 用一組測資真的跑一次，記下每一步讓哪些變數改變 */
  async function trace(style, xml, test, max = 30) {
    const ws = CB.headless(style, xml), rows = [], tape = tapeOf(test); let cur = null, old = {}, more = false, job = null;
    const close = (vars) => { if (!cur) return; cur.ch = Object.entries(vars || {}).filter(([k, v]) => old[k] !== v && v !== '（還沒設定）'); old = vars || old; if (cur.ch.length || cur.io.length) rows.push(cur); cur = null; };
    try {
      const code = CB.code(ws, true) + '\nawait __hl("", __vars());';
      job = Judge.run(code, { tape, inputs: tape.length, live: true, on: (m) => {
        if (more) return;
        if (m.type === 'hl') { close(m.vars); if (rows.length >= 600) { more = true; job && job.stop(); return; } if (m.id && !/^javascript_start/.test((ws.getBlockById(m.id) || {}).type)) cur = { id: m.id, io: [], ch: [] }; else old = m.vars; }
        if (m.type === 'io' && cur) cur.io.push(m.io);
      } });
      await job.promise; const out = [];
      for (const r of rows) { // 「詢問」和接著存起來的那一步合成一列；同一塊積木連續做，也合成一列
        const a = out[out.length - 1];
        if (a && a.io.length && !a.ch.length && a.io.every((x) => x[0] === 'in') && r.ch.length) { r.io = [...a.io, ...r.io]; out.pop(); }
        const b = out[out.length - 1]; if (b && b.id === r.id) { b.io.push(...r.io); b.ch = r.ch; } else out.push(r);
      }
      return { rows: out.slice(0, max).map((r) => ({ ...r, label: CB.label(ws, r.id), says: ['in', 'out'].map((k) => [k, r.io.filter((x) => x[0] === k).map((x) => x[1] === '' ? '空白' : x[1])]).filter((x) => x[1].length) })), more: more || out.length > max };
    } finally { ws.dispose(); }
  }

  /** 同一份積木存成 .sb3 後，用桌面版 Scratch 的規則跑全部測資 */
  async function desk(xml, tests) {
    const ir = use('scratch', xml, SB3.toIR), R = await Judge.all(SB3.simulate(ir), tests), i = R.findIndex((v) => !v.ok);
    if (i < 0) return { ok: true, notes: ir.notes };
    const v = R[i], all = v.inputs.join('') + v.want.join(''), letters = /[a-z]/.test(all) && /[A-Z]/.test(all), neg = v.inputs.some((x) => +x < 0);
    const why = v.error ? '桌面版沒有順利跑完。' : letters ? '桌面版比較文字時不分大小寫，A 和 a 會被當成一樣。' : neg && /math_modulo/.test(xml) ? '負數取餘數的規則不同：桌面版的餘數一定和除數同號，例如 −1 除以 12 的餘數是 11。' : '常見原因是大小寫、負數的餘數，或把空白當成數字來算。';
    return { ok: false, i, why, got: v.outs, want: v.want, notes: ir.notes };
  }

  const steps = (t) => t.split(/\s*→\s*(?=[①-⑳])/); // 「① … → ② …」拆成一行一步
  function story(p) {
    const th = (p.guide.think || []).filter((x) => Array.isArray(x)), get = (re) => (th.find((x) => re.test(x[0])) || [])[1];
    const line = (re) => { const i = p.body.search(re); if (i < 0) return ''; return p.body.slice(i).replace(re, '').split(/\n\s*\n|\n(?=輸出說明|輸出格式|範例)/)[0].trim(); };
    const a = line(/輸入說明\s*[：:]/), b = line(/輸出說明\s*[：:]/), t0 = p.tests[0], n = t0 ? tapeOf(t0).length : 0, m = t0 ? Judge.split(t0.s).slice(n) : [], few = (x) => x.slice(0, 12).join('、') + (x.length > 12 ? '…' : '');
    const li = (x) => x.split('\n').map((y, k) => h`${k ? raw('<br>') : ''}${y}`), plan = get(/演算法/);
    return [
      ['讀懂題目', h`<p><b>會拿到</b>　${a ? li(a) : t0 ? `${n} 筆資料。以第一組測資來說是：${few(tapeOf(t0))}` : ''}</p><p><b>要回答</b>　${b ? li(b) : m.length ? `${m.length} 個答案：${few(m)}` : ''}</p>`],
      get(/拆解/) && ['拆成小問題', h`<p>${get(/拆解/)}</p>`], get(/模式/) && ['看出像哪一種題目', h`<p>${get(/模式/)}</p>`], get(/抽象/) && ['決定要記住什麼', h`<p>${get(/抽象/)}</p>`],
      plan && ['排出步驟', h`<ul class="plan">${steps(plan).map((x) => h`<li>${x}</li>`)}</ul>`], (p.guide.note || []).length && ['動手前先注意', formatGuide(p.guide.note)],
    ].filter(Boolean);
  }

  /** 畫出「解題脈絡」和「不同的解題方式」。o: {p, items, bench, mine, teacher, putIn, reload} */
  function render(el, o) {
    const { p, items, bench } = o, g = p.guide; let k = Math.max(0, items.findIndex((w) => w.id === o.pick)), M = {};
    const styleOf = (w) => w[bench.style] ? bench.style : w.scratch ? 'scratch' : 'blockly', many = items.length > 1;
    el.innerHTML = h`<section class="story"><h3>解題脈絡</h3><ol>${story(p).map(([t, x]) => h`<li><b>${t}</b>${x}</li>`)}</ol></section>
      ${items.length ? h`<section class="ways"><h3>${many ? `${items.length} 種解題方式` : '參考解法'}</h3>${many ? h`<div class="wtabs" role="tablist">${items.map((w, i) => h`<button role="tab" data-w="${i}">${w.name}</button>`)}</div>` : ''}<div class="way"></div>
        ${many || o.mine ? h`<h4>比一比</h4><table class="grid cmpw"><thead><tr><th>解法</th><th>積木</th><th>變數</th><th>步驟</th></tr></thead><tbody></tbody></table><p class="muted sm">步驟是跑資料最多的那組測資時，總共執行幾塊積木。數字小不一定比較好，看得懂、不容易寫錯也很重要。</p>` : ''}</section>` : ''}`.s;
    const box = $('.way', el), tb = $('.cmpw tbody', el);
    const drawCmp = () => { if (tb) tb.innerHTML = [...items, ...(o.mine ? [Object.assign({ name: '你的寫法', me: 1 }, o.mine)] : [])].map((w, i) => { const m = M[i]; return h`<tr class="${w.me ? 'me' : ''}" ${i === k && !w.me ? raw('aria-current="true"') : ''}><td>${w.name}</td><td>${m ? m.blocks : '…'}</td><td>${m ? m.vars : '…'}</td><td>${m ? m.steps == null ? '—' : m.steps.toLocaleString() : '…'}</td></tr>`.s; }).join(''); };
    (async () => { if (!tb) return; for (const [i, w] of [...items, ...(o.mine ? [o.mine] : [])].entries()) { const st = w.xml ? w.style : styleOf(w); try { M[i] = await measure(st, w.xml || w[st], p.tests); } catch (e) { M[i] = { blocks: '—', vars: '—', steps: null }; } if (!el.isConnected) return; drawCmp(); } })();

    function draw() {
      const w = items[k]; if (!w) return; const st = styleOf(w), xml = w[st]; $$('[data-w]', el).forEach((b, i) => b.setAttribute('aria-selected', i === k)); drawCmp();
      box.innerHTML = h`${w.idea ? h`<p class="idea"><b>怎麼想到的</b>${w.idea}</p>` : ''}${w.fit ? h`<p class="fit"><b>什麼時候用</b>${w.fit}</p>` : ''}${w.author ? h`<p class="muted sm">由${w.author}提供</p>` : ''}
        <div class="pic"></div><p class="acts"><button class="btn sm" data-k="big">放大看</button><button class="btn sm" data-k="put">放進我的工作區</button>${w.scratch ? h`<button class="btn sm" data-k="sb3">下載 .sb3</button>` : ''}</p><p class="dk muted sm" aria-live="polite"></p>
        ${w.scratch ? h`<details data-d="outline"><summary>用文字看整個流程</summary><div></div></details>` : ''}<details data-d="trace"><summary>用第一組測資走一遍</summary><div></div></details>
        ${!k && !w.author && g.parts ? h`<details><summary>逐段解說</summary><div>${formatGuide(g.parts)}</div></details>` : ''}${!k && !w.author && g.trace ? h`<details><summary>其他測資的結果</summary><div>${formatGuide(g.trace)}</div></details>` : ''}
        ${o.teacher ? h`<p class="acts"><button class="btn sm" data-k="edit">改說明</button><button class="btn sm" data-k="swap">換成我現在的積木</button><button class="btn sm danger" data-k="del">刪除</button></p>` : ''}`.s;
      CB.picture($('.pic', box), xml, { maxH: 900 }); CB.activate(bench.ws);
      if (w.scratch) (w.dk || (w.dk = desk(w.scratch, p.tests))).then((r) => { const d = $('.dk', box); if (d && items[k] === w) d.textContent = r.ok ? '這份積木在網頁和桌面版 Scratch 都會得到正確答案。' : '這份積木在桌面版 Scratch 會得到不同的答案：' + r.why; CB.activate(bench.ws); }, () => {});
    }
    on(el, 'click', '[data-w]', (e, t) => { k = +t.dataset.w; draw(); });
    on(el, 'click', '[data-k]', (e, t) => busy(t, async () => {
      const w = items[k], st = styleOf(w), a = t.dataset.k;
      if (a === 'big') showBlocks(w.name, w[st]);
      if (a === 'put' && await o.putIn(st, w[st])) UI.toast('放進工作區了，可以按「慢慢跑」看它怎麼執行');
      if (a === 'sb3') saveSb3(w.scratch, `${p.title}（${w.name}）`);
      if (a === 'edit') { const r = await UI.form('改這個解法的說明', fields(w), '儲存'); if (r) { await api('PUT', `problems/${p.id}/solution`, { id: w.id, ...r }); o.reload(w.id); } }
      if (a === 'swap') { const x = await o.passed(); if (x && await UI.confirm(`會用你現在的 ${styleName(x.style)} 積木取代「${w.name}」的 ${styleName(x.style)} 版，要繼續嗎？`, '取代')) { await api('PUT', `problems/${p.id}/solution`, { id: w.id, style: x.style, xml: x.xml }); o.reload(w.id); } }
      if (a === 'del' && await UI.confirm(`要刪除「${w.name}」嗎？刪除後沒辦法復原。`, '刪除', true)) { await api('DELETE', `problems/${p.id}/solution/${w.id}`); p.ways--; o.reload(); }
    }));
    el.addEventListener('toggle', async (e) => {
      const d = e.target, to = $('div', d), w = items[k]; if (!d.open || !d.dataset.d || to.innerHTML) return;
      if (d.dataset.d === 'outline') { to.innerHTML = h`<ol class="lines">${use('scratch', w.scratch, (ws) => SB3.outline(SB3.toIR(ws))).map((x) => h`<li class="k-${x.k}" style="margin-left:${x.d * 1.15}em">${x.t}</li>`)}</ol>`.s; CB.activate(bench.ws); return; }
      to.innerHTML = '<p class="muted">執行中…</p>'; const st = styleOf(w), t = await trace(st, w[st], p.tests[0]); CB.activate(bench.ws);
      to.innerHTML = h`<p class="muted sm">輸入是 ${tapeOf(p.tests[0]).slice(0, 14).join('、')}${tapeOf(p.tests[0]).length > 14 ? '…' : ''}</p><table class="grid tr"><thead><tr><th>執行的積木</th><th>發生了什麼</th></tr></thead><tbody>${t.rows.map((r) => h`<tr><td>${r.label}</td><td>${r.says.map(([a, v]) => h`<span class="t-${a}">${a === 'in' ? '讀到' : '說出'} <b>${v.slice(0, 30).join('、')}${v.length > 30 ? '…' : ''}</b></span>`)}${r.ch.map(([n, v]) => h`<span>${n} → <b>${v === '' ? '空白' : v}</b></span>`)}</td></tr>`)}</tbody></table>${t.more ? h`<p class="muted sm">後面還有很多步。按「放進我的工作區」，再用「慢慢跑」看完。</p>` : ''}`.s;
    }, true);
    draw();
  }
  const fields = (w = {}) => [{ k: 'name', label: '解法名稱', value: w.name || '', required: 1, ph: '例如：先排序再找' }, { k: 'idea', label: '怎麼想到的', type: 'textarea', rows: 4, value: w.idea || '', ph: '用學生聽得懂的話，說明為什麼可以這樣做' }, { k: 'fit', label: '什麼時候用', type: 'textarea', rows: 2, value: w.fit || '' }];

  function saveSb3(xml, title) {
    const r = use('scratch', xml, (ws) => SB3.pack(ws, title)); download(title.replace(/[\\/:*?"<>|]/g, '_') + '.sb3', r.bytes, 'application/x.scratch.sb3');
    UI.modal('已經存成 Scratch 檔', h`<ol class="how"><li>打開桌面版 Scratch（或 scratch.mit.edu），選「檔案」→「從你的電腦挑選」。</li><li>按綠旗。程式每次詢問，就輸入<b>一筆</b>資料，再按 Enter。</li><li>答案會一個一個出現在舞台上的「輸出」清單。</li></ol><p class="muted">網頁的「說出」在檔案裡會變成「加到輸出清單」，因為桌面版的「說出」只看得到最後一個答案。</p>${r.notes.length ? h`<p><b>這份檔案另外調整了：</b></p><ul>${r.notes.map((x) => h`<li>${x}</li>`)}</ul>` : ''}`, { foot: h`<button class="btn primary" data-x>知道了</button>` });
  }
  return { measure, trace, desk, render, saveSb3, fields };
})();
