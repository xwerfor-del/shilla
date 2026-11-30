// الشلّة — اللعب الأونلاين
// صاحب الغرفة هو "المرجع": جهازه بيوزّع وبيشغّل البوتات وبيتحقق من الحركات بالخلفية.
// كل لاعب بيوصله ورقه هو بس، وبيشوف الطاولة من حالة عامة بينشرها المرجع.
import * as E from './engine.js?v=7';
import * as A from './ai.js?v=7';
import * as N from './net.js?v=7';
import * as S from './store.js?v=7';
import { think } from './think.js?v=7';
import { showPick, hidePick, chooserHTML, doubleHTML, wasLong } from './pick.js?v=7';
import { PERSONAS, BOT_IDS, MODES, TABLES, REACTIONS, EMOJIS, STICKERS } from './data.js?v=7';
import { stickerAt, stickerThumb } from './stickers.js?v=7';
import { sfx, buzz, cardHTML, flyFrom, flyTo, rectOf, ambient, confetti, countUp, fxCfg, K, boardHTML, layoutBoard, banner, audioOut, trickMoment } from './fx.js?v=7';
import { $, $$, esc, fmt, sheet, closeSheet, toast, avatarHTML, histHTML, phrasesHTML } from './ui.js?v=7';

let R = null;                 // الجلسة الحالية بالغرفة
let hooks = { onExit() { }, friends: () => [], invite() { }, rules() { } };
export const setHooks = h => Object.assign(hooks, h);
export const active = () => !!R;
export const ready = () => N.init();

const CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 5 }, () => CH[(Math.random() * CH.length) | 0]).join('');
const P = () => S.P;
const room = p => `rooms/${R.rid}${p ? '/' + p : ''}`;
const CICON = { king: 'K♥', queens: 'Q', diamonds: '♦', ltoosh: '⧉', trix: '★', complex: '✷' };
const POS = ['الأول', 'التاني', 'التالت', 'الرابع'];
const botDelay = () => ({ slow: 1150, normal: 760, fast: 420 })[fxCfg.speed] || 760;
const SPD = { fast: 8000, normal: 15000, slow: 30000 }, SPD_N = { fast: 'سريع', normal: 'عادي', slow: 'رايق' };
const turnMs = () => SPD[R?.meta?.spd] || 15000;
const AWAY_MS = 60000, CHOOSE_MS = 40000, DBL_MS = 20000, END_MS = 15000, QP_MS = 30000;

/* ================= الدخول والخروج ================= */
function mySeatObj() {
  return { u: N.uid(), n: (P().name || P().username || 'لاعب').slice(0, 20), f: P().flag || '', l: S.level(), fr: S.myFrame(), a: (P().avatar || '').length < 60000 ? (P().avatar || '') : '' };
}
export async function createRoom({ mode, pub = false, qp = false, spd = 'normal' }) {
  if (!await N.init()) throw new Error('net');
  let rid = null;
  for (let i = 0; i < 6 && !rid; i++) {
    const code = newCode();
    const r = await N.txn(`rooms/${code}/meta`, cur => cur ? undefined : { host: N.uid(), mode, table: P().cfg.table || 'sand', pub: !!pub, qp: !!qp, spd: SPD[spd] ? spd : 'normal', st: 'wait', at: N.now(), code });
    if (r.ok) rid = code;
  }
  if (!rid) throw new Error('code');
  await N.set(`rooms/${rid}/seats/0`, mySeatObj());
  if (pub) await N.set(`lobby/${rid}`, { m: mode, n: (P().name || '').slice(0, 20), f: 3, at: N.now(), qp: !!qp });
  await enter(rid, 0);
  if (!pub) setTimeout(() => R && R.meta?.st === 'wait' && inviteSheet(), 700); // الغرفة الخاصة: قائمة الأصدقاء بتطلع لحالها
  return rid;
}
export async function joinRoom(code, { quiet = false } = {}) {
  if (!await N.init()) throw new Error('net');
  const rid = String(code || '').trim().toUpperCase();
  const meta = await N.get(`rooms/${rid}/meta`);
  if (!meta) { if (!quiet) toast('ما في غرفة بهالكود'); return false; }
  const me = N.uid();
  if (await N.get(`rooms/${rid}/ban/${me}`)) { toast('مدير الغرفة طلّعك من هالغرفة'); return false; }
  const seats = (await N.get(`rooms/${rid}/seats`)) || {};
  for (let s = 0; s < 4; s++) if (seats[s] && seats[s].u === me) { await N.update(`rooms/${rid}/seats/${s}`, { away: null }); await enter(rid, s); return true; }
  for (let s = 0; s < 4; s++) {
    const r = await N.txn(`rooms/${rid}/seats/${s}`, cur => {
      if (meta.st === 'wait') return cur ? undefined : mySeatObj();
      return cur && cur.away ? mySeatObj() : undefined; // بديل لحدا طلع
    });
    if (r.ok) { await enter(rid, s); return true; }
  }
  if (quiet) return false;
  toast((meta.st === 'wait' ? 'الغرفة مليانة' : 'اللعبة بلشت') + ' · دخلت تتفرّج');
  await enter(rid, 0, true); return true;
}
// تتفرّج بس: بتشوف الطاولة بدون ورق حدا
export async function watchRoom(code) {
  if (!await N.init()) throw new Error('net');
  const rid = String(code || '').trim().toUpperCase(), meta = await N.get(`rooms/${rid}/meta`);
  if (!meta) { toast('الغرفة انسكرت'); return false; }
  if (await N.get(`rooms/${rid}/ban/${N.uid()}`)) { toast('مدير الغرفة طلّعك من هالغرفة'); return false; }
  await enter(rid, 0, true); return true;
}
// ارجع للعبتك: آخر غرفة كنت قاعد فيها وما زالت شغالة
const RKEY = 'alshilla.room';
export async function resumeInfo() {
  let rid = null; try { rid = (JSON.parse(localStorage.getItem(RKEY) || 'null') || {}).rid; } catch (e) { }
  if (!rid || R || !await N.init()) return null;
  try {
    const meta = await N.get(`rooms/${rid}/meta`), seats = meta && await N.get(`rooms/${rid}/seats`);
    if (!meta || meta.st === 'over' || !seats || !Object.values(seats).some(x => x && x.u === N.uid())) { localStorage.removeItem(RKEY); return null; }
    const m = MODES.find(x => x.id === meta.mode) || MODES[0];
    return { rid, name: m.name, wait: meta.st === 'wait' };
  } catch (e) { return null; }
}
export async function quickPlay(mode) {
  if (!await N.init()) throw new Error('net');
  const L = (await N.get('lobby')) || {}, now = N.now();
  const open = Object.entries(L).filter(([, v]) => v && v.m === mode && v.qp && v.f > 0 && now - v.at < 5 * 60000).sort((a, b) => a[1].at - b[1].at);
  for (const [rid] of open) if (await joinRoom(rid, { quiet: true })) return;
  await createRoom({ mode, pub: true, qp: true });
}
export function lobby(cb) {
  let off = () => { };
  N.init().then(ok => { if (!ok) return cb([]); off = N.recent('lobby', 30, v => { const now = N.now(); cb(Object.entries(v).filter(([, x]) => x && x.f > 0 && now - x.at < 10 * 60000).map(([rid, x]) => ({ rid, ...x })).sort((a, b) => b.at - a.at)); }); });
  return () => off();
}

async function enter(rid, seat, spec = false) {
  if (R) await leave(false);
  R = { rid, me: N.uid(), seat, spec, watchers: 0, meta: null, seats: {}, pres: {}, pub: null, hand: [], subs: [], seq: 0, q: [], busy: false, sel: null, host: null, sheetKey: '', t0: Date.now(), xpDone: {}, hostGone: 0 };
  const wh = { rid, spec, at: N.now() };
  if (spec) { await N.set(room('watch/' + R.me), { n: (P().name || '').slice(0, 20), at: N.now() }); N.onDisc(room('watch/' + R.me), null); }
  else { await N.set(room('pres/' + R.me), { s: seat, at: N.now() }); N.onDisc(room('pres/' + R.me), null); try { localStorage.setItem(RKEY, JSON.stringify({ rid, at: Date.now() })); } catch (e) { } }
  N.set('where/' + R.me, wh).catch(() => { }); N.onDisc('where/' + R.me, null);
  openScreen(); $('#game').classList.toggle('spec', spec);
  const sub = f => R.subs.push(f);
  sub(N.on(room('hb'), v => { if (R) R.hb = v || 0; }));
  sub(N.on(room('watch'), v => { if (!R) return; R.watchers = v ? Object.keys(v).length : 0; renderHud(); }));
  sub(N.on(room('meta'), onMeta));
  sub(N.on(room('seats'), onSeats));
  sub(N.on(room('pres'), onPres));
  sub(N.on(room('pub'), v => v && v.j && enqueue(JSON.parse(v.j))));
  if (!spec) sub(N.on(room('hand/' + R.me), v => {
    if (!R) return; R.hand = v ? JSON.parse(v) : [];
    if (!R.busy) { renderHand(); markLegal(); }
    // الورق وصل بعد ما انفتحت شاشة الاختيار أو التدبيل؟ منعيد فتحها بالورق
    if (R.hand.length && R.sheetHandN === 0 && R.pub && (R.pub.phase === 'choose' || R.pub.phase === 'double')) { R.sheetKey = ''; phaseSheets(); }
  }));
  sub(N.onAdded(room('rx'), (k, v) => { if (R && v && v.at > N.now() - 4000) bubble(vp(v.s), v.t); }));
  R.tick = setInterval(tick, 1000);
}
export async function leave(ask = true) {
  if (!R) return;
  const ph = R.pub?.phase, playing = R.meta?.st === 'play' && ph !== 'over';
  if (ask && playing && !R.spec) {
    return sheet(`<h2>بدك تطلع؟</h2><p>إذا طلعت هلق ما بتاخد خبرة على هاللعبة، وبعد دقيقة بيكمّل بوت مكانك.</p><div class="row"><button class="btn danger" data-y="1">طلاع</button><button class="btn ghost" data-n="1">رجوع</button></div>`,
      { cls: 'compact', onClick: e => { if (e.target.closest('[data-n]')) return closeSheet(); if (e.target.closest('[data-y]')) { closeSheet(); leave(false); } } });
  }
  const r = R; R = null;
  r.subs.forEach(f => { try { f(); } catch (e) { } }); clearInterval(r.tick); stopHost(r);
  if (!r.spec) try { localStorage.removeItem(RKEY); } catch (e) { }
  try { await N.cancelDisc('where/' + r.me); await N.remove('where/' + r.me); } catch (e) { }
  if (r.spec) { try { await N.cancelDisc(`rooms/${r.rid}/watch/${r.me}`); await N.remove(`rooms/${r.rid}/watch/${r.me}`); } catch (e) { } closeSheet(); closeScreen(); hooks.onExit(); return; }
  try {
    await N.cancelDisc(`rooms/${r.rid}/pres/${r.me}`); await N.remove(`rooms/${r.rid}/pres/${r.me}`);
    if (r.meta?.st === 'wait' || r.meta?.st === 'over' || r.pub?.phase === 'over') {
      if (r.meta?.st === 'wait') await N.remove(`rooms/${r.rid}/seats/${r.seat}`);
      if (r.meta?.host === r.me) {
        const other = Object.values(r.seats || {}).find(x => x && x.u && x.u !== r.me && r.pres[x.u]);
        if (other) await N.update(`rooms/${r.rid}/meta`, { host: other.u });
        else { await N.remove(`lobby/${r.rid}`); await N.remove(`rooms/${r.rid}`); }
      }
    }
  } catch (e) { }
  closeSheet(); closeScreen(); hooks.onExit();
}

/* ================= متابعة الغرفة ================= */
function onMeta(m) {
  if (!R) return;
  if (!m) { toast('انسكرت الغرفة'); return leave(false); }
  const was = R.meta; R.meta = m;
  if (m.host === R.me && !R.host) becomeHost(was == null);
  if (m.host !== R.me && R.host) stopHost(R);
  if (m.st === 'wait') renderWait();
  renderHud();
}
function onSeats(s) {
  if (!R) return;
  R.seats = s || {};
  const mine = R.seats[R.seat];
  if (!R.spec && (!mine || (mine.u && mine.u !== R.me) || mine.b)) {
    const out = msg => N.get(room('ban/' + R.me)).then(b => { if (!R) return; toast(b ? 'مدير الغرفة طلّعك من الغرفة' : msg); try { b && localStorage.removeItem(RKEY); } catch (e) { } leave(false); });
    if (R.meta && R.meta.st === 'wait') return out('انطلعت من الغرفة');
    if (mine && mine.b) return out('بوت أخد مكانك');
  }
  renderSeats(); if (R.meta?.st === 'wait') renderWait();
  if (R.host) hostSeats();
}
function onPres(p) {
  if (!R) return;
  R.pres = p || {};
  if (R.host) hostPres();
  // إذا صاحب الغرفة اختفى، أول لاعب موجود بياخد مكانه
  const h = R.meta?.host;
  if (h && h !== R.me && !R.pres[h]) {
    if (!R.hostGone) R.hostGone = Date.now();
  } else R.hostGone = 0;
  renderSeats();
}
function tick() {
  if (!R) return;
  if (R.host && (R.hbAt || 0) < Date.now() - 4000) { R.hbAt = Date.now(); N.set(room('hb'), N.now()).catch(() => { }); }
  // صاحب الغرفة موجود بس جواله نايم (طلع من التطبيق)؟ بعد 15 ثانية بلا نبض، أول لاعب موجود بياخد مكانه
  if (!R.spec && !R.host && R.meta?.st === 'play' && R.hb && N.now() - R.hb > 15000 && !R.hostGone) {
    const humans = Object.entries(R.seats).filter(([, x]) => x && x.u && x.u !== R.meta.host && R.pres[x.u]).map(([s, x]) => ({ s: +s, u: x.u })).sort((a, b) => a.s - b.s);
    if (humans[0] && humans[0].u === R.me && Date.now() - (R.claimAt || 0) > 8000) { R.claimAt = Date.now(); claimHost(); }
  }
  if (R.hostGone && Date.now() - R.hostGone > 6000) {
    const humans = Object.entries(R.seats).filter(([, x]) => x && x.u && R.pres[x.u]).map(([s, x]) => ({ s: +s, u: x.u })).sort((a, b) => a.s - b.s);
    if (humans[0] && humans[0].u === R.me) { R.hostGone = 0; claimHost(); }
  }
  if (R.host && M()) checkAway();
  renderBar(); renderTimer();
}
async function claimHost() {
  const old = R.meta.host;
  const r = await N.txn(room('meta/host'), cur => cur === old ? R.me : undefined);
  if (r.ok) toast('صرت إنت صاحب الغرفة');
}

/* ================= الشاشة ================= */
const vp = s => (s - R.seat + 4) % 4;          // مكان المقعد على شاشتي
const abs = v => (v + R.seat) % 4;
const seatOf = uid => { for (let s = 0; s < 4; s++) if (R.seats[s] && R.seats[s].u === uid) return s; return -1; };
const sName = s => { const x = R.seats[s]; return !x ? '' : x.b ? PERSONAS[x.b].name : s === R.seat && !R.spec ? (P().name || 'إنت') : x.n || 'لاعب'; };
const sAv = s => { const x = R.seats[s]; return !x ? '' : x.b ? `a-${PERSONAS[x.b].av}.jpg` : s === R.seat && !R.spec ? P().avatar : x.a || ''; };
const team = () => !!MODES.find(m => m.id === R.meta?.mode)?.team;
function openScreen() {
  document.body.classList.add('ingame'); $('#game').hidden = false;
  const t = TABLES.find(x => x.id === P().cfg.table) || TABLES[0];
  $('#gbg').src = `t-${t.id}.jpg`; $('#gtable').dataset.table = t.id; $('#gtable').style.setProperty('--bk1', t.bk);
  ambient($('#gfx'), t);
  $('#gtrick').innerHTML = ''; $('#gboard').innerHTML = ''; $('#gboard').hidden = true; $('#ghand').innerHTML = ''; $('#gbub').innerHTML = '';
  $('#gcoach').hidden = true; $('#ghint').hidden = true; $('#gclaim').hidden = true; $('#gstatus').hidden = true;
  $('#game').classList.add('online');
}
function closeScreen() { hidePick(); $('#game').hidden = true; $('#game').classList.remove('online'); document.body.classList.remove('ingame'); $('#gfx').innerHTML = ''; }

function renderHud() {
  if (!R) return;
  const pub = R.pub, m = MODES.find(x => x.id === R.meta?.mode) || MODES[0];
  if (!pub || R.meta?.st === 'wait') {
    $('#gtitle').textContent = m.name;
    $('#gsub').textContent = (R.meta?.pub ? 'غرفة عامة' : 'غرفة خاصة') + ' · ' + SPD_N[R.meta?.spd || 'normal'] + (R.watchers ? ` · ${R.watchers} عم يتفرّجوا` : '');
    $('#gscorebtn').innerHTML = `<span class="tm"><small>الكود</small><b class="code">${esc(R.meta?.code || '')}</b></span>`;
    return;
  }
  const own = (pub.kingdom === R.seat && !R.spec ? 'مملكتك' : 'مملكة ' + sName(pub.kingdom)) + (R.watchers ? ` · ${R.watchers} عم يتفرّجوا` : '');
  $('#gtitle').innerHTML = pub.ct && pub.phase !== 'choose' ? `<i class="ci ${pub.ct}">${CICON[pub.ct]}</i>${E.CNAME[pub.ct]}` : esc(own);
  $('#gsub').textContent = pub.ct && pub.phase !== 'choose' ? own : pub.kingdom === R.seat && !R.spec ? 'اختار التسماية' : 'عم يختار التسماية…';
  const t = totals();
  $('#gscorebtn').innerHTML = pub.team
    ? `<span class="tm us"><small>نحن</small><b>${fmt(t[R.seat] + t[(R.seat + 2) % 4])}</b></span><span class="tm them"><small>هم</small><b>${fmt(t[(R.seat + 1) % 4] + t[(R.seat + 3) % 4])}</b></span>`
    : `<span class="tm"><small>نقاطك</small><b>${fmt(t[R.seat])}</b></span>`;
}
const totals = () => { const p = R.pub; return [0, 1, 2, 3].map(s => p.scores[s] + (p.ds && p.phase !== 'end' && p.phase !== 'over' ? p.ds[s] : 0)); };

function renderSeats() {
  if (!R) return;
  const tm = R.pub ? R.pub.team : team(), wait = R.meta?.st === 'wait';
  for (let v = 0; v < 4; v++) {
    const s = abs(v), x = R.seats[s], el = $('#seat' + v);
    const us = (s - R.seat + 4) % 2 === 0;
    el.classList.toggle('us', tm && us); el.classList.toggle('them', tm && !us); el.classList.toggle('team', tm);
    if (!x) { el.innerHTML = `<button class="av empty" data-seat="${v}" aria-label="كرسي فاضي"><span class="plus">＋</span></button><div class="meta"><div class="pill">${wait ? 'ادعُ' : ''}</div></div><div class="tags"></div>`; el.classList.add('vacant'); continue; }
    el.classList.remove('vacant');
    const nm = sName(s), off = x.u && !R.pres[x.u] && x.u !== R.me;
    el.innerHTML = `<button class="av ${off ? 'off' : ''}" data-seat="${v}" aria-label="${esc(nm)}">${avatarHTML(sAv(s), nm[0], /^[a-z]{1,8}$/.test(x.fr || '') ? 'fr-' + x.fr : '')}<svg class="ring" viewBox="0 0 60 60"><circle cx="30" cy="30" r="27"/></svg><span class="cnt"></span>${x.b ? '<i class="botb">بوت</i>' : ''}${R.meta?.host === x.u ? '<i class="hostb">♛</i>' : ''}</button><div class="meta"><div class="pill">${esc(nm)}</div>${tm && !R.spec && s === (R.seat + 2) % 4 ? '<div class="mate-l">شريكك</div>' : ''}<div class="sc"></div></div><div class="tags"></div>`;
    updateSeat(s);
  }
}
function updateSeat(s) {
  const el = $('#seat' + vp(s)); if (!el || !el.querySelector('.cnt') || !R.pub) return;
  const p = R.pub, n = p.counts ? p.counts[s] : 0, cnt = el.querySelector('.cnt');
  cnt.textContent = n; cnt.hidden = !n || (s === R.seat && !R.spec);
  el.querySelector('.sc').textContent = p.team ? '' : fmt(totals()[s]);
  const tags = [];
  for (const k in p.dbl || {}) if (p.dbl[k] === s && !(p.played || []).includes(+k)) tags.push(`<span class="mini dbl">${cardHTML(+k)}</span>`);
  for (const k in p.shown || {}) if (p.shown[k] === s && !(p.played || []).includes(+k)) tags.push(`<span class="mini two">${cardHTML(+k)}</span>`);
  if (p.ct === 'trix' && (p.finish || []).includes(s)) tags.push(`<span class="tag pos">${POS[p.finish.indexOf(s)]}</span>`);
  if (p.away && p.away[s] != null) tags.push(`<span class="tag away">ناطرينه</span>`);
  el.querySelector('.tags').innerHTML = tags.join('');
}
function renderCenter() {
  const tr = $('#gtrick'), bd = $('#gboard'), p = R.pub; tr.innerHTML = ''; bd.innerHTML = '';
  if (!p || !p.ct || p.phase === 'choose') { bd.hidden = true; return; }
  if (p.ct === 'trix') { bd.hidden = false; renderBoard(); }
  else { bd.hidden = true; for (const x of p.trick || []) tr.insertAdjacentHTML('beforeend', `<div class="tc p${vp(x.p)}">${cardHTML(x.c, p.dbl && p.dbl[x.c] != null ? 'dblg' : '')}</div>`); markLead(p.trick); }
}
function renderBoard() { $('#gboard').innerHTML = boardHTML(R.pub.board); layoutBoard(); }
function markLead(t) {
  if (!t || !t.length) return; const w = E.trickWinner(t), els = $('#gtrick').children, mate = (R.seat + 2) % 4;
  [...els].forEach((el, i) => { const x = t[i]; el.classList.toggle('lead', !!x && x.p === w.p); el.classList.toggle('mate', !!x && x.p === w.p && !!R.pub?.team && (w.p === mate)); });
}
const sortHand = h => { const order = [1, 0, 3, 2]; return h.slice().sort((a, b) => order.indexOf(E.suit(a)) - order.indexOf(E.suit(b)) || E.rank(a) - E.rank(b)); };
function renderHand() {
  const box = $('#ghand'); if (!R) return;
  const h = sortHand(R.hand.filter(c => c !== R.sent));
  // نفس الورق؟ ما منعيد رسمه، لحتى ما يرجف مع كل تحديث
  const key = h.map(c => c + (R.pub && R.pub.dbl && R.pub.dbl[c] != null ? 'd' : '')).join(',');
  if (key === R.handKey && box.children.length === h.length) return;
  R.handKey = key;
  box.innerHTML = h.map((c, i) => cardHTML(c, R.pub && R.pub.dbl && R.pub.dbl[c] != null ? 'dblg' : '', `style="--i:${i}" role="button" tabindex="0"`)).join('');
  layoutHand();
}
export function layoutHand() {
  const box = $('#ghand'); if (!box) return; const cards = [...box.children], n = cards.length; if (!n) return;
  const W = box.clientWidth - 30, w = cards[0].offsetWidth || 80, step = n > 1 ? Math.min(w * .66, (W - w) / (n - 1)) : 0, x0 = 15 + (W - (step * (n - 1) + w)) / 2, mid = (n - 1) / 2;
  cards.forEach((el, i) => { const k = i - mid; el.style.left = (x0 + i * step) + 'px'; el.style.zIndex = i + 1; el.style.setProperty('--rot', (k * 1.1).toFixed(2) + 'deg'); el.style.setProperty('--arc', (k * k * .3).toFixed(1) + 'px'); });
}
const myTurn = () => R && !R.spec && R.pub && R.pub.phase === 'play' && R.pub.turn === R.seat && !R.sent && !R.busy;
function legalNow() {
  const p = R.pub; if (!myTurn()) return null;
  return E.legal({ ct: p.ct, trick: p.trick || [], board: p.board, hands: { [R.seat]: R.hand } }, R.seat);
}
function markLegal() {
  const box = $('#ghand'), L = legalNow();
  box.classList.toggle('waiting', !!L);
  for (const el of box.children) { const c = +el.dataset.c; el.classList.toggle('off', !!L && !L.includes(c)); el.classList.toggle('on', !!L && L.includes(c)); el.classList.toggle('sel', R.sel === c); }
}

/* ---------- شريط الحالة تحت الطاولة ---------- */
function setStatus(t, mine = false, warn = false) { const el = $('#gstatus'); el.textContent = t; el.hidden = !t; el.classList.toggle('mine', mine); el.classList.toggle('warn', warn); }
function renderBar() {
  if (!R) return;
  const p = R.pub, bar = $('#gbar');
  bar.querySelectorAll('.obtn').forEach(b => b.remove());
  $('#gclaim').hidden = !(p && p.phase === 'play' && p.claimable && !R.claimSent);
  if (R.meta?.st === 'wait') {
    const n = Object.values(R.seats).filter(Boolean).length;
    if (R.spec) { setStatus('عم تتفرّج · ناطرين يبلّشوا'); return; }
    if (R.host) { setStatus(''); bar.insertAdjacentHTML('beforeend', `<button class="btn obtn" data-on="start">${n < 4 ? 'ابدأ (البوتات بتعبي الفاضي)' : 'ابدأ'}</button>`); }
    else setStatus(R.meta.qp ? 'عم ندوّر على لاعبين…' : 'ناطرين صاحب الغرفة يبدأ');
    bar.insertAdjacentHTML('beforeend', `<button class="btn ghost obtn sm2" data-on="invite">ادعُ أصدقاء</button>`);
    return;
  }
  if (R.spec) { bar.insertAdjacentHTML('beforeend', `<button class="btn ghost obtn sm2" data-on="leave">طلاع</button>`); return setStatus('عم تتفرّج'); }
  if (!p) return setStatus('');
  const awayS = Object.keys(p.away || {}).map(Number);
  const waitingAway = awayS.find(s => (p.phase === 'play' && p.turn === s) || (p.phase === 'choose' && p.kingdom === s) || (p.phase === 'double' && p.pend && p.pend[s]));
  if (waitingAway != null) {
    const left = Math.max(0, Math.ceil((p.away[waitingAway] - (Date.now() - R.pubAt)) / 1000));
    setStatus(`ناطرين ${sName(waitingAway)} يرجع · ${left}`, false, true);
    if (R.host) bar.insertAdjacentHTML('beforeend', `<button class="btn obtn sm2" data-on="bot" data-s="${waitingAway}">كمّل ببوت</button><button class="btn ghost obtn sm2" data-on="sub" data-s="${waitingAway}">ادعُ بديل</button>`);
    return;
  }
  if (p.phase === 'play') {
    const sec = p.tl ? Math.max(0, Math.ceil((p.tl - (Date.now() - R.pubAt)) / 1000)) : 0;
    if (p.turn === R.seat && !R.sent) return setStatus((p.ct === 'trix' ? 'دورك · ابني عالطاولة' : 'دورك') + (sec ? ` · ${sec}` : ''), true);
    return setStatus('');
  }
  if (p.phase === 'choose' && p.kingdom !== R.seat) return setStatus(`${sName(p.kingdom)} عم يختار التسماية…`);
  if (p.phase === 'double' && !(p.pend && p.pend[R.seat])) return setStatus('ناطرين التدبيل…');
  setStatus('');
}
function renderTimer() {
  if (!R || !R.pub || R.pub.phase !== 'play') return;
  for (let v = 0; v < 4; v++) $('#seat' + v)?.classList.toggle('turn', abs(v) === R.pub.turn);
}

/* ================= استقبال الحالة والحركات ================= */
function enqueue(pub) { if (!R) return; R.q.push(pub); if (!R.busy) drain(); }
async function drain() {
  if (!R) return;
  R.busy = true;
  while (R && R.q.length) {
    const pub = R.q.shift();
    if (pub.seq <= R.seq && pub.gid === R.pub?.gid) continue;
    const prev = R.pub, anim = prev && pub.gid === prev.gid && pub.seq === R.seq + 1 && pub.ev;
    const wasMine = prev && prev.phase === 'play' && prev.turn === R.seat;
    R.pub = pub; R.seq = pub.seq; R.pubAt = Date.now();
    if (!R.spec && pub.phase === 'play' && pub.turn === R.seat && !wasMine && (!pub.ev || pub.ev.p !== R.seat || pub.ct === 'trix')) { sfx('turn'); buzz(30); }
    if (pub.ev && pub.ev.k === 'deal' && pub.gid === R.kgid ? R.kOwner !== pub.kingdom : pub.ev && pub.ev.k === 'deal') {
      R.kgid = pub.gid; R.kOwner = pub.kingdom;
      const left = E.CONTRACTS[pub.variant].length - (pub.used[pub.kingdom] || []).length;
      setTimeout(() => R && banner(pub.kingdom === R.seat && !R.spec ? 'مملكتك' : 'مملكة ' + sName(pub.kingdom), left === E.CONTRACTS[pub.variant].length ? (left === 2 ? 'تسمايتين' : `${left} تسمايات`) : left === 1 ? 'آخر تسماية' : `بقيله ${left}`), 450);
    }
    if (pub.ev && pub.ev.k === 'play' && pub.ev.p === R.seat) R.sent = null;
    if (anim) await animate(prev, pub); else renderAll();
    track(pub, anim ? prev : null);
  }
  if (R) { R.busy = false; renderHand(); markLegal(); renderBar(); }
}
function renderAll() { renderHud(); renderSeats(); renderCenter(); renderHand(); markLegal(); renderBar(); renderTimer(); phaseSheets(); }
async function animate(prev, p) {
  const ev = p.ev;
  if (ev.k === 'play') {
    const s = ev.p, from = s === R.seat ? rectOf($(`#ghand [data-c="${ev.c}"]`)) || rectOf($('#seat0 .av')) : rectOf($('#seat' + vp(s) + ' .av'));
    renderHud(); for (let q = 0; q < 4; q++) updateSeat(q); renderBar(); renderTimer();
    if (p.ct === 'trix') {
      if (ev.c == null) { bubble(vp(s), 'باس'); sfx('pop'); }
      else { renderBoard(); $('#gboard').hidden = false; const el = $(`#gboard [data-c="${ev.c}"]`); sfx('card'); flyFrom(el, from, { rot: vp(s) === 1 ? -20 : vp(s) === 3 ? 20 : 0 }); if (ev.fin) setTimeout(() => popup(vp(s), [200, 150, 100, 50][ev.fin - 1]), 300); }
      if (s === R.seat) { R.hand = R.hand.filter(c => c !== ev.c); renderHand(); }
      return wait(260);
    }
    if (s === R.seat && R.opt && R.opt.c === ev.c && R.opt.el.isConnected) R.opt = null; // طارت قبل
    else { const tc = document.createElement('div'); tc.className = 'tc p' + vp(s); tc.innerHTML = cardHTML(ev.c, p.dbl && p.dbl[ev.c] != null ? 'dblg' : ''); $('#gtrick').appendChild(tc); sfx('card'); flyFrom(tc.firstElementChild, from, { rot: vp(s) === 1 ? -25 : vp(s) === 3 ? 25 : 0 }); }
    if (s === R.seat) { R.hand = R.hand.filter(c => c !== ev.c); renderHand(); }
    const tr = ev.trick || p.trick; markLead(tr);
    if (!ev.trick) return wait(200);
    await wait(700 * K());
    const W = ev.w, to = rectOf($('#seat' + vp(W) + ' .av'));
    const wi = ev.trick.findIndex(x => x.p === W), wel = $('#gtrick').children[wi]; if (wel) wel.classList.add('win');
    await wait(300 * K()); sfx('sweep');
    await Promise.all([...$$('#gtrick .tc')].map(el => flyTo(el, to)));
    if (!R) return;
    $('#gtrick').innerHTML = '';
    popup(vp(W), ev.lost); for (const [d, b] of ev.bon || []) setTimeout(() => popup(vp(d), b), 350);
    trickMoment(ev.trick, W, p.ct, p.dbl, vp, p.team, R.spec ? null : R.seat);
    if (ev.lost <= -25 && W === R.seat) { buzz(35); sfx('bad'); }
    renderHud(); for (let q = 0; q < 4; q++) updateSeat(q);
    return;
  }
  if (ev.k === 'ct') { renderAll(); bubble(vp(ev.p), E.CNAME[ev.ct] + '!'); return wait(300); }
  if (ev.k === 'claim') { bubble(vp(ev.p), 'فرشت!'); sfx('chime'); await wait(700); renderAll(); return; }
  if (ev.k === 'deal') { renderAll(); $$('#ghand .card').forEach(el => el.classList.add('dealin')); sfx('deal'); return wait(400); }
  renderAll();
}
const wait = ms => new Promise(r => setTimeout(r, ms));

// إحصائياتي وألقابي من الأحداث (كل لاعب بيحسب لحاله)
function track(p, prev) {
  const ev = p.ev, st = S.P.stats, me = R.seat; if (!ev || R.spec) return;
  const done = (() => { try { return JSON.parse(localStorage.getItem('alshilla.xpg') || '{}'); } catch (e) { return {}; } })();
  const mark = k => { done[k] = Date.now(); for (const x in done) if (Date.now() - done[x] > 864e5) delete done[x]; try { localStorage.setItem('alshilla.xpg', JSON.stringify(done)); } catch (e) { } };
  if (ev.k === 'play' && ev.trick && ev.w !== me && !(p.team && ev.w === (me + 2) % 4)) {
    const mine = ev.trick.find(x => x.p === me);
    if (mine && ev.lost <= -25) { if (mine.c === E.KH && E.flags(p.ct).k) st.dumpK = (st.dumpK || 0) + 1; else if (E.isQ(mine.c) && E.flags(p.ct).q) st.dumpQ = (st.dumpQ || 0) + 1; }
  }
  if (ev.k === 'play' && ev.p === me && ev.fin === 1) st.trixFirst = (st.trixFirst || 0) + 1;
  if (ev.k === 'play' && (ev.bon || []).some(([d]) => d === me)) st.dblWin = (st.dblWin || 0) + 1;
  if (ev.k === 'claim' && ev.p === me) st.claims = (st.claims || 0) + 1;
  if (ev.k === 'play' && ev.trick && ev.w === me && E.flags(p.ct).k && ev.trick.some(x => x.c === E.KH)) st.kEat = (st.kEat || 0) + 1;
  if (ev.k === 'end' && p.lastCt && p.lastDs && !done['d' + p.gid + ':' + p.dealNo]) { mark('d' + p.gid + ':' + p.dealNo); S.dealStat(p.lastCt, p.lastDs[me]); }
  if (ev.k === 'end' && p.ct === 'ltoosh' && p.lastDs && p.lastDs[me] === 0) st.cleanL = (st.cleanL || 0) + 1;
  if (ev.k === 'end' && !done[p.gid + ':' + p.dealNo]) { mark(p.gid + ':' + p.dealNo); S.gainXP(15); }
  if (p.phase === 'over' && !done[p.gid]) {
    mark(p.gid);
    const won = wonGame(p);
    st.games++; if (won) st.wins++; P().ostats = P().ostats || { g: 0, w: 0 }; P().ostats.g++; if (won) P().ostats.w++;
    if (p.team) S.mateStat(sName((me + 2) % 4), won);
    S.gainXP((p.variant === 'trix' ? 70 : 45) + (won ? 100 : 0));
    if (won) { confetti(); sfx('win'); }
  }
  S.save();
}
function wonGame(p) {
  const s = p.scores, me = R.seat;
  if (p.team) return s[me] + s[(me + 2) % 4] > s[(me + 1) % 4] + s[(me + 3) % 4];
  return s[me] === Math.max(...s);
}

/* ---------- الشاشات حسب المرحلة ---------- */
function phaseSheets() {
  const p = R.pub; if (!p) return;
  const key = p.gid + ':' + p.dealNo + ':' + p.phase + ':' + (p.phase === 'double' ? !!(p.pend && p.pend[R.seat]) : '') + (p.phase === 'end' ? !!(p.ack && p.ack[R.seat]) : '');
  if (key === R.sheetKey) return;
  R.sheetKey = key; R.sheetHandN = R.hand.length;
  if (R.spec) { hidePick(); return p.phase === 'over' ? overSheet() : closeSheet(); }
  if (p.phase === 'choose' && p.kingdom === R.seat) { closeSheet(); return chooser(); }
  if (p.phase === 'double' && p.pend && p.pend[R.seat]) { closeSheet(); return doubler(); }
  if (p.phase === 'end') { hidePick(); return endSheet(); }
  hidePick();
  if (p.phase === 'over') return overSheet();
  closeSheet();
}
function bigHand(markable = [], on = {}) {
  const h = sortHand(R.hand), n = h.length, W = Math.min(innerWidth, 560) - 64;
  const w = Math.min(84, Math.max(56, W / 4.6)), step = n > 1 ? Math.min(w * .62, (W - w) / (n - 1)) : 0;
  return `<div class="bigh ${markable.length ? 'dmode' : ''}" style="--w:${w.toFixed(0)}px;--ml:${(step - w).toFixed(1)}px">${h.map((c, i) => { const k = i - (n - 1) / 2, m = markable.includes(c);
    return `<button class="bc ${m ? 'dc' : ''} ${on[c] ? 'on' : ''}" ${m ? `data-dc="${c}"` : 'tabindex="-1"'} style="--rot:${(k * 1.3).toFixed(1)}deg;--arc:${(k * k * .35).toFixed(1)}px">${cardHTML(c)}${m ? `<em>${on[c] ? 'مدبّلة ✓' : 'دبّل'}</em>` : ''}</button>`; }).join('')}</div>`;
}
const CDESC = { king: 'الشايب ♥ عليه ‎-75', queens: 'كل بنت عليها ‎-25', diamonds: 'كل ديناري عليها ‎-10', ltoosh: 'كل لطشة عليها ‎-15', trix: 'الأول ‎+200 والتاني ‎+150', complex: 'كل العقوبات مع بعض' };
function chooser() {
  const p = R.pub;
  showPick(chooserHTML({ title: 'اختار التسماية', all: E.CONTRACTS[p.variant], used: p.used[R.seat] || [], CNAME: E.CNAME, CICON, CDESC }), e => {
    const b = e.target.closest('[data-ct]'); if (!b || b.disabled || wasLong(b)) return; buzz(8); hidePick(); send('ct', b.dataset.ct);
  });
}
function doubler() {
  const mine = E.doubleCards(R.pub.ct).filter(c => R.hand.includes(c)), pk = {};
  const draw = () => showPick(doubleHTML(mine, pk), e => {
    const b = e.target.closest('[data-dc]'); if (b) { const c = +b.dataset.dc; pk[c] = !pk[c]; sfx('pop'); buzz(8); draw(); return; }
    if (!e.target.closest('[data-go]')) return; hidePick(); send('dbl', mine.filter(c => pk[c]));
  });
  draw();
}
function teamRows(round, t) {
  const me = R.seat, us = t[me] + t[(me + 2) % 4], them = t[(me + 1) % 4] + t[(me + 3) % 4], cls = (a, b) => a > b ? 'hi' : a < b ? 'lo' : '';
  const r = round ? [round[me] + round[(me + 2) % 4], round[(me + 1) % 4] + round[(me + 3) % 4]] : [null, null];
  return `<div class="trows">${[['نحن', r[0], us, cls(us, them)], ['هم', r[1], them, cls(them, us)]].map(([n, x, tt, c]) => `<div class="trow ${c}"><span class="en">${n}</span>${x == null ? '' : `<b class="ed">${fmt(x)}</b>`}<span class="et">${fmt(tt)}</span></div>`).join('')}</div>`;
}
function endSheet() {
  const p = R.pub, ds = p.lastDs || [0, 0, 0, 0], acked = p.ack && p.ack[R.seat], last = p.dealNo >= p.total;
  const order = [R.seat, (R.seat + 1) % 4, (R.seat + 2) % 4, (R.seat + 3) % 4];
  const body = p.team ? `<div class="ehead t"><span></span><span>هالتسماية</span><span>المجموع</span></div>${teamRows(ds, p.scores)}`
    : `<div class="ehead"><span></span><span></span><span>هالتسماية</span><span>المجموع</span></div>` + order.map(s => `<div class="erow">${avatarHTML(sAv(s), sName(s)[0], 'sm')}<span class="en">${esc(sName(s))}</span><b class="ed">${fmt(ds[s])}</b><span class="et">${fmt(p.scores[s])}</span></div>`).join('');
  sheet(`<h2>خلصت ${E.CNAME[p.lastCt] || ''}</h2>${body}<p class="xpg">+15 خبرة</p>${acked ? '<p class="note" style="text-align:center">ناطرين الباقيين…</p>' : `<button class="btn wide" data-next="1">${last ? 'النتيجة النهائية' : 'التسماية الجاية'}</button>`}`,
    { dismiss: false, cls: 'compact', onClick: e => { if (!e.target.closest('[data-next]')) return; send('ack', 1); e.target.closest('[data-next]').outerHTML = '<p class="note" style="text-align:center">ناطرين الباقيين…</p>'; } });
}
function overSheet() {
  const p = R.pub, won = !R.spec && wonGame(p), s = p.scores;
  const tie = p.team ? s[R.seat] + s[(R.seat + 2) % 4] === s[(R.seat + 1) % 4] + s[(R.seat + 3) % 4] : false;
  const order = [0, 1, 2, 3].sort((a, b) => s[b] - s[a]);
  const body = p.team ? teamRows(null, s) : order.map((x, i) => `<div class="erow ${i === 0 ? 'win' : ''}">${avatarHTML(sAv(x), sName(x)[0], 'sm')}<span class="en">${i + 1}. ${esc(sName(x))}</span><b>${fmt(s[x])}</b></div>`).join('');
  sheet(`<div class="over ${won ? 'won' : 'lost'}"><h2>${R.spec ? 'خلصت اللعبة' : won ? 'مبروك الفوز! 🎉' : tie ? 'تعادل' : 'تدرّب منيح'}</h2>${body}${R.spec ? '' : `<p class="xpg">+${(p.variant === 'trix' ? 70 : 45) + (won ? 100 : 0)} خبرة</p>`}
    <div class="row">${R.spec ? '' : R.host ? '<button class="btn" data-o="again">جولة كمان</button>' : '<p class="note">ناطرين صاحب الغرفة لجولة كمان…</p>'}<button class="btn ghost" data-o="exit">طلاع</button></div></div>`,
    { dismiss: false, cls: 'compact', onClick: e => { const b = e.target.closest('[data-o]'); if (!b) return; closeSheet(); if (b.dataset.o === 'again') hostRestart(); else leave(false); } });
}

/* ---------- الانتظار بالغرفة ---------- */
function renderWait() {
  if (!R) return;
  renderHud(); renderSeats(); renderBar();
  $('#gtrick').innerHTML = ''; $('#gboard').hidden = true; $('#ghand').innerHTML = '';
  if (!$('#gpeek').hidden) $('#gpeek').hidden = true;
}

/* ================= أفعال اللاعب ================= */
function send(k, d) { if (!R) return; N.push(room('mv'), { u: R.me, k, d: d ?? null, at: N.now() }); }
export function tapCard(c) {
  if (!R || R.spec || !R.pub || R.pub.phase !== 'play') return;
  const L = legalNow(), el = $(`#ghand [data-c="${c}"]`);
  if (!L) { R.sel = R.sel === c ? null : c; markLegal(); return; }
  if (!L.includes(c)) { buzz(25); sfx('bad'); if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); } setStatus(R.pub.ct === 'trix' ? 'هالورقة ما بتنبني هلق' : 'لازم تلعب ' + E.SN[E.suit(R.pub.trick[0].c)], false, true); setTimeout(renderBar, 1600); return; }
  if (!S.P.cfg.tap2 || R.sel === c) return playCard(c);
  R.sel = c; buzz(6); sfx('pop'); markLegal();
}
function playCard(c) {
  if (!myTurn()) return;
  R.sent = c; R.sel = null; buzz(8); sfx('card');
  const el = $(`#ghand [data-c="${c}"]`), from = rectOf(el);
  // الورقة بتطير فوراً بدون ما نستنى الرد
  if (R.pub.ct !== 'trix') { const tc = document.createElement('div'); tc.className = 'tc p0'; tc.innerHTML = cardHTML(c, R.pub.dbl && R.pub.dbl[c] != null ? 'dblg' : ''); $('#gtrick').appendChild(tc); flyFrom(tc.firstElementChild, from); R.opt = { c, el: tc }; }
  if (el) { el.remove(); R.handKey = null; layoutHand(); }
  markLegal(); setStatus('');
  send('c', c);
  setTimeout(() => { if (R && R.sent === c) { R.sent = null; if (R.opt && R.opt.c === c) { R.opt.el.remove(); R.opt = null; } renderHand(); markLegal(); renderBar(); } }, 6000);
}
// سحب الورقة لفوق = رمي
(() => {
  let d = null;
  addEventListener('pointerdown', e => { if (!R) return; const el = e.target.closest && e.target.closest('#ghand .card'); if (!el) return; d = { el, c: +el.dataset.c, y: e.clientY, moved: false }; });
  addEventListener('pointermove', e => { if (!R || !d) return; const dy = e.clientY - d.y; if (Math.abs(dy) > 8) d.moved = true; const L = legalNow(); if (d.moved && dy < 0 && L && L.includes(d.c)) d.el.style.translate = `0 ${Math.max(dy, -140)}px`; });
  addEventListener('pointerup', e => { if (!R || !d) return; const x = d; d = null; x.el.style.translate = ''; if (!x.moved) return; R.dragged = Date.now(); const L = legalNow(); if (e.clientY - x.y < -60 && L && L.includes(x.c)) playCard(x.c); });
  addEventListener('pointercancel', () => { if (d) { d.el.style.translate = ''; d = null; } });
})();
export const justDragged = () => R && R.dragged && Date.now() - R.dragged < 350;
export function claim() { if (!R || R.claimSent) return; R.claimSent = true; send('claim', 1); setTimeout(() => R && (R.claimSent = false), 3000); }
export function reactions() {
  if (R.spec) return;
  sheet(phrasesHTML(REACTIONS, EMOJIS, STICKERS), { cls: 'compact phs', onClick: e => {
    const b = e.target.closest('[data-r]'); if (!b) return; closeSheet();
    if (b.dataset.r.startsWith('stk:')) { if (Date.now() - (R.stkAt || 0) < 3000) return toast('استنى شوي قبل الملصق الجاي'); R.stkAt = Date.now(); }
    N.push(room('rx'), { s: R.seat, t: b.dataset.r, at: N.now() }); } });
  $$('#sheetPanel [data-sth]').forEach(el => stickerThumb(el, el.dataset.sth));
}
export function share() {
  const url = location.origin + location.pathname + '#join=' + R.rid, txt = `تعال العب معي تركس بالشلّة! كود الغرفة: ${R.rid}`;
  if (navigator.share) navigator.share({ title: 'الشلّة', text: txt, url }).catch(() => { });
  else { try { navigator.clipboard.writeText(txt + '\n' + url); toast('<b>انتسخ الرابط</b>'); } catch (e) { toast('الكود: ' + R.rid); } }
}
export function menu(settingsHTML) {
  sheet(`<h2>القائمة</h2><div class="menu">
      ${R.pub ? '<button data-m="scores">النتايج</button>' : ''}
      <button data-m="react">ردود سريعة</button><button data-m="share">مشاركة الكود (${esc(R.rid)})</button><button data-m="rules">القوانين</button></div>${settingsHTML}
    <div class="row"><button class="btn ghost danger" data-m="exit">طلاع من الغرفة</button></div>`,
    { cls: 'compact', onClick: e => { const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m;
      if (m === 'scores') scores(); if (m === 'react') reactions(); if (m === 'share') { closeSheet(); share(); } if (m === 'rules') hooks.rules(); if (m === 'exit') { closeSheet(); leave(true); } } });
}
export function scores() {
  const p = R.pub; if (!p) return;
  const t = totals(), cols = p.team ? ['نحن', 'هم'] : [0, 1, 2, 3].map(sName), row = d => p.team ? [d[R.seat] + d[(R.seat + 2) % 4], d[(R.seat + 1) % 4] + d[(R.seat + 3) % 4]] : d;
  sheet(`<h2>النتايج</h2>${p.team ? teamRows(null, t) : ''}${histHTML({ hist: p.hist || [], cols, row, name: sName, total: t, CNAME: E.CNAME, CICON })}`, { cls: 'compact' });
}
// ضغطة على كرسي: صاحب الغرفة بيدير الكراسي بالانتظار، وغير هيك ردود سريعة
export function seatTap(v) {
  if (!R) return;
  const s = abs(v), x = R.seats[s];
  if (R.spec) return;
  if (R.host && R.meta?.st !== 'wait' && x && x.u && x.u !== R.me) {
    return sheet(`<h2>${esc(sName(s))}</h2><div class="col"><button class="btn" data-k="r">ردود سريعة</button><button class="btn danger" data-k="kick">اطرده وحط بوت</button></div>`, { cls: 'compact', onClick: e => {
      const b = e.target.closest('[data-k]'); if (!b) return; closeSheet(); if (b.dataset.k === 'r') return reactions(); kickSeat(s); } });
  }
  if (R.meta?.st !== 'wait' || !R.host) { if (x || R.meta?.st !== 'wait') return reactions(); return inviteSheet(); }
  const btn = (k, t, cls = 'ghost') => `<button class="btn ${cls}" data-sm="${k}">${t}</button>`;
  let body = '';
  if (!x) body = btn('invite', 'ادعُ صديق', '') + btn('bot', 'حط بوت') + (s !== R.seat ? btn('move', 'انقل لهون') : '');
  else if (x.b) body = btn('free', 'شيل البوت');
  else if (x.u !== R.me) body = btn('swap', 'بدّل مكانك معه') + btn('kick', 'اطرد', 'danger');
  else return;
  sheet(`<h2>${x ? esc(sName(s)) : 'كرسي فاضي'}</h2><div class="col">${body}</div>`, { cls: 'compact', onClick: async e => {
    const b = e.target.closest('[data-sm]'); if (!b) return; const k = b.dataset.sm; closeSheet();
    if (k === 'invite') return inviteSheet();
    if (k === 'bot') { const used = Object.values(R.seats).filter(y => y && y.b).map(y => y.b); const id = BOT_IDS.filter(b => !used.includes(b)).sort(() => Math.random() - .5)[0]; await N.set(room('seats/' + s), { b: id }); }
    if (k === 'kick') return kickSeat(s);
    if (k === 'free') await N.remove(room('seats/' + s));
    if (k === 'move') { const mine = R.seats[R.seat]; await N.update(room('seats'), { [s]: mine, [R.seat]: null }); await moveSelf(s); }
    if (k === 'swap') { const mine = R.seats[R.seat]; await N.update(room('seats'), { [s]: mine, [R.seat]: x }); await moveSelf(s); }
    lobbyFree();
  } });
}
// الطرد: المدير بيطلّعه وما بيقدر يرجع لنفس الغرفة
async function kickSeat(s) {
  const x = R.seats[s]; if (!R.host || !x || !x.u || x.u === R.me) return;
  await N.set(room('ban/' + x.u), true);
  if (R.meta?.st === 'wait') { await N.remove(room('seats/' + s)); lobbyFree(); } else hostToBot(s);
  toast(`طلّعت ${esc(sName(s))}`);
}
async function moveSelf(s) { R.seat = s; await N.set(room('pres/' + R.me), { s, at: N.now() }); renderSeats(); renderWait(); }
export function inviteSheet() {
  const F = hooks.friends();
  sheet(`<h2>ادعُ صديق</h2>${F.length ? `<div class="list">${F.map(f => `<div class="pr"><span class="avw">${avatarHTML(f.avatar, (f.name || f.username || 'أ')[0])}${f.online ? '<i class="dot"></i>' : ''}</span><span class="tx"><b>${esc(f.name || f.username)}</b><small>${f.online ? '<span class="on-t">متصل هلق</span>' : 'مو متصل'}</small></span><button class="btn sm2" data-inv="${f.uid}">ادعُ</button></div>`).join('')}</div>` : '<p class="note">ما عندك أصدقاء لسا. ضيفهم من صفحة الأصدقاء، أو شارك الكود.</p>'}
    <button class="btn ghost wide" data-sh="1" style="margin-top:12px">مشاركة الكود (${esc(R.rid)})</button>`,
    { cls: 'compact', onClick: async e => {
      if (e.target.closest('[data-sh]')) { closeSheet(); return share(); }
      const b = e.target.closest('[data-inv]'); if (!b) return; b.disabled = true; b.textContent = 'انبعتت ✓';
      await N.set(`inv/${b.dataset.inv}/${R.rid}`, { f: R.me, n: (P().name || '').slice(0, 20), m: R.meta.mode, at: N.now() });
    } });
}
export function barAction(k, s) {
  if (!R) return;
  if (k === 'start' && R.host) return hostStart();
  if (k === 'share') return share();
  if (k === 'invite') return inviteSheet();
  if (k === 'leave') return leave(false);
  if (k === 'bot' && R.host) return hostToBot(+s);
  if (k === 'sub') return inviteSheet();
}

/* ---------- فقاعات ونقاط ---------- */
function anchor(v) { const tb = $('#gtable').getBoundingClientRect(), r = $('#seat' + v + ' .av').getBoundingClientRect(); return { x: r.left - tb.left + r.width / 2, y: r.top - tb.top, h: r.height }; }
function bubble(v, text) {
  if (!R) return;
  if (text.startsWith('stk:')) return stickerAt(v, text.slice(4), audioOut()); const a = anchor(v), tb = $('#gtable').getBoundingClientRect(), b = document.createElement('div');
  b.className = 'bubble'; b.textContent = text; $('#gbub').appendChild(b);
  const w = b.offsetWidth, h = b.offsetHeight, x = Math.min(Math.max(a.x, w / 2 + 8), tb.width - w / 2 - 8);
  let y = v === 2 ? a.y + a.h + 30 : a.y - h - 8; y = Math.min(Math.max(y, 6), tb.height - h - 6);
  b.style.left = x + 'px'; b.style.top = y + 'px'; setTimeout(() => b.remove(), 2600);
}
function popup(v, n) {
  if (!n || !R) return; const a = anchor(v), tb = $('#gtable').getBoundingClientRect(), b = document.createElement('div');
  b.className = 'pop ' + (n < 0 ? 'neg' : 'posv'); b.textContent = fmt(n); b.style.left = a.x + 'px'; b.style.top = Math.min(a.y + 10, tb.height - 30) + 'px';
  $('#gbub').appendChild(b); setTimeout(() => b.remove(), 1600);
}

/* =====================================================================
   صاحب الغرفة (المرجع)
   ===================================================================== */
function becomeHost() {
  R.host = { M: null, timer: 0, tok: 0, unsub: null, qpT: 0, stepping: false };
  R.host.unsub = N.onAdded(room('mv'), (k, v) => { hostMove(v); N.remove(room('mv/' + k)); });
  if (R.meta.st === 'wait') { if (R.meta.qp) R.host.qpT = setTimeout(() => { if (R && R.host && R.meta.st === 'wait') hostStart(); }, QP_MS); lobbyFree(); }
  else N.get(room('sec')).then(j => { if (!R || !R.host) return; if (j) { R.host.M = JSON.parse(j); R.host.M.dl = 0; R.host.M.seq = Math.max(R.host.M.seq, R.seq); publish(); hostPres(); hostResume(); } });
  renderBar();
}
function stopHost(r) { if (!r || !r.host) return; clearTimeout(r.host.timer); clearTimeout(r.host.qpT); r.host.tok++; try { r.host.unsub && r.host.unsub(); } catch (e) { } r.host = null; }
const H = () => R && R.host;
const M = () => R && R.host && R.host.M;
// مؤقّت واحد للمرجع: أي حدث جديد بيلغي اللي قبله
function hLater(fn, ms) { const h = H(); if (!h) return; clearTimeout(h.timer); const t = ++h.tok; h.timer = setTimeout(() => { if (H() && H().tok === t) fn(); }, ms); }
function lobbyFree() { if (!R?.host || !R.meta?.pub || R.meta.st !== 'wait') return; const f = [0, 1, 2, 3].filter(s => !R.seats[s]).length; N.update('lobby/' + R.rid, { f, at: N.now() }); }
function hostSeats() {
  const m = M(); if (!m) { if (R.meta?.st === 'wait') { lobbyFree(); if (R.meta.qp && [0, 1, 2, 3].every(s => R.seats[s])) setTimeout(() => R?.host && R.meta.st === 'wait' && hostStart(), 1500); } return; }
  // بديل قعد مكان حدا طلع
  let ch = false;
  for (let s = 0; s < 4; s++) { const x = R.seats[s]; if (x && x.u && !x.away && m.seats[s].u !== x.u) { m.seats[s] = { u: x.u }; delete m.away[s]; ch = true; } }
  if (ch) { publish(); hostResume(); }
}
function hostPres() {
  const m = M(); if (!m || m.phase === 'over') return;
  let ch = false;
  for (let s = 0; s < 4; s++) {
    const x = m.seats[s]; if (!x.u || x.u === R.me) continue;
    const here = !!R.pres[x.u];
    if (!here && m.away[s] == null) { m.away[s] = Date.now() + AWAY_MS; N.update(room('seats/' + s), { away: true }); ch = true; }
    if (here && m.away[s] != null) { delete m.away[s]; N.update(room('seats/' + s), { away: null }); ch = true; }
  }
  if (ch) { publish(); hostResume(); }
}
function hostToBot(s) {
  const m = M(); if (!m || !m.seats[s].u) return;
  const used = m.seats.filter(x => x.b).map(x => x.b), id = BOT_IDS.filter(b => !used.includes(b)).sort(() => Math.random() - .5)[0];
  m.seats[s] = { b: id }; delete m.away[s]; N.set(room('seats/' + s), { b: id });
  publish(); hostResume();
}
function checkAway() {
  const m = M(); if (!m) return;
  for (const s in m.away) if (Date.now() > m.away[s]) hostToBot(+s);
}

async function hostStart() {
  if (!R?.host) return;
  clearTimeout(R.host.qpT);
  const used = Object.values(R.seats).filter(x => x && x.b).map(x => x.b), free = BOT_IDS.filter(b => !used.includes(b)).sort(() => Math.random() - .5);
  const upd = {};
  for (let s = 0; s < 4; s++) if (!R.seats[s]) upd[s] = { b: free.shift() };
  if (Object.keys(upd).length) await N.update(room('seats'), upd);
  const seats = [0, 1, 2, 3].map(s => { const x = upd[s] || R.seats[s]; return x.b ? { b: x.b } : { u: x.u }; });
  const md = MODES.find(m => m.id === R.meta.mode) || MODES[0];
  R.host.M = { gid: N.key(), seq: 0, mode: md.id, variant: md.variant, team: md.team, seats, scores: [0, 0, 0, 0], used: [[], [], [], []], kingdom: 0, dealNo: 0,
    total: 4 * E.CONTRACTS[md.variant].length, hist: [], phase: 'deal', hands: null, st: null, know: null, pend: {}, ack: {}, away: {}, claimable: false, ev: null, dl: 0, lastDs: null, lastCt: null };
  await N.update(room('meta'), { st: 'play' }); if (R.meta.pub) N.remove('lobby/' + R.rid);
  hostDeal();
}
function hostRestart() {
  const m = M(); if (!m) return;
  m.gid = N.key(); m.scores = [0, 0, 0, 0]; m.used = [[], [], [], []]; m.kingdom = 0; m.dealNo = 0; m.hist = []; m.lastDs = null; m.lastCt = null;
  N.update(room('meta'), { st: 'play' });
  hostDeal();
}
function hostResume() {
  const m = M(); if (!m) return;
  if (m.phase === 'choose') return hostChooseWait();
  if (m.phase === 'double') { hLater(() => hostDoublesDone(true), DBL_MS); return publish(); }
  if (m.phase === 'play') return hostStep();
  if (m.phase === 'end') return hLater(hostNext, END_MS);
}
const isBot = s => !!M().seats[s].b;
const humanUids = () => M().seats.filter(x => x.u).map(x => x.u);

// النشر: الحالة العامة للكل، وورق كل لاعب إله لحاله، ونسخة كاملة للمرجع اللي بعده
function publish() {
  const m = M(); if (!m) return;
  const st = m.st, now = Date.now(), hands = st ? st.hands : m.hands;
  const pub = {
    gid: m.gid, seq: ++m.seq, mode: m.mode, variant: m.variant, team: m.team, phase: m.phase, kingdom: m.kingdom, dealNo: m.dealNo, total: m.total,
    used: m.used, scores: m.scores, hist: m.hist, lastDs: m.lastDs, lastCt: m.lastCt,
    ct: st ? st.ct : null, ds: st ? st.ds : null, turn: st ? st.turn : null, trick: st ? st.trick : [], board: st ? st.board : null, dbl: st ? st.dbl : {}, shown: st ? st.shown || null : null,
    finish: st ? st.finish : [], played: st ? st.played : [], last: st ? st.last : null, counts: hands ? hands.map(h => h.length) : [0, 0, 0, 0],
    claimable: !!m.claimable, ev: m.ev, pend: m.pend, ack: m.ack, tl: m.dl ? Math.max(0, m.dl - now) : 0,
    away: Object.fromEntries(Object.entries(m.away).map(([s, t]) => [s, Math.max(0, t - now)])),
  };
  m.ev = null;
  const upd = { pub: { j: JSON.stringify(pub), seq: pub.seq }, sec: JSON.stringify(m) };
  const lh = H().lastHand || (H().lastHand = {});
  m.seats.forEach((x, s) => { if (x.u) { const j = JSON.stringify(hands ? hands[s] : []); if (lh[x.u] !== j) { upd['hand/' + x.u] = j; lh[x.u] = j; } } });
  N.update(room(), upd);
}
function hostDeal() {
  const m = M(); m.dealNo++; m.hands = E.dealCards();
  if (m.dealNo === 1) m.kingdom = m.hands.findIndex(h => h.includes(E.cid(1, 7))); // أول مملكة: اللي معه سبعة الكبة
  m.st = null; m.phase = 'choose'; m.claimable = false; m.pend = {}; m.ack = {}; m.ev = { k: 'deal' };
  hostChooseWait();
}
function hostChooseWait() {
  const m = M(), o = m.kingdom;
  if (isBot(o)) {
    m.dl = 0; publish();
    const avail = E.CONTRACTS[m.variant].filter(c => !m.used[o].includes(c)), t = H().tok;
    think('contract', { hand: m.hands[o], avail, owner: o, team: m.team, opts: { samples: 40 } }).then(({ ct }) => { if (H() && H().tok === t) hLater(() => hostChoose(o, ct), botDelay() + 500); });
    return;
  }
  m.dl = Date.now() + CHOOSE_MS; publish();
  hLater(() => { // ما اختار؟ البوت بيختار عنه
    if (m.away[o] != null) return hostChooseWait();
    const avail = E.CONTRACTS[m.variant].filter(c => !m.used[o].includes(c));
    think('contract', { hand: m.hands[o], avail, owner: o, team: m.team, opts: { samples: 30 } }).then(({ ct }) => M() === m && m.phase === 'choose' && hostChoose(o, ct));
  }, CHOOSE_MS + 500);
}
async function hostChoose(s, ct) {
  const m = M(); if (!m || m.phase !== 'choose' || s !== m.kingdom || m.used[s].includes(ct) || !E.CONTRACTS[m.variant].includes(ct)) return;
  m.used[s].push(ct); m.st = E.newDeal(ct, s, m.hands); m.st.team = m.team; m.know = A.newKnow(); m.claimable = false;
  if (m.team && ct === 'trix') { m.st.shown = {}; for (let q = 0; q < 4; q++) for (const c of m.st.hands[q]) if (E.rank(c) === 2) m.st.shown[c] = q; }
  m.ev = { k: 'ct', p: s, ct }; m.phase = 'double'; m.pend = {};
  if (E.canDouble(ct)) {
    const tok = H().tok;
    for (let q = 0; q < 4; q++) {
      const mine = E.doubleCards(ct).filter(c => m.st.hands[q].includes(c)); if (!mine.length) continue;
      if (isBot(q)) { const res = await think('double', { st: m.st, p: q, cards: mine, opts: { samples: 40, bias: PERSONAS[m.seats[q].b]?.bias || 0 } }); if (!H() || H().tok !== tok) return; for (const r of res) if (r.yes) m.st.dbl[r.c] = q; }
      else m.pend[q] = true;
    }
  }
  if (Object.keys(m.pend).length) { m.dl = Date.now() + DBL_MS; publish(); hLater(() => hostDoublesDone(true), DBL_MS + 500); }
  else { m.dl = 0; publish(); hLater(hostAfterDouble, 700); }
}
function hostDouble(s, cards) {
  const m = M(); if (!m || m.phase !== 'double' || !m.pend[s]) return;
  for (const c of cards || []) if (E.doubleCards(m.st.ct).includes(c) && m.st.hands[s].includes(c)) m.st.dbl[c] = s;
  delete m.pend[s];
  if (!Object.keys(m.pend).length) hostAfterDouble(); else publish();
}
function hostDoublesDone() { const m = M(); if (!m || m.phase !== 'double') return; m.pend = {}; hostAfterDouble(); }
function hostAfterDouble() { const m = M(); m.phase = 'play'; m.pend = {}; m.dl = 0; hostStep(); }

function hostStep() {
  const m = M(); if (!m || m.phase !== 'play') return;
  const st = m.st; if (st.over) return hostEndDeal();
  checkAway();
  const p = st.turn, tok = H().tok;
  hostClaimCheck();
  if (m.away[p] != null && !isBot(p)) { m.dl = 0; publish(); hLater(hostStep, 2000); return; } // ناطرينه يرجع
  const L = E.legal(st, p);
  if (st.ct === 'trix' && !L.length) { m.dl = 0; publish(); hLater(() => hostPlay(p, null), 800); return; }
  if (isBot(p) || L.length === 1 && st.ct !== 'trix' && isBot(p)) {
    m.dl = 0; publish(); const t0 = performance.now();
    botMove(p).then(c => { if (H() && H().tok === tok) hLater(() => hostPlay(p, c), Math.max(0, botDelay() - (performance.now() - t0))); });
    return;
  }
  m.dl = Date.now() + turnMs(); publish();
  hLater(() => botMove(p, 40).then(c => { if (M() === m && m.st === st && st.turn === p) hostPlay(p, c); }), turnMs() + 300); // خلص وقته: النظام بيلعب عنه
}
async function botMove(p, budget = 160) {
  const m = M(), st = m.st, L = E.legal(st, p); if (!L.length) return null; if (L.length === 1) return L[0];
  let ev = await think('pimc', { st, know: m.know, p, opts: { budget, minS: budget > 100 ? 16 : 8 } });
  if (m.team && st.ct !== 'trix' && st.trick.length) {
    const w = E.trickWinner(st.trick), mate = (p + 2) % 4, risky = w.p === mate || !st.trick.some(x => x.p === mate);
    if (risky) { const safe = ev.filter(e => !E.penParts(st, e.c).pen); if (safe.length && safe.length < ev.length) ev = safe; }
  }
  if (m.team) { st.team = true; const e0 = ev[0]; ev = A.conventions(st, m.know, p, ev, !!(m.seats[(p + 2) % 4] && m.seats[(p + 2) % 4].u && !m.seats[(p + 2) % 4].b)); if (ev[0] !== e0 || !st.trick.length) return ev[0].c; }
  const best = ev[0].v, near = ev.filter(e => e.v >= best - 1.5).map(e => e.c), style = m.seats[p].b ? PERSONAS[m.seats[p].b]?.style : null;
  if (near.length > 1 && style === 'high') return near.sort((a, b) => E.rank(b) - E.rank(a))[0];
  if (near.length > 1 && style === 'low') return near.sort((a, b) => E.rank(a) - E.rank(b))[0];
  return ev[0].c;
}
function hostPlay(p, c) {
  const m = M(); if (!m || m.phase !== 'play') return;
  const st = m.st;
  if (st.over || p !== st.turn) return;
  const L = E.legal(st, p);
  if (c == null ? (st.ct !== 'trix' || L.length) : !L.includes(c)) return;
  A.observe(m.know, st, p, c);
  const ev = E.play(st, c);
  m.dl = 0;
  m.ev = { k: 'play', p, c, fin: ev.finished || 0 };
  if (ev.trick) Object.assign(m.ev, { trick: ev.trick, w: ev.winner, lost: ev.lost, bon: ev.bonuses });
  publish();
  if (st.over) return hLater(hostEndDeal, ev.trick ? 1500 * K() + 300 : 1000);
  if (st.ct === 'trix') return hLater(hostStep, (c == null ? 500 : 320) * K());
  hLater(hostStep, ev.trick ? 1450 * K() + 200 : 280);
}
function hostClaimCheck() {
  const m = M(), st = m.st; if (m.claimable || st.over) return;
  const left = st.hands.reduce((a, h) => a + h.length, 0);
  if (left < 4 || left > (st.ct === 'trix' ? 18 : 22)) return;
  const d = m.dealNo, g = m.gid;
  think('det', { st, limit: 18000 }).then(det => { const mm = M(); if (!mm || mm.gid !== g || mm.dealNo !== d || mm.phase !== 'play' || mm.claimable || !det) return; mm.claimable = true; publish(); });
}
function hostClaim(s) {
  const m = M(); if (!m || m.phase !== 'play' || !m.claimable || m.st.over) return;
  E.finishAny(m.st); m.ev = { k: 'claim', p: s }; m.dl = 0; publish();
  hLater(hostEndDeal, 1000);
}
function hostEndDeal() {
  const m = M(); if (!m || m.phase === 'end') return;
  const st = m.st;
  m.hist.push({ o: m.kingdom, ct: st.ct, ds: st.ds.slice() });
  for (let q = 0; q < 4; q++) m.scores[q] += st.ds[q];
  m.lastDs = st.ds.slice(); m.lastCt = st.ct;
  m.phase = 'end'; m.ack = {}; m.claimable = false; m.ev = { k: 'end' }; m.dl = Date.now() + END_MS;
  publish();
  hLater(hostNext, END_MS + 500);
}
function hostAck(s) {
  const m = M(); if (!m || m.phase !== 'end') return;
  m.ack[s] = 1;
  const need = m.seats.map((x, q) => q).filter(q => m.seats[q].u && R.pres[m.seats[q].u] && m.away[q] == null);
  if (need.every(q => m.ack[q])) hostNext(); else publish();
}
function hostNext() {
  const m = M(); if (!m || m.phase !== 'end') return;
  if (m.dealNo >= m.total) { m.phase = 'over'; m.ev = { k: 'over' }; m.dl = 0; publish(); N.update(room('meta'), { st: 'over' }); return; }
  if (m.used[m.kingdom].length === E.CONTRACTS[m.variant].length) m.kingdom = (m.kingdom + 1) % 4;
  hostDeal();
}
function hostMove(v) {
  const m = M(); if (!m || !v) return;
  const s = m.seats.findIndex(x => x.u === v.u); if (s < 0) return;
  if (v.k === 'c' && m.phase === 'play' && m.st.turn === s) return hostPlay(s, v.d);
  if (v.k === 'ct') return hostChoose(s, v.d);
  if (v.k === 'dbl') return hostDouble(s, Array.isArray(v.d) ? v.d : []);
  if (v.k === 'claim') return hostClaim(s);
  if (v.k === 'ack') return hostAck(s);
}

addEventListener('resize', () => { if (R) layoutHand(); });

addEventListener('resize', () => { if (R && R.pub && R.pub.ct === 'trix') layoutBoard(); });

// ضغطة مطوّلة على وسط الطاولة: آخر لطشة
(() => {
  let tm = 0; const hide = () => { clearTimeout(tm); if (R) $('#gpeek').hidden = true; };
  $('#gtable').addEventListener('pointerdown', e => {
    if (!R || !R.pub || R.pub.ct === 'trix' || !R.pub.last || e.target.closest('.seat') || e.target.closest('#gpick')) return;
    tm = setTimeout(() => { const lt = R.pub.last; $('#gpeek').innerHTML = `<b>آخر لطشة · أكلها ${esc(sName(lt.w))}</b>` + lt.t.map(x => `<div class="tc p${vp(x.p)}">${cardHTML(x.c)}</div>`).join(''); $('#gpeek').hidden = false; buzz(8); }, 260);
  });
  addEventListener('pointerup', hide); addEventListener('pointercancel', hide);
})();
export const spectating = () => !!(R && R.spec);
export const speeds = SPD_N;

// إذا صاحب الغرفة طلع من التطبيق، بيسلّم الغرفة لأول لاعب موجود لحتى ما توقف اللعبة
function handOff() {
  if (!R || !R.host || R.spec || R.meta?.st !== 'play') return;
  const other = Object.entries(R.seats).filter(([, x]) => x && x.u && x.u !== R.me && R.pres[x.u]).map(([s, x]) => ({ s: +s, u: x.u })).sort((a, b) => a.s - b.s)[0];
  if (!other) return;
  try { publish(); } catch (e) { }
  N.update(room('meta'), { host: other.u }).catch(() => { });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) handOff(); });
addEventListener('pagehide', handOff);
