/* Blockly / Scratch 積木工作區：沿用競賽平台的積木定義，補上執行、追蹤與標註功能 */
'use strict';
var workspace = null;        // 平台自訂積木會用到的全域變數
var scratchStyle = false;    // 同上：目前是否為 Scratch 版
const CB = (() => {
  const JS = Blockly.JavaScript;
  const XMLNS = 'https://developers.google.com/blockly/xml';
  const gen = (t, f) => { JS[t] = f; JS.forBlock[t] = f; };
  // 舊式產生器搬到 forBlock，避免主控台警告
  for (const k of Object.keys(JS)) if (typeof JS[k] === 'function' && Blockly.Blocks[k] && !JS.forBlock[k]) JS.forBlock[k] = JS[k];

  // Scratch 版的「中斷迴圈」沒有 getSurroundLoop，逐步執行時會出錯
  const flow = JS.forBlock.controls_flow_statements;
  gen('controls_flow_statements_scratch', (b, g) => { if (!b.getSurroundLoop) b.getSurroundLoop = () => null; return flow.call(b, b, g || JS); });

  // ---- 輸入／輸出改接到隔離執行環境（規則與競賽平台相同）----
  const txt = (b, n) => JS.valueToCode(b, n, JS.ORDER_NONE) || "''";
  gen('javascript_data_input', (b) => [`(await __in(${txt(b, 'TEXT')}, "${b.getFieldValue('type') === 'NUMBER' ? 'NUMBER' : 'TEXT'}"))`, JS.ORDER_ATOMIC]);
  gen('text_prompt_ext', JS.forBlock.javascript_data_input);
  gen('text_prompt', JS.forBlock.javascript_data_input);
  gen('javascript_data_input_scratch', (b) => { JS.definitions_['javascript_data_input_data'] = 'var input_data;'; return `input_data = await __in(${txt(b, 'TEXT')});\n`; });
  gen('javascript_data_output', (b) => `await __out(${txt(b, 'TEXT')});\n`);
  gen('javascript_data_output_scratch', JS.forBlock.javascript_data_output);
  gen('javascript_console_scratch', (b) => `__print(${txt(b, 'TEXT')});\n`);
  gen('text_print', JS.forBlock.javascript_console_scratch);

  // ---- Scratch 版「變數／清單／函式」選單 ----
  const xml = (s) => Blockly.utils.xml.textToDom(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const button = (text, key) => { const b = document.createElement('button'); b.setAttribute('text', text); b.setAttribute('callbackKey', key); return b; };
  const sh = (name, v, num) => `<value name="${name}"><shadow type="${num ? 'math_number' : 'text_noquotes'}"><field name="${num ? 'NUM' : 'TEXT'}">${v}</field></shadow></value>`;
  const fv = (v) => `<field name="VAR" id="${esc(v.getId())}" variabletype="${esc(v.type)}">${esc(v.name)}</field>`;
  const byName = (a, b) => a.name.localeCompare(b.name, 'zh-Hant');
  function flyoutVars(ws) {
    const out = [button('＋ 建立變數', 'NEW_VAR')], vs = ws.getVariablesOfType('other');
    if (vs.length) {
      const last = vs[vs.length - 1];
      out.push(xml(`<block type="variables_set_other" gap="16">${fv(last)}${sh('VALUE', '0')}</block>`));
      out.push(xml(`<block type="math_change_other" gap="24">${fv(last)}${sh('DELTA', '1', 1)}</block>`));
      vs.slice().sort(byName).forEach((v) => out.push(xml(`<block type="variables_get_other" gap="12">${fv(v)}</block>`)));
    }
    return out;
  }
  function flyoutLists(ws) {
    const out = [button('＋ 建立清單', 'NEW_LIST')], vs = ws.getVariablesOfType('Array');
    if (vs.length) {
      const f = fv(vs[vs.length - 1]), b = (t, body) => out.push(xml(`<block type="${t}" gap="16">${body}</block>`));
      b('list_deletealloflist_scratch', f);
      b('list_addtolist_scratch', sh('ITEM', '項目') + f);
      b('list_itemoflist_scratch', f + sh('INDEX', '1', 1));
      b('list_lengthoflist_scratch', f);
      b('list_replaceitemoflist_scratch', f + sh('INDEX', '1', 1) + sh('ITEM', '項目'));
      b('list_insertatlist_scratch', sh('ITEM', '項目') + f + sh('INDEX', '1', 1));
      b('list_deleteoflist_scratch', f + sh('INDEX', '1', 1));
      b('list_listcontainsitem_scratch', f + sh('ITEM', '項目'));
      b('list_itemnumoflist_scratch', sh('ITEM', '項目') + f);
      vs.slice().sort(byName).forEach((v) => out.push(xml(`<block type="variables_get_array" gap="12">${fv(v)}</block>`)));
    }
    return out;
  }
  function flyoutFns(ws) {
    const out = [button('＋ 建立函式', 'NEW_FN')];
    ws.getBlocksByType('javascript_procedures_defnoreturn_scratch', false).forEach((d) => {
      const vs = d.argumentVarModels_ || [];
      out.push(xml(`<block type="javascript_procedures_callnoreturn_scratch" gap="12"><mutation name="${esc(d.getFieldValue('NAME'))}">${vs.map((v) => `<arg name="${esc(v.name)}" type="${esc(v.type)}"></arg>`).join('')}</mutation></block>`));
      vs.forEach((v) => out.push(xml(`<block type="${v.type === 'Boolean' ? 'javascript_variable_boolean_scratch' : 'javascript_variable_ns_scratch'}" gap="12"><field name="variableName">${esc(v.name.replace(/^arg_/, ''))}</field></block>`)));
    });
    return out;
  }

  // 工具箱：與競賽平台同分類、同積木，只拿掉「收合」
  const trim = (s) => s.replace(/<category[^>]*elementname="autoclose"[^>]*><\/category>/g, '').replace(/ css-icon="[^"]*"/g, '');
  const TOOLBOX = { blockly: trim(catSystem), scratch: trim(catSystemScratch) };

  Blockly.dialog.setPrompt((msg, def, cb) => UI.prompt(msg, def).then(cb));
  Blockly.dialog.setConfirm((msg, cb) => UI.confirm(msg).then(cb));
  Blockly.dialog.setAlert((msg, cb) => UI.alert(msg).then(() => cb && cb()));

  Blockly.config.snapRadius = 52; Blockly.config.connectingSnapRadius = 72; // 放得差不多就吸住

  function activate(ws) { workspace = ws; scratchStyle = ws.__style === 'scratch'; }

  function inject(el, style, opt = {}) {
    scratchStyle = style === 'scratch';
    const compact = opt.compact || el.clientWidth < 620;
    const ws = Blockly.inject(el, {
      renderer: scratchStyle ? 'zelos' : 'geras', theme: scratchStyle ? 'zelos' : 'classic', media: 'media/',
      toolbox: opt.readOnly ? undefined : xml(TOOLBOX[style]), readOnly: !!opt.readOnly, trashcan: false, sounds: false, comments: true,
      grid: opt.plain ? undefined : { spacing: 24, length: 2, colour: '#d5dbe5', snap: false },
      zoom: { controls: false, wheel: !opt.plain, pinch: true, startScale: opt.scale || (scratchStyle ? 0.76 : 0.95) * (compact ? 0.92 : 1), maxScale: 2, minScale: 0.25, scaleSpeed: 1.15 },
      move: { scrollbars: !opt.plain, drag: !opt.plain, wheel: false },
    });
    ws.__style = style; activate(ws);
    if (!opt.readOnly) {
      ws.registerToolboxCategoryCallback('MYVARIABLE', flyoutVars);
      ws.registerToolboxCategoryCallback('MYLIST', flyoutLists);
      ws.registerToolboxCategoryCallback('MYFUNCTION', flyoutFns);
      const mk = (type, label) => async () => {
        const n = (await UI.prompt(label, '') || '').trim(); if (!n) return;
        if (Blockly.Variables.nameUsedWithAnyType(n, ws)) return UI.toast(`「${n}」已經有了，換個名字吧`, 'bad');
        ws.createVariable(n, type); ws.refreshToolboxSelection();
      };
      ws.registerButtonCallback('NEW_VAR', mk('other', '新變數的名稱'));
      ws.registerButtonCallback('NEW_LIST', mk('Array', '新清單的名稱'));
      ws.registerButtonCallback('NEW_FN', async () => {
        const r = await UI.form('建立函式', [{ k: 'name', label: '函式名稱', required: 1 }, { k: 'args', label: '參數（可不填，多個用逗號分開）' }], '建立');
        if (!r || !r.name.trim()) return;
        const args = r.args.split(/[,，、\s]+/).filter(Boolean);
        const m = ws.getMetrics(), x = (m.viewLeft + 40) / ws.scale, y = (m.viewTop + 40) / ws.scale;
        args.forEach((a) => { if (!ws.getVariable('arg_' + a, 'NS')) ws.createVariable('arg_' + a, 'NS'); });
        const b = Blockly.Xml.domToBlock(xml(`<block type="javascript_procedures_defnoreturn_scratch"><mutation statements="false">${args.map((a) => `<arg name="arg_${esc(a)}" varid="${esc(ws.getVariable('arg_' + a, 'NS').getId())}"></arg>`).join('')}</mutation><field name="NAME">${esc(r.name.trim())}</field></block>`), ws);
        b.moveBy(x, y); ws.refreshToolboxSelection();
      });
    }
    return ws;
  }

  const emptyXml = (style) => `<xml xmlns="${XMLNS}" platform="${style}">${style === 'scratch' ? '<block type="javascript_start_scratch" x="40" y="40"></block>' : ''}</xml>`;
  function styleOf(text) { return /platform="scratch"/.test(text) || /javascript_start_scratch|_scratch"/.test(text) && /variables_(get|set)_other|javascript_start_scratch/.test(text) ? 'scratch' : 'blockly'; }
  function load(ws, text) {
    activate(ws);
    const dom = xml(text && text.trim() ? text : emptyXml(ws.__style));
    Blockly.Events.disable();
    try { ws.clear(); Blockly.Xml.domToWorkspace(dom, ws); } finally { Blockly.Events.enable(); }
    ws.clearUndo && ws.clearUndo();
    if (ws.rendered) setTimeout(() => ws.getAllBlocks && Blockly.svgResize(ws), 0);
    return ws;
  }
  function save(ws) {
    const dom = Blockly.Xml.workspaceToDom(ws); dom.setAttribute('platform', ws.__style);
    return Blockly.Xml.domToText(dom);
  }
  const headless = (style, text) => { const ws = new Blockly.Workspace(); ws.__style = style; activate(ws); load(ws, text); return ws; };
  const count = (ws) => ws.getAllBlocks(false).filter((b) => !b.isShadow() && b.type !== 'javascript_start_scratch').length;
  const signature = (text) => text.replace(/ (id|x|y|pinned|h|w)="[^"]*"/g, '');

  // 把積木轉成程式。trace=true 時每個積木執行前會回報位置與變數值
  function code(ws, trace) {
    activate(ws);
    JS.STATEMENT_PREFIX = trace ? 'await __hl(%1, __vars());\n' : null;
    let c;
    try {
      JS.init(ws);
      const names = trace ? ws.getAllVariables().filter((v) => v.type !== 'NS' && v.type !== 'Boolean').map((v) => [v.name, JS.nameDB_.getName(v.getId(), Blockly.VARIABLE_CATEGORY_NAME)]) : [];
      c = JS.workspaceToCode(ws);
      if (trace) c += `\nfunction __vars(){var r={};${names.map(([n, id]) => `try{r[${JSON.stringify(n)}]=__show(${id})}catch(e){}`).join('')}return r}\nfunction __show(v){return Array.isArray(v)?'['+v.slice(0,60).join(', ')+(v.length>60?' …':'')+']':v===undefined?'（還沒設定）':String(v).slice(0,80)}`;
    } finally { JS.STATEMENT_PREFIX = null; }
    return c;
  }
  // 執行前先檢查常見的組裝問題
  function precheck(ws) {
    if (!count(ws)) return '工作區還沒有積木。先從左邊的「專用」拿一個「詢問並等待」開始吧。';
    if (ws.__style === 'scratch') {
      const n = ws.getBlocksByType('javascript_start_scratch', false).length;
      if (n === 0) return 'Scratch 版要從「當 ▶ 被點擊」開始。到「專用」把它拿出來，接在最上面。';
      if (n > 1) return '「當 ▶ 被點擊」只能有一個，把多的刪掉。';
      if (!ws.getBlocksByType('javascript_start_scratch', false)[0].getNextBlock()) return '「當 ▶ 被點擊」下面還沒有接積木。';
    }
    if (!ws.getBlocksByType('javascript_data_output', false).length && !ws.getBlocksByType('javascript_data_output_scratch', false).length)
      return ws.__style === 'scratch' ? '程式沒有用到「說出」。答案要用「專用」裡的「說出」才算數。' : '程式沒有用到「輸出」。答案要用「專用」裡的「輸出」才算數。';
    return '';
  }

  // 唯讀縮圖：依積木大小自動調整高度
  function picture(el, text, { maxH = 520, scale } = {}) {
    const style = styleOf(text); el.innerHTML = ''; el.classList.add('blockpic'); el.style.height = '200px';
    const keep = workspace, ks = scratchStyle;
    const ws = inject(el, style, { readOnly: true, plain: true, scale: scale || (style === 'scratch' ? 0.6 : 0.8) });
    try { load(ws, text); } catch (e) { el.textContent = '（積木圖無法顯示）'; return null; }
    const box = ws.getBlocksBoundingBox(), s0 = ws.scale;
    const w = (box.right - box.left) * s0 + 24, h = (box.bottom - box.top) * s0 + 24;
    const k = Math.min(1, (el.clientWidth || 600) / w, maxH / h); ws.setScale(Math.max(0.22, s0 * k)); const s = ws.scale; // 縮放有下限，要用實際的比例算高度
    el.style.height = Math.ceil((box.bottom - box.top) * s + 24) + 'px';
    Blockly.svgResize(ws); ws.translate(12 - box.left * s, 12 - box.top * s);
    workspace = keep; scratchStyle = ks;
    return ws;
  }
  function annotate(ws, notes) {
    ws.getAllBlocks(false).forEach((b) => b.setWarningText && b.warning !== undefined && b.setWarningText(null));
    (notes || []).forEach((n) => { const b = ws.getBlockById(n.block); if (b) b.setWarningText('老師：' + n.text); });
  }
  function focusBlock(ws, id) { const b = ws.getBlockById(id); if (!b) return false; ws.centerOnBlock(id); b.select && b.select(); return true; }
  function label(ws, id) { const b = ws.getBlockById(id); return b ? b.toString(40).replace(/\?/g, '＿') : '（這塊積木已經改掉了）'; }

  return { inject, load, save, code, precheck, count, headless, emptyXml, styleOf, picture, annotate, focusBlock, label, signature, activate };
})();
