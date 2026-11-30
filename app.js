// الشلّة — الصفحات والحساب والتشغيل
import * as E from './engine.js?v=7';
import * as S from './store.js?v=7';
import * as C from './cloud.js?v=7';
import * as Game from './game.js?v=7';
import * as Online from './online.js?v=7';
import * as N from './net.js?v=7';
import * as Pick from './pick.js?v=7';
import { TABLES, MODES, LESSONS, DRILLS, FLAGS, flagHTML, xpFor, MAX_LV, BANNED, TIERS, TITLE_DEFS, FRAMES } from './data.js?v=7';
import { fxCfg, sfx, buzz, unlockAudio, cardHTML, setVolumes } from './fx.js?v=7';
import { $, $$, esc, fmt, sheet, closeSheet, sheetOpen, toast, avatarHTML, ic } from './ui.js?v=7';

const P = () => S.P;
let cloudState = 'loading'; // loading | on | off

/* ================= التشغيل ================= */
function applyCfg() { Object.assign(fxCfg, { sound: P().cfg.sound, haptic: P().cfg.haptic, motion: P().cfg.motion, speed: P().cfg.speed, svol: P().cfg.svol ?? 80, music: !!P().cfg.music, mvol: P().cfg.mvol ?? 35 }); setVolumes(); document.body.classList.toggle('cs-lux', P().cfg.cs === 'lux'); document.body.classList.toggle('cs-classic', P().cfg.cs !== 'lux'); }
S.onNotify((kind, v) => {
  if (kind === 'level') { toast(`<b>مستوى ${v}!</b> كمّل هيك`); sfx('chime'); }
  if (kind === 'table') toast(`<b>انفتحت طاولة جديدة:</b> ${v.name}`);
  if (kind === 'title') { toast(`<b>${v.d.name}</b> صار ${TIERS[v.t - 1]}`); sfx('chime'); }
});
S.onChange(() => updBell());
Online.setHooks({ onExit: () => { onlineResume = null; resumeChecked = 0; if (location.hash !== '#home') location.hash = '#home'; route(); }, rules: () => showRules(),
  friends: () => (SOC?.fr || []).map(f => PROF.get(f.uid)).filter(Boolean).map(p => ({ ...p, online: online(p) })).sort((a, b) => b.online - a.online) });
Game.setHooks({ onExit: () => { location.hash = '#play'; route(); }, onDone: (k, v) => { if (k === 'daily') { location.hash = '#home'; route(); return dailyDone(v); } if (k !== 'learn') location.hash = '#play'; route(); }, onRules: showRules });

function updBell() { const n = S.unread(); const el = $('#bellN'); el.hidden = !n; el.textContent = n > 9 ? '9+' : n; }

async function boot() {
  applyCfg(); S.dailyNote(); updBell(); route(true);
  if (!P().cfg.onboard) setTimeout(onboarding, 400);
  try {
    if (navigator.serviceWorker && location.protocol === 'https:') {
      // لما ينزل تحديث جديد، الصفحة بتتحدّث لحالها مرة وحدة
      const had = !!navigator.serviceWorker.controller; let done = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done && !document.body.classList.contains('ingame')) { done = true; location.reload(); } });
      navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => { });
    }
  } catch (e) { }
  const ok = await C.init();
  cloudState = ok ? 'on' : 'off';
  if (ok) { await S.syncFromCloud(); applyCfg(); updBell(); rerender(); startSocial(); if (pendingJoin) { const c = pendingJoin; pendingJoin = null; setTimeout(() => onlineGo(() => Online.joinRoom(c)), 600); } C.onUser(async () => { await S.syncFromCloud(); startSocial(); rerender(); }); }
  else rerender();
}

/* ================= التنقل ================= */
const NL = LESSONS.reduce((s, L) => s + L.ls.length, 0);
const VIEWS = ['home', 'lb', 'play', 'friends', 'profile', 'learn'];
const TITLE = { lb: 'المتصدرين', play: 'العب', friends: 'الأصدقاء', profile: 'ملفي', learn: 'تعلّم' };
let curView = 'home', pendingJoin = null;
function route(first) {
  if (location.hash.startsWith('#join=')) { pendingJoin = location.hash.slice(6).toUpperCase(); history.replaceState(null, '', '#play'); }
  const v = (location.hash || '#home').slice(1), prev = curView; curView = VIEWS.includes(v) ? v : 'home';
  for (const x of VIEWS) $('#v-' + x).hidden = x !== curView;
  document.body.classList.toggle('at-home', curView === 'home');
  const navV = curView === 'learn' ? 'home' : curView;
  $$('#nav a').forEach(a => a.setAttribute('aria-current', a.dataset.v === navV ? 'page' : 'false'));
  $('#ttl').innerHTML = curView === 'home' ? '<b class="logo">الشلّة</b>'
    : curView === 'learn' ? `<button class="bk" data-back="1" aria-label="رجوع">${ic('back')}</button><h1>${TITLE.learn}</h1>` : `<h1>${TITLE[curView]}</h1>`;
  if (curView !== 'learn') learnTab = null;
  if (curView !== 'play' && lobbyOff) { lobbyOff(); lobbyOff = null; }
  if (curView === 'lb') lbData = {};
  rerender(); scrollTo(0, 0);
  if (!first && prev !== curView) { // انتقال ناعم باتجاه الصفحة
    const el = $('#v-' + curView), dir = VIEWS.indexOf(curView) > VIEWS.indexOf(prev) ? -1 : 1;
    el.style.setProperty('--dx', (dir * 18) + 'px'); el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
  }
}
function rerender() {
  if (document.body.classList.contains('ingame')) return;
  ({ home: renderHome, lb: renderLb, play: renderPlay, friends: renderFriends, profile: renderProfile, learn: renderLearn })[curView]();
}
addEventListener('hashchange', () => route());

/* ================= قطع مشتركة ================= */
const lvInfo = () => { const lv = S.level(), a = xpFor(lv), b = lv < MAX_LV ? xpFor(lv + 1) : a; return { lv, pc: lv < MAX_LV ? Math.round((P().xp - a) / (b - a) * 100) : 100, left: lv < MAX_LV ? b - P().xp : 0 }; };
const xpBar = () => { const L = lvInfo(); return `<div class="lvrow"><span class="lv">مستوى ${L.lv}</span><span class="xp"><i style="width:${L.pc}%"></i></span></div><div class="note">${L.left ? `${L.left} خبرة للمستوى ${L.lv + 1}` : 'وصلت لأعلى مستوى'}</div>`; };
const meName = () => esc(P().name || 'لاعب جديد');
const item = (icon, title, sub, attrs = '', end = ic('chev', 'go'), cls = '') => `<button class="it ${cls}" ${attrs}><span class="ii">${ic(icon)}</span><span class="tx"><b>${title}</b><span>${sub}</span></span>${end}</button>`;
const soon = '<span class="soon">قريباً</span>';
function empty(icon, title, text, cta = '') { return `<div class="empty"><span class="eic">${ic(icon)}</span><h3>${title}</h3><p>${text}</p>${cta}</div>`; }

/* ================= الرئيسية ================= */
function resumeInfo() {
  const live = Game.current(), snap = !live && Game.hasSnapshot() ? Game.snapshotInfo() : null;
  return live && live.phase !== 'over' ? { mode: MODES.find(m => m.id === live.mode), coach: live.coach, own: Game.kingdomName() } : snap;
}
function nextLesson() { for (let i = 0; i < LESSONS.length; i++) for (let j = 0; j < LESSONS[i].ls.length; j++) if (!P().done[i + '-' + j]) return LESSONS[i].ls[j][0]; return null; }
const ORD = ['الأول', 'التاني', 'التالت', 'الرابع', 'الخامس', 'السادس', 'السابع', 'التامن', 'التاسع', 'العاشر'];
let onlineResume = null, resumeChecked = 0;
function checkOnlineResume() {
  if (Date.now() - resumeChecked < 15000 || !onlineOk(false)) return; resumeChecked = Date.now();
  Online.resumeInfo().then(r => { onlineResume = r; if (curView === 'home') renderHome(); }).catch(() => { });
}
const topTitle = () => { const t = S.titles().filter(x => x.tier).sort((x, y) => y.tier - x.tier)[0]; return t ? `${t.name} · ${TIERS[t.tier - 1]}` : P().username ? '@' + P().username : 'لاعب جديد'; };
// دوري الشلّة: ترتيبك بين أصحابك بخبرة هالأسبوع
function leagueList() {
  const wk = S.weekId(), me = { uid: C.user()?.uid || 'me', name: P().name || 'إنت', avatar: P().avatar, wxp: S.weekXP(), me: true, fr: S.myFrame(), lwk: P().lwk, lwxp: P().lwxp };
  return [me, ...(SOC?.fr || []).map(f => PROF.get(f.uid)).filter(Boolean).map(p => ({ ...p, wxp: p.wk === wk ? p.wxp || 0 : 0 }))].sort((x, y) => y.wxp - x.wxp);
}
function lastChamp() {
  const pw = S.prevWeekId(), L = leagueList().map(x => ({ ...x, l: x.me ? (P().lwk === pw ? P().lwxp || 0 : 0) : (x.lwk === pw ? x.lwxp || 0 : x.wk === pw ? x.wxp || 0 : 0) })).filter(x => x.l > 0).sort((x, y) => y.l - x.l);
  return L.length > 1 ? L[0] : null;
}
function renderHome() {
  S.rollWeek();
  const r = resumeInfo(), mode = MODES.find(m => m.id === P().cfg.mode) || MODES[0], t = TABLES.find(x => x.id === P().cfg.table) || TABLES[0];
  const L = lvInfo(), on = onlineOk(false), day = S.today(), dly = P().dly && P().dly.d === day ? P().dly : null;
  const lg = C.social() && P().username ? leagueList() : null, myRank = lg ? lg.findIndex(x => x.me) : -1;
  const frs = C.social() ? (SOC?.fr || []).map(f => PROF.get(f.uid)).filter(p => p && online(p)).sort((x, y) => !!WHERE[y.uid] - !!WHERE[x.uid]) : [];
  const res = onlineResume ? `<div class="hm-back" data-resume-on="${onlineResume.rid}"><i class="pulse"></i><span><b>ارجع للعبتك</b><small>${esc(onlineResume.name)} · أونلاين</small></span><em>ارجع</em></div>`
    : r && r.mode ? `<div class="hm-back" data-a="resume"><i class="pulse"></i><span><b>ارجع للعبتك</b><small>${r.mode.name}${r.own ? ' · ' + esc(r.own) : ''}</small></span><em>كمّل</em></div>` : '';
  const champ = lg && lastChamp();
  $('#v-home').innerHTML = `
    <div class="hm-top"><span class="hm-av">${avatarHTML(P().avatar, (P().name || 'أ')[0], 'md ' + S.frCls(S.myFrame()))}<i>${L.lv}</i></span>
      <span class="hm-nm"><b>${meName()} ${P().flag ? flagHTML(P().flag) : ''}</b><small>${esc(topTitle())}</small><span class="xp"><i style="width:${L.pc}%"></i></span></span>
      <button class="hm-bell" data-bellh="1" aria-label="التنبيهات"><svg class="ic" viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 2H4.4z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/></svg>${S.unread() ? `<i>${S.unread() > 9 ? '9+' : S.unread()}</i>` : ''}</button></div>
    <div class="hm-hero" style="--bg:url(t-${t.id}.jpg)">
      <div class="hm-fan">${[25, 11, 49, 35].map((c, i) => `<span style="--r:${(i - 1.5) * 14}deg;--d:${i * 70}ms">${cardHTML(c)}</span>`).join('')}</div>
      <button class="hm-play" ${on ? 'data-on2="quick"' : 'data-a="start"'}><b>العب</b><small>${on ? 'أونلاين' : 'ضد البوتات'} · ${mode.name}</small></button>
      <div class="hm-split"><button data-a="setup">${ic('bot')}بوتات</button><button data-on2="create">${ic('lock')}غرفة خاصة</button><button data-on2="join">${ic('hash')}بالكود</button></div>
    </div>
    ${res}${installCard()}
    <div class="hm-tiles">
      <button class="hm-tile t1 ${dly ? 'done' : ''}" data-a="daily"><span class="ti">${ic('target')}</span><b>تحدي اليوم</b><small>${dly ? `نتيجتك ${fmt(dly.s)} · شوف الترتيب` : `${E.CNAME[Game.dailyCT(day)]} · +50 خبرة`}</small></button>
      <button class="hm-tile t2" data-a="league"><span class="ti">${ic('trophy')}</span><b>دوري الشلّة</b><small>${!lg ? 'العب مع أصحابك' : lg.length < 2 ? 'ضيف أصحابك لتتنافسوا' : `إنت ${ORD[myRank] || '#' + (myRank + 1)} هالأسبوع`}</small>${champ ? `<em>${ic('crown')} ${esc(champ.me ? 'إنت' : champ.name || champ.username)}</em>` : ''}</button>
    </div>
    ${frs.length ? `<h2 class="sh">أصحابك هلق</h2><div class="hm-fr">${frs.slice(0, 8).map(p => `<button data-who="${p.uid}"><span class="avw">${avatarHTML(p.avatar, (p.name || p.username || 'أ')[0], /^[a-z]{1,8}$/.test(p.fr || '') ? 'fr-' + p.fr : '')}<i class="dot"></i>${WHERE[p.uid] ? '<em>عم يلعب</em>' : ''}</span><small>${esc(p.name || p.username)}</small></button>`).join('')}</div>` : ''}
    <div class="list">${item('book', 'تعلّم', nextLesson() ? 'الدرس الجاي: ' + esc(nextLesson()) : 'تمارين وتحدي المواقف', 'data-go="learn"')}</div>`;
  checkOnlineResume();
}

/* ---------- تثبيت الشلّة عالشاشة ---------- */
let instPrompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instPrompt = e; if (curView === 'home') renderHome(); });
addEventListener('appinstalled', () => { instPrompt = null; toast('<b>انضافت الشلّة لشاشتك ✓</b>'); if (curView === 'home') renderHome(); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installCard() {
  let off = false; try { off = Date.now() - (+localStorage.getItem('alshilla.inst.x') || 0) < 7 * 864e5; } catch (e) { }
  if (standalone() || off || !(instPrompt || isIOS())) return '';
  return `<div class="hm-inst"><span class="ii"><img src="icon-192.png" alt=""></span><span class="tx"><b>ضيف الشلّة على شاشتك</b><small>بتفتح متل التطبيق وبشاشة أكبر</small></span><button class="btn sm2" data-inst="go">${instPrompt ? 'تثبيت' : 'كيف؟'}</button><button class="ib xs" data-inst="x" aria-label="لا هلق">${ic('x')}</button></div>`;
}
async function install(k) {
  if (k === 'x') { try { localStorage.setItem('alshilla.inst.x', Date.now()); } catch (e) { } return renderHome(); }
  if (instPrompt) { instPrompt.prompt(); const r = await instPrompt.userChoice.catch(() => null); instPrompt = null; if (r && r.outcome === 'accepted') toast('<b>عم تنضاف…</b>'); return renderHome(); }
  sheet(`<h2>ضيف الشلّة على شاشتك</h2><div class="isteps">
    <div><i>1</i><span>اضغط زر <b>المشاركة</b> <svg class="ic" viewBox="0 0 24 24"><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5"/><path d="M6 11H5v10h14V11h-1"/></svg> تحت بسفاري</span></div>
    <div><i>2</i><span>نزّل لتحت واختار <b>إضافة إلى الشاشة الرئيسية</b> ➕</span></div>
    <div><i>3</i><span>اضغط <b>إضافة</b>، وبتلاقي الشلّة بين تطبيقاتك</span></div></div>
    <p class="note">إذا ما لقيت الخيار، افتح الموقع بسفاري مو بغيره.</p>`, { cls: 'compact' });
}

/* ---------- تحدي اليوم ---------- */
function daily() {
  const day = S.today();
  if (P().dly && P().dly.d === day) return dailySheet();
  sheet(`<h2 class="hic">${ic('target')} تحدي اليوم</h2><p>كل الشلّة بتلعب <b>نفس التوزيعة</b> اليوم، تسماية <b>${E.CNAME[Game.dailyCT(day)]}</b> ضد 3 بوتات. نتيجتك بتنقارن مع أصحابك.</p>
    <p class="note">عندك محاولة وحدة. أحسن نتيجة بتكسب.</p><button class="btn wide" data-dgo="1">يلا</button>`,
    { cls: 'compact', onClick: e => { if (!e.target.closest('[data-dgo]')) return; closeSheet(); if (Game.current()) Game.pause(); Game.startDaily(day); } });
}
async function dailyDone(sc) {
  const day = S.today();
  if (C.social()) { try { await C.saveDaily(day, P().dly ? P().dly.s : sc, P().name || P().username); } catch (e) { } }
  dailySheet(true);
}
async function dailySheet(fresh = false) {
  const day = S.today(), me = P().dly && P().dly.d === day ? P().dly.s : null;
  const head = `<h2 class="hic">${ic('target')} تحدي اليوم</h2><div class="dres"><small>${E.CNAME[Game.dailyCT(day)]}</small><b>${me == null ? '—' : fmt(me)}</b>${fresh ? '<span class="xpg">+50 خبرة</span>' : ''}</div>`;
  if (!C.social()) return sheet(head + '<p class="note">اعمل حساب لتشوف ترتيبك مع أصحابك.</p>', { cls: 'compact' });
  sheet(head + '<p class="note" style="text-align:center">عم نجيب الترتيب…</p>', { cls: 'compact' });
  let B = []; try { B = await C.dailyBoard(day); } catch (e) { }
  const uid = C.user()?.uid, fr = new Set((SOC?.fr || []).map(f => f.uid)), mine = B.findIndex(x => x.uid === uid), F = B.filter(x => fr.has(x.uid) || x.uid === uid);
  const row = (x, i) => `<div class="pr ${x.uid === uid ? 'meh' : ''}"><span class="rk">${i + 1}</span><span class="tx"><b>${esc(x.uid === uid ? 'إنت' : x.n || 'لاعب')}</b></span><span class="pts">${fmt(x.s)}</span></div>`;
  if (!$('#sheetPanel .dres')) return;
  $('#sheetPanel').innerHTML = head + (mine >= 0 ? `<p class="dpos">ترتيبك اليوم <b>${mine + 1}</b> من ${B.length} لاعب</p>` : '')
    + `<h3 class="sh2">أصحابك</h3>${F.length > 1 ? `<div class="list">${F.map(row).join('')}</div>` : '<p class="note">لسا ما حدا من أصحابك لعبه اليوم. ابعتلهم يجربوا!</p>'}`
    + (B.length ? `<h3 class="sh2">الأوائل اليوم</h3><div class="list">${B.slice(0, 5).map(row).join('')}</div>` : '');
}

/* ---------- دوري الشلّة ---------- */
function league() {
  if (!C.social() || !P().username) return sheet(`<h2 class="hic">${ic('trophy')} دوري الشلّة</h2><p class="note">الدوري بينك وبين أصحابك: كل أسبوع اللي بيجمع خبرة أكتر بيصير بطل الأسبوع. اعمل حساب وضيف أصحابك.</p>`, { cls: 'compact' });
  const L = leagueList(), ch = lastChamp(), end = new Date(S.weekId() + 'T00:00:00'); end.setDate(end.getDate() + 7);
  const days = Math.max(0, Math.ceil((end - Date.now()) / 864e5));
  sheet(`<h2 class="hic">${ic('trophy')} دوري الشلّة</h2><p class="note">مين بيجمع خبرة أكتر هالأسبوع؟ باقي ${days} ${days === 1 ? 'يوم' : 'أيام'}.</p>
    ${ch ? `<div class="champ">${ic('crown')} بطل الأسبوع الماضي: <b>${esc(ch.me ? 'إنت' : ch.name || ch.username)}</b> · ${ch.l.toLocaleString('en')} خبرة</div>` : ''}
    <div class="list lgl">${L.map((x, i) => `<div class="pr ${x.me ? 'meh' : ''}" ${x.me ? '' : `data-who="${x.uid}"`}><span class="rk ${i < 3 ? 'md m' + (i + 1) : ''}">${i + 1}</span><span class="avw">${avatarHTML(x.avatar, (x.name || x.username || 'أ')[0], /^[a-z]{1,8}$/.test(x.fr || '') ? 'fr-' + x.fr : '')}</span><span class="tx"><b>${esc(x.me ? 'إنت' : x.name || x.username)}</b></span><span class="pts">${(x.wxp || 0).toLocaleString('en')}</span></div>`).join('')}</div>
    ${L.length < 2 ? '<p class="note">ضيف أصحابك من صفحة الأصدقاء لتبلّشوا الدوري.</p>' : ''}`, { cls: 'compact' });
}

/* ---------- إحصائياتي ---------- */
function statsSheet() {
  const s = P().stats, wr = s.games ? Math.round(s.wins / s.games * 100) : 0, cts = s.cts || {}, mates = s.mates || {};
  const avg = Object.entries(cts).filter(([, x]) => x.n).map(([k, x]) => ({ k, a: Math.round(x.s / x.n), n: x.n }));
  const pen = avg.filter(x => x.k !== 'trix'), best = pen.length ? pen.slice().sort((x, y) => y.a - x.a)[0] : null, worst = pen.length > 1 ? pen.slice().sort((x, y) => x.a - y.a)[0] : null;
  const mx = Math.max(1, ...avg.filter(x => x.k !== 'trix').map(x => Math.abs(x.a))), mt = Math.max(1, ...avg.filter(x => x.k === 'trix').map(x => x.a));
  const M = Object.entries(mates).filter(([, x]) => x.g).sort((x, y) => y[1].g - x[1].g).slice(0, 8);
  sheet(`<h2>إحصائياتي</h2>
    <div class="stats st2"><div><b>${s.games}</b><span>لعبة</span></div><div><b>${wr}%</b><span>نسبة الفوز</span></div><div><b>${s.claims || 0}</b><span>فرش</span></div>
      <div class="bad"><b>${s.kEat || 0}</b><span>أكلت الشايب</span></div><div class="good"><b>${s.dumpK || 0}</b><span>طعميته للخصم</span></div><div class="good"><b>${s.dumpQ || 0}</b><span>بنات طعميتها</span></div></div>
    <h3 class="sh2">التسمايات</h3>
    ${avg.length ? `${best ? `<p class="note">أحسن تسماية إلك: <b>${E.CNAME[best.k]}</b>${worst && worst.k !== best.k ? ` · بدها شغل: <b>${E.CNAME[worst.k]}</b>` : ''}</p>` : ''}
      <div class="ctb">${avg.map(x => `<div><span>${E.CNAME[x.k]}</span><i class="${x.a >= 0 ? 'p' : 'n'}" style="--w:${Math.min(100, Math.round(Math.abs(x.a) / (x.k === 'trix' ? mt : mx) * 100))}%"></i><b>${fmt(x.a)}</b><small>${x.n}×</small></div>`).join('')}</div>` : '<p class="note">العب كم تسماية لتطلع هون.</p>'}
    <h3 class="sh2">شركائي</h3>
    ${M.length ? `<div class="list">${M.map(([n, x]) => `<div class="pr"><span class="tx"><b>${esc(n)}</b><small>${x.g} لعبة</small></span><span class="pts">${Math.round(x.w / x.g * 100)}% فوز</span></div>`).join('')}</div>` : '<p class="note">العب شراكة لتشوف نسبة فوزك مع كل شريك.</p>'}`, { cls: 'compact' });
}

/* ================= المتصدرين ================= */
let lbTab = 'week', lbData = {}, lbLoading = false;
async function loadLb(kind) {
  if (lbLoading) return; lbLoading = true;
  try {
    if (kind === 'friends') {
      const me = { uid: C.user()?.uid, username: P().username, name: P().name, flag: P().flag, avatar: P().avatar, lv: S.level(), xp: P().xp };
      lbData.friends = [me, ...(SOC?.fr || []).map(f => PROF.get(f.uid)).filter(Boolean)].sort((x, y) => (y.xp || 0) - (x.xp || 0));
    } else lbData[kind] = await C.leaders(kind, S.weekId());
    const L = lbData.all, i = L ? L.findIndex(x => x.uid === C.user()?.uid) : -1;
    if (i >= 0 && (!P().best || i + 1 < P().best)) { P().best = i + 1; S.save(); }
  } catch (e) { lbData[kind] = []; }
  lbLoading = false; if (curView === 'lb') renderLb();
}
function renderLb() {
  const segs = [['week', 'هالأسبوع'], ['all', 'كل الأوقات'], ['friends', 'أصدقائي']];
  const head = `<div class="seg3">${segs.map(([k, t]) => `<button class="${lbTab === k ? 'on' : ''}" data-lb="${k}">${t}</button>`).join('')}</div>`;
  if (!C.social() || !P().username) {
    $('#v-lb').innerHTML = head + empty('crown', 'نافس على الصدارة', 'المتصدرين بيترتبوا حسب الخبرة. اعمل حساب واختار اسم مستخدم لتطلع بالقائمة.', C.social() ? `<button class="btn" data-a="edit">اختار اسم مستخدم</button>` : cloudState === 'on' ? `<button class="btn" data-acc="register">اعمل حساب</button>` : '');
    return;
  }
  const L = lbData[lbTab];
  if (!L) { $('#v-lb').innerHTML = head + '<p class="note" style="text-align:center;margin-top:24px">عم نحمّل…</p>'; loadLb(lbTab); return; }
  const val = x => lbTab === 'week' ? (x.uid === C.user()?.uid ? S.weekXP() : x.wxp || 0) : x.xp || 0, me = C.user()?.uid;
  const top = L.slice(0, 3), rest = L.slice(3), myI = L.findIndex(x => x.uid === me);
  const pod = i => { const x = top[i]; return x ? `<div class="p${i + 1}" data-who="${x.uid}"><span class="pa">${avatarHTML(x.avatar, (x.name || x.username || 'أ')[0])}</span><b>${esc(x.name || x.username)}</b><em>${val(x).toLocaleString('en')}</em><s>${i + 1}</s></div>` : `<div class="p${i + 1}"><span class="pa"></span><b></b><em></em><s>${i + 1}</s></div>`; };
  $('#v-lb').innerHTML = head + (L.length ? `<div class="podium">${pod(1)}${pod(0)}${pod(2)}</div>
    ${rest.length ? `<div class="list lbl">${rest.map((x, i) => `<div class="pr ${x.uid === me ? 'meh' : ''}" data-who="${x.uid}"><span class="rk">${i + 4}</span><span class="avw">${avatarHTML(x.avatar, (x.name || x.username || 'أ')[0])}</span><span class="tx"><b>${esc(x.name || x.username)} ${x.flag ? flagHTML(x.flag) : ''}</b><small>مستوى ${x.lv || 1}</small></span><span class="pts">${val(x).toLocaleString('en')}</span></div>`).join('')}</div>` : ''}
    <div class="cd mine-lb"><span class="rk">${myI >= 0 ? myI + 1 : '—'}</span>${avatarHTML(P().avatar, (P().name || 'أ')[0], 'sm')}<span class="tx"><b>إنت</b><small>${myI >= 0 ? '' : 'العب أكتر لتطلع بالقائمة'}</small></span><span class="pts">${(lbTab === 'week' ? S.weekXP() : P().xp).toLocaleString('en')} خبرة</span></div>`
    : empty('crown', lbTab === 'week' ? 'لسا ما حدا لعب هالأسبوع' : 'القائمة فاضية', 'العب وجمّع خبرة لتكون أول واحد هون.'));
}

/* ================= العب ================= */
function renderPlay() {
  const m = MODES.find(x => x.id === P().cfg.mode) || MODES[0], t = TABLES.find(x => x.id === P().cfg.table) || TABLES[0], r = resumeInfo();
  $('#v-play').innerHTML = `
    <div class="bots" style="--bg:url(t-${t.id}.jpg)">
      <div class="bt"><span class="tag3">${ic('bot')} ضد البوتات</span><b>${m.name}</b><span>طاولة ${t.name}</span></div>
      <div class="bb"><button class="btn" data-a="start">${ic('play')} ابدأ</button><button class="btn glass" data-a="setup">تغيير</button></div>
    </div>
    ${r && r.mode ? `<div class="cd resume">${item('play', 'كمّل لعبتك', `${r.mode.name}${r.own ? ' · ' + esc(r.own) : ''}`, 'data-a="resume"', '<span class="pill-btn">كمّل</span>', 'flat')}</div>` : ''}
    <h2 class="sh">أونلاين</h2>
    <div class="list">
      ${item('bolt', 'لعب سريع', 'بندوّرلك على طاولة · ' + m.name, 'data-on2="quick"', ic('chev', 'go'), 'hot')}
      ${item('plus', 'إنشاء غرفة', 'عامة أو خاصة، وادعُ أصحابك', 'data-on2="create"')}
      ${item('hash', 'انضمام بكود', 'اكتب كود الغرفة', 'data-on2="join"')}
    </div>
    <h2 class="sh">غرف عامة ناطرة <span class="note" id="pubn"></span></h2><div id="pubrooms"><p class="note">عم نحمّل…</p></div>`;
  watchLobby();
}
let lobbyOff = null;
function watchLobby() {
  if (lobbyOff) { lobbyOff(); lobbyOff = null; }
  if (!onlineOk(false)) { const el = $('#pubrooms'); if (el) el.innerHTML = '<p class="note">الأونلاين بدّه حساب واسم مستخدم.</p>'; return; }
  lobbyOff = Online.lobby(L => {
    const el = $('#pubrooms'); if (!el) return;
    el.innerHTML = L.length ? `<div class="list">${L.map(r => { const md = MODES.find(x => x.id === r.m); return `<div class="pr"><span class="ii">${ic('table')}</span><span class="tx"><b>${md ? md.name : ''}</b><small>${esc(r.n || '')} · ${r.f} ${r.f > 1 ? 'كراسي فاضية' : 'كرسي فاضي'}</small></span><button class="btn sm2" data-sit="${r.rid}">اقعد</button></div>`; }).join('')}</div>` : '<p class="note">ما في غرف عامة هلق. اعمل وحدة أو جرّب اللعب السريع.</p>';
  });
}
// الأونلاين بدّه حساب واسم مستخدم
function onlineOk(ask = true) {
  const u = C.user(), okk = cloudState === 'on' && u && !u.anon && P().username;
  if (!okk && ask) sheet(`<h2>الأونلاين بدّه حساب</h2><p class="note">لتلعب مع ناس حقيقيين لازم يكون عندك حساب واسم مستخدم، لحتى يلاقوك أصحابك وما يكون في مجهولين.</p><div class="row">${cloudState !== 'on' ? '<p class="note">وما في اتصال هلق.</p>' : !u || u.anon ? '<button class="btn" data-acc="register">اعمل حساب</button>' : '<button class="btn" data-a="edit">اختار اسم مستخدم</button>'}</div>`, { cls: 'compact', onClick: e => { const b = e.target.closest('[data-acc],[data-a]'); if (!b) return; closeSheet(); b.dataset.acc ? authForm(b.dataset.acc) : editProfile(); } });
  return !!okk;
}
async function onlineGo(f) {
  if (!onlineOk()) return;
  if (Game.current()) Game.pause();
  toast('عم نتصل…', 1500);
  try { if (!await Online.ready()) return toast('ما قدرنا نتصل باللعب الأونلاين'); await f(); }
  catch (e) { console.error(e); toast('صار خطأ بالاتصال، جرّب مرة تانية'); }
}
function createSheet() {
  let mode = P().cfg.mode, pub = false, spd = 'normal';
  const draw = () => `<h2>غرفة جديدة</h2><div class="seg"><button data-pv="0" aria-pressed="${!pub}">${ic('lock')} خاصة</button><button data-pv="1" aria-pressed="${pub}">${ic('users')} عامة</button></div>
    <p class="note">${pub ? 'بتطلع بقائمة الغرف العامة وأي حدا بيقدر يقعد.' : 'بس اللي معه الكود أو اللي بتعزمه.'}</p>
    <h3 class="sh2">نوع اللعبة</h3><div class="mgrid">${MODES.map(m => `<button class="mg" data-cm="${m.id}" aria-pressed="${mode === m.id}"><i class="${m.su === '♥' || m.su === '♦' ? 'r' : ''}">${m.su}</i><b>${m.name}</b><span>${m.team ? 'إنت وشريكك' : 'كل واحد لحاله'}</span></button>`).join('')}</div>
    <h3 class="sh2">سرعة اللعب</h3><div class="seg">${Object.entries(Online.speeds).map(([k, t]) => `<button data-rs="${k}" aria-pressed="${spd === k}">${t}<small>${{ fast: 8, normal: 15, slow: 30 }[k]} ثانية</small></button>`).join('')}</div>
    <button class="btn wide" data-mk="1" style="margin-top:14px">اعمل الغرفة</button>`;
  sheet(draw(), { cls: 'compact', onClick: e => {
    const pv = e.target.closest('[data-pv]'); if (pv) { pub = pv.dataset.pv === '1'; $('#sheetPanel').innerHTML = draw(); return; }
    const cm = e.target.closest('[data-cm]'); if (cm) { mode = cm.dataset.cm; $('#sheetPanel').innerHTML = draw(); return; }
    const rs = e.target.closest('[data-rs]'); if (rs) { spd = rs.dataset.rs; $('#sheetPanel').innerHTML = draw(); return; }
    if (e.target.closest('[data-mk]')) { closeSheet(); onlineGo(() => Online.createRoom({ mode, pub, spd })); }
  } });
}
function joinSheet() {
  sheet(`<h2>انضمام بكود</h2><div class="field"><label for="jc">كود الغرفة</label><input id="jc" class="ltr code-in" maxlength="5" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="K7Q2M"></div><button class="btn wide" data-jn="1">ادخل</button>`,
    { cls: 'compact', onClick: e => { if (!e.target.closest('[data-jn]')) return; const c = $('#jc').value.trim(); if (c.length < 5) return toast('الكود 5 حروف'); closeSheet(); onlineGo(() => Online.joinRoom(c)); } });
  setTimeout(() => $('#jc')?.focus(), 250);
}
// الدعوات: بتوصل عالجرس وفيها "انضم"
let invOff = null;
async function watchInvites() {
  if (invOff) { invOff(); invOff = null; }
  if (!C.social() || !await Online.ready()) return;
  const me = C.user().uid, seen = new Set();
  invOff = N.on(`inv/${me}`, v => {
    for (const [rid, x] of Object.entries(v || {})) {
      if (!x || seen.has(rid + x.at)) continue; seen.add(rid + x.at);
      if (N.now() - x.at > 30 * 60000) { N.remove(`inv/${me}/${rid}`); continue; }
      const md = MODES.find(m => m.id === x.m);
      S.addNote('invite', `${x.n || 'صديقك'} عزمك على ${md ? md.name : 'لعبة'}`, { rid }); S.save(false); updBell(); sfx('chime');
      if (!Online.active()) toast(`<b>${esc(x.n || 'صديقك')} عزمك على ${md ? md.name : 'لعبة'}</b> <button class="link" data-jinv="${rid}">انضم</button>`, 8000);
    }
  });
}
async function joinInvite(rid) {
  try { await N.remove(`inv/${C.user().uid}/${rid}`); } catch (e) { }
  onlineGo(() => Online.joinRoom(rid));
}
function setupSheet() {
  sheet(`<h2>ضد البوتات</h2><h3 class="sh2">نوع اللعبة</h3>
    <div class="mgrid">${MODES.map(m => `<button class="mg" data-mode="${m.id}" aria-pressed="${P().cfg.mode === m.id}"><i class="${m.su === '♥' || m.su === '♦' ? 'r' : ''}">${m.su}</i><b>${m.name}</b><span>${m.team ? 'إنت وشريكك' : 'كل واحد لحاله'}</span></button>`).join('')}</div>
    <h3 class="sh2">الطاولة <span class="note">${TABLES.filter(S.unlocked).length} من 8 مفتوحة</span></h3>${tablesStrip()}
    <button class="btn wide" data-go="start">${ic('play')} ابدأ</button>`, { cls: 'compact', onClick: e => {
      const md = e.target.closest('[data-mode]'); if (md) { P().cfg.mode = md.dataset.mode; S.save(); $$('#sheetPanel [data-mode]').forEach(b => b.setAttribute('aria-pressed', b === md)); buzz(5); return; }
      const tb = e.target.closest('[data-table]'); if (tb) return pickTable(tb);
      if (e.target.closest('[data-go="start"]')) { closeSheet(); Game.clearSnap(); Game.start(P().cfg.mode); }
    }, onClose: () => { if (curView === 'play') renderPlay(); } });
}
function tablesStrip(cls = 'tables') {
  return `<div class="${cls}">${TABLES.map(t => { const ok = S.unlocked(t); return `<button class="tt ${ok ? '' : 'lock'}" data-table="${t.id}" aria-pressed="${P().cfg.table === t.id}"><span class="th"><img src="t-${t.id}.jpg" alt="" loading="lazy">${ok ? '' : `<em>${ic('lock')}م${t.lv}</em>`}</span><span class="tn">${t.name}</span></button>`; }).join('')}</div>`;
}
function pickTable(tb) {
  const T = TABLES.find(x => x.id === tb.dataset.table);
  if (!S.unlocked(T)) { buzz(20); return toast(`<b>${T.name}</b> بتنفتح بالمستوى ${T.lv}`); }
  P().cfg.table = T.id; S.save(); buzz(5); $$('[data-table]').forEach(b => b.setAttribute('aria-pressed', b.dataset.table === T.id));
}

/* ================= تعلّم ================= */
let learnTab = null; const drillState = {};
function renderLearn() {
  const done = Object.keys(P().done).length, solved = Object.keys(P().drills).length, di = dailyIdx(), dd = P().daily[S.today()];
  if (learnTab === 'lessons') return renderLessons();
  if (learnTab === 'drills') return renderDrills();
  $('#v-learn').innerHTML = `
    <div class="card2"><b>مسارك</b><div class="xp"><i style="width:${Math.round(done / NL * 100)}%"></i></div><span class="note">خلصت ${done} من ${NL} درس · حلّيت ${solved} من ${DRILLS.length} تمارين</span></div>
    <div class="list">${item('book', 'الدروس', `${LESSONS.length} مراحل من القواعد للغة الشراكة`, 'data-l="lessons"', `<span class="pg">${done}/${NL}</span>`)}${item('cards', 'تمارين المواقف', 'اختار الورقة الصح بموقف حقيقي', 'data-l="drills"', `<span class="pg">${solved}/${DRILLS.length}</span>`)}${item('bulb', 'العب مع المدرب <span class="tag2">للمبتدئين</span>', 'تلميحات وشرح لكل حركة، ومراجعة بعد كل تسماية', 'data-l="coach"')}</div>
    <div class="card2" id="daily"><div class="sec" style="margin:0"><b>تحدي اليوم</b><span class="link">${dd ? '✓ خلصته' : '+50 خبرة'}</span></div>${drillHTML(di, true)}</div>`;
}
function renderLessons() {
  $('#v-learn').innerHTML = `<h2>الدروس</h2>` + LESSONS.map((L, i) => `<div class="card2"><h3>${L.n}</h3>${L.ls.map(([t, pts], j) => { const k = i + '-' + j, ok = P().done[k];
    return `<details class="lsn"><summary>${t}${ok ? ' <span class="ok">✓</span>' : ''}</summary><ul>${pts.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${ok ? '' : `<button class="btn ghost" data-lesson="${k}">خلصت الدرس (+20 خبرة)</button>`}</details>`; }).join('')}</div>`).join('');
}
function renderDrills() {
  $('#v-learn').innerHTML = `<h2>تمارين المواقف</h2><p class="muted">كل تمرين بتحلّه أول مرة بيعطيك 25 خبرة.</p>` + DRILLS.map((_, i) => `<div class="card2">${drillHTML(i)}</div>`).join('');
}
const PC = t => t.split(' ').map(x => { const s = '♠♥♣♦'.indexOf(x.slice(-1)), k = x.slice(0, -1); return E.cid(s, { A: 14, K: 13, Q: 12, J: 11 }[k] || +k); });
const dailyIdx = () => Math.floor(Date.now() / 864e5) % DRILLS.length;
function staticBoard(bd) {
  return `<div class="board">${[1, 0, 3, 2].map(s => { const b = bd[s]; let h = ''; if (!b) h = `<span class="slot ${s % 2 ? 'red' : ''}">${E.SU[s]}</span>`; else for (let r = b[0]; r <= b[1]; r++) h += cardHTML(E.cid(s, r)); return `<div class="brow">${h}</div>`; }).join('')}</div>`;
}
function drillHTML(i, daily) {
  const d = DRILLS[i], h = PC(d.hand), st = drillState[i];
  return `<div class="drill">${daily ? `<b>${d.t}</b>` : `<div class="sec" style="margin:0"><h3 style="margin:0">${d.t}</h3>${P().drills[i] ? '<span class="link">✓ محلول</span>' : ''}</div>`}
    <div class="note">${d.k}</div><p>${esc(d.sit)}</p>
    ${d.on && d.on.length ? `<div class="on">${d.on.map(([c]) => cardHTML(PC(c)[0])).join('')}</div>` : ''}
    ${d.board ? `<div class="dboard">${staticBoard(d.board)}</div>` : ''}
    <div class="dh">${h.map(c => d.opts ? cardHTML(c, '', 'style="--w:46px"') : `<button class="${st && st.pick === c ? 'pick' : ''}" data-d="${i}" data-c="${c}" ${daily ? 'data-daily="1"' : ''}>${cardHTML(c)}</button>`).join('')}</div>
    ${d.opts ? `<div class="seg">${d.opts.map((o, j) => `<button data-d="${i}" data-o="${j}" ${daily ? 'data-daily="1"' : ''} aria-pressed="${!!st && st.pick === j}">${o}</button>`).join('')}</div>` : ''}
    ${st ? `<div class="fb ${st.ok ? 'great' : 'bad'}"><b>${st.ok ? 'صح!' : 'مو الأحسن، جرّب مرة تانية'}</b><p>${st.ok ? esc(d.ex) : 'فكّر: أي ورقة ما رح تاكل فيها، أو بتخلّصك من خطر؟'}</p></div>` : ''}</div>`;
}

/* ================= الأصدقاء ================= */
let SOC = null, findRes = undefined, hbT = 0; const PROF = new Map(), WHERE = {}, whereSubs = new Map();
// وين صاحبك: بأي غرفة عم يلعب هلق
async function watchWhere(list) {
  if (!await Online.ready()) return;
  const want = new Set(list.map(f => f.uid));
  for (const [u, off] of whereSubs) if (!want.has(u)) { off(); whereSubs.delete(u); delete WHERE[u]; }
  for (const u of want) if (!whereSubs.has(u)) whereSubs.set(u, N.on('where/' + u, v => { if (v && v.rid) WHERE[u] = v; else delete WHERE[u]; if (curView === 'home' || curView === 'friends') rerender(); }));
}
const SEEN_KEY = 'alshilla.soc.seen';
function startSocial() {
  clearInterval(hbT); SOC = null; if (invOff) { invOff(); invOff = null; }
  if (!C.social()) { C.stopSocial(); if (curView === 'friends') renderFriends(); return; }
  S.flush(); C.heartbeat(); hbT = setInterval(() => { if (document.visibilityState === 'visible') C.heartbeat(); }, 60000);
  let first = true;
  C.watchSocial(async st => {
    if (!st) { SOC = null; return; }
    const ids = [...new Set([...st.inc, ...st.out, ...st.fr, ...st.bl].map(x => x.uid))];
    await Promise.all(ids.map(async u => { try { PROF.set(u, await C.profile(u)); } catch (e) { } }));
    // تنبيهات: طلب جديد، أو صديق جديد
    let seen = {}; try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}'); } catch (e) { }
    for (const r of st.inc) if (!seen['i' + r.uid + r.at]) { seen['i' + r.uid + r.at] = 1; if (!first || Date.now() - r.at < 864e5) { S.addNote('friend', `${uname(r.uid)} بعتلك طلب صداقة`); if (!first) sfx('pop'); } }
    for (const f of st.fr) if (!seen['f' + f.uid]) { seen['f' + f.uid] = 1; if (!first) S.addNote('accept', `صرت صديق مع ${uname(f.uid)}`); }
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch (e) { }
    first = false; SOC = st; S.save(false); updBell(); watchWhere(st.fr);
    if (curView === 'home' && !sheetOpen()) renderHome();
    if (!invOff) watchInvites();
    if (curView === 'friends' && !sheetOpen() && document.activeElement?.id !== 'fq') renderFriends();
  });
}
const uname = uid => { const p = PROF.get(uid); return p ? '@' + p.username : 'لاعب'; };
const online = p => p && Date.now() - (p.seen || 0) < 150000;
function seenText(p) { if (!p) return ''; if (online(p)) return '<span class="on-t">متصل هلق</span>'; const m = Math.round((Date.now() - (p.seen || 0)) / 6e4); return 'آخر ظهور ' + (m < 60 ? `من ${m} دقيقة` : m < 1440 ? `من ${Math.round(m / 60)} ساعة` : `من ${Math.round(m / 1440)} يوم`); }
function personRow(uid, end, sub) {
  const p = PROF.get(uid); if (!p) return '';
  return `<div class="pr" data-who="${uid}"><span class="avw">${avatarHTML(p.avatar, (p.name || p.username || 'أ')[0])}${online(p) ? '<i class="dot"></i>' : ''}</span><span class="tx"><b>${esc(p.name || p.username)} ${p.flag ? flagHTML(p.flag) : ''}</b><small>${sub ?? '<bdi dir="ltr">@' + esc(p.username) + '</bdi> · مستوى ' + (p.lv || 1)}</small></span>${end || ''}</div>`;
}
function renderFriends() {
  const u = C.user(), needAcc = cloudState === 'on' && (!u || u.anon), needUn = !needAcc && !P().username;
  if (cloudState !== 'on' || needAcc || needUn) {
    const cta = cloudState !== 'on' ? '' : needAcc ? `<button class="btn" data-acc="register">اعمل حساب</button>` : `<button class="btn" data-a="edit">اختار اسم مستخدم</button>`;
    $('#v-friends').innerHTML = empty('users', 'ضيف أصحابك', cloudState !== 'on' ? 'الأصدقاء بدهم نت. اتصل وارجع.' : needAcc ? 'لتضيف أصحابك وتلاقيهم، لازم يكون عندك حساب.' : 'اختار اسم مستخدم إنجليزي، وأصحابك بيلاقوك فيه.', cta);
    return;
  }
  const st = SOC;
  const res = findRes === undefined ? '' : findRes === null ? '<p class="note fr-r">ما لقينا حدا بهالاسم.</p>' : `<div class="list fr-r">${resultRow(findRes)}</div>`;
  $('#v-friends').innerHTML = `
    <form class="search" id="fsearch">${ic('users')}<input id="fq" class="ltr" placeholder="ابحث باسم المستخدم…" autocapitalize="none" autocomplete="off" spellcheck="false" enterkeyhint="search"><button class="btn sm2">بحث</button></form>${res}
    ${!st ? '<p class="note">عم نحمّل…</p>' : `
    ${st.inc.length ? `<h2 class="sh">طلبات صداقة <span class="badge2">${st.inc.length}</span></h2><div class="list">${st.inc.map(r => personRow(r.uid, `<button class="btn sm2" data-fr="accept" data-u="${r.uid}">قبول</button><button class="ib xs" data-fr="decline" data-u="${r.uid}" aria-label="رفض">${ic('x')}</button>`)).join('')}</div>` : ''}
    <h2 class="sh">أصدقائي <span class="note">${st.fr.length ? `${st.fr.filter(f => online(PROF.get(f.uid))).length} متصلين` : ''}</span></h2>
    ${st.fr.length ? `<div class="list">${st.fr.slice().sort((x, y) => (!!WHERE[y.uid] - !!WHERE[x.uid]) || (PROF.get(y.uid)?.seen || 0) - (PROF.get(x.uid)?.seen || 0)).map(f => WHERE[f.uid] ? personRow(f.uid, `<button class="btn sm2" data-jw="${esc(WHERE[f.uid].rid)}">ادخل</button><button class="btn ghost sm2" data-ww="${esc(WHERE[f.uid].rid)}">تفرّج</button>`, `<span class="on-t">${ic('cards', 'xs')} عم يلعب هلق</span>`) : personRow(f.uid, ic('chev', 'go'), seenText(PROF.get(f.uid)))).join('')}</div>`
      : empty('users', 'لسا ما عندك أصدقاء', 'ابحث عن أصحابك باسم المستخدم فوق، وابعتلهم طلب. واسمك إنت: <b class="ltr-in">@' + esc(P().username) + '</b>')}
    ${st.out.length ? `<h2 class="sh">طلبات بعتها</h2><div class="list">${st.out.map(r => personRow(r.uid, `<button class="btn ghost sm2" data-fr="cancel" data-u="${r.uid}">إلغاء</button>`, 'ناطرين ردّه')).join('')}</div>` : ''}`}`;
}
function rel(uid) {
  const st = SOC || { inc: [], out: [], fr: [], bl: [] };
  return uid === C.user()?.uid ? 'me' : st.fr.some(x => x.uid === uid) ? 'friend' : st.inc.some(x => x.uid === uid) ? 'inc' : st.out.some(x => x.uid === uid) ? 'out' : st.bl.some(x => x.uid === uid) ? 'blocked' : 'none';
}
function resultRow(p) {
  PROF.set(p.uid, p);
  const r = rel(p.uid), end = { me: '<span class="note">هاد إنت 😄</span>', friend: '<span class="note">صديقك ✓</span>', inc: `<button class="btn sm2" data-fr="accept" data-u="${p.uid}">قبول</button>`, out: '<span class="note">انبعت الطلب</span>', blocked: '<span class="note">محظور</span>', none: `<button class="btn sm2" data-fr="add" data-u="${p.uid}">أضف</button>` }[r];
  return personRow(p.uid, end);
}
// كرت اللاعب
function playerCard(uid) {
  const p = PROF.get(uid); if (!p) return;
  const r = rel(uid), tt = TITLE_DEFS.filter(d => (p.tt || {})[d.id]).sort((a, b) => p.tt[b.id] - p.tt[a.id]);
  const main = r === 'friend' ? `<button class="btn ghost" data-pc="unfriend">حذف من الأصدقاء</button>` : r === 'inc' ? `<button class="btn" data-pc="accept">قبول الطلب</button>` : r === 'out' ? `<button class="btn ghost" data-pc="cancel">إلغاء الطلب</button>` : r === 'blocked' ? `<button class="btn ghost" data-pc="unblock">فك الحظر</button>` : r === 'none' ? `<button class="btn" data-pc="add">أضف صديق</button>` : '';
  sheet(`<div class="pcard">${avatarHTML(p.avatar, (p.name || p.username || 'أ')[0], 'lg')}<h2>${esc(p.name || p.username)} ${p.flag ? flagHTML(p.flag) : ''}</h2><span class="un">@${esc(p.username)}</span>
    <div class="pmeta"><span class="lv">مستوى ${p.lv || 1}</span>${seenText(p) ? `<span class="note">${seenText(p)}</span>` : ''}</div>
    ${tt.length ? `<div class="ptt">${tt.map(d => `<span class="t${p.tt[d.id]}"><i>${d.ic}</i>${d.name}</span>`).join('')}</div>` : '<p class="note">لسا ما عنده ألقاب</p>'}
    ${WHERE[uid] && r === 'friend' ? `<div class="row"><button class="btn" data-jw="${esc(WHERE[uid].rid)}">ادخل لعنده</button><button class="btn ghost" data-ww="${esc(WHERE[uid].rid)}">تفرّج عليه</button></div>` : ''}
    ${r !== 'me' ? `<div class="row">${main}</div><div class="row"><button class="btn ghost" data-pc="block" ${r === 'blocked' ? 'hidden' : ''}>حظر</button><button class="btn ghost" data-pc="report">إبلاغ</button></div>` : ''}</div>`,
    { cls: 'compact', onClick: async e => {
      const jw = e.target.closest('[data-jw],[data-ww]'); if (jw) { closeSheet(); return jw.dataset.jw ? onlineGo(() => Online.joinRoom(jw.dataset.jw)) : onlineGo(() => Online.watchRoom(jw.dataset.ww)); }
      const b = e.target.closest('[data-pc]'); if (!b) return; const k = b.dataset.pc; b.disabled = true;
      try {
        if (k === 'add') { await C.sendReq(uid); toast('<b>انبعت الطلب</b>'); }
        if (k === 'accept') { await C.acceptReq(uid); toast(`<b>صرتو أصدقاء!</b>`); }
        if (k === 'cancel') await C.dropReq(C.user().uid, uid);
        if (k === 'unfriend') { await C.unfriend(uid); toast('انحذف من أصدقائك'); }
        if (k === 'unblock') { await C.unblock(uid); toast('انفك الحظر'); }
        if (k === 'block') return confirmBlock(uid);
        if (k === 'report') return reportSheet(uid);
        closeSheet(); findRes = undefined; renderFriends();
      } catch (err) { b.disabled = false; toast(C.errMsg(err)); }
    } });
}
function confirmBlock(uid) {
  sheet(`<h2>بدك تحظر ${esc(uname(uid))}؟</h2><p class="note">ما عاد يقدر يبعتلك طلبات أو دعوات، وبينحذف من أصدقائك.</p><div class="row"><button class="btn danger" data-y="1">حظر</button><button class="btn ghost" data-n="1">رجوع</button></div>`,
    { cls: 'compact', onClick: async e => {
      if (e.target.closest('[data-n]')) return closeSheet();
      if (!e.target.closest('[data-y]')) return;
      try { await C.block(uid); closeSheet(); toast('<b>انحظر</b>'); findRes = undefined; renderFriends(); } catch (err) { toast(C.errMsg(err)); }
    } });
}
function reportSheet(uid) {
  const R = ['اسم أو صورة مسيئة', 'كلام مسيء', 'غش', 'إزعاج', 'شي تاني'];
  sheet(`<h2>إبلاغ عن ${esc(uname(uid))}</h2><p class="note">شو المشكلة؟</p><div class="menu">${R.map(r => `<button data-r="${esc(r)}">${r}</button>`).join('')}</div>`,
    { cls: 'compact', onClick: async e => {
      const b = e.target.closest('[data-r]'); if (!b) return;
      try { await C.report(uid, b.dataset.r); closeSheet(); toast('<b>وصلنا البلاغ، شكراً</b>'); } catch (err) { toast(C.errMsg(err)); }
    } });
}
function blockedSheet() {
  const L = (SOC?.bl || []);
  sheet(`<h2>المحظورين</h2>${L.length ? `<div class="list">${L.map(b => personRow(b.uid, `<button class="btn ghost sm2" data-ub="${b.uid}">فك الحظر</button>`)).join('')}</div>` : '<p class="note">ما في حدا محظور.</p>'}`,
    { cls: 'compact', onClick: async e => { const b = e.target.closest('[data-ub]'); if (!b) return; try { await C.unblock(b.dataset.ub); closeSheet(); toast('انفك الحظر'); } catch (err) { toast(C.errMsg(err)); } } });
}
async function friendAction(k, uid, btn) {
  if (btn) btn.disabled = true;
  try {
    if (k === 'add') { await C.sendReq(uid); toast('<b>انبعت الطلب</b>'); }
    if (k === 'accept') { await C.acceptReq(uid); toast('<b>صرتو أصدقاء!</b>'); sfx('chime'); }
    if (k === 'decline') await C.dropReq(uid, C.user().uid);
    if (k === 'cancel') await C.dropReq(C.user().uid, uid);
    findRes = undefined; renderFriends();
  } catch (err) { if (btn) btn.disabled = false; toast(C.errMsg(err)); }
}
document.addEventListener('submit', async e => {
  if (e.target.id !== 'fsearch') return; e.preventDefault();
  const q = $('#fq').value; if (!q.trim()) return;
  const b = e.target.querySelector('button'); b.disabled = true;
  try { findRes = await C.findUser(q); } catch (err) { findRes = null; }
  renderFriends(); $('#fq').value = q;
});

/* ================= ملفي ================= */
function renderProfile() {
  const s = P().stats, u = C.user(), T = S.titles(), wr = s.games ? Math.round(s.wins / s.games * 100) + '%' : '—';
  const acct = cloudState === 'loading' ? '<p class="note">عم نتصل بالحفظ السحابي…</p>'
    : cloudState === 'off' ? '<p class="note">الحفظ السحابي مو متاح هلق. تقدّمك محفوظ على هالجهاز، وبينرفع لحاله لما يرجع الاتصال.</p>'
    : u && !u.anon ? `<p class="note">مسجّل بـ <b class="ltr-in">${esc(u.email)}</b> · تقدّمك محفوظ وبينتقل معك لأي جهاز.</p><div class="row"><button class="btn ghost" data-acc="reset">تغيير كلمة السر</button><button class="btn ghost" data-acc="logout">تسجيل الخروج</button></div>`
    : `<p><b>إنت عم تلعب كضيف.</b></p><p class="note">احفظ حسابك ببريد وكلمة سر لحتى ما يضيع تقدّمك إذا غيّرت جوالك.</p><div class="row"><button class="btn" data-acc="register">احفظ حسابي</button><button class="btn ghost" data-acc="login">عندي حساب</button></div>`;
  const sw = (k, label, sub = '') => `<div class="rowx"><span><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span><button class="sw" role="switch" data-sw="${k}" aria-checked="${!!P().cfg[k]}" aria-label="${label}"></button></div>`;
  $('#v-profile').innerHTML = `
    <div class="cd phead">${avatarHTML(P().avatar, (P().name || 'أ')[0], 'lg')}<div class="mt"><b class="nm">${meName()} ${P().flag ? flagHTML(P().flag) : ''}</b>${P().username ? `<span class="un">@${esc(P().username)}</span>` : '<span class="un muted">بدون اسم مستخدم</span>'}${xpBar()}</div><button class="ib" data-a="edit" aria-label="تعديل الملف"><svg class="ic" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg></button></div>
    <div class="stats"><div><b>${s.games}</b><span>لعبة</span></div><div><b>${s.wins}</b><span>فوز</span></div><div><b>${wr}</b><span>نسبة الفوز</span></div><div><b>${s.claims}</b><span>فرش</span></div><div><b>${s.trixFirst}</b><span>أول بالتركس</span></div><div><b>${P().xp}</b><span>خبرة</span></div></div>
    <button class="btn ghost wide" data-a="stats">${ic('chart')} إحصائياتي بالتفصيل</button>
    <h2 class="sh">أونلاين</h2>
    <div class="stats"><div><b>${P().ostats?.g || 0}</b><span>لعبة</span></div><div><b>${P().ostats?.w || 0}</b><span>فوز</span></div><div><b>${P().best ? '#' + P().best : '—'}</b><span>أحسن مركز</span></div></div>
    <h2 class="sh">ألقابي <span class="note">${T.filter(t => t.tier).length} من ${T.length}</span></h2>
    <div class="titles">${T.map(t => { const nx = t.t[t.tier], prev = t.tier ? t.t[t.tier - 1] : 0, pc = nx ? Math.min(100, Math.round((t.val - prev) / (nx - prev) * 100)) : 100;
      return `<div class="tl t${t.tier}"><span class="md">${t.ic}</span><div class="tx"><b>${t.name}${t.tier ? `<em>${TIERS[t.tier - 1]}</em>` : ''}</b><small>${t.d}</small><span class="xp"><i style="width:${pc}%"></i></span><small class="num">${nx ? `${t.val.toLocaleString('en')} / ${nx.toLocaleString('en')}` : 'ذهبي مكتمل ✓'}</small></div></div>`; }).join('')}</div>
    <h2 class="sh">إطار صورتك <span class="note">بينفتح مع الألقاب</span></h2>
    ${framesRow()}
    <h2 class="sh">شكل الطاولة <span class="note">${TABLES.filter(S.unlocked).length} من 8</span></h2>
    ${tablesStrip('tgrid')}
    <h2 class="sh">الحساب</h2>
    <div class="cd acct">${acct}</div>
    <h2 class="sh">الإعدادات</h2>
    <div class="cd grp"><h4>الصوت والاهتزاز</h4>${soundRows()}${sw('haptic', 'الاهتزاز')}</div>
    <div class="cd grp"><h4>اللعب</h4>${csRow()}${sw('tap2', 'تأكيد قبل الرمي', 'ضغطة بترفع الورقة والتانية بترميها. ودايماً فيك تسحبها لفوق')}${sw('motion', 'الحركة والمؤثرات')}${speedRow()}</div>
    <div class="cd grp">${C.social() ? `<button class="rowx" data-a="blocked"><b>المحظورين</b>${ic('chev', 'go')}</button>` : ''}<button class="rowx" data-a="rules"><b>القوانين</b>${ic('chev', 'go')}</button><button class="rowx" data-a="privacy"><b>سياسة الخصوصية</b>${ic('chev', 'go')}</button>${cloudState === 'on' ? `<button class="rowx danger" data-acc="delete"><b>حذف حسابي نهائياً</b>${ic('chev', 'go')}</button>` : ''}</div>`;
}
// شكل الكروت: كلاسيك أو فخم
const csRow = () => `<div class="rowx csrow"><b>شكل الكروت</b><div class="cs-opts">${[['classic', 'كلاسيك'], ['lux', 'فخم']].map(([k, t]) => `<button class="cs-o ${k}" data-cs="${k}" aria-pressed="${(P().cfg.cs || 'classic') === k}"><span class="cs-prev">${cardHTML(51 - 1)}</span><small>${t}</small></button>`).join('')}</div></div>`;
const speedRow = () => `<div class="rowx"><b>سرعة البوتات</b><div class="seg">${[['slow', 'هادية'], ['normal', 'عادية'], ['fast', 'سريعة']].map(([v, l]) => `<button data-speed="${v}" aria-pressed="${P().cfg.speed === v}">${l}</button>`).join('')}</div></div>`;
// الصوت: المؤثرات لحال والموسيقى لحال، وكل وحدة إلها مستوى
const soundRows = () => [['sound', 'svol', 'المؤثرات'], ['music', 'mvol', 'الموسيقى']].map(([k, v, l]) => `<div class="rowx vol"><b>${l}</b><input type="range" min="0" max="100" step="5" value="${P().cfg[v] ?? (v === 'svol' ? 80 : 35)}" data-vol="${v}" aria-label="مستوى ${l}" ${P().cfg[k] ? '' : 'disabled'}><button class="sw" role="switch" data-sw="${k}" aria-checked="${!!P().cfg[k]}" aria-label="${l}"></button></div>`).join('');
const framesRow = () => { const n = S.tierSum(); return `<div class="frames">${FRAMES.map(f => { const ok = n >= f.need; return `<button class="fo ${ok ? '' : 'lock'}" data-frame="${f.id}" aria-pressed="${(P().cfg.frame || '') === f.id}">${avatarHTML(P().avatar, (P().name || 'أ')[0], 'md ' + S.frCls(f.id))}<small>${f.name}</small>${ok ? '' : `<em>${ic('lock')}${f.need} درجات</em>`}</button>`; }).join('')}</div>`; };
function settingsHTML() {
  const sw = (k, label) => `<div class="rowx"><b>${label}</b><button class="sw" role="switch" data-sw="${k}" aria-checked="${!!P().cfg[k]}" aria-label="${label}"></button></div>`;
  return csRow() + soundRows() + sw('haptic', 'الاهتزاز') + sw('tap2', 'تأكيد قبل الرمي') + sw('motion', 'الحركة والمؤثرات') + speedRow();
}

/* ================= التنبيهات ================= */
const NIC = { level: 'star', table: 'table', title: 'crown', daily: 'star', friend: 'users', accept: 'users', invite: 'play' };
function ago(t) { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'هلق' : m < 60 ? `من ${m} دقيقة` : m < 1440 ? `من ${Math.round(m / 60)} ساعة` : `من ${Math.round(m / 1440)} يوم`; }
function showNotes() {
  const N = P().notes || [];
  sheet(`<h2>التنبيهات</h2>${N.length ? `<div class="notes">${N.map(n => `<button class="nt ${n.read ? '' : 'new'}" data-nk="${n.kind}" ${n.rid ? `data-rid="${n.rid}"` : ''}><span class="ii">${ic(NIC[n.kind] || 'bell')}</span><span class="tx"><b>${esc(n.text)}</b><small>${ago(n.at)}</small></span></button>`).join('')}</div>`
    : empty('bell', 'ما في تنبيهات', 'هون رح يوصلك كل شي جديد: طلبات الصداقة، الدعوات، الألقاب والمستويات.')}`, { cls: 'compact', onClick: e => {
      const n = e.target.closest('[data-nk]'); if (!n) return; closeSheet();
      if (n.dataset.nk === 'invite' && n.dataset.rid) return joinInvite(n.dataset.rid);
      const k = n.dataset.nk; location.hash = k === 'daily' ? '#learn' : k === 'table' ? '#play' : k === 'friend' || k === 'accept' ? '#friends' : '#profile';
    } });
  S.markRead(); updBell();
}

/* ---------- تعديل الملف ---------- */
function editProfile() {
  let flag = P().flag, avatar = P().avatar;
  const pn = sheet(`<h2>تعديل الملف</h2>
    <div class="avedit"><span id="avprev">${avatarHTML(avatar, (P().name || 'أ')[0], 'lg')}</span><div><label class="btn ghost" style="min-height:40px">تغيير الصورة<input type="file" accept="image/*" id="avfile" hidden></label>${avatar ? '<button class="link" data-rmav="1" style="display:block;margin-top:8px">إزالة الصورة</button>' : ''}</div></div>
    <div class="field"><label for="fname">الاسم</label><input id="fname" maxlength="20" value="${esc(P().name)}" placeholder="مثلاً: أبو علي"><span class="hint">بيطلع عالطاولة. من حرف لـ 20 حرف.</span></div>
    <div class="field"><label for="fuser">اسم المستخدم</label><input id="fuser" class="ltr" maxlength="15" value="${esc(P().username)}" placeholder="abu_ali" autocapitalize="none" autocomplete="off" spellcheck="false"><span class="hint">حروف إنجليزي وأرقام و _ بس، بيبلش بحرف، من 2 لـ 15. فيه بيلاقوك أصحابك.${cloudState === 'on' ? '' : ' بدك تكون متصل.'}</span><span class="err" id="uerr"></span></div>
    <div class="field"><label>العلم</label><div class="flags">${FLAGS.map(([cc, n]) => `<button data-flag="${cc}" aria-pressed="${flag === cc}">${flagHTML(cc)}<span>${n}</span></button>`).join('')}</div></div>
    <button class="btn wide" data-save="1">حفظ</button>`, { cls: 'compact', onClick: async e => {
      const f = e.target.closest('[data-flag]');
      if (f) { flag = f.dataset.flag; $$('#sheetPanel [data-flag]').forEach(b => b.setAttribute('aria-pressed', b === f)); return; }
      if (e.target.closest('[data-rmav]')) { avatar = ''; $('#avprev').innerHTML = avatarHTML('', (P().name || 'أ')[0], 'lg'); return; }
      if (!e.target.closest('[data-save]')) return;
      const name = $('#fname').value.trim().replace(/\s+/g, ' '), un = $('#fuser').value.trim().toLowerCase();
      const bad = w => BANNED.some(b => w.toLowerCase().includes(b));
      if (name && bad(name)) return toast('الاسم فيه كلمة مو مسموحة');
      if (un && un !== P().username) {
        if (!/^[a-z][a-z0-9_]{1,14}$/.test(un)) { $('#uerr').textContent = 'اسم المستخدم مو صالح.'; return; }
        if (bad(un)) { $('#uerr').textContent = 'اسم المستخدم مو مسموح.'; return; }
        if (cloudState !== 'on') { $('#uerr').textContent = 'لازم تكون متصل لتحجز اسم المستخدم.'; return; }
        const btn = e.target.closest('[data-save]'); btn.disabled = true;
        try { await S.flush(); await C.setUsername(un, P().username); P().username = un; }
        catch (err) { btn.disabled = false; $('#uerr').textContent = C.errMsg(err); return; }
      }
      P().name = name; P().flag = flag; P().avatar = avatar; P().cfg.idAt = Date.now(); S.save(); S.flush(); closeSheet(); rerender(); toast('<b>انحفظ ملفك</b>');
    } });
  pn.querySelector('#avfile').addEventListener('change', async ev => {
    const f = ev.target.files[0]; if (!f) return;
    try { avatar = await shrinkImage(f); $('#avprev').innerHTML = avatarHTML(avatar, '', 'lg'); } catch (e) { toast('ما قدرنا نقرأ الصورة'); }
  });
}
function shrinkImage(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(img.width, img.height), cv = document.createElement('canvas'); cv.width = cv.height = 160;
      cv.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 160, 160); URL.revokeObjectURL(url);
      let q = .82, out = cv.toDataURL('image/jpeg', q); while (out.length > 40000 && q > .4) { q -= .1; out = cv.toDataURL('image/jpeg', q); } res(out); };
    img.onerror = rej; img.src = url;
  });
}

/* ---------- الحساب ---------- */
function authForm(kind) {
  const reg = kind === 'register';
  sheet(`<h2>${reg ? 'احفظ حسابك' : 'تسجيل الدخول'}</h2>
    ${reg ? '<p class="note">كل تقدّمك هلق رح ينحفظ بهالحساب.</p>' : '<p class="note">تقدّمك كضيف على هالجهاز رح يتبدّل بتقدّم حسابك.</p>'}
    <div class="field"><label for="aem">البريد الإلكتروني</label><input id="aem" type="email" class="ltr" autocomplete="email" inputmode="email"></div>
    <div class="field"><label for="apw">كلمة السر</label><input id="apw" type="password" class="ltr" autocomplete="${reg ? 'new-password' : 'current-password'}"><span class="hint">${reg ? '6 أحرف عالأقل' : ''}</span></div>
    ${reg ? '<div class="field"><label for="apw2">أكّد كلمة السر</label><input id="apw2" type="password" class="ltr" autocomplete="new-password"></div>' : ''}
    <span class="err" id="aerr" style="color:#FF9A90"></span>
    <button class="btn wide" data-go="1">${reg ? 'حفظ الحساب' : 'دخول'}</button>
    ${reg ? '' : '<button class="link" data-forgot="1" style="margin-top:12px">نسيت كلمة السر؟</button>'}`, { cls: 'compact', onClick: async e => {
      const em = $('#aem').value.trim(), pw = $('#apw').value;
      if (e.target.closest('[data-forgot]')) { if (!em) return ($('#aerr').textContent = 'اكتب بريدك أول.'); try { await C.reset(em); toast('<b>بعتنالك رابط تغيير كلمة السر على بريدك</b>'); } catch (err) { $('#aerr').textContent = C.errMsg(err); } return; }
      if (!e.target.closest('[data-go]')) return;
      if (reg && pw !== $('#apw2').value) return ($('#aerr').textContent = 'كلمتين السر مو متطابقين.');
      const btn = e.target.closest('[data-go]'); btn.disabled = true;
      try {
        if (reg) { await C.register(em, pw); await S.flush(); toast('<b>انحفظ حسابك!</b> تقدّمك صار بأمان.'); }
        else { await C.login(em, pw); S.resetLocal(); await S.syncFromCloud(); applyCfg(); toast('<b>أهلين، نوّرت!</b>'); }
        closeSheet(); rerender(); updBell();
      } catch (err) { btn.disabled = false; $('#aerr').textContent = C.errMsg(err); }
    } });
}
function deleteFlow() {
  const u = C.user(), needPw = u && !u.anon;
  sheet(`<h2>حذف الحساب نهائياً</h2><p>رح ينحذف كل شي: الاسم، والصورة، والمستوى، والألقاب، والأصدقاء. وما في رجعة.</p>
    ${needPw ? '<div class="field"><label for="dpw">كلمة السر للتأكيد</label><input id="dpw" type="password" class="ltr"></div>' : ''}
    <span class="err" id="derr" style="color:#FF9A90"></span>
    <div class="row"><button class="btn danger" data-del="1">احذف نهائياً</button><button class="btn ghost" data-x="1">إلغاء</button></div>`, { cls: 'compact', onClick: async e => {
      if (e.target.closest('[data-x]')) return closeSheet();
      if (!e.target.closest('[data-del]')) return;
      try { await C.deleteAccount(P().username, needPw ? $('#dpw').value : ''); Game.clearSnap(); localStorage.clear(); location.reload(); }
      catch (err) { $('#derr').textContent = C.errMsg(err); }
    } });
}
function showPrivacy() {
  sheet(`<div class="policy"><h2>سياسة الخصوصية</h2>
    <p><b>شو منحفظ:</b> اسمك واسم المستخدم والعلم والصورة اللي بتختارها، وتقدّمك باللعبة (المستوى، الإحصائيات، الألقاب، الإعدادات). وإذا حفظت حسابك منحفظ بريدك لتسجيل الدخول بس.</p>
    <p><b>مين بيشوف شو:</b> بريدك ما بيشوفه حدا أبداً. ملفك العام (الاسم، اسم المستخدم، العلم، الصورة، المستوى) بيشوفه اللاعبين التانيين لتقدروا تصيروا أصدقاء. باقي بياناتك إلك لحالك.</p>
    <p><b>وين بتنحفظ:</b> على جهازك، وبخدمة Firebase من Google إذا كان الحفظ السحابي متاح.</p>
    <p><b>لا إعلانات ولا بيع بيانات:</b> ما منشارك بياناتك مع أي جهة.</p>
    <p><b>الحظر والإبلاغ:</b> اللي بتحظره ما بيقدر يبعتلك طلب صداقة. والإبلاغ بيوصل لإدارة اللعبة بس.</p>
    <p><b>حذف بياناتك:</b> من «ملفي» ← «حذف حسابي نهائياً»، وبينمسح كل شي فوراً.</p></div>`, { cls: 'compact' });
}
function showRules() {
  sheet(`<div class="policy"><h2>القوانين</h2><ul>
    <li>4 لاعبين و52 ورقة، 13 لكل واحد. اللعب بيمشي: إنت، بعدين يمينك، بعدين مقابلك، بعدين يسارك.</li>
    <li>4 ممالك، وكل لاعب بيصير صاحب مملكة مرة. صاحب المملكة بيشوف إيده وبيختار تسماية ما لعبها، وهو بيبدأ.</li>
    <li><b>التركس العادي:</b> ملك الكبة ‎-75، البنات ‎-25 للبنت، الديناري ‎-10 للورقة، اللطوش ‎-15 للطشة، التركس ‎+200/‎+150/‎+100/‎+50.</li>
    <li><b>الكومبلكس:</b> تسمايتين بكل مملكة: الكومبلكس (كل العقوبات مع بعض) والتركس، وصاحب المملكة بيختار الترتيب.</li>
    <li><b>التدبيل:</b> صاحب الشايب أو البنت بيقدر يدبّلها قبل اللعب، فبتتضاعف عقوبتها على اللي بياكلها، وصاحب التدبيل بياخد نصها إذا أكلها غيره.</li>
    <li>لازم تلحق النقش، وأعلى ورقة من النقش المطلوب بتاكل. رمي الشايب اختياري.</li>
    <li><b>التركس:</b> الشب بيفتح النقش، وبعدين منبني لفوق لحد الآس ولتحت لحد الـ 2. الباس ممنوع طالما معك حركة.</li>
    <li><b>الجويزات:</b> بالشراكة، أول التركس بتنكشف ورق الـ 2 جنب أصحابها لتمشّوا بعض.</li>
    <li><b>الفرش:</b> لما تنحسم النتيجة مهما لعب الكل، بيطلع زر «افرش» وبيخلّص التسماية فوراً.</li>
    <li><b>يهودي:</b> كل واحد لحاله. <b>شراكة:</b> إنت ومقابلك فريق.</li></ul></div>`, { cls: 'compact' });
}
function onboarding(step = 0) {
  const S3 = [
    ['♠', 'أهلين بالشلّة', 'بيت التركس: العب تركس وكومبلكس، يهودي أو شراكة، ضد شخصيات عبقرية ما بترحم.'],
    ['♛', 'كل ما لعبت بتطلع', '30 مستوى و8 طاولات فاخرة بتنفتح كل ما تقدّمت، وألقاب بدرجات برونزي وفضي وذهبي.'],
    ['✦', 'تقدّمك محفوظ', 'بتبدأ كضيف دغري. ومن «ملفي» احفظ حسابك ببريد وكلمة سر لحتى ما يضيع تقدّمك أبداً.'],
  ];
  const [ic, t, d] = S3[step];
  sheet(`<div class="onb"><div class="big" style="color:var(--gold2)">${ic}</div><h2>${t}</h2><p class="muted">${d}</p><div class="dots">${S3.map((_, i) => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div>
    <button class="btn wide" data-n="1">${step < 2 ? 'التالي' : 'يلا نلعب'}</button></div>`, { dismiss: false, cls: 'compact', onClick: e => {
      if (!e.target.closest('[data-n]')) return;
      if (step < 2) onboarding(step + 1); else { P().cfg.onboard = true; S.save(); closeSheet(); }
    } });
}

/* ================= الأحداث ================= */
document.addEventListener('click', e => {
  unlockAudio();
  const t = e.target;
  // المباراة
  if (t.closest('#gpick')) return Pick.pickClick(e);
  if (Online.active() && !t.closest('#sheet')) {
    const oc = t.closest('#ghand .card'); if (oc) { if (!Online.justDragged()) Online.tapCard(+oc.dataset.c); return; }
    if (t.closest('#gmenu')) return Online.menu(`<div class="cd grp" style="margin-top:8px">${settingsHTML()}</div>`);
    if (t.closest('#gscorebtn')) return Online.scores();
    if (t.closest('#gclaim')) return Online.claim();
    if (t.closest('#greact')) return Online.reactions();
    const st = t.closest('[data-seat]'); if (st) return Online.seatTap(+st.dataset.seat);
    const ob = t.closest('[data-on]'); if (ob) return Online.barAction(ob.dataset.on, ob.dataset.s);
  }
  const hc = t.closest('#ghand .card'); if (hc) { if (!Game.justDragged()) Game.tapCard(+hc.dataset.c); return; }
  if (t.closest('#gmenu')) return Game.showMenu(`<div class="cd grp" style="margin-top:8px">${settingsHTML()}</div>`);
  if (t.closest('#gscorebtn')) return Game.showScores();
  if (t.closest('#gclaim')) return Game.humanClaim();
  if (t.closest('#ghint')) return Game.hint();
  if (t.closest('#greact') || t.closest('[data-seat]')) return Game.showReactions();
  // الإعدادات (في كل مكان)
  const sw = t.closest('[data-sw]'); if (sw) { const k = sw.dataset.sw; P().cfg[k] = !P().cfg[k]; sw.setAttribute('aria-checked', P().cfg[k]); const vr = sw.parentElement.querySelector('[data-vol]'); if (vr) vr.disabled = !P().cfg[k]; applyCfg(); S.save(); buzz(5); return; }
  const fo = t.closest('[data-frame]'); if (fo) { const f = FRAMES.find(x => x.id === fo.dataset.frame); if (!S.frameOk(f)) { buzz(20); return toast(`<b>إطار ${f.name}</b> بينفتح لما يصير مجموع درجات ألقابك ${f.need}`); } P().cfg.frame = f.id; S.save(); buzz(5); return rerender(); }
  const cs = t.closest('[data-cs]'); if (cs) { P().cfg.cs = cs.dataset.cs; applyCfg(); S.save(); $$('[data-cs]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cs === P().cfg.cs)); buzz(5); return; }
  const sp = t.closest('[data-speed]'); if (sp) { P().cfg.speed = sp.dataset.speed; $$('[data-speed]').forEach(b => b.setAttribute('aria-pressed', b === sp)); applyCfg(); S.save(); return; }
  if (sheetOpen() && t.closest('#sheet')) return;
  if (t.closest('#bell') || t.closest('[data-bellh]')) return showNotes();
  const ins = t.closest('[data-inst]'); if (ins) return install(ins.dataset.inst);
  const ro = t.closest('[data-resume-on]'); if (ro) return onlineGo(() => Online.joinRoom(ro.dataset.resumeOn));
  const jw = t.closest('[data-jw]'); if (jw) return onlineGo(() => Online.joinRoom(jw.dataset.jw));
  const ww = t.closest('[data-ww]'); if (ww) return onlineGo(() => Online.watchRoom(ww.dataset.ww));
  if (t.closest('[data-back]')) { if (learnTab) { learnTab = null; renderLearn(); return scrollTo(0, 0); } history.length > 1 ? history.back() : (location.hash = '#home'); return; }
  if (t.closest('#nav a')) buzz(5);
  // الصفحات
  const tb = t.closest('[data-table]'); if (tb) return pickTable(tb);
  const ji = t.closest('[data-jinv]'); if (ji) return joinInvite(ji.dataset.jinv);
  const fr = t.closest('[data-fr]'); if (fr) return friendAction(fr.dataset.fr, fr.dataset.u, fr);
  const on2 = t.closest('[data-on2]')?.dataset.on2;
  if (on2 === 'quick') return onlineGo(() => Online.quickPlay(P().cfg.mode));
  if (on2 === 'create') return onlineOk() && createSheet();
  if (on2 === 'join') return onlineOk() && joinSheet();
  const sit = t.closest('[data-sit]'); if (sit) return onlineGo(() => Online.joinRoom(sit.dataset.sit));
  const lb = t.closest('[data-lb]'); if (lb) { lbTab = lb.dataset.lb; lbData[lbTab] = null; return renderLb(); }
  const who = t.closest('[data-who]'); if (who) return playerCard(who.dataset.who);
  if (t.closest('[data-a="blocked"]')) return blockedSheet();
  const go = t.closest('[data-go]')?.dataset.go;
  if (go === 'learn') { location.hash = '#learn'; return; }
  if (go === 'daily') { location.hash = '#learn'; setTimeout(() => $('#daily')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120); return; }
  const a = t.closest('[data-a]')?.dataset.a;
  if (a === 'start') { Game.clearSnap(); return Game.start(P().cfg.mode); }
  if (a === 'setup') return setupSheet();
  if (a === 'daily') return daily();
  if (a === 'league') return league();
  if (a === 'stats') return statsSheet();
  if (a === 'resume') { if (Game.current()) { document.body.classList.add('ingame'); $('#game').hidden = false; Game.unpause(); Game.layoutHand(); } else Game.resume(); return; }
  if (a === 'edit') return editProfile();
  if (a === 'privacy') return showPrivacy();
  if (a === 'rules') return showRules();
  const acc = t.closest('[data-acc]')?.dataset.acc;
  if (acc === 'register' || acc === 'login') return authForm(acc);
  if (acc === 'logout') return sheet(`<h2>تسجيل الخروج؟</h2><p class="note">تقدّمك محفوظ بحسابك، وبتقدر ترجع تفوت أي وقت.</p><div class="row"><button class="btn" data-lo="1">خروج</button></div>`, { cls: 'compact', onClick: async ev => { if (!ev.target.closest('[data-lo]')) return; await S.flush(); await C.logout(); S.resetLocal(); closeSheet(); applyCfg(); rerender(); updBell(); } });
  if (acc === 'reset') { C.reset(C.user().email).then(() => toast('<b>بعتنالك رابط تغيير كلمة السر على بريدك</b>')).catch(err => toast(C.errMsg(err))); return; }
  if (acc === 'delete') return deleteFlow();
  // تعلّم
  const l = t.closest('[data-l]')?.dataset.l;
  if (l === 'back') { learnTab = null; return renderLearn(); }
  if (l === 'lessons' || l === 'drills') { learnTab = l; renderLearn(); return scrollTo(0, 0); }
  if (l === 'coach') { Game.clearSnap(); return Game.start('trix-solo', { coach: true }); }
  const ls = t.closest('[data-lesson]'); if (ls) { P().done[ls.dataset.lesson] = 1; S.gainXP(20); return renderLearn(); }
  const d = t.closest('[data-d]');
  if (d) {
    const i = +d.dataset.d, D = DRILLS[i]; let ok, pk;
    if (D.opts) { pk = +d.dataset.o; ok = pk === D.ansO; } else { pk = +d.dataset.c; ok = PC(D.ans.join(' ')).includes(pk); }
    drillState[i] = { pick: pk, ok };
    if (ok) { sfx('good'); if (!P().drills[i]) { P().drills[i] = 1; S.gainXP(25); }
      if (d.dataset.daily && !P().daily[S.today()]) { P().daily[S.today()] = 1; P().stats.dailyN = (P().stats.dailyN || 0) + 1; S.gainXP(50); toast('<b>خلصت تحدي اليوم!</b> +50 خبرة'); } }
    else sfx('bad');
    renderLearn();
  }
});
// مستوى الصوت
document.addEventListener('input', e => { const v = e.target.closest && e.target.closest('[data-vol]'); if (!v) return; P().cfg[v.dataset.vol] = +v.value; applyCfg(); clearTimeout(volT); volT = setTimeout(() => { S.save(); if (v.dataset.vol === 'svol') sfx('pop'); }, 250); });
let volT = 0;
// كل ضغطة إلها رد: صوت "تك" خفيف واهتزاز
document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('.btn,.hm-play,.hm-split button,.hm-tile,.hm-back,#nav a,.seg button,.it,.mg,.pk-c'); if (!b || b.disabled) return; sfx('tap'); buzz(4); }, { passive: true });
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('#ghand .card')) { e.preventDefault(); Game.tapCard(+e.target.dataset.c); }
});
boot();
