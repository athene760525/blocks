/* 測資評測：在 Web Worker 執行，再把結果翻成看得懂的說明 */
'use strict';
const WORKER = URL.createObjectURL(new Blob(["for(const k of ['fetch','XMLHttpRequest','WebSocket','EventSource','importScripts','indexedDB','caches'])try{Object.defineProperty(self,k,{value:undefined})}catch(e){}\n/* 學生程式的隔離執行環境。\n   伺服器對這個檔案回應 CSP connect-src 'none'，所以積木程式無法連線、也碰不到頁面。 */\n'use strict';\nconst AsyncFunction = (async () => {}).constructor;\nlet resume = null, delayMs = 0, stepping = false;\n\nclass Stop extends Error {}\n\nonmessage = async (e) => {\n  const m = e.data;\n  if (m.type === 'speed') { delayMs = m.delay; stepping = m.step; if (!stepping && resume) { resume(); resume = null; } return; }\n  if (m.type === 'step') { if (resume) { resume(); resume = null; } return; }\n  if (m.type !== 'run') return;\n  delayMs = m.delay || 0; stepping = !!m.step;\n\n  const tape = m.tape, known = m.inputs != null, limit = known ? m.inputs : tape.length;\n  const log = [], prints = [];\n  let pos = 0, read = 0, outBytes = 0, ops = 0, over = 0;\n\n  const conv = (v) => (v.trim() !== '' && !isNaN(v) && v.replace(/[+\\-.]/g, '').length <= 15) ? Number(v) : v;\n  const __in = async (msg, type) => {\n    // 知道有幾筆輸入時，輸入獨立計數，才能指出「邊讀邊輸出」；\n    // 不知道時與比賽平台相同：輸入與輸出共用同一條資料序列\n    const at = known ? read : pos;\n    let v;\n    if (at >= limit) { over++; v = ''; if (over > 2000) throw new Stop('輸入資料已經讀完，程式還在一直詢問。'); }\n    else v = tape[at];\n    pos++; read++;\n    log.push(['in', v, String(msg == null ? '' : msg)]);\n    if (m.live) postMessage({ type: 'io', io: log[log.length - 1] });\n    return type === 'NUMBER' ? Number(v) : type === 'TEXT' ? v : conv(v);\n  };\n  const __out = async (v) => {\n    const s = String(v); pos++; outBytes += s.length + 1;\n    if (log.length > 20000 || outBytes > 400000) throw new Stop('輸出太多次了，程式可能停不下來。檢查迴圈的結束條件。');\n    log.push(['out', s]);\n    if (m.live) postMessage({ type: 'io', io: log[log.length - 1] });\n  };\n  const __print = (v) => { if (prints.length < 300) { prints.push(String(v)); if (m.live) postMessage({ type: 'print', text: String(v) }); } };\n  const delay = async () => {};\n  const __hl = async (id, vars) => {\n    if (++ops > 200000) return;\n    postMessage({ type: 'hl', id, vars });\n    if (stepping) await new Promise((r) => { resume = r; });\n    else if (delayMs) await new Promise((r) => setTimeout(r, delayMs));\n  };\n  try {\n    const fn = new AsyncFunction('__in', '__out', '__print', 'delay', '__hl', 'postMessage', 'self', 'globalThis', m.code);\n    await fn(__in, __out, __print, delay, __hl, undefined, undefined, undefined);\n    postMessage({ type: 'done', log, prints });\n  } catch (err) {\n    postMessage({ type: 'done', log, prints, error: err instanceof Stop ? err.message : String(err && err.message || err), stop: err instanceof Stop });\n  }\n};\n"], { type: 'text/javascript' }));
const Judge = (() => {
  const TIMEOUT = 8000;
  function run(code, { tape = [], inputs = null, delay = 0, step = false, live = false, timeout = TIMEOUT, on } = {}) {
    const w = new Worker(WORKER); let timer, finish;
    const promise = new Promise((resolve) => {
      let last = Date.now(); const io = [];
      finish = (r) => { clearTimeout(timer); w.terminate(); resolve(r); };
      const arm = () => { clearTimeout(timer); if (timeout) timer = setTimeout(() => finish({ log: io, prints: [], timeout: true, error: '程式跑太久，可能停不下來' }), timeout); };
      w.onmessage = (e) => { const m = e.data; if (m.type === 'done') return finish(m); if (m.type === 'io') io.push(m.io); if (m.type === 'hl' && (delay || step)) arm(); on && on(m); };
      w.onerror = (e) => { e.preventDefault(); finish({ log: io, prints: [], error: e.message }); };
      arm(); w.postMessage({ type: 'run', code, tape, inputs, delay, step, live });
    });
    return { promise, stop: () => finish({ log: [], prints: [], stopped: true, error: '已停止' }), step: () => w.postMessage({ type: 'step' }), speed: (d, s) => w.postMessage({ type: 'speed', delay: d, step: s }) };
  }
  const split = (s) => s.split(';');

  function verdict(test, r) {
    const all = split(test.s), got = r.log.map((x) => x[1]);
    const n = test.n == null ? r.log.filter((x) => x[0] === 'in').length : test.n;
    const inp = all.slice(0, n), want = all.slice(n), outs = r.log.filter((x) => x[0] === 'out').map((x) => x[1]), read = r.log.filter((x) => x[0] === 'in').length;
    let firstOut = r.log.findIndex((x) => x[0] === 'out'); if (firstOut < 0) firstOut = r.log.length;
    const mixed = r.log.slice(firstOut).some((x) => x[0] === 'in');
    const ok = !r.error && (test.n == null ? got.join(';').trim() === test.s.trim() : read === n && !mixed && outs.join(';').trimEnd() === want.join(';').trimEnd());
    const v = { ok, inputs: inp, want, outs, read, n, error: r.error || '', note: test.note || '' };
    if (!ok) v.why = explain(v, { mixed, known: test.n != null, timeout: r.timeout });
    return v;
  }
  function explain(v, { mixed, known, timeout }) {
    const { outs, want, read, n } = v, same = outs.join(';') === want.join(';');
    if (timeout) return '程式一直停不下來。檢查「重複」積木：結束條件有沒有機會成立？迴圈裡有沒有改變計數的變數？';
    if (v.error) {
      const m = /(\S+) is not defined/.exec(v.error), u = /undefined|null/.test(v.error);
      return m ? '有積木用到還沒設定的東西，檢查變數或空著的格子。' : u ? '程式拿到「沒有東西」的值。檢查清單的項目編號有沒有超出範圍、變數有沒有先設定。' : /Unexpected|Invalid/.test(v.error) ? '有積木的格子是空的，把它補上再試。' : v.error;
    }
    if (!outs.length) return '程式跑完了，但沒有輸出任何東西。檢查輸出積木有沒有放在「如果」裡面、條件有沒有成立。';
    if (outs.some((o) => /undefined|NaN/.test(o))) return '輸出出現 undefined 或 NaN：有變數沒先設初始值、清單項目超出範圍，或把文字拿去計算。';
    if (known && same && read < n) return `答案對了，但還有 ${n - read} 筆輸入沒有讀。比賽規定要把輸入全部讀完，再輸出答案。`;
    if (known && read > n) return `程式多讀了 ${read - n} 次輸入。檢查迴圈次數是不是多了一次。`;
    if (known && same && mixed) return '答案對了，但是邊讀邊輸出。比賽規定要先讀完全部輸入，再開始輸出。可以先把答案存進清單。';
    if (known && read < n) return `還有 ${n - read} 筆輸入沒有讀。檢查迴圈次數。`;
    if (want.length > 1 && outs.length < want.length && [' ', '', ',', '\n', ', '].some((s) => want.join(s) === outs.join(s))) return '數字都對，但黏在一起輸出了。每個值要各用一次輸出積木。';
    if (want.length === 1 && outs.length > 1 && [' ', ''].some((s) => outs.join(s) === want[0])) return '內容對了，但這題要組合成一整串，一次輸出。用「字串組合」接起來。';
    if (outs.length !== want.length) return `應該輸出 ${want.length} 個值，你輸出了 ${outs.length} 個。`;
    if (outs.every((o, i) => o.trim() === want[i].trim())) return '內容對了，但多了或少了空白。';
    if (outs.every((o, i) => o === want[i] || (o !== '' && want[i] !== '' && Math.abs(Number(o) - Number(want[i])) < 1e-6))) return '很接近！這是小數誤差。先把數字放大成整數計算，最後再除回來，或用四捨五入。';
    if ([...outs].sort().join(';') === [...want].sort().join(';')) return '值都對，但順序不一樣。';
    const i = outs.findIndex((o, k) => o !== want[k]);
    return outs.length > 1 ? `第 ${i + 1} 個輸出不一樣。` : '答案不一樣。拿這組輸入用手算一次，再按「慢慢跑」看變數怎麼變。';
  }
  async function all(code, tests, onEach) {
    const out = [];
    for (let i = 0; i < tests.length; i++) {
      const t = tests[i], r = await run(code, { tape: split(t.s), inputs: t.n == null ? null : t.n, timeout: TIMEOUT }).promise;
      const v = verdict(t, r); out.push(v); onEach && onEach(v, i);
      if (r.timeout) { for (let j = i + 1; j < tests.length; j++) { const s = { ok: false, skipped: true, inputs: split(tests[j].s).slice(0, tests[j].n || 0), want: split(tests[j].s).slice(tests[j].n || 0), outs: [], note: tests[j].note || '', why: '前一組停不下來，這組先跳過。' }; out.push(s); onEach && onEach(s, j); } break; }
    }
    return out;
  }
  return { run, all, verdict, split };
})();
