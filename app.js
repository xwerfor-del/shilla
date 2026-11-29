// الشلّة — الصفحات والحساب والتشغيل
import * as E from './engine.js';
import * as S from './store.js';
import * as C from './cloud.js';
import * as Game from './game.js';
import { TABLES, MODES, PERSONAS, ACH, LESSONS, DRILLS, FLAGS, flagHTML, xpFor, MAX_LV, BANNED } from './data.js';
import { fxCfg, sfx, unlockAudio, cardHTML } from './fx.js';
import { $, $$, esc, fmt, sheet, closeSheet, sheetOpen, toast, avatarHTML } from './ui.js';

const P = () => S.P;
let cloudState = 'loading'; // loading | on | off

/* ================= التشغيل ================= */
function applyCfg() { Object.assign(fxCfg, { sound: P().cfg.sound, haptic: P().cfg.haptic, motion: P().cfg.motion, speed: P().cfg.speed }); $('#gsound').classList.toggle('off', !fxCfg.sound); }
S.onNotify((kind, v) => {
  if (kind === 'level') { toast(`<b>مستوى جديد: ${v}</b> — لقبك «${S.title(v)}»`); sfx('chime'); }
  if (kind === 'table') toast(`<b>فُتحت طاولة جديدة:</b> ${v.name}`);
  if (kind === 'ach') { toast(`<b>إنجاز جديد:</b> ${v} (+50 خبرة)`); sfx('chime'); }
});
S.onChange(() => { updChip(); });
Game.setHooks({ onExit: () => { location.hash = '#home'; route(); }, onDone: () => { location.hash = '#home'; route(); }, onRules: showRules });

function updChip() { const lv = S.level(); $('#lvchip').textContent = `م${lv} · ${S.title(lv)}`; }

async function boot() {
  applyCfg(); updChip(); route();
  if (!P().cfg.onboard) setTimeout(onboarding, 400);
  try { navigator.serviceWorker && location.protocol === 'https:' && navigator.serviceWorker.register('sw.js'); } catch (e) { }
  const ok = await C.init();
  cloudState = ok ? 'on' : 'off';
  if (ok) { await S.syncFromCloud(); applyCfg(); updChip(); rerender(); C.onUser(async () => { await S.syncFromCloud(); rerender(); }); }
  else rerender();
}

/* ================= التنقل ================= */
const VIEWS = ['home', 'play', 'learn', 'profile'];
let curView = 'home';
function route() {
  const v = (location.hash || '#home').slice(1); curView = VIEWS.includes(v) ? v : 'home';
  for (const x of VIEWS) $('#v-' + x).hidden = x !== curView;
  $$('#nav a').forEach(a => a.setAttribute('aria-current', a.dataset.v === curView ? 'page' : 'false'));
  rerender(); scrollTo(0, 0);
}
function rerender() {
  if (document.body.classList.contains('ingame')) return;
  ({ home: renderHome, play: renderPlay, learn: renderLearn, profile: renderProfile })[curView]();
}
addEventListener('hashchange', route);

/* ================= الرئيسية ================= */
function playerCard() {
  const lv = S.level(), a = xpFor(lv), b = lv < MAX_LV ? xpFor(lv + 1) : a, pc = lv < MAX_LV ? Math.round((P().xp - a) / (b - a) * 100) : 100;
  return `<div class="card2 pc">${avatarHTML(P().avatar, (P().name || 'أ')[0])}<div class="meta"><b>${esc(P().name || 'لاعب جديد')}</b> ${P().flag ? flagHTML(P().flag) : ''}<div class="xp"><i style="width:${pc}%"></i></div><span class="note">المستوى ${lv} · ${S.title(lv)}${lv < MAX_LV ? ` · ${b - P().xp} للمستوى التالي` : ''}</span></div></div>`;
}
function renderHome() {
  const t = TABLES.find(x => x.id === P().cfg.table) || TABLES[0];
  const live = Game.current(), snap = !live && Game.hasSnapshot() ? Game.snapshotInfo() : null;
  const resume = live && live.phase !== 'over' ? { mode: MODES.find(m => m.id === live.mode), deal: live.dealNo, total: live.total, coach: live.coach } : snap;
  $('#v-home').innerHTML = `
    <div class="hero"><img src="t-${t.id}.jpg" alt=""><div class="tx"><b>اجلس إلى الطاولة</b><a class="btn wide" href="#play">العب الآن</a></div></div>
    ${resume && resume.mode ? `<div class="resume"><div class="t"><b>مباراة متوقفة</b><div class="note">${resume.mode.name}${resume.coach ? ' مع المدرب' : ''} · الجولة ${resume.deal} من ${resume.total}</div></div><button class="btn" data-a="resume">متابعة</button></div>` : ''}
    ${playerCard()}
    <div class="sec"><h2>ترتيب الشلّة</h2><button class="link" data-a="rank">عرض الكل</button></div>
    <div class="card2 rank">${rankRows(4)}</div>`;
}
function rankRows(limit) {
  const R = P().rank, rows = Object.entries(R).map(([k, r]) => ({ k, ...r }));
  if (!rows.find(r => r.k === 'me')) rows.push({ k: 'me', g: 0, w: 0, pts: 0 });
  rows.sort((a, b) => b.w - a.w || b.pts - a.pts);
  const show = limit ? rows.slice(0, limit) : rows;
  if (rows.length === 1) return '<p class="muted">العب مباراتك الأولى، وسيظهر هنا ترتيبك بين أفراد الشلّة.</p>';
  return show.map(r => { const i = rows.indexOf(r) + 1, me = r.k === 'me', per = PERSONAS[r.k];
    return `<div class="rrow ${me ? 'me' : ''}"><span class="n">${i}</span>${avatarHTML(me ? P().avatar : `a-${per.av}.jpg`, me ? (P().name || 'أ')[0] : per.name[0], 'sm')}<span class="nm">${esc(me ? (P().name || 'أنت') : per.name)}</span><span class="note">${r.g} مباراة</span><span class="w">${r.w} فوز</span></div>`; }).join('');
}

/* ================= العب ================= */
function tablesStrip(cls = 'tables') {
  return `<div class="${cls}">${TABLES.map(t => { const ok = S.unlocked(t); return `<button class="tt ${ok ? '' : 'lock'}" data-table="${t.id}" aria-pressed="${P().cfg.table === t.id}"><span class="th" data-l="المستوى ${t.lv}"><img src="t-${t.id}.jpg" alt="" loading="lazy"></span>${t.name}</button>`; }).join('')}</div>`;
}
function renderPlay() {
  $('#v-play').innerHTML = `<h2>اختر اللعبة</h2>
    <div class="modes">${MODES.map(m => `<button class="mode" data-mode="${m.id}" aria-pressed="${P().cfg.mode === m.id}"><span class="ic ${m.su === '♥' || m.su === '♦' ? 'r' : ''}">${m.su}</span><span><b>${m.name}</b><span>${m.sub}</span></span><span class="ck"></span></button>`).join('')}</div>
    <div class="sec"><h2>الطاولة</h2><span class="note">8 طاولات تُفتح حتى المستوى 30</span></div>
    ${tablesStrip()}
    <button class="btn wide" data-a="start">ابدأ المباراة</button>`;
}

/* ================= تعلّم ================= */
let learnTab = null; const drillState = {};
function renderLearn() {
  const done = Object.keys(P().done).length, solved = Object.keys(P().drills).length, di = dailyIdx(), dd = P().daily[S.today()];
  if (learnTab === 'lessons') return renderLessons();
  if (learnTab === 'drills') return renderDrills();
  $('#v-learn').innerHTML = `<h2>تعلّم التركس</h2>
    <div class="card2"><b>مسارك</b><div class="xp"><i style="width:${Math.round(done / 16 * 100)}%"></i></div><span class="note">أنهيت ${done} من 16 درساً · حللت ${solved} من ${DRILLS.length} تمارين</span></div>
    <button class="li" data-l="lessons"><span class="ic" style="background:#2A2116;color:var(--gold2)"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/></svg></span><span><b>الدروس</b><span>4 مراحل من القواعد إلى الاحتراف</span></span><span class="pg">${done}/16</span></button>
    <button class="li" data-l="drills"><span class="ic" style="background:#1D2620;color:#7FD3A1">◎</span><span><b>تمارين المواقف</b><span>اختر الورقة الصحيحة في موقف حقيقي</span></span><span class="pg">${solved}/${DRILLS.length}</span></button>
    <button class="li" data-l="coach"><span class="ic" style="background:#2A1A20;color:#F08AA0">♥</span><span><b>العب مع المدرب<span class="tag2">للمبتدئين</span></b><span>تلميحات وشرح لكل حركة، ومراجعة بعد كل جولة</span></span></button>
    <div class="card2"><div class="sec" style="margin:0"><b>تحدّي اليوم</b><span class="link">${dd ? '✓ أنجزته' : '+50 خبرة'}</span></div>${drillHTML(di, true)}</div>`;
}
function renderLessons() {
  $('#v-learn').innerHTML = `<button class="link" data-l="back">→ رجوع</button><h2>الدروس</h2>` + LESSONS.map((L, i) => `<div class="card2"><h3>${L.n}</h3>${L.ls.map(([t, pts], j) => { const k = i + '-' + j, ok = P().done[k];
    return `<details class="lsn"><summary>${t}${ok ? ' <span class="ok">✓</span>' : ''}</summary><ul>${pts.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${ok ? '' : `<button class="btn ghost" data-lesson="${k}">أنهيت الدرس (+20 خبرة)</button>`}</details>`; }).join('')}</div>`).join('');
}
function renderDrills() {
  $('#v-learn').innerHTML = `<button class="link" data-l="back">→ رجوع</button><h2>تمارين المواقف</h2><p class="muted">كل تمرين تحلّه أول مرة يمنحك 25 خبرة.</p>` + DRILLS.map((_, i) => `<div class="card2">${drillHTML(i)}</div>`).join('');
}
const PC = t => t.split(' ').map(x => { const s = '♠♥♣♦'.indexOf(x.slice(-1)), k = x.slice(0, -1); return E.cid(s, { A: 14, K: 13, Q: 12, J: 11 }[k] || +k); });
const dailyIdx = () => Math.floor(Date.now() / 864e5) % DRILLS.length;
function staticBoard(bd) {
  return `<div class="board">${[1, 0, 3, 2].map(s => { const b = bd[s]; let h = ''; if (!b) h = `<span class="slot ${s % 2 ? 'red' : ''}">${E.SU[s]}</span>`; else for (let r = b[0]; r <= b[1]; r++) h += cardHTML(E.cid(s, r), '', `style="--k:${r - 2}"`); return `<div class="brow">${h}</div>`; }).join('')}</div>`;
}
function drillHTML(i, daily) {
  const d = DRILLS[i], h = PC(d.hand), st = drillState[i];
  return `<div class="drill">${daily ? `<b>${d.t}</b>` : `<div class="sec" style="margin:0"><h3 style="margin:0">${d.t}</h3>${P().drills[i] ? '<span class="link">✓ محلول</span>' : ''}</div>`}
    <div class="note">${d.k}</div><p>${esc(d.sit)}</p>
    ${d.on && d.on.length ? `<div class="on">${d.on.map(([c]) => cardHTML(PC(c)[0])).join('')}</div>` : ''}
    ${d.board ? `<div class="dboard">${staticBoard(d.board)}</div>` : ''}
    <div class="dh">${h.map(c => d.opts ? cardHTML(c, '', 'style="--w:46px"') : `<button class="${st && st.pick === c ? 'pick' : ''}" data-d="${i}" data-c="${c}" ${daily ? 'data-daily="1"' : ''}>${cardHTML(c)}</button>`).join('')}</div>
    ${d.opts ? `<div class="seg">${d.opts.map((o, j) => `<button data-d="${i}" data-o="${j}" ${daily ? 'data-daily="1"' : ''} aria-pressed="${!!st && st.pick === j}">${o}</button>`).join('')}</div>` : ''}
    ${st ? `<div class="fb ${st.ok ? 'great' : 'bad'}"><b>${st.ok ? 'صحيح' : 'ليس الأفضل، حاول مرة أخرى'}</b><p>${st.ok ? esc(d.ex) : 'فكّر: أي ورقة لن تأكل بها، أو تتخلص بها من خطر؟'}</p></div>` : ''}</div>`;
}

/* ================= ملفي ================= */
function renderProfile() {
  const s = P().stats, u = C.user(), lv = S.level();
  const acct = cloudState === 'loading' ? '<p class="note">جاري الاتصال بالحفظ السحابي…</p>'
    : cloudState === 'off' ? '<p class="note">الحفظ السحابي غير متاح الآن. تقدّمك محفوظ على هذا الجهاز، وسيُرفع تلقائياً عند توفر الاتصال.</p>'
    : u && !u.anon ? `<p>مسجّل بالبريد: <b style="direction:ltr;display:inline-block">${esc(u.email)}</b></p><p class="note">تقدّمك محفوظ في حسابك وينتقل معك إلى أي جهاز.</p><div class="row"><button class="btn ghost" data-acc="reset">تغيير كلمة المرور</button><button class="btn ghost" data-acc="logout">تسجيل الخروج</button></div>`
    : `<p><b>أنت تلعب كضيف.</b></p><p class="note">احفظ حسابك ببريد وكلمة مرور حتى لا يضيع تقدّمك إذا غيّرت جوالك.</p><div class="row"><button class="btn" data-acc="register">احفظ حسابي</button><button class="btn ghost" data-acc="login">لدي حساب</button></div>`;
  $('#v-profile').innerHTML = `
    <div class="card2 prof">${avatarHTML(P().avatar, (P().name || 'أ')[0], 'lg')}<div class="meta"><div class="nm">${esc(P().name || 'لاعب جديد')} ${P().flag ? flagHTML(P().flag) : ''}</div>${P().username ? `<div class="un">@${esc(P().username)}</div>` : ''}<div class="note">المستوى ${lv} من ${MAX_LV} · ${S.title(lv)}</div></div><button class="btn ghost" data-a="edit" style="min-height:40px;padding:0 14px">تعديل</button></div>
    <div class="card2 acct"><h3 style="margin:0">الحساب</h3>${acct}</div>
    <div class="stats"><div><b>${s.games}</b><span>مباريات</span></div><div><b>${s.wins}</b><span>انتصارات</span></div><div><b>${s.claims}</b><span>فرش</span></div><div><b>${s.dumpK}</b><span>شايب مهرّب</span></div><div><b>${s.trixFirst}</b><span>أول في التركس</span></div><div><b>${P().xp}</b><span>خبرة</span></div></div>
    <div class="sec"><h2>طاولاتي</h2><span class="note">${TABLES.filter(S.unlocked).length} من 8</span></div>
    ${tablesStrip('tgrid')}
    <div class="sec"><h2>الإنجازات</h2><span class="note">${ACH.filter(a => P().ach[a[0]]).length} من ${ACH.length}</span></div>
    <div class="achs">${ACH.map(([id, n, d]) => `<div class="ach ${P().ach[id] ? '' : 'off'}"><span class="md">${P().ach[id] ? '★' : '☆'}</span><div><b>${n}</b><small>${d}</small></div></div>`).join('')}</div>
    <div class="sec"><h2>الإعدادات</h2></div>
    <div class="card2">${settingsHTML()}</div>
    <div class="card2"><button class="rowx" style="width:100%" data-a="privacy"><span>سياسة الخصوصية</span><span class="note">←</span></button><button class="rowx" style="width:100%" data-a="rules"><span>القوانين</span><span class="note">←</span></button>${cloudState === 'on' ? `<button class="rowx" style="width:100%;color:#FF9A90" data-acc="delete"><span>حذف حسابي نهائياً</span><span>←</span></button>` : ''}</div>`;
}
function settingsHTML() {
  const sw = (k, label) => `<div class="rowx"><span>${label}</span><button class="sw" role="switch" data-sw="${k}" aria-checked="${!!P().cfg[k]}" aria-label="${label}"></button></div>`;
  return sw('sound', 'الأصوات') + sw('haptic', 'الاهتزاز') + sw('motion', 'حركة الطاولة والمؤثرات') +
    `<div class="rowx"><span>سرعة البوتات</span><div class="seg" style="margin:0">${[['slow', 'هادئة'], ['normal', 'عادية'], ['fast', 'سريعة']].map(([v, l]) => `<button data-speed="${v}" aria-pressed="${P().cfg.speed === v}">${l}</button>`).join('')}</div></div>`;
}

/* ---------- تعديل الملف ---------- */
function editProfile() {
  let flag = P().flag, avatar = P().avatar;
  const pn = sheet(`<h2>تعديل الملف</h2>
    <div class="avedit"><span id="avprev">${avatarHTML(avatar, (P().name || 'أ')[0], 'lg')}</span><div><label class="btn ghost" style="min-height:40px">تغيير الصورة<input type="file" accept="image/*" id="avfile" hidden></label>${avatar ? '<button class="link" data-rmav="1" style="display:block;margin-top:8px">إزالة الصورة</button>' : ''}</div></div>
    <div class="field"><label for="fname">الاسم</label><input id="fname" maxlength="20" value="${esc(P().name)}" placeholder="مثلاً: أبو علي"><span class="hint">يظهر على الطاولة. من حرف إلى 20 حرفاً.</span></div>
    <div class="field"><label for="fuser">اسم المستخدم</label><input id="fuser" class="ltr" maxlength="15" value="${esc(P().username)}" placeholder="abu_ali" autocapitalize="none" autocomplete="off" spellcheck="false"><span class="hint">حروف إنجليزية وأرقام و _ فقط، يبدأ بحرف، من 2 إلى 15.${cloudState === 'on' ? '' : ' يحتاج اتصالاً بالحفظ السحابي.'}</span><span class="err" id="uerr"></span></div>
    <div class="field"><label>العلم</label><div class="flags">${FLAGS.map(([cc, n]) => `<button data-flag="${cc}" aria-pressed="${flag === cc}">${flagHTML(cc)}<span>${n}</span></button>`).join('')}</div></div>
    <button class="btn wide" data-save="1">حفظ</button>`, { cls: 'compact', onClick: async e => {
      const f = e.target.closest('[data-flag]');
      if (f) { flag = f.dataset.flag; $$('#sheetPanel [data-flag]').forEach(b => b.setAttribute('aria-pressed', b === f)); return; }
      if (e.target.closest('[data-rmav]')) { avatar = ''; $('#avprev').innerHTML = avatarHTML('', (P().name || 'أ')[0], 'lg'); return; }
      if (!e.target.closest('[data-save]')) return;
      const name = $('#fname').value.trim().replace(/\s+/g, ' '), un = $('#fuser').value.trim().toLowerCase();
      const bad = w => BANNED.some(b => w.toLowerCase().includes(b));
      if (name && bad(name)) return toast('الاسم يحتوي كلمة غير مسموحة');
      if (un && un !== P().username) {
        if (!/^[a-z][a-z0-9_]{1,14}$/.test(un)) { $('#uerr').textContent = 'اسم المستخدم غير صالح.'; return; }
        if (bad(un)) { $('#uerr').textContent = 'اسم المستخدم غير مسموح.'; return; }
        if (cloudState !== 'on') { $('#uerr').textContent = 'تحتاج اتصالاً بالحفظ السحابي لحجز اسم المستخدم.'; return; }
        const btn = e.target.closest('[data-save]'); btn.disabled = true;
        try { await S.flush(); await C.setUsername(un, P().username); P().username = un; }
        catch (err) { btn.disabled = false; $('#uerr').textContent = C.errMsg(err); return; }
      }
      P().name = name; P().flag = flag; P().avatar = avatar; S.save(); closeSheet(); renderProfile(); toast('<b>حُفظ ملفك</b>');
    } });
  pn.querySelector('#avfile').addEventListener('change', async ev => {
    const f = ev.target.files[0]; if (!f) return;
    try { avatar = await shrinkImage(f); $('#avprev').innerHTML = avatarHTML(avatar, '', 'lg'); } catch (e) { toast('تعذّر قراءة الصورة'); }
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
    ${reg ? '<p class="note">كل تقدّمك الحالي سيُحفظ في هذا الحساب.</p>' : '<p class="note">تقدّمك كضيف على هذا الجهاز سيُستبدل بتقدّم حسابك.</p>'}
    <div class="field"><label for="aem">البريد الإلكتروني</label><input id="aem" type="email" class="ltr" autocomplete="email" inputmode="email"></div>
    <div class="field"><label for="apw">كلمة المرور</label><input id="apw" type="password" class="ltr" autocomplete="${reg ? 'new-password' : 'current-password'}"><span class="hint">${reg ? '6 أحرف على الأقل' : ''}</span></div>
    ${reg ? '<div class="field"><label for="apw2">تأكيد كلمة المرور</label><input id="apw2" type="password" class="ltr" autocomplete="new-password"></div>' : ''}
    <span class="err" id="aerr" style="color:#FF9A90"></span>
    <button class="btn wide" data-go="1">${reg ? 'حفظ الحساب' : 'دخول'}</button>
    ${reg ? '' : '<button class="link" data-forgot="1" style="margin-top:12px">نسيت كلمة المرور؟</button>'}`, { cls: 'compact', onClick: async e => {
      const em = $('#aem').value.trim(), pw = $('#apw').value;
      if (e.target.closest('[data-forgot]')) { if (!em) return ($('#aerr').textContent = 'اكتب بريدك أولاً.'); try { await C.reset(em); toast('<b>أرسلنا رابط تغيير كلمة المرور إلى بريدك</b>'); } catch (err) { $('#aerr').textContent = C.errMsg(err); } return; }
      if (!e.target.closest('[data-go]')) return;
      if (reg && pw !== $('#apw2').value) return ($('#aerr').textContent = 'كلمتا المرور غير متطابقتين.');
      const btn = e.target.closest('[data-go]'); btn.disabled = true;
      try {
        if (reg) { await C.register(em, pw); await S.flush(); toast('<b>حُفظ حسابك!</b> تقدّمك الآن في أمان.'); }
        else { await C.login(em, pw); S.resetLocal(); await S.syncFromCloud(); applyCfg(); toast('<b>أهلاً بعودتك!</b>'); }
        closeSheet(); renderProfile(); updChip();
      } catch (err) { btn.disabled = false; $('#aerr').textContent = C.errMsg(err); }
    } });
}
function deleteFlow() {
  const u = C.user(), needPw = u && !u.anon;
  sheet(`<h2>حذف الحساب نهائياً</h2><p>سيُحذف كل شيء: الاسم، والصورة، والمستوى، والإنجازات. لا يمكن التراجع.</p>
    ${needPw ? '<div class="field"><label for="dpw">كلمة المرور للتأكيد</label><input id="dpw" type="password" class="ltr"></div>' : ''}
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
    <p><b>ما نحفظه:</b> اسمك واسم المستخدم والعلم والصورة التي تختارها، وتقدّمك في اللعبة (المستوى، الإحصائيات، الإنجازات، الإعدادات). وإذا حفظت حسابك نحفظ بريدك الإلكتروني لتسجيل الدخول فقط.</p>
    <p><b>من يرى ماذا:</b> بريدك لا يظهر لأحد أبداً. بياناتك لا يقرأها أحد غيرك، وتمنع قواعد الأمان أي مستخدم آخر من الوصول إليها.</p>
    <p><b>أين تُحفظ:</b> على جهازك، وفي خدمة Firebase من Google (خوادم أوروبية) إن كان الحفظ السحابي متاحاً.</p>
    <p><b>لا إعلانات ولا بيع للبيانات:</b> لا نشارك بياناتك مع أي جهة.</p>
    <p><b>حذف بياناتك:</b> من صفحة «ملفي» ← «حذف حسابي نهائياً»، فيُمسح كل شيء فوراً.</p></div>`, { cls: 'compact' });
}
function showRules() {
  sheet(`<div class="policy"><h2>القوانين</h2><ul>
    <li>4 لاعبين و52 ورقة، 13 لكل لاعب. اتجاه اللعب: أنت، ثم يمينك، ثم مقابلك، ثم يسارك.</li>
    <li>4 ممالك، وكل لاعب صاحب مملكة مرة. صاحب المملكة يرى يده ويختار عقداً لم يلعبه، ويبدأ هو.</li>
    <li><b>التركس العادي:</b> ملك الكبة ‎-75، البنات ‎-25 للبنت، الديناري ‎-10 للورقة، اللطوش ‎-15 للطشة، التركس ‎+200/‎+150/‎+100/‎+50.</li>
    <li><b>الكومبلكس:</b> جولتان للمملكة: الكومبلكس (كل العقوبات معاً) ثم التركس، ويختار صاحب المملكة الترتيب.</li>
    <li><b>الكشف:</b> صاحب الشايب أو البنت يستطيع كشفها قبل اللعب، فتتضاعف عقوبتها على من يأكلها، ويأخذ صاحب الكشف نصفها إن أكلها غيره.</li>
    <li>يجب اتّباع النوع، وأعلى ورقة من النوع المطلوب تأكل. رمي الشايب اختياري.</li>
    <li><b>التركس:</b> الشب يفتح النوع، ثم البناء صعوداً حتى الآس ونزولاً حتى الاثنين. الباس ممنوع ما دامت معك حركة.</li>
    <li><b>الفرش:</b> حين تُحسم النتيجة مهما لعب الجميع يظهر زر «افرش» لينهي الجولة فوراً.</li>
    <li><b>يهودي:</b> كل لاعب لنفسه. <b>شراكة:</b> أنت ومقابلك فريق.</li></ul></div>`, { cls: 'compact' });
}
function onboarding(step = 0) {
  const S3 = [
    ['♠', 'أهلاً بك في الشلّة', 'بيت التركس: العب التركس والكومبلكس، يهودي أو شراكة، ضد شخصيات عبقرية لا ترحم.'],
    ['♛', 'ارتقِ إلى السلطان', '30 مستوى و8 طاولات فاخرة تُفتح كلما تقدّمت. ابدأ من الرمل الصحراوي، ووصولك إلى الأونكس يعني أنك سلطان التركس.'],
    ['✦', 'تقدّمك محفوظ', 'تبدأ كضيف فوراً. ومن «ملفي» احفظ حسابك ببريد وكلمة مرور حتى لا يضيع تقدّمك أبداً.'],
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
  const hc = t.closest('#ghand .card'); if (hc) return Game.humanPlay(+hc.dataset.c);
  if (t.closest('#gmenu')) return Game.showMenu(`<div class="card2" style="margin-top:8px">${settingsHTML()}</div>`);
  if (t.closest('#gsound')) { P().cfg.sound = !P().cfg.sound; applyCfg(); S.save(false); return; }
  if (t.closest('#gclaim')) return Game.humanClaim();
  if (t.closest('#ghint')) return Game.hint();
  if (t.closest('#greact')) return Game.showReactions();
  // الإعدادات (في كل مكان)
  const sw = t.closest('[data-sw]'); if (sw) { const k = sw.dataset.sw; P().cfg[k] = !P().cfg[k]; sw.setAttribute('aria-checked', P().cfg[k]); applyCfg(); S.save(); if (k === 'motion' && Game.current()) { } return; }
  const sp = t.closest('[data-speed]'); if (sp) { P().cfg.speed = sp.dataset.speed; $$('[data-speed]').forEach(b => b.setAttribute('aria-pressed', b === sp)); applyCfg(); S.save(); return; }
  if (sheetOpen() && t.closest('#sheet')) return;
  // الصفحات
  const md = t.closest('[data-mode]'); if (md) { P().cfg.mode = md.dataset.mode; S.save(); $$('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b === md)); return; }
  const tb = t.closest('[data-table]');
  if (tb) { const T = TABLES.find(x => x.id === tb.dataset.table); if (!S.unlocked(T)) return toast(`<b>${T.name}</b> تُفتح عند المستوى ${T.lv}`); P().cfg.table = T.id; S.save(); $$('[data-table]').forEach(b => b.setAttribute('aria-pressed', b.dataset.table === T.id)); return; }
  const a = t.closest('[data-a]')?.dataset.a;
  if (a === 'start') { Game.clearSnap(); return Game.start(P().cfg.mode); }
  if (a === 'resume') { if (Game.current()) { Game.current().paused = false; document.body.classList.add('ingame'); $('#game').hidden = false; Game.unpause(); Game.layoutHand(); } else Game.resume(); return; }
  if (a === 'rank') return sheet(`<h2>ترتيب الشلّة</h2><p class="note">ترتيبك بين الشخصيات في كل مبارياتك معهم.</p><div class="rank">${rankRows()}</div>`, { cls: 'compact' });
  if (a === 'edit') return editProfile();
  if (a === 'privacy') return showPrivacy();
  if (a === 'rules') return showRules();
  const acc = t.closest('[data-acc]')?.dataset.acc;
  if (acc === 'register' || acc === 'login') return authForm(acc);
  if (acc === 'logout') return sheet(`<h2>تسجيل الخروج؟</h2><p class="note">تقدّمك محفوظ في حسابك، وتستطيع الدخول مجدداً متى شئت.</p><div class="row"><button class="btn" data-lo="1">خروج</button></div>`, { cls: 'compact', onClick: async ev => { if (!ev.target.closest('[data-lo]')) return; await S.flush(); await C.logout(); S.resetLocal(); closeSheet(); applyCfg(); renderProfile(); updChip(); } });
  if (acc === 'reset') { C.reset(C.user().email).then(() => toast('<b>أرسلنا رابط تغيير كلمة المرور إلى بريدك</b>')).catch(err => toast(C.errMsg(err))); return; }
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
      if (d.dataset.daily && !P().daily[S.today()]) { P().daily[S.today()] = 1; P().stats.dailyN = (P().stats.dailyN || 0) + 1; S.gainXP(50); toast('<b>أنجزت تحدّي اليوم!</b> +50 خبرة'); } }
    else sfx('bad');
    renderLearn();
  }
});
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('#ghand .card')) { e.preventDefault(); Game.humanPlay(+e.target.dataset.c); }
});
boot();
