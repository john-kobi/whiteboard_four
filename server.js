const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const PORT = process.env.PORT || 3000;
const DIR = path.join(process.env.DATA_DIR || __dirname, 'data');
// Works with files in a public/ folder OR all in the same folder as server.js (only these two files are ever served)
const PUB = fs.existsSync(path.join(__dirname, 'public')) ? path.join(__dirname, 'public') : __dirname;
const pkgDir = n => { try { return path.dirname(require.resolve(n + '/package.json')); } catch (e) { return null; } };
function VEND(f) {
  const jq = pkgDir('jquery'), mq = pkgDir('mathquill'); if (!jq || !mq) return null;
  if (f === '/vendor/jquery.js') return [path.join(jq, 'dist/jquery.min.js'), 'application/javascript; charset=utf-8'];
  if (f === '/vendor/mathquill.js') return [path.join(mq, 'build/mathquill.min.js'), 'application/javascript; charset=utf-8'];
  if (f === '/vendor/mathquill.css') return [path.join(mq, 'build/mathquill.css'), 'text/css; charset=utf-8'];
  const m = f.match(/^\/vendor\/font\/(Symbola(?:-basic)?\.(woff2|woff))$/);
  if (m) return [path.join(mq, 'build/font', m[1]), m[2] === 'woff2' ? 'font/woff2' : 'font/woff'];
  return null;
}
const ALLOW = new Set(['/index.html', '/app.js', '/calc.js', '/icons.js', '/notebooks.html']);
const UP = path.join(DIR, 'uploads'), MAXIMG = 15 * 1024 * 1024;
const IDF = /^[a-f0-9]{16}\.(png|jpg|gif|webp)$/;
const IMT = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
// identify the image type from its first bytes (never trust the client's claim); the file itself is stored untouched
const sniff = b => b.length < 12 ? null : (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) ? 'png'
  : (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) ? 'jpg' : b.toString('latin1', 0, 4) === 'GIF8' ? 'gif'
  : (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') ? 'webp' : null;
try { fs.mkdirSync(DIR, { recursive: true }); } catch (e) { console.warn('Cannot create data dir:', e.message); }
try { fs.mkdirSync(UP, { recursive: true }); } catch (e) { console.warn('Cannot create uploads dir:', e.message); }
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

// ---- Storage: Postgres when DATABASE_URL is set (survives restarts on hosts with ephemeral disks), else local files ----
let pool = null, dbReady = Promise.resolve();
if (process.env.DATABASE_URL) {
  const { Pool } = require('pg');
  let cs = process.env.DATABASE_URL;
  const local = /(@|\/\/)(localhost|127\.0\.0\.1)|host=\//.test(cs);
  try { const u = new URL(cs); u.searchParams.delete('sslmode'); u.searchParams.delete('channel_binding'); cs = u.toString(); } catch (e) {}
  pool = new Pool({ connectionString: cs, ssl: local ? false : { rejectUnauthorized: false }, max: 5 });
  pool.on('error', e => console.error('Postgres error:', e.message));
  dbReady = pool.query(`CREATE TABLE IF NOT EXISTS notebooks (id text PRIMARY KEY, data jsonb NOT NULL, updated timestamptz NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS uploads (id text PRIMARY KEY, data bytea NOT NULL)`).then(() => console.log('Storage: Postgres'));
  dbReady.catch(e => console.error('Postgres setup failed:', e.message));
} else console.log('Storage: local files in ' + DIR + ' (lost on hosts with ephemeral disks, e.g. Render Free)');

const nbFile = id => path.join(DIR, id + '.json');
// A board's page look: black background, thin white grid by default.
const DEFS = { bg: '#000000', on: 1, t: 0.5, sp: 55, c: '#3b3b3b' };
const HEX = /^#[0-9a-fA-F]{6}$/, num = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d;
const cleanS = s => { s = s || {}; return { bg: HEX.test(s.bg) ? s.bg : DEFS.bg, on: s.on ? 1 : 0, t: num(s.t, 0.5, 5, DEFS.t), sp: num(s.sp, 10, 200, DEFS.sp), c: HEX.test(s.c) ? s.c : DEFS.c }; };
const blank = () => ({ boards: [{ id: 'b1', name: 'Board 1', s: { ...DEFS } }], strokes: { b1: [] }, images: {} });
async function readNb(id) { // null when the notebook has never been saved
  let n = null;
  if (pool) { await dbReady; const r = await pool.query('SELECT data FROM notebooks WHERE id=$1', [id]); n = r.rows[0] && r.rows[0].data; } // errors propagate: never start blank over real data
  else { try { n = JSON.parse(await fs.promises.readFile(nbFile(id))); } catch (e) {} }
  if (n) n.images = n.images || {};
  return n;
}
async function loadNb(id) { return (await readNb(id)) || blank(); }
const peek = async id => nbs[id] || readNb(id); // read-only look, used by the landing page; never creates or caches anything
function persist(id) {
  const s = JSON.stringify(nbs[id]);
  if (pool) return pool.query('INSERT INTO notebooks(id,data) VALUES($1,$2::jsonb) ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data, updated=now()', [id, s]);
  return fs.promises.writeFile(nbFile(id), s);
}
async function removeNb(id) {
  if (pool) { await dbReady; await pool.query('DELETE FROM notebooks WHERE id=$1', [id]); }
  else await fs.promises.unlink(nbFile(id));
}
async function listNbs() { // every saved notebook: name, number of boards, last change
  const rows = [];
  if (pool) {
    await dbReady;
    const r = await pool.query("SELECT id, jsonb_array_length(data->'boards') AS boards, updated FROM notebooks ORDER BY updated DESC LIMIT 500");
    r.rows.forEach(x => rows.push({ id: x.id, boards: x.boards, t: +new Date(x.updated) }));
  } else {
    for (const fn of await fs.promises.readdir(DIR).catch(() => [])) {
      if (!fn.endsWith('.json')) continue;
      try { const p = path.join(DIR, fn), st = await fs.promises.stat(p), n = JSON.parse(await fs.promises.readFile(p)); rows.push({ id: fn.slice(0, -5), boards: n.boards.length, t: +st.mtime }); } catch (e) {}
    }
  }
  for (const id in nbs) { // notebooks with changes not yet written out
    const x = rows.find(y => y.id === id);
    if (x) { x.boards = nbs[id].boards.length; if (pending.has(id)) x.t = Date.now(); }
    else if (pending.has(id)) rows.push({ id, boards: nbs[id].boards.length, t: Date.now() });
  }
  return rows.sort((a, b) => b.t - a.t);
}
async function putFile(fid, buf) {
  if (pool) { await dbReady; await pool.query('INSERT INTO uploads(id,data) VALUES($1,$2)', [fid, buf]); }
  else await fs.promises.writeFile(path.join(UP, fid), buf);
}
async function getFile(fid) {
  if (pool) { await dbReady; const r = await pool.query('SELECT data FROM uploads WHERE id=$1', [fid]); return r.rows[0] ? r.rows[0].data : null; }
  try { return await fs.promises.readFile(path.join(UP, fid)); } catch (e) { return null; }
}

const srv = http.createServer((q, r) => {
  let f = q.url.split('?')[0];
  if (q.method === 'GET' && f === '/api/notebooks') { // the notebooks page: everything stored here (anyone with the link sees the list)
    listNbs().then(l => r.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(l)), e => { console.error(e.message); r.writeHead(500).end('Error'); });
    return;
  }
  if (q.method === 'POST' && f === '/api/notebooks/delete') {
    let body = '', big = 0;
    q.on('data', c => { body += c; if (body.length > 20000) { big = 1; q.destroy(); } });
    q.on('end', async () => {
      if (big) return;
      const J = (c, o) => r.writeHead(c, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(o));
      let ids; try { ids = JSON.parse(body).ids; } catch (e) {}
      if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every(x => typeof x === 'string' && /^[\w-]{1,40}$/.test(x))) return J(400, { err: 'bad' });
      const done = [], failed = [];
      for (const id of new Set(ids)) { try { if (await deleteNb(id) === 'ok') done.push(id); } catch (e) { console.error('delete failed for', id + ':', e.message); failed.push(id); } }
      J(failed.length ? 500 : 200, { deleted: done, failed });
    });
    return;
  }
  const rm = q.method === 'POST' && f.match(/^\/api\/notebook\/([\w-]{1,40})\/rename$/);
  if (rm) {
    let body = '', big = 0;
    q.on('data', c => { body += c; if (body.length > 2000) { big = 1; q.destroy(); } });
    q.on('end', () => {
      if (big) return;
      let to = ''; try { to = String(JSON.parse(body).to || '').trim(); } catch (e) {}
      const J = (c, o) => r.writeHead(c, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(o));
      if (!/^[\w-]{1,40}$/.test(to)) return J(400, { err: 'bad' });
      renameNb(rm[1], to).then(res => res === 'ok' || res === 'same' ? J(200, { ok: 1, id: to }) : res === 'exists' ? J(409, { err: 'exists' }) : J(404, { err: 'gone' }),
        e => { console.error('rename failed:', e.message); J(500, { err: 'fail' }); });
    });
    return;
  }
  if (q.method === 'GET' && f.startsWith('/api/notebook/')) { // like the websocket, knowing a notebook's name is what grants access
    let id = ''; try { id = decodeURIComponent(f.slice(14)); } catch (e) {}
    if (!/^[\w-]{1,40}$/.test(id)) return r.writeHead(404).end('Not found');
    peek(id).then(n => n ? r.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ boards: n.boards, strokes: n.strokes, images: n.images }))
      : r.writeHead(404, { 'Cache-Control': 'no-store' }).end('Not found'), () => r.writeHead(500).end('Error'));
    return;
  }
  if (q.method === 'POST' && f === '/upload') {
    const parts = []; let size = 0, big = 0;
    q.on('data', c => { size += c.length; if (size > MAXIMG) { big = 1; q.destroy(); } else parts.push(c); });
    q.on('end', () => {
      if (big) return;
      const b = Buffer.concat(parts), ext = sniff(b);
      if (!ext) return r.writeHead(415).end('Unsupported image');
      const fid = crypto.randomBytes(8).toString('hex') + '.' + ext;
      putFile(fid, b).then(() => r.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ f: fid })),
        e => { console.error('upload failed:', e.message); r.writeHead(500).end('Save failed'); });
    });
    return;
  }
  if (q.method === 'GET' && f.startsWith('/img/')) {
    const fid = f.slice(5);
    if (!IDF.test(fid)) return r.writeHead(404).end('Not found');
    getFile(fid).then(buf => {
      if (!buf) return r.writeHead(404).end('Not found');
      r.writeHead(200, { 'Content-Type': IMT[fid.split('.')[1]], 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' }).end(buf);
    }, () => r.writeHead(500).end('Error'));
    return;
  }
  if (f === '/') f = '/index.html';
  const p = path.join(PUB, path.normalize(f));
  const vend = VEND(f); // the calculator's maths input editor (MathQuill + jQuery), served from node_modules
  if (vend) return fs.readFile(vend[0], (e, buf) => e ? r.writeHead(404).end('Not found') : r.writeHead(200, { 'Content-Type': vend[1], 'Cache-Control': 'public, max-age=86400' }).end(buf));
  if (!ALLOW.has(f)) return r.writeHead(404).end('Not found');
  fs.readFile(p, (e, d) => {
    if (e) return r.writeHead(404).end('Not found');
    r.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }).end(d);
  });
});

// Notebooks live in memory while in use and are saved (debounced) to the storage layer above.
const nbs = {}, rooms = {}, timers = {}, dirtyAt = {}, loading = {}, pending = new Set(), ver = {};
const tell = (id, t) => { const m = JSON.stringify({ t }); for (const c of rooms[id] || []) if (c.readyState === 1) c.send(m); }; // lets open pages show Saved / Saving
const clean = s => String(s).replace(/[^\w-]/g, '').slice(0, 40) || 'main';
const load = id => nbs[id] ? Promise.resolve(nbs[id]) : (loading[id] = loading[id] || loadNb(id).then(
  n => { nbs[id] = n; delete loading[id]; return n; }, e => { delete loading[id]; throw e; }));
function save(id) { // saves ~1s after the last change, and at least every 5s during continuous drawing
  const now = Date.now(); dirtyAt[id] = dirtyAt[id] || now; pending.add(id); ver[id] = (ver[id] || 0) + 1; clearTimeout(timers[id]);
  timers[id] = setTimeout(() => {
    delete dirtyAt[id]; pending.delete(id);
    const v = ver[id];
    persist(id).then(() => { if (ver[id] === v) tell(id, 'saved'); }, e => { console.error('save failed for', id + ':', e.message); pending.add(id); tell(id, 'savefail'); });
  }, Math.min(1000, Math.max(0, dirtyAt[id] + 5000 - now)));
}

// Rename = move the notebook to a new name. People who have it open are told the new name and carry on without reconnecting.
async function renameNb(from, to) {
  if (from === to) return 'same';
  if (nbs[to] || await readNb(to)) return 'exists';
  if (!nbs[from]) { if (!(await readNb(from))) return 'gone'; await load(from); }
  if (nbs[to]) return 'exists'; if (!nbs[from]) return 'gone';
  clearTimeout(timers[from]); delete timers[from]; delete dirtyAt[from]; pending.delete(from);
  nbs[to] = nbs[from]; delete nbs[from];
  if (rooms[from]) {
    rooms[to] = rooms[from]; delete rooms[from]; const m = JSON.stringify({ t: 'nbren', to });
    for (const c of rooms[to]) { c.setId(to); if (c.readyState === 1) c.send(m); }
  }
  try { await persist(to); } catch (e) { pending.add(to); throw e; }
  await removeNb(from).catch(e => console.error('could not remove old notebook', from + ':', e.message));
  return 'ok';
}

// Delete = remove the notebook from storage. Anyone still viewing it is told, and their further edits are ignored (so it cannot reappear).
async function deleteNb(id) {
  if (!nbs[id] && !(await readNb(id))) return 'gone';
  clearTimeout(timers[id]); delete timers[id]; delete dirtyAt[id]; pending.delete(id); delete nbs[id];
  if (rooms[id]) { const m = JSON.stringify({ t: 'nbdel' }); for (const c of rooms[id]) { c.drop(); if (c.readyState === 1) c.send(m); } delete rooms[id]; }
  await removeNb(id).catch(e => { if (e.code !== 'ENOENT') throw e; });
  return 'ok';
}

const wss = new WebSocketServer({ server: srv, maxPayload: 2 * 1024 * 1024 });
wss.on('connection', ws => {
  let id, n;
  ws.setId = v => { id = v; };
  ws.drop = () => { n = null; }; // notebook deleted: ignore anything else this client sends
  ws.on('message', m => { try {
    let d; try { d = JSON.parse(m); } catch { return; }
    if (d.t === 'join') {
      id = clean(d.nb);
      load(id).then(x => {
        if (ws.readyState !== 1) return;
        n = x; (rooms[id] = rooms[id] || new Set()).add(ws);
        ws.send(JSON.stringify({ t: 'init', boards: n.boards, strokes: n.strokes, images: n.images }));
      }).catch(e => { console.error('load failed for', id + ':', e.message); ws.close(); }); // client reconnects and retries
      return;
    }
    if (!n) return;
    const S = n.strokes; let out = m.toString();
    if (d.t === 'board') {
      if (typeof d.id !== 'string' || n.boards.length >= 50 || S[d.id]) return;
      const bd = { id: d.id.slice(0, 40), name: String(d.name).slice(0, 40), s: cleanS(d.s) };
      n.boards.push(bd); S[d.id] = []; out = JSON.stringify({ t: 'board', ...bd });
    } else if (d.t === 'bset') {
      const b = n.boards.find(b => b.id === d.id); if (!b) return;
      b.s = cleanS(d.s); out = JSON.stringify({ t: 'bset', id: b.id, s: b.s });
    } else if (d.t === 'ren') {
      const b = n.boards.find(b => b.id === d.id); if (!b) return;
      b.name = String(d.name).slice(0, 40);
    } else if (d.t === 'add') {
      if (!S[d.b] || !d.s || !Array.isArray(d.s.p)) return; S[d.b].push(d.s);
    } else if (d.t === 'pts') {
      const A = S[d.b]; let s;
      if (A) for (let i = A.length - 1; i >= 0; i--) if (A[i].id === d.id) { s = A[i]; break; }
      if (!s || !Array.isArray(d.p)) return;
      for (const q of d.p) s.p.push(q);
    } else if (d.t === 'del') {
      if (!S[d.b]) return; S[d.b] = S[d.b].filter(s => !d.ids.includes(s.id));
    } else if (d.t === 'iadd') {
      const i = d.i || {};
      if (!n.boards.some(b => b.id === d.b) || !IDF.test(String(i.f))) return;
      const c = { id: String(i.id).slice(0, 20), f: i.f, name: String(i.name || 'image').slice(0, 100), l: i.l ? 1 : 0 };
      for (const k of ['x', 'y', 'w', 'h', 'nw', 'nh']) { c[k] = +i[k]; if (!Number.isFinite(c[k])) return; }
      const I = (n.images[d.b] = n.images[d.b] || []);
      if (I.some(x => x.id === c.id)) return;
      I.push(c); out = JSON.stringify({ t: 'iadd', b: d.b, i: c });
    } else if (d.t === 'iupd') {
      const im = (n.images[d.b] || []).find(x => x.id === d.id), u = d.d || {};
      if (!im || (im.l && !('l' in u))) return; // locked images only accept an unlock
      const c = {};
      for (const k of ['x', 'y', 'w', 'h']) if (k in u && Number.isFinite(+u[k])) c[k] = +u[k];
      if ('l' in u) c.l = u.l ? 1 : 0;
      Object.assign(im, c); out = JSON.stringify({ t: 'iupd', b: d.b, id: d.id, d: c });
    } else if (d.t === 'idel') {
      const I = n.images[d.b]; if (!I || !Array.isArray(d.ids)) return;
      const gone = I.filter(x => d.ids.includes(x.id) && !x.l).map(x => x.id);
      if (!gone.length) return;
      n.images[d.b] = I.filter(x => !gone.includes(x.id)); out = JSON.stringify({ t: 'idel', b: d.b, ids: gone });
    } else if (d.t === 'bdel') {
      if (n.boards.length < 2 || !n.boards.some(b => b.id === d.id)) return; // a notebook always keeps one board
      n.boards = n.boards.filter(b => b.id !== d.id); delete S[d.id]; delete n.images[d.id];
      out = JSON.stringify({ t: 'bdel', id: d.id });
    } else return;
    for (const c of rooms[id]) if (c !== ws && c.readyState === 1) c.send(out);
    save(id);
  } catch (e) { console.error(e); } });
  ws.on('close', () => rooms[id]?.delete(ws));
});
setInterval(() => wss.clients.forEach(c => c.ping()), 25000); // keeps connections alive behind proxies

// never crash on a bad message; flush notebooks to disk when the host stops/restarts us
process.on('uncaughtException', e => console.error(e));
const bye = () => { // save anything still waiting, then exit
  Promise.all([...pending].map(id => persist(id).catch(() => {}))).finally(() => process.exit(0));
  setTimeout(() => process.exit(0), 8000).unref();
};
process.on('SIGTERM', bye); process.on('SIGINT', bye);

srv.listen(PORT, () => console.log('Whiteboard running on port ' + PORT));
