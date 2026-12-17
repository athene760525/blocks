/* 路由、導覽列、登入 */
'use strict';
const ROUTES = [
  [/^\/$/, 'home'], [/^\/path$/, 'path'], [/^\/bank$/, 'bank'], [/^\/p\/(\d+)$/, 'problem'], [/^\/exams$/, 'exams'], [/^\/exam\/(\d+)$/, 'exam'], [/^\/tips$/, 'tips'], [/^\/tip\/(\d+)$/, 'tip'], [/^\/tip-rules$/, 'tipRules'], [/^\/about$/, 'about'], [/^\/guide$/, 'guide'], [/^\/me$/, 'me'], [/^\/login$/, 'login'], [/^\/setup$/, 'setup'],
  [/^\/t$/, 'tHome', 1], [/^\/t\/queue$/, 'tQueue', 1], [/^\/t\/review\/(\d+)$/, 'tReview', 1], [/^\/t\/classes$/, 'tClasses', 1], [/^\/t\/class\/(\d+)$/, 'tClass', 1], [/^\/t\/problems$/, 'tProblems', 1], [/^\/t\/problem\/(\d+|new)$/, 'tProblem', 1], [/^\/t\/exams$/, 'tExams', 1], [/^\/t\/exam\/(\d+)$/, 'tExam', 1], [/^\/t\/exam-edit\/(\d+|new)$/, 'tExamEdit', 1], [/^\/t\/article\/(\d+|new)$/, 'tArticle', 1], [/^\/t\/account$/, 'tAccount', 1],
];
const NAV_S = [['#/', '今天'], ['#/path', '學習路徑'], ['#/bank', '題庫'], ['#/exams', '測驗'], ['#/tips', '解題技巧']];
/* 學生自學版的頁首選單：目前不放（功能都在首頁的卡片）。要放回來，把下一行的 [] 換成第二行 // 後面的內容 */
const NAV_W = [];
// [['#/path', '學習路徑'], ['#/bank', '練習題庫'], ['#/exams', '模擬測驗'], ['#/me', '我的學習記錄'], ['#/tips', '知識庫', [['#/tips?c=解題技巧', '解題技巧'], ['#/tips?c=考試相關資訊', '考試相關資訊']]]];
const NAV_T = [['#/t', '總覽'], ['#/t/queue', '批改'], ['#/t/classes', '班級'], ['#/t/problems', '題目'], ['#/t/exams', '測驗'], ['#/tips', '解題技巧'], ['#/bank', '題庫']];

async function refreshMe() { const d = await api('GET', 'me'); S.me = d.user; S.setup = d.setup; S.local = d.local; S.cls = d.class || ''; S.url = d.url || ''; S.n = d.unread || d.waiting || 0; drawNav(); }
function drawNav() {
  const cur = '#' + (location.hash.slice(1).split('?')[0] || '/'), act = (u) => cur === u || (u === '#/bank' && /^#\/p\//.test(cur)) || (u === '#/t/queue' && /review/.test(cur)) || (u === '#/t/classes' && /class\//.test(cur)) || (u === '#/t/problems' && /\/problem\//.test(cur)) || (/exams$/.test(u) && /\/exam/.test(cur)) || (u === '#/tips' && /\/(tip|article)\//.test(cur));
  const t = isT();
  $('#nav').innerHTML = h`<a class="logo" href="#/"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 8a3 3 0 013-3h4l2 2.5h4L19 5h6a3 3 0 013 3v5H4z" fill="#ffb020"/><path d="M4 14.5h24V20a3 3 0 01-3 3h-6l-2 2.5h-4L11 23H7a3 3 0 01-3-3z" fill="#5b9bff"/></svg>${ISWEB ? h`<span><b>${SITE}</b><small>${SUBTITLE}</small></span>` : h`<span>積木解題道場</span>`}</a><nav aria-label="主選單">${(t ? NAV_T : ISWEB ? NAV_W : NAV_S).map(([u, n, sub]) => sub ? h`<div class="dd"><a href="${sub[0][0]}" aria-haspopup="true" ${act(u) ? raw('aria-current="page"') : ''}>${n}<span class="dd-arrow" aria-hidden="true">▾</span></a><div class="dd-menu">${sub.map(([su, sn]) => h`<a href="${su}">${sn}</a>`)}</div></div>` : h`<a href="${u}" ${act(u) ? raw('aria-current="page"') : ''}>${n}${S.n && (u === '#/t/queue') ? h`<span class="badge">${S.n}</span>` : ''}</a>`)}</nav>
    ${ISWEB ? '' : S.me ? h`<a class="who" href="${t ? '#/t/account' : '#/me'}">${S.me.name}${!t && S.n ? h`<span class="badge" title="未讀回饋">${S.n}</span>` : ''}</a>` : h`<a class="who btn sm" href="${S.setup ? '#/setup' : '#/login'}">${S.setup ? '老師設定' : '登入'}</a>`}`.s;
}
let leaveFn = null, seq = 0, curHash = location.hash, skip = false;
async function route() {
  if (skip) { skip = false; return; }
  if (leaveFn && leaveFn.leave && leaveFn.leave() && location.hash !== curHash) {
    const to = location.hash; skip = true; history.replaceState(null, '', curHash); skip = false;
    if (!await UI.confirm('還有沒送出的內容，離開就會不見。', '離開', true)) return; leaveFn.leave = null; history.replaceState(null, '', to);
  }
  const my = ++seq; curHash = location.hash; const [path, qs] = (location.hash.slice(1) || '/').split('?'); const q = Object.fromEntries(new URLSearchParams(qs || ''));
  if (leaveFn) { try { leaveFn(); } catch (e) { console.error(e); } leaveFn = null; } $$('dialog,.compose').forEach((d) => d.remove());
  if (S.setup && S.local && path === '/' && !sessionStorage.getItem('skipsetup')) { sessionStorage.setItem('skipsetup', 1); return go('#/setup'); }
  const el = document.createElement('div'); el.id = 'app'; $('#app').replaceWith(el); el.innerHTML = '<div class="loading" aria-label="載入中"><i></i><i></i><i></i></div>'; document.title = SITE; scrollTo(0, 0); drawNav();
  const hit = ROUTES.map(([re, v, t]) => [re.exec(path), v, t]).find((x) => x[0]);
  document.body.dataset.view = hit ? hit[1] : '';
  try {
    if (!hit) { el.innerHTML = h`<div class="page center">${empty('找不到這一頁。', h`<a class="btn primary" href="#/">回首頁</a>`)}</div>`.s; return; }
    if (hit[2] && !isT()) return go('#/login');
    const fn = await Views[hit[1]](el, q, ...hit[0].slice(1));
    if (my !== seq) { if (typeof fn === 'function') fn(); } else leaveFn = typeof fn === 'function' ? fn : null;
  } catch (e) {
    if (my !== seq) return; if (!e.status && !e.offline) console.error(e);
    if (e.status === 401) { S.me = null; drawNav(); }
    el.innerHTML = h`<div class="page center">${empty(e.message, h`<button class="btn primary" id="again">再試一次</button> <a class="btn" href="#/">回首頁</a>`)}</div>`.s; $('#again', el).onclick = () => route();
  }
}

Views.login = async (el, q) => {
  if (S.me) return go('#/'); const join = q.m === 'join';
  el.innerHTML = h`<div class="page auth"><h1>${join ? '用班級代碼加入' : '登入'}</h1><form class="form">${join ? h`<label>班級代碼<input name="code" required maxlength="6" autocomplete="off" class="code" value="${q.code || ''}"></label><label>姓名<input name="name" required maxlength="40" autocomplete="name"></label>` : ''}
    <label>帳號${join ? '（自己取，用英文或數字）' : ''}<input name="username" required maxlength="40" autocomplete="username" autocapitalize="none"></label><label>密碼${join ? '（至少 6 個字）' : ''}<input name="password" type="password" required autocomplete="${join ? 'new-password' : 'current-password'}"></label><p class="err" role="alert"></p><button class="btn primary wide">${join ? '加入班級' : '登入'}</button></form>
    <p>${join ? h`已經有帳號了？<a href="#/login">登入</a>` : h`老師有給班級代碼？<a href="#/login?m=join">加入班級</a>`}</p>${join ? '' : h`<p class="muted">忘記密碼的話，請老師幫你重設。</p>`}</div>`.s;
  authForm(el, join ? 'join' : 'login');
};
Views.setup = async (el) => {
  if (!S.setup) return go('#/login');
  el.innerHTML = h`<div class="page auth"><h1>建立第一個老師帳號</h1>${S.local ? h`<p class="muted">網站第一次啟動，還沒有老師。設定好就能建立班級、批改作答。</p><form class="form"><label>姓名（學生會看到，例如：林老師）<input name="name" required maxlength="40"></label><label>帳號（英文或數字）<input name="username" required maxlength="40" autocomplete="username" autocapitalize="none"></label><label>密碼（至少 6 個字）<input name="password" type="password" required minlength="6" autocomplete="new-password"></label><p class="err" role="alert"></p><button class="btn primary wide">完成設定</button></form>` : h`<p>為了安全，第一次設定只能在「執行網站的那台電腦」上操作。請在那台電腦用 localhost 開啟網站。</p>`}</div>`.s;
  if (S.local) authForm(el, 'setup');
};
function authForm(el, path) {
  const f = $('form', el); $('input', f).focus();
  f.onsubmit = async (e) => { e.preventDefault(); const b = $('button', f); b.disabled = true; $('.err', f).textContent = '';
    try { await api('POST', path, Object.fromEntries(new FormData(f))); S.bank = null; await refreshMe(); await mergeGuest(); go(isT() ? '#/t' : '#/'); } catch (er) { $('.err', f).textContent = er.message; } finally { b.disabled = false; } };
}
/** 登入前在這台電腦寫的積木，登入後帶進帳號（帳號裡已經有的不覆蓋） */
async function mergeGuest() {
  const ks = Object.keys(localStorage).filter((k) => k.startsWith('d:0:')); if (!ks.length || !S.me || isT()) return;
  await loadBank(true);
  for (const k of ks.slice(0, 40)) { const [, , pid, style] = k.split(':'); try { if (!S.bank.status[pid]) await api('PUT', 'drafts', { problem_id: +pid, style, xml: JSON.parse(localStorage.getItem(k)).xml }); localStorage.removeItem(k); } catch (e) { /* 帶不進來就留在本機 */ } }
  localStorage.removeItem('guest'); S.bank = null;
}
addEventListener('hashchange', route);
addEventListener('beforeunload', (e) => { if (leaveFn && leaveFn.leave && leaveFn.leave()) { e.preventDefault(); e.returnValue = ''; } });
(async () => { try { await refreshMe(); } catch (e) { UI.toast(e.message, 'bad'); } await route(); })();
