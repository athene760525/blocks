/* 網頁 Scratch 積木 ⇄ 桌面版 Scratch（.sb3）。
   toIR 把網頁積木翻成 MIT Scratch 的積木樹；pack 存成 .sb3；
   simulate 用 MIT Scratch 的運算規則執行同一棵樹，檢查桌面版會不會得到一樣的結果；
   read 把 .sb3 讀回網頁積木。 */
'use strict';
const SB3 = (() => {
  const OUT = 'cs_output';
  // ---- 積木樹的小工具：值是 {lit}、{var}、{list}、{arg} 或積木 {op, in, f, sub} ----
  const L = (v) => ({ lit: String(v) });
  const V = (name) => ({ var: name });
  const B = (op, inp = {}, f = {}, sub) => ({ op, in: inp, f, ...(sub ? { sub } : {}) });
  const not = (x) => B('operator_not', { OPERAND: x });
  const BOOL = /^operator_(gt|lt|equals|and|or|not|contains)$|^data_listcontainsitem$/;

  // ================= 網頁積木 → Scratch 積木樹 =================
  function toIR(ws) {
    const notes = [], vars = new Set(), lists = new Set(), procs = {};
    const names = new Set(ws.getAllVariables().map((v) => v.name));
    const fresh = (base) => { let n = base, i = 1; while (names.has(n)) n = base + (++i); names.add(n); return n; };
    const outName = fresh('輸出');
    const note = (s) => { if (!notes.includes(s)) notes.push(s); };
    const vn = (b) => { const f = b.getField('VAR'), m = f && f.getVariable && f.getVariable(); return m ? m.name : f ? f.getText() : '變數'; };
    const V_ = (b) => { const n = vn(b); vars.add(n); return n; };
    const L_ = (b) => { const n = vn(b); lists.add(n); return n; };
    const val = (b, n) => { const t = b.getInputTargetBlock(n); return t ? expr(t) : L(''); };
    const cond = (b, n) => {
      const t = b.getInputTargetBlock(n); if (!t) return null;
      const e = expr(t, true); return e.op && BOOL.test(e.op) || e.barg ? e : not(B('operator_equals', { OPERAND1: e, OPERAND2: L('0') }));
    };
    const FALSE = () => B('operator_equals', { OPERAND1: L('1'), OPERAND2: L('0') }), TRUE = () => B('operator_equals', { OPERAND1: L('1'), OPERAND2: L('1') });
    const num2 = (op, a, b) => B(op, { NUM1: a, NUM2: b });
    const math = (f, x) => B('operator_mathop', { NUM: x }, { OPERATOR: f });
    function expr(b, wantBool) {
      const g = (n) => b.getFieldValue(n), v = (n) => val(b, n);
      switch (b.type) {
        case 'text_noquotes': case 'text': return L(g('TEXT'));
        case 'math_number': return L(g('NUM'));
        case 'variables_get_other': return V(V_(b));
        case 'variables_get_array': return { list: L_(b) };
        case 'javascript_data_input_get_scratch': return B('sensing_answer');
        case 'javascript_variable_ns_scratch': return { arg: g('variableName') };
        case 'javascript_variable_boolean_scratch': return { arg: g('variableName'), barg: true };
        case 'logic_boolean': return wantBool ? (g('BOOL') === 'TRUE' ? TRUE() : FALSE()) : L(g('BOOL').toLowerCase());
        case 'logic_negate': return not(cond(b, 'BOOL') || FALSE());
        case 'logic_operation': return B(g('OP') === 'AND' ? 'operator_and' : 'operator_or', { OPERAND1: cond(b, 'A') || FALSE(), OPERAND2: cond(b, 'B') || FALSE() });
        case 'logic_compare': {
          const o = { OPERAND1: v('A'), OPERAND2: v('B') }, op = { EQ: 'equals', NEQ: 'equals', LT: 'lt', GTE: 'lt', GT: 'gt', LTE: 'gt' }[g('OP')], x = B('operator_' + op, o);
          return /^(NEQ|GTE|LTE)$/.test(g('OP')) ? not(x) : x;
        }
        case 'math_arithmetic':
          if (g('OP') === 'POWER') { note('「次方」在桌面版 Scratch 沒有對應的積木，改用重複相乘比較保險。'); return B('operator_round', { NUM: math('e ^', num2('operator_multiply', v('B'), math('ln', v('A')))) }); }
          return num2({ ADD: 'operator_add', MINUS: 'operator_subtract', MULTIPLY: 'operator_multiply', DIVIDE: 'operator_divide' }[g('OP')], v('A'), v('B'));
        case 'math_single': { const x = v('NUM'), o = g('OP'); return o === 'NEG' ? num2('operator_subtract', L(0), x) : math({ ROOT: 'sqrt', ABS: 'abs', LN: 'ln', LOG10: 'log', EXP: 'e ^', POW10: '10 ^' }[o], x); }
        case 'math_round': { const x = v('NUM'), o = g('OP'); return o === 'ROUND' ? B('operator_round', { NUM: x }) : math(o === 'ROUNDUP' ? 'ceiling' : 'floor', x); }
        case 'math_modulo': return num2('operator_mod', v('DIVIDEND'), v('DIVISOR'));
        case 'math_random_int': return B('operator_random', { FROM: v('FROM'), TO: v('TO') });
        case 'text_join_scratch': return B('operator_join', { STRING1: v('VALUE1'), STRING2: v('VALUE2') });
        case 'text_charAt_scratch': return B('operator_letter_of', { LETTER: v('WHERE'), STRING: v('VALUE') });
        case 'text_contain_scratch': return B('operator_contains', { STRING1: v('VALUE'), STRING2: v('FIND') });
        case 'text_length_scratch': return B('operator_length', { STRING: v('VALUE') });
        case 'list_itemoflist_scratch': return B('data_itemoflist', { INDEX: v('INDEX') }, { LIST: L_(b) });
        case 'list_lengthoflist_scratch': return B('data_lengthoflist', {}, { LIST: L_(b) });
        case 'list_listcontainsitem_scratch': return B('data_listcontainsitem', { ITEM: v('ITEM') }, { LIST: L_(b) });
        case 'list_itemnumoflist_scratch': return B('data_itemnumoflist', { ITEM: v('ITEM') }, { LIST: L_(b) });
      }
      note(`「${CB.label(ws, b.id)}」沒有對應的 Scratch 積木。`); return L('');
    }
    // 跳出／繼續：桌面版沒有這兩塊，改成用一個記號變數控制
    const jumps = (b, kinds) => { for (let x = b; x; x = x.getNextBlock()) { if (x.type === 'controls_flow_statements_scratch' && kinds.includes(x.getFieldValue('FLOW'))) return true; if (/^controls_if/.test(x.type) && inIf(x, kinds)) return true; } return false; };
    const inIf = (b, kinds) => ['statement_if', 'statement_else'].some((n) => b.getInput(n) && b.getInputTargetBlock(n) && jumps(b.getInputTargetBlock(n), kinds));
    const set = (n, x) => B('data_setvariableto', { VALUE: x }, { VARIABLE: n });
    const is = (n, x) => B('operator_equals', { OPERAND1: V(n), OPERAND2: L(x) });
    function stmts(first, loop) {
      const out = [];
      for (let b = first; b; b = b.getNextBlock()) {
        if (b.type === 'controls_flow_statements_scratch') { if (loop) out.push(set(b.getFieldValue('FLOW') === 'BREAK' ? loop.brk : loop.cnt, L(1))); return out; }
        const s = stmt(b, loop); if (s) out.push(...s);
        const n = b.getNextBlock();
        if (n && loop && /^controls_if/.test(b.type) && inIf(b, ['BREAK', 'CONTINUE'])) {
          const go = [loop.brk, loop.cnt].filter(Boolean).map((f) => is(f, 0)).reduce((a, c) => B('operator_and', { OPERAND1: a, OPERAND2: c }));
          out.push(B('control_if', { CONDITION: go }, {}, [stmts(n, loop)])); return out;
        }
      }
      return out;
    }
    function loopOf(b) {
      const body = b.getInputTargetBlock('DO'), hasB = body && jumps(body, ['BREAK']), hasC = body && jumps(body, ['CONTINUE']);
      if (!hasB && !hasC) return { pre: [], brk: null, body: () => stmts(body, null) };
      const l = { brk: hasB ? fresh('跳出') : null, cnt: hasC ? fresh('略過') : null };
      [l.brk, l.cnt].forEach((n) => n && vars.add(n));
      if (hasB) note('「跳出迴圈」在桌面版改用「' + l.brk + '」這個記號變數來控制，結果一樣。');
      if (hasC) note('「繼續下一次」在桌面版改用「' + l.cnt + '」這個記號變數來控制，結果一樣。');
      return { pre: hasB ? [set(l.brk, L(0))] : [], brk: l.brk, body: () => [...(hasC ? [set(l.cnt, L(0))] : []), ...stmts(body, l)] };
    }
    function stmt(b, loop) {
      const g = (n) => b.getFieldValue(n), v = (n) => val(b, n), st = (n) => stmts(b.getInputTargetBlock(n), loop);
      switch (b.type) {
        case 'javascript_start_scratch': case 'javascript_procedures_defnoreturn_scratch': return null;
        case 'javascript_data_input_scratch': return [B('sensing_askandwait', { QUESTION: v('TEXT') })];
        case 'javascript_data_output_scratch': case 'javascript_data_output': return [B('data_addtolist', { ITEM: v('TEXT') }, { LIST: OUT })];
        case 'javascript_console_scratch': return [B('looks_say', { MESSAGE: v('TEXT') })];
        case 'variables_set_other': return [set(V_(b), v('VALUE'))];
        case 'math_change_other': return [B('data_changevariableby', { VALUE: v('DELTA') }, { VARIABLE: V_(b) })];
        case 'controls_if_1_scratch': return [B('control_if', { CONDITION: cond(b, 'condition') }, {}, [st('statement_if')])];
        case 'controls_if_2_scratch': return [B('control_if_else', { CONDITION: cond(b, 'condition') }, {}, [st('statement_if'), st('statement_else')])];
        case 'controls_repeat_ext_scratch': {
          const l = loopOf(b); let body = l.body(); if (l.brk) body = [B('control_if', { CONDITION: is(l.brk, 0) }, {}, [body])];
          return [...l.pre, B('control_repeat', { TIMES: v('TIMES') }, {}, [body])];
        }
        case 'controls_whileUntil_scratch': {
          const l = loopOf(b), c0 = cond(b, 'BOOL') || FALSE(), c = g('MODE') === 'UNTIL' ? c0 : c0.op === 'operator_not' ? c0.in.OPERAND : not(c0);
          return [...l.pre, B('control_repeat_until', { CONDITION: l.brk ? B('operator_or', { OPERAND1: c, OPERAND2: is(l.brk, 1) }) : c }, {}, [l.body()])];
        }
        case 'list_addtolist_scratch': return [B('data_addtolist', { ITEM: v('ITEM') }, { LIST: L_(b) })];
        case 'list_deletealloflist_scratch': return [B('data_deletealloflist', {}, { LIST: L_(b) })];
        case 'list_insertatlist_scratch': return [B('data_insertatlist', { ITEM: v('ITEM'), INDEX: v('INDEX') }, { LIST: L_(b) })];
        case 'list_replaceitemoflist_scratch': return [B('data_replaceitemoflist', { INDEX: v('INDEX'), ITEM: v('ITEM') }, { LIST: L_(b) })];
        case 'list_deleteoflist_scratch': return [B('data_deleteoflist', { INDEX: v('INDEX') }, { LIST: L_(b) })];
        case 'javascript_procedures_callnoreturn_scratch': {
          const c = B('procedures_call'); c.proc = g('NAME');
          c.args = b.getVars().map((_, i) => { const t = b.getInputTargetBlock('ARG' + i); return t ? expr(t) : L(''); }); return [c];
        }
      }
      note(`「${CB.label(ws, b.id)}」沒有對應的 Scratch 積木，已略過。`); return null;
    }
    ws.getBlocksByType('javascript_procedures_defnoreturn_scratch', false).forEach((d) => {
      const ms = d.argumentVarModels_ || [];
      procs[d.getFieldValue('NAME')] = { args: d.getVars().map((a, i) => ({ name: a.replace(/^arg_/, ''), bool: !!ms[i] && ms[i].type === 'Boolean' })), body: stmts(d.getNextBlock(), null) };
    });
    const start = ws.getBlocksByType('javascript_start_scratch', false)[0];
    let main = start ? stmts(start.getNextBlock(), null) : [];
    // 桌面版按第二次綠旗時，變數會留著上一次的值，所以沒有先設定的要補上
    const need = new Set();
    const refs = (x, f) => {
      if (!x) return; if (x.var) f('v' + x.var); if (x.list) f('l' + x.list); if (!x.op) return;
      Object.values(x.in).forEach((y) => refs(y, f)); (x.args || []).forEach((y) => refs(y, f));
      if (x.f.LIST && x.f.LIST !== OUT && x.op !== 'data_deletealloflist') f('l' + x.f.LIST);
      if (x.op === 'data_changevariableby') f('v' + x.f.VARIABLE);
    };
    const scan = (list, done, seen) => list.forEach((s) => {
      refs(s, (k) => { if (!done.has(k)) need.add(k); });
      if (s.sub) s.sub.forEach((x) => scan(x, new Set(done), seen));
      if (s.proc && procs[s.proc] && !seen.includes(s.proc)) scan(procs[s.proc].body, done, [...seen, s.proc]);
      if (s.op === 'data_setvariableto') done.add('v' + s.f.VARIABLE);
      if (s.op === 'data_deletealloflist') done.add('l' + s.f.LIST);
    });
    scan(main, new Set(), []);
    main = [B('data_deletealloflist', {}, { LIST: OUT }), ...[...need].map((k) => k[0] === 'v' ? set(k.slice(1), L(0)) : B('data_deletealloflist', {}, { LIST: k.slice(1) })), ...main];
    return { main, procs, vars: [...vars], lists: [...lists], outName, notes };
  }

  // ================= 用 MIT Scratch 的規則執行 =================
  const RT = `
const $n=(v)=>{if(typeof v==='number')return Number.isNaN(v)?0:v;const n=Number(v);return Number.isNaN(n)?0:n};
const $b=(v)=>typeof v==='boolean'?v:typeof v==='string'?!(v===''||v==='0'||v.toLowerCase()==='false'):Boolean(v);
const $w=(v)=>v===null||typeof v==='string'&&v.trim().length===0;
const $c=(a,b)=>{let x=Number(a),y=Number(b);if(x===0&&$w(a))x=NaN;else if(y===0&&$w(b))y=NaN;if(isNaN(x)||isNaN(y)){const s=String(a).toLowerCase(),t=String(b).toLowerCase();return s<t?-1:s>t?1:0}if(x===Infinity&&y===Infinity||x===-Infinity&&y===-Infinity)return 0;return x-y};
const $i=(v,len)=>{if(typeof v!=='number'){if(v==='last')return len>0?len:0;if(v==='random'||v==='any')return len>0?1+Math.floor(Math.random()*len):0}v=Math.floor($n(v));return v<1||v>len?0:v};
const $mod=(a,b)=>{let r=a%b;if(r/b<0)r+=b;return r};
const $m=(f,n)=>({abs:()=>Math.abs(n),floor:()=>Math.floor(n),ceiling:()=>Math.ceil(n),sqrt:()=>Math.sqrt(n),ln:()=>Math.log(n),log:()=>Math.log(n)/Math.LN10,'e ^':()=>Math.exp(n),'10 ^':()=>Math.pow(10,n)}[f]||(()=>0))();
const $let=(i,s)=>{i=$n(i)-1;s=String(s);return i<0||i>=s.length?'':s.charAt(i)};
const $item=(l,i)=>{i=$i(i,l.length);return i?l[i-1]:''};
const $num=(l,x)=>{for(let i=0;i<l.length;i++)if($c(l[i],x)===0)return i+1;return 0};
const $has=(l,x)=>l.indexOf(x)>=0||$num(l,x)>0;
const $show=(l)=>l.join(l.every((x)=>typeof x==='string'&&x.length===1)?'':' ');
const $rnd=(a,b)=>{a=$n(a);b=$n(b);const lo=Math.min(a,b),hi=Math.max(a,b);return lo===hi?lo:Number.isInteger(lo)&&Number.isInteger(hi)?lo+Math.floor(Math.random()*(hi+1-lo)):Math.random()*(hi-lo)+lo};
let $ans='';const $v={},$l={};
const $ask=async(q)=>{$ans=String(await __in(q,'TEXT'))};
`;
  function simulate(ir) {
    const q = JSON.stringify; let k = 0;
    const X = (x) => {
      if (!x) return 'false'; if (x.lit !== undefined) return q(x.lit); if (x.var) return `$v[${q(x.var)}]`; if (x.list) return `$show($l[${q(x.list)}])`; if (x.arg !== undefined) return `$a[${q(x.arg)}]`;
      const i = (n) => X(x.in[n]), N = (n) => `$n(${i(n)})`, l = x.f.LIST && `$l[${q(x.f.LIST)}]`;
      switch (x.op) {
        case 'sensing_answer': return '$ans';
        case 'operator_add': return `(${N('NUM1')}+${N('NUM2')})`; case 'operator_subtract': return `(${N('NUM1')}-${N('NUM2')})`;
        case 'operator_multiply': return `(${N('NUM1')}*${N('NUM2')})`; case 'operator_divide': return `(${N('NUM1')}/${N('NUM2')})`;
        case 'operator_mod': return `$mod(${N('NUM1')},${N('NUM2')})`; case 'operator_round': return `Math.round(${N('NUM')})`;
        case 'operator_mathop': return `$m(${q(x.f.OPERATOR)},${N('NUM')})`; case 'operator_random': return `$rnd(${i('FROM')},${i('TO')})`;
        case 'operator_gt': return `($c(${i('OPERAND1')},${i('OPERAND2')})>0)`; case 'operator_lt': return `($c(${i('OPERAND1')},${i('OPERAND2')})<0)`; case 'operator_equals': return `($c(${i('OPERAND1')},${i('OPERAND2')})===0)`;
        case 'operator_and': return `($b(${i('OPERAND1')})&&$b(${i('OPERAND2')}))`; case 'operator_or': return `($b(${i('OPERAND1')})||$b(${i('OPERAND2')}))`; case 'operator_not': return `(!$b(${i('OPERAND')}))`;
        case 'operator_join': return `(String(${i('STRING1')})+String(${i('STRING2')}))`; case 'operator_letter_of': return `$let(${i('LETTER')},${i('STRING')})`;
        case 'operator_length': return `String(${i('STRING')}).length`; case 'operator_contains': return `String(${i('STRING1')}).toLowerCase().includes(String(${i('STRING2')}).toLowerCase())`;
        case 'data_itemoflist': return `$item(${l},${i('INDEX')})`; case 'data_lengthoflist': return `${l}.length`; case 'data_listcontainsitem': return `$has(${l},${i('ITEM')})`; case 'data_itemnumoflist': return `$num(${l},${i('ITEM')})`;
      }
      return '""';
    };
    const S = (list) => list.map((s) => {
      const i = (n) => X(s.in[n]), l = s.f.LIST && `$l[${q(s.f.LIST)}]`, v = s.f.VARIABLE && `$v[${q(s.f.VARIABLE)}]`, t = 't' + (++k);
      switch (s.op) {
        case 'sensing_askandwait': return `await $ask(${i('QUESTION')});`; case 'looks_say': return `__print(${i('MESSAGE')});`;
        case 'data_setvariableto': return `${v}=${i('VALUE')};`; case 'data_changevariableby': return `${v}=$n(${v})+$n(${i('VALUE')});`;
        case 'control_if': return `if($b(${i('CONDITION')})){${S(s.sub[0])}}`; case 'control_if_else': return `if($b(${i('CONDITION')})){${S(s.sub[0])}}else{${S(s.sub[1])}}`;
        case 'control_repeat': return `for(let ${t}=Math.round($n(${i('TIMES')}));${t}>0;${t}--){${S(s.sub[0])}}`; case 'control_repeat_until': return `while(!$b(${i('CONDITION')})){${S(s.sub[0])}}`;
        case 'data_addtolist': return s.f.LIST === OUT ? `await __out(${i('ITEM')});` : `{const x=${i('ITEM')};if(${l}.length<200000)${l}.push(x)}`;
        case 'data_deletealloflist': return s.f.LIST === OUT ? '' : `${l}=[];`;
        case 'data_deleteoflist': return `{const x=${i('INDEX')},i=$i(x,${l}.length);if(x==='all')${l}=[];else if(i)${l}.splice(i-1,1)}`;
        case 'data_insertatlist': return `{const x=${i('ITEM')},i=$i(${i('INDEX')},${l}.length+1);if(i)${l}.splice(i-1,0,x)}`;
        case 'data_replaceitemoflist': return `{const x=${i('ITEM')},i=$i(${i('INDEX')},${l}.length);if(i)${l}[i-1]=x}`;
        case 'procedures_call': { const p = ir.procs[s.proc]; return p ? `await $p[${q(s.proc)}]({${p.args.map((a, j) => `${q(a.name)}:${X(s.args[j] || L(''))}`).join(',')}});` : ''; }
      }
      return '';
    }).join('\n');
    return RT + ir.vars.map((n) => `$v[${q(n)}]=0;`).join('') + ir.lists.map((n) => `$l[${q(n)}]=[];`).join('')
      + `const $a={},$p={${Object.entries(ir.procs).map(([n, p]) => `${q(n)}:async($a)=>{${S(p.body)}}`).join(',')}};\n` + S(ir.main);
  }

  // ================= 積木樹 → project.json =================
  const BACK = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="#eef4fb"/></svg>';
  const CAST = '<svg xmlns="http://www.w3.org/2000/svg" width="90" height="100" viewBox="0 0 90 100"><rect x="10" y="22" width="70" height="56" rx="14" fill="#2f6fdb"/><rect x="20" y="34" width="50" height="28" rx="9" fill="#fff"/><circle cx="35" cy="48" r="5" fill="#16325c"/><circle cx="55" cy="48" r="5" fill="#16325c"/><path d="M45 22V8" stroke="#16325c" stroke-width="5" stroke-linecap="round"/><circle cx="45" cy="7" r="6" fill="#f2a33a"/><path d="M28 78v14M62 78v14" stroke="#16325c" stroke-width="8" stroke-linecap="round"/></svg>';
  const BACK_ID = '1ac639fb11ea35b040e24ad5569b6d1e', CAST_ID = '2b212923534d84c0aa4ed7bf7f05e2e2';
  const NUMS = { NUM: 4, NUM1: 4, NUM2: 4, FROM: 4, TO: 4, TIMES: 6, LETTER: 6, INDEX: 7 };
  function project(ir, title) {
    const blocks = {}, comments = {}, vid = {}, lid = { [OUT]: OUT }; let n = 0; const id = () => 'b' + (++n);
    ir.vars.forEach((v, i) => { vid[v] = 'v' + i; }); ir.lists.forEach((v, i) => { lid[v] = 'l' + i; });
    const lname = (l) => l === OUT ? ir.outName : l;
    const put = (x, parent, extra = {}) => {
      const me = id(), b = blocks[me] = { opcode: x.op, next: null, parent, inputs: {}, fields: {}, shadow: false, topLevel: false, ...extra };
      for (const [k, v] of Object.entries(x.f || {})) b.fields[k] = k === 'VARIABLE' ? [v, vid[v]] : k === 'LIST' ? [lname(v), lid[v]] : [v, null];
      for (const [k, v] of Object.entries(x.in || {})) { const e = enc(v, k, me); if (e) b.inputs[k] = e; }
      (x.sub || []).forEach((s, i) => { const f = chain(s, me); if (f) b.inputs[i ? 'SUBSTACK2' : 'SUBSTACK'] = [2, f]; });
      return me;
    };
    const enc = (v, k, me) => {
      if (!v) return null;
      const t = NUMS[k] || 10, bool = /^(CONDITION|OPERAND)$/.test(k) || /^OPERAND[12]$/.test(k) && /_(and|or)$/.test(blocks[me].opcode);
      if (v.lit !== undefined) return [1, [t !== 10 && v.lit !== '' && isNaN(v.lit) ? 10 : t, v.lit]];
      const r = v.var ? [12, v.var, vid[v.var]] : v.list ? [13, v.list, lid[v.list]] : v.arg !== undefined ? put({ op: v.barg ? 'argument_reporter_boolean' : 'argument_reporter_string_number', f: { VALUE: v.arg } }, me) : put(v, me);
      return bool ? [2, r] : [3, r, [t, '']];
    };
    const chain = (list, parent) => {
      let first = null, prev = null;
      list.forEach((s) => {
        const me = s.proc ? call(s, prev || parent) : put(s, prev || parent); if (!me) return;
        if (prev) blocks[prev].next = me; else first = me; prev = me;
      });
      return first;
    };
    const pnames = Object.keys(ir.procs), code = (p, name) => name.replace(/[%\\]/g, '') + p.args.map((a) => a.bool ? ' %b' : ' %s').join('');
    const call = (s, parent) => {
      const p = ir.procs[s.proc]; if (!p) return null; const ids = p.args.map((_, i) => `a${pnames.indexOf(s.proc)}_${i}`);
      const me = put({ op: 'procedures_call' }, parent, { mutation: { tagName: 'mutation', children: [], proccode: code(p, s.proc), argumentids: JSON.stringify(ids), warp: 'true' } });
      p.args.forEach((a, i) => { const e = enc(s.args[i], a.bool ? 'CONDITION' : 'ITEM', me); if (e && !(a.bool && e[0] === 1)) blocks[me].inputs[ids[i]] = e; });
      return me;
    };
    const hat = put({ op: 'event_whenflagclicked' }, null, { topLevel: true, x: 40, y: 40 }); blocks[hat].next = chain(ir.main, hat);
    comments.c1 = { blockId: hat, x: 420, y: 40, width: 300, height: 190, minimized: false, text: `${title || '積木解題道場'}\n\n每個答案會依序加進舞台上的「${ir.outName}」清單，這就是網頁版的「說出」。\n按綠旗後，把輸入資料一個一個打進去。${ir.notes.length ? '\n\n' + ir.notes.join('\n') : ''}` };
    blocks[hat].comment = 'c1';
    Object.entries(ir.procs).forEach(([name, p], i) => {
      const ids = p.args.map((_, j) => `a${i}_${j}`), d = put({ op: 'procedures_definition' }, null, { topLevel: true, x: 820, y: 40 + i * 420 });
      const proto = put({ op: 'procedures_prototype' }, d, { shadow: true, mutation: { tagName: 'mutation', children: [], proccode: code(p, name), argumentids: JSON.stringify(ids), argumentnames: JSON.stringify(p.args.map((a) => a.name)), argumentdefaults: JSON.stringify(p.args.map((a) => a.bool ? 'false' : '')), warp: 'true' } });
      p.args.forEach((a, j) => { blocks[proto].inputs[ids[j]] = [1, put({ op: a.bool ? 'argument_reporter_boolean' : 'argument_reporter_string_number', f: { VALUE: a.name } }, proto, { shadow: true })]; });
      blocks[d].inputs.custom_block = [1, proto]; blocks[d].next = chain(p.body, d);
    });
    const cos = (name, a, x, y) => ({ assetId: a, name, bitmapResolution: 1, md5ext: a + '.svg', dataFormat: 'svg', rotationCenterX: x, rotationCenterY: y });
    const base = { currentCostume: 0, sounds: [], volume: 100 };
    return {
      targets: [
        { isStage: true, name: 'Stage', variables: Object.fromEntries(ir.vars.map((v) => [vid[v], [v, 0]])), lists: Object.fromEntries([[OUT, [ir.outName, []]], ...ir.lists.map((v) => [lid[v], [v, []]])]), broadcasts: {}, blocks: {}, comments: {}, ...base, costumes: [cos('背景', BACK_ID, 240, 180)], layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'on', textToSpeechLanguage: null },
        { isStage: false, name: '解題機器人', variables: {}, lists: {}, broadcasts: {}, blocks, comments, ...base, costumes: [cos('機器人', CAST_ID, 45, 50)], layerOrder: 1, visible: true, x: 120, y: -40, size: 100, direction: 90, draggable: false, rotationStyle: 'all around' },
      ],
      monitors: [{ id: OUT, mode: 'list', opcode: 'data_listcontents', params: { LIST: ir.outName }, spriteName: null, value: [], width: 170, height: 320, x: 5, y: 5, visible: true }],
      extensions: [], meta: { semver: '3.0.0', vm: '0.2.0', agent: 'contest-site' },
    };
  }

  // ================= zip（只存不壓）與解壓 =================
  const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let j = 0; j < 8; j++) c = c & 1 ? c >>> 1 ^ 0xEDB88320 : c >>> 1; t[i] = c; } return t; })();
  const crc = (u) => { let c = ~0; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
  function zip(files) {
    const te = new TextEncoder(), parts = [], dir = []; let off = 0;
    const rec = (central, f, at) => {
      const b = new Uint8Array(central ? 46 : 30), d = new DataView(b.buffer), o = central ? 6 : 4;
      d.setUint32(0, central ? 0x02014b50 : 0x04034b50, true); if (central) { d.setUint16(4, 20, true); d.setUint32(42, at, true); }
      d.setUint16(o, 20, true); d.setUint16(o + 2, 0x0800, true); d.setUint16(o + 8, 0x5821, true);
      d.setUint32(o + 10, f.crc, true); d.setUint32(o + 14, f.data.length, true); d.setUint32(o + 18, f.data.length, true); d.setUint16(o + 22, f.name.length, true); return b;
    };
    for (const [n, x] of files) {
      const f = { name: te.encode(n), data: te.encode(x) }; f.crc = crc(f.data);
      const h = rec(false, f); dir.push(rec(true, f, off), f.name); parts.push(h, f.name, f.data); off += h.length + f.name.length + f.data.length;
    }
    const size = dir.reduce((a, x) => a + x.length, 0), end = new Uint8Array(22), d = new DataView(end.buffer);
    d.setUint32(0, 0x06054b50, true); d.setUint16(8, files.length, true); d.setUint16(10, files.length, true); d.setUint32(12, size, true); d.setUint32(16, off, true);
    const out = new Uint8Array(off + size + 22); let p = 0; [...parts, ...dir, end].forEach((x) => { out.set(x, p); p += x.length; }); return out;
  }
  function inflate(src, size) {
    const out = new Uint8Array(size), fail = () => { throw new Error('壓縮資料錯誤'); }; let p = 0, bit = 0, buf = 0, o = 0, last = 0;
    const bits = (n) => { while (bit < n) { if (p >= src.length) fail(); buf |= src[p++] << bit; bit += 8; } const v = buf & (1 << n) - 1; buf >>>= n; bit -= n; return v; };
    const tree = (len) => { const c = new Uint16Array(16), s = [], of = new Uint16Array(16); len.forEach((l) => { c[l]++; }); c[0] = 0; for (let i = 1; i < 16; i++) of[i] = of[i - 1] + c[i - 1]; len.forEach((l, i) => { if (l) s[of[l]++] = i; }); return { c, s }; };
    const sym = (t) => { let code = 0, first = 0, idx = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = t.c[l]; if (code - c < first) return t.s[idx + code - first]; idx += c; first = first + c << 1; code <<= 1; } return fail(); };
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
    while (!last) {
      last = bits(1); const type = bits(2); let lt, dt;
      if (type === 0) { bit = 0; buf = 0; const n = src[p] | src[p + 1] << 8; p += 4; out.set(src.subarray(p, p + n), o); p += n; o += n; continue; }
      if (type === 1) { lt = tree(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); dt = tree(Array(30).fill(5)); } else if (type === 2) {
        const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = Array(19).fill(0), len = []; for (let i = 0; i < nc; i++) cl[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3);
        const ct = tree(cl); while (len.length < nl + nd) { const s = sym(ct); if (s < 16) len.push(s); else { const v = s === 16 ? len[len.length - 1] : 0, r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); for (let i = 0; i < r; i++) len.push(v); } }
        lt = tree(len.slice(0, nl)); dt = tree(len.slice(nl));
      } else fail();
      for (;;) {
        const s = sym(lt); if (s === 256) break; if (s < 256) { out[o++] = s; continue; }
        const l = LB[s - 257] + bits(LE[s - 257]), c = sym(dt), d = DB[c] + bits(c < 4 ? 0 : (c >> 1) - 1); if (o + l > size) fail(); for (let i = 0; i < l; i++, o++) out[o] = out[o - d];
      }
    }
    return out;
  }
  function unzipOne(u, name) {
    const d = new DataView(u.buffer, u.byteOffset, u.length), td = new TextDecoder(); let e = u.length - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('這不是 Scratch 檔（.sb3）');
    let p = d.getUint32(e + 16, true); const n = d.getUint16(e + 10, true);
    for (let i = 0; i < n; i++) {
      const m = d.getUint16(p + 10, true), cs = d.getUint32(p + 20, true), us = d.getUint32(p + 24, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), kl = d.getUint16(p + 32, true), h = d.getUint32(p + 42, true);
      if (td.decode(u.subarray(p + 46, p + 46 + nl)) === name) { if (us > 8e6) throw new Error('檔案太大'); const s = h + 30 + d.getUint16(h + 26, true) + d.getUint16(h + 28, true), raw = u.subarray(s, s + cs); return td.decode(m === 0 ? raw : inflate(raw, us)); }
      p += 46 + nl + xl + kl;
    }
    throw new Error('這不是 Scratch 檔（.sb3）');
  }
  const pack = (ws, title) => { const ir = toIR(ws); return { bytes: zip([['project.json', JSON.stringify(project(ir, title))], [BACK_ID + '.svg', BACK], [CAST_ID + '.svg', CAST]]), notes: ir.notes }; };

  // ================= .sb3 → 網頁積木 =================
  const NAMES = { motion: '動作', looks: '外觀', sound: '音效', event: '事件', control: '控制', sensing: '偵測', operator: '運算', data: '變數', pen: '畫筆', music: '音樂', procedures: '函式積木' };
  const QUIET = /^(data_(show|hide)|looks_|motion_|sound_|control_wait$|pen_|sensing_(resettimer|setdragmode))/;
  function read(bytes) {
    const p = JSON.parse(unzipOne(new Uint8Array(bytes), 'project.json')), warn = [], used = { other: new Map(), Array: new Map() };
    const note = (s) => { if (!warn.includes(s)) warn.push(s); };
    const e = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let best = null, flags = 0;
    (p.targets || []).forEach((t) => Object.entries(t.blocks || {}).forEach(([id, b]) => { if (b.opcode !== 'event_whenflagclicked' || !b.topLevel) return; let n = 0; for (let x = b.next; x; x = t.blocks[x].next) n++; if (n) flags++; if (!best || n > best.n) best = { t, id, n }; }));
    if (!best || !best.n) throw new Error('這個檔案裡沒有接在「當綠旗被點擊」下面的程式');
    if (flags > 1) note('檔案裡有好幾段「當綠旗被點擊」，只讀了最長的那一段。');
    const K = best.t.blocks, stage = p.targets.find((t) => t.isStage) || {}; let uid = 0;
    const lists = new Set([...Object.values(stage.lists || {}), ...Object.values(best.t.lists || {})].map((x) => x[0]));
    const says = Object.values(K).some((b) => /^looks_(say|think)/.test(b.opcode));
    const isOut = (f) => f[1] === OUT || !says && /^(輸出|output)$/i.test(f[0]);
    const taken = new Map(), shown = (name, type) => { // 網頁版的變數和清單不能同名，也不分大小寫
      let n = type === 'other' && lists.has(name) ? name + '（變數）' : name; const key = type + '\n' + name;
      for (let k = 2, base = n; taken.has(n.toLowerCase()) && taken.get(n.toLowerCase()) !== key; k++) n = base + '_' + k;
      taken.set(n.toLowerCase(), key); return n;
    };
    const vf = (name, type) => { const m = used[type]; if (!m.has(name)) m.set(name, 'i' + (++uid)); return `<field name="VAR" id="${m.get(name)}" variabletype="${type}">${e(shown(name, type))}</field>`; };
    const bl = (t, body = '') => `<block type="${t}" id="n${++uid}">${body}`; // 還沒有結尾
    const E = '</block>', f = (n, v) => `<field name="${n}">${e(v)}</field>`, txt = (v) => `<shadow type="text_noquotes">${f('TEXT', v)}</shadow>`, num = (v) => `<shadow type="math_number">${f('NUM', v)}</shadow>`;
    const NUM = /^(NUM|NUM1|NUM2|FROM|TO|TIMES|LETTER|INDEX)$/, defs = {};
    const lit = (v, k) => !NUM.test(k) ? txt(v) : num(v !== '' && !isNaN(v) ? v : 0);
    function slot(b, k, to, o = {}) {
      const i = (b.inputs || {})[k], x = i && i[1]; let s = '';
      if (Array.isArray(x)) s = x[0] === 12 ? bl('variables_get_other', vf(x[1], 'other')) + E : x[0] === 13 ? bl('variables_get_array', vf(x[1], 'Array')) + E : o.bool ? '' : lit(x[1], k);
      else if (x) s = expr(K[x]);
      if (o.bool && x && !Array.isArray(x) && K[x] && K[x].opcode === 'operator_contains') s = bl('logic_compare', f('OP', 'EQ') + `<value name="A">${s}</value><value name="B">${bl('logic_boolean', f('BOOL', 'TRUE'))}${E}</value>`) + E; // 平台的「文字包含」接不進六角形的空格
      if (!s) return o.bool ? '' : `<value name="${to}">${lit('', k)}</value>`;
      return `<value name="${to}">${/^<shadow/.test(s) || o.bool ? '' : lit('', k)}${s}</value>`;
    }
    const tf = (b, k, to) => { const x = ((b.inputs || {})[k] || [])[1]; return Array.isArray(x) && x[0] === 10 && /^(true|false)$/i.test(x[1]) ? `<value name="${to}">${bl('logic_boolean', f('BOOL', x[1].toUpperCase()))}${E}</value>` : slot(b, k, to); };
    const cmp = (op, b) => bl('logic_compare', f('OP', op) + tf(b, 'OPERAND1', 'A') + tf(b, 'OPERAND2', 'B')) + E;
    const bad = (b) => { const c = b.opcode.split('_')[0]; note(`有「${NAMES[c] || c}」分類的積木這裡不支援（${b.opcode}），已略過。`); return ''; };
    function expr(b) {
      if (!b) return ''; const F = b.fields || {}, ar = (op) => bl('math_arithmetic', f('OP', op) + slot(b, 'NUM1', 'A') + slot(b, 'NUM2', 'B')) + E, one = (t, op) => bl(t, f('OP', op) + slot(b, 'NUM', 'NUM')) + E;
      switch (b.opcode) {
        case 'sensing_answer': return bl('javascript_data_input_get_scratch') + E;
        case 'operator_add': return ar('ADD'); case 'operator_subtract': return ar('MINUS'); case 'operator_multiply': return ar('MULTIPLY'); case 'operator_divide': return ar('DIVIDE');
        case 'operator_mod': return bl('math_modulo', slot(b, 'NUM1', 'DIVIDEND') + slot(b, 'NUM2', 'DIVISOR')) + E;
        case 'operator_round': return one('math_round', 'ROUND');
        case 'operator_mathop': { const o = F.OPERATOR[0]; if (o === 'floor' || o === 'ceiling') return one('math_round', o === 'floor' ? 'ROUNDDOWN' : 'ROUNDUP'); const m = { abs: 'ABS', sqrt: 'ROOT', ln: 'LN', log: 'LOG10', 'e ^': 'EXP', '10 ^': 'POW10' }[o]; return m ? one('math_single', m) : bad(b); }
        case 'operator_random': return bl('math_random_int', slot(b, 'FROM', 'FROM') + slot(b, 'TO', 'TO')) + E;
        case 'operator_gt': return cmp('GT', b); case 'operator_lt': return cmp('LT', b); case 'operator_equals': return cmp('EQ', b);
        case 'operator_and': case 'operator_or': return bl('logic_operation', f('OP', b.opcode === 'operator_and' ? 'AND' : 'OR') + slot(b, 'OPERAND1', 'A', { bool: 1 }) + slot(b, 'OPERAND2', 'B', { bool: 1 })) + E;
        case 'operator_not': { const c = K[(b.inputs.OPERAND || [])[1]], m = c && { operator_gt: 'LTE', operator_lt: 'GTE', operator_equals: 'NEQ' }[c.opcode]; return m ? cmp(m, c) : bl('logic_negate', slot(b, 'OPERAND', 'BOOL', { bool: 1 })) + E; }
        case 'operator_join': return bl('text_join_scratch', slot(b, 'STRING1', 'VALUE1') + slot(b, 'STRING2', 'VALUE2')) + E;
        case 'operator_letter_of': return bl('text_charAt_scratch', slot(b, 'STRING', 'VALUE') + slot(b, 'LETTER', 'WHERE')) + E;
        case 'operator_length': return bl('text_length_scratch', slot(b, 'STRING', 'VALUE')) + E;
        case 'operator_contains': return bl('text_contain_scratch', slot(b, 'STRING1', 'VALUE') + slot(b, 'STRING2', 'FIND')) + E;
        case 'data_itemoflist': return bl('list_itemoflist_scratch', vf(F.LIST[0], 'Array') + index(b)) + E;
        case 'data_lengthoflist': return bl('list_lengthoflist_scratch', vf(F.LIST[0], 'Array')) + E;
        case 'data_listcontainsitem': return bl('list_listcontainsitem_scratch', vf(F.LIST[0], 'Array') + slot(b, 'ITEM', 'ITEM')) + E;
        case 'data_itemnumoflist': return bl('list_itemnumoflist_scratch', slot(b, 'ITEM', 'ITEM') + vf(F.LIST[0], 'Array')) + E;
        case 'argument_reporter_string_number': return bl('javascript_variable_ns_scratch', f('variableName', F.VALUE[0])) + E;
        case 'argument_reporter_boolean': return bl('javascript_variable_boolean_scratch', f('variableName', F.VALUE[0])) + E;
      }
      return bad(b);
    }
    function index(b) { const x = b.inputs.INDEX && b.inputs.INDEX[1]; return Array.isArray(x) && x[1] === 'last' ? `<value name="INDEX">${num(1)}${bl('list_lengthoflist_scratch', vf(b.fields.LIST[0], 'Array'))}${E}</value>` : slot(b, 'INDEX', 'INDEX'); }
    const sub = (b, k, to) => { const i = (b.inputs || {})[k], s = i && i[1] ? chain(i[1]) : ''; return s ? `<statement name="${to}">${s}</statement>` : ''; };
    function stmt(b) { // 回傳還沒有結尾的 <block …>
      const F = b.fields || {}, lf = () => vf(F.LIST[0], 'Array'), C = (to) => slot(b, 'CONDITION', to, { bool: 1 });
      switch (b.opcode) {
        case 'sensing_askandwait': return bl('javascript_data_input_scratch', slot(b, 'QUESTION', 'TEXT'));
        case 'looks_say': case 'looks_sayforsecs': case 'looks_think': case 'looks_thinkforsecs': { const i = b.inputs.MESSAGE; return i && Array.isArray(i[1]) && i[1][0] === 10 && i[1][1] === '' ? '' : bl('javascript_data_output_scratch', slot(b, 'MESSAGE', 'TEXT')); }
        case 'data_setvariableto': return bl('variables_set_other', vf(F.VARIABLE[0], 'other') + slot(b, 'VALUE', 'VALUE'));
        case 'data_changevariableby': return bl('math_change_other', vf(F.VARIABLE[0], 'other') + slot({ inputs: { NUM: b.inputs.VALUE } }, 'NUM', 'DELTA'));
        case 'control_if': return bl('controls_if_1_scratch', C('condition') + sub(b, 'SUBSTACK', 'statement_if'));
        case 'control_if_else': return bl('controls_if_2_scratch', C('condition') + sub(b, 'SUBSTACK', 'statement_if') + sub(b, 'SUBSTACK2', 'statement_else'));
        case 'control_repeat': return bl('controls_repeat_ext_scratch', slot(b, 'TIMES', 'TIMES') + sub(b, 'SUBSTACK', 'DO'));
        case 'control_repeat_until': case 'control_while': return bl('controls_whileUntil_scratch', f('MODE', b.opcode === 'control_while' ? 'WHILE' : 'UNTIL') + C('BOOL') + sub(b, 'SUBSTACK', 'DO'));
        case 'control_forever': note('「重複無限次」換成了「當 true 重複」，記得加上停下來的條件。'); return bl('controls_whileUntil_scratch', f('MODE', 'WHILE') + `<value name="BOOL">${bl('logic_boolean', f('BOOL', 'TRUE'))}${E}</value>` + sub(b, 'SUBSTACK', 'DO'));
        case 'data_addtolist': return isOut(F.LIST) ? bl('javascript_data_output_scratch', slot(b, 'ITEM', 'TEXT')) : bl('list_addtolist_scratch', slot(b, 'ITEM', 'ITEM') + lf());
        case 'data_deletealloflist': return isOut(F.LIST) ? '' : bl('list_deletealloflist_scratch', lf());
        case 'data_deleteoflist': { const x = b.inputs.INDEX && b.inputs.INDEX[1]; return Array.isArray(x) && x[1] === 'all' ? bl('list_deletealloflist_scratch', lf()) : bl('list_deleteoflist_scratch', lf() + index(b)); }
        case 'data_insertatlist': return bl('list_insertatlist_scratch', slot(b, 'ITEM', 'ITEM') + lf() + index(b));
        case 'data_replaceitemoflist': return bl('list_replaceitemoflist_scratch', lf() + index(b) + slot(b, 'ITEM', 'ITEM'));
        case 'procedures_call': {
          const d = defs[b.mutation.proccode]; if (!d) return ''; const ids = JSON.parse(b.mutation.argumentids || '[]');
          return bl('javascript_procedures_callnoreturn_scratch', `<mutation name="${e(d.name)}">${d.args.map((a) => `<arg name="arg_${e(a.name)}"></arg>`).join('')}</mutation>` + d.args.map((a, i) => slot(b, ids[i], 'ARG' + i, { bool: a.bool })).join(''));
        }
        case 'control_stop': note('「停止」積木這裡不支援，已略過。請確認流程還是對的。'); return '';
      }
      if (QUIET.test(b.opcode)) note('等待、動作、外觀、音效這類積木不影響答案，已略過。'); else bad(b);
      return '';
    }
    function chain(id) {
      const out = []; for (let x = id; x && K[x]; x = K[x].next) { const s = stmt(K[x]); if (s) out.push(s); }
      return out.length ? out.join('<next>') + E + ('</next>' + E).repeat(out.length - 1) : '';
    }
    Object.values(K).forEach((b) => {
      if (b.opcode !== 'procedures_definition') return; const q = K[b.inputs.custom_block[1]].mutation, kinds = q.proccode.match(/%[sbn]/g) || [];
      defs[q.proccode] = { name: q.proccode.replace(/%[sbn]/g, '').trim() || '函式', args: JSON.parse(q.argumentnames || '[]').map((n, i) => ({ name: n, bool: kinds[i] === '%b' })), next: b.next };
    });
    const nx = (id) => { const s = chain(id); return s ? `<next>${s}</next>` : ''; };
    const aid = new Map(), argv = (a) => { if (!aid.has(a.name)) aid.set(a.name, { id: 'i' + (++uid), type: a.bool ? 'Boolean' : 'NS' }); return aid.get(a.name).id; };
    const main = `<block type="javascript_start_scratch" x="40" y="40">${nx(K[best.id].next)}</block>`;
    const ds = Object.values(defs).map((d, i) => `<block type="javascript_procedures_defnoreturn_scratch" x="620" y="${40 + i * 320}"><mutation statements="false">${d.args.map((a) => `<arg name="arg_${e(a.name)}" varid="${argv(a)}"></arg>`).join('')}</mutation>${f('NAME', d.name)}${nx(d.next)}</block>`).join('');
    const vs = [...['other', 'Array'].flatMap((t) => [...used[t]].map(([n, i]) => [t, i, shown(n, t)])), ...[...aid].map(([n, a]) => [a.type, a.id, 'arg_' + n])];
    return { xml: `<xml xmlns="https://developers.google.com/blockly/xml" platform="scratch"><variables>${vs.map(([t, i, n]) => `<variable type="${t}" id="${i}">${e(n)}</variable>`).join('')}</variables>${ds}${main}</xml>`, warn };
  }
  // ================= 積木大綱：把程式寫成看得懂的步驟 =================
  function outline(ir) {
    const P = (x, top) => {
      if (!x) return '（空）'; if (x.lit !== undefined) return x.lit === '' ? '空白' : x.lit === ' ' ? '一個空格' : /^-?[\d.]+$/.test(x.lit) ? x.lit : `「${x.lit}」`; if (x.var) return x.var; if (x.list) return x.list; if (x.arg !== undefined) return x.arg;
      const i = (n) => P(x.in[n]), l = x.f.LIST, w = (s) => top ? s : `(${s})`, two = (o) => w(`${i('NUM1')} ${o} ${i('NUM2')}`), cmp = (o, y = x) => `${P(y.in.OPERAND1, 1)} ${o} ${P(y.in.OPERAND2, 1)}`;
      switch (x.op) {
        case 'sensing_answer': return '詢問的答案';
        case 'operator_add': return two('＋'); case 'operator_subtract': return two('−'); case 'operator_multiply': return two('×'); case 'operator_divide': return two('÷');
        case 'operator_mod': return w(`${i('NUM1')} 除以 ${i('NUM2')} 的餘數`); case 'operator_round': return `四捨五入(${P(x.in.NUM, 1)})`;
        case 'operator_mathop': return `${{ floor: '無條件捨去', ceiling: '無條件進位', abs: '絕對值', sqrt: '平方根' }[x.f.OPERATOR] || x.f.OPERATOR}(${P(x.in.NUM, 1)})`;
        case 'operator_random': return `${i('FROM')} 到 ${i('TO')} 的隨機數`;
        case 'operator_gt': return cmp('＞'); case 'operator_lt': return cmp('＜'); case 'operator_equals': return cmp('＝');
        case 'operator_and': case 'operator_or': return w(`${i('OPERAND1')} ${x.op === 'operator_and' ? '而且' : '或'} ${i('OPERAND2')}`);
        case 'operator_not': { const y = x.in.OPERAND, o = { operator_gt: '≤', operator_lt: '≥', operator_equals: '≠' }[y.op]; return o ? cmp(o, y) : `不是(${P(y, 1)})`; }
        case 'operator_join': { const parts = []; const go = (y) => y.op === 'operator_join' ? (go(y.in.STRING1), go(y.in.STRING2)) : y.lit === '' ? 0 : parts.push(P(y)); go(x); return parts.length > 1 ? `組合(${parts.join('、')})` : `文字(${parts[0] || '空白'})`; }
        case 'operator_letter_of': return `${i('STRING')} 的第 ${i('LETTER')} 個字`; case 'operator_length': return `${i('STRING')} 的長度`; case 'operator_contains': return `${i('STRING1')} 裡有 ${i('STRING2')}`;
        case 'data_itemoflist': return `${l}[${P(x.in.INDEX, 1)}]`; case 'data_lengthoflist': return `${l} 的項數`; case 'data_listcontainsitem': return `${l} 裡有 ${i('ITEM')}`; case 'data_itemnumoflist': return `${i('ITEM')} 在 ${l} 的位置`;
      }
      return x.op;
    };
    const out = [], put = (d, t, k = '') => out.push({ d, t, k });
    const S = (list, d) => {
      for (let j = 0; j < list.length; j++) {
        const s = list[j], i = (n) => P(s.in[n], 1), l = s.f.LIST, v = s.f.VARIABLE, nx = list[j + 1];
        switch (s.op) {
          case 'sensing_askandwait':
            if (nx && nx.op === 'data_setvariableto' && nx.in.VALUE.op === 'sensing_answer') { put(d, `讀入「${nx.f.VARIABLE}」`, 'in'); j++; } else if (nx && nx.op === 'data_addtolist' && nx.f.LIST !== OUT && nx.in.ITEM.op === 'sensing_answer') { put(d, `讀入一個值，加到清單「${nx.f.LIST}」`, 'in'); j++; } else put(d, '讀入一個值', 'in'); break;
          case 'data_setvariableto': put(d, `${v} 設為 ${i('VALUE')}`); break;
          case 'data_changevariableby': { const a = s.in.VALUE.lit; put(d, a !== undefined && a < 0 ? `${v} 減少 ${-a}` : `${v} 增加 ${i('VALUE')}`); break; }
          case 'control_if': put(d, `如果 ${i('CONDITION')}：`, 'if'); S(s.sub[0], d + 1); break;
          case 'control_if_else': put(d, `如果 ${i('CONDITION')}：`, 'if'); S(s.sub[0], d + 1); put(d, '否則：', 'if'); S(s.sub[1], d + 1); break;
          case 'control_repeat': put(d, `重複 ${i('TIMES')} 次：`, 'loop'); S(s.sub[0], d + 1); break;
          case 'control_repeat_until': put(d, `重複直到 ${i('CONDITION')}：`, 'loop'); S(s.sub[0], d + 1); break;
          case 'data_addtolist': put(d, l === OUT ? `說出 ${i('ITEM')}` : `把 ${i('ITEM')} 加到清單「${l}」`, l === OUT ? 'out' : ''); break;
          case 'data_deletealloflist': if (l !== OUT) put(d, `清空清單「${l}」`); break;
          case 'data_deleteoflist': put(d, `刪掉 ${l} 的第 ${i('INDEX')} 項`); break;
          case 'data_insertatlist': put(d, `把 ${i('ITEM')} 插到 ${l} 的第 ${i('INDEX')} 項前面`); break;
          case 'data_replaceitemoflist': put(d, `${l}[${i('INDEX')}] 改成 ${i('ITEM')}`); break;
          case 'procedures_call': put(d, `執行函式「${s.proc}」${s.args.length ? `（${s.args.map((a) => P(a, 1)).join('、')}）` : ''}`); break;
        }
      }
    };
    S(ir.main, 0); Object.entries(ir.procs).forEach(([n, p]) => { put(0, `函式「${n}」${p.args.length ? `（${p.args.map((a) => a.name).join('、')}）` : ''}：`, 'loop'); S(p.body, 1); });
    return out;
  }
  return { toIR, simulate, project, pack, read, outline };
})();
