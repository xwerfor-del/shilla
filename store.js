// الشلّة — الملف الشخصي: يُحفظ على الجهاز دائماً، ويُزامَن مع Firebase عند توفره
import * as C from './cloud.js?v=7';
import { TITLE_DEFS, TIERS, tierOf, levelOf, TABLES, FRAMES } from './data.js?v=7';

const KEY = 'alshilla.profile.v1';
const fresh = () => ({
  v: 1, name: '', username: '', flag: 'SY', avatar: '', xp: 0,
  stats: { games: 0, wins: 0, deals: 0, claims: 0, dumpK: 0, dumpQ: 0, trixFirst: 0, dblWin: 0, cleanL: 0, dailyN: 0, best: 0, modes: {} },
  tt: {}, notes: [], ach: {}, wk: '', wxp: 0, ostats: { g: 0, w: 0 }, best: 0, done: {}, drills: {}, daily: {}, rank: {},
  cfg: { sound: true, haptic: true, motion: true, speed: 'normal', table: 'sand', mode: 'trix-solo', onboard: false, tap2: false, cs: 'classic', music: false, mvol: 35, svol: 80, frame: '' },
  updatedAt: 0,
});
export let P = load();
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && d.v === 1) return merge(fresh(), d); } catch (e) { }
  return fresh();
}
function merge(base, d) { const o = { ...base, ...d }; o.stats = { ...base.stats, ...(d.stats || {}) }; o.cfg = { ...base.cfg, ...(d.cfg || {}) }; return o; }

let pushT = null; const subs = new Set();
export const onChange = f => subs.add(f);
export function save(cloud = true) {
  P.updatedAt = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { }
  subs.forEach(f => { try { f(P); } catch (e) { } });
  if (cloud && C.ready()) { clearTimeout(pushT); pushT = setTimeout(flush, 3500); }
}
export async function flush() {
  clearTimeout(pushT);
  if (!C.ready()) return;
  const { cfg, tt, notes, ...rest } = P; // الألقاب والتنبيهات محلية فقط
  try { await C.pushPublic({ username: P.username, name: P.name, flag: P.flag, avatar: P.avatar, lv: level(), tt: P.tt, xp: P.xp, wk: P.wk || weekId(), wxp: weekXP(), lwk: P.lwk || '', lwxp: P.lwxp || 0, fr: P.cfg.frame || '' }); } catch (e) { }
  try { await C.push({ ...rest, cfg: { table: cfg.table, mode: cfg.mode, sound: cfg.sound, haptic: cfg.haptic, motion: cfg.motion, speed: cfg.speed, onboard: cfg.onboard, tap2: !!cfg.tap2, cs: cfg.cs || 'classic', music: !!cfg.music, mvol: cfg.mvol ?? 35, svol: cfg.svol ?? 80, frame: cfg.frame || '', idAt: cfg.idAt || 0 } }); } catch (e) { }
}
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

// عند دخول مستخدم: نأخذ نسخة السحابة إن وُجدت، وإلا نرفع النسخة المحلية
const ID = ['name', 'username', 'avatar', 'flag'];
export async function syncFromCloud() {
  if (!C.ready()) return;
  try {
    const d = await C.pull();
    if (d && d.v === 1) {
      // التقدّم ما بيرجع لورا: النسخة اللي فيها خبرة أكتر هي الصح. وإذا متساويين، الأحدث.
      // والاسم والصورة واليوزر: آخر تعديل بيمشي، من أي جهاز كان
      const lx = P.xp || 0, cx = d.xp || 0, li = P.cfg.idAt || 0, ci = (d.cfg && d.cfg.idAt) || 0;
      const lid = Object.fromEntries(ID.map(k => [k, P[k]])), cid = Object.fromEntries(ID.map(k => [k, d[k]]));
      const useCloud = cx > lx || (cx === lx && (d.updatedAt || 0) >= (P.updatedAt || 0) - 1000);
      if (useCloud) { const keep = { tt: P.tt, notes: P.notes }; P = merge(fresh(), d); P.notes = keep.notes || []; P.tt = {}; for (const x of titles()) P.tt[x.id] = x.tier; }
      const idSrc = li > ci ? lid : ci > li ? cid : (useCloud ? cid : lid), other = idSrc === lid ? cid : lid;
      for (const k of ID) P[k] = idSrc[k] || other[k] || P[k] || '';
      P.cfg.idAt = Math.max(li, ci);
      save(false);
      if (!useCloud || idSrc === lid) await flush();
    } else await flush();
  } catch (e) { }
}
export function resetLocal() { const cfg = P.cfg; P = fresh(); P.cfg = { ...P.cfg, ...cfg }; save(false); }

/* ---------- المستوى والخبرة والألقاب ---------- */
export const level = () => levelOf(P.xp);
export const unlocked = t => level() >= t.lv;
let notify = () => { };
export const onNotify = f => { notify = f; };
export function gainXP(n) {
  if (!n) return;
  const b = level(); P.xp += Math.round(n); const a = level();
  // خبرة هالأسبوع للمتصدرين
  rollWeek(); if (!P.wk) P.wk = weekId(); P.wxp = (P.wxp || 0) + Math.round(n);
  if (a > b) {
    notify('level', a); addNote('level', `وصلت للمستوى ${a}`);
    const t = TABLES.find(t => t.lv > b && t.lv <= a); if (t) { notify('table', t); addNote('table', `فتحت طاولة ${t.name}`); }
  }
  checkTitles(); save();
}
// الألقاب تُحسب من الإحصائيات؛ نحفظ آخر درجة شافها اللاعب لنبلّغه بالجديد
export function checkTitles() {
  P.tt = P.tt || {};
  for (const d of TITLE_DEFS) {
    const t = tierOf(d, P.stats, P), was = P.tt[d.id] || 0;
    if (t > was) { P.tt[d.id] = t; notify('title', { d, t }); addNote('title', `لقب ${d.name} صار ${TIERS[t - 1]}`); }
  }
}
export const titles = () => TITLE_DEFS.map(d => ({ ...d, tier: tierOf(d, P.stats, P), val: d.v(P.stats, P) }));

/* ---------- التنبيهات (داخل الموقع) ---------- */
export function addNote(kind, text, extra = {}) {
  P.notes = [{ kind, text, at: Date.now(), read: false, ...extra }, ...(P.notes || [])].slice(0, 40);
  subs.forEach(f => { try { f(P); } catch (e) { } });
}
export const unread = () => (P.notes || []).filter(n => !n.read).length;
export function markRead() { let ch = false; for (const n of P.notes || []) if (!n.read) { n.read = true; ch = true; } if (ch) save(); }
export function dailyNote() {
  const k = today(); if (P.daily[k] || (P.notes || []).some(n => n.kind === 'daily' && n.day === k)) return;
  addNote('daily', 'تحدي اليوم جاهز'); P.notes[0].day = k; save(false);
}
export const today = () => new Date().toLocaleDateString('en-CA');
// رقم الأسبوع (بيبلش السبت)
export function weekId(d = new Date()) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = (t.getUTCDay() + 1) % 7; t.setUTCDate(t.getUTCDate() - day); return t.toISOString().slice(0, 10); }
export const weekXP = () => P.wk === weekId() ? (P.wxp || 0) : 0;
// أول تشغيل بعد التحديث: نسجّل الدرجات الحالية بصمت حتى لا تتكرر التنبيهات
if (!P.tt || !Object.keys(P.tt).length) { P.tt = {}; for (const x of titles()) P.tt[x.id] = x.tier; }

/* ---------- إحصائياتي ---------- */
export function dealStat(ct, d) { const c = P.stats.cts || (P.stats.cts = {}); const x = c[ct] || (c[ct] = { n: 0, s: 0 }); x.n++; x.s += d; }
export function mateStat(name, won) { if (!name) return; const m = P.stats.mates || (P.stats.mates = {}); const k = String(name).slice(0, 20); const x = m[k] || (m[k] = { g: 0, w: 0 }); x.g++; if (won) x.w++; const ks = Object.keys(m); if (ks.length > 30) delete m[ks.sort((a, b) => m[a].g - m[b].g)[0]]; }
// الأسبوع اللي قبل: منحفظ خبرته لدوري الشلّة
export function rollWeek() { const w = weekId(); if (P.wk && P.wk !== w) { P.lwk = P.wk; P.lwxp = P.wxp || 0; P.wk = w; P.wxp = 0; } }
export function prevWeekId() { const d = new Date(weekId() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 7); return d.toISOString().slice(0, 10); }
export const tierSum = () => titles().reduce((a, t) => a + (t.tier || 0), 0);
export const frameOk = f => tierSum() >= f.need;
export const myFrame = () => { const f = FRAMES.find(x => x.id === (P.cfg.frame || '')); return f && frameOk(f) ? f.id : ''; };
export const frCls = id => id ? 'fr-' + id : '';
