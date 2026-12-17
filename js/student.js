/* 學生頁面：首頁、學習路徑、題庫、解題、測驗、技巧、紀錄 */
'use strict';
const Views = {};
const ISWEB = typeof WEB !== 'undefined'; // 學生自學版（沒有伺服器）
const SITE = ISWEB ? '科技教育創意實作競賽【資訊科技組】練功房' : '積木解題道場'; // 網站名稱（分頁標題、左上角）
const SUBTITLE = '不用跟別人比快，只要每天都有前進，你就贏過昨天的自己了。'; // 自學版：網站名稱下面的小字
const isRace = (p) => p.grp !== '基礎題' && p.grp !== '延伸練習'; // 比賽題（不含基礎題和延伸練習）
const S = { me: null, setup: false, bank: null, byId: {}, cls: '' };
const isT = () => S.me && S.me.role === 'teacher';
const level = () => localStorage.getItem('level') || (ISWEB ? '國中' : '國小');
const prefStyle = () => localStorage.getItem('style') || 'scratch';

async function loadBank(force) {
  if (S.bank && !force) return S.bank;
  S.bank = await api('GET', 'bank'); if (!S.me) try { S.bank.status = JSON.parse(localStorage.getItem('guest')) || {}; } catch (e) { /* 沒有訪客紀錄 */ }
  S.byId = Object.fromEntries(S.bank.problems.map((p) => [p.id, p])); return S.bank;
}
const stat = (id) => { const x = S.bank.status[id]; return !x ? '' : x.ok ? 'ok' : 'try'; };
const statText = { ok: '已通過', try: '練習中', '': '還沒做' };
const mark = (id) => { const s = stat(id); return h`<span class="mark ${s}" title="${statText[s]}">${s === 'ok' ? icon('check') : ''}<span class="sr">${statText[s]}</span></span>`; };
const go = (r) => { location.hash = r; };
const empty = (t, a) => h`<div class="empty"><p>${t}</p>${a || ''}</div>`;
const levelSeg = () => h`<div class="seg" role="group" aria-label="組別">${['國小', '國中'].map((l) => h`<button data-level="${l}" aria-pressed="${level() === l}">${l}組</button>`)}</div>`;
function bindLevel(el, re) { on(el, 'click', '[data-level]', (e, t) => { localStorage.setItem('level', t.dataset.level); re(); }); }
const pathOf = (lv) => { const m = {}; S.bank.paths.filter((p) => p.level === lv && S.byId[p.pid]).forEach((p) => (m[p.topic] = m[p.topic] || []).push(p)); return m; };

/* ---------- 首頁 ---------- */
Views.home = async (el) => {
  if (ISWEB) return Extra.home(el); // 自學版首頁：選擇組別
  if (isT()) return go('#/t');
  await loadBank(); const lv = level(), steps = Object.values(pathOf(lv)).flat();
  const recent = Object.entries(S.bank.status).filter(([id, x]) => !x.ok && S.byId[id]).sort((a, b) => b[1].t - a[1].t)[0];
  const next = steps.find((p) => stat(p.pid) !== 'ok' && (!recent || p.pid !== +recent[0])) || steps[0];
  let extra = null, ex = null; if (S.me) [extra, ex] = await Promise.all([api('GET', 'my'), api('GET', 'exams')]);
  const fb = extra ? extra.reviews.filter((r) => !r.seen) : [], todo = ex ? ex.items.filter((e) => !e.mine && (!e.opens || e.opens <= ex.now) && (!e.closes || e.closes > ex.now)) : [];
  const live = ex ? ex.active.filter((a) => a.deadline > ex.now) : [];
  const first = recent ? S.byId[recent[0]] : S.byId[next.pid], done = steps.filter((p) => stat(p.pid) === 'ok').length;
  el.innerHTML = h`<div class="page home">
    <section class="hero">
      <div class="lead"><h1>${S.me && S.me.name ? `${S.me.name}，接著做這題` : '用積木練會每一種比賽題'}</h1>
        <p>${S.me ? `${lv}組學習路徑完成 ${done}／${steps.length} 步` : '收錄全國賽和 19 縣市的題目，用 Scratch 或 Blockly 作答，馬上知道哪裡錯。'}</p>${levelSeg()}</div>
      <div class="stack" aria-label="下一步">
        <div class="blk hat">當 我準備好了</div>
        <a class="blk c1" href="#/p/${first.id}"><small>${recent ? '繼續上次的' : '先試試這題'}</small><b>${first.title}</b><span>${topicName(first.topic)} ${starsOf(first.stars)}</span></a>
        ${recent ? h`<a class="blk c2" href="#/p/${next.pid}"><small>學習路徑下一步</small><b>${S.byId[next.pid].title}</b><span>${next.skill}</span></a>` : h`<a class="blk c2" href="#/tip-rules"><small>第一次來</small><b>先看輸入和輸出的規則</b><span>三分鐘讀完</span></a>`}
        <a class="blk c3" href="#/exams"><small>想測實力</small><b>做一份模擬賽</b><span>選縣市、計時作答</span></a>
      </div>
    </section>
    ${live.map((a) => h`<a class="note-bar warn" href="#/exam/${a.id}">${icon('clock')}<span>「${a.title}」還在計時，點這裡回去作答</span></a>`)}
    ${fb.length ? h`<section><h2>老師回覆你了</h2><ul class="rows">${fb.map((r) => h`<li><a href="#/p/${r.problem_id}?tab=fb"><b>${r.title}</b><span class="clip">${r.comment || (r.fixed ? '老師幫你改了積木' : '老師在積木上寫了註解')}</span><small>${r.teacher}・${ago(r.created)}</small></a></li>`)}</ul></section>` : ''}
    ${todo.length ? h`<section><h2>老師派的測驗</h2><ul class="rows">${todo.map((e) => h`<li><a href="#/exams"><b>${e.title}</b><span>${e.problem_ids.length} 題・${e.minutes} 分鐘</span><small>${e.closes ? fmtTime(e.closes) + ' 截止' : '不限時間開始'}</small></a></li>`)}</ul></section>` : ''}
    <section><div class="h-row"><h2>${lv}組學習路徑</h2><a href="#/path">看每一步</a></div>${pathGrid(lv)}</section>
    ${ISWEB ? h`<p class="guest">做完按「評分」，拿到 100 分後打開「成績卡」截圖，交到 Classroom。<a href="#/me">看我的紀錄</a></p>` : S.me ? '' : h`<p class="guest">沒登入也能練習，進度只會留在這台電腦。<a href="#/login">登入</a>後，老師才看得到你的作答並給你建議。</p>`}</div>`.s;
  bindLevel($('.page', el), () => Views.home(el));
};
function pathGrid(lv) {
  const m = pathOf(lv);
  return h`<div class="topics">${Object.entries(m).map(([t, ps]) => { const all = S.bank.problems.filter((p) => p.topic === t && p.level !== (lv === '國小' ? '國中' : '國小')), ok = all.filter((p) => stat(p.id) === 'ok').length, sd = ps.filter((p) => stat(p.pid) === 'ok').length;
    return h`<a class="topic t${topicNo(t)}" href="#/path?t=${topicNo(t)}"><span class="pips" aria-label="入門 ${sd}／${ps.length} 步">${ps.map((p) => h`<i class="${stat(p.pid)}"></i>`)}</span><b>${topicName(t)}</b><small>${ok ? `做完 ${ok}／${all.length} 題` : `${all.length} 題`}</small></a>`; })}</div>`;
}

/* ---------- 學習路徑 ---------- */
Views.path = async (el, q) => {
  await loadBank(); const lv = level(), m = pathOf(lv);
  el.innerHTML = h`<div class="page"><div class="h-row"><h1>學習路徑</h1>${levelSeg()}</div><p class="intro">12 個主題由淺到深。每個主題先做入門的幾步，再去挑戰同類型的比賽題。</p>
  ${Object.entries(m).map(([t, ps]) => { const all = S.bank.problems.filter((p) => p.topic === t && p.level !== (lv === '國小' ? '國中' : '國小')), race = all.filter((p) => isRace(p));
    return h`<section class="lane t${topicNo(t)}" id="t${topicNo(t)}"><h2>${topicName(t)}</h2><ol class="steps">${ps.map((p) => h`<li><a href="#/p/${p.pid}">${mark(p.pid)}<small>${p.skill}</small><b>${S.byId[p.pid].title}</b></a></li>`)}
      <li><a class="more" href="#/bank?topic=${topicNo(t)}&grp=race"><small>接著挑戰</small><b>${race.length} 題比賽題</b></a></li></ol></section>`; })}</div>`.s;
  bindLevel($('.page', el), () => Views.path(el, q)); if (q.t) { const x = $('#t' + q.t, el); x && x.scrollIntoView(); }
};

/* ---------- 題庫 ---------- */
Views.bank = async (el, q) => {
  await loadBank(); const ps = S.bank.problems, topics = [...new Set(ps.map((p) => p.topic).filter(Boolean))].sort((a, b) => topicNo(a) - topicNo(b));
  const f = { lv: q.lv || (q.set ? '' : level()), grp: q.grp || '', topic: q.topic || '', stars: q.stars || '', st: q.st || '', set: q.set || '', s: q.s || '' }; let n = 60;
  const PER = 10; let pg = Math.max(1, +q.pg || 1); // 自學版：表格一頁 10 題
  let [sk, sd] = (q.sort || '').split('-'); // 自學版：點表頭排序（sk 欄位、sd 是 up 或 down）
  const SORT = { st: (p) => ({ ok: 0, try: 1, '': 2 })[stat(p.id)], title: (p) => p.title, topic: (p) => topicNo(p.topic), set: (p) => p.set_name, stars: (p) => p.stars };
  const cmp = (a, b) => { const x = SORT[sk](a), y = SORT[sk](b), c = typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'zh-Hant-TW-u-co-stroke'); return sd === 'down' ? -c : c; };
  const sets = (grp) => [...new Set(ps.filter((p) => grp === 'race' ? isRace(p) : !grp || p.grp === grp).map((p) => p.set_name))];
  const sel = (k, label, opts) => h`<label>${label}<select data-f="${k}"><option value="">全部</option>${opts.map(([v, t]) => h`<option value="${v}" ${String(f[k]) === String(v) ? 'selected' : ''}>${t}</option>`)}</select></label>`;
  el.innerHTML = h`<div class="page"><h1>${ISWEB ? '練習題庫' : '題庫'}</h1><div class="filters">${ISWEB ? '' : h`<label class="find">${icon('search')}<input type="search" data-f="s" placeholder="找題目名稱、主題或縣市" value="${f.s}" aria-label="搜尋題目"></label>`}
    ${sel('lv', '組別', [['國小', '國小組'], ['國中', '國中組']])}${sel('grp', '類型', [['race', '所有比賽題'], ['全國賽', '全國賽'], ['縣市賽', '縣市賽'], ['基礎題', '基礎題'], ...(ps.some((p) => p.grp === '延伸練習') ? [['延伸練習', '延伸練習']] : []), ...(ps.some((p) => p.grp === '老師出題') ? [['老師出題', '老師出題']] : [])])}
    <label>試卷<select data-f="set"></select></label>${sel('topic', '主題', topics.map((t) => [topicNo(t), topicName(t)]))}${sel('stars', '難度', [1, 2, 3, 4].map((x) => [x, '★'.repeat(x)]))}${sel('st', '進度', [['none', '還沒做'], ['try', '練習中'], ['ok', '已通過']])}</div>
    <p class="count" aria-live="polite"></p>${ISWEB ? h`<div class="ptable"></div><nav class="pager" aria-label="換頁"></nav>` : h`<ul class="plist"></ul><button class="btn wide" id="more">再顯示 60 題</button>`}</div>`.s;
  const draw = () => {
    const ss = $('[data-f=set]', el); ss.innerHTML = h`<option value="">全部</option>${sets(f.grp).filter((x) => !f.lv || x.includes(f.lv) || !/國[小中]/.test(x)).map((x) => h`<option ${x === f.set ? 'selected' : ''}>${x}</option>`)}`.s; if (!ss.value) f.set = '';
    const kw = f.s.trim().toLowerCase();
    const r = ps.filter((p) => (!f.lv || p.level === f.lv || p.level === '共同') && (!f.grp || (f.grp === 'race' ? isRace(p) : p.grp === f.grp)) && (!f.set || p.set_name === f.set) && (!f.topic || topicNo(p.topic) === +f.topic || topicNo(p.topic2) === +f.topic) && (!f.stars || p.stars === +f.stars) && (!f.st || (stat(p.id) || 'none') === f.st) && (!kw || (p.title + p.set_name + p.topic + p.skill).toLowerCase().includes(kw)));
    $('.count', el).textContent = `${r.length} 題`;
    if (ISWEB) { pageTable(r); return; }
    $('#more', el).hidden = r.length <= n;
    $('.plist', el).innerHTML = r.length ? r.slice(0, n).map((p) => h`<li class="t${topicNo(p.topic)}"><a href="#/p/${p.id}">${mark(p.id)}<b>${p.title}${p.hidden ? h` <span class="tag">隱藏中</span>` : ''}</b><span class="tp">${topicName(p.topic)}</span><span class="set">${p.set_name}</span>${starsOf(p.stars)}</a></li>`.s).join('') : empty('沒有符合的題目。試著少選一個條件。').s;
    history.replaceState(null, '', '#/bank?' + new URLSearchParams(Object.entries(f).filter(([, v]) => v)));
  };
  /* 自學版：題目用表格，一頁 PER 題，下面是頁碼 */
  const pageTable = (list) => { let r = list;
    if (SORT[sk]) r = r.slice().sort(cmp);
    const pages = Math.max(1, Math.ceil(r.length / PER)); pg = Math.min(pg, pages);
    const rows = r.slice((pg - 1) * PER, pg * PER);
    const th = (k, t, cls) => h`<th class="${cls || ''}" aria-sort="${sk === k ? (sd === 'down' ? 'descending' : 'ascending') : 'none'}"><button class="sortb" data-sort="${k}" title="點一下排序">${t}<span class="arr" aria-hidden="true">${sk === k ? (sd === 'down' ? '▼' : '▲') : '⇅'}</span></button></th>`;
    $('.ptable', el).innerHTML = r.length ? h`<table class="ptab"><thead><tr>${th('st', '進度', 'c-st')}${th('title', '題目')}${th('topic', '主題')}${th('set', '試卷')}${th('stars', '難度', 'c-star')}</tr></thead><tbody>${rows.map((p, i) => h`<tr data-go="${p.id}"><td class="c-st">${mark(p.id)}</td><td><a href="#/p/${p.id}"><span class="no">${(pg - 1) * PER + i + 1}.</span>${p.title}</a></td><td>${topicName(p.topic)}</td><td>${p.set_name}</td><td class="c-star">${starsOf(p.stars)}</td></tr>`)}</tbody></table>`.s : empty('沒有符合的題目。試著少選一個條件。').s;
    const nums = [...new Set([1, pg - 2, pg - 1, pg, pg + 1, pg + 2, pages])].filter((x) => x >= 1 && x <= pages).sort((a, b) => a - b);
    const btn = (x, t, cls, off) => h`<button class="pg ${cls}" data-pg="${x}" ${off ? raw('disabled') : ''} ${cls === 'on' ? raw('aria-current="page"') : ''}>${t}</button>`;
    $('.pager', el).innerHTML = pages < 2 ? '' : h`${btn(pg - 1, '‹ 上一頁', 'prev', pg === 1)}${nums.map((x, i) => h`${i && x - nums[i - 1] > 1 ? h`<span class="gap">…</span>` : ''}${btn(x, x, x === pg ? 'on' : '', false)}`)}${btn(pg + 1, '下一頁 ›', 'next', pg === pages)}<span class="pinfo">第 ${pg}／${pages} 頁</span>`.s;
    history.replaceState(null, '', '#/bank?' + new URLSearchParams([...Object.entries(f).filter(([, v]) => v), ...(SORT[sk] ? [['sort', sk + '-' + (sd || 'up')]] : []), ...(pg > 1 ? [['pg', pg]] : [])]));
  };
  if (ISWEB) {
    on(el, 'click', '[data-sort]', (e, t) => { const k = t.dataset.sort; if (sk === k) sd = sd === 'down' ? 'up' : 'down'; else { sk = k; sd = 'up'; } pg = 1; draw(); });
    on(el, 'click', '[data-pg]', (e, t) => { pg = +t.dataset.pg; draw(); $('.count', el).scrollIntoView({ block: 'start', behavior: 'smooth' }); });
    on(el, 'click', 'tr[data-go]', (e, t) => { if (!e.target.closest('a')) go('#/p/' + t.dataset.go); });
  }
  const ch = (e) => { const k = e.target.dataset.f; if (!k) return; f[k] = e.target.value; n = 60; pg = 1; draw(); };
  $('.filters', el).oninput = ch; if ($('#more', el)) $('#more', el).onclick = () => { n += 60; draw(); }; draw();
};

/* ---------- 解題頁 ---------- */
const dkey = (pid, st) => `d:${S.me ? S.me.id : 0}:${pid}:${st}`;
function localDraft(pid, st) { try { return JSON.parse(localStorage.getItem(dkey(pid, st))); } catch (e) { return null; } }
function pickDraft(p, st) { const a = localDraft(p.id, st), b = p.drafts[st]; return a && b ? (a.t >= b.t ? a : b) : a || b || null; }

Views.problem = async (el, q, id) => {
  await loadBank(); const p = await api('GET', 'problems/' + id); document.title = p.title + '｜' + SITE;
  const ds = ['scratch', 'blockly'].map((s) => [s, pickDraft(p, s)]).filter((x) => x[1]).sort((a, b) => b[1].t - a[1].t); const style = ds[0] ? ds[0][0] : prefStyle();
  const g = p.guide, HN = [['note', '要特別注意什麼'], ['rules', '把規則拆開'], ['data', '需要記住哪些資料'], ['key', '解題關鍵'], ['flow', '解題流程'], ['mistakes', '常見錯誤']].filter(([k]) => g[k] && g[k].length);
  const think = (g.think || []).filter((x) => Array.isArray(x)), hints = [...(HN.length > 2 ? [] : think.map((x) => [x[0].replace(/^[①-④]\s*/, ''), [x[1]]])), ...HN.map(([k, t]) => [t, g[k]])];
  const un = p.reviews.filter((r) => !r.seen).length, tabs = [['q', '題目'], ['hint', '提示'], ['fb', '老師回饋'], ['ans', '解說']]; if (ISWEB) tabs.splice(0, 4, ['q', '說明'], ['run', '自行測試'], ['res', '評分'], ['log', '評分紀錄'], ['note', '我的筆記'], ['hint', '提示'], ['ans', '解說'], ['ext', '延伸學習']); let tab = q.tab || 'q', opened = 0, lastSub = p.subs[0] || null;
  el.innerHTML = h`<div class="solve"><aside class="side"><div class="s-head"><a class="back" href="#/bank?set=${encodeURIComponent(p.set_name)}&lv=${p.level === '共同' ? '' : p.level}">${icon('left')}${p.set_name}</a><h1>${p.title}</h1><p class="meta">${ISWEB ? h`<span class="pts"></span>` : ''}${starsOf(p.stars)}<span>${topicName(p.topic)}</span>${isT() ? h`<a href="#/t/problem/${p.id}">編輯題目</a>` : ''}</p></div>
    <div class="tabs" role="tablist">${tabs.map(([k, t]) => h`<button role="tab" data-t="${k}">${t}${k === 'fb' && un ? h`<span class="badge">${un}</span>` : ''}</button>`)}</div><div class="s-body" tabindex="0"></div>${ISWEB ? h`<div class="s-dock" hidden></div>` : ''}</aside>
    <button class="side-toggle" aria-label="收起或展開題目">${icon('left')}</button><main class="work"></main></div>`.s;
  const pts = () => { if (ISWEB) $('.pts', el).textContent = `分數：${(S.bank.status[p.id] || {}).best || 0}／100`; }; pts();
  const body = $('.s-body', el);
  const bench = createBench($('.work', el), {
    ...(ISWEB ? { side: $('.s-dock', el), scope: el.firstElementChild, onDock: (t) => { el.firstElementChild.classList.remove('noside'); show(t); }, judgeLabel: '評分' } : {}),
    pid: p.id, name: p.title, style, xml: (pickDraft(p, style) || {}).xml || '', tests: p.tests,
    onChange: (xml, st) => {
      const t = Math.floor(Date.now() / 1000); if (!pickDraft(p, st) && CB.signature(xml) === CB.signature(CB.emptyXml(st)) ) return;
      try { localStorage.setItem(dkey(p.id, st), JSON.stringify({ xml, t })); } catch (e) { /* 空間不足時仍會存到伺服器 */ }
      p.drafts[st] = { xml, t };
      if (S.me) api('PUT', 'drafts', { problem_id: p.id, style: st, xml }).then(() => bench.saved('已自動儲存'), () => bench.saved(ISWEB ? '沒有存成功' : '先存在這台電腦')); else bench.saved('已存在這台電腦');
    },
    switchStyle: (st, xml) => { localStorage.setItem('style', st); bench.mount(st, xml || (pickDraft(p, st) || {}).xml || '', !!xml); if (!xml && !pickDraft(p, st)) UI.toast(`${styleName(st)} 版是另一份工作區，原本的積木還留著`); if (tab === 'ans') show('ans'); },
    judge: async (r) => {
      const ok = r.passed === r.total; let id = null;
      if (S.me) { ({ id } = await api('POST', 'submissions', { problem_id: p.id, style: r.style, xml: r.xml, passed: r.passed, why: r.why.slice(0, 390) })); lastSub = { id, style: r.style, passed: r.passed, total: r.total, created: Math.floor(Date.now() / 1000), status: '', xml: r.xml }; p.subs.unshift(lastSub); if (ok) p.can_solution = true; }
      const s0 = S.bank.status[p.id] || { ok: 0, n: 0 }; S.bank.status[p.id] = { ...s0, best: Math.max(s0.best || 0, Math.floor(r.passed * 100 / r.total)), ok: ok || s0.ok ? 1 : 0, n: s0.n + 1, t: Math.floor(Date.now() / 1000) };
      if (!S.me) localStorage.setItem('guest', JSON.stringify(S.bank.status));
      if (ISWEB) Extra.keep(p, r); pts(); after(r, ok); if (tab === 'fb' || tab === 'ans' || tab === 'ext') show(tab);
    },
  });
  function after(r, ok) {
    const bar = document.createElement('div'); bar.className = 'after ' + (ok ? 'ok' : 'no');
    const peers = S.bank.problems.filter((x) => x.topic === p.topic && x.level === p.level && x.id !== p.id && stat(x.id) !== 'ok'); const nx = peers.sort((a, b) => Math.abs(a.stars - p.stars) - Math.abs(b.stars - p.stars) || Math.abs(a.id - p.id) - Math.abs(b.id - p.id))[0];
    if (ok && ISWEB) bar.innerHTML = h`<b>100 分！${r.total} 組測資都對</b><button class="btn sm primary" data-x="card">成績卡（截圖用）</button><button class="btn sm" data-x="ans">${p.ways > 1 ? `看 ${p.ways} 種解法` : '看解說'}</button><button class="btn sm" data-x="ext">延伸學習</button>${nx ? h`<a class="btn sm" href="#/p/${nx.id}">下一題：${nx.title}</a>` : ''}`.s;
    else if (ISWEB) bar.innerHTML = h`<b>${Math.floor(r.passed * 100 / r.total)} 分，通過 ${r.passed}／${r.total} 組</b><button class="btn sm" data-x="hint">${icon('bulb')}看提示</button><button class="btn sm" data-x="note">寫下遇到的問題</button><button class="btn sm" data-x="rep">批改報告（截圖用）</button>${Extra.report(Local.state.rep[p.id], true)}`.s;
    else bar.innerHTML = h`<b>${ok ? `全部通過！${r.total} 組測資都對` : `${ISWEB ? `${Math.floor(r.passed * 100 / r.total)} 分，` : ''}通過 ${r.passed}／${r.total} 組`}</b>${ok ? h`${p.ways && S.me ? h`<button class="btn sm" data-x="ans">${p.ways > 1 ? `看 ${p.ways} 種解法` : '看解說'}</button>` : ''}${nx ? h`<a class="btn sm primary" href="#/p/${nx.id}">同類型下一題：${nx.title}</a>` : ''}` : h`<button class="btn sm" data-x="hint">${icon('bulb')}看提示</button>`}${S.me && !isT() && !ISWEB ? h`<button class="btn sm" data-x="ask">${icon('ask')}請老師看看</button>` : ''}`.s;
    const o = $('.after', el); o && o.remove(); $('.d-tabs', el).after(bar);
    if (ok && r.style === 'scratch') Ways.desk(r.xml, p.tests).then((d) => {
      CB.activate(bench.ws); if (!bar.isConnected) return; const x = document.createElement('p'); x.className = 'dk' + (d.ok ? '' : ' no');
      x.innerHTML = (d.ok ? h`桌面版 Scratch 也會得到一樣的答案。<button class="linkbtn" data-x="sb3">存成 .sb3</button>` : h`<b>到桌面版會不一樣：</b>第 ${d.i + 1} 組測資，桌面版會說出「${d.got.slice(0, 6).join('、') || '沒有輸出'}」，應該是「${d.want.slice(0, 6).join('、')}」。${d.why}`).s; bar.append(x);
    }, () => {});
  }
  on(el, 'click', '.after [data-x]', (e, t) => { if (t.dataset.x === 'ask') askTeacher(); else if (t.dataset.x === 'card') busy(t, () => Extra.card(p)); else if (t.dataset.x === 'rep') busy(t, () => Extra.partial(p)); else if (t.dataset.x === 'sb3') Ways.saveSb3(bench.xml(), p.title); else if (t.dataset.x === 'see') { el.firstElementChild.classList.remove('noside'); show('res'); const d = $(`.s-dock [data-r="${t.dataset.r}"]`, el); d && d.click(); } else { el.firstElementChild.classList.remove('noside'); show(t.dataset.x); } });
  async function askTeacher() {
    if (!S.me) return UI.toast('登入後才能請老師看', 'bad');
    if (!CB.count(bench.ws)) return UI.toast('先拼一些積木，老師才知道你想到哪裡', 'bad');
    let sub = lastSub; const xml = bench.xml();
    if (!sub || (sub.xml || '') !== xml) { const r = await bench.judge(true); if (!r) return; ({ id: sub } = await api('POST', 'submissions', { problem_id: p.id, style: r.style, xml: r.xml, passed: r.passed, why: r.why.slice(0, 390) })); sub = { id: sub, style: r.style, passed: r.passed, total: r.total, created: Math.floor(Date.now() / 1000), status: '', xml }; p.subs.unshift(sub); lastSub = sub; after(r, r.passed === r.total); }
    const a = await UI.form('請老師看看', [{ k: 'q', label: '你卡在哪裡？', type: 'textarea', rows: 3, ph: '例如：第 3 組測資一直不對，我不知道平手要怎麼處理' }], '送出', '老師會看到你現在的積木和測資結果。'); if (!a) return;
    await busy(null, async () => { await api('POST', `submissions/${sub.id}/help`, { question: a.q }); sub.status = 'waiting'; sub.question = a.q; UI.toast('已經送給老師了，回覆後首頁會通知你'); show('fb'); });
  }
  async function show(t) {
    tab = t; $$('.tabs [role=tab]', el).forEach((b) => b.setAttribute('aria-selected', b.dataset.t === t)); body.scrollTop = 0;
    if (ISWEB) { const d = t === 'run' || t === 'res'; body.hidden = d; $('.s-dock', el).hidden = !d; if (d) { $$('.s-dock [data-p]', el).forEach((x) => { x.hidden = x.dataset.p !== t; }); return; } }
    if (t === 'log') body.innerHTML = h`<div class="prose">${p.subs.length ? h`<ul class="subs">${p.subs.map((s, i) => h`<li><span class="pill ${s.passed === s.total ? 'ok' : 'no'}">${Math.floor(s.passed * 100 / s.total)} 分</span><span>${styleName(s.style)}・對 ${s.passed}／${s.total} 組${s.source === 'exam' ? '・測驗' : ''}</span><small>${ago(s.created)}</small>${s.xml ? h`<button class="btn sm" data-old="${i}">載入</button>` : ''}</li>`)}</ul><p class="muted">每一版會保留最近一次通過的積木。</p>` : h`<p class="muted">還沒有評分紀錄。拼好積木後按「評分」。</p>`}</div>`.s;
    if (t === 'q') body.innerHTML = h`${g.desk ? h`<p class="note-bar warn">${g.desk}</p>` : ''}<article class="prose">${formatBody(p.body)}</article>`.s;
    if (t === 'hint') body.innerHTML = h`<div class="prose">${hints.length ? h`<p class="muted">先自己想一下，真的卡住再往下開。一次只開一個。</p>${hints.slice(0, opened).map(([n, x], i) => h`<section class="hint"><h3><i>${i + 1}</i>${n}</h3>${formatGuide(x)}</section>`)}${opened < hints.length ? h`<button class="btn wide" data-open>${icon('bulb')}打開提示 ${opened + 1}：${hints[opened][0]}</button>` : h`<p class="muted">提示都開完了。還是卡住的話，${ISWEB ? '記下是哪一組測資不對，再去問老師。' : '按「請老師看看」。'}</p>`}` : h`<p class="muted">這一題還沒有提示。</p>`}
      ${p.articles.length ? h`<h3>老師的解說文章</h3><ul class="links">${p.articles.map((a) => h`<li><a href="#/tip/${a.id}">${a.title}</a></li>`)}</ul>` : ''}</div>`.s;
    if (t === 'fb') drawFb();
    if (t === 'ext') await Extra.draw(body, { p, bench });
    if (t === 'note') Extra.notes(body, p, show);
    if (t === 'ans') await drawAns();
  }
  function drawFb() {
    body.innerHTML = h`<div class="prose">${S.me ? h`<button class="btn wide" data-ask>${icon('ask')}請老師看看我現在的積木</button>` : h`<p><a href="#/login">登入</a>後就能請老師看你的積木。</p>`}
      ${p.reviews.map((r) => h`<section class="fb ${r.verdict}"><header><b>${VERDICT[r.verdict]}</b><small>${r.teacher}・${ago(r.created)}・${styleName(r.style)} 版</small></header>${r.question ? h`<p class="myq">你問：${r.question}</p>` : ''}${r.comment ? r.comment.split('\n').map((x) => h`<p>${x}</p>`) : ''}
        ${r.notes.length ? h`<ul class="notes">${r.notes.map((n) => h`<li><button data-note="${n.block}" title="在工作區找這塊積木"><small>${n.label}</small>${n.text}</button></li>`)}</ul>` : ''}${r.xml ? h`<button class="btn sm" data-fix="${r.id}">看老師改過的積木</button>` : ''}</section>`)}
      ${S.me && !p.reviews.length ? h`<p class="muted">老師還沒有回覆過這一題。</p>` : ''}
      ${p.subs.length ? h`<h3>作答紀錄</h3><ul class="subs">${p.subs.map((s) => h`<li><span class="pill ${s.passed === s.total ? 'ok' : 'no'}">${s.passed}／${s.total}</span><span>${styleName(s.style)}${s.source === 'exam' ? '・測驗' : ''}${s.status === 'waiting' ? '・等老師回覆' : ''}</span><small>${ago(s.created)}</small><button class="btn sm" data-load="${s.id}">載入</button></li>`)}</ul>` : ''}</div>`.s;
    const un_ = p.reviews.filter((r) => !r.seen); if (un_.length) { Promise.all(un_.map((r) => api('POST', `reviews/${r.id}/seen`))).then(refreshMe, () => {}); un_.forEach((r) => { r.seen = 1; }); const b = $('[data-t=fb] .badge', el); b && b.remove(); }
    const r0 = p.reviews[0]; if (r0 && r0.notes.length && r0.style === bench.style) CB.annotate(bench.ws, r0.notes);
  }
  async function drawAns(pick) {
    const arts = p.articles.length ? h`<h3>老師的解說文章</h3><ul class="links">${p.articles.map((a) => h`<li><a href="#/tip/${a.id}">${a.title}</a></li>`)}</ul>` : '';
    if (!p.can_solution && ISWEB) {
      const n = (S.bank.status[p.id] || {}).n || 0;
      body.innerHTML = h`<div class="prose"><div class="locked">${icon('lock')}<p><b>通過全部測資後就會打開</b></p><p class="muted">${p.ways > 1 ? `這一題準備了 ${p.ways} 種解題方式，通過後可以和你的寫法比一比。` : '裡面有這一題的解題脈絡和參考解法。'}</p>${n >= 5 ? h`<p>你已經評分 ${n} 次了。真的想不出來，可以先看解說，再自己重拼一次。</p><button class="btn" data-peek>先看解說</button><p class="muted">成績卡會註明「通過前看過」。</p>` : h`<p class="muted">卡住了先看「提示」。評分 5 次還沒拿到 100 分，這裡也能提早打開。</p>`}</div></div>`.s; return;
    }
    if (!p.can_solution) { body.innerHTML = h`<div class="prose"><div class="locked">${icon('lock')}<p><b>通過全部測資後就會打開</b></p><p class="muted">${p.ways > 1 ? `這一題準備了 ${p.ways} 種解題方式，通過後可以和你的寫法比一比。` : '裡面有這一題的解題脈絡和參考解法。'}${S.me ? '先自己試試看，卡住了可以看「提示」，或請老師看看。' : '登入並通過測資後就能看。'}</p></div>${arts}</div>`.s; return; }
    const { items } = p.ways ? await api('GET', `problems/${p.id}/solution`) : { items: [] }; if (tab !== 'ans') return;
    const mineSub = isT() ? null : p.subs.find((x) => x.passed === x.total && x.total); let mine = null;
    if (mineSub) { if (!mineSub.xml) try { mineSub.xml = (await api('GET', 'submissions/' + mineSub.id)).xml; } catch (e) { /* 沒有就不比 */ } if (mineSub.xml) mine = { xml: mineSub.xml, style: mineSub.style }; if (tab !== 'ans') return; }
    body.innerHTML = h`<div class="prose">${arts}<div class="wbox"></div>${g.discuss && !ISWEB ? h`<h3>想一想</h3><ul>${g.discuss.filter((x) => typeof x === 'string').map((x) => h`<li>${x}</li>`)}</ul>` : ''}${isT() ? h`<p><button class="btn sm" data-addway>${icon('plus')}把我現在的積木加成新解法</button></p>` : ''}</div>`.s;
    Ways.render($('.wbox', body), { p, items, bench, mine, teacher: isT(), putIn, passed: passedNow, pick, reload: (id) => drawAns(id) });
  }
  async function passedNow() { const r = await bench.judge(); if (!r) return null; if (r.passed < r.total) { UI.toast('現在的積木還沒通過全部測資，不能當成解法', 'bad'); return null; } return r; }
  on(body, 'click', '[data-open]', () => { opened++; show('hint'); const l = $$('.hint', body).pop(); l && l.scrollIntoView({ block: 'nearest' }); });
  on(body, 'click', '[data-addway]', (e, t) => busy(t, async () => {
    const r = await passedNow(); if (!r) return; const f = await UI.form('加一種解法', Ways.fields(), '加入', `會存成 ${styleName(r.style)} 版。之後切到另一版，再用「換成我現在的積木」補上。`); if (!f) return;
    const { id } = await api('PUT', `problems/${p.id}/solution`, { style: r.style, xml: r.xml, ...f }); p.ways++; UI.toast('新解法加好了'); await drawAns(id);
  }));
  on(body, 'click', '[data-old]', (e, t) => { const s = p.subs[+t.dataset.old]; putIn(s.style, s.xml); });
  on(body, 'click', '[data-peek]', () => { Local.peek(p.id); p.can_solution = true; show('ans'); });
  on(body, 'click', '[data-go]', (e, t) => show(t.dataset.go));
  on(body, 'click', '[data-ask]', (e, t) => busy(t, askTeacher));
  on(body, 'click', '[data-note]', (e, t) => { if (!CB.focusBlock(bench.ws, t.dataset.note)) UI.toast('這塊積木已經不在工作區了。可以從下面的作答紀錄載入當時的版本。'); });
  on(body, 'click', '[data-fix]', (e, t) => { const r = p.reviews.find((x) => x.id === +t.dataset.fix); showBlocks('老師改過的積木', r.xml, '放進我的工作區', () => putIn(r.style, r.xml)); });
  on(body, 'click', '[data-load]', (e, t) => busy(t, async () => { const s = await api('GET', 'submissions/' + t.dataset.load); if (await putIn(s.style, s.xml)) UI.toast('已載入那次的積木'); }));
  async function putIn(st, xml) { if (CB.count(bench.ws) && !await UI.confirm('會取代現在工作區的積木，要繼續嗎？', '取代')) return false; if (st !== bench.style) { localStorage.setItem('style', st); bench.mount(st, xml, true); } else bench.setXml(xml); return true; }
  $('.tabs', el).onclick = (e) => { const t = e.target.closest('[data-t]'); t && busy(null, () => show(t.dataset.t)); };
  $('.side-toggle', el).onclick = () => { el.firstElementChild.classList.toggle('noside'); dispatchEvent(new Event('resize')); };
  await show(tab);
  return () => bench.destroy();
};
const VERDICT = { good: '做得很好', revise: '再改一下', note: '老師的建議' };
function showBlocks(title, xml, okText, okFn) {
  const m = UI.modal(title, h`<div class="pic scroll"></div>`, { wide: 1, foot: h`<button class="btn" data-x>關閉</button>${okText ? h`<button class="btn primary" id="ok">${okText}</button>` : ''}` });
  CB.picture($('.pic', m.el), xml, { maxH: 4000 }); const b = $('#ok', m.el); if (b) b.onclick = () => { m.close(); okFn(); }; return m;
}

/* ---------- 測驗 ---------- */
Views.exams = async (el, q) => {
  await loadBank(); const lv = level(), sets = {}; S.bank.problems.filter((p) => isRace(p) && (p.level === lv || p.level === '共同')).forEach((p) => (sets[p.set_name] = sets[p.set_name] || []).push(p));
  const [d, my] = S.me ? await Promise.all([api('GET', 'exams'), api('GET', 'my')]) : [{ items: [], active: [], now: 0 }, { attempts: [] }];
  el.innerHTML = h`<div class="page"><h1>測驗</h1>${d.active.map((a) => h`<a class="note-bar warn" href="#/exam/${a.id}">${icon('clock')}<span>「${a.title}」${a.deadline > d.now ? '還在計時，點這裡回去作答' : '時間到了，點這裡看成績'}</span></a>`)}
    ${d.items.length ? h`<section><h2>老師派的測驗</h2><ul class="rows">${d.items.map((e) => { const soon = e.opens && e.opens > d.now, over = e.closes && e.closes <= d.now; return h`<li><div><b>${e.title}</b><span>${e.problem_ids.length} 題・${e.minutes} 分鐘${e.closes ? '・' + fmtTime(e.closes) + ' 截止' : ''}</span>${e.mine ? h`<a class="btn sm" href="#/exam/${e.mine.id}">${e.mine.submitted ? '看成績' : '繼續'}</a>` : soon ? h`<small>${fmtTime(e.opens)} 開始</small>` : over ? h`<small>已截止</small>` : h`<button class="btn sm primary" data-exam="${e.id}" data-n="${e.problem_ids.length}" data-m="${e.minutes}" data-title="${e.title}">開始作答</button>`}</div></li>`; })}</ul></section>` : ''}
    <section><div class="h-row"><h2>自己來一場模擬賽</h2>${levelSeg()}</div><p class="intro">題目和比賽一樣，計時作答。作答時只能用範例測資，交卷後才會用全部測資評分。</p>
      <div class="sets">${Object.entries(sets).map(([n, ps]) => { const ok = ps.filter((p) => stat(p.id) === 'ok').length; return h`<button data-set="${n}" data-n="${ps.length}"><b>${n.replace(/國[小中]組$/, '')}</b><small>${ps.length} 題${ok ? `・做過 ${ok} 題` : ''}</small></button>`; })}</div></section>
    ${my.attempts.filter((a) => a.submitted).length ? h`<section><h2>考過的</h2><ul class="rows">${my.attempts.filter((a) => a.submitted).map((a) => h`<li><a href="#/exam/${a.id}"><b>${a.title}</b><span>${a.results ? `全對 ${Object.values(a.results).filter((x) => x.passed === x.total).length}／${a.problem_ids.length} 題` : '還沒評分'}</span><small>${fmtTime(a.started)}</small></a></li>`)}</ul></section>` : ''}</div>`.s;
  const pg = $('.page', el); bindLevel(pg, () => Views.exams(el, q));
  on(pg, 'click', '[data-set]', async (e, t) => {
    if (!S.me) return go('#/login'); const n = +t.dataset.n, r = await UI.form('模擬賽：' + t.dataset.set, [{ k: 'm', label: '作答時間（分鐘）', type: 'number', value: Math.min(180, Math.max(30, n * 15)), required: 1 }], '開始計時', `共 ${n} 題。按下開始就會計時，關掉網頁也不會停。`); if (!r) return;
    busy(t, async () => go('#/exam/' + (await api('POST', 'attempts', { set: t.dataset.set, minutes: r.m })).id));
  });
  on(pg, 'click', '[data-exam]', async (e, t) => { if (!await UI.confirm(`「${t.dataset.title}」共 ${t.dataset.n} 題，${t.dataset.m} 分鐘。只能考一次，按下開始就會計時。`, '開始作答')) return; busy(t, async () => go('#/exam/' + (await api('POST', 'attempts', { exam_id: +t.dataset.exam })).id)); });
};
async function judgeAttempt(a, onStep) {
  const out = {};
  for (const p of a.problems) {
    onStep && onStep(p); const ans = a.answers[p.id]; if (!ans) { out[p.id] = { passed: 0, why: '沒有作答', empty: 1 }; continue; }
    const ws = CB.headless(ans.style, ans.xml); let r;
    try { const w = CB.precheck(ws); if (w) r = { passed: 0, why: w }; else { const R = await Judge.all(CB.code(ws), p.tests), b = R.find((v) => !v.ok); r = { passed: R.filter((v) => v.ok).length, why: b ? b.why : '' }; } } catch (e) { r = { passed: 0, why: '積木沒有接好，不能執行' }; }
    ws.dispose(); out[p.id] = r;
  }
  return out;
}
Views.exam = async (el, q, id) => {
  await loadBank(); let a = await api('GET', 'attempts/' + id); const skew = a.now - Date.now() / 1000, left = () => Math.ceil(a.deadline - skew - Date.now() / 1000);
  if (!a.submitted && a.owner && left() > 0) return takeExam(el, a, left);
  if (!a.submitted && (a.owner || isT())) { await api('POST', `attempts/${id}/submit`); a = await api('GET', 'attempts/' + id); }
  if (a.submitted && !a.results) { el.innerHTML = h`<div class="page center"><h1>評分中…</h1><p id="jp" class="muted"></p></div>`.s; const r = await judgeAttempt(a, (p) => { const x = $('#jp', el); if (x) x.textContent = p.title; }); await api('POST', `attempts/${id}/results`, { results: r }); a = await api('GET', 'attempts/' + id); S.bank = null; await loadBank(); }
  const R = a.results || {}, full = a.problems.filter((p) => R[p.id] && R[p.id].passed === R[p.id].total).length, tp = a.problems.reduce((s, p) => s + (R[p.id] ? R[p.id].passed : 0), 0), tt = a.problems.reduce((s, p) => s + p.nt, 0);
  el.innerHTML = h`<div class="page"><a class="back" href="${isT() && a.exam_id ? '#/t/exam/' + a.exam_id : '#/exams'}">${icon('left')}回測驗</a><h1>${a.title}</h1><p class="score"><b>${full}</b>／${a.problems.length} 題全對　<b>${tp}</b>／${tt} 組測資通過${a.owner ? '' : `　（${a.student}）`}</p>
    <ul class="rows res">${a.problems.map((p, i) => { const r = R[p.id] || { passed: 0, total: p.nt }; return h`<li><div><span class="pill ${r.passed === r.total ? 'ok' : 'no'}">${r.passed}／${r.total}</span><b>${i + 1}. ${p.title}</b><span class="clip">${r.why || ''}</span>${a.answers[p.id] ? h`<button class="btn sm" data-see="${p.id}">看${a.owner ? '我' : '學生'}的積木</button>` : ''}${a.owner ? h`<a class="btn sm" href="#/p/${p.id}">${r.passed === r.total ? '看解說' : '訂正'}</a>` : ''}</div></li>`; })}</ul>${isT() ? h`<button class="btn" id="re">重新評分</button>` : ''}</div>`.s;
  on($('.page', el), 'click', '[data-see]', (e, t) => showBlocks(S.byId[t.dataset.see].title, a.answers[t.dataset.see].xml));
  const re = $('#re', el); if (re) re.onclick = () => busy(re, async () => { await api('POST', `attempts/${id}/results`, { results: await judgeAttempt(a) }); UI.toast('重新評分完成'); Views.exam(el, q, id); });
};
function takeExam(el, a, left) {
  let cur = 0, bench = null, ended = false, saving = Promise.resolve(), warned = false;
  el.innerHTML = h`<div class="solve exam"><aside class="side"><div class="s-head"><div class="timer" role="timer">${icon('clock')}<b></b></div><h1>${a.title}</h1><div class="qnav"></div></div><div class="s-body" tabindex="0"></div><div class="s-foot"><button class="btn primary wide" id="hand">交卷</button></div></aside><button class="side-toggle" aria-label="收起或展開題目">${icon('left')}</button><main class="work"></main></div>`.s;
  const nav = () => { $('.qnav', el).innerHTML = a.problems.map((p, i) => h`<button data-i="${i}" class="${a.answers[p.id] ? 'done' : ''}" aria-pressed="${i === cur}" title="${p.title}">${i + 1}</button>`.s).join(''); };
  const save = (xml, st) => {
    const p = a.problems[cur]; if (!a.answers[p.id] && CB.signature(xml) === CB.signature(CB.emptyXml(st))) return; a.answers[p.id] = { style: st, xml }; nav(); const me = bench;
    saving = saving.then(() => api('PUT', `attempts/${a.id}/answer`, { problem_id: p.id, style: st, xml })).then(() => me && me.saved('已儲存'), (e) => { if (!ended) { me && me.saved('還沒存到伺服器'); UI.toast('這次沒有存成功：' + e.message, 'bad'); } });
  };
  function open(i) {
    if (bench) bench.destroy(); cur = i; const p = a.problems[i], ans = a.answers[p.id]; $('.work', el).innerHTML = '';
    $('.s-body', el).innerHTML = h`<article class="prose"><h2>${i + 1}. ${p.title}</h2>${formatBody(p.body)}</article>`.s; $('.s-body', el).scrollTop = 0;
    const st = ans ? ans.style : prefStyle();
    bench = createBench($('.work', el), { name: p.title, style: st, xml: ans ? ans.xml : '', tests: p.tests, onChange: save, judgeLabel: '測範例', judge: async (r) => UI.toast(r.passed === r.total ? '範例都對了。交卷後會用更多測資評分。' : '範例還沒全對', r.passed === r.total ? '' : 'bad'),
      switchStyle: async (s, xml) => { if (CB.count(bench.ws) && !xml && !await UI.confirm(`測驗中每題只交一份。換成 ${styleName(s)} 版會清掉這題現在的積木，要換嗎？`, '換過去', true)) return; localStorage.setItem('style', s); bench.mount(s, xml || '', true); } });
    nav();
  }
  async function hand(auto) {
    if (ended) return; bench.flush();
    if (!auto) { const n = a.problems.filter((p) => !a.answers[p.id]).length; if (!await UI.confirm(n ? `還有 ${n} 題沒有作答。確定要交卷嗎？` : '交卷後就不能再改了，確定嗎？', '交卷')) return; }
    ended = true; clearInterval(tm); await saving; bench.destroy(); bench = null; $$('dialog').forEach((d) => d.remove()); if (auto) UI.toast('時間到，自動交卷');
    await busy(null, async () => { await api('POST', `attempts/${a.id}/submit`); await Views.exam(el, {}, a.id); });
  }
  const tick = () => { const s = Math.max(0, left()); $('.timer b', el).textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; $('.timer', el).classList.toggle('hot', s < 300); if (s === 300 && !warned) { warned = true; UI.toast('剩下 5 分鐘'); } if (s <= 0) hand(true); };
  const tm = setInterval(tick, 1000); on($('.qnav', el), 'click', '[data-i]', (e, t) => { if (+t.dataset.i !== cur) open(+t.dataset.i); });
  $('#hand', el).onclick = () => hand(false); $('.side-toggle', el).onclick = () => { el.firstElementChild.classList.toggle('noside'); dispatchEvent(new Event('resize')); };
  open(0); tick(); return () => { clearInterval(tm); ended = true; if (bench) { bench.destroy(); bench = null; } };
}

/* ---------- 解題技巧 ---------- */
Views.tips = async (el, q) => {
  const d = await api('GET', 'articles'), cats = ['解題技巧', '考試相關資訊', 'Scratch 與 Blockly', '題目解說', '公告'].filter((c) => d.items.some((a) => a.category === c)), c = q.c || (ISWEB ? cats[0] : ''); // 自學版沒有「全部」，預設第一類
  const list = d.items.filter((a) => !c || a.category === c);
  el.innerHTML = h`<div class="page"><div class="h-row"><h1>${ISWEB ? c || '知識庫' : '解題技巧'}</h1>${isT() ? h`<a class="btn primary" href="#/t/article/new">${icon('plus')}寫一篇</a>` : ''}</div>${cats.length > 1 ? h`<div class="chips big">${ISWEB ? '' : h`<a class="chip" href="#/tips" aria-current="${!c}">全部</a>`}${cats.map((x) => h`<a class="chip" href="#/tips?c=${x}" aria-current="${c === x}">${x}</a>`)}</div>` : ''}
    ${list.length ? h`<ul class="arts">${list.map((a) => h`<li><a href="#/tip/${a.id}"><h2>${a.pinned ? h`<span class="pin">${icon('pin')}<span class="sr">置頂</span></span>` : ''}${a.title}${a.published ? '' : h` <span class="tag">草稿</span>`}</h2><p>${a.summary}</p>${ISWEB ? '' : h`<small>${a.author}・${ago(a.updated)}${a.problem ? `・題目：${a.problem}` : ''}</small>`}</a></li>`)}</ul>` : empty('還沒有文章。')}</div>`.s;
};
Views.tip = async (el, q, id) => {
  const a = await api('GET', 'articles/' + id); document.title = a.title + '｜' + SITE;
  el.innerHTML = h`<div class="page read"><a class="back" href="#/tips${ISWEB ? '?c=' + a.category : ''}">${icon('left')}${ISWEB ? a.category : '解題技巧'}</a><h1>${a.title}</h1><p class="meta" ${ISWEB ? raw('hidden') : ''}><span>${a.author}</span><span>${fmtTime(a.updated)}</span>${a.published ? '' : h`<span class="tag">草稿，學生看不到</span>`}${isT() ? h`<a href="#/t/article/${a.id}">編輯</a>` : ''}</p>${a.problem_id ? h`<a class="note-bar" href="#/p/${a.problem_id}">${icon('right')}<span>這篇在講「${a.problem}」，點這裡去做這題</span></a>` : ''}<article class="prose">${markdown(a.body)}</article></div>`.s;
  renderPics(el);
};
Views.tipRules = async () => { const d = await api('GET', 'articles'), a = d.items.find((x) => /輸入和輸出的規則/.test(x.title)); go(a ? '#/tip/' + a.id : '#/tips'); };

/* ---------- 我的紀錄 ---------- */
Views.me = async (el) => {
  if (!S.me) return go('#/login'); await loadBank(true); const d = await api('GET', 'my'), solvedN = Object.values(S.bank.status).filter((x) => x.ok).length, tr = Object.entries(S.bank.status).filter(([i, x]) => !x.ok && S.byId[i]).sort((a, b) => b[1].t - a[1].t);
  el.innerHTML = h`<div class="page"><div class="h-row"><h1>我的紀錄</h1><span class="acts"><button class="btn sm" id="pw">改密碼</button><button class="btn sm" id="out">登出</button></span></div><p class="score"><b>${solvedN}</b> 題通過　<b>${tr.length}</b> 題練習中　<span class="muted">${S.me.name}${S.cls ? '・' + S.cls : ''}・帳號 ${S.me.username}</span></p>
    ${d.reviews.length ? h`<section><h2>老師的回饋</h2><ul class="rows">${d.reviews.slice(0, 20).map((r) => h`<li><a href="#/p/${r.problem_id}?tab=fb">${r.seen ? '' : h`<span class="badge">新</span>`}<b>${r.title}</b><span class="clip">${VERDICT[r.verdict]}${r.comment ? '：' + r.comment : ''}</span><small>${ago(r.created)}</small></a></li>`)}</ul></section>` : ''}
    ${tr.length ? h`<section><h2>還沒解開的題目</h2><ul class="plist">${tr.slice(0, 20).map(([i, x]) => { const p = S.byId[i]; return h`<li class="t${topicNo(p.topic)}"><a href="#/p/${i}">${mark(i)}<b>${p.title}</b><span class="tp">${topicName(p.topic)}</span><span class="set">${x.n ? `試了 ${x.n} 次` : '有草稿'}</span><small>${ago(x.t)}</small></a></li>`; })}</ul></section>` : ''}
    <section><h2>各主題進度</h2>${pathGrid(level())}</section>
    ${d.subs.length ? h`<section><h2>最近作答</h2><ul class="rows">${d.subs.slice(0, 30).map((s) => h`<li><a href="#/p/${s.problem_id}"><span class="pill ${s.passed === s.total ? 'ok' : 'no'}">${s.passed}／${s.total}</span><b>${s.title}</b><span>${styleName(s.style)}${s.source === 'exam' ? '・測驗' : ''}</span><small>${ago(s.created)}</small></a></li>`)}</ul></section>` : empty('還沒有作答紀錄。', h`<a class="btn primary" href="#/">開始第一題</a>`)}</div>`.s;
  $('#out', el).onclick = logout; $('#pw', el).onclick = changePw;
};
async function changePw() { const r = await UI.form('改密碼', [{ k: 'old', label: '目前的密碼', type: 'password', required: 1, ac: 'current-password' }, { k: 'new', label: '新密碼（至少 6 個字）', type: 'password', required: 1, ac: 'new-password' }], '儲存'); if (r) busy(null, async () => { await api('POST', 'password', r); UI.toast('密碼改好了'); }); }
async function logout() { await busy(null, () => api('POST', 'logout')); S.bank = null; await refreshMe(); go('#/'); route(); }
