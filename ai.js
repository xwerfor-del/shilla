// الشلّة — عقل البوتات: ذاكرة كاملة + استنتاج القطع + محاكاة آلاف الاحتمالات (PIMC)
import * as E from './engine.js?v=7';
const { suit, rank, cid, KH, isQ, legal, penParts, trickWinner, partner } = E;

/* ---------- المعرفة العامة: ما لا يملكه كل لاعب (من القطع والباس) ---------- */
export const newKnow = () => ({ notHas: [[], [], [], []] });
const addNot = (know, p, cards) => { const s = new Set(know.notHas[p]); for (const c of cards) s.add(c); know.notHas[p] = [...s]; };
// تُستدعى قبل تنفيذ الحركة على الحالة
export function observe(know, st, p, c) {
  if (st.ct === 'trix') {
    if (c == null) { // باس: لا يملك أي ورقة قابلة للعب الآن
      const cand = [];
      for (let s = 0; s < 4; s++) { const b = st.board[s]; if (!b) cand.push(cid(s, 11)); else { if (b.lo > 2) cand.push(cid(s, b.lo - 1)); if (b.hi < 14) cand.push(cid(s, b.hi + 1)); } }
      addNot(know, p, cand);
    }
    return;
  }
  if (st.trick.length) {
    const led = suit(st.trick[0].c);
    if (suit(c) !== led) addNot(know, p, [...Array(13).keys()].map(i => led * 13 + i));
  }
}

/* ---------- توليد توزيع ممكن للأوراق المخفية ---------- */
export function sample(st, know, p, rng = Math.random) {
  const others = [0, 1, 2, 3].filter(q => q !== p);
  const playedSet = new Set(st.played), mine = new Set(st.hands[p]);
  const fixed = new Map();
  for (const k in st.dbl) { const c = +k, q = st.dbl[k]; if (q !== p && !playedSet.has(c) && !mine.has(c)) fixed.set(c, q); }
  // الجويزات المكشوفة بالشراكة: مكانها معروف للكل
  if (st.shown) for (const k in st.shown) { const c = +k, q = st.shown[k]; if (q !== p && !playedSet.has(c) && !mine.has(c)) fixed.set(c, q); }
  const pool = [];
  for (let c = 0; c < 52; c++) if (!playedSet.has(c) && !mine.has(c) && !fixed.has(c)) pool.push(c);
  const notSets = know ? know.notHas.map(a => new Set(a)) : [new Set(), new Set(), new Set(), new Set()];
  for (let attempt = 0; attempt < 40; attempt++) {
    const relax = attempt >= 25;
    const need = [0, 0, 0, 0], hands = [[], [], [], []];
    hands[p] = st.hands[p].slice();
    for (const q of others) need[q] = st.hands[q].length;
    let bad = false;
    for (const [c, q] of fixed) { hands[q].push(c); need[q]--; if (need[q] < 0) bad = true; }
    if (bad) continue;
    const elig = c => others.filter(q => relax || !notSets[q].has(c));
    const order = pool.map(c => [c, elig(c).length + rng()]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    for (const c of order) {
      const cand = elig(c).filter(q => need[q] > 0);
      if (!cand.length) { bad = true; break; }
      // قراءة الطاولة: اللي فتح نقشة أول مرة غالباً قصير فيها
      const wt = y => need[y] * (CONV.read && st.ml && st.ml[y] === suit(c) && st.ct !== 'trix' ? .6 : 1);
      let tot = 0; for (const q of cand) tot += wt(q);
      let x = rng() * tot, q = cand[0];
      for (const y of cand) { x -= wt(y); if (x <= 0) { q = y; break; } }
      hands[q].push(c); need[q]--;
    }
    if (!bad && others.every(q => need[q] === 0)) return hands;
  }
  // احتياط أخير: توزيع عشوائي بالأحجام فقط
  const hands = [[], [], [], []]; hands[p] = st.hands[p].slice();
  const rest = pool.concat([...fixed.keys()]).sort(() => rng() - .5); let i = 0;
  for (const q of others) for (let k = 0; k < st.hands[q].length; k++) hands[q].push(rest[i++]);
  return hands;
}

/* ---------- سياسة لعب سريعة (تُستخدم داخل المحاكاة) ---------- */
const pv = (st, c) => penParts(st, c).pen;
export function quick(st, p, rng = Math.random) {
  const L = legal(st, p);
  if (L.length <= 1) return L.length ? L[0] : null;
  if (st.ct === 'trix') return quickTrix(st, p, L, rng);
  const f = E.flags(st.ct), t = st.trick, h = st.hands[p];
  const kOut = f.k && !st.kk && !h.includes(KH);
  const best = (arr, fn) => { let b = arr[0], bv = -Infinity; for (const c of arr) { const v = fn(c) + rng() * 0.01; if (v > bv) { bv = v; b = c; } } return b; };
  if (!t.length) {
    const len = [0, 0, 0, 0]; for (const c of h) len[suit(c)]++;
    return best(L, c => {
      let v = -rank(c) - pv(st, c) * 3;
      if (f.k && suit(c) === 1 && h.includes(KH)) v -= 30;
      if (f.k && suit(c) === 1 && kOut && rank(c) < 13) v += 4;
      if (f.q && h.includes(cid(suit(c), 12)) && !isQ(c)) v -= 6;
      if (len[suit(c)] === 1 && !pv(st, c)) v += 2;
      if (CONV.qv && !pv(st, c)) v += (4 - Math.min(4, len[suit(c)])) * 1.5;
      return v;
    });
  }
  const led = suit(t[0].c), w = trickWinner(t), mate = st.team && w.p === partner(p), last = t.length === 3;
  // شريكه لسا ما لعب وبيقدر يشيل اللطشة: ما منهرّب عقوبة. إذا ما بيقدر يشيل، منهرّب عادي
  const mateLater = st.team && !mate && !t.some(x => x.p === partner(p)) && st.hands[partner(p)].some(c => suit(c) === led && rank(c) > rank(w.c));
  if (suit(L[0]) === led) {
    const under = L.filter(c => rank(c) < rank(w.c));
    if (under.length) return mate || mateLater ? best(under, c => rank(c) - pv(st, c) * 5) : best(under, c => pv(st, c) * 100 + rank(c));
    return last ? best(L, c => rank(c) - pv(st, c) * 100) : best(L, c => -rank(c) - pv(st, c) * 100);
  }
  if (mate || mateLater) return best(L, c => rank(c) - pv(st, c) * 100);
  return best(L, c => {
    let v = pv(st, c) * 100 + rank(c);
    if (kOut && suit(c) === 1 && rank(c) === 14) v += 50;
    if (f.q && rank(c) > 12 && !st.played.includes(cid(suit(c), 12)) && !h.includes(cid(suit(c), 12))) v += 8;
    return v;
  });
}
function trixParts(st, p, c) {
  const h = st.hands[p], s = suit(c), r = rank(c), b = st.board[s];
  const mine = x => h.includes(cid(s, x));
  let opens = 0, helps = 0, others = 0;
  const walk = (st0, d) => { let n = 0, x = st0; while (x >= 2 && x <= 14 && mine(x)) { n++; x += d; } let o = 0; while (x >= 2 && x <= 14) { o++; x += d; } return [n, o]; };
  const dirs = !b ? [[12, 1], [10, -1]] : (r < b.lo ? [[r - 1, -1]] : [[r + 1, 1]]);
  for (const [a, d] of dirs) { const [n, o] = walk(a, d); opens += n; if (o) { helps++; others += o; } }
  return { opens, helps, others };
}
function quickTrix(st, p, L, rng) {
  let b = L[0], bv = -Infinity;
  for (const c of L) { const { opens, helps, others } = trixParts(st, p, c); const v = 3 * opens - 2.5 * helps - .12 * others + rng() * .2; if (v > bv) { bv = v; b = c; } }
  return b;
}
export function rollout(s, rng = Math.random) { let g = 0; while (!s.over && g++ < 300) E.play(s, quick(s, s.turn, rng)); return s; }

/* ---------- PIMC: يجرب كل ورقة في عشرات التوزيعات المحتملة ---------- */
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const util = (s, p) => s.team ? s.ds[p] + s.ds[partner(p)] : s.ds[p];
export function pimc(st, know, p, { budget = 90, minS = 10, maxS = 140, rng = Math.random } = {}) {
  const L = legal(st, p);
  if (L.length <= 1) return L.map(c => ({ c, v: 0, n: 0 }));
  const sums = new Float64Array(L.length); let n = 0; const t0 = now();
  while (n < maxS && (n < minS || now() - t0 < budget)) {
    const hands = sample(st, know, p, rng), base = E.clone(st); base.hands = hands;
    for (let i = 0; i < L.length; i++) { const s = E.clone(base); E.play(s, L[i]); rollout(s, rng); sums[i] += util(s, p); }
    n++;
  }
  return L.map((c, i) => ({ c, v: sums[i] / n, n })).sort((a, b) => b.v - a.v);
}

/* ---------- قرارات صاحب المملكة والكشف ---------- */
const BASE = { king: -18.75, queens: -25, diamonds: -32.5, ltoosh: -48.75, trix: 125, complex: -125 };
// مولّد أرقام بذرة ثابتة: منجرب كل الخيارات على نفس التوزيعات بالضبط، فالمقارنة بتصير أدق بكتير
function seedRng(seed) { let h = seed >>> 0 || 1; return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; }; }
export function chooseContract(hand, avail, owner, team, { samples = 40, rng = Math.random } = {}) {
  if (avail.length === 1) return { ct: avail[0], ranked: [{ ct: avail[0], v: 0 }] };
  const deals = [];
  for (let k = 0; k < samples; k++) {
    const mine = new Set(hand), pool = [];
    for (let c = 0; c < 52; c++) if (!mine.has(c)) pool.push(c);
    for (let i = pool.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [pool[i], pool[j]] = [pool[j], pool[i]]; }
    let i = 0; deals.push({ hands: [0, 1, 2, 3].map(q => q === owner ? hand.slice() : pool.slice(i, i += 13)), seed: (rng() * 4294967296) >>> 0 });
  }
  const ranked = avail.map(ct => {
    let sum = 0;
    for (const d of deals) { const st = E.newDeal(ct, owner, d.hands.map(h => h.slice())); st.team = team; rollout(st, seedRng(d.seed)); sum += util(st, owner); }
    const ev = sum / samples; return { ct, v: ev - BASE[ct] * (team ? 2 : 1), ev };
  }).sort((a, b) => b.v - a.v);
  return { ct: ranked[0].ct, ranked };
}
export function decideDouble(st, p, cards, { samples = 40, bias = 0, rng = Math.random } = {}) {
  const out = [], deals = [];
  for (let k = 0; k < samples; k++) deals.push({ hands: sample(st, null, p, rng), seed: (rng() * 4294967296) >>> 0 });
  for (const c of cards) {
    const ev = on => {
      let sum = 0;
      for (const d of deals) { const s = E.clone(st); s.dbl = { ...st.dbl }; if (on) s.dbl[c] = p; else delete s.dbl[c]; s.hands = d.hands.map(h => h.slice()); rollout(s, seedRng(d.seed)); sum += util(s, p); }
      return sum / samples;
    };
    const gain = ev(true) - ev(false);
    out.push({ c, gain, yes: gain + bias > 2 });
  }
  return out;
}

/* ---------- شروح المدرب (لماذا هذه الورقة) ---------- */
export function why(st, p, c) {
  const SNm = E.SN, nm = E.cname;
  if (st.ct === 'trix') {
    const { opens, helps } = trixParts(st, p, c);
    if (rank(c) === 11 && helps >= 2 && !opens) return 'شب ' + SNm[suit(c)] + ' بيفتح الطريق للخصوم من جهتين وما بيخدمك';
    if (opens && helps) return 'بتفتح لحالك ' + opens + (opens > 1 ? ' ورق' : ' ورقة') + ' بعدها، والفايدة للخصوم بتتأخر';
    if (opens) return 'بتفتح لحالك ' + opens + (opens > 1 ? ' ورق' : ' ورقة') + ' وما بتفيد حدا';
    if (!helps) return 'ورقة ميتة: ما بتفتح طريق لحدا';
    return 'هي بوابة بيحتاجها غيرك، ورميها بيفكّ الخصوم';
  }
  const t = st.trick, h = st.hands[p], pen = pv(st, c);
  const unseen = []; const pl = new Set(st.played);
  for (let x = 0; x < 52; x++) if (!pl.has(x) && !h.includes(x)) unseen.push(x);
  if (!t.length) {
    const higher = unseen.filter(x => suit(x) === suit(c) && rank(x) > rank(c)).length;
    if (pen) return 'عم تبدأ بورقة عقوبة وممكن تاكلها إنت';
    if (E.flags(st.ct).k && suit(c) === 1 && !st.kk && !h.includes(KH) && rank(c) < 13) return 'كبة صغيرة بتضغط على صاحب الشايب';
    if (h.filter(x => suit(x) === suit(c)).length === 1) return 'بتخلص من ' + SNm[suit(c)] + ' لتهرّب عليه بعدين';
    if (higher >= 2) return 'ورقة صغيرة والخصوم معهم ' + higher + ' ورق أعلى منها، فاحتمال تاكل ضعيف';
    return higher ? 'ممكن تاكل هاللطشة' : 'هي أعلى ورقة باقية من نقشها: رح تاكل فيها';
  }
  const w = trickWinner(t), led = suit(t[0].c), mate = st.team && w.p === partner(p);
  if (suit(c) !== led) {
    if (pen) return mate ? 'انتبه: اللطشة لشريكك، والتهريب عليه بيخسّر فريقك' : 'تهريب ' + nm(c) + ' وإنت قاطع، فبياكلها غيرك';
    return 'إنت قاطع: بتخلص من ورقة عالية بدون ما تاكل';
  }
  if (rank(c) < rank(w.c)) {
    if (pen) return mate ? 'انتبه: اللطشة لشريكك' : 'تهريب ' + nm(c) + ' تحت ورقة أعلى منها';
    return 'ورقة تحت الرابحة: ما رح تاكل فيها';
  }
  if (t.length === 3) return pen ? 'رح تاكل اللطشة ومعها ' + nm(c) : 'رح تاكل اللطشة بكل الأحوال، فارمي أعلى ورقة لتخلص منها';
  return 'ممكن تاكل هاللطشة إذا ما حدا لعب بعدك أعلى منها';
}
export function contractWhy(hand, ct) {
  const len = [0, 0, 0, 0]; hand.forEach(c => len[suit(c)]++);
  const has = (s, r) => hand.includes(cid(s, r));
  if (ct === 'king') return has(1, 13) ? (len[1] >= 5 ? 'الشايب معك بس الكبة طويلة وبتحميه' : 'الشايب معك والكبة قليلة: خطر') : has(1, 14) ? 'آس الكبة معك وممكن يجبرك تاكل الشايب' : 'لا شايب ولا آس كبة معك: تسماية آمنة';
  if (ct === 'queens') { const q = [0, 1, 2, 3].filter(s => has(s, 12)).length; return q ? 'معك ' + q + (q > 1 ? ' بنات' : ' بنت') : 'ما معك بنات'; }
  if (ct === 'diamonds') { const hi = hand.filter(c => suit(c) === 3 && rank(c) >= 10).length; return hi ? 'معك ديناري عالية ممكن تاكل فيها' : 'ديناريك صغار'; }
  if (ct === 'ltoosh') { const hi = hand.filter(c => rank(c) >= 12).length; return hi >= 4 ? 'ورق عالي كتير يعني لطوش كتير' : 'ورقك صغير نوعاً ما'; }
  if (ct === 'trix') { const j = [0, 1, 2, 3].filter(s => has(s, 11)).length; return j >= 2 ? 'معك ' + j + ' شباب: إنت بتتحكم بفتح النقوش' : j ? 'شب واحد: إيد عادية للتركس' : 'ما معك شب: رح تستنى غيرك'; }
  if (ct === 'complex') return has(1, 13) ? 'الشايب معك: الكومبلكس خطر' : 'إيدك بتتحمّل الكومبلكس';
  return '';
}

/* ---------- اتفاقات الشراكة: لغة الطاولة ----------
   البوت بيحسب بالمحاكاة شو الأحسن، وهون منطبّق اتفاقات اللاعبين المحترفين
   بس إذا ما بتكلّف الفريق أكتر من حد معيّن عن أحسن حركة */
const T_REQ = 25, T_RET = 25, T_AVOID = 12, T_DBL = 20, T_SUIT = 12, T_DISC = 3;
export const CONV = { ret: 1, avoid: 0, dbl: 1, suit: 1, req: 1, disc: 0, read: 1, qv: 0, khard: 0 };
// اتفاقات اللغة (الطلب وردّه وأي ورقة نفتح فيها) بس إذا شريك البوت إنسان؛ بين البوتات الحساب الصافي أقوى
function choose(ev, list, tol) { const best = ev[0].v, ok = list.filter(e => e.v >= best - tol); if (!ok.length) return ev; return [ok[0], ...ev.filter(e => e !== ok[0])]; }
const voidIn = (know, q, s) => know && know.notHas[q] && know.notHas[q].includes(cid(s, 2)) && know.notHas[q].includes(cid(s, 14));
function penOut(st, p) { // في عقوبة لسا ما انلعبت ومش معنا؟
  const f = E.flags(st.ct), h = st.hands[p], m = st.hands[partner(p)] || [];
  if (f.k && !st.kk && !h.includes(KH) && !st.played.includes(KH)) return true;
  if (f.q && [0, 1, 2, 3].some(s => { const q = cid(s, 12); return !st.played.includes(q) && !h.includes(q); })) return true;
  if (f.d && st.played.filter(c => suit(c) === 3).length + h.filter(c => suit(c) === 3).length < 13) return true;
  return false;
}
export function conventions(st, know, p, ev, human = false) {
  if (!st.team || st.ct === 'trix' || ev.length < 2) return ev;
  const H = human;
  const f = E.flags(st.ct), h = st.hands[p], m = partner(p), t = st.trick, pen = c => penParts(st, c).pen;
  const of = s => ev.filter(e => suit(e.c) === s);
  if (!t.length) {
    // 0) بالختيار: ما منفتح كبة إذا ممكن الختيار يكون مع شريكنا
    if (f.k && !st.kk && !h.includes(KH)) { const no = ev.filter(e => suit(e.c) !== 1); if (no.length && (CONV.khard || no[0].v >= ev[0].v - 10)) ev = no; }
    const kRisk = s => f.k && s === 1 && !st.kk && !h.includes(KH);
    // 1) ردّ الطلب: منرجّع لشريكنا النقشة اللي فتحها، بورقة صغيرة
    const ms = st.ml ? st.ml[m] : -1, lt = st.last, rs = lt && lt.w === p && lt.t[0].p === m ? suit(lt.t[0].c) : -1;
    if (H && CONV.ret && rs >= 0 && !kRisk(rs)) { // "ون-تو": شلنا طلب شريكنا، فمنرجّعله نفس النقشة
      const back = of(rs).filter(e => !pen(e.c)).sort((x, y) => rank(x.c) - rank(y.c));
      if (back.length) { const r = choose(ev, back, T_RET); if (r !== ev) return r; }
    }
    if (false) {
      const back = of(ms).filter(e => !pen(e.c)).sort((x, y) => rank(x.c) - rank(y.c));
      if (back.length) { const r = choose(ev, back, T_RET); if (r !== ev) return r; }
    }
    // 2) طلب الخصم: ما منفتح النقشة اللي فتحها الخصم (بدّه ياها ترجعله)
    const opp = [(p + 1) % 4, (p + 3) % 4], oReq = new Set(opp.map(q => st.ml ? st.ml[q] : -1).filter(s => s >= 0 && s !== ms));
    if (CONV.avoid && oReq.size) { const keep = ev.filter(e => !oReq.has(suit(e.c))); if (keep.length && keep[0].v >= ev[0].v - T_AVOID) ev = [keep[0], ...ev.filter(e => e !== keep[0])]; }
    // 3) ورقة مدبّلة: إذا الخصم اللي بيلعب آخر واحد دبّل، ما منفتح نقشتها (إلا إذا شريكنا فتحها)
    //    وإذا الخصم اللي بعدنا دبّل وما معنا أعلى منها، منفتحها بورقة صغيرة لتطلع
    if (CONV.dbl) for (const k in st.dbl) {
      const c = +k, q = st.dbl[k]; if (st.played.includes(c) || q === p || q === m) continue;
      const s = suit(c);
      if (q === (p + 3) % 4 && ms !== s) { const keep = ev.filter(e => suit(e.c) !== s); if (keep.length && keep[0].v >= ev[0].v - T_DBL) ev = [keep[0], ...ev.filter(e => e !== keep[0])]; }
      if (q === (p + 1) % 4 && !h.some(x => suit(x) === s && rank(x) > rank(c))) { const low = of(s).filter(e => !pen(e.c)).sort((x, y) => rank(x.c) - rank(y.c)); if (low.length) { const r = choose(ev, low, T_DBL); if (r !== ev) return r; } }
    }
    // 4) أي ورقة من النقشة: ورقتين = الأعلى أول. كذا ورقة صغيرة = من الأعلى للأوطى. غير هيك = الأصغر لشريكك يقرا
    const s0 = suit(ev[0].c), cs = of(s0).filter(e => !pen(e.c)), n = h.filter(x => suit(x) === s0).length;
    if (H && CONV.suit && cs.length > 1) {
      let order;
      if (n === 2) order = cs.slice().sort((x, y) => rank(y.c) - rank(x.c));
      else if (n >= 3 && h.filter(x => suit(x) === s0).every(x => rank(x) <= 9)) order = cs.slice().sort((x, y) => rank(y.c) - rank(x.c));
      else order = cs.slice().sort((x, y) => rank(x.c) - rank(y.c));
      return choose(ev, order, T_SUIT);
    }
    return ev;
  }
  const led = suit(t[0].c), w = trickWinner(t), follow = h.some(x => suit(x) === led);
  // 5) تلبية الطلب: شريكنا فتح، منشيل بأعلى ورقة إذا الشيلة ما بتجيب عقوبة، لنرجّعله نقشته
  if (H && CONV.req && follow && t[0].p === m && !f.t && t.every(x => !pen(x.c)) && !(f.d && led === 3) && !(f.k && led === 1 && !st.kk)) {
    const after = [0, 1, 2, 3].filter(q => q !== p && !t.some(x => x.p === q));
    const qOut = f.q && !st.played.includes(cid(led, 12)) && !h.includes(cid(led, 12)) && after.some(q => q !== m);
    const danger = qOut || (after.some(q => q !== m && voidIn(know, q, led)) && penOut(st, p));
    if (!danger) {
      const top = ev.filter(e => suit(e.c) === led && rank(e.c) > rank(w.c) && !pen(e.c)).sort((x, y) => rank(y.c) - rank(x.c));
      if (top.length) { const r = choose(ev, top, T_REQ); if (r !== ev) return r; }
    }
  }
  // 6) قاطع ومافي شي خطر نهرّبه: منتخلص من الآسات والشياب بكير
  if (CONV.disc && !follow) {
    const near = ev.filter(e => e.v >= ev[0].v - T_DISC && !pen(e.c)).sort((x, y) => rank(y.c) - rank(x.c));
    if (near.length && !pen(ev[0].c)) return [near[0], ...ev.filter(e => e !== near[0])];
  }
  return ev;
}
export const teamLead = (st, p, ev) => conventions(st, null, p, ev);

/* ---------- حماية الشريك بالقرار الحقيقي ----------
   ما منهرّب عقوبة إذا شريكنا عم يشيل اللطشة، أو لسا ما لعب و"ممكن" يشيلها.
   "ممكن" يعني: في ورقة أعلى من الرابحة بنفس النقشة لسا ما انلعبت ومش معنا، وشريكنا مش قاطع منها */
export function mateRisk(st, know, p) {
  const t = st.trick; if (!t.length) return false;
  const m = partner(p), w = trickWinner(t), led = suit(t[0].c);
  if (w.p === m) return true;
  if (t.some(x => x.p === m)) return false;
  if (know && know.notHas[m] && know.notHas[m].includes(cid(led, 14)) && know.notHas[m].includes(cid(led, 2))) return false; // قاطع
  const gone = new Set([...st.played, ...st.hands[p], ...t.map(x => x.c)]);
  for (let r = rank(w.c) + 1; r <= 14; r++) { const c = cid(led, r); if (!gone.has(c) && !(st.dbl && st.dbl[c] != null && st.dbl[c] !== m) && !(st.shown && st.shown[c] != null && st.shown[c] !== m)) return true; }
  return false;
}
