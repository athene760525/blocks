/* 學生自學版：成績卡、延伸學習、我的紀錄 */
'use strict';
const Extra = (() => {
  /* 沒有專屬延伸題的題目，依主題給改題挑戰 */
  const MORE = {
    1: ['把公式「反過來」：已知最後的答案，寫程式算出其中一個輸入。', '改成一次處理 N 組資料：先讀 N，再把每一組的答案依序輸出。', '如果輸入是小數，答案要四捨五入到整數，積木要改哪裡？'],
    2: ['把題目裡的單位換一種（例如一盒 6 個改成一盒 N 個，N 由輸入決定）。', '反過來算：給你商和餘數，算出原來的數。', '再多一層單位（例如秒 → 分 → 時 → 天），用迴圈或清單處理每一層。'],
    3: ['把區間的分界點改成由輸入決定，而不是寫死在積木裡。', '改成讀入 N 筆資料，最後輸出每一個區間各有幾筆。', '故意把「以上」改成「超過」，找出哪一組輸入會讓兩個版本的答案不同。'],
    4: ['把所有「且」換成巢狀的「如果」，答案要完全一樣。', '把條件整個反過來，用「不成立」寫一次，看看「且」和「或」怎麼互換。', '再加一條例外規則（例如遇到特定情況時一律不通過），想想它要放在最前面還是最後面。'],
    5: ['原本先告訴你有幾筆；改成「一直讀，讀到 0 才停」，迴圈要換成哪一種？', '同一個迴圈裡，除了原本的答案，再多算一個平均值。', '只累計符合條件的資料（例如只算偶數），並且處理「一筆都沒有」的情況。'],
    6: ['除了最大（小）值，再輸出它是第幾筆；平手時輸出最後一筆，積木要改哪裡？', '同一個迴圈裡，再找出「第二大」的值。', '不用清單，只用變數記住目前的答案，能不能做出來？'],
    7: ['改成輸出「每一步」的狀態，不只輸出最後結果。', '反過來問：要經過幾步，才會第一次達到某個數值？', '把步數改成非常大（例如 100000 步），觀察數字有沒有重複的週期，能不能少跑一些步驟？'],
    8: ['把檢查範圍縮小到「平方根」為止，再比較執行步驟少了多少。', '從判斷「一個數」改成找出 1～N 之間所有符合的數。', '把主要的判斷做成一個函式，讓別的題目也能拿來用。'],
    9: ['輸出結果時同時列出「原本是第幾筆」，搬動資料時要怎麼一起搬？', '出現一樣的資料時只留一份，再做原本的統計。', '改成由大到小輸出；想想有沒有辦法只改一個積木就完成。'],
    10: ['大寫、小寫要當成一樣，程式要怎麼改？', '寫出「反過來」的程式：把處理後的結果還原成原本的文字。想想有沒有還原不了的情況。', '如果文字裡混了空白或數字，要怎麼跳過不處理？'],
    11: ['除了輸出最好的結果，再輸出「是怎麼選的」。', '把資料量變成 10 倍，比較不同解法的執行步驟差多少。', '找一組輸入，讓「每次都選眼前最好的」得到錯誤的答案；如果找不到，想想為什麼。'],
    12: ['除了答案，再把經過的路線依序輸出。', '拿掉其中一條連線，答案會怎麼變？寫程式找出「拿掉後影響最大」的那一條。', '如果圖不相連（有些點走不到），你的程式會輸出什麼？應該輸出什麼？'],
  };
  const near = (p, f) => S.bank.problems.filter((x) => x.id !== p.id && x.grp !== '延伸練習' && x.topic === p.topic && (x.level === p.level || x.level === '共同' || p.level === '共同') && f(x)).sort((a, b) => (stat(a.id) === 'ok') - (stat(b.id) === 'ok') || Math.abs(a.id - p.id) - Math.abs(b.id - p.id));
  const link = (x, why) => h`<li><a href="#/p/${x.id}">${mark(x.id)}<b>${x.title}</b>${starsOf(x.stars)}<small>${why}</small></a></li>`;
  const inputs = (t) => { const a = Judge.split(t.s); return t.n == null ? a : a.slice(0, t.n); };

  /** 延伸學習分頁 */
  async function draw(el, { p, bench }) {
    const done = stat(p.id) === 'ok', all = (p.guide.discuss || []).filter((x) => typeof x === 'string').map((x) => x.replace(/^\d+\.\s*/, ''));
    const change = all.filter((x) => /(如果|若).*(改|加|變)|怎麼(修改|改)|要加什麼|改哪裡/.test(x)), think = all.filter((x) => !change.includes(x) && /[？?]$/.test(x));
    const isExt = p.grp === '延伸練習', ext = S.bank.problems.filter((x) => x.grp === '延伸練習' && x.topic === p.topic && x.id !== p.id);
    const own = change.length > 0, todo = isExt ? [] : own ? change : MORE[topicNo(p.topic)] || [], made = (x) => ext.find((e) => e.skill === x);
    const up = near(p, (x) => x.stars > p.stars).sort((a, b) => a.stars - b.stars)[0], same = near(p, (x) => x.stars === p.stars && x.set_name !== p.set_name)[0], race = p.grp === '基礎題' ? near(p, (x) => x.grp !== '基礎題' && x !== up && x !== same)[0] : null;
    el.innerHTML = h`<div class="prose ext">${done ? '' : h`<p class="note-bar">先把原本的題目做到全部通過，再來挑戰這裡會比較順。</p>`}
      ${isExt ? h`<h3>這一題在練什麼</h3><p>${p.guide.from || ''}</p><p class="muted">做完後，回到同主題的比賽題，想想哪一題也能這樣改。</p>` : ''}
      ${ext.length ? h`<h3>${isExt ? '同主題的其他延伸練習' : '動手練習（會自動評分）'}</h3>${isExt ? '' : h`<p class="muted">把「${topicName(p.topic)}」常見的變化做成了真的題目，一樣按「評分」拿分數。</p>`}<ul class="nexts">${ext.map((x) => link(x, x.skill))}</ul>` : ''}
      ${todo.length ? h`<h3>改一改題目</h3><p class="muted">${own ? '選一個改法，動手把程式改出來。' : `這些是「${topicName(p.topic)}」常見的變化，選一個套用到這一題。`}改過的題目沒有標準答案，請用手算檢查。</p><ol>${todo.map((x) => { const e = made(x); return h`<li>${x}${e ? h` <a href="#/p/${e.id}">→ 練習題「${e.title}」</a>` : ''}</li>`; })}</ol>` : ''}
      ${think.length ? h`<h3>想一想</h3><ul>${think.map((x) => h`<li>${x}</li>`)}</ul>` : ''}
      ${p.ways > 1 ? h`<h3>換一種方法</h3><p>這一題有 ${p.ways} 種解法。${p.can_solution ? h`到<button class="linkbtn" data-go="ans">解說</button>看看你沒用過的那一種，再自己重拼一次。` : '通過後可以在「解說」看到，再用另一種方法重拼一次。'}</p>` : ''}
      ${p.ways ? h`<h3>自己出測資</h3>${done ? h`<p class="muted">想一組會讓程式出錯的輸入：最小、最大、平手、只有一筆。一行一個，照題目的順序，而且要符合題目規定的範圍。</p><textarea rows="5" aria-label="我的測資" spellcheck="false">${inputs(p.tests[0]).join('\n')}</textarea><p><button class="btn sm" data-try>${icon('play')}和參考解法比一比</button></p><div class="tryout" aria-live="polite"></div>` : h`<p class="muted">通過全部測資後打開。你可以自己想輸入，和參考解法比答案。</p>`}` : ''}
      ${up || same || race ? h`<h3>接著做</h3><ul class="nexts">${up ? link(up, '同主題，再難一點') : ''}${same ? link(same, '一樣難，換個情境') : ''}${race ? link(race, '同主題的比賽題') : ''}</ul>` : ''}</div>`.s;
    const b = $('[data-try]', el); if (b) b.onclick = () => busy(b, () => compare(p, bench, $('textarea', el).value, $('.tryout', el)));
  }
  /** 用學生自己想的輸入，同時跑他的積木和參考解法 */
  async function compare(p, bench, text, box) {
    const w = CB.precheck(bench.ws); if (w) return UI.toast(w, 'bad');
    const v = text.replace(/\r/g, '').replace(/\n+$/, ''), tape = v === '' ? [] : v.split('\n').map((x) => x.trim()); if (tape.length > 5000) return UI.toast('資料太多了', 'bad');
    const ref = (await api('GET', `problems/${p.id}/solution`)).items[0], st = ref.scratch ? 'scratch' : 'blockly';
    let mine, his; try { mine = CB.code(bench.ws); } catch (e) { return UI.toast('有積木沒有接好，檢查一下有沒有空格', 'bad'); }
    const ws = CB.headless(st, ref[st]); try { his = CB.code(ws); } finally { ws.dispose(); CB.activate(bench.ws); }
    const exec = (c) => Judge.run(c, { tape, inputs: tape.length }).promise, A = await exec(mine), R = await exec(his);
    const outs = (r) => r.log.filter((x) => x[0] === 'out').map((x) => x[1]), n = R.log.filter((x) => x[0] === 'in').length, a = outs(A), r = outs(R), ok = !A.error && a.join(';').trimEnd() === r.join(';').trimEnd();
    if (R.error || n !== tape.length || r.some((x) => /NaN|undefined/.test(x))) {
      box.innerHTML = h`<div class="vd no"><p class="why">這組輸入的筆數或內容不對：參考解法${R.error ? '跑不完' : n !== tape.length ? `會讀 ${n} 筆，你給了 ${tape.length} 筆` : '算不出合理的答案'}。對照題目的輸入說明再試一次。</p></div>`.s; return;
    }
    box.innerHTML = h`<div class="vd ${ok ? 'ok' : 'no'}"><p class="why">${ok ? '兩邊一樣。再想一組更刁鑽的！' : A.error ? '你的程式在這組輸入停不下來或出錯了。' : '兩邊不一樣！你找到一組值得研究的測資。'}</p><p>你的輸出：<b>${a.slice(0, 40).join('、') || '沒有輸出'}</b></p><p>參考解法：<b>${r.slice(0, 40).join('、') || '沒有輸出'}</b></p></div>`.s;
  }

  const day = (t) => { const d = new Date(t * 1000), z = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}/${z(d.getMonth() + 1)}/${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; };
  const peeked = (id, at) => Local.state.peek[id] && Local.state.peek[id] <= at ? '通過前看過' : '通過前沒看';
  const foot = () => h`<span class="muted grow">按 Win＋Shift＋S 截圖，再交到 Classroom</span><button class="btn" data-x>關閉</button>`;
  async function askName(force) {
    if (S.me.name && !force) return true;
    const r = await UI.form('你的座號或暱稱', [{ k: 'n', label: '會顯示在成績卡上', value: S.me.name, required: 1, ph: '例如：12 號、小明' }], '好了', '只存在這台電腦，不會傳出去。'); if (!r || !r.n.trim()) return false;
    Local.setName(r.n); await refreshMe(); return true;
  }
  /** 一組錯的測資，找出第一個不一樣的地方 */
  function example(v, i) {
    const e = { t: i, inp: (v.inputs || []).slice(0, 8), more: (v.inputs || []).length > 8 };
    if (v.skipped || v.error || !v.outs) return e;
    const k = Math.max(0, [...Array(Math.max(v.outs.length, v.want.length)).keys()].findIndex((j) => v.outs[j] !== v.want[j]));
    return { ...e, k, got: v.outs[k], want: v.want[k] };
  }
  const q = (s) => `「${s === '' ? '空白' : s}」`;
  const exText = (e) => e.k == null ? '' : e.got == null ? `第 ${e.k + 1} 個輸出你沒有印出來，應該是${q(e.want)}。` : e.want == null ? `你多印了第 ${e.k + 1} 個輸出${q(e.got)}，正確答案到這裡就結束了。` : `第 ${e.k + 1} 個輸出你印的是${q(e.got)}，正確是${q(e.want)}。`;
  /** 評分後整理批改報告：錯在哪裡、還差什麼才能 100 分 */
  function keep(p, r) {
    const R = r.results, g = new Map(), bad = R.map((v, i) => [v, i + 1]).filter(([v]) => !v.ok), tips = [];
    for (const [v, i] of bad) { const w = v.why || '答案不一樣。', k = w.replace(/\d+/g, '#'); if (!g.has(k)) g.set(k, { why: w, ts: [] }); const x = g.get(k); if (x.why !== w) x.like = 1; x.ts.push(v.note ? `${i}（${v.note}）` : String(i)); if (!x.ex) x.ex = example(v, i); } // 同一類的錯誤放在一起
    if (bad.length) {
      const real = R.filter((v) => !v.skipped && !v.error), o = real.map((v) => v.outs.join(';'));
      if (!R[0].ok) tips.push('範例（測資 1）還沒對。先在「自行測試」用題目裡的範例跑到對，再按評分。');
      else tips.push('範例對了，其他測資卻不對：程式可能只照著範例寫，或沒想到特殊情況。看看下面每一組在檢查什麼。');
      if (o.length > 1 && o[0] && o.every((x) => x === o[0]) && new Set(real.map((v) => v.want.join(';'))).size > 1) tips.push('每一組測資的輸出都一樣，可能把答案直接寫在積木裡，沒有用到輸入的值。');
      if (bad.some(([v]) => v.skipped)) tips.push('有一組停不下來，後面的測資都沒跑。先修好停不下來的問題。');
    }
    const s = Local.state.status[p.id] || {};
    Local.state.rep[p.id] = { passed: r.passed, total: r.total, at: Math.floor(Date.now() / 1000), n: s.n || 0, style: r.style, xml: r.passed < r.total ? r.xml : '', items: [...g.values()].map((x) => ({ why: x.like ? x.why + '其他組也是類似的問題。' : x.why, ts: x.ts, ex: x.ex })), tips };
    try { Local.save(); } catch (e) { /* 空間不足時只是沒存報告 */ }
  }
  /** 批改報告的內容（評分頁和成績卡共用） */
  function report(x, live) {
    if (!x || x.passed === x.total) return '';
    return h`<div class="rep"><p class="goal"><b>要拿 100 分：</b>${x.total} 組測資都要對，還差 ${x.total - x.passed} 組。下面是 <b>${x.items.length} 個要修的地方</b>，從第 1 個開始改。</p>
      ${x.tips.length ? h`<ul class="tips">${x.tips.map((t) => h`<li>${t}</li>`)}</ul>` : ''}
      <ol class="probs">${x.items.map((it) => h`<li><b>${it.why}</b><small>出現在測資 ${it.ts.join('、')}</small>
        ${it.ex && it.ex.k != null ? h`<p class="ex">例如測資 ${it.ex.t}：輸入 ${it.ex.inp.length ? it.ex.inp.join('、') + (it.ex.more ? '…' : '') : '（沒有輸入）'}，${exText(it.ex)}</p>` : ''}
        ${live && it.ex ? h`<button class="linkbtn" data-x="see" data-r="${it.ex.t - 1}">看測資 ${it.ex.t} 的完整比對</button>` : ''}</li>`)}</ol></div>`;
  }
  /** 「我的筆記」分頁：解題思路、思考脈絡、遇到的問題點（存在 Local.state.note，跟著備份檔走） */
  const NOTE = [
    ['', '1. 解題思路', '題目要我做什麼？輸入是什麼、要輸出什麼？我打算用什麼方法？', 4],
    ['f', '2. 思考脈絡', '一步一步寫：先……再……最後……。用了哪些變數、清單、迴圈？為什麼？', 6],
    ['q', '3. 遇到的問題點', '哪一組測資錯了？我猜原因是什麼？試了哪些方法？最後怎麼解決？', 6],
  ];
  function notes(body, p, show) {
    const N = Local.state.note, x = Local.state.rep[p.id], bad = x && x.passed < x.total;
    body.innerHTML = h`<div class="prose mynote"><p class="muted">把想法寫下來，卡住時比較容易找到問題，也方便老師幫你。打字就會自動存在這台電腦。</p>
      ${bad ? h`<div class="nb-last"><p><b>上次評分 ${Math.floor(x.passed * 100 / x.total)} 分</b>（${day(x.at)}），還有這些問題：</p><ol>${x.items.map((it) => h`<li>${it.why}<small>測資 ${it.ts.join('、')}</small></li>`)}</ol>
        <button class="btn sm" data-add>把這些問題加進「遇到的問題點」</button></div>` : ''}
      ${NOTE.map(([k, t, ph, r]) => h`<label class="nb"><b>${t}</b><small>${ph}</small><textarea data-k="${k}" rows="${r}" maxlength="1000">${N[p.id + k] || ''}</textarea></label>`)}
      <p class="muted">「解題思路」會印在成績卡上，「遇到的問題點」會印在批改報告上，截圖交作業時老師就看得到。</p></div>`.s;
    const save = (k, v) => { N[p.id + k] = v; try { Local.save(); } catch (er) { UI.toast(er.message, 'bad'); } };
    $$('textarea', body).forEach((t) => { t.oninput = () => save(t.dataset.k, t.value); });
    const add = $('[data-add]', body);
    if (add) add.onclick = () => {
      const t = $('textarea[data-k="q"]', body);
      const s = `【${day(x.at)} 第 ${x.n} 次評分，${Math.floor(x.passed * 100 / x.total)} 分】\n${x.items.map((it) => `・${it.why}（測資 ${it.ts.join('、')}）${it.ex && it.ex.k != null ? `例如測資 ${it.ex.t}：${exText(it.ex)}` : ''}`).join('\n')}\n我覺得原因是：\n我試著這樣改：\n`;
      t.value = (t.value ? t.value.replace(/\s*$/, '\n\n') : '') + s; save('q', t.value); t.focus(); t.setSelectionRange(t.value.length, t.value.length); UI.toast('加進去了，接著寫下你的想法');
    };
  }
  /** 一題的成績卡：一個畫面就截得完 */
  async function card(p) {
    if (!await askName()) return;
    const s = Local.state.status[p.id], sub = Local.state.subs.find((x) => x.problem_id === p.id && x.passed === x.total); if (!s) return UI.toast('評分過才有成績卡', 'bad');
    if (!s.ok || !sub) return partial(p);
    let n = 0; if (sub.xml) { const ws = CB.headless(sub.style, sub.xml); n = CB.count(ws); ws.dispose(); }
    const m = UI.modal('成績卡', h`<div class="rcard">${stamp(p)}<div class="rc-h"><span class="rc-ok">${icon('check')}</span><div><b>${p.title}</b><small>${p.set_name}・${topicName(p.topic)}</small></div>${starsOf(p.stars)}</div>
      <dl><div><dt>姓名</dt><dd>${S.me.name}</dd></div><div><dt>分數</dt><dd>100 分（${sub.passed}／${sub.total} 組全對）</dd></div><div><dt>通過時間</dt><dd>${day(sub.created)}</dd></div><div><dt>第一次通過</dt><dd>第 ${s.try} 次評分</dd></div><div><dt>版本</dt><dd>${styleName(sub.style)}${n ? `・${n} 塊積木` : ''}</dd></div><div><dt>解說</dt><dd>${peeked(p.id, s.at)}</dd></div></dl>
      ${sub.xml ? h`<div class="pic"></div>` : ''}<label>我的解題思路（和「我的筆記」同一份，會一起截進圖裡）<textarea rows="3" maxlength="1000" placeholder="我用什麼方法？哪裡卡住、後來怎麼解決？">${Local.state.note[p.id] || ''}</textarea></label></div>`, { wide: 1, foot: foot() });
    if (sub.xml) CB.picture($('.pic', m.el), sub.xml, { maxH: 230 });
    $('textarea', m.el).oninput = (e) => { Local.state.note[p.id] = e.target.value; try { Local.save(); } catch (er) { UI.toast(er.message, 'bad'); } };
  }
  /** 還沒 100 分：最近一次評分的批改報告 */
  async function partial(p) {
    if (!await askName()) return; const s = Local.state.status[p.id] || {};
    const x = Local.state.rep[p.id], k = p.id + 'q'; if (!x || x.passed === x.total) return UI.toast('再按一次評分，就會產生批改報告', 'bad');
    const m = UI.modal('批改報告', h`<div class="rcard">${stamp(p)}<div class="rc-h"><span class="rc-ok no">${Math.floor(x.passed * 100 / x.total)}</span><div><b>${p.title}</b><small>${p.set_name}・${topicName(p.topic)}</small></div>${starsOf(p.stars)}</div>
      <dl><div><dt>姓名</dt><dd>${S.me.name}</dd></div><div><dt>這次分數</dt><dd>${Math.floor(x.passed * 100 / x.total)} 分（${x.passed}／${x.total} 組）</dd></div><div><dt>評分時間</dt><dd>${day(x.at)}</dd></div><div><dt>評分次數</dt><dd>第 ${x.n} 次</dd></div><div><dt>最高分</dt><dd>${s.best || 0} 分</dd></div><div><dt>版本</dt><dd>${styleName(x.style)}</dd></div></dl>
      ${report(x)}${x.xml ? h`<div class="pic"></div>` : ''}<label>遇到的問題點（和「我的筆記」同一份，會一起截進圖裡）<textarea rows="3" maxlength="1000" placeholder="我試過什麼？想問老師什麼？">${Local.state.note[k] || ''}</textarea></label></div>`, { wide: 1, foot: foot() });
    if (x.xml) CB.picture($('.pic', m.el), x.xml, { maxH: 170 });
    $('textarea', m.el).oninput = (e) => { Local.state.note[k] = e.target.value; try { Local.save(); } catch (er) { UI.toast(er.message, 'bad'); } };
  }
  /** 截圖上方的戳記：截圖當下的年月日、星期、時間和題目，不必靠檔名辨認 */
  const stamp = (p) => { const d = new Date(), z = (x) => String(x).padStart(2, '0'); return h`<div class="stamp"><span>${d.getFullYear()}/${z(d.getMonth() + 1)}/${z(d.getDate())}（${'日一二三四五六'[d.getDay()]}）${z(d.getHours())}:${z(d.getMinutes())}</span><b>${p.title}</b><span>${S.me.name || ''}</span></div>`; };
  /** 一題的三段筆記（唯讀，給截圖和學習記錄用） */
  const noteView = (id, empty) => h`<div class="nview">${NOTE.map(([k, t]) => { const v = (Local.state.note[id + k] || '').trim(); return v || empty ? h`<section><b>${t}</b>${v ? h`<p>${v}</p>` : h`<p class="muted">（還沒寫）</p>`}</section>` : ''; })}</div>`;
  const hasNote = (id) => NOTE.some(([k]) => (Local.state.note[id + k] || '').trim());
  /** 今天的成果：一題一頁，每頁有評分、積木和筆記，一頁截一張圖 */
  async function today() {
    if (!await askName()) return; const d0 = new Date(); d0.setHours(0, 0, 0, 0); const T = d0 / 1000, ST = Local.state.status;
    const ok = Object.entries(ST).filter(([i, s]) => s.ok && s.at >= T && S.byId[i]).sort((a, b) => a[1].at - b[1].at);
    const tr = Object.entries(ST).filter(([i, s]) => !s.ok && s.t >= T && S.byId[i]).sort((a, b) => a[1].t - b[1].t);
    const list = [...ok, ...tr];
    if (!list.length) return UI.modal('今天的成果', h`<p class="muted">今天還沒有評分過的題目。做完一題按「評分」，這裡就會出現。</p>`, { foot: h`<button class="btn" data-x>關閉</button>` });
    let k = 0;
    const m = UI.modal('今天的成果', h`<div class="tday"></div>`, { wide: 1, foot: h`<span class="muted grow">一頁截一張圖：按 Win＋Shift＋S</span><button class="btn" data-go="-1">上一題</button><button class="btn primary" data-go="1">下一題</button><button class="btn" data-x>關閉</button>` });
    const draw = () => {
      const [i, s] = list[k], p = S.byId[i], pass = !!s.ok, x = Local.state.rep[i];
      const sub = pass ? Local.state.subs.find((v) => v.problem_id === +i && v.passed === v.total && v.xml) : null, xml = pass ? sub && sub.xml : x && x.xml;
      const score = pass ? 100 : s.best || 0;
      $('.tday', m.el).innerHTML = h`<div class="rcard">${stamp(p)}
        <div class="td-top"><span>今天的成果：通過 ${ok.length} 題・練習中 ${tr.length} 題</span><span class="pg">第 ${k + 1}／${list.length} 題</span></div>
        <div class="rc-h"><span class="rc-ok ${pass ? '' : 'no'}">${pass ? icon('check') : score}</span><div><b>${p.title}</b><small>${p.set_name}・${topicName(p.topic)}</small></div>${starsOf(p.stars)}</div>
        <dl><div><dt>分數</dt><dd>${score} 分${x && !pass ? `（${x.passed}／${x.total} 組）` : pass ? '（全部測資都對）' : ''}</dd></div><div><dt>${pass ? '通過時間' : '最近評分'}</dt><dd>${day(pass ? s.at : s.t).slice(11)}</dd></div><div><dt>評分次數</dt><dd>${s.n || 0} 次${pass ? `（第 ${s.try} 次通過）` : ''}</dd></div><div><dt>解說</dt><dd>${pass ? peeked(i, s.at) : '還不能看'}</dd></div></dl>
        ${!pass && x && x.items.length ? h`<div class="td-bad"><b>還沒對的地方</b><ol>${x.items.map((it) => h`<li>${it.why}<small>測資 ${it.ts.join('、')}</small>${it.ex && it.ex.k != null ? h`<br><span class="ex">例如測資 ${it.ex.t}：${exText(it.ex)}</span>` : ''}</li>`)}</ol></div>` : ''}
        <div class="td-two"><div class="td-blk"><b>我的積木${xml ? '' : '（沒有存到）'}</b>${xml ? h`<div class="pic"></div>` : ''}</div>${noteView(i, 1)}</div></div>`.s;
      if (xml) CB.picture($('.pic', m.el), xml, { maxH: 260 });
      $('[data-go="-1"]', m.el).disabled = k === 0; $('[data-go="1"]', m.el).disabled = k === list.length - 1;
    };
    on(m.el, 'click', '[data-go]', (e, t) => { k = Math.max(0, Math.min(list.length - 1, k + +t.dataset.go)); draw(); });
    draw();
  }

  Views.me = async (el) => {
    await loadBank(true); const st = Object.entries(S.bank.status).filter(([i]) => S.byId[i]), ok = st.filter(([, x]) => x.ok).sort((a, b) => b[1].at - a[1].at), tr = st.filter(([, x]) => !x.ok).sort((a, b) => b[1].t - a[1].t);
    const notes_ = [...new Set(Object.keys(Local.state.note).map((k) => k.replace(/[a-z]$/, '')))].filter((i) => S.byId[i] && hasNote(i)).map((i) => [i, S.bank.status[i] || {}]).sort((a, b) => (b[1].t || 0) - (a[1].t || 0));
    el.innerHTML = h`<div class="page"><div class="h-row"><h1>我的學習記錄</h1><span class="acts"><button class="btn primary" id="td">今天的成果（截圖用）</button></span></div><p class="score"><b>${ok.length}</b> 題通過　<b>${tr.length}</b> 題練習中　<span class="muted">${S.me.name || '還沒填名字'}</span> <button class="linkbtn" id="nm">${S.me.name ? '改名字' : '填名字'}</button></p>
      ${ok.length ? h`<section><h2>通過的題目</h2><ul class="rows">${ok.slice(0, 60).map(([i, x]) => h`<li><div><span class="pill ok">通過</span><b><a href="#/p/${i}">${S.byId[i].title}</a></b><span>${topicName(S.byId[i].topic)}</span><small>${ago(x.at)}</small><button class="btn sm" data-card="${i}">成績卡</button></div></li>`)}</ul></section>` : empty('還沒有通過的題目。', h`<a class="btn primary" href="#/">開始第一題</a>`)}
      ${tr.length ? h`<section><h2>還沒解開的題目</h2><ul class="rows">${tr.slice(0, 20).map(([i, x]) => h`<li><a href="#/p/${i}"><b>${S.byId[i].title}</b><span>最高 ${x.best || 0} 分・評分 ${x.n} 次</span><small>${ago(x.t)}</small></a><button class="btn sm" data-card="${i}">批改報告</button></li>`)}</ul></section>` : ''}
      ${notes_.length ? h`<section><h2>我的解題筆記</h2><p class="intro">每一題寫過的解題思路、思考脈絡和遇到的問題點，點題目名稱可以展開。</p>
        <div class="nlist">${notes_.map(([i, x]) => h`<details><summary><span class="pill ${x.ok ? 'ok' : 'no'}">${x.ok ? '通過' : `${x.best || 0} 分`}</span><b>${S.byId[i].title}</b><small>${topicName(S.byId[i].topic)}・評分 ${x.n || 0} 次</small><a class="btn sm" href="#/p/${i}?tab=note">繼續寫</a></summary>${noteView(i)}</details>`)}</div></section>` : ''}
      <section><h2>各主題進度</h2>${pathGrid(level())}</section>
      <section><h2>換電腦或備份</h2><p class="intro">紀錄只存在這台電腦的這個瀏覽器。清除瀏覽資料，或學校電腦重開還原後就會不見，所以下課前先存一份。</p><p><button class="btn" id="bk">存成備份檔</button> <button class="btn" id="rs">讀取備份檔</button></p></section></div>`.s;
    on($('.page', el), 'click', '[data-card]', (e, t) => busy(t, () => card(S.byId[t.dataset.card])));
    $('#td', el).onclick = () => busy(null, today); $('#nm', el).onclick = async () => { if (await askName(true)) Views.me(el); };
    $('#bk', el).onclick = () => download(`積木練習備份_${day(Date.now() / 1000).slice(0, 10).replace(/\//g, '-')}.json`, Local.backup(), 'application/json');
    $('#rs', el).onclick = () => busy(null, async () => { const f = await pickFile('.json'); if (f && await UI.confirm('這台電腦上原本的紀錄會被備份檔取代，要繼續嗎？', '讀取', true)) Local.restore(await f.text()); });
  };
  /* 首頁卡片左上角的小積木圖示 */
  const BLOCK = {
    sc: '<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M2 6a4 4 0 0 1 4-4h4l4 4h8l4-4h32a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H26l-4 4h-8l-4-4H6a4 4 0 0 1-4-4z"/></svg>',
    bl: '<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M12 2h48a2 2 0 0 1 2 2v32a2 2 0 0 1-2 2H12V26c-6 0-8-3-8-6s2-6 8-6z"/></svg>',
  };
  /* 首頁倒數：日期依「115學年度新北市市賽實施計畫」。換年度只要改這裡（main: 1 是大字倒數的那一項） */
  const EVENTS = [
    ['2026-12-30', '市賽報名截止（下午 5 點）'],
    ['2027-02-11', '開放比賽練習平台（暫定）'],
    ['2027-02-19', '新北市市賽', 1],
    ['2027-04-17', '全國決賽（臺師大）'],
  ];
  const days = (d) => Math.round((new Date(d + 'T00:00') - new Date(new Date().toDateString())) / 864e5);
  const countdown = () => {
    const left = EVENTS.filter(([d]) => days(d) >= 0);
    if (!left.length) return '';
    const big = left.find((e) => e[2]) || left[0], n = days(big[0]), md = (d) => { const [y, m, dd] = d.split('-').map(Number); return `${y - 1911}/${m}/${dd}`; }; // 民國年/月/日
    return h`<div class="countdown"><div class="cd-main"><span>距離 <b>${big[1]}</b>（${md(big[0])}）</span><strong>${n ? h`還有 <em data-n="${n}">${n}</em> 天` : '就是今天，加油！'}</strong></div>
      <ul>${left.filter((e) => e !== big).map(([d, t]) => h`<li><time>${md(d)}</time>${t}<small>${days(d) ? `${days(d)} 天後` : '今天'}</small></li>`)}</ul></div>`;
  };
  const home = async (el) => {
    await loadBank();
    const lv = level(), steps = Object.values(pathOf(lv)).flat(), P = S.bank.problems;
    const sets = new Set(P.filter((p) => isRace(p)).map((p) => p.set_name)).size, ok = P.filter((p) => stat(p.id) === 'ok').length;
    const CARDS = [
      ['#/path', '學習路徑', `${lv}組 ${steps.filter((p) => stat(p.pid) === 'ok').length}／${steps.length} 步`],
      ['#/bank', '練習題庫', `${P.length} 題`],
      ['#/exams', '模擬測驗', `${sets} 份比賽試卷`],
      ['#/me', '我的學習記錄', `已通過 ${ok} 題`],
      ['#/tips', '知識庫', '技巧・考試・積木差異'],
    ];
    const recent = Object.entries(S.bank.status).filter(([id, x]) => !x.ok && S.byId[id]).sort((a, b) => b[1].t - a[1].t)[0];
    el.innerHTML = h`<div class="page lvpick">${countdown()}
      <div class="pick-cards">${CARDS.map(([u, n, x], i) => h`<a class="pick-card c${i}" href="${u}">${raw(BLOCK[i % 2 ? 'bl' : 'sc'])}<b>${n}</b><small>${x}</small><span class="go" aria-hidden="true">→</span></a>`)}</div>
      ${recent ? h`<a class="note-bar" href="#/p/${recent[0]}">${icon('right')}<span>繼續上次的題目：${S.byId[recent[0]].title}</span></a>` : ''}
      <p class="foot"><a href="#/guide">網站使用方法</a><span>｜</span><a href="#/about">資料來源</a></p></div>`.s;
    // 動畫：倒數數字從 0 跳到實際天數（系統設定「減少動態效果」時不跑）
    const em = $('.countdown em', el);
    if (em && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const n = +em.dataset.n, t0 = performance.now(), T = 1100;
      const tick = (t) => { const k = Math.min(1, (t - t0) / T); em.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1 && em.isConnected) requestAnimationFrame(tick); };
      em.textContent = 0; requestAnimationFrame(tick);
    }
  };
  /* 資料來源頁（內容在 tools/site_sources.py，產生網站時寫進 WEBDB.about） */
  const doc = (title, md) => async (el) => {
    document.title = title + '｜' + SITE;
    el.innerHTML = h`<div class="page read"><a class="back" href="#/">${icon('left')}回首頁</a><h1>${title}</h1><article class="prose">${markdown(md || '')}</article></div>`.s;
  };
  Views.about = (el) => doc('資料來源', WEBDB.about)(el);
  Views.guide = (el) => doc('網站使用方法', WEBDB.guide)(el); // 內容在 tools/site_sources.py 的 GUIDE
  return { draw, card, partial, keep, report, home, notes };
})();
