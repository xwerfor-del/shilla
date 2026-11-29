// الشلّة — Firebase: تسجيل الدخول، الحفظ السحابي، أسماء المستخدمين، حذف الحساب
import { firebaseConfig } from './firebase-config.js?v=3';
const V = '10.12.2', G = `https://www.gstatic.com/firebasejs/${V}`;
let fb = null, current = null; const listeners = new Set();

const timeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('timeout')), ms))]);
export async function init() {
  try {
    const [app, auth, fs] = await timeout(Promise.all([import(`${G}/firebase-app.js`), import(`${G}/firebase-auth.js`), import(`${G}/firebase-firestore.js`)]), 9000);
    const a = app.initializeApp(firebaseConfig);
    fb = { A: auth, F: fs, auth: auth.getAuth(a), db: fs.getFirestore(a) };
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
  });
}
export async function deleteAccount(username, pass) {
  const { A, F, db } = fb, u = fb.auth.currentUser;
  if (pass && u.email) await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, pass));
  if (username) { try { await F.deleteDoc(F.doc(db, 'usernames', username)); } catch (e) { } }
  await F.deleteDoc(F.doc(db, 'users', u.uid));
  await u.delete();
}
const MSG = {
  'auth/email-already-in-use': 'هذا البريد مستخدم بحساب آخر. سجّل الدخول به بدلاً من ذلك.',
  'auth/invalid-email': 'البريد غير صحيح.',
  'auth/weak-password': 'كلمة المرور ضعيفة: 6 أحرف على الأقل.',
  'auth/wrong-password': 'كلمة المرور غير صحيحة.',
  'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة.',
  'auth/invalid-login-credentials': 'البريد أو كلمة المرور غير صحيحة.',
  'auth/user-not-found': 'لا يوجد حساب بهذا البريد.',
  'auth/too-many-requests': 'محاولات كثيرة. انتظر قليلاً ثم حاول.',
  'auth/network-request-failed': 'لا يوجد اتصال بالإنترنت.',
  'auth/requires-recent-login': 'لأمانك، أدخل كلمة المرور مرة أخرى.',
  'auth/credential-already-in-use': 'هذا البريد مرتبط بحساب آخر.',
  'auth/operation-not-allowed': 'هذه الطريقة غير مفعّلة في Firebase.',
  'permission-denied': 'رُفضت العملية بسبب قواعد الأمان.',
  'taken': 'اسم المستخدم محجوز.',
};
export const errMsg = e => MSG[e && e.code] || 'حدث خطأ، حاول مرة أخرى.';
