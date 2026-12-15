/* 學生自學版：沒有伺服器。題目放在 data/*.js，進度存在這台電腦的瀏覽器 */
'use strict';
const WEB = true;
const Local = (() => {
  const DB = window.WEBDB, now = () => Math.floor(Date.now() / 1000), KEY = 'web:v1';
  const fail = (m, st = 404) => { const e = new Error(m); e.status = st; return e; };
  let st; try { st = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* 壞掉就重新開始 */ }
  st = Object.assign({ name: '', status: {}, subs: [], peek: {}, attempts: [], seq: 1, note: {}, rep: {} }, st);
  /** 空間不夠時，從最舊的紀錄開始丟掉積木，成績保留 */
  function put(k, v) {
    for (;;) {
      try { localStorage.setItem(k, v); return; } catch (e) {
        const x = [...st.subs].reverse().find((s) => s.xml);
        if (!x) throw fail('這台電腦的瀏覽器空間不夠，沒有存成功。請先到「我的學習記錄」備份。', 507);
        delete x.xml; const j = JSON.stringify(st); if (k === KEY) v = j; else try { localStorage.setItem(KEY, j); } catch (e2) { /* 下一輪再試 */ }
      }
    }
  }
  const save = () => put(KEY, JSON.stringify(st));
  const wait = {};
  /** 每個資料檔約 20 題，用到才載入。用 <script> 載入，直接從資料夾打開也能用 */
  function chunk(id) {
    const k = DB.where[id]; if (k == null) return Promise.reject(fail('找不到這一題'));
    return wait[k] = wait[k] || new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = `data/p${k}.js?v=${window.WEBVER || ''}`; s.onload = ok;
      s.onerror = () => { delete wait[k]; s.remove(); no(fail('題目檔案讀不進來。請確認 data 資料夾和 index.html 放在一起，再試一次。')); };
      document.head.append(s);
    });
  }
  const full = async (id) => { await chunk(id); return DB.p[id]; };
  const running = () => st.attempts.find((a) => !a.submitted && a.deadline > now());
  const samples = (t) => t.length > 2 ? t.slice(0, 2) : t.slice(0, 1), copy = (x) => JSON.parse(JSON.stringify(x));
  const attempt = (id) => { const a = st.attempts.find((x) => x.id === +id); if (!a) throw fail('找不到這份測驗'); return a; };
  const meta = (id) => DB.problems.find((p) => p.id === +id) || {};

  function add(pid, style, passed, total, xml, source) {
    const ok = passed === total, s = st.status[pid] || { ok: 0, n: 0 }, t = now();
    st.status[pid] = { best: Math.max(s.best || 0, Math.floor(passed * 100 / total)), ok: ok || s.ok ? 1 : 0, n: s.n + 1, t, ...(s.ok ? { at: s.at, try: s.try } : ok ? { at: t, try: s.n + 1 } : {}) };
    if (ok) st.subs.forEach((x) => { if (x.problem_id === pid && x.style === style) delete x.xml; }); // 同一版只留最新一份通過的積木
    st.subs.unshift({ id: st.seq++, problem_id: pid, style, passed, total, created: t, source, ...(ok ? { xml } : {}) });
    // 每題最新一次通過要留著給成績卡用，其他舊紀錄超過 400 筆就清掉
    const keep = new Set(); st.subs = st.subs.filter((x, i) => { const first = x.passed === x.total && !keep.has(x.problem_id); if (first) keep.add(x.problem_id); return first || i < 400; });
  }

  const R = [
    ['GET', /^me$/, () => ({ user: { id: 1, role: 'student', name: st.name, username: '' }, setup: false, unread: 0 })],
    ['GET', /^bank$/, () => ({ problems: DB.problems, paths: DB.paths, status: copy(st.status) })],
    ['GET', /^problems\/(\d+)$/, async (b, id) => {
      const a = running(); if (a && a.problem_ids.includes(+id)) throw fail('這一題正在你的測驗裡，交卷後才能練習', 403);
      const p = await full(id), s = st.status[id];
      return { ...meta(id), body: p.body, tests: p.tests, guide: p.guide, ways: p.ways.length, can_solution: !!(s && s.ok || st.peek[id]), articles: [], drafts: {}, reviews: [], subs: copy(st.subs.filter((x) => x.problem_id === +id)) };
    }],
    ['GET', /^problems\/(\d+)\/solution$/, async (b, id) => ({ items: (await full(id)).ways.map((w, i) => ({ id: i + 1, author: '', ...w })) })],
    ['PUT', /^drafts$/, (b) => { put(`d:1:${b.problem_id}:${b.style}`, JSON.stringify({ xml: b.xml, t: now() })); return {}; }],
    ['POST', /^submissions$/, (b) => { add(b.problem_id, b.style, b.passed, meta(b.problem_id).nt, b.xml, 'practice'); save(); return { id: st.seq - 1 }; }],
    ['GET', /^submissions\/(\d+)$/, (b, id) => { const x = st.subs.find((s) => s.id === +id); if (!x || !x.xml) throw fail('這次的積木已經沒有保留了'); return copy(x); }],
    ['GET', /^my$/, () => ({ subs: st.subs.map((x) => ({ ...x, title: meta(x.problem_id).title })), reviews: [], attempts: copy(st.attempts) })],
    ['GET', /^exams$/, () => ({ items: [], active: copy(st.attempts.filter((a) => !a.submitted)), now: now() })],
    ['GET', /^articles$/, () => ({ items: DB.articles })],
    ['GET', /^articles\/(\d+)$/, (b, id) => { const a = DB.articles.find((x) => x.id === +id); if (!a) throw fail('找不到這篇文章'); return a; }],
    ['POST', /^attempts$/, (b) => {
      if (running()) throw fail('你還有一份測驗沒交卷，先完成它吧', 409);
      const ids = DB.problems.filter((p) => p.set_name === b.set).sort((x, y) => x.no - y.no).slice(0, 20).map((p) => p.id), id = st.seq++;
      st.attempts.unshift({ id, title: '模擬賽：' + b.set, problem_ids: ids, started: now(), deadline: now() + Math.min(300, Math.max(5, +b.minutes || 90)) * 60, answers: {}, submitted: null, results: null }); save(); return { id };
    }],
    ['GET', /^attempts\/(\d+)$/, async (b, id) => {
      const a = attempt(id), ps = [];
      for (const i of a.problem_ids) { const p = await full(i); ps.push({ ...meta(i), body: p.body, nt: p.tests.length, tests: a.submitted ? p.tests : samples(p.tests) }); }
      return { ...copy(a), problems: ps, now: now(), owner: true, student: st.name };
    }],
    ['PUT', /^attempts\/(\d+)\/answer$/, (b, id) => { const a = attempt(id); if (a.submitted || now() > a.deadline + 30) throw fail('測驗時間已經結束', 403); a.answers[b.problem_id] = { style: b.style, xml: b.xml }; save(); return {}; }],
    ['POST', /^attempts\/(\d+)\/submit$/, (b, id) => { const a = attempt(id); if (!a.submitted) a.submitted = Math.min(now(), a.deadline); save(); return {}; }],
    ['POST', /^attempts\/(\d+)\/results$/, (b, id) => {
      const a = attempt(id), first = !a.results; a.results = {};
      for (const [k, r] of Object.entries(b.results)) { const total = meta(k).nt; a.results[k] = { passed: r.passed, total, why: r.why }; if (first && a.answers[k]) add(+k, a.answers[k].style, r.passed, total, a.answers[k].xml, 'exam'); }
      save(); return {};
    }],
  ];
  api = async (method, path, body) => { // 取代 ui.js 裡連伺服器的版本
    for (const [m, re, fn] of R) { const x = m === method && re.exec(path); if (x) return fn(body || {}, ...x.slice(1)); }
    throw fail('自學版沒有這個功能');
  };
  return {
    state: st, save,
    peek(id) { st.peek[id] = now(); save(); },
    setName(n) { st.name = n.trim().slice(0, 20); save(); },
    backup() { const d = {}; for (const k of Object.keys(localStorage)) if (k === KEY || /^d:1:/.test(k)) d[k] = localStorage.getItem(k); return JSON.stringify({ app: 'contest-web', v: 1, d }); },
    restore(text) {
      const bad = () => fail('這不是自學版的備份檔'); let d, main;
      try { const o = JSON.parse(text); if (o.app !== 'contest-web') throw bad(); d = Object.entries(o.d); main = JSON.parse(o.d[KEY]); } catch (e) { throw bad(); }
      if (!main || !Array.isArray(main.subs) || !Array.isArray(main.attempts) || !main.status || d.some(([k, v]) => typeof v !== 'string' || !(k === KEY || /^d:1:\d+:(scratch|blockly)$/.test(k)))) throw bad();
      Object.keys(localStorage).filter((k) => /^d:1:/.test(k)).forEach((k) => localStorage.removeItem(k));
      d.forEach(([k, v]) => localStorage.setItem(k, v)); location.reload();
    },
  };
})();
