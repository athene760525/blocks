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
  const near = (p, f) => S.bank.problems.filter((x) => x.id !== p.id && x.topic === p.topic && (x.level === p.level || x.level === '共同' || p.level === '共同') && f(x)).sort((a, b) => (stat(a.id) === 'ok') - (stat(b.id) === 'ok') || Math.abs(a.id - p.id) - Math.abs(b.id - p.id));
  const link = (x, why) => h`<li><a href="#/p/${x.id}">${mark(x.id)}<b>${x.title}</b>${starsOf(x.stars)}<small>${why}</small></a></li>`;
  const inputs = (t) => { const a = Judge.split(t.s); return t.n == null ? a : a.slice(0, t.n); };

  /** 延伸學習分頁 */
  async function draw(el, { p, bench }) {
    const done = stat(p.id) === 'ok', all = (p.guide.discuss || []).filter((x) => typeof x === 'string').map((x) => x.replace(/^\d+\.\s*/, ''));
    const change = all.filter((x) => /(如果|若).*(改|加|變)|怎麼(修改|改)|要加什麼|改哪裡/.test(x)), think = all.filter((x) => !change.includes(x) && /[？?]$/.test(x));
    const own = change.length > 0, todo = own ? change : MORE[topicNo(p.topic)] || [];
    const up = near(p, (x) => x.stars > p.stars).sort((a, b) => a.stars - b.stars)[0], same = near(p, (x) => x.stars === p.stars && x.set_name !== p.set_name)[0], race = p.grp === '基礎題' ? near(p, (x) => x.grp !== '基礎題' && x !== up && x !== same)[0] : null;
    el.innerHTML = h`<div class="prose ext">${done ? '' : h`<p class="note-bar">先把原本的題目做到全部通過，再來挑戰這裡會比較順。</p>`}
      <h3>改一改題目</h3><p class="muted">${own ? '選一個改法，動手把程式改出來。' : `這些是「${topicName(p.topic)}」常見的變化，選一個套用到這一題。`}改過的題目沒有標準答案，請用手算檢查。</p><ol>${todo.map((x) => h`<li>${x}</li>`)}</ol>
      ${think.length ? h`<h3>想一想</h3><ul>${think.map((x) => h`<li>${x}</li>`)}</ul>` : ''}
      ${p.ways > 1 ? h`<h3>換一種方法</h3><p>這一題有 ${p.ways} 種解法。${p.can_solution ? h`到<button class="linkbtn" data-go="ans">解說</button>看看你沒用過的那一種，再自己重拼一次。` : '通過後可以在「解說」看到，再用另一種方法重拼一次。'}</p>` : ''}
      <h3>自己出測資</h3>${done ? h`<p class="muted">想一組會讓程式出錯的輸入：最小、最大、平手、只有一筆。一行一個，照題目的順序，而且要符合題目規定的範圍。</p><textarea rows="5" aria-label="我的測資" spellcheck="false">${inputs(p.tests[0]).join('\n')}</textarea><p><button class="btn sm" data-try>${icon('play')}和參考解法比一比</button></p><div class="tryout" aria-live="polite"></div>` : h`<p class="muted">通過全部測資後打開。你可以自己想輸入，和參考解法比答案。</p>`}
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
  /** 一題的成績卡：一個畫面就截得完 */
  async function card(p) {
    if (!await askName()) return;
    const s = Local.state.status[p.id], sub = Local.state.subs.find((x) => x.problem_id === p.id && x.passed === x.total); if (!s || !s.ok || !sub) return UI.toast('通過全部測資後才有成績卡', 'bad');
    let n = 0; if (sub.xml) { const ws = CB.headless(sub.style, sub.xml); n = CB.count(ws); ws.dispose(); }
    const m = UI.modal('成績卡', h`<div class="rcard"><div class="rc-h"><span class="rc-ok">${icon('check')}</span><div><b>${p.title}</b><small>${p.set_name}・${topicName(p.topic)}</small></div>${starsOf(p.stars)}</div>
      <dl><div><dt>姓名</dt><dd>${S.me.name}</dd></div><div><dt>分數</dt><dd>100 分（${sub.passed}／${sub.total} 組全對）</dd></div><div><dt>通過時間</dt><dd>${day(sub.created)}</dd></div><div><dt>第一次通過</dt><dd>第 ${s.try} 次評分</dd></div><div><dt>版本</dt><dd>${styleName(sub.style)}${n ? `・${n} 塊積木` : ''}</dd></div><div><dt>解說</dt><dd>${peeked(p.id, s.at)}</dd></div></dl>
      ${sub.xml ? h`<div class="pic"></div>` : ''}<label>我的想法（會一起截進圖裡）<textarea rows="2" maxlength="120" placeholder="我用什麼方法？哪裡卡住、後來怎麼解決？">${Local.state.note[p.id] || ''}</textarea></label></div>`, { wide: 1, foot: foot() });
    if (sub.xml) CB.picture($('.pic', m.el), sub.xml, { maxH: 230 });
    $('textarea', m.el).oninput = (e) => { Local.state.note[p.id] = e.target.value; try { Local.save(); } catch (er) { UI.toast(er.message, 'bad'); } };
  }
  /** 今天完成了哪些題目 */
  async function today() {
    if (!await askName()) return; const d0 = new Date(); d0.setHours(0, 0, 0, 0); const ps = Object.entries(Local.state.status).filter(([i, s]) => s.ok && s.at >= d0 / 1000 && S.byId[i]).sort((a, b) => a[1].at - b[1].at);
    UI.modal('今天的成果', h`<div class="rcard"><div class="rc-h"><div><b>${S.me.name}</b><small>${day(Date.now() / 1000)}</small></div><span><b>${ps.length}</b> 題第一次通過</span></div>${ps.length ? h`<table class="grid"><tr><th>題目</th><th>主題</th><th>通過時間</th><th>評分次數</th><th>解說</th></tr>${ps.map(([i, s]) => h`<tr><td>${S.byId[i].title}</td><td>${topicName(S.byId[i].topic)}</td><td>${day(s.at).slice(11)}</td><td>${s.try}</td><td>${peeked(i, s.at)}</td></tr>`)}</table>` : h`<p class="muted">今天還沒有新通過的題目。</p>`}</div>`, { wide: 1, foot: foot() });
  }

  Views.me = async (el) => {
    await loadBank(true); const st = Object.entries(S.bank.status).filter(([i]) => S.byId[i]), ok = st.filter(([, x]) => x.ok).sort((a, b) => b[1].at - a[1].at), tr = st.filter(([, x]) => !x.ok).sort((a, b) => b[1].t - a[1].t);
    el.innerHTML = h`<div class="page"><div class="h-row"><h1>我的紀錄</h1><span class="acts"><button class="btn primary" id="td">今天的成果（截圖用）</button></span></div><p class="score"><b>${ok.length}</b> 題通過　<b>${tr.length}</b> 題練習中　<span class="muted">${S.me.name || '還沒填名字'}</span> <button class="linkbtn" id="nm">${S.me.name ? '改名字' : '填名字'}</button></p>
      ${ok.length ? h`<section><h2>通過的題目</h2><ul class="rows">${ok.slice(0, 60).map(([i, x]) => h`<li><div><span class="pill ok">通過</span><b><a href="#/p/${i}">${S.byId[i].title}</a></b><span>${topicName(S.byId[i].topic)}</span><small>${ago(x.at)}</small><button class="btn sm" data-card="${i}">成績卡</button></div></li>`)}</ul></section>` : empty('還沒有通過的題目。', h`<a class="btn primary" href="#/">開始第一題</a>`)}
      ${tr.length ? h`<section><h2>還沒解開的題目</h2><ul class="rows">${tr.slice(0, 20).map(([i, x]) => h`<li><a href="#/p/${i}"><b>${S.byId[i].title}</b><span>最高 ${x.best || 0} 分・評分 ${x.n} 次</span><small>${ago(x.t)}</small></a></li>`)}</ul></section>` : ''}
      <section><h2>各主題進度</h2>${pathGrid(level())}</section>
      <section><h2>換電腦或備份</h2><p class="intro">紀錄只存在這台電腦的這個瀏覽器。清除瀏覽資料，或學校電腦重開還原後就會不見，所以下課前先存一份。</p><p><button class="btn" id="bk">存成備份檔</button> <button class="btn" id="rs">讀取備份檔</button></p></section></div>`.s;
    on($('.page', el), 'click', '[data-card]', (e, t) => busy(t, () => card(S.byId[t.dataset.card])));
    $('#td', el).onclick = () => busy(null, today); $('#nm', el).onclick = async () => { if (await askName(true)) Views.me(el); };
    $('#bk', el).onclick = () => download(`積木練習備份_${day(Date.now() / 1000).slice(0, 10).replace(/\//g, '-')}.json`, Local.backup(), 'application/json');
    $('#rs', el).onclick = () => busy(null, async () => { const f = await pickFile('.json'); if (f && await UI.confirm('這台電腦上原本的紀錄會被備份檔取代，要繼續嗎？', '讀取', true)) Local.restore(await f.text()); });
  };
  return { draw, card };
})();
