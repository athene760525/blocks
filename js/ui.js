/* 共用工具：安全樣板、API、對話框、題目排版、文章 Markdown */
'use strict';
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const escHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const flat = (v) => v == null || v === false || v === true ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(flat).join('') : escHtml(v);
/** h`...` 會自動跳脫所有插入的文字，避免學生或題目內容變成 HTML */
const h = (st, ...vals) => new Safe(st.reduce((a, x, i) => a + x + (i < vals.length ? /aria-\w+="$/.test(x) ? escHtml(String(vals[i])) : flat(vals[i]) : ''), ''));
const raw = (s) => new Safe(s);
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const on = (el, ev, q, fn) => el.addEventListener(ev, (e) => { const t = e.target.closest(q); if (t && el.contains(t)) fn(e, t); });
const debounce = (f, ms) => { let t; const g = (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; g.cancel = () => clearTimeout(t); return g; };

const ICONS = {
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  check: '<path d="M4.5 12.5l5 5 10-11"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', undo: '<path d="M8 5L4 9l4 4M4 9h10a6 6 0 010 12h-3"/>', redo: '<path d="M16 5l4 4-4 4M20 9H10a6 6 0 000 12h3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', more: '<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
  slow: '<path d="M6 5v14M11 5v14l9-7z"/>', step: '<path d="M6 5v14l9-7zM19 5v14"/>', ask: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 10.5h7"/>', left: '<path d="M14.5 5l-7 7 7 7"/>', right: '<path d="M9.5 5l7 7-7 7"/>', down: '<path d="M5 9.5l7 7 7-7"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9V16h7v-2.1A6 6 0 0012 3z"/>',
};
const icon = (n) => raw(`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`);

let leaving = false; // 網頁正要關閉時，用 keepalive 讓最後一次存檔送得出去
addEventListener('pagehide', () => { leaving = true; }, true); addEventListener('pageshow', () => { leaving = false; });
async function api(method, path, body, { blob } = {}) {
  let r;
  try {
    const data = blob ? body : body ? JSON.stringify(body) : undefined;
    r = await fetch('/api/' + path, { method, keepalive: leaving && !blob && (!data || new Blob([data]).size < 60000), headers: { 'X-App': '1', ...(body && !blob ? { 'Content-Type': 'application/json' } : {}) }, body: data });
  } catch (e) { const er = new Error('連不上伺服器。檢查網路，或請老師確認網站有開著。'); er.offline = true; throw er; }
  let d = {}; try { d = await r.json(); } catch (e) { /* 非 JSON 回應 */ }
  if (!r.ok) { const er = new Error(d.error || '伺服器沒有回應，請再試一次'); er.status = r.status; throw er; }
  return d;
}

const UI = (() => {
  function toast(msg, kind = '') {
    let box = $('#toasts'); const t = document.createElement('div');
    t.className = 'toast ' + kind; t.setAttribute('role', 'status'); t.textContent = msg; box.append(t);
    setTimeout(() => t.classList.add('out'), kind === 'bad' ? 5200 : 3200); setTimeout(() => t.remove(), kind === 'bad' ? 5600 : 3600);
  }
  /** 開啟對話框，回傳 {el, close, done}；done 在關閉時以結果完成 */
  function modal(title, body, { wide, foot } = {}) {
    const d = document.createElement('dialog'); d.className = 'modal' + (wide ? ' wide' : '');
    d.innerHTML = h`<div class="m-head"><h2>${title}</h2><button class="icon-btn" data-x aria-label="關閉">${icon('x')}</button></div><div class="m-body">${body}</div>${foot ? h`<div class="m-foot">${foot}</div>` : ''}`;
    document.body.append(d); let res; const done = new Promise((r) => { res = r; });
    const close = (v) => { if (d.open) d.close(); d.remove(); res(v); };
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); on(d, 'click', '[data-x]', () => close());
    d.showModal(); return { el: d, close, done };
  }
  function form(title, fields, ok = '確定', intro = '') {
    const m = modal(title, h`<form class="form" id="mf">${intro ? h`<p class="muted">${intro}</p>` : ''}${fields.map((f) => h`<label>${f.label}${f.type === 'textarea' ? h`<textarea name="${f.k}" rows="${f.rows || 5}" placeholder="${f.ph || ''}" ${f.required ? 'required' : ''}>${f.value || ''}</textarea>` : h`<input name="${f.k}" type="${f.type || 'text'}" value="${f.value || ''}" placeholder="${f.ph || ''}" autocomplete="${f.ac || 'off'}" ${f.required ? 'required' : ''}>`}${f.hint ? h`<small>${f.hint}</small>` : ''}</label>`)}</form>`,
      { foot: h`<button class="btn" data-x>取消</button><button class="btn primary" type="submit" form="mf">${ok}</button>` });
    $('form', m.el).onsubmit = (e) => { e.preventDefault(); m.close(Object.fromEntries(new FormData(e.target))); };
    const i = $('input,textarea', m.el); i && i.focus(); i && i.select && i.select();
    return m.done;
  }
  const prompt = async (msg, def) => { const r = await form(msg, [{ k: 'v', label: '', value: def || '', required: 1 }]); return r ? r.v : null; };
  function confirm(msg, ok = '確定', danger) {
    const m = modal('確認一下', h`<p>${msg}</p>`, { foot: h`<button class="btn" data-x>取消</button><button class="btn ${danger ? 'danger' : 'primary'}" id="ok">${ok}</button>` });
    $('#ok', m.el).onclick = () => m.close(true); $('#ok', m.el).focus(); return m.done.then(Boolean);
  }
  const alert = (msg) => { const m = modal('提醒', h`<p>${msg}</p>`, { foot: h`<button class="btn primary" data-x>知道了</button>` }); return m.done; };
  return { toast, modal, form, prompt, confirm, alert };
})();

/** 按鈕執行中會停用，失敗時顯示原因 */
async function busy(btn, fn) {
  if (btn && btn.disabled) return; if (btn) btn.disabled = true;
  try { return await fn(); } catch (e) { UI.toast(e.message, 'bad'); if (!e.status && !e.offline) console.error(e); } finally { if (btn) btn.disabled = false; }
}
const fmtTime = (t) => { const d = new Date(t * 1000), n = new Date(), p = (x) => String(x).padStart(2, '0'), hm = p(d.getHours()) + ':' + p(d.getMinutes()); return d.toDateString() === n.toDateString() ? '今天 ' + hm : (d.getFullYear() !== n.getFullYear() ? d.getFullYear() + '/' : '') + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm; };
const ago = (t) => { const s = Date.now() / 1000 - t; return s < 60 ? '剛剛' : s < 3600 ? Math.floor(s / 60) + ' 分鐘前' : s < 86400 ? Math.floor(s / 3600) + ' 小時前' : s < 86400 * 14 ? Math.floor(s / 86400) + ' 天前' : fmtTime(t); };
const starsOf = (n) => h`<span class="stars" aria-label="難度 ${n} 星">${raw('★'.repeat(n || 1))}<i>${raw('★'.repeat(Math.max(0, 4 - (n || 1))))}</i></span>`;
const topicName = (t) => (t || '').replace(/^T\d+ /, '');
const topicNo = (t) => +(/^T(\d+)/.exec(t || '') || [0, 0])[1];
const styleName = (s) => s === 'scratch' ? 'Scratch' : 'Blockly';
const download = (name, text, type = 'text/plain') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
const pickFile = (accept) => new Promise((r) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => r(i.files[0]); i.click(); });

/** 題目文字 → 分段、範例卡、對齊表格 */
function formatBody(text) {
  const L = text.split('\n'), out = []; let para = [];
  const flush = () => { if (para.length) { out.push(h`<p>${para.map((x, i) => h`${i ? raw('<br>') : ''}${x}`)}</p>`); para = []; } };
  const isIn = (l) => /^(範例)?輸入$/.test(l), isOut = (l) => /^(範例)?輸出$/.test(l);
  for (let i = 0; i < L.length; i++) {
    const l = L[i].trim();
    if (isIn(l)) {
      let j = i + 1; const a = [], b = [], c = [];
      while (j < L.length && !isOut(L[j].trim())) a.push(L[j++]);
      if (j < L.length) {
        j++; while (j < L.length && L[j].trim()) b.push(L[j++]);
        while (j < L.length && !L[j].trim()) j++;
        if (j < L.length && /^範例說明$/.test(L[j].trim())) j++;
        while (j < L.length && !/^範例\s*[\d一二三四五六七八九十]*[：:]?$/.test(L[j].trim()) && !isIn(L[j].trim())) c.push(L[j++]);
        const prev = para.length && /^範例/.test(para[para.length - 1]) ? para.pop() : '範例'; flush();
        const tr = (x) => x.join('\n').trim(), note = tr(c);
        out.push(h`<figure class="sample"><figcaption>${prev.replace(/[：:]$/, '')}</figcaption><div class="io"><div><b>輸入</b><pre>${tr(a)}</pre></div><div><b>輸出</b><pre>${tr(b)}</pre></div></div>${note ? h`<p class="why">${note.split('\n').map((x, k) => h`${k ? raw('<br>') : ''}${x}`)}</p>` : ''}</figure>`);
        i = j - 1; continue;
      }
    }
    if (/\S {3,}\S|\t/.test(L[i])) {
      const t = []; while (i < L.length && /\S {3,}\S|\t/.test(L[i])) t.push(L[i++].trim().split(/ {3,}|\t+/)); i--;
      if (t.length > 1) { flush(); out.push(h`<div class="scroll"><table class="grid"><tr>${t[0].map((c) => h`<th>${c}</th>`)}</tr>${t.slice(1).map((r) => h`<tr>${r.map((c) => h`<td>${c}</td>`)}</tr>`)}</table></div>`); continue; }
      para.push(t[0].join('　')); continue;
    }
    const m = /^(輸入說明|輸出說明|輸入格式|輸出格式|提示|規則說明|任務規則|限制)[：:]\s*(.*)$/.exec(l);
    if (m) { flush(); out.push(h`<h4>${m[1]}</h4>`); if (m[2]) para.push(m[2]); continue; }
    if (!l) { flush(); continue; }
    para.push(l);
  }
  flush(); return out;
}

/** 解題思路的一個段落（文字、表格、圖） */
function formatGuide(items) {
  return items.map((x) => {
    if (typeof x === 'string') {
      if (/^[■└]/.test(x)) return h`<div class="tree ${x[0] === '└' ? 'in' : ''}">${x.replace(/^[■└]\s*/, '')}</div>`;
      if (/^(規則|第) ?[\d一二三四五六七八九十]+ ?(段)?[：:]/.test(x) || /^[①-⑨]/.test(x) || x.length < 16 && /[？?]$/.test(x)) return h`<h5>${x}</h5>`;
      return h`<p>${x}</p>`;
    }
    if (x.t) return h`<div class="scroll"><table class="grid"><tr>${x.t[0].map((c) => h`<th>${c}</th>`)}</tr>${x.t.slice(1).map((r) => h`<tr>${r.map((c) => h`<td>${c}</td>`)}</tr>`)}</table></div>`;
    if (x.i) return h`<a href="${x.i}" target="_blank"><img class="flow" loading="lazy" src="${x.i}" alt="解題流程圖"></a>`;
    return '';
  });
}

/** 小型 Markdown：先跳脫再套格式，所以文章裡不會有可執行的 HTML */
function markdown(src) {
  const pics = [];
  src = String(src).replace(/\r/g, '').replace(/^```blocks[ \t]*\n([\s\S]*?)\n```[ \t]*$/gm, (_, x) => { pics.push(x); return `\u0001${pics.length - 1}\u0001`; });
  const url = (u) => /^(https?:\/\/|\/uploads\/|\/static\/|#\/)/.test(u) ? u : '#';
  const inline = (t) => escHtml(t).replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, a, u) => `<img loading="lazy" src="${url(u)}" alt="${a}">`)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, a, u) => `<a href="${url(u)}"${u[0] === '#' ? '' : ' target="_blank" rel="noopener"'}>${a}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  const L = src.split('\n'), out = []; let i = 0;
  while (i < L.length) {
    const l = L[i]; let m;
    if (!l.trim()) { i++; continue; }
    if ((m = /^\u0001(\d+)\u0001$/.exec(l.trim()))) { out.push(`<div class="blockpic" data-xml="${escHtml(pics[+m[1]])}"></div>`); i++; continue; }
    if (/^```/.test(l)) { const b = []; i++; while (i < L.length && !/^```/.test(L[i])) b.push(L[i++]); i++; out.push(`<pre>${escHtml(b.join('\n'))}</pre>`); continue; }
    if ((m = /^(#{1,4})\s+(.*)$/.exec(l))) { const n = Math.min(5, m[1].length + 1); out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++; continue; }
    if (/^\|.*\|\s*$/.test(l)) { const r = []; while (i < L.length && /^\|.*\|\s*$/.test(L[i])) r.push(L[i++].trim().slice(1, -1).split('|').map((x) => x.trim())); const rows = r.filter((x) => !x.every((c) => /^:?-+:?$/.test(c))); out.push(`<div class="scroll"><table class="grid"><tr>${rows[0].map((c) => `<th>${inline(c)}</th>`).join('')}</tr>${rows.slice(1).map((x) => `<tr>${x.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</table></div>`); continue; }
    if (/^>\s?/.test(l)) { const b = []; while (i < L.length && /^>\s?/.test(L[i])) b.push(L[i++].replace(/^>\s?/, '')); out.push(`<blockquote>${b.map(inline).join('<br>')}</blockquote>`); continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) { const ol = /^\s*\d/.test(l), b = []; while (i < L.length && /^\s*([-*]|\d+\.)\s+/.test(L[i])) b.push(L[i++].replace(/^\s*([-*]|\d+\.)\s+/, '')); out.push(`<${ol ? 'ol' : 'ul'}>${b.map((x) => `<li>${inline(x)}</li>`).join('')}</${ol ? 'ol' : 'ul'}>`); continue; }
    const b = []; while (i < L.length && L[i].trim() && !/^(#{1,4}\s|>|\||```|\u0001|\s*([-*]|\d+\.)\s)/.test(L[i])) b.push(L[i++]);
    if (!b.length) b.push(L[i++]);
    out.push(`<p>${b.map(inline).join('<br>')}</p>`);
  }
  return raw(out.join('\n'));
}
function renderPics(el) { $$('.blockpic[data-xml]', el).forEach((d) => { const x = d.dataset.xml; d.removeAttribute('data-xml'); CB.picture(d, x); }); }
