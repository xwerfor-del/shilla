// الشلّة — طبقة الشبكة للعب الأونلاين (Firebase Realtime Database)
// ومع ?mock بالرابط: قاعدة وهمية بالمتصفح لتجربة عدة نوافذ بدون نت
import * as C from './cloud.js?v=6';
let R = null, db = null, off = 0, M = null;
const isMock = () => new URLSearchParams(location.search).has('mock');

export async function init() {
  if (R || M) return true;
  if (isMock()) { M = mockDB(); return true; }
  const app = C.app(); if (!app) return false;
  try {
    R = await import(`${C.SDK}/firebase-database.js`); db = R.getDatabase(app);
    R.onValue(R.ref(db, '.info/serverTimeOffset'), s => { off = s.val() || 0; });
    return true;
  } catch (e) { R = null; return false; }
}
export const ok = () => !!(R || M);
export const uid = () => M ? M.uid : C.user()?.uid;
export const now = () => Date.now() + (M ? 0 : off);
export const key = () => M ? M.key() : R.push(R.ref(db, 'x')).key;

export function get(p) { return M ? Promise.resolve(M.get(p)) : R.get(R.ref(db, p)).then(s => s.val()); }
export function set(p, v) { return M ? M.set(p, v) : R.set(R.ref(db, p), v); }
export function update(p, v) { return M ? M.update(p, v) : R.update(R.ref(db, p), v); }
export function remove(p) { return M ? M.set(p, null) : R.remove(R.ref(db, p)); }
export function push(p, v) { if (M) { const k = M.key(); M.set(p + '/' + k, v); return Promise.resolve(k); } const r = R.push(R.ref(db, p)); return R.set(r, v).then(() => r.key); }
export function on(p, cb) { if (M) return M.on(p, cb); return R.onValue(R.ref(db, p), s => cb(s.val()), () => cb(null)); }
export function onAdded(p, cb) { if (M) return M.onAdded(p, cb); return R.onChildAdded(R.ref(db, p), s => cb(s.key, s.val())); }
export function recent(p, n, cb) { if (M) return M.on(p, v => cb(v || {})); return R.onValue(R.query(R.ref(db, p), R.orderByChild('at'), R.limitToLast(n)), s => cb(s.val() || {}), () => cb({})); }
export function onDisc(p, v) { if (M) return M.onDisc(p, v); const d = R.onDisconnect(R.ref(db, p)); return v == null ? d.remove() : d.set(v); }
export function cancelDisc(p) { if (M) return M.cancelDisc(p); return R.onDisconnect(R.ref(db, p)).cancel(); }
export async function txn(p, fn) {
  if (M) return M.txn(p, fn);
  const r = await R.runTransaction(R.ref(db, p), fn); return { ok: r.committed, val: r.snapshot.val() };
}

/* ---------- القاعدة الوهمية (للتجربة فقط) ---------- */
function mockDB() {
  const LS = 'alshilla.mockdb', uidv = new URLSearchParams(location.search).get('mock') || 'u' + Math.random().toString(36).slice(2, 7);
  const read = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { return {}; } };
  const parts = p => p.split('/').filter(Boolean);
  const at = (t, p) => parts(p).reduce((o, k) => o == null ? null : o[k] ?? null, t);
  const clean = o => { if (o && typeof o === 'object') { for (const k of Object.keys(o)) { o[k] = clean(o[k]); if (o[k] == null) delete o[k]; } return Object.keys(o).length ? o : null; } return o; };
  const put = (t, p, v) => { const ks = parts(p); let o = t; for (let i = 0; i < ks.length - 1; i++) { if (typeof o[ks[i]] !== 'object' || o[ks[i]] == null) o[ks[i]] = {}; o = o[ks[i]]; } if (v == null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = JSON.parse(JSON.stringify(v)); };
  let subs = [], discs = {}, n = 0;
  const fire = () => { const t = read(); for (const s of subs) { const v = at(t, s.p), j = JSON.stringify(v); if (s.type === 'v') { if (j !== s.last) { s.last = j; setTimeout(() => s.cb(v == null ? null : JSON.parse(j)), 0); } } else { for (const k of Object.keys(v || {})) if (!s.seen.has(k)) { s.seen.add(k); const vv = v[k]; setTimeout(() => s.cb(k, vv), 0); } } } };
  const write = f => { const t = read(); f(t); localStorage.setItem(LS, JSON.stringify(clean(t) || {})); fire(); return Promise.resolve(); };
  addEventListener('storage', e => { if (e.key === LS) fire(); });
  addEventListener('pagehide', () => { const t = read(); for (const p in discs) put(t, p, discs[p]); localStorage.setItem(LS, JSON.stringify(clean(t) || {})); });
  return {
    uid: uidv, key: () => Date.now().toString(36) + (n++).toString(36).padStart(3, '0') + Math.random().toString(36).slice(2, 5),
    get: p => at(read(), p), set: (p, v) => write(t => put(t, p, v)),
    update: (p, o) => write(t => { for (const k in o) put(t, p + '/' + k, o[k]); }),
    on: (p, cb) => { const s = { p, cb, type: 'v', last: undefined }; subs.push(s); fire(); return () => { subs = subs.filter(x => x !== s); }; },
    onAdded: (p, cb) => { const s = { p, cb, type: 'a', seen: new Set() }; subs.push(s); fire(); return () => { subs = subs.filter(x => x !== s); }; },
    onDisc: (p, v) => { discs[p] = v; return Promise.resolve(); }, cancelDisc: p => { delete discs[p]; return Promise.resolve(); },
    txn: (p, fn) => { const t = read(), cur = at(t, p), nv = fn(cur == null ? null : JSON.parse(JSON.stringify(cur))); if (nv === undefined) return Promise.resolve({ ok: false, val: cur }); put(t, p, nv); localStorage.setItem(LS, JSON.stringify(clean(t) || {})); fire(); return Promise.resolve({ ok: true, val: nv }); },
  };
}
