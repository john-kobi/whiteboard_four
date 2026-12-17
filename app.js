const $ = i => document.getElementById(i), uid = () => Math.random().toString(36).slice(2, 10);
// Notebook id lives in the URL hash: share the link and others join the same notebook.
// Notebook name comes from ?nb=name (old #name links still work); with neither, a new random notebook is created.
const cl = s => String(s).replace(/[^\w-]/g, '').slice(0, 40);
const qs = new URLSearchParams(location.search);
let nb = cl(qs.get('nb') || location.hash.slice(1));
let wantBoard = qs.get('b'); // ?b=<board id> opens that board (used by the notebooks page)
if (!nb) location.replace('notebooks.html'); // no notebook in the link: show the notebooks landing page
const link = () => location.origin + location.pathname + '?nb=' + nb;
try { if (nb) history.replaceState(null, '', '?nb=' + nb); } catch (e) {}

const cv = $('cv'), g = cv.getContext('2d'), Lc = document.createElement('canvas'), L = Lc.getContext('2d');
let boards = [{ id: 'b1', name: 'Board 1' }], strokes = { b1: [] }, cur = 'b1', tool = 'pen';
let images = {}, sel = null, drag = null, fingerDraw = 0;
const imgCache = new Map();
let v = { x: 0, y: 0, k: 1 }, dpr = 1, dirty = 1, ws, cs = null, pan = null, zm = null, ready = 0;
const S = { pen: 4, eraser: 24 }, HS = {}, P = new Map();
// Page background and grid belong to each board (stored in the notebook, so everyone sees the same). New boards start black with a thin white grid.
const DEF = { bg: '#000000', on: 1, t: 0.5, sp: 55, c: '#3b3b3b' }, LK = Object.keys(DEF), G = { ...DEF };
let legacy = { bg: '#ffffff', on: 1, t: 1, sp: 40, c: '#d0d7e2' }; // boards made before this existed keep the look this browser had
try { const o = JSON.parse(localStorage.getItem('wb_settings') || '{}'); LK.forEach(k => { if (k in o) legacy[k] = o[k]; }); } catch (e) {}
let tap = null, spaceDown = 0;
const hs = () => HS[cur] || (HS[cur] = { u: [], r: [] });
const cc = () => (tool === 'hand' ? 'grab' : tool === 'select' ? 'default' : 'crosshair');

// The canvas is sized from its real on-screen box (not window.innerWidth/Height, which can be stale on iPad while the browser
// toolbar is still settling) and re-synced whenever that box changes, so the pen tip and the ink always line up.
let cr = { left: 0, top: 0, width: innerWidth, height: innerHeight }, cw = innerWidth, ch = innerHeight;
// On an iPad the page can be laid out taller than the part you can see (browser toolbars), which hid the bottom bars until a resize.
// --vb lifts the bottom bars by that difference so they always sit at the bottom of what is visible.
function vbar() {
  const vv = window.visualViewport; if (!vv) return;
  const lh = Math.max(document.documentElement.clientHeight, innerHeight, cv.getBoundingClientRect().height), vb = Math.max(0, Math.round(lh - (vv.offsetTop + vv.height)));
  document.documentElement.style.setProperty('--vb', vb + 'px');
}
function rs() {
  dpr = devicePixelRatio || 1; cr = cv.getBoundingClientRect(); cw = cr.width || innerWidth; ch = cr.height || innerHeight;
  vbar();
  cv.width = Lc.width = Math.round(cw * dpr); cv.height = Lc.height = Math.round(ch * dpr); dirty = 1;
}
addEventListener('resize', rs); addEventListener('orientationchange', () => setTimeout(rs, 300)); addEventListener('pageshow', rs);
if (window.ResizeObserver) new ResizeObserver(rs).observe(cv);
if (window.visualViewport) { visualViewport.addEventListener('resize', rs); visualViewport.addEventListener('scroll', vbar); }
addEventListener('scroll', vbar); addEventListener('touchend', () => setTimeout(vbar, 50), { passive: true });
rs(); setTimeout(rs, 400); setTimeout(rs, 1500); setTimeout(rs, 3500);

// ---------- networking ----------
function setReady(r) {
  ready = r; if (!r) cs = null;
  $('msg').hidden = !!r; showSt(r ? 'ok' : 'off');
}
// Status next to the dot: green Saved (stored in the database), amber Saving..., red Offline / Not saved
const ST = { ok: ['#2a2', 'Saved'], busy: ['#e8a200', 'Saving…'], off: ['#d33', 'Offline, reconnecting…'], fail: ['#d33', 'Not saved, retrying…'] };
function showSt(k) { const [c, t] = ST[k]; $('st').style.color = c; $('stt').textContent = t; $('st').title = t; }
function conn() {
  if (!nb) return;
  try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host); }
  catch (e) { $('msg').textContent = 'Not connected: open the server URL (e.g. http://localhost:3000), not the .html file.'; return; }
  ws.onopen = () => ws.send(JSON.stringify({ t: 'join', nb }));
  ws.onmessage = e => on(JSON.parse(e.data));
  ws.onclose = () => { setReady(0); setTimeout(conn, 1500); };
}
// Only send once the server has confirmed the notebook (drawing is disabled until then, so nothing is silently lost).
const send = o => { if (ready && ws.readyState === 1) { ws.send(JSON.stringify(o)); showSt('busy'); } };
function on(d) {
  if (d.t === 'saved') return showSt('ok'); if (d.t === 'savefail') return showSt('fail');
  const A = d.b && (strokes[d.b] || (strokes[d.b] = []));
  if (d.t === 'init') { boards = d.boards; strokes = d.strokes; images = d.images || {}; sel = null; updIb(); if (wantBoard && boards.some(b => b.id === wantBoard)) cur = wantBoard; wantBoard = null;
    if (!boards.some(b => b.id === cur)) cur = boards[0].id; loadLook(); tabs(); ub(); setReady(1); }
  else if (d.t === 'board') { if (!boards.some(b => b.id === d.id)) { boards.push({ id: d.id, name: d.name, s: d.s }); strokes[d.id] = []; tabs(); } }
  else if (d.t === 'bset') { const b = boards.find(b => b.id === d.id); if (b) { b.s = d.s; if (d.id === cur) loadLook(); } }
  else if (d.t === 'nbdel') { nb = ''; setReady(0); $('msg').hidden = false; $('msg').textContent = 'This notebook was deleted. Going to the notebooks page…'; setTimeout(() => { location.href = 'notebooks.html'; }, 2500); return; }
  else if (d.t === 'nbren') { nb = d.to; try { history.replaceState(null, '', '?nb=' + nb); } catch (e) {} toast('Notebook renamed to "' + nb + '". Use the new link to share it.'); return; }
  else if (d.t === 'ren') { const b = boards.find(b => b.id === d.id); if (b) { b.name = d.name; tabs(); } }
  else if (d.t === 'bdel') { if (cur === d.id) toast('This board was deleted by someone else.'); removeBoard(d.id); }
  else if (d.t === 'iadd') { const I = images[d.b] || (images[d.b] = []); if (!I.some(x => x.id === d.i.id)) I.push(d.i); }
  else if (d.t === 'iupd') { const m = (images[d.b] || []).find(x => x.id === d.id); if (m) { iu(m, d.d); updIb(); } }
  else if (d.t === 'idel') { images[d.b] = (images[d.b] || []).filter(x => !d.ids.includes(x.id)); if (d.ids.includes(sel)) { sel = null; } updIb(); }
  else if (d.t === 'add') A.push(d.s);
  else if (d.t === 'pts') { let s; for (let i = A.length - 1; i >= 0; i--) if (A[i].id === d.id) { s = A[i]; break; } if (s) for (const q of d.p) s.p.push(q); }
  else if (d.t === 'del') strokes[d.b] = A.filter(s => !d.ids.includes(s.id));
  dirty = 1;
}

// ---------- edits & undo/redo ----------
// An action = {b: board, add: [strokes], rem: [strokes]}; its inverse swaps add/rem.
const IK = ['x', 'y', 'w', 'h', 'l'], iu = (m, d) => { for (const k of IK) if (k in d) m[k] = d[k]; };
const inv = a => ({ b: a.b, add: a.rem || [], rem: a.add || [], iadd: a.irem || [], irem: a.iadd || [], upd: (a.upd || []).map(([id, f, t]) => [id, t, f]) });
function ap(a) {
  const ids = new Set((a.rem || []).map(s => s.id));
  if (ids.size) { strokes[a.b] = (strokes[a.b] || []).filter(s => !ids.has(s.id)); send({ t: 'del', b: a.b, ids: [...ids] }); }
  (a.add || []).forEach(s => {
    const A = strokes[a.b] || (strokes[a.b] = []);
    if (!A.some(x => x.id === s.id)) { A.push(s); send({ t: 'add', b: a.b, s }); }
  });
  const I = () => images[a.b] || (images[a.b] = []);
  const gone = (a.irem || []).map(m => I().find(x => x.id === m.id)).filter(x => x && !x.l).map(x => x.id);
  if (gone.length) { images[a.b] = I().filter(x => !gone.includes(x.id)); send({ t: 'idel', b: a.b, ids: gone }); if (gone.includes(sel)) sel = null; }
  (a.iadd || []).forEach(m => { if (!I().some(x => x.id === m.id)) { I().push(m); send({ t: 'iadd', b: a.b, i: m }); } });
  (a.upd || []).forEach(([id, , to]) => { const m = I().find(x => x.id === id); if (m && !(m.l && !('l' in to))) { iu(m, to); send({ t: 'iupd', b: a.b, id, d: to }); } });
  updIb(); dirty = 1;
}
const ub = () => { const h = hs(); $('un').disabled = !h.u.length; $('re').disabled = !h.r.length; };
const pushU = a => { const h = hs(); h.u.push(a); h.r = []; ub(); };
$('un').onclick = () => { if (!ready) return; const h = hs(), a = h.u.pop(); if (a) { ap(inv(a)); h.r.push(a); } ub(); };
$('re').onclick = () => { if (!ready) return; const h = hs(), a = h.r.pop(); if (a) { ap(a); h.u.push(a); } ub(); };
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('.calc')) return; // typing in the calculator
  if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !/INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('ide').click(); return; }
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.key.toLowerCase();
  if (k === 'z') { e.preventDefault(); $(e.shiftKey ? 're' : 'un').click(); }
  else if (k === 'y') { e.preventDefault(); $('re').click(); }
});

// ---------- drawing ----------
const pt = e => [(e.clientX - cr.left - v.x) / v.k, (e.clientY - cr.top - v.y) / v.k];
const gm = () => { const [a, b] = [...P.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
function hit(s, q, r) {
  const p = s.p;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[i + 1] || a, dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l)) : 0;
    if (Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy) <= r) return 1;
  }
}
function wh(p) { // whole-line eraser
  const r = S.eraser / 2 / v.k;
  for (const s of (strokes[cs.b] || []).slice())
    if (!s.e && hit(s, p, r + (s.q || s.w) / v.k / 2)) { cs.gx.push(s); ap({ b: cs.b, add: [], rem: [s] }); }
}
function fl() {
  if (!cs || !cs.s) return;
  clearTimeout(cs.tm); cs.tm = 0;
  if (cs.pend.length) { send({ t: 'pts', b: cs.b, id: cs.s.id, p: cs.pend }); cs.pend = []; }
}
function endDraw() {
  endDrag();
  if (!cs) return;
  if (cs.s) { fl(); pushU({ b: cs.b, add: [cs.s], rem: [] }); }
  else if (cs.gx.length) pushU({ b: cs.b, add: [], rem: cs.gx });
  cs = null;
}
function zoomAt(x, y, f) {
  const k = Math.min(8, Math.max(0.1, v.k * f)); f = k / v.k;
  v.x = x - (x - v.x) * f; v.y = y - (y - v.y) * f; v.k = k; dirty = 1;
  $('zl').textContent = Math.round(k * 100) + '%';
  let pre = 0; document.querySelectorAll('[data-z]').forEach(b => { const on = Math.abs(+b.dataset.z - k) < 0.005; b.classList.toggle('on', on); pre = pre || on; });
  $('zl').hidden = pre; // the % readout only shows when you are between the preset sizes
}
document.querySelectorAll('[data-z]').forEach(b => b.onclick = () => zoomAt(cw / 2, ch / 2, +b.dataset.z / v.k)); // 50% / 100% / 200% around the middle of the view
$('zl').onclick = () => zoomAt(cw / 2, ch / 2, 1 / v.k); // back to 100% around the middle of what you are looking at

cv.onpointerdown = e => {
  cr = cv.getBoundingClientRect(); // fresh position in case the page was nudged
  if (e.pointerType === 'touch' && [...P.values()].some(o => o.t === 'pen')) return; // palm rejection while the pen is down
  if (e.pointerType === 'pen') { for (const [id, o] of [...P]) if (o.t === 'touch') P.delete(id); pan = null; zm = null; }
  cv.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX - cr.left, y: e.clientY - cr.top, t: e.pointerType });
  if (P.size > 1) { endDraw(); pan = null; tap = null; zm = gm(); return; }
  if (spaceDown && e.pointerType === 'mouse') { pan = 1; cv.style.cursor = 'grabbing'; return; }
  if (e.pointerType === 'touch' && !fingerDraw) { // one finger moves the page, unless it grabs the selected image
    const cu = selImg();
    if (cu && !cu.l && ready) {
      const hd = handleAt(cu, e, 28), p0 = pt(e), o = { x: cu.x, y: cu.y, w: cu.w, h: cu.h };
      if (hd >= 0) { drag = { t: 'r', im: cu, hd, b: cur, ts: 0, o }; return; }
      if (p0[0] >= cu.x && p0[0] <= cu.x + cu.w && p0[1] >= cu.y && p0[1] <= cu.y + cu.h) { drag = { t: 'm', im: cu, b: cur, ts: 0, sx: p0[0], sy: p0[1], o }; tap = { x: e.clientX, y: e.clientY, t: Date.now() }; return; }
    }
    pan = 1; tap = { x: e.clientX, y: e.clientY, t: Date.now() }; return;
  }
  if (tool === 'select' && !e.button) { // select / move / resize images; dragging empty space pans
    const p = pt(e), cu = selImg();
    if (cu && !cu.l && ready) { const hd = handleAt(cu, e, e.pointerType === 'touch' ? 28 : 12); if (hd >= 0) { drag = { t: 'r', im: cu, hd, b: cur, ts: 0, o: { x: cu.x, y: cu.y, w: cu.w, h: cu.h } }; return; } }
    const h = imgAt(p); sel = h ? h.id : null; updIb(); dirty = 1;
    if (h && !h.l && ready) drag = { t: 'm', im: h, b: cur, ts: 0, sx: p[0], sy: p[1], o: { x: h.x, y: h.y, w: h.w, h: h.h } };
    else if (!h) { pan = 1; cv.style.cursor = 'grabbing'; }
    return;
  }
  if (tool === 'hand' || e.button === 1) { pan = 1; cv.style.cursor = 'grabbing'; return; }
  if (e.button || !ready) return;
  const p = pt(e);
  if (tool === 'pen' || $('em').value === 'p') {
    const s = { id: uid(), c: $('col').value, w: S[tool] / v.k, q: S[tool], e: tool === 'eraser' ? 1 : 0, p: [p] };
    cs = { s, b: cur, pend: [], tm: 0 };
    (strokes[cur] || (strokes[cur] = [])).push(s); send({ t: 'add', b: cur, s }); dirty = 1;
  } else { cs = { gx: [], b: cur }; wh(p); }
};
cv.onpointermove = e => {
  const o = P.get(e.pointerId); if (!o) return;
  const ex = e.clientX - cr.left, ey = e.clientY - cr.top, dx = ex - o.x, dy = ey - o.y; o.x = ex; o.y = ey;
  if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) tap = null;
  if (P.size > 1) { // two fingers: move the page and pinch to zoom
    const n = gm();
    if (zm) { v.x += n.x - zm.x; v.y += n.y - zm.y; zoomAt(n.x, n.y, n.d / zm.d); }
    zm = n; return;
  }
  if (pan) { v.x += dx; v.y += dy; dirty = 1; return; }
  if (drag) { dragMove(pt(e)); return; }
  if (!cs) return;
  const p = pt(e);
  if (cs.s) { cs.s.p.push(p); cs.pend.push(p); dirty = 1; if (!cs.tm) cs.tm = setTimeout(fl, 40); }
  else wh(p);
};
cv.onpointerup = cv.onpointercancel = e => {
  if (!P.has(e.pointerId)) return; // e.g. a rejected palm touch
  if (tap && e.type === 'pointerup' && P.size === 1 && Date.now() - tap.t < 600) { // a quick tap with one finger selects (or deselects) an image
    const h = imgAt(pt(e)), ns = h ? h.id : null; if (ns !== sel) { sel = ns; updIb(); dirty = 1; }
  }
  tap = null;
  const wasZoom = !!zm; P.delete(e.pointerId); if (P.size < 2) zm = null;
  if (!P.size) { pan = null; cv.style.cursor = cc(); } else if (wasZoom && P.size === 1) pan = 1; // keep panning with the remaining finger
  endDraw();
};
cv.addEventListener('wheel', e => { // trackpad two-finger swipe up/down (or mouse wheel) = zoom
  e.preventDefault(); v.x -= e.deltaX;
  zoomAt(e.clientX - cr.left, e.clientY - cr.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)));
}, { passive: false });

// ---------- rendering ----------
function ds(c, s) {
  c.globalCompositeOperation = s.e ? 'destination-out' : 'source-over';
  const lw = (s.q || s.w) / v.k; // pen width is fixed on screen: it does not grow or shrink when you zoom
  c.strokeStyle = c.fillStyle = s.c; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round';
  const p = s.p; c.beginPath();
  if (p.length === 1) { c.arc(p[0][0], p[0][1], lw / 2, 0, 7); c.fill(); return; }
  c.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
  c.lineTo(p[p.length - 1][0], p[p.length - 1][1]); c.stroke();
}
function grid() {
  const s = G.sp * v.k * dpr; if (s < 6) return;
  g.beginPath(); g.strokeStyle = G.c; g.lineWidth = Math.max(0.5, G.t * dpr);
  const ox = ((v.x * dpr) % s + s) % s, oy = ((v.y * dpr) % s + s) % s;
  for (let x = ox; x < cv.width; x += s) { g.moveTo(x, 0); g.lineTo(x, cv.height); }
  for (let y = oy; y < cv.height; y += s) { g.moveTo(0, y); g.lineTo(cv.width, y); }
  g.stroke();
}
function render() {
  requestAnimationFrame(render); if (!dirty) return; dirty = 0;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = G.bg; g.fillRect(0, 0, cv.width, cv.height);
  if (G.on) grid();
  g.setTransform(dpr * v.k, 0, 0, dpr * v.k, dpr * v.x, dpr * v.y);
  for (const m of images[cur] || []) { const el = getImg(m); if (el.complete && el.naturalWidth) g.drawImage(el, m.x, m.y, m.w, m.h); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  L.setTransform(1, 0, 0, 1, 0, 0); L.clearRect(0, 0, Lc.width, Lc.height);
  L.setTransform(dpr * v.k, 0, 0, dpr * v.k, dpr * v.x, dpr * v.y);
  (strokes[cur] || []).forEach(s => ds(L, s));
  g.drawImage(Lc, 0, 0);
  overlay();
}

// ---------- images ----------
function getImg(m) {
  let el = imgCache.get(m.f);
  if (!el) { el = new Image(); el.onload = () => { dirty = 1; }; el.src = '/img/' + m.f; imgCache.set(m.f, el); }
  return el;
}
const selImg = () => (images[cur] || []).find(m => m.id === sel);
function imgAt(p) { const I = images[cur] || []; for (let i = I.length - 1; i >= 0; i--) { const m = I[i]; if (p[0] >= m.x && p[0] <= m.x + m.w && p[1] >= m.y && p[1] <= m.y + m.h) return m; } }
function handleAt(m, e, r = 12) {
  const c = [[m.x, m.y], [m.x + m.w, m.y], [m.x, m.y + m.h], [m.x + m.w, m.y + m.h]];
  for (let i = 0; i < 4; i++) if (Math.abs(e.clientX - cr.left - (c[i][0] * v.k + v.x)) <= r && Math.abs(e.clientY - cr.top - (c[i][1] * v.k + v.y)) <= r) return i;
  return -1;
}
function dragMove(p) {
  const m = drag.im, o = drag.o;
  if (drag.t === 'm') { m.x = o.x + p[0] - drag.sx; m.y = o.y + p[1] - drag.sy; }
  else { // resize from a corner, keeping the aspect ratio, anchored at the opposite corner
    const ax = (drag.hd & 1) ? o.x : o.x + o.w, ay = (drag.hd & 2) ? o.y : o.y + o.h;
    const w = Math.max(30 / v.k, Math.abs(p[0] - ax)); m.w = w; m.h = w * o.h / o.w;
    m.x = (drag.hd & 1) ? ax : ax - w; m.y = (drag.hd & 2) ? ay : ay - m.h;
  }
  const now = Date.now();
  if (now - drag.ts > 50) { drag.ts = now; send({ t: 'iupd', b: drag.b, id: m.id, d: { x: m.x, y: m.y, w: m.w, h: m.h } }); }
  dirty = 1;
}
function endDrag() {
  if (!drag) return;
  const m = drag.im, o = drag.o, n = { x: m.x, y: m.y, w: m.w, h: m.h }, b = drag.b; drag = null;
  send({ t: 'iupd', b, id: m.id, d: n });
  if (JSON.stringify(o) !== JSON.stringify(n)) pushU({ b, upd: [[m.id, o, n]] });
}
const COARSE = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
const lockImg = new Image(); lockImg.src = WBI.url('lockfill'); lockImg.onload = () => { try { render(); } catch (e) {} };
function overlay() {
  const m = selImg(); if (!m) return;
  const x = (m.x * v.k + v.x) * dpr, y = (m.y * v.k + v.y) * dpr, w = m.w * v.k * dpr, h = m.h * v.k * dpr;
  g.lineWidth = 2 * dpr; g.strokeStyle = m.l ? '#888' : '#2f6fed'; g.setLineDash(m.l ? [6 * dpr, 4 * dpr] : []); g.strokeRect(x, y, w, h); g.setLineDash([]);
  if (m.l) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 16 * dpr, y + 16 * dpr, 13 * dpr, 0, 6.2832); g.fill(); if (lockImg.complete) g.drawImage(lockImg, x + 7 * dpr, y + 7 * dpr, 18 * dpr, 18 * dpr); return; }
  g.fillStyle = '#fff'; const hh = (COARSE ? 9 : 5) * dpr; // bigger handles on touchscreens
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { g.fillRect(cx - hh, cy - hh, 2 * hh, 2 * hh); g.strokeRect(cx - hh, cy - hh, 2 * hh, 2 * hh); }
}
function updIb() {
  const m = selImg(); $('ib').hidden = !m;
  if (m) { $('ilk').innerHTML = m.l ? WBI.h('unlock') + ' Unlock' : WBI.h('lock') + ' Lock'; $('ide').disabled = !!m.l; }
}
function toast(t) { const e = $('tt'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { e.hidden = true; }, 4000); }
const lastSnap = {}; // board id -> the most recent graph snapshot, so the next one is placed beside it
async function addFile(f, opt) {
  if (!ready) return toast('Not connected yet. Try again in a moment.');
  if (!/^image\/(png|jpeg|gif|webp)$/.test(f.type)) return toast('Only PNG, JPEG, GIF or WebP images can be added.');
  if (f.size > 15 * 1024 * 1024) return toast('That image is over the 15 MB limit.');
  const b = cur;
  try {
    const u = URL.createObjectURL(f), el = new Image();
    await new Promise((ok, no) => { el.onload = ok; el.onerror = no; el.src = u; }); URL.revokeObjectURL(u);
    const r = await fetch('/upload', { method: 'POST', headers: { 'Content-Type': f.type }, body: f });
    if (!r.ok) throw 0;
    const { f: fid } = await r.json(), nw = el.naturalWidth, nh = el.naturalHeight;
    const w = Math.min(nw, cw * 0.4 / v.k), h = w * nh / nw;
    const m = { id: uid(), f: fid, name: f.name || 'image', x: (cw / 2 - v.x) / v.k - w / 2, y: (ch / 2 - v.y) / v.k - h / 2, w, h, nw, nh, l: 0 };
    if (opt && opt.snap) { // graph snapshots line up left to right: each goes just right of the previous one
      const pv = (images[b] || []).find(x => x.id === lastSnap[b]);
      if (pv) {
        m.x = pv.x + pv.w + 20 / v.k; m.y = pv.y;
        if (b === cur) { const r = (m.x + m.w) * v.k + v.x, mx = cw - 20; if (r > mx || m.x * v.k + v.x < 20) { v.x -= r - mx; dirty = 1; } } // slide the view so the new one is in sight
      }
      lastSnap[b] = m.id;
    }
    const a = { b, iadd: [m] }; ap(a); pushU(a);
    if (b === cur) { sel = m.id; setTool('select'); updIb(); }
  } catch (e) { toast('Could not add that image.'); }
}
window.WBAddFile = addFile; // the calculator's camera button puts a picture of the graph on the board
$('ia').onclick = () => $('fi').click();
$('fi').onchange = e => { if (e.target.files[0]) addFile(e.target.files[0]); e.target.value = ''; };
addEventListener('paste', e => { for (const it of e.clipboardData.items) if (it.kind === 'file' && it.type.startsWith('image/')) { addFile(it.getAsFile()); break; } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/')); if (f) addFile(f); });
$('ilk').onclick = () => { const m = selImg(); if (!m || !ready) return; const a = { b: cur, upd: [[m.id, { l: m.l ? 1 : 0 }, { l: m.l ? 0 : 1 }]] }; ap(a); pushU(a); };
$('ide').onclick = () => { const m = selImg(); if (!m || m.l || !ready) return; const a = { b: cur, irem: [m] }; ap(a); pushU(a); };
$('idl').onclick = () => { // downloads the original uploaded file, untouched
  const m = selImg(); if (!m) return;
  const ext = m.f.split('.')[1], a = document.createElement('a');
  a.href = '/img/' + m.f; a.download = /\.\w+$/.test(m.name) ? m.name : m.name + '.' + ext;
  document.body.append(a); a.click(); a.remove();
};

// ---------- UI ----------
function tabs() {
  const b = $('tabs'); b.innerHTML = '';
  boards.forEach(x => {
    const t = document.createElement('button'); t.textContent = x.name; t.className = x.id === cur ? 'on' : '';
    t.onclick = () => { if (cur === x.id) return; cur = x.id; sel = null; updIb(); loadLook(); tabs(); ub(); dirty = 1; };
    t.ondblclick = () => $('rbtn').click();
    b.append(t);
  });
  const a = b.querySelector('.on'); if (a) a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function removeBoard(id) {
  const i = boards.findIndex(b => b.id === id); if (i < 0) return;
  boards = boards.filter(b => b.id !== id); delete strokes[id]; delete images[id]; delete HS[id];
  if (cur === id) { cur = boards[Math.max(0, i - 1)].id; sel = null; loadLook(); }
  tabs(); ub(); updIb(); dirty = 1;
}
$('nbtn').onclick = () => { // new boards always appear at the end of the tab list; this button stays put on the left
  if (!ready) return;
  let k = boards.length + 1; while (boards.some(b => b.name === 'Board ' + k)) k++;
  const bd = { id: 'b' + uid(), name: 'Board ' + k, s: { ...DEF } };
  boards.push(bd); strokes[bd.id] = []; cur = bd.id; sel = null; updIb(); send({ t: 'board', ...bd }); loadLook(); tabs(); ub(); dirty = 1;
};
$('rbtn').onclick = () => {
  const x = boards.find(b => b.id === cur), n = ready && x && prompt('Rename board', x.name);
  if (n) { x.name = n.slice(0, 40); send({ t: 'ren', id: x.id, name: x.name }); tabs(); }
};
$('dbtn').onclick = () => {
  const x = boards.find(b => b.id === cur); if (!ready || !x) return;
  if (boards.length < 2) return toast('A notebook needs at least one board.');
  if (!confirm('Delete "' + x.name + '" and everything on it, for everyone? This cannot be undone.')) return;
  send({ t: 'bdel', id: x.id }); removeBoard(x.id);
};
function setTool(t) {
  tool = t;
  if (t !== 'select' && sel) { sel = null; updIb(); dirty = 1; } // leaving the Select tool deselects the image, so its bar goes away
  document.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  $('sz').value = S[t] || 4; $('em').hidden = t !== 'eraser'; $('col').hidden = t !== 'pen'; $('sw').hidden = t === 'hand' || t === 'select';
  cv.style.cursor = cc();
}
document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => setTool(b.dataset.t));
$('sz').oninput = e => { if (S[tool]) S[tool] = +e.target.value; };
$('gb').onclick = () => { $('gp').hidden = !$('gp').hidden; };
let lookTm = 0;
function saveLook() { // keep this board's look in the notebook (sent a moment after the last change)
  const b = boards.find(x => x.id === cur); if (!b) return; b.s = {}; LK.forEach(k => { b.s[k] = G[k]; });
  clearTimeout(lookTm); lookTm = setTimeout(() => send({ t: 'bset', id: b.id, s: b.s }), 300);
}
const lum = h => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
function fitPen() { // keep the default pen visible: white on dark pages, near-black on light ones (a colour you picked yourself is left alone)
  const p = $('col'), dark = lum(G.bg) < 0.45;
  if (dark && p.value === '#1a1a1a') p.value = '#ffffff'; else if (!dark && p.value === '#ffffff') p.value = '#1a1a1a';
}
function loadLook() { // show the current board's page & grid
  const b = boards.find(x => x.id === cur), o = b && b.s ? b.s : legacy;
  LK.forEach(k => { G[k] = k in o ? o[k] : DEF[k]; });
  $('gon').checked = !!G.on; $('gt').value = G.t; $('gs').value = G.sp; $('gc').value = G.c; $('gbg').value = G.bg;
  fitPen(); dirty = 1;
}
$('gon').onchange = e => { G.on = e.target.checked ? 1 : 0; dirty = 1; saveLook(); };
$('gt').oninput = e => { G.t = +e.target.value; dirty = 1; saveLook(); };
$('gs').oninput = e => { G.sp = +e.target.value; dirty = 1; saveLook(); };
$('gc').oninput = e => { G.c = e.target.value; dirty = 1; saveLook(); };
function setBg(c) { G.bg = c; $('gbg').value = c; dirty = 1; fitPen(); saveLook(); }
$('gbg').oninput = e => setBg(e.target.value);
document.querySelectorAll('#sws button').forEach(b => b.onclick = () => setBg(b.dataset.c));
// clicking anywhere outside the page & grid panel closes it (and does not draw)
addEventListener('pointerdown', e => {
  if ($('gp').hidden || e.target.closest('#gp,#gb')) return;
  $('gp').hidden = true; if (e.target === cv) { e.stopPropagation(); e.preventDefault(); }
}, true);
addEventListener('keydown', e => { if (e.key === 'Escape') $('gp').hidden = true; });
// Space + drag pans with a mouse
addEventListener('keydown', e => { if (e.code === 'Space' && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && !(e.target.closest && e.target.closest('.calc'))) { spaceDown = 1; e.preventDefault(); } });
addEventListener('keyup', e => { if (e.code === 'Space') { if (spaceDown) e.preventDefault(); spaceDown = 0; } }); // (stops a focused toolbar button being 'pressed' by the space bar)
addEventListener('blur', () => { spaceDown = 0; });


$('ft').onclick = () => { fingerDraw = 1 - fingerDraw; $('ft').innerHTML = WBI.h('finger') + (fingerDraw ? ' Finger: Draw' : ' Finger: Pan'); };
if (!('ontouchstart' in window) && !navigator.maxTouchPoints) $('ft').hidden = true; // only useful on touchscreens
addEventListener('gesturestart', e => e.preventDefault()); // stop iPad Safari page-zooming
// no text selection / long-press menus anywhere except in the notebook name box
addEventListener('selectstart', e => { if (!(e.target.closest && e.target.closest('input, .calc'))) e.preventDefault(); });
addEventListener('contextmenu', e => { if (!(e.target.closest && e.target.closest('input, .calc'))) e.preventDefault(); });
let calcLoading = 0; // the calculators (calc.js) are only fetched the first time one is opened
const openCalc = kind => {
  if (window.WBCalc) return WBCalc.toggle(kind);
  if (calcLoading) return; calcLoading = 1;
  const s = document.createElement('script'); s.src = 'calc.js';
  s.onload = () => { calcLoading = 0; WBCalc.toggle(kind); }; s.onerror = () => { calcLoading = 0; toast('Could not load the calculator.'); };
  document.head.append(s);
};
$('cb').onclick = () => openCalc('graph');
$('cs').onclick = () => openCalc('sci');
$('hm').onclick = () => { location.href = 'notebooks.html'; };
zoomAt(0, 0, 1); setTool('pen'); loadLook(); tabs(); ub(); render(); conn();
// colour wheel button: show the current pen colour in its centre (also follows automatic colour changes)
{ const cb = $('col'); let lastC = ''; const sync = () => { if (cb.value !== lastC) { lastC = cb.value; cb.style.setProperty('--c', lastC); } }; cb.addEventListener('input', sync); setInterval(sync, 250); sync(); }
