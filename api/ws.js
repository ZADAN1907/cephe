/* CEPHE oyun sunucusu — Vercel Functions üzerinde WebSocket.
   Oyun istemcisine Firebase Realtime Database benzeri küçük bir JSON ağacı sunar:
   abone ol (sub), yaz (op), oku (get), bağlantı kopunca sil (od).
   Redis (REDIS_URL / KV_URL) tanımlıysa: kalıcı kayıt + birden çok sunucu örneği arasında senkron.
   Redis yoksa: tek örnek, bellek içi. */
import http from 'node:http';
import { WebSocketServer } from 'ws';

const INST = Math.random().toString(36).slice(2, 10);
const DB = { rooms: {}, lobby: {} };
const conns = new Set();
const pendingOD = new Map();      // sid -> {t, ops, timer}
const emptySince = new Map();     // oda kodu -> boş kaldığı an
let dirty = false;
const GRACE_MS = 6000;            // kopan bağlantı bu sürede geri gelirse oyuncu silinmez
const EMPTY_MS = +process.env.EMPTY_MS || 90000;           // boş oda bu süre sonra kapanır
const EPHEMERAL = new Set(['ps', 'ev']);

/* ---------- ağaç yardımcıları ---------- */
const split = p => String(p || '').split('/').filter(Boolean);
const norm = p => split(p).join('/');
function getAt(path) {
  let n = DB; for (const k of split(path)) { if (n == null || typeof n !== 'object') return null; n = n[k]; }
  return n === undefined ? null : n;
}
function prune(v) {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'object' || Array.isArray(v)) return v;
  const o = {}; let any = false;
  for (const k of Object.keys(v)) { const c = prune(v[k]); if (c !== null) { o[k] = c; any = true; } }
  return any ? o : null;
}
function setAt(path, val) {
  const ks = split(path); val = prune(val);
  if (!ks.length) return;
  let n = DB; const stack = [];
  for (let i = 0; i < ks.length - 1; i++) {
    const k = ks[i];
    if (n[k] == null || typeof n[k] !== 'object') { if (val === null) return; n[k] = {}; }
    stack.push([n, k]); n = n[k];
  }
  const last = ks[ks.length - 1];
  if (val === null) delete n[last]; else n[last] = val;
  for (let i = stack.length - 1; i >= 0; i--) { const [p, k] = stack[i]; if (p[k] && typeof p[k] === 'object' && !Object.keys(p[k]).length && !(p === DB)) delete p[k]; else break; }
  if (!DB.rooms) DB.rooms = {}; if (!DB.lobby) DB.lobby = {};
}
function resolveTs(v, t) {
  if (v && typeof v === 'object') {
    if (v['.sv'] === 'timestamp') return t;
    if (!Array.isArray(v)) { const o = {}; for (const k of Object.keys(v)) o[k] = resolveTs(v[k], t); return o; }
  }
  return v;
}
const overlaps = (a, b) => a === b || a === '' || b === '' || a.startsWith(b + '/') || b.startsWith(a + '/');

/* ---------- yayın ---------- */
function applyOps(ops, fromPeer) {
  const t = Date.now();
  const clean = [];
  for (const [p0, v0] of ops) {
    const p = norm(p0); if (!p) continue;
    const v = resolveTs(v0, t);
    setAt(p, v); clean.push([p, v]);
    const top = split(p);
    if (!(top[0] === 'rooms' && EPHEMERAL.has(top[2]))) dirty = true;
  }
  if (!clean.length) return clean;
  for (const c of conns) {
    const mine = clean.filter(([p]) => { for (const s of c.subs) if (overlaps(p, s)) return true; return false; });
    if (mine.length) send(c, { t: 'op', ops: mine });
  }
  if (!fromPeer) peerPublish({ ops: clean });
  return clean;
}
function send(c, m) { try { if (c.ws.readyState === 1) c.ws.send(JSON.stringify(m)); } catch (e) {} }

/* ---------- bağlantı ---------- */
function onConn(ws) {
  const c = { ws, subs: new Set(), od: new Map(), sid: null, miss: 0 };
  conns.add(c);
  ws.on('pong', () => { c.miss = 0; });
  ws.on('message', () => { c.miss = 0; });
  ws.on('message', raw => {
    if (raw.length > 65536) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    switch (m.t) {
      case 'hi': {
        c.sid = String(m.sid || '').slice(0, 64) || null;
        if (c.sid) { cancelPending(c.sid); peerPublish({ hi: c.sid }); }
        send(c, { t: 'hi', now: Date.now(), inst: INST });
        break;
      }
      case 'sub': { const p = norm(m.p); c.subs.add(p); send(c, { t: 'snap', p, v: getAt(p) }); break; }
      case 'unsub': { c.subs.delete(norm(m.p)); break; }
      case 'op': { if (Array.isArray(m.ops)) applyOps(m.ops.slice(0, 64)); if (m.id) send(c, { t: 'ack', id: m.id }); break; }
      case 'get': { send(c, { t: 'got', id: m.id, v: getAt(norm(m.p)) }); break; }
      case 'od': { const p = norm(m.p); if (m.on) c.od.set(p, 1); else c.od.delete(p); break; }
      case 'ping': { send(c, { t: 'pong', c: m.c, s: Date.now() }); break; }
    }
  });
  const bye = () => {
    if (!conns.has(c)) return; conns.delete(c);
    if (!c.od.size) return;
    const ops = [...c.od.keys()].map(p => [p, null]);
    if (!c.sid) { applyOps(ops); return; }
    const prev = pendingOD.get(c.sid); if (prev) clearTimeout(prev.timer);
    const timer = setTimeout(() => { pendingOD.delete(c.sid); applyOps(ops); }, GRACE_MS);
    pendingOD.set(c.sid, { ops, timer });
  };
  ws.on('close', bye); ws.on('error', bye);
}
function cancelPending(sid) { const p = pendingOD.get(sid); if (p) { clearTimeout(p.timer); pendingOD.delete(sid); } }

/* ---------- bakım: boş odalar, eski olaylar, kopuk soketler ---------- */
setInterval(() => {
  const t = Date.now();
  for (const c of conns) { if (++c.miss > 3) { try { c.ws.terminate(); } catch (e) {} continue; } try { c.ws.ping(); } catch (e) {} }
  const ops = [];
  for (const code of Object.keys(DB.rooms || {})) {
    if (code === '_adm') continue;
    const r = DB.rooms[code];
    const n = r && r.pl ? Object.keys(r.pl).length : 0;
    if (n > 0) { emptySince.delete(code); }
    else { if (!emptySince.has(code)) emptySince.set(code, t); else if (t - emptySince.get(code) > EMPTY_MS) { ops.push(['rooms/' + code, null], ['lobby/' + code, null]); emptySince.delete(code); } }
    if (r && r.ev) for (const k of Object.keys(r.ev)) { const e = r.ev[k]; if (!e || !e.ts || t - e.ts > 30000) ops.push([`rooms/${code}/ev/${k}`, null]); }
  }
  for (const code of Object.keys(DB.lobby || {})) { const l = DB.lobby[code]; if (!DB.rooms[code] || !l || !l.ts || t - l.ts > 60000) ops.push(['lobby/' + code, null]); }
  if (DB.rooms._adm && DB.rooms._adm.cmd) { const ks = Object.keys(DB.rooms._adm.cmd).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - 60))) ops.push(['rooms/_adm/cmd/' + k, null]); }
  if (ops.length) applyOps(ops);
}, +process.env.SWEEP_MS || 15000);

/* ---------- Redis (isteğe bağlı) ---------- */
/* küçük Redis istemcisi (RESP, TLS destekli) — ek paket gerektirmez */
async function redisConnect(url, onPush) {
  const net = await import('node:net'), tls = await import('node:tls');
  const u = new URL(url), secure = u.protocol === 'rediss:';
  const opts = { host: u.hostname, port: +u.port || 6379 };
  const sock = secure ? tls.connect({ ...opts, servername: u.hostname }) : net.connect(opts);
  await new Promise((res, rej) => { sock.once(secure ? 'secureConnect' : 'connect', res); sock.once('error', rej); });
  sock.setKeepAlive(true, 20000); sock.setNoDelay(true);
  let buf = Buffer.alloc(0); const q = [];
  const enc = args => { let o = `*${args.length}\r\n`; for (const a of args) { const b = Buffer.from(String(a)); o += `$${b.length}\r\n${b}\r\n`; } return o; };
  function parse(i) {
    if (i >= buf.length) return null;
    const t = buf[i], e = buf.indexOf('\r\n', i); if (e < 0) return null;
    const line = buf.toString('utf8', i + 1, e);
    if (t === 43) return [line, e + 2];                       // +
    if (t === 45) return [new Error(line), e + 2];            // -
    if (t === 58) return [+line, e + 2];                      // :
    if (t === 36) { const n = +line; if (n < 0) return [null, e + 2]; if (buf.length < e + 2 + n + 2) return null; return [buf.toString('utf8', e + 2, e + 2 + n), e + 4 + n]; }
    if (t === 42) { const n = +line; if (n < 0) return [null, e + 2]; const arr = []; let j = e + 2; for (let k = 0; k < n; k++) { const r = parse(j); if (!r) return null; arr.push(r[0]); j = r[1]; } return [arr, j]; }
    return [null, e + 2];
  }
  sock.on('data', d => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      const r = parse(0); if (!r) break; buf = buf.subarray(r[1]); const v = r[0];
      if (Array.isArray(v) && v[0] === 'message' && onPush) { onPush(v[1], v[2]); continue; }
      const w = q.shift(); if (w) (v instanceof Error ? w.rej(v) : w.res(v));
    }
  });
  const fail = () => { while (q.length) q.shift().rej(new Error('redis kapandı')); };
  sock.on('close', fail); sock.on('error', fail);
  const cmd = (...a) => new Promise((res, rej) => { q.push({ res, rej }); sock.write(enc(a)); });
  if (u.password) await (u.username && u.username !== 'default' ? cmd('AUTH', decodeURIComponent(u.username), decodeURIComponent(u.password)) : cmd('AUTH', decodeURIComponent(u.password)));
  return { cmd, sock };
}

const RURL = process.env.REDIS_URL || process.env.KV_URL || process.env.UPSTASH_REDIS_URL || '';
let R = null, RS = null, peers = 1, ready = !RURL;
const readyWait = [];
async function redisInit() {
  if (!RURL) return;
  try {
    const c1 = await redisConnect(RURL), c2 = await redisConnect(RURL, (ch, msg) => onPeer(msg));
    R = {
      get: k => c1.cmd('GET', k), set: (k, v, o) => o && o.EX ? c1.cmd('SET', k, v, 'EX', o.EX) : c1.cmd('SET', k, v),
      hSet: (k, f, v) => c1.cmd('HSET', k, f, v), hDel: (k, f) => c1.cmd('HDEL', k, f),
      hGetAll: async k => { const a = await c1.cmd('HGETALL', k) || []; const o = {}; for (let i = 0; i < a.length; i += 2) o[a[i]] = a[i + 1]; return o; },
      publish: (ch, m) => c1.cmd('PUBLISH', ch, m),
    };
    c1.sock.on('close', () => { R = null; });
    const snap = await R.get('cephe:db');
    if (snap) { try { const d = JSON.parse(snap); if (d && typeof d === 'object') { DB.rooms = d.rooms || {}; DB.lobby = d.lobby || {}; } } catch (e) {} }
    else await migrateAdm();
    await c2.cmd('SUBSCRIBE', 'cephe:ops');
    await beat();
    if (peers > 1) R.publish('cephe:ops', JSON.stringify({ i: INST, need: INST })).catch(() => {});
  } catch (e) { console.warn('redis', e && e.message); R = null; }
  ready = true; readyWait.splice(0).forEach(f => f());
}
function onPeer(msg) {
  let m; try { m = JSON.parse(msg); } catch (e) { return; }
  if (m.i === INST) return;
  if (m.ops) applyOps(m.ops, true);
  if (m.hi) cancelPending(m.hi);
  if (m.need && m.need !== INST && R) R.publish('cephe:ops', JSON.stringify({ i: INST, full: durable(), to: m.need })).catch(() => {});
  if (m.full && m.to === INST) { DB.rooms = Object.assign(m.full.rooms || {}, DB.rooms); DB.lobby = Object.assign(m.full.lobby || {}, DB.lobby); }
  if (m.i && peers < 2) peers = 2;
}
async function migrateAdm() {  // ilk açılışta yönetici kayıtlarını eski Firebase'den bir kez kopyala
  try {
    const u = process.env.FIREBASE_DB_URL || 'https://alaze-9a993-default-rtdb.firebaseio.com';
    const r = await fetch(u + '/rooms/_adm.json'); if (!r.ok) return;
    const v = await r.json(); if (v && typeof v === 'object') { delete v.users; delete v.cmd; DB.rooms._adm = v; dirty = true; }
  } catch (e) {}
}
async function beat() {
  if (!R) return;
  try {
    await R.hSet('cephe:inst', INST, String(Date.now()));
    const all = await R.hGetAll('cephe:inst'), t = Date.now(); let n = 0;
    for (const [k, v] of Object.entries(all)) { if (t - Number(v) < 60000) n++; else R.hDel('cephe:inst', k).catch(() => {}); }
    peers = Math.max(1, n);
  } catch (e) {}
}
function durable() {
  const rooms = {};
  for (const [k, r] of Object.entries(DB.rooms || {})) { if (!r || typeof r !== 'object') continue; const o = {}; for (const [kk, v] of Object.entries(r)) if (!EPHEMERAL.has(kk)) o[kk] = v; rooms[k] = o; }
  return { rooms, lobby: DB.lobby || {} };
}
function peerPublish(m) { if (R && peers > 1) { m.i = INST; R.publish('cephe:ops', JSON.stringify(m)).catch(() => {}); } }
if (RURL) {
  setInterval(beat, 25000);
  setInterval(() => { if (R && dirty) { dirty = false; R.set('cephe:db', JSON.stringify(durable()), { EX: 86400 }).catch(() => { dirty = true; }); } }, 10000);
}
redisInit();

/* ---------- HTTP + WS ---------- */
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.url && req.url.includes('health')) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ ok: true, inst: INST, conns: conns.size, rooms: Object.keys(DB.rooms || {}).length, redis: !!R, peers })); return; }
  res.statusCode = 426; res.end('WebSocket gerekli');
});
const wss = new WebSocketServer({ server, maxPayload: 65536, perMessageDeflate: false });
wss.on('connection', ws => {
  if (ready) return onConn(ws);
  const early = []; const q = d => early.push(d); ws.on('message', q);
  readyWait.push(() => { ws.off('message', q); onConn(ws); for (const d of early) ws.emit('message', d); });
});

export default server;
if (!process.env.VERCEL && process.argv[1] && /ws\.m?js$/.test(process.argv[1])) server.listen(+process.env.PORT || 8097, () => console.log('CEPHE sunucu :' + (process.env.PORT || 8097)));
