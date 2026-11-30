// الشلّة — Firebase: تسجيل الدخول، الحفظ السحابي، أسماء المستخدمين، حذف الحساب
import { firebaseConfig } from './firebase-config.js?v=7';
const V = '10.12.2', G = `https://www.gstatic.com/firebasejs/${V}`;
let fb = null, current = null; const listeners = new Set();

const timeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);
export async function init() {
  try {
    const [app, auth, fs] = await timeout(Promise.all([import(`${G}/firebase-app.js`), import(`${G}/firebase-auth.js`), import(`${G}/firebase-firestore.js`)]), 9000);
    const a = app.initializeApp(firebaseConfig);
    fb = { app: a, A: auth, F: fs, auth: auth.getAuth(a), db: fs.getFirestore(a) };
    await timeout(new Promise(res => {
      let first = true;
      auth.onAuthStateChanged(fb.auth, async u => {
        if (!u) { try { await auth.signInAnonymously(fb.auth); } catch (e) { if (first) { first = false; res(); } } return; }
        current = { uid: u.uid, anon: u.isAnonymous, email: u.email || '' };
        listeners.forEach(f => f(current));
        if (first) { first = false; res(); }
      });
    }), 9000);
    return true;
  } catch (e) { fb = null; return false; }
}
export const ready = () => !!(fb && current);
export const app = () => fb && fb.app;
export const SDK = G;
export const user = () => current;
export const onUser = f => { listeners.add(f); return () => listeners.delete(f); };

const userRef = () => fb.F.doc(fb.db, 'users', current.uid);
export async function pull() {
  if (!ready()) return null;
  const s = await fb.F.getDoc(userRef()); return s.exists() ? s.data() : null;
}
export async function push(data) {
  if (!ready()) return false;
  await fb.F.setDoc(userRef(), data, { merge: true }); return true;
}
export async function register(email, pass) {
  const { A } = fb, cred = A.EmailAuthProvider.credential(email, pass);
  if (fb.auth.currentUser && fb.auth.currentUser.isAnonymous) await A.linkWithCredential(fb.auth.currentUser, cred);
  else await A.createUserWithEmailAndPassword(fb.auth, email, pass);
  const u = fb.auth.currentUser; current = { uid: u.uid, anon: false, email: u.email };
  listeners.forEach(f => f(current)); return current;
}
export async function login(email, pass) {
  await fb.A.signInWithEmailAndPassword(fb.auth, email, pass);
  const u = fb.auth.currentUser; current = { uid: u.uid, anon: false, email: u.email }; return current;
}
export async function logout() { await fb.A.signOut(fb.auth); }
export async function reset(email) { await fb.A.sendPasswordResetEmail(fb.auth, email); }

export async function usernameFree(name) {
  const s = await fb.F.getDoc(fb.F.doc(fb.db, 'usernames', name));
  return !s.exists() || s.data().uid === current.uid;
}
export async function setUsername(name, old) {
  const { F, db } = fb, uid = current.uid;
  await F.runTransaction(db, async tx => {
    const ref = F.doc(db, 'usernames', name), s = await tx.get(ref);
    if (s.exists() && s.data().uid !== uid) throw Object.assign(new Error('taken'), { code: 'taken' });
    let oldRef = null;
    if (old && old !== name) { oldRef = F.doc(db, 'usernames', old); const o = await tx.get(oldRef); if (!o.exists() || o.data().uid !== uid) oldRef = null; }
    if (!s.exists()) tx.set(ref, { uid });
    if (oldRef) tx.delete(oldRef);
    tx.set(F.doc(db, 'users', uid), { username: name, updatedAt: Date.now() }, { merge: true });
    if (!current.anon) tx.set(F.doc(db, 'profiles', uid), { uid, username: name }, { merge: true });
  });
}
export async function deleteAccount(username, pass) {
  const { A, F, db } = fb, u = fb.auth.currentUser;
  if (pass && u.email) await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, pass));
  if (username) { try { await F.deleteDoc(F.doc(db, 'usernames', username)); } catch (e) { } }
  // نمسح الملف العام والأصدقاء والطلبات
  try { await F.deleteDoc(F.doc(db, 'profiles', u.uid)); } catch (e) { }
  for (const [col, field, op] of [['friends', 'users', 'array-contains'], ['reqs', 'from', '=='], ['reqs', 'to', '=='], ['daily', 'uid', '==']]) {
    try { const qs = await F.getDocs(F.query(F.collection(db, col), F.where(field, op, u.uid))); for (const d of qs.docs) await F.deleteDoc(d.ref); } catch (e) { }
  }
  await F.deleteDoc(F.doc(db, 'users', u.uid));
  await u.delete();
}
const MSG = {
  'auth/email-already-in-use': 'هالبريد مستعمل بحساب تاني. سجّل دخول فيه.',
  'auth/invalid-email': 'البريد مو صحيح.',
  'auth/weak-password': 'كلمة السر ضعيفة: 6 أحرف عالأقل.',
  'auth/wrong-password': 'كلمة السر غلط.',
  'auth/invalid-credential': 'البريد أو كلمة السر غلط.',
  'auth/invalid-login-credentials': 'البريد أو كلمة السر غلط.',
  'auth/user-not-found': 'ما في حساب بهالبريد.',
  'auth/too-many-requests': 'محاولات كتير. استنى شوي وجرّب.',
  'auth/network-request-failed': 'ما في نت.',
  'auth/requires-recent-login': 'لأمانك، اكتب كلمة السر مرة تانية.',
  'auth/credential-already-in-use': 'هالبريد مربوط بحساب تاني.',
  'auth/operation-not-allowed': 'هالطريقة مو مفعّلة بـ Firebase.',
  'permission-denied': 'انرفضت العملية بسبب قواعد الأمان.',
  'taken': 'اسم المستخدم محجوز.',
};
export const errMsg = e => MSG[e && e.code] || 'صار خطأ، جرّب مرة تانية.';

/* ================= الأصدقاء ================= */
// الملف العام: اللي بيشوفه باقي اللاعبين (بدون البريد)
export const social = () => !!(ready() && !current.anon);
export async function pushPublic(p) {
  if (!social() || !p.username) return;
  const { F, db } = fb;
  await F.setDoc(F.doc(db, 'profiles', current.uid), { uid: current.uid, username: p.username, name: p.name || '', flag: p.flag || '', avatar: p.avatar || '', lv: p.lv | 0, tt: p.tt || {}, xp: p.xp | 0, wk: p.wk || '', wxp: p.wxp | 0, seen: Date.now() }, { merge: true });
}
export async function heartbeat() { if (!social()) return; try { await fb.F.updateDoc(fb.F.doc(fb.db, 'profiles', current.uid), { seen: Date.now() }); } catch (e) { } }
const profCache = new Map();
export async function profile(uid, fresh = false) {
  if (!fresh && profCache.has(uid) && Date.now() - profCache.get(uid).t < 60000) return profCache.get(uid).d;
  const s = await fb.F.getDoc(fb.F.doc(fb.db, 'profiles', uid)); const d = s.exists() ? s.data() : null;
  profCache.set(uid, { d, t: Date.now() }); return d;
}
export async function findUser(name) {
  name = String(name || '').trim().toLowerCase().replace(/^@/, '');
  if (!/^[a-z][a-z0-9_]{1,14}$/.test(name)) return null;
  const s = await fb.F.getDoc(fb.F.doc(fb.db, 'usernames', name)); if (!s.exists()) return null;
  return profile(s.data().uid, true);
}
const pair = (a, b) => a < b ? [a, b] : [b, a];
export async function sendReq(to) { const { F, db } = fb, me = current.uid; await F.setDoc(F.doc(db, 'reqs', me + '_' + to), { from: me, to, at: Date.now() }); }
export async function dropReq(from, to) { const { F, db } = fb; await F.deleteDoc(F.doc(db, 'reqs', from + '_' + to)); }
export async function acceptReq(from) {
  const { F, db } = fb, me = current.uid, u = pair(me, from), b = F.writeBatch(db);
  b.set(F.doc(db, 'friends', u[0] + '_' + u[1]), { users: u, at: Date.now() });
  b.delete(F.doc(db, 'reqs', from + '_' + me));
  await b.commit();
}
export async function unfriend(other) { const { F, db } = fb, u = pair(current.uid, other); await F.deleteDoc(F.doc(db, 'friends', u[0] + '_' + u[1])); }
export async function block(other) {
  const { F, db } = fb, me = current.uid;
  await F.setDoc(F.doc(db, 'blocks', me + '_' + other), { by: me, who: other, at: Date.now() });
  for (const f of [() => unfriend(other), () => dropReq(other, me), () => dropReq(me, other)]) { try { await f(); } catch (e) { } }
}
export async function unblock(other) { const { F, db } = fb; await F.deleteDoc(F.doc(db, 'blocks', current.uid + '_' + other)); }
export async function report(other, reason) { const { F, db } = fb; await F.addDoc(F.collection(db, 'reports'), { by: current.uid, who: other, reason: String(reason).slice(0, 200), at: Date.now() }); }
// متابعة حيّة: الطلبات الواصلة والمبعوتة والأصدقاء والمحظورين
let unsubs = [];
export function watchSocial(cb) {
  unsubs.forEach(f => f()); unsubs = [];
  if (!social()) { cb(null); return; }
  const { F, db } = fb, me = current.uid, S = { inc: null, out: null, fr: null, bl: null };
  const emit = () => { if (Object.values(S).every(x => x)) cb({ ...S }); };
  const w = (key, q, map) => unsubs.push(F.onSnapshot(q, s => { S[key] = s.docs.map(d => map(d.data())); emit(); }, () => { S[key] = []; emit(); }));
  w('inc', F.query(F.collection(db, 'reqs'), F.where('to', '==', me)), d => ({ uid: d.from, at: d.at }));
  w('out', F.query(F.collection(db, 'reqs'), F.where('from', '==', me)), d => ({ uid: d.to, at: d.at }));
  w('fr', F.query(F.collection(db, 'friends'), F.where('users', 'array-contains', me)), d => ({ uid: d.users.find(x => x !== me), at: d.at }));
  w('bl', F.query(F.collection(db, 'blocks'), F.where('by', '==', me)), d => ({ uid: d.who, at: d.at }));
}
export const stopSocial = () => { unsubs.forEach(f => f()); unsubs = []; };

/* ================= المتصدرين (حسب الخبرة) ================= */
export async function leaders(kind, wk) {
  if (!social()) return [];
  const { F, db } = fb, col = F.collection(db, 'profiles');
  const q = kind === 'week' ? F.query(col, F.orderBy('wxp', 'desc'), F.limit(100)) : F.query(col, F.orderBy('xp', 'desc'), F.limit(50));
  const s = await F.getDocs(q); let L = s.docs.map(d => d.data());
  if (kind === 'week') L = L.filter(x => x.wk === wk && x.wxp > 0).slice(0, 50);
  return L;
}

/* ---------- تحدي اليوم ---------- */
export async function saveDaily(d, s, name) {
  if (!social()) return; const { F, db } = fb;
  await F.setDoc(F.doc(db, 'daily', d + '_' + current.uid), { uid: current.uid, d, s: Math.round(s), n: String(name || '').slice(0, 20), at: Date.now() });
}
export async function dailyBoard(d) {
  if (!social()) return []; const { F, db } = fb;
  const s = await F.getDocs(F.query(F.collection(db, 'daily'), F.where('d', '==', d), F.limit(300)));
  return s.docs.map(x => x.data()).sort((a, b) => b.s - a.s || a.at - b.at);
}
