// الشلّة — المباراة: التحكم والعرض والحركة
import * as E from './engine.js?v=3';
import * as A from './ai.js?v=3';
import { PERSONAS, BOT_IDS, TABLES, MODES, REACTIONS } from './data.js?v=3';
import * as S from './store.js?v=3';
import { fxCfg, sfx, buzz, cardHTML, backHTML, flyFrom, flyTo, ghost, rectOf, wait, K, reduced, confetti, countUp, ambient } from './fx.js?v=3';
import { $, $$, esc, fmt, sheet, closeSheet, toast, avatarHTML } from './ui.js?v=3';
import { think } from './think.js?v=3';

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
  G.tok = Math.random(); G.q = []; G.paused = false; G.busy = false; G.claimed = false; G.stepKey = null; G.players[0].name = S.P.name || 'أنت';
  openScreen(); renderAll(); setClaim(!!G.claimable && G.phase === 'play');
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
  renderSeats(); renderMe(); renderHud(); renderScore(); setClaim(false);
}
export function closeScreen() { document.body.classList.remove('ingame'); $('#game').hidden = true; }
function renderAll() {
  renderSeats(); renderMe(); renderHud(); renderScore(); renderHand(false); renderCenter();
}
function renderSeats() {
  for (let p = 1; p <= 3; p++) {
    const el = $('#seat' + p); el.classList.toggle('mate', !!G.team && p === 2);
    el.innerHTML = `<button class="av" data-seat="${p}" aria-label="${esc(pName(p))}">${avatarHTML(pAv(p), pName(p)[0])}<svg class="ring" viewBox="0 0 60 60"><circle cx="30" cy="30" r="27"/></svg><span class="cnt"></span></button><div class="pill">${esc(pName(p))}</div><div class="sc"></div><div class="tags"></div>`;
    updateSeat(p);
  }
}
function handCount(p) { return G.st ? G.st.hands[p].length : (G.hands && G.phase !== 'deal' ? 13 : 0); }
const total = p => G.scores[p] + (G.st && G.phase !== 'end' && G.phase !== 'over' ? G.st.ds[p] : 0);
function updateSeat(p) {
  const el = $('#seat' + p); if (!el || !el.querySelector('.cnt')) return;
  const n = handCount(p), cnt = el.querySelector('.cnt');
  cnt.textContent = n; cnt.hidden = !n;
  el.querySelector('.sc').textContent = fmt(total(p));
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
const CICON = { king: 'K♥', queens: 'Q', diamonds: '♦', ltoosh: '⧉', trix: '★', complex: '✷' };
function renderHud() {
  const ct = G.st?.ct;
  $('#gtitle').innerHTML = ct ? `<i class="ci ${ct}">${CICON[ct]}</i>${E.CNAME[ct]}` : (G.phase === 'deal' ? 'التوزيع' : 'اختيار العقد');
  const dbl = G.st ? Object.keys(G.st.dbl).filter(k => !G.st.played.includes(+k)).map(k => E.RL(E.rank(+k)) + E.SU[E.suit(+k)]) : [];
  $('#gsub').textContent = `${owner() === 0 ? 'مملكتك' : 'مملكة ' + pName(owner())} · ${Math.max(1, G.dealNo)}/${G.total}` + (dbl.length ? ` · مكشوف ${dbl.join(' ')}` : '');
}
function renderScore() {
  const s = [0, 1, 2, 3].map(total);
  $('#gscorebtn').innerHTML = G.team ? `<span>نحن</span><b>${fmt(s[0] + s[2])}</b>` : `<span>نقاطك</span><b>${fmt(s[0])}</b>`;
  $('#gmesc').textContent = fmt(s[0]);
  for (let p = 1; p <= 3; p++) { const el = $('#seat' + p + ' .sc'); if (el) el.textContent = fmt(s[p]); }
}
function setTurn(p) {
  for (let q = 1; q <= 3; q++) { const el = $('#seat' + q); el.classList.toggle('turn', q === p); if (q === p) { el.style.setProperty('--dur', (botDelay() + 250) + 'ms'); const r = el.querySelector('.ring circle'); if (r) { r.style.animation = 'none'; void r.getBoundingClientRect(); r.style.animation = ''; } } }
  $('#gme').classList.toggle('turn', p === 0);
  if (p === 0) sfx('turn');
  setStatus(p === 0 ? (G.st?.ct === 'trix' ? 'دورك · ابنِ على الطاولة' : 'دورك') : '');
}
function setStatus(t) { const el = $('#gstatus'); el.textContent = t; el.hidden = !t || G.claimable; }
function setClaim(on) { $('#gclaim').hidden = !on; if (on) $('#gstatus').hidden = true; }

/* ---------- اليد ---------- */
function myHand() { return G.st ? G.st.hands[0] : (G.hands ? G.hands[0] : []); }
function renderHand(dealIn) {
  const h = sortHand(G.phase === 'deal' ? [] : myHand()), box = $('#ghand');
  box.innerHTML = h.map((c, i) => cardHTML(c, (dealIn ? 'dealin ' : '') + (G.st && G.st.dbl[c] != null ? 'dblg' : ''), `style="--i:${i}" role="button" tabindex="0"`)).join('');
  G.sel = null; layoutHand(); markLegal();
}
// اليد: صف متراكب بقوس خفيف، والورقة المختارة ترتفع
export function layoutHand() {
  const box = $('#ghand'); if (!box) return; const cards = [...box.children], n = cards.length; if (!n) return;
  const W = box.clientWidth - 12, w = cards[0].offsetWidth || 80, step = n > 1 ? Math.min(w * .7, (W - w) / (n - 1)) : 0, x0 = 6 + (W - (step * (n - 1) + w)) / 2;
  const mid = (n - 1) / 2;
  cards.forEach((el, i) => { const k = i - mid; el.style.left = (x0 + i * step) + 'px'; el.style.zIndex = i + 1; el.style.setProperty('--rot', (k * 1.1).toFixed(2) + 'deg'); el.style.setProperty('--arc', (k * k * .3).toFixed(1) + 'px'); });
}
function markLegal() {
  const box = $('#ghand'), myTurn = G.phase === 'play' && G.st && G.st.turn === 0 && !G.busy;
  const L = myTurn ? E.legal(G.st, 0) : null;
  box.classList.toggle('waiting', !!myTurn);
  for (const el of box.children) { const c = +el.dataset.c; el.classList.toggle('off', !!L && !L.includes(c)); el.classList.toggle('on', !!L && L.includes(c)); el.classList.remove('hinted'); el.classList.toggle('sel', G.sel === c); }
}
function whyIllegal(c) {
  const st = G.st;
  if (st.ct === 'trix') return E.rank(c) === 11 ? 'هالشب ما بينزل هلق' : 'هالورقة ما بتنبني هلق · لازم تكون جنب ورقة عالطاولة أو شب';
  return 'لازم تلعب ' + E.SN[E.suit(st.trick[0].c)];
}
// ضغطة ترفع الورقة، والثانية ترميها (أو ضغطة وحدة إذا اختارها اللاعب)
export function tapCard(c) {
  if (!G || G.paused || G.phase !== 'play' || G.claimed) return;
  const el = $(`#ghand [data-c="${c}"]`);
  if (G.busy || G.st.turn !== 0) { if (el) { G.sel = G.sel === c ? null : c; markLegal(); } return; }
  if (!E.legal(G.st, 0).includes(c)) { buzz(25); sfx('bad'); if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); } flash(whyIllegal(c)); return; }
  if (S.P.cfg.oneTap || G.sel === c) return humanPlay(c);
  G.sel = c; buzz(6); sfx('pop'); markLegal();
}
let flashT = 0;
function flash(t) { const el = $('#gstatus'); el.textContent = t; el.hidden = false; el.classList.add('warn'); clearTimeout(flashT); flashT = setTimeout(() => { el.classList.remove('warn'); if (G && G.st) setStatus(G.st.turn === 0 && G.phase === 'play' ? (G.st.ct === 'trix' ? 'دورك · ابنِ على الطاولة' : 'دورك') : ''); }, 1800); }
// سحب الورقة لفوق يرميها مباشرة
function bindDrag() {
  const box = $('#ghand'); let d = null;
  box.addEventListener('pointerdown', e => { const el = e.target.closest('.card'); if (!el) return; d = { el, c: +el.dataset.c, y: e.clientY, x: e.clientX, moved: false }; });
  addEventListener('pointermove', e => { if (!d) return; const dy = e.clientY - d.y; if (Math.abs(dy) > 8) d.moved = true; if (d.moved && dy < 0 && canPlay(d.c)) d.el.style.translate = `0 ${Math.max(dy, -140)}px`; });
  const end = e => { if (!d) return; const x = d; d = null; const dy = e.clientY - x.y; x.el.style.translate = '';
    if (x.moved) { G && (G.dragged = Date.now()); if (dy < -60 && canPlay(x.c)) humanPlay(x.c); } };
  addEventListener('pointerup', end); addEventListener('pointercancel', () => { if (d) { d.el.style.translate = ''; d = null; } });
}
const canPlay = c => G && !G.paused && !G.busy && !G.claimed && G.phase === 'play' && G.st.turn === 0 && E.legal(G.st, 0).includes(c);
export const justDragged = () => G && G.dragged && Date.now() - G.dragged < 350;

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
  const p = owner(), t = G.tok; setTurn(p); setStatus(pName(p) + ' عم يختار العقد…');
  const avail = E.CONTRACTS[G.variant].filter(c => !G.used[p].includes(c)), t0 = performance.now();
  think('contract', { hand: G.hands[p], avail, owner: p, team: G.team, opts: { samples: 18 } }).then(({ ct }) => {
    if (!G || G.tok !== t) return;
    later(() => { say(p, E.CNAME[ct] + '!'); startContract(ct); }, Math.max(0, botDelay() + 300 - (performance.now() - t0)));
  });
}
const CDESC = { king: 'الشايب ♥ عليه ‎-75', queens: 'كل بنت عليها ‎-25', diamonds: 'كل ديناري عليها ‎-10', ltoosh: 'كل لطشة عليها ‎-15', trix: 'الأول ‎+200 والتاني ‎+150', complex: 'كل العقوبات مع بعض' };
async function showChooser() {
  const all = E.CONTRACTS[G.variant], avail = all.filter(c => !G.used[0].includes(c)), t = G.tok;
  let rec = null;
  if (G.coach && avail.length > 1) { rec = (await think('contract', { hand: G.hands[0], avail, owner: 0, team: G.team, opts: { samples: 20 } })).ranked; if (!G || G.tok !== t) return; }
  sheet(`<div class="chz"><h2>مملكتك · اختر العقد</h2><p class="note">الجولة ${G.dealNo} من ${G.total}</p>${miniHand()}
    <div class="cgrid">${all.map(ct => { const used = !avail.includes(ct), r = rec && rec[0].ct === ct;
      return `<button class="cbtn ${r ? 'rec' : ''}" data-ct="${ct}" ${used ? 'disabled' : ''}><i class="ci ${ct}">${CICON[ct]}</i><b>${E.CNAME[ct]}</b><small>${used ? 'لعبته ✓' : G.coach ? esc(A.contractWhy(G.hands[0], ct)) : CDESC[ct]}</small>${r ? '<em>اقتراح المدرب</em>' : ''}</button>`; }).join('')}</div></div>`,
    { dismiss: false, cls: 'compact', onClick: e => {
      const b = e.target.closest('[data-ct]'); if (!b || b.disabled) return; const ct = b.dataset.ct;
      if (rec) { const best = rec[0], me = rec.find(r => r.ct === ct), d = best.v - me.v; decide(d <= 8 ? 'great' : d <= 25 ? 'ok' : 'bad', 'اخترت ' + E.CNAME[ct], A.contractWhy(G.hands[0], ct), d <= 8 ? '' : 'الأنسب: ' + E.CNAME[best.ct]); }
      buzz(8); closeSheet(); startContract(ct);
    } });
}
const miniHand = () => `<div class="minih">${sortHand(G.st ? G.st.hands[0] : G.hands[0]).map(c => cardHTML(c)).join('')}</div>`;
async function startContract(ct) {
  const p = owner(), t = G.tok; G.used[p].push(ct); G.busy = true;
  G.st = E.newDeal(ct, p, G.hands); G.st.team = G.team; G.know = A.newKnow(); G.claimable = false; G.claimed = false; setClaim(false);
  renderHud(); renderCenter(); renderScore();
  if (E.canDouble(ct)) {
    for (let q = 1; q <= 3; q++) {
      const mine = E.doubleCards(ct).filter(c => G.st.hands[q].includes(c)); if (!mine.length) continue;
      const res = await think('double', { st: G.st, p: q, cards: mine, opts: { samples: 16, bias: persona(q)?.bias || 0 } });
      if (!G || G.tok !== t) return;
      let any = false; for (const r of res) if (r.yes) { G.st.dbl[r.c] = q; any = true; }
      if (any) later(() => sayPh(q, 'double'), 300);
    }
    const mine = E.doubleCards(ct).filter(c => G.st.hands[0].includes(c));
    if (mine.length) { G.phase = 'double'; snap(); renderHud(); for (let q = 1; q <= 3; q++) updateSeat(q); renderHand(false); return later(showDouble, 450); }
  }
  afterDouble();
}
async function showDouble() {
  const ct = G.st.ct, mine = E.doubleCards(ct).filter(c => G.st.hands[0].includes(c)), pk = {}, t = G.tok;
  let adv = null; if (G.coach) { adv = await think('double', { st: G.st, p: 0, cards: mine, opts: { samples: 24 } }); if (!G || G.tok !== t) return; }
  sheet(`<h2>بتكشف؟</h2><p class="note">الكشف بيضاعف عقوبة الورقة على اللي بياكلها، وإنت بتاخد نصها إذا أكلها غيرك.</p>${miniHand()}
    <div class="dblrow">${mine.map(c => `<button class="dblc" data-c="${c}" aria-pressed="false">${cardHTML(c)}<small>${adv ? (adv.find(a => a.c === c).yes ? 'المدرب: اكشفها' : 'المدرب: لا تكشفها') : 'اضغط لتكشف'}</small></button>`).join('')}</div>
    <button class="btn wide" data-go="1">جاهز</button>`, { dismiss: false, cls: 'compact', onClick: e => {
      const b = e.target.closest('.dblc');
      if (b) { const c = +b.dataset.c; pk[c] = !pk[c]; b.setAttribute('aria-pressed', pk[c]); b.querySelector('small').textContent = pk[c] ? 'مكشوفة ✓' : (adv ? (adv.find(a => a.c === c).yes ? 'المدرب: اكشفها' : 'المدرب: لا تكشفها') : 'اضغط لتكشف'); sfx('pop'); buzz(8); return; }
      if (!e.target.closest('[data-go]')) return;
      for (const c of mine) if (pk[c]) G.st.dbl[c] = 0;
      if (adv) { const wrong = adv.filter(a => !!pk[a.c] !== a.yes); decide(wrong.length ? 'ok' : 'great', 'قرار الكشف', wrong.length ? 'المدرب كان رح يختار غير هيك' : 'قرار سليم', ''); }
      closeSheet(); afterDouble();
    } });
}
function afterDouble() {
  G.phase = 'play'; G.busy = true; renderHud(); renderHand(false); for (let q = 1; q <= 3; q++) updateSeat(q); snap();
  later(step, 450);
}

function step() {
  if (!G || G.paused || G.claimed) return;
  const st = G.st; if (st.over) return endDeal();
  const p = st.turn, key = G.dealNo + ':' + st.played.length + ':' + p + ':' + st.finish.length;
  if (G.stepKey === key) return;
  G.stepKey = key; snap(); renderScore(); setTurn(p);
  checkClaim();
  if (p === 0) {
    G.busy = false;
    const L = E.legal(st, 0); if (G.sel != null && !L.includes(G.sel)) G.sel = null;
    if (st.ct === 'trix' && !L.length) { G.busy = true; markLegal(); setStatus('ما معك حركة · باس'); return later(() => playMove(0, null), 900); }
    markLegal();
    if (L.length === 1 && st.ct !== 'trix') { G.sel = L[0]; markLegal(); }
    if (G.coach) { G.evals = null; $('#ghint').disabled = true; think('pimc', { st, know: G.know, p: 0, opts: { budget: 140, minS: 12 } }).then(ev => { if (G && G.stepKey === key) { G.evals = ev; $('#ghint').disabled = false; } }); }
    return;
  }
  G.busy = true; markLegal();
  const t0 = performance.now();
  botMove(p).then(c => {
    if (!G || G.stepKey !== key || G.claimed) return;
    later(() => playMove(p, c), Math.max(0, botDelay() - (performance.now() - t0)));
  });
}
// الفرش: أول ما تنحسم النتيجة يطلع الزر للاعب فوراً، والبوتات ما بتفرش
function checkClaim() {
  const st = G.st; if (G.claimable || G.claimed || st.over) return;
  const left = st.hands.reduce((a, h) => a + h.length, 0);
  if (left < 4 || left > (st.ct === 'trix' ? 18 : 22)) return;
  const n = st.played.length, d = G.dealNo;
  think('det', { st, limit: 18000 }).then(det => {
    if (!G || G.dealNo !== d || G.claimed || G.claimable || !det || G.st.over || G.phase !== 'play') return;
    if (G.st.played.length < n) return;
    G.claimable = true; setClaim(true); buzz(12); sfx('chime');
  });
}
async function botMove(p) {
  const st = G.st, L = E.legal(st, p); if (!L.length) return null; if (L.length === 1) return L[0];
  const ev = await think('pimc', { st, know: G.know, p, opts: { budget: 75, minS: 8 } });
  const best = ev[0].v, near = ev.filter(e => e.v >= best - 1.5).map(e => e.c), style = persona(p)?.style;
  if (near.length > 1 && style === 'high') return near.sort((a, b) => E.rank(b) - E.rank(a))[0];
  if (near.length > 1 && style === 'low') return near.sort((a, b) => E.rank(a) - E.rank(b))[0];
  return ev[0].c;
}

export function humanPlay(c) {
  if (!G || G.paused || G.busy || G.claimed || G.phase !== 'play' || G.st.turn !== 0) return;
  if (!E.legal(G.st, 0).includes(c)) return tapCard(c);
  if (G.coach) rate(c);
  G.sel = null; playMove(0, c);
}
function playMove(p, c) {
  const st = G.st;
  if (G.claimed || st.over || p !== st.turn || (c != null && !st.hands[p].includes(c))) return; G.busy = true; setStatus('');
  let from = null, handEl = null;
  if (c != null) {
    if (p === 0) { handEl = $(`#ghand [data-c="${c}"]`); from = rectOf(handEl); }
    else from = rectOf($('#seat' + p + ' .av'));
  }
  A.observe(G.know, st, p, c);
  const ev = E.play(st, c);
  if (c != null) { sfx('card'); if (p === 0) buzz(8); }
  if (p === 0 && handEl) { handEl.remove(); setTimeout(layoutHand, 90); }
  updateSeat(p); renderHud(); markLegal();
  if (st.ct === 'trix') {
    if (c == null) { say(p, 'باس'); sfx('pop'); }
    else {
      renderBoard(); const el = $(`#gboard [data-c="${c}"]`);
      flyFrom(el, from, { rot: p === 1 ? -20 : p === 3 ? 20 : 0 });
      if (ev.finished) { later(() => { sayPh(p, 'first'); popup(p, [200, 150, 100, 50][ev.finished - 1]); renderScore(); }, 300); if (p === 0 && ev.finished === 1) { S.P.stats.trixFirst++; } }
    }
    for (let q = 1; q <= 3; q++) updateSeat(q);
    if (st.over) { G.busy = true; return later(endDeal, 900); }
    return later(step, (c == null ? 500 : 300) * K());
  }
  const tc = document.createElement('div'); tc.className = 'tc p' + p; tc.innerHTML = cardHTML(c, st.dbl[c] != null ? 'dblg' : '');
  $('#gtrick').appendChild(tc); flyFrom(tc.firstElementChild, from, { rot: p === 1 ? -25 : p === 3 ? 25 : 0 });
  if (!ev.trick) return later(step, 260 * K());
  // الرابح يتوهج لحظة قبل ما تنسحب اللطشة
  const wi = ev.trick.findIndex(x => x.p === ev.winner), wel = $('#gtrick').children[wi]; if (wel) later(() => wel.classList.add('win'), 420 * K());
  later(() => sweep(ev), 820 * K() + 120);
}
async function sweep(ev) {
  const W = ev.winner, to = rectOf(W === 0 ? $('#gmeav') : $('#seat' + W + ' .av'));
  sfx('sweep');
  await Promise.all([...$$('#gtrick .tc')].map(el => flyTo(el, to)));
  if (!G || G.claimed) return;
  $('#gtrick').innerHTML = '';
  const st = G.st;
  popup(W, ev.lost); for (const [d, b] of ev.bonuses) { later(() => popup(d, b), 350); if (d === 0) S.P.stats.dblWin++; }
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
  if (!G || G.claimed) return;
  const st = G.st; G.claimed = true; G.busy = true; G.tok = Math.random(); G.q = []; setClaim(false); setStatus('');
  bubble(0, 'فرشت!'); S.P.stats.claims++; sfx('chime'); buzz(20);
  const t = G.tok;
  setTimeout(() => {
    if (!G || G.tok !== t) return;
    E.finishAny(st); $('#gtrick').innerHTML = '';
    if (st.ct === 'trix') renderBoard();
    renderHand(false); for (let q = 1; q <= 3; q++) updateSeat(q); renderScore(); endDeal();
  }, 900);
}
export function humanClaim() { if (G && G.phase === 'play' && G.claimable && !G.claimed && !G.paused) doClaim(0); }

function endDeal() {
  if (!G || G.phase === 'end') return;
  const st = G.st; G.phase = 'end'; setClaim(false);
  if (st.ct === 'ltoosh' && st.ds[0] === 0) S.P.stats.cleanL = (S.P.stats.cleanL || 0) + 1;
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
  let xp = (G.variant === 'trix' ? 50 : 30) + (won ? 80 : 0);
  if (won) { confetti(); sfx('win'); } else { const w = G.team ? (s[1] + s[3] > s[0] + s[2] ? 1 : 0) : order[0]; if (w) sayPh(w, 'win'); }
  clearSnap();
  sheet(`<h2>${head}</h2>
    ${order.map((p, i) => `<div class="erow ${i === 0 ? 'win' : ''}">${avatarHTML(pAv(p), pName(p)[0], 'sm')}<span class="en">${i + 1}. ${esc(pName(p))}</span><b>${fmt(s[p])}</b></div>`).join('')}
    ${G.coach && G.moves ? `<p>دقة قراراتك: <b>${Math.round(G.good / G.moves * 100)}%</b> من ${G.moves} قرار.</p>` : ''}
    <p class="xpg">+${xp} خبرة</p>
    <div class="row"><button class="btn" data-a="again">جولة كمان</button><button class="btn ghost" data-a="home">رجوع</button></div>`,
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
export function showScores() {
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
bindDrag();
// ضغطة مطوّلة على وسط الطاولة: تشوف آخر لطشة
(() => {
  const tb = $('#gtable'); let tm = 0;
  const hide = () => { clearTimeout(tm); $('#gpeek').hidden = true; };
  tb.addEventListener('pointerdown', e => {
    if (!G || !G.st || G.st.ct === 'trix' || !G.st.last || e.target.closest('.seat')) return;
    tm = setTimeout(() => { const lt = G.st.last; $('#gpeek').innerHTML = `<b>آخر لطشة · أكلها ${esc(pName(lt.w))}</b>` + lt.t.map(x => `<div class="tc p${x.p}">${cardHTML(x.c)}</div>`).join(''); $('#gpeek').hidden = false; buzz(8); }, 260);
  });
  addEventListener('pointerup', hide); addEventListener('pointercancel', hide);
})();
