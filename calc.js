// Floating calculators (scientific and graphing): draggable, resizable, hideable. Loaded on demand by app.js (window.WBCalc.toggle('graph'|'sci')).
// Typing goes straight into a maths editor (MathQuill); the maths engine below (no libraries) parses, evaluates and plots what you type.
(() => {
  'use strict';
  const PAL = ['#c74440', '#2d70b3', '#388c46', '#6042a6', '#fa7e19', '#000000'];
  const mk = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const css = `
  .calc{position:fixed;z-index:4;background:#fff;border:1px solid #aab2c3;border-radius:10px;box-shadow:0 6px 28px #0004;display:flex;flex-direction:column;overflow:hidden;color:#222;font:14px system-ui,sans-serif}
  .calc[hidden]{display:none!important}
  .calc button{font:inherit;border:1px solid #ccc;background:#fff;border-radius:6px;padding:4px 9px;cursor:pointer;color:#222;white-space:nowrap}
  .calc button:hover:not(:disabled){background:#eef3ff}
  .ch{display:flex;align-items:center;gap:6px;padding:6px 10px;background:#2c86d1;color:#fff;cursor:move;touch-action:none;flex:none;font-weight:600}
  .ch .sp{flex:1}
  .calc .ch button{background:transparent;border:0;color:#fff;font-size:17px;padding:0 6px}
  .calc .ch button:hover{background:#4a9ae0}
  .cb{display:flex;flex:1;min-height:0}
  .cl{width:42%;min-width:220px;max-width:360px;display:flex;flex-direction:column;border-right:1px solid #bbb;background:#f1f1f1;min-height:0}
  .ct{display:flex;gap:6px;padding:6px;border-bottom:1px solid #ddd;flex:none;align-items:center;flex-wrap:wrap}
  .ct .seg{display:flex}.ct .seg button{border-radius:0;padding:3px 8px}.ct .seg button:first-child{border-radius:6px 0 0 6px}.ct .seg button:last-child{border-radius:0 6px 6px 0;border-left:0}
  .calc .seg button.on{background:#d5e0f7;border-color:#3b6fd8;color:#1c3f8f;font-weight:600}
  .rows{flex:1;overflow-y:auto;touch-action:pan-y;min-height:0}
  .row{display:flex;background:#fff;border-bottom:1px solid #ddd;min-height:54px}
  .row.act{box-shadow:inset 0 0 0 2px #3b6fd8}
  .calc .row .bd{width:36px;flex:none;border:0;border-radius:0;color:#fff;font-size:12px;padding:0;align-self:stretch}
  .calc .row .bd.off{background:#bbb!important}
  .row .rb{flex:1;min-width:0;padding:4px 6px}
  .row .res{color:#444;font-size:13px;padding:0 2px 4px;min-height:0;word-break:break-all}
  .row .res.err{color:#999;font-style:italic}
  .row .sl{display:none;align-items:center;gap:4px;padding:2px 0 4px}
  .row .sl.on{display:flex}
  .row .sl input.sn{width:44px;font:12px system-ui,sans-serif;border:1px solid #ccc;border-radius:4px;padding:2px 3px;text-align:center;background:#fff;color:#222}
  .row .sl input[type=range]{flex:1;min-width:0;width:auto;touch-action:none}
  .row .ad{display:flex;gap:4px;flex-wrap:wrap}
  .row .ad:empty{display:none}
  .calc .row .ad button{font-size:12px;padding:2px 7px;margin-bottom:4px;color:#1c3f8f;border-color:#9db6ee;background:#f3f7ff}
  .calc .row .rx{border:0;background:transparent;color:#999;font-size:16px;padding:0 10px;align-self:flex-start;margin-top:6px}
  .mqw{display:block;position:relative;min-height:36px;padding:3px 2px;font-size:21px;line-height:1.35}
  .mqw .mq-editable-field,.mqw .mq-editable-field.mq-focused{display:block;border:0!important;box-shadow:none!important;outline:0;width:100%;color:#111;overflow-x:auto;overflow-y:hidden;white-space:nowrap;padding:4px 0}
  .mqw .mq-root-block{overflow:visible}
  .mqw.empty::before{content:attr(data-ph);position:absolute;left:3px;top:9px;color:#aaa;font:14px system-ui,sans-serif;pointer-events:none}
  .calc .mq-math-mode var{font-style:normal}
  .calc .mq-math-mode var.mq-operator-name,.calc .mq-math-mode .mq-operator-name{font-style:italic}
  .calc .mq-math-mode .mq-fraction{vertical-align:middle}
  .calc .mq-cursor{border-left-color:#2d70b3}
  .row.act .mqw{background:#fafcff}
  .sci .cl{width:100%;max-width:none;border-right:0;flex:1}
  .sci .row{min-height:64px}
  .sci .row .res{text-align:right;font-size:22px;color:#111;padding:0 8px 6px}
  .sci .row .res.err{font-size:12px;color:#999}
  .sci .kk button{height:42px}
  .cf{flex:none;padding:6px;border-top:1px solid #ddd}
  .cg{flex:1;position:relative;min-width:0;background:#fff}
  .cg canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
  .zb{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:4px}
  .calc .ch .ic{color:#fff}.calc .ch button{display:inline-flex;align-items:center}.calc .ch>span:first-child{display:inline-flex;align-items:center;gap:6px}
  .calc .zb button,.calc .cf button,.calc .rx,.calc .kk button,.calc .kt .tab{display:inline-flex;align-items:center;justify-content:center;gap:2px}
  .calc .kk button.go .ic{color:#fff}.calc .zb .ic svg{width:20px;height:20px}
  .calc .zb button{width:34px;height:34px;padding:0;font-size:18px;box-shadow:0 1px 4px #0003}
  .kp{flex:none;background:#ececec;border-top:1px solid #aaa;padding:4px 8px 8px}
  .kt{display:flex;gap:2px;align-items:center;margin-bottom:6px}
  .calc .kt .tab{border:0;background:transparent;font-size:16px;padding:4px 14px;border-bottom:3px solid transparent;border-radius:0}
  .calc .kt .tab.on{border-bottom-color:#3aa0f0;font-weight:600;background:transparent;color:#222}
  .kg{display:flex;gap:10px}
  .kk{display:grid;gap:4px}
  .calc .kk button{height:36px;padding:0;font-size:16px;border:1px solid #ccc;background:#fff;border-radius:4px;font-family:Georgia,serif}
  .calc .kk button.n{background:#cdcdcd;font-family:system-ui,sans-serif}
  .calc .kk button.go{background:#3b6fd8;color:#fff;border-color:#3b6fd8;grid-column:span 2}
  .kk sup{font-size:10px;line-height:0}
  .rz{position:absolute;right:0;bottom:0;width:22px;height:22px;cursor:nwse-resize;touch-action:none;background:linear-gradient(135deg,transparent 52%,#888 52%,#888 60%,transparent 60%,transparent 72%,#888 72%,#888 80%,transparent 80%)}
  `;


  // =====================================================================
  //  Maths engine
  // =====================================================================
  const BFN = ['sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'asin', 'acos', 'atan', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh',
    'ln', 'log', 'exp', 'sqrt', 'cbrt', 'abs', 'floor', 'ceil', 'round', 'sign', 'min', 'max', 'mod', 'gcd', 'lcm', 'nthRoot', 'fact'];
  const ALIAS = { arcsin: 'asin', arccos: 'acos', arctan: 'atan' };
  const isBuiltin = n => BFN.includes(n) || n === 'pi' || n === 'tau' || n === 'ans';
  const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Normalise typed symbols to plain ASCII operators.
  const norm = s => String(s).replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt')
    .replace(/²/g, '^2').replace(/³/g, '^3').replace(/≤/g, '<=').replace(/≥/g, '>=').trim();

  // Which function / variable names the rows define (needed before tokenizing so "f(x)" and "a1" are recognised).
  const FN_LHS = /^([A-Za-z][A-Za-z0-9_]*)\(([A-Za-z])\)$/;
  const VAR_LHS = /^([A-Za-z])(_[A-Za-z0-9]+|_\{[^}]*\}|\d*)$/;
  function splitRel(t) {
    const m = t.match(/<=|>=|=|<|>/g); if (!m) return { op: null };
    if (m.length > 1) return { bad: 1 };
    const i = t.search(/<=|>=|=|<|>/); return { l: t.slice(0, i), op: m[0], r: t.slice(i + m[0].length) };
  }
  const varName = lhs => { const m = lhs.match(VAR_LHS); if (!m || /^[xye]$/.test(lhs)) return null; return m[1] + m[2].replace(/[{}]/g, ''); };
  function collectDefs(texts) {
    const fns = new Set(), vars = new Set();
    for (const s of texts) {
      const sp = splitRel(norm(s)); if (sp.op !== '=') continue; const l = sp.l.replace(/\s+/g, '');
      const f = l.match(FN_LHS); if (f && !isBuiltin(f[1])) { fns.add(f[1]); continue; }
      const v = varName(l); if (v) vars.add(v);
    }
    return { fns, vars };
  }

  // ----- tokenizer -----
  let candKey = '', candList = [];
  function cands(defs) {
    const key = [...defs.fns].join(',') + '|' + [...defs.vars].join(','); if (key === candKey) return candList;
    const a = []; BFN.forEach(n => a.push([n, 'fn', 0])); ['pi', 'tau', 'ans', 'e'].forEach(n => a.push([n, 'const']));
    defs.fns.forEach(n => a.push([n, 'fn', 1])); defs.vars.forEach(n => { if (n.length > 1 && !n.includes('_')) a.push([n, 'var']); });
    a.sort((p, q) => q[0].length - p[0].length); candKey = key; candList = a; return a;
  }
  function tokenize(s, defs) {
    const T = [], C = cands(defs); let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      let m;
      if ((m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i)))) { T.push({ k: 'num', s: m[1] }); i += m[1].length; continue; }
      if (c === '(') { T.push({ k: 'lp' }); i++; continue; }
      if (c === ')') { T.push({ k: 'rp' }); i++; continue; }
      if (c === ',') { T.push({ k: 'comma' }); i++; continue; }
      if (c === '|') { T.push({ k: 'bar' }); i++; continue; }
      if ('+-*/^!'.includes(c)) { T.push({ k: 'op', v: c }); i++; continue; }
      if (/[A-Za-zͰ-Ͽ]/.test(c)) {
        const hit = C.find(x => s.startsWith(x[0], i));
        if (hit) { T.push(hit[1] === 'fn' ? { k: 'fn', v: hit[0], u: hit[2] } : hit[1] === 'const' ? { k: 'const', n: hit[0] } : { k: 'var', n: hit[0] }); i += hit[0].length; continue; }
        let n = c; i++;
        if (s[i] === '_') {
          const mm = /^_(\{[^}]*\}|[A-Za-z0-9]+)/.exec(s.slice(i));
          if (mm) { n += '_' + mm[1].replace(/[{}]/g, ''); i += mm[0].length; }
        }
        T.push({ k: 'var', n }); continue;
      }
      T.push({ k: 'bad' }); i++;
    }
    return T;
  }

  // ----- parser (lenient: always returns a tree; `bad` marks missing pieces) -----
  function parse(T) {
    let p = 0, bad = false, abs = 0;
    const peek = () => T[p], isOp = v => T[p] && T[p].k === 'op' && T[p].v === v;
    const starts = t => !!t && (t.k === 'num' || t.k === 'var' || t.k === 'const' || t.k === 'fn' || t.k === 'lp' || (t.k === 'bar' && abs === 0));
    const hole = () => { bad = true; return { t: 'hole' }; };
    function expr() {
      let a = term();
      while (isOp('+') || isOp('-')) { const op = T[p++].v; a = { t: 'bin', op, a, b: term() }; }
      return a;
    }
    function term() {
      let a = unary();
      for (;;) {
        if (isOp('*') || isOp('/')) { const op = T[p++].v; a = { t: 'bin', op, a, b: unary() }; }
        else if (starts(peek())) a = { t: 'bin', op: '*', imp: 1, a, b: power() };
        else return a;
      }
    }
    function unary() {
      if (isOp('-')) { p++; return { t: 'neg', a: unary() }; }
      if (isOp('+')) { p++; return unary(); }
      return power();
    }
    function power() {
      const base = postfix();
      if (isOp('^')) { p++; return { t: 'bin', op: '^', a: base, b: unary() }; }
      return base;
    }
    function postfix() {
      let a = atom();
      while (isOp('!')) { p++; a = { t: 'fact', a }; }
      return a;
    }
    function atom() {
      const t = peek(); if (!starts(t)) return hole();
      p++;
      if (t.k === 'num') return { t: 'num', v: parseFloat(t.s), s: t.s };
      if (t.k === 'var') return { t: 'var', n: t.n };
      if (t.k === 'const') return { t: 'const', n: t.n };
      if (t.k === 'lp') { const e = expr(); if (peek() && peek().k === 'rp') p++; return { t: 'par', a: e }; }
      if (t.k === 'bar') { abs++; const e = expr(); abs--; if (peek() && peek().k === 'bar') p++; return { t: 'abs', a: e }; }
      // function
      const n = { t: 'fn', n: t.v, u: t.u, args: [] };
      if (isOp('^')) { p++; n.pow = postfix(); }
      if (peek() && peek().k === 'lp') {
        p++;
        if (!(peek() && peek().k === 'rp')) { n.args.push(expr()); while (peek() && peek().k === 'comma') { p++; n.args.push(expr()); } }
        if (peek() && peek().k === 'rp') p++;
        if (!n.args.length) n.args.push(hole());
      } else if (!starts(peek())) n.args.push(hole());
      else { // no brackets: sin x, sin 2x, sinxcosx  (operand = juxtaposed factors, stopping at the next function)
        let a = power();
        while (starts(peek()) && peek().k !== 'fn') a = { t: 'bin', op: '*', imp: 1, a, b: power() };
        n.args.push(a);
      }
      return n;
    }
    const ast = expr();
    if (p < T.length) bad = true;
    return { ast, bad };
  }
  const uses = (n, name) => { if (!n || typeof n !== 'object') return false; if (n.t === 'var' && n.n === name) return true;
    return [n.a, n.b, n.pow, ...(n.args || [])].some(c => uses(c, name)); };

  // ----- renderer: tree -> HTML (function names italic, variables upright) -----
  const strip = n => n.t === 'par' ? n.a : n;
  const fnm = n => '<i class="fnn">' + esc(n) + '</i>';
  const nm = n => { const i = n.indexOf('_'); return i < 0 ? esc(n) : esc(n.slice(0, i)) + '<sub>' + esc(n.slice(i + 1)) + '</sub>'; };
  function rd(n) {
    switch (n.t) {
      case 'num': return esc(n.s);
      case 'hole': return '<span class="hole"></span>';
      case 'var': return nm(n.n);
      case 'const': return n.n === 'pi' ? 'π' : n.n === 'tau' ? 'τ' : n.n === 'e' ? 'e' : fnm('ans');
      case 'par': return '(' + rd(n.a) + ')';
      case 'neg': return '−' + rd(n.a);
      case 'abs': return '|' + rd(n.a) + '|';
      case 'fact': return rd(n.a) + '!';
      case 'bin':
        if (n.op === '/') return '<span class="fr"><span class="nu">' + rd(strip(n.a)) + '</span><span class="de">' + rd(strip(n.b)) + '</span></span>';
        if (n.op === '^') return rd(n.a) + '<sup>' + rd(strip(n.b)) + '</sup>';
        if (n.op === '*') return n.imp ? rd(n.a) + rd(n.b) : rd(n.a) + '<span class="op">×</span>' + rd(n.b);
        return rd(n.a) + '<span class="op">' + (n.op === '-' ? '−' : '+') + '</span>' + rd(n.b);
      case 'fn': {
        const a = n.args.map(x => rd(strip(x)));
        if (n.n === 'sqrt') return '√<span class="ov">' + a[0] + '</span>';
        if (n.n === 'cbrt') return '<span class="rt">3</span>√<span class="ov">' + a[0] + '</span>';
        if (n.n === 'nthRoot' && a.length > 1) return '<span class="rt">' + a[1] + '</span>√<span class="ov">' + a[0] + '</span>';
        if (n.n === 'abs' && !n.pow) return '|' + a[0] + '|';
        return fnm(n.n) + (n.pow ? '<sup>' + rd(strip(n.pow)) + '</sup>' : '') + '(' + a.join(', ') + ')';
      }
    }
    return '';
  }

  // ----- compiler: tree -> JS function (built only from tree nodes: numbers, fixed names, JSON-quoted identifiers) -----
  function mkM(d) {
    const k = d ? Math.PI / 180 : 1, ik = d ? 180 / Math.PI : 1;
    const gcd = (a, b) => { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); while (b) [a, b] = [b, a % b]; return a; };
    return {
      sin: x => Math.sin(x * k), cos: x => Math.cos(x * k), tan: x => Math.tan(x * k),
      sec: x => 1 / Math.cos(x * k), csc: x => 1 / Math.sin(x * k), cot: x => 1 / Math.tan(x * k),
      asin: x => Math.asin(x) * ik, acos: x => Math.acos(x) * ik, atan: x => Math.atan(x) * ik,
      sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, asinh: Math.asinh, acosh: Math.acosh, atanh: Math.atanh,
      ln: Math.log, log: (x, b) => b === undefined ? Math.log10(x) : Math.log(x) / Math.log(b), exp: Math.exp,
      sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, sign: Math.sign,
      round: (x, n) => n === undefined ? Math.round(x) : Math.round(x * Math.pow(10, n)) / Math.pow(10, n),
      min: Math.min, max: Math.max, mod: (a, b) => a - b * Math.floor(a / b), gcd, lcm: (a, b) => a && b ? Math.abs(Math.round(a) * Math.round(b)) / gcd(a, b) : 0,
      nthRoot: (v, n) => n === 3 ? Math.cbrt(v) : (v < 0 && n % 2 !== 0 ? -Math.pow(-v, 1 / n) : Math.pow(v, 1 / n)),
      fact: n => { if (!(n >= 0) || n !== Math.floor(n) || n > 170) return NaN; let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; },
      pow: (a, b) => { if (a < 0 && b !== Math.floor(b)) { const n = Math.round(1 / b); if (Math.abs(1 / b - n) < 1e-9 && n % 2 !== 0) return -Math.pow(-a, b); } return Math.pow(a, b); },
      nan: () => NaN
    };
  }
  function compile(ast, params, M, S) {
    const free = new Set();
    const g = n => {
      switch (n.t) {
        case 'num': return '(' + n.v + ')';
        case 'hole': return 'NaN';
        case 'var': { const i = params.indexOf(n.n); if (i >= 0) return 'p' + i; free.add(n.n); return 'S[' + JSON.stringify(n.n) + ']'; }
        case 'const': return n.n === 'pi' ? 'Math.PI' : n.n === 'tau' ? '(2*Math.PI)' : n.n === 'e' ? 'Math.E' : 'S.ans';
        case 'par': return '(' + g(n.a) + ')';
        case 'neg': return '(-' + g(n.a) + ')';
        case 'abs': return 'Math.abs(' + g(n.a) + ')';
        case 'fact': return 'M.fact(' + g(n.a) + ')';
        case 'bin': { const a = g(n.a), b = g(n.b); return n.op === '^' ? 'M.pow(' + a + ',' + b + ')' : '(' + a + n.op + b + ')'; }
        case 'fn': {
          const args = n.args.map(g).join(',');
          const c = n.u ? '(S[' + JSON.stringify(n.n) + ']||M.nan)(' + args + ')' : 'M.' + (ALIAS[n.n] || n.n) + '(' + args + ')';
          return n.pow ? 'M.pow(' + c + ',' + g(n.pow) + ')' : c;
        }
      }
      return 'NaN';
    };
    const code = g(ast);
    const f = new Function('M', 'S', 'return function(' + params.map((_, i) => 'p' + i).join(',') + '){return ' + code + '}')(M, S);
    return { f, free };
  }
  const safe = f => (...a) => { try { const v = f(...a); return typeof v === 'number' ? v : NaN; } catch (e) { return NaN; } };
  const fmt = v => { if (Number.isNaN(v)) return 'undefined'; if (!isFinite(v)) return v > 0 ? '∞' : '-∞'; if (Math.abs(v) < 1e-13) return '0'; return String(+v.toPrecision(10)); };

  // ----- one row of text -> {k, ast, html, ...} -----
  function analyse(text, defs) {
    const t = norm(text); if (!t) return { k: 'empty' };
    const sp = splitRel(t); if (sp.bad) return { k: 'bad', html: esc(t) };
    const P = s => parse(tokenize(s, defs));
    if (!sp.op) { const q = P(t); return { k: 'expr', ast: q.ast, bad: q.bad, html: rd(q.ast) }; }
    const R = P(sp.r), l = sp.l.replace(/\s+/g, '');
    if (sp.op !== '=') { const L = P(sp.l); return { k: 'ineq', bad: 1, html: rd(L.ast) + '<span class="op">' + esc(sp.op.replace('<=', '≤').replace('>=', '≥')) + '</span>' + rd(R.ast) }; }
    const fm = l.match(FN_LHS);
    if (fm && !isBuiltin(fm[1])) return { k: 'fn', name: fm[1], arg: fm[2], ast: R.ast, bad: R.bad, html: fnm(fm[1]) + '(' + nm(fm[2]) + ')<span class="op">=</span>' + rd(R.ast) };
    const L = P(sp.l), html = rd(L.ast) + '<span class="op">=</span>' + rd(R.ast), bad = L.bad || R.bad;
    const imp = () => ({ k: 'imp', bad, html, ast: { t: 'bin', op: '-', a: { t: 'par', a: L.ast }, b: { t: 'par', a: R.ast } } });
    const ux = uses(R.ast, 'x'), uy = uses(R.ast, 'y');
    if (l === 'y') return uy ? imp() : { k: 'plot', ast: R.ast, bad: R.bad, html };
    if (l === 'x') return ux || uy ? imp() : { k: 'vline', ast: R.ast, bad: R.bad, html };
    const vn = varName(l);
    if (vn && !ux && !uy) {
      let lit = null; const a = R.ast;
      if (a.t === 'num') lit = a.v; else if (a.t === 'neg' && a.a.t === 'num') lit = -a.a.v;
      return { k: 'var', name: vn, ast: a, bad: R.bad, html, lit };
    }
    return imp();
  }


  // ----- maths editor output (LaTeX) -> the plain text the engine understands -----
  const TEXNAMES = new Set(['sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'ln', 'log', 'exp', 'min', 'max', 'gcd', 'lcm']);
  function tex2text(t) {
    let i = 0;
    const seq = stop => { let o = ''; while (i < t.length && t[i] !== stop) o += item(); return o; };
    const one = () => { if (t[i] === '{') { i++; const r = seq('}'); i++; return r; } return item(); };
    function item() {
      const c = t[i];
      if (c === '\\') {
        const m = /^\\([a-zA-Z]+|.)/.exec(t.slice(i)); i += m[0].length; const n = m[1];
        if (n === 'frac') { const a = one(), b = one(); return '((' + a + ')/(' + b + '))'; }
        if (n === 'sqrt') { let o = null; if (t[i] === '[') { const e = t.indexOf(']', i); o = tex2text(t.slice(i + 1, e)); i = e + 1; } const a = one(); return o != null ? 'nthRoot(' + a + ',' + o + ')' : 'sqrt(' + a + ')'; }
        if (n === 'left' || n === 'right') { const d = t[i++]; if (d === '\\') { i++; return ''; } return d === '.' ? '' : d; }
        if (n === 'operatorname') return one();
        if (n === 'cdot' || n === 'times') return '*';
        if (n === 'div') return '/';
        if (n === 'pi' || n === 'tau') return n;
        if (n === 'le' || n === 'leq') return '<=';
        if (n === 'ge' || n === 'geq') return '>=';
        if (n === ' ' || n === ',' || n === ';' || n === ':') return ' ';
        if (TEXNAMES.has(n)) return t[i] === '\\' && /^\\left\(/.test(t.slice(i)) ? n : n + ' ';
        return '';
      }
      if (c === '{') { i++; const r = seq('}'); i++; return '(' + r + ')'; }
      if (c === '^') { i++; const a = one(); return '^' + (a.length > 1 && !/^\d+$/.test(a) ? '(' + a + ')' : a); }
      if (c === '_') { i++; return '_{' + one() + '}'; }
      i++; return c;
    }
    return seq().trim();
  }

  // ----- MathQuill (the maths editor) is fetched the first time a calculator opens -----
  let MQ = null, mqLoading = null;
  function loadMQ() { // tries this server first, then a public copy, so the editor still loads if the server's copy is missing
    if (MQ) return Promise.resolve(MQ); if (mqLoading) return mqLoading;
    const L = (u, css) => new Promise((ok, no) => { const e = document.createElement(css ? 'link' : 'script'); if (css) { e.rel = 'stylesheet'; e.href = u; } else e.src = u; e.onload = ok; e.onerror = () => { e.remove(); no(new Error(u)); }; document.head.append(e); });
    const CDN = 'https://cdn.jsdelivr.net/npm/';
    const SRC = [['/vendor/mathquill.css', '/vendor/jquery.js', '/vendor/mathquill.js'], [CDN + 'mathquill@0.10.1-a/build/mathquill.css', CDN + 'jquery@3.7.1/dist/jquery.min.js', CDN + 'mathquill@0.10.1-a/build/mathquill.min.js']];
    const attempt = k => { const [c, j, m] = SRC[k]; return L(c, 1).then(() => window.jQuery ? 0 : L(j)).then(() => L(m)).then(() => { MQ = window.MathQuill.getInterface(2); return MQ; }); };
    mqLoading = attempt(0).catch(() => attempt(1)).catch(e => { mqLoading = null; throw e; });
    return mqLoading;
  }
  const MQCFG = { spaceBehavesLikeTab: true, charsThatBreakOutOfSupSub: '+-=<>', supSubsRequireOperand: true, restrictMismatchedBrackets: false,
    autoOperatorNames: 'sin cos tan sec csc cot asin acos atan sinh cosh tanh asinh acosh atanh arcsin arccos arctan ln log exp abs floor ceil round sign min max mod gcd lcm cbrt ans',
    autoCommands: 'pi tau sqrt nthroot' };
  let zTop = 6;


  // =====================================================================
  //  One calculator window (kind = 'graph' or 'sci')
  // =====================================================================
  function make(kind) {
    const SCI = kind === 'sci', KEY = SCI ? 'wb_sci' : 'wb_calc', BTN = SCI ? 'cs' : 'cb';
    let win, rowsEl, cvs, ctx, kp, kbBtn, rows = [], deg = 0, view = null, tab = 'main', kpOpen = SCI ? 1 : 0, lastField = null, colorIdx = 0, uid = 0, built = false;

    // ---------- keypad: every key acts on the maths field being edited ----------
    const T = s => mf => mf.typedText(s), C = s => mf => mf.cmd(s), F = n => mf => mf.typedText(n + '(');
    const MAINL = [['a<sup>2</sup>', mf => { mf.typedText('^2'); mf.keystroke('Right'); }, 'square'], ['a<sup>b</sup>', C('^'), 'power'], ['|a|', T('|'), 'absolute value'], ['√', C('\\sqrt'), 'square root'],
      ['<sup>n</sup>√', C('\\nthroot'), 'nth root'], ['π', C('\\pi'), 'pi'], ['sin', F('sin')], ['cos', F('cos')], ['tan', F('tan')], ['(', T('(')], [')', T(')')], [',', T(',')]];
    const ABC = 'xyzabcdefghkmnpqrtuvwijl'.split('').map(c => [c, T(c)]);
    const FUNC = [...['asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh'].map(n => [n, F(n)]), ['ln', F('ln'), 'natural log'], ['log', F('log'), 'log base 10, or log(x, base)'], ['exp', F('exp')], ['abs', F('abs')],
      ['floor', F('floor')], ['ceil', F('ceil')], ['round', F('round')], ['sign', F('sign')], ['min', F('min')], ['max', F('max')], ['mod', F('mod')], ['gcd', F('gcd')], ['n!', T('!')], ['e', T('e')],
      ['cbrt', F('cbrt')], ['sec', F('sec')], ['csc', F('csc')], ['cot', F('cot')]];
    const MID = [['7', T('7')], ['8', T('8')], ['9', T('9')], ['÷', T('/'), 'fraction'], ['4', T('4')], ['5', T('5')], ['6', T('6')], ['×', C('\\cdot')], ['1', T('1')], ['2', T('2')], ['3', T('3')], ['−', T('-')],
      ['0', T('0')], ['.', T('.')], ['ans', T('ans'), 'previous answer'], ['+', T('+')]];

    // ---------- rows ----------
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ rows: rows.map(r => ({ l: r.mf.latex(), mn: r.mn, mx: r.mx })), deg })); } catch (e) {} };
    const decimals = step => Math.max(0, -Math.floor(Math.log10(step)));
    function setLatex(r, tex) { r.quiet = 1; try { r.mf.latex(tex); } finally { r.quiet = 0; } r.mqw.classList.toggle('empty', !r.mf.latex()); }
    function updateRowUI(r) {
      const I = r.info || { k: 'empty' };
      r.mqw.classList.toggle('empty', !r.mf.latex());
      if (SCI) return;
      const isSl = I.k === 'var' && I.lit != null && !I.bad;
      r.sl.classList.toggle('on', !!isSl);
      if (isSl && !r.sliding) {
        const v = I.lit; if (r.mn == null || r.mx == null || !(r.mn < r.mx)) { r.mn = -10; r.mx = 10; }
        if (v > r.mx || v < r.mn) { const h = Math.abs(v) * .5 + 1; if (v > r.mx) r.mx = Math.ceil(v + h); if (v < r.mn) r.mn = Math.floor(v - h); }
        r.step = Math.pow(10, Math.floor(Math.log10((r.mx - r.mn) / 200)));
        r.rng.min = r.mn; r.rng.max = r.mx; r.rng.step = r.step; r.rng.value = v;
        if (document.activeElement !== r.smn) r.smn.value = r.mn; if (document.activeElement !== r.smx) r.smx.value = r.mx;
      }
      r.vname = isSl ? I.name : null;
      r.ad.innerHTML = '';
      for (const n of r.undef || []) {
        const b = mk('button', '', '＋ slider: ' + esc(n.replace('_', ''))); b.title = 'Add a slider for ' + n;
        b.onclick = () => { addRow(n + '=1', rows.indexOf(r), 0); save(); recalc(); };
        r.ad.append(b);
      }
    }
    function addRow(text, at, focus, saved) {
      const r = { color: SCI ? '#555' : PAL[colorIdx++ % PAL.length], hide: 0, mn: saved && saved.mn != null ? saved.mn : null, mx: saved && saved.mx != null ? saved.mx : null, quiet: 0 };
      r.el = mk('div', 'row'); r.bd = mk('button', 'bd', String(++uid)); r.bd.style.background = r.color; r.bd.title = SCI ? '' : 'Show / hide this graph';
      const rb = mk('div', 'rb'); r.mqw = mk('span', 'mqw empty'); r.mqw.dataset.ph = SCI ? 'Type a calculation' : 'Type an expression';
      r.res = mk('div', 'res'); r.ad = mk('div', 'ad');
      r.sl = mk('div', 'sl'); r.smn = mk('input', 'sn'); r.smx = mk('input', 'sn'); r.rng = mk('input'); r.rng.type = 'range'; r.sl.append(r.smn, r.rng, r.smx);
      r.smn.title = 'Slider minimum'; r.smx.title = 'Slider maximum';
      const x = mk('button', 'rx', WBI.h('close')); x.title = 'Delete this line';
      rb.append(r.mqw, r.sl, r.ad, r.res); r.el.append(r.bd, rb, x);
      const i = at == null ? rows.length : at; rows.splice(i, 0, r); rowsEl.insertBefore(r.el, rowsEl.children[i] || null);
      r.mf = MQ.MathField(r.mqw, Object.assign({}, MQCFG, { handlers: {
        edit: () => { if (r.quiet) return; r.mqw.classList.toggle('empty', !r.mf.latex()); if (r === rows[rows.length - 1] && r.mf.latex()) addRow('', null, 0); save(); recalc(); },
        enter: () => commit(r),
        upOutOf: () => go(r, -1), downOutOf: () => go(r, 1),
        deleteOutOf: () => { if (!r.mf.latex() && rows.length > 1) { const p = rows[Math.max(0, rows.indexOf(r) - 1)]; x.click(); focusRow(p); } }
      } }));
      r.text = () => tex2text(r.mf.latex());
      const ta = r.mqw.querySelector('textarea'); if (ta) ta.setAttribute('inputmode', kpOpen ? 'none' : 'text');
      r.mqw.addEventListener('focusin', () => { lastField = r.mf; markAct(r); r.el.scrollIntoView({ block: 'nearest' }); });
      if (saved && saved.l != null) setLatex(r, saved.l); else if (text) { r.quiet = 1; r.mf.typedText(text); r.quiet = 0; r.mqw.classList.toggle('empty', !r.mf.latex()); }
      r.bd.onclick = () => { if (SCI) return; r.hide = 1 - r.hide; r.bd.classList.toggle('off', !!r.hide); draw(); };
      x.onclick = () => { rows.splice(rows.indexOf(r), 1); r.el.remove(); if (!rows.length) addRow('', null, 0); renumber(); save(); recalc(); };
      r.rng.oninput = () => {
        if (!r.vname) return; const v = +r.rng.value, val = +v.toFixed(Math.min(decimals(r.step), 10));
        r.sliding = 1; setLatex(r, r.vname.replace(/_(.+)/, '_{$1}') + '=' + val); save(); recalc(); r.sliding = 0;
      };
      const lim = () => { const a = parseFloat(r.smn.value), b = parseFloat(r.smx.value); if (isFinite(a) && isFinite(b) && a < b) { r.mn = a; r.mx = b; } save(); updateRowUI(r); };
      r.smn.onchange = lim; r.smx.onchange = lim;
      renumber(); if (focus) focusRow(r); return r;
    }
    const renumber = () => rows.forEach((r, i) => { r.bd.textContent = i + 1; });
    const markAct = r => rows.forEach(q => q.el.classList.toggle('act', q === r));
    function focusRow(r) { markAct(r); r.mf.focus(); }
    function go(r, d) { const n = rows[rows.indexOf(r) + d]; if (n) focusRow(n); }
    function commit(r) { const i = rows.indexOf(r); let n = rows[i + 1]; if (!n) n = addRow('', null, 0); focusRow(n); }

  // ----- evaluate every row -----
  const SLIDER_OK = /^[A-Za-z](_\w+)?$/;
  function recalc() {
    const texts = rows.map(r => r.text()), defs = collectDefs(texts), M = mkM(deg), S = Object.create(null); S.ans = 0;
    const infos = texts.map(t => analyse(t, defs));
    rows.forEach((r, i) => { r.info = infos[i]; r.plot = null; r.res.textContent = ''; r.res.className = 'res'; r.undef = []; });
    infos.forEach(I => { if (I.k === 'fn' && !I.bad) { const c = compile(I.ast, [I.arg], M, S); I.c = c; S[I.name] = c.f; } });
    // variables: repeat until nothing more resolves, so rows may refer to lines further down
    const vs = [], vc = [];
    infos.forEach((I, i) => { if (I.k === 'var' && !I.bad) { vs.push(i); vc.push(compile(I.ast, [], M, S)); } });
    const done = new Set();
    for (let pass = 0; pass <= vs.length; pass++) {
      let ch = 0;
      vs.forEach((i, j) => {
        if (done.has(i) || ![...vc[j].free].every(n => hasOwn(S, n))) return;
        let v; try { v = vc[j].f(); } catch (e) {}
        if (typeof v === 'number' && isFinite(v)) { S[infos[i].name] = v; done.add(i); ch = 1; }
      });
      if (!ch) break;
    }
    const undef = (r, free) => { r.undef = [...free].filter(n => !hasOwn(S, n) && n !== 'x' && n !== 'y' && n !== 'e' && SLIDER_OK.test(n)); };
    let last = 0;
    rows.forEach((r, i) => {
      const I = infos[i]; S.ans = last;
      try {
        if (I.k === 'ineq') { r.res.textContent = "Inequalities aren't supported yet"; r.res.className = 'res err'; return; }
        if (I.bad) return;
        if (I.k === 'fn') undef(r, I.c.free);
        else if (I.k === 'var') {
          const j = vs.indexOf(i); undef(r, vc[j].free);
          if (done.has(i)) { I.val = S[I.name]; if (I.lit == null) r.res.textContent = I.name.replace('_', '') + ' = ' + fmt(I.val); }
        } else if (I.k === 'plot') { const c = compile(I.ast, ['x'], M, S); undef(r, c.free); r.plot = { t: 'y', f: safe(c.f) }; }
        else if (I.k === 'vline') { const c = compile(I.ast, [], M, S); undef(r, c.free); const v = c.f(); if (typeof v === 'number' && isFinite(v)) r.plot = { t: 'x', v }; }
        else if (I.k === 'imp') { const c = compile(I.ast, ['x', 'y'], M, S); undef(r, c.free); r.plot = { t: 'i', f: safe(c.f) }; }
        else if (I.k === 'expr') {
          if (uses(I.ast, 'x')) { const c = compile(I.ast, ['x'], M, S); undef(r, c.free); r.plot = { t: 'y', f: safe(c.f) }; }
          else {
            const c = compile(I.ast, [], M, S); undef(r, c.free);
            if ([...c.free].every(n => hasOwn(S, n))) { const v = c.f(); if (typeof v === 'number') { r.res.textContent = '= ' + fmt(v); if (isFinite(v)) last = v; } }
          }
        }
      } catch (e) { /* half-typed: stay quiet */ }
    });
    if (SCI) rows.forEach(r => { if (r.plot) { r.res.textContent = 'Plot this in the graphing calculator'; r.res.className = 'res err'; } });
    rows.forEach(updateRowUI);
    draw();
  }


  // ---------- graph ----------
  const SEG = { 1: [['L', 'B']], 2: [['B', 'R']], 3: [['L', 'R']], 4: [['T', 'R']], 5: [['T', 'L'], ['B', 'R']], 6: [['T', 'B']], 7: [['T', 'L']], 8: [['T', 'L']], 9: [['T', 'B']],
    10: [['T', 'R'], ['L', 'B']], 11: [['T', 'R']], 12: [['L', 'R']], 13: [['B', 'R']], 14: [['L', 'B']] };
  function implicitPath(F, W, H, s) { // marching squares on a 4px grid
    const cs = 4, nx = Math.ceil(W / cs) + 1, ny = Math.ceil(H / cs) + 1, v = new Float64Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = F(view.cx + (i * cs - W / 2) / s, view.cy - (j * cs - H / 2) / s);
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = v[j * nx + i], b = v[j * nx + i + 1], c = v[(j + 1) * nx + i + 1], d = v[(j + 1) * nx + i];
      if (!(isFinite(a) && isFinite(b) && isFinite(c) && isFinite(d))) continue;
      const idx = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0); if (idx === 0 || idx === 15) continue;
      const x0 = i * cs, y0 = j * cs;
      const E = e => e === 'T' ? [x0 + cs * a / (a - b), y0] : e === 'R' ? [x0 + cs, y0 + cs * b / (b - c)] : e === 'B' ? [x0 + cs * d / (d - c), y0 + cs] : [x0, y0 + cs * a / (a - d)];
      for (const [p, q] of SEG[idx]) { const P = E(p), Q = E(q); ctx.moveTo(P[0], P[1]); ctx.lineTo(Q[0], Q[1]); }
    }
  }
  function draw() {
    if (!win || win.hidden || !cvs) return;
    const r = cvs.getBoundingClientRect(), d = devicePixelRatio || 1, W = r.width, H = r.height; if (W < 2 || H < 2) return;
    const pw = Math.round(W * d), ph = Math.round(H * d); if (cvs.width !== pw || cvs.height !== ph) { cvs.width = pw; cvs.height = ph; }
    if (!view) view = { cx: 0, cy: 0, s: W / 20 };
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    const s = view.s, X = x => W / 2 + (x - view.cx) * s, Y = y => H / 2 - (y - view.cy) * s;
    const x0 = view.cx - W / 2 / s, x1 = view.cx + W / 2 / s, y0 = view.cy - H / 2 / s, y1 = view.cy + H / 2 / s;
    const raw = 70 / s, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p, mant = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10, step = mant * p, minor = step / (mant === 2 ? 4 : 5);
    const lines = (st, col, lw) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
      for (let i = Math.ceil(x0 / st); i * st <= x1; i++) { const x = Math.round(X(i * st)) + .5; ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (let i = Math.ceil(y0 / st); i * st <= y1; i++) { const y = Math.round(Y(i * st)) + .5; ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
    };
    if ((x1 - x0) / minor < 300 && (y1 - y0) / minor < 300) lines(minor, '#eee', 1);
    lines(step, '#c9c9c9', 1);
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5; ctx.beginPath();
    const ax = Math.round(X(0)) + .5, ay = Math.round(Y(0)) + .5;
    if (ax >= 0 && ax <= W) { ctx.moveTo(ax, 0); ctx.lineTo(ax, H); } if (ay >= 0 && ay <= H) { ctx.moveTo(0, ay); ctx.lineTo(W, ay); } ctx.stroke();
    ctx.fillStyle = '#333'; ctx.font = '12px system-ui,sans-serif';
    const tick = v => String(+(Math.abs(v) < 1e-12 ? 0 : v).toPrecision(8));
    const ly = Math.max(14, Math.min(H - 4, Y(0) + 14)), lx = Math.max(4, Math.min(W - 4, X(0) - 5));
    ctx.textAlign = 'center'; for (let i = Math.ceil(x0 / step); i * step <= x1; i++) { const tx = X(i * step); if (i && tx > 16 && tx < W - 16) ctx.fillText(tick(i * step), tx, ly); }
    ctx.textAlign = lx > 30 ? 'right' : 'left'; for (let i = Math.ceil(y0 / step); i * step <= y1; i++) if (i) ctx.fillText(tick(i * step), lx > 30 ? lx : X(0) + 5, Y(i * step) + 4);
    ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const r of rows) {
      if (!r.plot || r.hide) continue; ctx.strokeStyle = r.color; ctx.beginPath();
      if (r.plot.t === 'x') { const x = X(r.plot.v); ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      else if (r.plot.t === 'i') implicitPath(r.plot.f, W, H, s);
      else {
        let pen = false, py = 0;
        for (let px = 0; px <= W; px++) {
          const y = r.plot.f(view.cx + (px - W / 2) / s);
          if (!isFinite(y)) { pen = false; continue; }
          const sy = Math.max(-1e4, Math.min(H + 1e4, Y(y)));
          if (pen && Math.abs(sy - py) > H * 2) pen = false; // jump across an asymptote
          if (!pen) { ctx.moveTo(px, sy); pen = true; } else ctx.lineTo(px, sy);
          py = sy;
        }
      }
      ctx.stroke();
    }
  }
  // ---------- snapshot: the graph as a picture, with its equations written in the corner ----------
  const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻', 'n': 'ⁿ' };
  function pretty(t) {
    for (let k = 0; k < 4; k++) t = t.replace(/\(\(([^()]*)\)\/\(([^()]*)\)\)/g, (m, a, b) => (/^[\w.]+$/.test(a) ? a : '(' + a + ')') + '/' + (/^[\w.]+$/.test(b) ? b : '(' + b + ')')).replace(/sqrt\(\(([^()]*)\)\)/g, 'sqrt($1)');
    t = t.replace(/(sin|cos|tan|ln|log|exp) \(/g, '$1('); // plain-text version of a line, nicer to read on a picture
    return norm(t).replace(/\^(-?\d+|n)/g, (m, e) => [...e].map(ch => SUP[ch] || ch).join('')).replace(/\^\(([^()]*)\)/g, '^($1)')
      .replace(/\bpi\b/g, 'π').replace(/\btau\b/g, 'τ').replace(/sqrt/g, '√').replace(/\*/g, '·').replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/\s*=\s*/g, ' = ');
  }
  function snapshot() {
    if (!window.WBAddFile) return;
    draw(); const d = devicePixelRatio || 1, out = document.createElement('canvas'); out.width = cvs.width; out.height = cvs.height;
    const c = out.getContext('2d'); c.drawImage(cvs, 0, 0);
    const lines = rows.filter(r => r.text().trim() && r.info && ((r.plot && !r.hide) || r.info.k === 'var' || r.info.k === 'fn'))
      .map(r => ({ t: pretty(r.text()), col: r.color, def: !r.plot }));
    if (lines.length) {
      const fs = 15 * d, pad = 8 * d, lh = fs * 1.5; c.font = fs + 'px "Cambria Math","Times New Roman",Georgia,serif';
      const wmax = Math.min(out.width * 0.8, Math.max(...lines.map(l => c.measureText(l.t).width)) + 2 * pad + 22 * d);
      c.fillStyle = 'rgba(255,255,255,.88)'; c.strokeStyle = '#bbb'; c.lineWidth = d;
      const bx = 10 * d, by = 10 * d, bh = lines.length * lh + pad; c.fillRect(bx, by, wmax, bh); c.strokeRect(bx, by, wmax, bh);
      c.textBaseline = 'middle'; lines.forEach((l, i) => {
        const y = by + pad / 2 + lh * (i + 0.5);
        c.fillStyle = l.def ? '#999' : l.col; c.fillRect(bx + pad, y - 5 * d, 14 * d, 10 * d); // colour key (grey for definitions such as a = 3)
        c.fillStyle = '#111'; c.fillText(l.t, bx + pad + 22 * d, y, wmax - 2 * pad - 22 * d);
      });
    }
    out.toBlob(bl => { if (bl) window.WBAddFile(new File([bl], 'graph.png', { type: 'image/png' }), { snap: 1 }); }, 'image/png');
  }
  function zoom(f, px, py) { // zoom about a point (canvas coords); default the centre
    if (!view) draw(); if (!view) return;
    const r = cvs.getBoundingClientRect(); if (px == null) { px = r.width / 2; py = r.height / 2; }
    const wx = view.cx + (px - r.width / 2) / view.s, wy = view.cy - (py - r.height / 2) / view.s;
    view.s = Math.max(1e-4, Math.min(1e6, view.s * f));
    view.cx = wx - (px - r.width / 2) / view.s; view.cy = wy + (py - r.height / 2) / view.s; draw();
  }
  function graphEvents() {
    const P = new Map(); let lastD = 0;
    cvs.onpointerdown = e => { cvs.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); lastD = 0; };
    cvs.onpointermove = e => {
      const o = P.get(e.pointerId); if (!o) return;
      if (P.size === 1) { view.cx -= (e.clientX - o[0]) / view.s; view.cy += (e.clientY - o[1]) / view.s; o[0] = e.clientX; o[1] = e.clientY; draw(); return; }
      o[0] = e.clientX; o[1] = e.clientY; const [a, b] = [...P.values()], dist = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      const r = cvs.getBoundingClientRect(); if (lastD) zoom(dist / lastD, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); lastD = dist;
    };
    cvs.onpointerup = cvs.onpointercancel = e => { P.delete(e.pointerId); lastD = 0; };
    cvs.addEventListener('wheel', e => { e.preventDefault(); const r = cvs.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  }



    // ---------- keypad rendering ----------
    function field() { if (lastField) return lastField; const r = rows[rows.length - 1]; focusRow(r); return r.mf; }
    function key(label, fn, cls, tip) {
      const b = mk('button', cls || '', label); if (tip) b.title = tip;
      b.onpointerdown = e => e.preventDefault(); b.onmousedown = e => e.preventDefault(); // keep the cursor in the line being edited
      b.onclick = () => { const mf = field(); mf.focus(); fn(mf); };
      return b;
    }
    function grid(items, cols, flex) {
      const g = mk('div', 'kk'); g.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)'; g.style.flex = flex;
      items.forEach(([l, fn, tip]) => g.append(key(l, fn, /^[0-9.]$/.test(l) ? 'n' : '', tip))); return g;
    }
    function kpRender() {
      kp.innerHTML = '';
      const bar = mk('div', 'kt');
      for (const id of ['main', 'abc', 'func']) { const b = mk('button', 'tab' + (tab === id ? ' on' : ''), id); b.onclick = () => { tab = id; kpRender(); }; bar.append(b); }
      if (!SCI) { const hide = mk('button', 'tab', WBI.h('chevdown')); hide.style.marginLeft = 'auto'; hide.title = 'Hide keypad'; hide.onclick = () => setKp(0); bar.append(hide); }
      const g = mk('div', 'kg');
      g.append(tab === 'main' ? grid(MAINL, 3, '3') : grid(tab === 'abc' ? ABC : FUNC, 6, '3'), grid(MID, 4, '4'));
      const R = mk('div', 'kk'); R.style.gridTemplateColumns = 'repeat(2,1fr)'; R.style.flex = '2.4';
      R.append(key('n!', T('!'), '', 'factorial'), key('<span style="font-size:13px">a<br>b</span>', C('\\frac'), '', 'fraction'),
        key(WBI.h('left'), mf => mf.keystroke('Left'), 'n'), key(WBI.h('right'), mf => mf.keystroke('Right'), 'n'), mk('span'), key(WBI.h('backspace'), mf => mf.keystroke('Backspace'), 'n'),
        key(WBI.h('enter'), () => { const r = rows.find(q => q.mf === lastField); if (r) commit(r); }, 'go'));
      g.append(R); kp.append(bar, g);
    }
    function setKp(on) {
      kpOpen = on; kp.hidden = !on; rows.forEach(r => { const ta = r.mqw.querySelector('textarea'); if (ta) ta.setAttribute('inputmode', on ? 'none' : 'text'); }); if (on) kpRender();
      if (kbBtn) kbBtn.innerHTML = WBI.h('keyboard') + WBI.h(on ? 'chevdown' : 'chevup'); requestAnimationFrame(draw);
    }


    // ---------- window ----------
  function dragger(handle, onMove) {
    handle.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return; e.preventDefault(); handle.setPointerCapture(e.pointerId);
      const sx = e.clientX, sy = e.clientY, r = win.getBoundingClientRect(), o = { l: r.left, t: r.top, w: r.width, h: r.height };
      const mv = ev => onMove(ev.clientX - sx, ev.clientY - sy, o), up = () => { handle.removeEventListener('pointermove', mv); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); };
      handle.addEventListener('pointermove', mv); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
    });
  }

    function build() {
      if (!document.getElementById('calc-css')) { const st = mk('style', '', css); st.id = 'calc-css'; document.head.append(st); }
      win = mk('div', 'calc' + (SCI ? ' sci' : '')); win.id = SCI ? 'sci' : 'calc'; win.hidden = true;
      const w = SCI ? Math.min(360, innerWidth - 20) : Math.min(780, innerWidth - 20), h = SCI ? Math.min(640, Math.max(420, innerHeight - 120)) : Math.min(500, Math.max(300, innerHeight - 130));
      Object.assign(win.style, { width: w + 'px', height: h + 'px', left: (SCI ? Math.max(10, innerWidth - w - 14) : 10) + 'px', top: '110px' });
      win.addEventListener('pointerdown', () => { win.style.zIndex = ++zTop; }, true);
      const head = mk('div', 'ch', '<span>' + (SCI ? WBI.h('scientific') + ' Scientific calculator' : WBI.h('graph') + ' Graphing calculator') + '</span><span class="sp"></span>'); const close = mk('button', '', WBI.h('close')); close.title = 'Hide calculator'; close.onclick = () => toggle(false); head.append(close);
      const body = mk('div', 'cb'), left = mk('div', 'cl'), tb = mk('div', 'ct');
      const add = mk('button', '', '＋'); add.title = 'Add a line'; add.onclick = () => addRow('', null, 1);
      const seg = mk('div', 'seg'), rad = mk('button', 'on', 'RAD'), dg = mk('button', '', 'DEG');
      const setDeg = v => { deg = v; rad.classList.toggle('on', !v); dg.classList.toggle('on', !!v); save(); recalc(); }; rad.onclick = () => setDeg(0); dg.onclick = () => setDeg(1); seg.append(rad, dg);
      const clr = mk('button', '', 'clear all'); clr.onclick = () => { rows.slice().forEach(r => r.el.remove()); rows = []; addRow('', null, 1); save(); recalc(); };
      tb.append(add, seg, clr); rowsEl = mk('div', 'rows'); left.append(tb, rowsEl);
      kp = mk('div', 'kp'); kp.hidden = !kpOpen;
      if (SCI) body.append(left);
      else {
        const foot = mk('div', 'cf'); kbBtn = mk('button', '', WBI.h('keyboard') + WBI.h('chevup')); kbBtn.title = 'Show or hide the keypad'; kbBtn.onclick = () => setKp(kpOpen ? 0 : 1); foot.append(kbBtn); left.append(foot);
        const gwrap = mk('div', 'cg'); cvs = mk('canvas'); ctx = cvs.getContext('2d');
        const zb = mk('div', 'zb'), zi = mk('button', '', WBI.h('plus')), zo = mk('button', '', WBI.h('minus')), zh = mk('button', '', WBI.h('reset')), zc = mk('button', '', WBI.h('camera'));
        zc.title = 'Put a picture of this graph (with its equations) on the board'; zc.style.fontSize = '15px'; zc.onclick = () => snapshot();
        zi.onclick = () => zoom(1.4); zo.onclick = () => zoom(1 / 1.4); zh.onclick = () => { view = null; draw(); }; zi.title = 'Zoom in'; zo.title = 'Zoom out'; zh.title = 'Reset view'; zb.append(zi, zo, zh, zc);
        gwrap.append(cvs, zb); body.append(left, gwrap);
        if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(draw)).observe(gwrap);
        graphEvents();
      }
      const rz = mk('div', 'rz'); rz.title = 'Resize';
      win.append(head, body, kp, rz); document.body.append(win);
      dragger(head, (dx, dy, o) => { win.style.left = Math.max(-o.w + 90, Math.min(innerWidth - 90, o.l + dx)) + 'px'; win.style.top = Math.max(0, Math.min(innerHeight - 40, o.t + dy)) + 'px'; });
      dragger(rz, (dx, dy, o) => { win.style.width = Math.max(SCI ? 300 : 400, Math.min(innerWidth - o.l, o.w + dx)) + 'px'; win.style.height = Math.max(SCI ? 420 : 300, Math.min(innerHeight - o.t, o.h + dy)) + 'px'; });
      // restore saved lines (older saves were plain text)
      let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
      (saved.rows && saved.rows.length ? saved.rows : ['']).forEach(t => typeof t === 'string' ? addRow(t, null, 0) : t.l != null ? addRow('', null, 0, t) : addRow(t.t || '', null, 0, t));
      if (rows[rows.length - 1].mf.latex()) addRow('', null, 0); // always keep an empty line at the end
      if (saved.deg) { deg = 1; rad.classList.remove('on'); dg.classList.add('on'); }
      if (kpOpen) kpRender();
      built = true;
    }
    function toggle(on) {
      if (!built) build();
      win.hidden = on === undefined ? !win.hidden : !on; if (!win.hidden) win.style.zIndex = ++zTop;
      const b = document.getElementById(BTN); if (b) b.classList.toggle('on', !win.hidden);
      if (!win.hidden) {
        recalc(); requestAnimationFrame(draw);
        if (!('ontouchstart' in window) && !navigator.maxTouchPoints) focusRow(rows[rows.length - 1]);
      }
    }
    return { toggle };
  }

  const inst = {};
  window.WBCalc = {
    toggle(kind, on) { // kind: 'graph' (default) or 'sci'
      kind = kind === 'sci' ? 'sci' : 'graph';
      return loadMQ().then(() => { if (!inst[kind]) inst[kind] = make(kind); inst[kind].toggle(on); }, () => { if (window.toast) window.toast('Could not load the maths editor. Check your connection and try again.'); });
    },
    _t: {
      ev(text, scope, d) {
        const I = analyse(text, { fns: new Set(), vars: new Set() }); if (I.k !== 'expr') return { v: NaN, kind: I.k };
        const S = Object.assign(Object.create(null), { ans: 0 }, scope || {}), c = compile(I.ast, [], mkM(d), S);
        return { v: c.f(), free: [...c.free], bad: I.bad, kind: I.k };
      },
      html(text) { return analyse(text, { fns: new Set(), vars: new Set() }).html || ''; },
      tex: tex2text
    }
  };
})();
