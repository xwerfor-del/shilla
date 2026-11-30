// الشلّة — محرك قوانين التركس (بدون واجهة). كل الدوال نقية وتعمل على كائن حالة بسيط.
// الأوراق: 0..51 — النوع = floor(id/13): 0 بستوني، 1 كبة، 2 سباتي، 3 ديناري — الرتبة = id%13+2 (2..14)

export const SU = ['♠', '♥', '♣', '♦'];
export const SN = ['البستوني', 'الكبة', 'السباتي', 'الديناري'];
export const suit = c => (c / 13) | 0;
export const rank = c => (c % 13) + 2;
export const cid = (s, r) => s * 13 + r - 2;
export const KH = cid(1, 13);
export const isQ = c => c % 13 === 10;
export const RL = r => ({ 14: 'A', 13: 'K', 12: 'Q', 11: 'J' })[r] || String(r);
const RA = { 14: 'آس', 13: 'شايب', 12: 'بنت', 11: 'شب' };
export const cname = c => (RA[rank(c)] || rank(c)) + ' ' + SU[suit(c)];

export const CONTRACTS = {
  trix: ['king', 'queens', 'diamonds', 'ltoosh', 'trix'],
  complex: ['complex', 'trix'],
};
export const CNAME = { king: 'ملك الكبة', queens: 'البنات', diamonds: 'الديناري', ltoosh: 'اللطوش', trix: 'التركس', complex: 'الكومبلكس' };
const F = { king: { k: 1 }, queens: { q: 1 }, diamonds: { d: 1 }, ltoosh: { t: 1 }, complex: { k: 1, q: 1, d: 1, t: 1 }, trix: {} };
export const flags = ct => F[ct];
export const canDouble = ct => ct === 'king' || ct === 'queens' || ct === 'complex';
export const doubleCards = ct => ct === 'king' ? [KH] : ct === 'queens' ? [0, 1, 2, 3].map(s => cid(s, 12)) : ct === 'complex' ? [KH, ...[0, 1, 2, 3].map(s => cid(s, 12))] : [];

export function dealCards(rng = Math.random) {
  const d = [...Array(52).keys()];
  for (let i = 51; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; }
  return [0, 1, 2, 3].map(i => d.slice(i * 13, i * 13 + 13));
}

export function newDeal(ct, owner, hands) {
  return {
    ct, owner, hands: hands.map(h => h.slice()), trick: [], turn: owner,
    ds: [0, 0, 0, 0], dbl: {}, taken: [[], [], [], []], tricks: [0, 0, 0, 0],
    board: [null, null, null, null], finish: [], nq: 0, nd: 0, kk: false, nt: 0,
    over: false, played: [], last: null, ml: [-1, -1, -1, -1],
  };
}

export function legal(st, p) {
  const h = st.hands[p];
  if (st.ct === 'trix') {
    return h.filter(c => { const b = st.board[suit(c)], r = rank(c); return b ? (r === b.lo - 1 || r === b.hi + 1) : r === 11; });
  }
  if (!st.trick.length) return h.slice();
  const led = suit(st.trick[0].c), f = h.filter(c => suit(c) === led);
  return f.length ? f : h.slice();
}

// قيمة العقوبة لورقة في العقد الحالي، ومكافأة صاحب الكشف إن أكلها غيره
export function penParts(st, c) {
  const f = F[st.ct]; let pen = 0, bonus = 0;
  if (f.k && c === KH) { const d = st.dbl[c] != null; pen += d ? 150 : 75; if (d) bonus += 75; }
  if (f.q && isQ(c)) { const d = st.dbl[c] != null; pen += d ? 50 : 25; if (d) bonus += 25; }
  if (f.d && suit(c) === 3) pen += 10;
  return { pen, bonus };
}

export function trickWinner(trick) {
  const led = suit(trick[0].c); let w = trick[0];
  for (const x of trick) if (suit(x.c) === led && rank(x.c) > rank(w.c)) w = x;
  return w;
}

// يلعب صاحب الدور الورقة c (أو null = باس في التركس). يعيد وصفاً للحدث.
export function play(st, c) {
  const p = st.turn, ev = { p, c };
  if (st.ct === 'trix') {
    if (c != null) {
      const h = st.hands[p], i = h.indexOf(c); if (i < 0) throw new Error('card not in hand');
      h.splice(i, 1); st.played.push(c);
      const s = suit(c), r = rank(c), b = st.board[s];
      if (!b) st.board[s] = { lo: 11, hi: 11 }; else if (r < b.lo) b.lo = r; else b.hi = r;
      if (!h.length) { st.finish.push(p); ev.finished = st.finish.length; }
    } else ev.pass = true;
    if (st.finish.length >= 3) {
      if (st.finish.length === 3) st.finish.push([0, 1, 2, 3].find(x => !st.finish.includes(x)));
      [200, 150, 100, 50].forEach((v, i) => { st.ds[st.finish[i]] += v; });
      st.over = true; ev.over = true; return ev;
    }
    let n = (p + 1) % 4; while (st.finish.includes(n)) n = (n + 1) % 4; st.turn = n;
    return ev;
  }
  const h = st.hands[p], i = h.indexOf(c); if (i < 0) throw new Error('card not in hand');
  if (!st.trick.length && st.ml && st.ml[p] < 0) st.ml[p] = suit(c);
  h.splice(i, 1); st.trick.push({ p, c }); st.played.push(c);
  if (st.trick.length < 4) { st.turn = (p + 1) % 4; return ev; }
  const t = st.trick, W = trickWinner(t).p, f = F[st.ct];
  let lost = 0; const bonuses = [];
  st.tricks[W]++; st.nt++;
  if (f.t) { st.ds[W] -= 15; lost -= 15; }
  for (const x of t) {
    const { pen, bonus } = penParts(st, x.c);
    if (pen) {
      st.ds[W] -= pen; lost -= pen; st.taken[W].push(x.c);
      const d = st.dbl[x.c]; if (bonus && d != null && d !== W) { st.ds[d] += bonus; bonuses.push([d, bonus]); }
    }
    if (x.c === KH) st.kk = true; if (isQ(x.c)) st.nq++; if (suit(x.c) === 3) st.nd++;
  }
  ev.trick = t; ev.winner = W; ev.lost = lost; ev.bonuses = bonuses;
  st.last = { t, w: W }; st.trick = []; st.turn = W;
  const ct = st.ct;
  if ((ct === 'king' && st.kk) || (ct === 'queens' && st.nq === 4) || (ct === 'diamonds' && st.nd === 13) || st.nt === 13) st.over = true;
  ev.over = st.over; return ev;
}

export function clone(st) {
  return {
    ...st, hands: st.hands.map(h => h.slice()), trick: st.trick.slice(), ds: st.ds.slice(),
    taken: st.taken.map(t => t.slice()), tricks: st.tricks.slice(),
    board: st.board.map(b => b && { lo: b.lo, hi: b.hi }), finish: st.finish.slice(), played: st.played.slice(), ml: st.ml && st.ml.slice(),
  };
}

// هل النتيجة محسومة مهما لعب الجميع؟ يعيد مصفوفة النقاط النهائية أو null
export function determined(st, limit = 30000) {
  if (st.over) return st.ds.slice();
  let nodes = 0, res = null, ok = true;
  const rec = s => {
    if (!ok) return;
    if (++nodes > limit) { ok = false; return; }
    if (s.over) { const k = s.ds.join(','); if (res === null) res = k; else if (res !== k) ok = false; return; }
    const L = legal(s, s.turn);
    if (!L.length) { const t = clone(s); play(t, null); rec(t); return; }
    // أوراق متتالية في يد واحدة من نفس النوع متكافئة في عقود اللطشات إذا لم تكن عقوبة
    let moves = L;
    if (s.ct !== 'trix') {
      const seen = new Set(); moves = [];
      const all = new Set(s.hands.flat().concat(s.trick.map(x => x.c)));
      for (const c of L.slice().sort((a, b) => a - b)) {
        const { pen } = penParts(s, c);
        if (!pen) {
          // ممثل واحد لكل سلسلة متصلة (لا يفصلها ورقة عند غيره)
          let r = rank(c) - 1, sameRun = false;
          while (r >= 2) { const x = cid(suit(c), r); if (L.includes(x)) { if (seen.has(x) && !penParts(s, x).pen) sameRun = true; break; } if (all.has(x)) break; r--; }
          if (sameRun) continue;
        }
        seen.add(c); moves.push(c);
      }
    }
    for (const c of moves) { const t = clone(s); play(t, c); rec(t); if (!ok) return; }
  };
  rec(st);
  return ok && res !== null ? res.split(',').map(Number) : null;
}

// يكمل الجولة بأي تسلسل قانوني (يُستخدم بعد الفرش حين تكون النتيجة محسومة)
export function finishAny(st) {
  let g = 0;
  while (!st.over && g++ < 400) { const L = legal(st, st.turn); play(st, L.length ? L[0] : null); }
  return st;
}

export const partner = p => (p + 2) % 4;
