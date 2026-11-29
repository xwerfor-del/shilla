// الشلّة — المباراة: التحكم والعرض والحركة
import * as E from './engine.js';
import * as A from './ai.js';
import { PERSONAS, BOT_IDS, TABLES, MODES, REACTIONS } from './data.js';
import * as S from './store.js';
import { fxCfg, sfx, buzz, cardHTML, backHTML, flyFrom, flyTo, ghost, rectOf, wait, K, reduced, confetti, countUp, ambient } from './fx.js';
import { $, $$, esc, fmt, sheet, closeSheet, toast, avatarHTML } from './ui.js';

const SNAP = 'alshilla.game.v1';
const HAND_ORDER = [1, 0, 3, 2]; // كبة، بستوني، ديناري، سباتي: أحمر، أسود، أحمر، أسود
const sortHand = h => h.slice().sort((a, b) => HAND_ORDER.indexOf(E.suit(a)) - HAND_ORDER.indexOf(E.suit(b)) || E.rank(a) - E.rank(b));
const botDelay = () => ({ slow: 1150, normal: 760, fast: 420 })[fxCfg.speed] || 760;
const pick = a => a[(Math.random() * a.length) | 0];
let G = null, hooks = { onExit() { }, onDone() { } };
export const setHooks = h => Object.assign(hooks, h);
export const current = () => G;
export const hasSnapshot = () => { try { return !!localStorage.getItem(SNAP); } catch (e) { return false; } };
export const snapshotInfo = () => { try { const g = JSON.parse(localStorage.getItem(SNAP)); return g && { mode: MODES.find(m => m.id === g.mode), deal: g.dealNo, total: g.total, coach: g.coach }; } catch (e) { return null; } };
const later = (fn, ms) => { const t = G.tok; setTimeout(() => { if (G && G.tok === t && !G.paused) fn(); else if (G && G.tok === t) G.q.push(fn); }, ms); };
function snap() { if (!G) return; try { const { q, ...g } = G; localStorage.setItem(SNAP, JSON.stringify({ ...g, paused: false, busy: false })); } catch (e) { } }
export function clearSnap() { try { localStorage.removeItem(SNAP); } catch (e) { } }

const pName = p => G.players[p].name;
const pAv = p => G.players[p].av ? `a-${G.players[p].av}.jpg` : (p === 0 ? S.P.avatar : '');
const persona = p => PERSONAS[G.players[p].id];
const say = (p, text) => bubble(p, text);
const sayPh = (p, key) => { if (p === 0) return; const ph = persona(p)?.ph[key]; if (ph) say(p, pick(ph)); };

/* ================= بدء واستئناف ================= */
export function start(modeId, { coach = false } = {}) {
  const m = MODES.find(x => x.id === modeId) || MODES[0];
  const bots = BOT_IDS.slice().sort(() => Math.random() - .5).slice(0, 3);
  G = {
    v: 1, tok: Math.random(), mode: m.id, variant: m.variant, team: m.team, coach, table: S.P.cfg.table,
    players: [{ id: 'me', name: S.P.name || 'أنت' }, ...bots.map(id => ({ id, name: PERSONAS[id].name, av: PERSONAS[id].av }))],
    kingdom: 0, used: [[], [], [], []], dealNo: 0, total: 4 * E.CONTRACTS[m.variant].length, scores: [0, 0, 0, 0], hist: [],
    hands: null, st: null, know: null, phase: 'deal', dec: [], moves: 0, good: 0, q: [], paused: false, busy: false,
  };
  openScreen(); newDeal();
}
export function resume() {
  try { G = JSON.parse(localStorage.getItem(SNAP)); } catch (e) { G = null; }
  if (!G) return false;
  G.tok = Math.random(); G.q = []; G.paused = false; G.busy = false; G.players[0].name = S.P.name || 'أنت';
  openScreen(); renderAll();
  if (G.phase === 'deal' || G.phase === 'choose') { G.phase = 'choose'; if (owner() === 0) showChooser(); else botChoose(); }
  else if (G.phase === 'double') showDouble();
  else if (G.phase === 'end') showEnd();
  else if (G.phase === 'over') gameOver();
  else step();
  return true;
}
export function pause() { if (G) { G.paused = true; snap(); } }
export function unpause() {
  if (!G) return; G.paused = false; const q = G.q; G.q = []; q.forEach(f => f());
}
const owner = () => G.kingdom;

/* ================= الشاشة ================= */
function openScreen() {
  document.body.classList.add('ingame'); $('#game').hidden = false;
  const t = TABLES.find(x => x.id === G.table) || TABLES[0];
  $('#gtable').dataset.table = t.id; $('#gbg').src = `t-${t.id}.jpg`;
  document.documentElement.style.setProperty('--bk1', t.bk || '#7A2E1E');
  ambient($('#gfx'), t);
  $('#gcoach').hidden = !G.coach;
  renderSeats(); renderMe(); renderHud(); renderScore();
}
export function closeScreen() { document.body.classList.remove('ingame'); $('#game').hidden = true; }
function renderAll() {
  renderSeats(); renderMe(); renderHud(); renderScore(); renderHand(false); renderCenter();
}
const SEATPOS = ['', 'right', 'top', 'left'];
function renderSeats() {
  for (let p = 1; p <= 3; p++) {
    const el = $('#seat' + p);
    el.innerHTML = `<div class="fan"></div><div class="av">${avatarHTML(pAv(p), pName(p)[0])}<svg class="ring" viewBox="0 0 60 60"><circle cx="30" cy="30" r="27"/></svg></div><div class="pill ${G.team && p === 2 ? 'mate' : ''}">${esc(pName(p))}</div><div class="tags"></div>`;
    updateSeat(p);
  }
}
function handCount(p) { return G.st ? G.st.hands[p].length : (G.hands ? 13 : 0); }
function updateSeat(p) {
  const el = $('#seat' + p); if (!el) return;
  const n = G.phase === 'deal' ? 0 : handCount(p), fan = el.querySelector('.fan');
  if (fan.childElementCount !== n) fan.innerHTML = Array.from({ length: n }, (_, i) => `<i style="--a:${((i - (n - 1) / 2) * 7).toFixed(1)}deg"></i>`).join('');
  const tags = [];
  if (G.st) {
    for (const k in G.st.dbl) if (G.st.dbl[k] === p && !G.st.played.includes(+k)) tags.push(`<span class="tag dbl">كاشف ${E.RL(E.rank(+k))}${E.SU[E.suit(+k)]}</span>`);
    if (G.st.ct === 'trix' && G.st.finish.includes(p)) tags.push(`<span class="tag pos">${['الأول', 'الثاني', 'الثالث', 'الرابع'][G.st.finish.indexOf(p)]}</span>`);
  }
  el.querySelector('.tags').innerHTML = tags.join('');
}
function renderMe() {
  $('#gmeav').innerHTML = avatarHTML(S.P.avatar, (S.P.name || 'أ')[0]);
  $('#gmename').textContent = S.P.name || 'أنت';
  $('#ghint').hidden = !G.coach;
}
function renderHud() {
  const ct = G.st?.ct;
  $('#gtitle').textContent = ct ? E.CNAME[ct] : 'اختيار العقد';
  const dbl = G.st ? Object.keys(G.st.dbl).filter(k => !G.st.played.includes(+k)).map(k => E.RL(E.rank(+k)) + E.SU[E.suit(+k)]) : [];
  $('#gsub').textContent = `الجولة ${Math.max(1, G.dealNo)} من ${G.total} · ${owner() === 0 ? 'مملكتك' : 'مملكة ' + pName(owner())}` + (dbl.length ? ` · مكشوف: ${dbl.join(' ')}` : '');
}
function renderScore() {
  const s = G.scores.map((v, i) => v + (G.st && G.phase !== 'end' && G.phase !== 'over' ? G.st.ds[i] : 0));
  $('#gscore').innerHTML = G.team
    ? `<div class="tm"><span>نحن</span><b>${fmt(s[0] + s[2])}</b></div><div class="tm"><span>هم</span><b>${fmt(s[1] + s[3])}</b></div>`
    : `<span class="t">${fmt(s[2])}</span><span class="r">${fmt(s[1])}</span><span class="l">${fmt(s[3])}</span><span class="b">${fmt(s[0])}</span>`;
  $('#gscore').classList.toggle('team', G.team);
}
function setTurn(p) {
  for (let q = 1; q <= 3; q++) { const el = $('#seat' + q); el.classList.toggle('turn', q === p); if (q === p) { el.style.setProperty('--dur', botDelay() + 'ms'); const r = el.querySelector('.ring circle'); r.style.animation = 'none'; void r.getBoundingClientRect(); r.style.animation = ''; } }
  $('#gme').classList.toggle('turn', p === 0);
  setStatus(p === 0 ? (G.st?.ct === 'trix' ? 'دورك — ابنِ على الطاولة' : 'دورك') : '');
}
function setStatus(t, claim = false) {
  $('#gstatus').textContent = t; $('#gstatus').hidden = !t || claim; $('#gclaim').hidden = !claim;
}

/* ---------- اليد ---------- */
function myHand() { return G.st ? G.st.hands[0] : (G.hands ? G.hands[0] : []); }
function renderHand(dealIn) {
  const h = sortHand(G.phase === 'deal' ? [] : myHand()), box = $('#ghand');
  box.innerHTML = h.map((c, i) => cardHTML(c, (dealIn ? 'dealin ' : '') + (G.st && G.st.dbl[c] != null ? 'dblg' : ''), `style="--i:${i}" role="button" tabindex="0"`)).join('');
  layoutHand(); markLegal();
}
export function layoutHand() {
  const box = $('#ghand'); if (!box) return; const cards = [...box.children], n = cards.length; if (!n) return;
  const W = box.clientWidth, w = cards[0].offsetWidth || 80, step = n > 1 ? Math.min(w * .74, (W - w - 4) / (n - 1)) : 0, x0 = (W - (step * (n - 1) + w)) / 2;
  cards.forEach((el, i) => { el.style.left = (x0 + i * step) + 'px'; el.style.zIndex = i + 1; });
}
function markLegal() {
  const box = $('#ghand'), myTurn = G.phase === 'play' && G.st && G.st.turn === 0 && !G.busy;
  const L = myTurn ? E.legal(G.st, 0) : null;
  box.classList.toggle('waiting', !!myTurn);
  for (const el of box.children) { const c = +el.dataset.c; el.classList.toggle('off', !!L && !L.includes(c)); el.classList.toggle('on', !!L && L.includes(c)); el.classList.remove('hinted'); }
}

/* ---------- وسط الطاولة ---------- */
function renderCenter() {
  const tr = $('#gtrick'), bd = $('#gboard');
  tr.innerHTML = ''; bd.innerHTML = '';
  if (!G.st) return;
  if (G.st.ct === 'trix') { bd.hidden = false; renderBoard(); }
  else { bd.hidden = true; for (const x of G.st.trick) tr.insertAdjacentHTML('beforeend', `<div class="tc p${x.p}">${cardHTML(x.c, G.st.dbl[x.c] != null ? 'dblg' : '')}</div>`); }
}
function renderBoard() {
  const bd = $('#gboard');
  bd.innerHTML = HAND_ORDER.map(s => {
    const b = G.st.board[s]; let h = '';
    if (!b) h = `<span class="slot ${s % 2 ? 'red' : ''}">${E.SU[s]}</span>`;
    else for (let r = b.lo; r <= b.hi; r++) h += cardHTML(E.cid(s, r), '', `style="--k:${r - 2}"`);
    return `<div class="brow" data-s="${s}">${h}</div>`;
  }).join('');
}

/* ---------- فقاعات ونقاط ---------- */
function seatAnchor(p) {
  const tb = $('#gtable').getBoundingClientRect();
  const el = p === 0 ? $('#gmeav') : $('#seat' + p + ' .av'); const r = el.getBoundingClientRect();
  return { x: r.left - tb.left + r.width / 2, y: r.top - tb.top, h: r.height };
}
function bubble(p, text) {
  if (!G || $('#game').hidden) return;
  const a = seatAnchor(p), b = document.createElement('div'); b.className = 'bubble s' + p; b.textContent = text;
  const tb = $('#gtable').getBoundingClientRect();
  if (p === 0) { b.style.left = a.x + 'px'; b.style.top = (Math.min(a.y, tb.height) - 46) + 'px'; }
  else if (p === 2) { b.style.left = a.x + 'px'; b.style.top = (a.y + a.h + 34) + 'px'; }
  else { b.style.left = a.x + 'px'; b.style.top = (a.y - 34) + 'px'; }
  $('#gbub').appendChild(b); setTimeout(() => b.remove(), 2300);
}
function popup(p, v) {
  if (!v || $('#game').hidden) return;
  const a = seatAnchor(p), tb = $('#gtable').getBoundingClientRect(), b = document.createElement('div');
  b.className = 'pop ' + (v < 0 ? 'neg' : 'posv'); b.textContent = fmt(v);
  b.style.left = a.x + 'px'; b.style.top = Math.min(a.y + 10, tb.height - 30) + 'px';
  $('#gbub').appendChild(b); setTimeout(() => b.remove(), 1600);
}

/* ================= الجولة ================= */
function newDeal() {
  G.busy = true; G.hands = E.dealCards(); G.st = null; G.know = null; G.phase = 'deal'; G.dec = []; G.dealNo++;
  renderHud(); renderScore(); renderCenter(); renderHand(false); for (let p = 1; p <= 3; p++) updateSeat(p); setTurn(-1);
  dealAnim().then(() => {
    if (!G) return; G.phase = 'choose'; renderHand(true); for (let p = 1; p <= 3; p++) updateSeat(p); snap();
    if (owner() === 0) later(showChooser, 500); else botChoose();
  });
}
async function dealAnim() {
  const t = G.tok; sfx('shuffle');
  if (reduced()) return;
  const tb = $('#gtable').getBoundingClientRect(), from = { left: tb.left + tb.width / 2 - 24, top: tb.top + tb.height / 2 - 34, width: 48, height: 68 };
  const jobs = [];
  for (let i = 0; i < 16; i++) {
    const p = (owner() + 1 + i) % 4, el = p === 0 ? $('#ghand') : $('#seat' + p + ' .av'), r = rectOf(el);
    const to = r && { left: r.left + r.width / 2 - 14, top: r.top + r.height / 2 - 20, width: 28, height: 40 };
    jobs.push(wait(i * 55 * K()).then(() => { if (G && G.tok === t) { if (i % 3 === 0) sfx('deal'); return ghost(backHTML(), from, to, { dur: 300 }); } }));
  }
  await Promise.all(jobs);
}
function botChoose() {
  const p = owner(); setTurn(p); setStatus(pName(p) + ' يختار العقد…');
  later(() => {
    const avail = E.CONTRACTS[G.variant].filter(c => !G.used[p].includes(c));
    const { ct } = A.chooseContract(G.hands[p], avail, p, G.team, { samples: 18 });
    say(p, E.CNAME[ct] + '!'); startContract(ct);
  }, botDelay() + 300);
}
function showChooser() {
  const avail = E.CONTRACTS[G.variant].filter(c => !G.used[0].includes(c));
  let rec = null;
  if (G.coach && avail.length > 1) rec = A.chooseContract(G.hands[0], avail, 0, G.team, { samples: 20 }).ranked;
  sheet(`<h2>مملكتك: اختر العقد</h2><p class="muted">الجولة ${G.dealNo} من ${G.total}</p>${miniHand()}
    <div class="cgrid">${avail.map(ct => `<button class="cbtn ${rec && rec[0].ct === ct ? 'rec' : ''}" data-ct="${ct}"><b>${E.CNAME[ct]}</b>${G.coach ? `<small>${esc(A.contractWhy(G.hands[0], ct))}</small>` : ''}${rec && rec[0].ct === ct ? '<em>اقتراح المدرب</em>' : ''}</button>`).join('')}</div>`,
    { dismiss: false, cls: 'compact', onClick: e => {
      const b = e.target.closest('[data-ct]'); if (!b) return; const ct = b.dataset.ct;
      if (rec) { const best = rec[0], me = rec.find(r => r.ct === ct), d = best.v - me.v; decide(d <= 8 ? 'great' : d <= 25 ? 'ok' : 'bad', 'اخترت ' + E.CNAME[ct], A.contractWhy(G.hands[0], ct), d <= 8 ? '' : 'الأنسب: ' + E.CNAME[best.ct]); }
      closeSheet(); startContract(ct);
    } });
}
const miniHand = () => `<div class="minih">${sortHand(G.st ? G.st.hands[0] : G.hands[0]).map(c => cardHTML(c)).join('')}</div>`;
function startContract(ct) {
  const p = owner(); G.used[p].push(ct);
  G.st = E.newDeal(ct, p, G.hands); G.st.team = G.team; G.know = A.newKnow();
  renderHud(); renderCenter();
  if (E.canDouble(ct)) {
    for (let q = 1; q <= 3; q++) {
      const mine = E.doubleCards(ct).filter(c => G.st.hands[q].includes(c)); if (!mine.length) continue;
      const res = A.decideDouble(G.st, q, mine, { samples: 16, bias: persona(q)?.bias || 0 });
      let any = false; for (const r of res) if (r.yes) { G.st.dbl[r.c] = q; any = true; }
      if (any) later(() => sayPh(q, 'double'), 300);
    }
    const mine = E.doubleCards(ct).filter(c => G.st.hands[0].includes(c));
    if (mine.length) { G.phase = 'double'; snap(); renderHud(); for (let q = 1; q <= 3; q++) updateSeat(q); renderHand(false); return later(showDouble, 450); }
  }
  afterDouble();
}
function showDouble() {
  const ct = G.st.ct, mine = E.doubleCards(ct).filter(c => G.st.hands[0].includes(c)), pk = {};
  let adv = null; if (G.coach) adv = A.decideDouble(G.st, 0, mine, { samples: 24 });
  sheet(`<h2>هل تكشف؟</h2><p class="muted">الكشف (الدبل) يضاعف عقوبة الورقة على من يأكلها، وتأخذ نصفها إن أكلها غيرك.</p>${miniHand()}
    <div class="dblrow">${mine.map(c => `<button class="dblc" data-c="${c}" aria-pressed="false">${cardHTML(c)}${adv ? `<small>${adv.find(a => a.c === c).yes ? 'المدرب: اكشفها' : 'المدرب: لا تكشفها'}</small>` : ''}</button>`).join('')}</div>
    <button class="btn wide" data-go="1">جاهز</button>`, { dismiss: false, cls: 'compact', onClick: e => {
      const b = e.target.closest('.dblc');
      if (b) { const c = +b.dataset.c; pk[c] = !pk[c]; b.setAttribute('aria-pressed', pk[c]); sfx('pop'); return; }
      if (!e.target.closest('[data-go]')) return;
      for (const c of mine) if (pk[c]) G.st.dbl[c] = 0;
      if (adv) { const wrong = adv.filter(a => !!pk[a.c] !== a.yes); decide(wrong.length ? 'ok' : 'great', 'قرار الكشف', wrong.length ? 'المدرب كان سيختار غير ذلك' : 'قرار سليم', ''); }
      closeSheet(); afterDouble();
    } });
}
function afterDouble() {
  G.phase = 'play'; G.busy = true; renderHud(); renderHand(false); for (let q = 1; q <= 3; q++) updateSeat(q); snap();
  later(step, 450);
}

function step() {
  if (!G || G.paused) return;
  const st = G.st; if (st.over) return endDeal();
  const p = st.turn, key = G.dealNo + ':' + st.played.length + ':' + p + ':' + st.finish.length;
  if (G.stepKey === key) return;
  G.stepKey = key; snap(); renderScore(); setTurn(p);
  // الفرش: هل النتيجة محسومة؟
  const left = st.hands.reduce((a, h) => a + h.length, 0);
  let det = null;
  if (st.hands[p].length >= 2 && left <= (st.ct === 'trix' ? 18 : 22)) det = E.determined(st, 18000);
  if (p === 0) {
    G.busy = false;
    const L = E.legal(st, 0);
    if (st.ct === 'trix' && !L.length) { G.busy = true; markLegal(); setStatus('لا حركة لديك: باس'); return later(() => playMove(0, null), 900); }
    markLegal(); if (det) setStatus('', true);
    if (G.coach) { G.evals = null; setTimeout(() => { if (G && G.st === st && st.turn === 0) { G.evals = A.pimc(st, G.know, 0, { budget: 140, minS: 12 }); $('#ghint').disabled = false; } }, 30); $('#ghint').disabled = true; }
    return;
  }
  G.busy = true; markLegal();
  if (det) return later(() => doClaim(p), Math.min(900, botDelay()));
  const t0 = performance.now();
  later(() => {
    const c = botMove(p);
    later(() => playMove(p, c), Math.max(0, botDelay() - (performance.now() - t0)));
  }, 60);
}
function botMove(p) {
  const st = G.st, L = E.legal(st, p); if (!L.length) return null; if (L.length === 1) return L[0];
  const ev = A.pimc(st, G.know, p, { budget: 75, minS: 8 });
  const best = ev[0].v, near = ev.filter(e => e.v >= best - 1.5).map(e => e.c), style = persona(p)?.style;
  if (near.length > 1 && style === 'high') return near.sort((a, b) => E.rank(b) - E.rank(a))[0];
  if (near.length > 1 && style === 'low') return near.sort((a, b) => E.rank(a) - E.rank(b))[0];
  return ev[0].c;
}

export function humanPlay(c) {
  if (!G || G.paused || G.busy || G.phase !== 'play' || G.st.turn !== 0) return;
  if (!E.legal(G.st, 0).includes(c)) { buzz(15); return; }
  if (G.coach) rate(c);
  playMove(0, c);
}
function playMove(p, c) {
  const st = G.st;
  if (st.over || p !== st.turn || (c != null && !st.hands[p].includes(c))) return; G.busy = true; setStatus(''); $('#gclaim').hidden = true;
  let from = null, handEl = null;
  if (c != null) {
    if (p === 0) { handEl = $(`#ghand [data-c="${c}"]`); from = rectOf(handEl); }
    else from = rectOf($('#seat' + p + ' .av'));
  }
  A.observe(G.know, st, p, c);
  const ev = E.play(st, c);
  if (c != null) { sfx('card'); if (p === 0) buzz(8); }
  if (p === 0 && handEl) { handEl.remove(); setTimeout(layoutHand, 90); }
  else if (p) updateSeat(p);
  renderHud();
  if (st.ct === 'trix') {
    if (c == null) { say(p, 'باس'); sfx('pop'); }
    else {
      renderBoard(); const el = $(`#gboard [data-c="${c}"]`);
      flyFrom(el, from, { rot: p === 1 ? -20 : p === 3 ? 20 : 0 });
      if (ev.finished) { later(() => { sayPh(p, 'first'); popup(p, [200, 150, 100, 50][ev.finished - 1]); }, 300); if (p === 0 && ev.finished === 1) { S.P.stats.trixFirst++; } }
    }
    for (let q = 1; q <= 3; q++) updateSeat(q);
    if (st.over) { G.busy = true; return later(endDeal, 900); }
    return later(step, (c == null ? 500 : 300) * K());
  }
  const tc = document.createElement('div'); tc.className = 'tc p' + p; tc.innerHTML = cardHTML(c, st.dbl[c] != null ? 'dblg' : '');
  $('#gtrick').appendChild(tc); flyFrom(tc.firstElementChild, from, { rot: p === 1 ? -25 : p === 3 ? 25 : 0 });
  if (!ev.trick) return later(step, 260 * K());
  later(() => sweep(ev), 820 * K() + 120);
}
async function sweep(ev) {
  const W = ev.winner, to = rectOf(W === 0 ? $('#gmeav') : $('#seat' + W + ' .av'));
  sfx('sweep');
  await Promise.all([...$$('#gtrick .tc')].map(el => flyTo(el, to)));
  $('#gtrick').innerHTML = '';
  if (!G) return;
  const st = G.st;
  popup(W, ev.lost); for (const [d, b] of ev.bonuses) { later(() => popup(d, b), 350); if (d === 0) S.P.stats.dblWin++; }
  // التعليقات والإحصائيات
  const penCards = ev.trick.filter(x => E.penParts(st, x.c).pen || (st.ct !== 'ltoosh' && x.c === E.KH && E.flags(st.ct).k));
  if (penCards.length && ev.lost <= -25) {
    if (W) sayPh(W, 'tookBig');
    else { buzz(35); sfx('bad'); const dumper = ev.trick.filter(x => x.p !== 0 && E.penParts(st, x.c).pen).map(x => x.p)[0]; if (dumper) sayPh(dumper, 'dumped'); }
    for (const x of ev.trick) if (x.p === 0 && W !== 0 && !(G.team && W === 2)) { if (x.c === E.KH && E.flags(st.ct).k) S.P.stats.dumpK++; else if (E.isQ(x.c) && E.flags(st.ct).q) S.P.stats.dumpQ++; }
  }
  renderScore(); for (let q = 1; q <= 3; q++) updateSeat(q); renderHud();
  if (st.over) return later(endDeal, 700);
  later(step, 200);
}
function doClaim(p) {
  const st = G.st; G.busy = true; setStatus('');
  if (p === 0) { bubble(0, 'فرشت!'); S.P.stats.claims++; } else sayPh(p, 'claim');
  sfx('chime');
  later(() => {
    E.finishAny(st); $('#gtrick').innerHTML = '';
    if (st.ct === 'trix') renderBoard();
    renderHand(false); for (let q = 1; q <= 3; q++) updateSeat(q); renderScore(); endDeal();
  }, 900);
}
export function humanClaim() { if (G && G.phase === 'play' && G.st.turn === 0 && !G.busy) doClaim(0); }

function endDeal() {
  const st = G.st; G.phase = 'end';
  G.scores = G.scores.map((v, i) => v + st.ds[i]);
  G.hist.push({ n: G.dealNo, ct: st.ct, o: owner(), ds: st.ds.slice() });
  S.P.stats.deals++;
  let xp = 10 + (st.ds[0] > 0 || (G.team && st.ds[0] + st.ds[2] > 0) ? 5 : 0);
  for (const d of G.dec) xp += d.lv === 'great' ? 2 : 0;
  G.dealXP = xp; setTurn(-1); renderScore(); snap(); S.save();
  later(showEnd, 500);
}
function showEnd() {
  const st = G.st, last = G.dealNo >= G.total;
  const rows = [0, 1, 2, 3].map(p => `<div class="erow ${G.team && p % 2 === 0 ? 'us' : ''}">${avatarHTML(pAv(p), pName(p)[0], 'sm')}<span class="en">${esc(pName(p))}${st.ct === 'trix' && st.finish.length ? ` · ${['الأول', 'الثاني', 'الثالث', 'الرابع'][st.finish.indexOf(p)]}` : ''}</span><b class="ed" data-cu="${st.ds[p]}">0</b><span class="et">${fmt(G.scores[p])}</span></div>`).join('');
  const rev = G.coach ? G.dec.filter(d => d.lv !== 'great').sort((a, b) => b.d - a.d).slice(0, 3) : [];
  sheet(`<h2>انتهى ${E.CNAME[st.ct]}</h2>
    ${G.team ? `<div class="teams"><div><span>نحن</span><b>${fmt(G.scores[0] + G.scores[2])}</b></div><div><span>هم</span><b>${fmt(G.scores[1] + G.scores[3])}</b></div></div>` : ''}
    <div class="ehead"><span></span><span></span><span>الجولة</span><span>المجموع</span></div>${rows}
    ${G.coach ? `<h3>مراجعة المدرب</h3>${rev.length ? rev.map(d => `<div class="fb ${d.lv}"><b>${esc(d.title)}</b><p>${esc(d.text)}</p>${d.alt ? `<p class="alt">${esc(d.alt)}</p>` : ''}</div>`).join('') : '<p class="muted">لا أخطاء مؤثرة في هذه الجولة. أحسنت!</p>'}` : ''}
    <p class="xpg">+${G.dealXP} خبرة</p><button class="btn wide" data-next="1">${last ? 'النتيجة النهائية' : 'الجولة التالية'}</button>`,
    { dismiss: false, cls: 'compact', onClick: e => {
      if (!e.target.closest('[data-next]')) return; closeSheet(); S.gainXP(G.dealXP); G.dealXP = 0;
      if (last) return gameOver();
      if (G.used[owner()].length === E.CONTRACTS[G.variant].length) G.kingdom++;
      newDeal();
    } });
  $$('#sheetPanel [data-cu]').forEach(el => countUp(el, +el.dataset.cu));
}
function gameOver() {
  G.phase = 'over'; snap();
  const s = G.scores; let won, head, order = [0, 1, 2, 3].sort((a, b) => s[b] - s[a]);
  if (G.team) { const a = s[0] + s[2], b = s[1] + s[3]; won = a > b; head = a > b ? 'فاز فريقك!' : a < b ? 'فاز فريق الخصوم' : 'تعادل'; }
  else { won = order[0] === 0; head = won ? 'فزت بالمباراة!' : 'الفائز: ' + pName(order[0]); }
  const st = S.P.stats; st.games++; if (won) st.wins++; st.modes = { ...(st.modes || {}), [G.mode]: 1 };
  if (G.coach && G.moves >= 20) st.best = Math.max(st.best || 0, Math.round(G.good / G.moves * 100));
  // ترتيب الشلّة
  const winners = G.team ? (won ? [0, 2] : (s[1] + s[3] > s[0] + s[2] ? [1, 3] : [])) : [order[0]];
  for (let p = 0; p < 4; p++) { const k = p === 0 ? 'me' : G.players[p].id; const r = S.P.rank[k] || { g: 0, w: 0, pts: 0 }; r.g++; if (winners.includes(p)) r.w++; r.pts += s[p]; S.P.rank[k] = r; }
  let xp = (G.variant === 'trix' ? 50 : 30) + (won ? 80 : 0);
  if (won) { confetti(); sfx('win'); } else { const w = winners.find(p => p); if (w) sayPh(w, 'win'); }
  clearSnap();
  sheet(`<h2>${head}</h2>
    ${order.map((p, i) => `<div class="erow ${i === 0 ? 'win' : ''}">${avatarHTML(pAv(p), pName(p)[0], 'sm')}<span class="en">${i + 1}. ${esc(pName(p))}</span><b>${fmt(s[p])}</b></div>`).join('')}
    ${G.coach && G.moves ? `<p>دقة قراراتك: <b>${Math.round(G.good / G.moves * 100)}%</b> من ${G.moves} قرار.</p>` : ''}
    <p class="xpg">+${xp} خبرة</p>
    <div class="row"><button class="btn" data-a="again">العب مرة أخرى</button><button class="btn ghost" data-a="home">الرئيسية</button></div>`,
    { dismiss: false, cls: 'compact', onClick: e => {
      const b = e.target.closest('[data-a]'); if (!b) return; closeSheet();
      const mode = G.mode, coach = G.coach; G = null;
      if (b.dataset.a === 'again') start(mode, { coach }); else { closeScreen(); hooks.onDone(); }
    } });
  S.gainXP(xp);
}

/* ================= المدرب (قسم تعلّم فقط) ================= */
function decide(lv, title, text, alt, d = 0) {
  G.moves++; if (lv !== 'bad') G.good++;
  G.dec.push({ lv, title, text, alt, d });
  coachLine(lv, title + ': ' + text + (alt ? ' — ' + alt : ''));
}
function rate(c) {
  const st = G.st; let ev = G.evals; if (!ev) ev = A.pimc(st, G.know, 0, { budget: 120, minS: 10 });
  if (ev.length < 2) return;
  const best = ev[0], me = ev.find(e => e.c === c), d = best.v - me.v, tr = st.ct === 'trix';
  const lv = me.c === best.c || d <= (tr ? 10 : 3) ? 'great' : d <= (tr ? 35 : 12) ? 'ok' : 'bad';
  decide(lv, 'لعبت ' + E.cname(c), A.why(st, 0, c), lv === 'great' ? '' : 'الأفضل: ' + E.cname(best.c) + ' — ' + A.why(st, 0, best.c), d);
  if (lv === 'bad') sfx('bad'); else if (lv === 'great') sfx('good');
}
function coachLine(lv, text) {
  const el = $('#gcoach'); if (!G.coach) return;
  const L = { great: 'ممتاز', ok: 'مقبول', bad: 'خطأ', hint: 'اقتراح' }[lv];
  el.innerHTML = `<span class="badge ${lv}">${L}</span><span>${esc(text)}</span>`;
}
export function hint() {
  if (!G || !G.coach || G.st.turn !== 0) return;
  const ev = G.evals || A.pimc(G.st, G.know, 0, { budget: 120 }); if (!ev.length) return;
  const c = ev[0].c; coachLine('hint', E.cname(c) + ' — ' + A.why(G.st, 0, c));
  const el = $(`#ghand [data-c="${c}"]`); if (el) el.classList.add('hinted');
}

/* ================= القائمة والتفاعل ================= */
export function react(text) { bubble(0, text); sfx('pop'); later(() => { const p = 1 + ((Math.random() * 3) | 0); sayPh(p, 'reply'); }, 1300); }
export function showReactions() {
  sheet(`<h3>ردّ سريع</h3><div class="reacts">${REACTIONS.map(r => `<button data-r="${esc(r)}">${esc(r)}</button>`).join('')}</div>`, { cls: 'compact', onClick: e => { const b = e.target.closest('[data-r]'); if (!b) return; closeSheet(); react(b.dataset.r); } });
}
export function showMenu(settingsHTML) {
  const lt = G.st && G.st.last;
  sheet(`<h2>القائمة</h2>
    <div class="menu">
      <button data-m="scores">النتائج وسجل الجولات</button>
      ${G.st && G.st.ct !== 'trix' ? `<button data-m="last" ${lt ? '' : 'disabled'}>آخر لطشة</button>` : ''}
      <button data-m="rules">القوانين</button>
    </div>${settingsHTML}
    <div class="row"><button class="btn ghost" data-m="exit">إيقاف مؤقت والخروج</button><button class="btn ghost danger" data-m="quit">إنهاء المباراة</button></div>`,
    { cls: 'compact', onClick: e => {
      const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m;
      if (m === 'scores') showScores();
      if (m === 'last') showLast();
      if (m === 'rules') hooks.onRules();
      if (m === 'exit') { closeSheet(); pause(); closeScreen(); hooks.onExit(); }
      if (m === 'quit') sheet(`<h2>إنهاء المباراة؟</h2><p>لن تُحسب هذه المباراة.</p><div class="row"><button class="btn danger" data-q="y">إنهاء</button><button class="btn ghost" data-q="n">رجوع</button></div>`, { cls: 'compact', onClick: ev => {
        const q = ev.target.closest('[data-q]'); if (!q) return; closeSheet();
        if (q.dataset.q === 'y') { G = null; clearSnap(); closeScreen(); hooks.onExit(); }
      } });
    } });
}
function showScores() {
  const s = G.scores;
  sheet(`<h2>النتائج</h2>
    ${G.team ? `<div class="teams"><div><span>نحن</span><b>${fmt(s[0] + s[2])}</b></div><div><span>هم</span><b>${fmt(s[1] + s[3])}</b></div></div>` : ''}
    <div class="scroll"><table class="hist"><thead><tr><th>#</th><th>العقد</th>${[0, 1, 2, 3].map(p => `<th>${esc(pName(p))}</th>`).join('')}</tr></thead>
    <tbody>${G.hist.map(r => `<tr><td>${r.n}</td><td>${E.CNAME[r.ct]}</td>${r.ds.map(v => `<td>${fmt(v)}</td>`).join('')}</tr>`).join('')}
    <tr class="tot"><td></td><td>المجموع</td>${s.map(v => `<td>${fmt(v)}</td>`).join('')}</tr></tbody></table></div>`, { cls: 'compact' });
}
function showLast() {
  const lt = G.st.last; if (!lt) return;
  sheet(`<h2>آخر لطشة</h2><div class="lastt">${lt.t.map(x => `<div>${cardHTML(x.c)}<span>${esc(pName(x.p))}</span></div>`).join('')}</div><p>أكلها <b>${esc(pName(lt.w))}</b>.</p>`, { cls: 'compact' });
}
addEventListener('resize', () => { if (G) layoutHand(); });
