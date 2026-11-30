// الشلّة — الصوت والاهتزاز والحركة
import { suit, rank, RL, SU, cname, flags, KH, isQ } from './engine.js?v=7';

export const fxCfg = { sound: true, haptic: true, motion: true, speed: 'normal', svol: 80, music: false, mvol: 35 };
export const reduced = () => !fxCfg.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const K = () => fxCfg.speed === 'fast' ? .6 : fxCfg.speed === 'slow' ? 1.25 : 1;
export const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- الصوت (مولّد، بلا ملفات) ---------- */
let AC = null;
let SG = null, MG = null;
const ac = () => { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); SG = AC.createGain(); SG.connect(AC.destination); MG = AC.createGain(); MG.gain.value = 0; MG.connect(AC.destination); } if (AC.state === 'suspended') AC.resume(); SG.gain.value = (fxCfg.svol ?? 80) / 80; return AC; };
const out = () => SG;
export function unlockAudio() { if (fxCfg.sound || fxCfg.music) try { ac(); music(); } catch (e) { } }
function noise(dur, freq, vol, at = 0, to = 0) {
  const a = ac(), t = a.currentTime + at, len = Math.max(1, Math.floor(a.sampleRate * dur)), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.linearRampToValueAtTime(to, t + dur);
  const g = a.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(out()); s.start(t);
}
function tone(fq, dur, vol, at = 0, type = 'sine') {
  const a = ac(), t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = fq;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(out()); o.start(t); o.stop(t + dur + .05);
}
// صوت ورق ناعم: ضجة مفلترة لتحت مع بداية ناعمة، بدل التكة الحادة
function soft(dur, freq, vol, at = 0, to = 0, q = .7) {
  const a = ac(), t = a.currentTime + at, len = Math.max(1, Math.floor(a.sampleRate * dur)), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) { const x = i / len; d[i] = (Math.random() * 2 - 1) * Math.min(1, x * 25) * (1 - x) ** 2.2; }
  const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.linearRampToValueAtTime(to, t + dur);
  const g = a.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(out()); s.start(t);
}
const SFX = {
  card: () => { soft(.07, 1500, .32); tone(150, .05, .04, 0, 'sine'); },
  shuffle: () => { for (let i = 0; i < 12; i++) soft(.04, 1200 + Math.random() * 500, .14, i * .04); },
  deal: () => soft(.05, 1700, .12),
  sweep: () => soft(.26, 500, .16, 0, 1500),
  turn: () => tone(587, .18, .035, 0, 'sine'),
  good: () => [523, 659].forEach((f, i) => tone(f, .25, .05, i * .09, 'sine')),
  bad: () => { tone(220, .26, .06); tone(185, .3, .05, .12); },
  chime: () => [523, 659, 784].forEach((f, i) => tone(f, .4, .05, i * .1, 'sine')),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .55, .06, i * .12, 'sine')),
  pop: () => tone(880, .07, .03, 0, 'sine'),
  tap: () => tone(520, .04, .02, 0, 'sine'),
  boom: () => { tone(78, .55, .5, 0, 'sine'); tone(52, .7, .35, .04, 'sine'); soft(.45, 380, .4); },
  thud: () => { tone(150, .25, .22, 0, 'sine'); soft(.18, 700, .18); },
  gold: () => [1319, 1760, 2093].forEach((f, i) => tone(f, .3, .035, i * .07, 'sine')),
};
export function sfx(n) { if (!fxCfg.sound) return; try { SFX[n](); } catch (e) { } }
export function buzz(ms) { if (!fxCfg.haptic) return; try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } }

/* ---------- الأوراق ---------- */
export function cardHTML(c, cls = '', attr = '') {
  const r = rank(c), s = suit(c), red = s % 2 === 1;
  const ix = `<b>${RL(r)}</b><i>${SU[s]}</i>`, face = r >= 11 && r <= 13;
  return `<div class="card ${red ? 'red' : 'blk'} ${cls}" data-c="${c}" ${attr} aria-label="${cname(c)}"><span class="ix">${ix}</span><span class="mid ${face ? 'face' : ''}">${face ? `<em>${RL(r)}</em>` : ''}${SU[s]}</span><span class="ix2">${ix}</span></div>`;
}
export const backHTML = (cls = '', st = '') => `<div class="card back ${cls}" style="${st}"></div>`;

/* ---------- حركة الطيران ---------- */
export const rectOf = el => el ? el.getBoundingClientRect() : null;
export function flyFrom(el, from, { dur = 340, rot = 0, scale } = {}) {
  if (!el || !from || reduced()) return Promise.resolve();
  const to = el.getBoundingClientRect(); if (!to.width) return Promise.resolve();
  const sx = scale ?? Math.min(1.6, from.width / to.width);
  const a = el.animate([
    { transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px,${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${sx}) rotate(${rot}deg)`, opacity: .95 },
    { transform: 'none', opacity: 1 }], { duration: dur * K(), easing: 'cubic-bezier(.2,.75,.25,1)' });
  return a.finished.catch(() => { });
}
export function flyTo(el, to, { dur = 420, fade = true, scale = .32 } = {}) {
  if (!el || !to || reduced()) return Promise.resolve();
  const f = el.getBoundingClientRect();
  const a = el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${to.left + to.width / 2 - f.left - f.width / 2}px,${to.top + to.height / 2 - f.top - f.height / 2}px) scale(${scale}) rotate(18deg)`, opacity: fade ? 0 : 1 }],
    { duration: dur * K(), easing: 'cubic-bezier(.55,0,.25,1)', fill: 'forwards' });
  return a.finished.catch(() => { });
}
export function ghost(html, from, to, { dur = 320, fade = true } = {}) {
  if (!from || !to || reduced()) return Promise.resolve();
  const d = document.createElement('div'); d.className = 'flyghost'; d.innerHTML = html;
  d.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
  document.body.appendChild(d);
  const a = d.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${to.left + to.width / 2 - from.left - from.width / 2}px,${to.top + to.height / 2 - from.top - from.height / 2}px) scale(${to.width / from.width})`, opacity: fade ? .15 : 1 }],
    { duration: dur * K(), easing: 'cubic-bezier(.3,.6,.2,1)', fill: 'forwards' });
  return a.finished.catch(() => { }).then(() => d.remove());
}

/* ---------- احتفال ---------- */
export function confetti() {
  if (reduced()) return;
  const c = document.createElement('canvas'); c.className = 'confetti'; document.body.appendChild(c);
  const x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight;
  const P = Array.from({ length: 150 }, () => ({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35, vx: (Math.random() - .5) * 12, vy: -Math.random() * 13 - 4, s: 4 + Math.random() * 6, r: Math.random() * 6, c: ['#E7BE7F', '#C98C4B', '#C8102E', '#FFFFFF', '#3FA56B'][(Math.random() * 5) | 0] }));
  let t = 0; const f = () => { x.clearRect(0, 0, W, H); for (const p of P) { p.vy += .35; p.x += p.vx; p.y += p.vy; p.r += .2; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .6); x.restore(); } if (++t < 150) requestAnimationFrame(f); else c.remove(); }; f();
}
export function countUp(el, to, dur = 900) {
  if (!el) return; const fmt = n => n > 0 ? '+' + n : String(n);
  if (reduced()) { el.textContent = fmt(to); return; }
  const t0 = performance.now(); const s = () => { const k = Math.min(1, (performance.now() - t0) / dur); el.textContent = fmt(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(s); }; s();
}

/* ---------- أجواء الطاولة ---------- */
export function ambient(layer, t) {
  layer.innerHTML = ''; layer.dataset.fx = t.fx;
  if (reduced()) return;
  const n = { dust: 26, dew: 22, bubbles: 16, embers: 22, sparkle: 20, ripple: 0, veins: 14 }[t.fx] ?? 18;
  let h = '<div class="rays"></div>';
  for (let i = 0; i < n; i++) {
    const L = Math.random() * 100, T = 25 + Math.random() * 70, d = 6 + Math.random() * 7, dl = -Math.random() * 12, x = (Math.random() - .5) * 70, sz = t.fx === 'bubbles' ? 4 + Math.random() * 7 : 2 + Math.random() * 2.5;
    h += `<i class="pt" style="left:${L}%;top:${T}%;--d:${d}s;--dl:${dl}s;--x:${x}px;--s:${sz}px;--pc:${t.pc}"></i>`;
  }
  if (t.fx === 'ripple') h += '<span class="rip"></span><span class="rip" style="animation-delay:-2s"></span><span class="rip" style="animation-delay:-4s"></span>';
  if (t.fx === 'veins') h += '<span class="vein"></span>';
  layer.innerHTML = h;
}

/* ---------- طاولة التركس: كل نقش عمود طولي، الشباب بصف واحد، الأعلى لفوق والأقل لتحت ---------- */
export function boardHTML(board, order = [1, 0, 3, 2]) {
  return order.map(s => {
    const b = board[s]; let h = '';
    if (!b) h = `<span class="slot ${s % 2 ? 'red' : ''}" style="--k:0">${SU[s]}</span>`;
    else for (let r = b.lo; r <= b.hi; r++) { const k = r - 11; h += cardHTML(s * 13 + r - 2, '', `style="--k:${k};z-index:${20 - k}"`); }
    return `<div class="bcol" data-s="${s}">${h}</div>`;
  }).join('');
}
export function layoutBoard() {
  const bd = document.getElementById('gboard'), tb = document.getElementById('gtable'); if (!bd || !tb) return;
  const H = tb.clientHeight, W = tb.clientWidth, top = 112, bot = 78, avail = Math.max(200, H - top - bot - 8);
  const w = Math.max(30, Math.min(46, (W * .6 - 24) / 4)), st = Math.max(13, Math.min(26, (avail - w * 1.42) / 12));
  bd.style.setProperty('--w', w.toFixed(1) + 'px'); bd.style.setProperty('--st', st.toFixed(1) + 'px');
  bd.style.top = (top + (avail - (12 * st + w * 1.42)) / 2) + 'px';
}

/* ---------- لافتة بأول المملكة ---------- */
export function banner(title, sub = '') {
  const host = document.getElementById('gbub'); if (!host) return;
  const b = document.createElement('div'); b.className = 'kbanner'; b.innerHTML = `<b>${title}</b>${sub ? `<small>${sub}</small>` : ''}`;
  host.appendChild(b); sfx('chime'); setTimeout(() => b.classList.add('out'), 1700); setTimeout(() => b.remove(), 2200);
}

/* ---------- الموسيقى: "العود يسوق" — عود ودربكة وتصفيق خليجي، تأليف الشلّة ومولّدة بالكود ---------- */
// مقام بياتي على ري. الدرجات بالنصف تون (1.5 = ربع تون للمي نص بيمول)
const BAY = [0, 1.5, 3, 5, 7, 8, 10, 12, 13.5, 15, 17], BPM = 100, STEP = 60 / BPM / 4, BAR = STEP * 16;
const hz = d => 146.83 * 2 ** (BAY[d] / 12);
// اللحن: [الخطوة، الدرجة، الطول بالخطوات]. 8 مازورات، وبعدين بيرجع
const MEL = [
  [[0, 4, 2], [2, 3, 1], [3, 2, 1], [4, 3, 2], [6, 4, 2], [8, 5, 3], [11, 4, 1], [12, 3, 2], [14, 2, 2]],
  [[0, 1, 2], [2, 2, 1], [3, 3, 1], [4, 2, 2], [6, 1, 2], [8, 0, 6], [14, 1, 1], [15, 2, 1]],
  [[0, 3, 2], [2, 4, 1], [3, 5, 1], [4, 7, 3], [7, 6, 1], [8, 5, 2], [10, 4, 2], [12, 5, 1], [13, 4, 1], [14, 3, 2]],
  [[0, 2, 2], [2, 1, 2], [4, 0, 4], [8, 4, 2], [10, 3, 1], [11, 2, 1], [12, 1, 2], [14, 0, 2]],
  [[0, 7, 4], [4, 8, 2], [6, 7, 2], [8, 6, 2], [10, 5, 2], [12, 6, 2], [14, 7, 2]],
  [[0, 9, 3], [3, 8, 1], [4, 7, 2], [6, 6, 2], [8, 5, 4], [12, 4, 4]],
  [[0, 5, 2], [2, 6, 2], [4, 7, 2], [6, 5, 2], [8, 4, 2], [10, 3, 2], [12, 4, 2], [14, 5, 2]],
  [[0, 4, 3], [3, 3, 1], [4, 2, 2], [6, 1, 2], [8, 0, 8]],
];
const ROOT = [0, 0, 3, 0, 4, 5, 3, 0];
// الإيقاع (16 خطوة): د = دُم، ت = تَك، ك = خفيفة، ص = تصفيق
const PERC = 'د.كت.كتد د.كت.تك'.split('').map(c => c === ' ' ? '.' : c);
const CLAP = [4, 12], CLAP2 = [4, 7, 12, 14];
const CTXS = new WeakMap();
function kit(ctx) {
  let k = CTXS.get(ctx); if (k) return k;
  const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  k = { nb, strings: new Map() }; CTXS.set(ctx, k); return k;
}
// وتر العود: خوارزمية كاربلس-سترونغ، وترين مدوزنين سوا متل العود الحقيقي
function oudBuf(ctx, f) {
  const K = kit(ctx), key = f.toFixed(2); if (K.strings.has(key)) return K.strings.get(key);
  const sr = ctx.sampleRate, len = Math.floor(sr * 1.6), buf = ctx.createBuffer(1, len, sr), out = buf.getChannelData(0);
  for (const [det, amp] of [[1, .6], [1.004, .4]]) {
    const N = Math.max(2, Math.round(sr / (f * det))), y = new Float32Array(len);
    let prev = 0; for (let i = 0; i < N; i++) { const r = Math.random() * 2 - 1; y[i] = (r + prev) * .5; prev = r; }
    for (let i = N; i < len; i++) y[i] = .4985 * (y[i - N] + y[i - N + 1 < i ? i - N + 1 : i - N]);
    for (let i = 0; i < len; i++) out[i] += y[i] * amp;
  }
  K.strings.set(key, buf); return buf;
}
function pluckOud(ctx, dest, f, t, v, dur) {
  const s = ctx.createBufferSource(); s.buffer = oudBuf(ctx, f);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
  const body = ctx.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 220; body.gain.value = 5; body.Q.value = 1.2;
  const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + dur, .06);
  s.connect(lp).connect(body).connect(g).connect(dest); s.start(t); s.stop(t + dur + .4);
}
function hit(ctx, dest, t, kind, v = 1) {
  const K = kit(ctx);
  if (kind === 'د') { // دُم: ضربة واطية بالنص
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(58, t + .16);
    g.gain.setValueAtTime(.55 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g).connect(dest); o.start(t); o.stop(t + .32);
  }
  const n = ctx.createBufferSource(); n.buffer = K.nb; n.playbackRate.value = .7 + Math.random() * .2;
  const f = ctx.createBiquadFilter(), g = ctx.createGain();
  if (kind === 'د') { f.type = 'lowpass'; f.frequency.value = 400; g.gain.setValueAtTime(.18 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + .12); }
  else if (kind === 'ت') { f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 1.1; g.gain.setValueAtTime(.32 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + .07); }
  else if (kind === 'ك') { f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 1.4; g.gain.setValueAtTime(.12 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + .045); }
  else { f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = .9; for (const dt of [0, .009, .02]) { g.gain.setValueAtTime(.22 * v, t + dt); g.gain.exponentialRampToValueAtTime(.002, t + dt + .05); } g.gain.setValueAtTime(.12 * v, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + .16); }
  n.connect(f).connect(g).connect(dest); n.start(t, Math.random() * .5); n.stop(t + .25);
}
function bassNote(ctx, dest, f, t, dur) {
  const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 300;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .02); g.gain.setTargetAtTime(0, t + dur * .7, .08);
  o.connect(lp).connect(g).connect(dest); o.start(t); o.stop(t + dur + .3);
}
// مازورة وحدة. bar بيحدد وين نحنا باللحن: 2 مازورة دخلة إيقاع، بعدين 8 لحن، وكل دورة تانية العود بيطلع أوكتاف بالمقطع التاني
export function scheduleBar(ctx, dest, t0, bar) {
  const intro = bar < 2, mi = ((bar - 2) % 8 + 8) % 8, cyc = Math.floor((bar - 2) / 8), fill = mi === 7 || bar === 1;
  for (let s = 0; s < 16; s++) {
    const t = t0 + s * STEP + (s % 2 ? STEP * .08 : 0), p = PERC[s]; // سوينغ خفيف
    if (p !== '.') hit(ctx, dest, t, p, s % 4 === 0 ? 1 : .85);
    if (fill && s >= 12) hit(ctx, dest, t + STEP / 2, 'ك', .9);
  }
  for (const s of (cyc % 2 ? CLAP2 : CLAP)) if (!intro) hit(ctx, dest, t0 + s * STEP, 'ص');
  if (intro) { if (bar === 1) for (const [s, d] of [[8, 0], [10, 4], [12, 3], [14, 2]]) pluckOud(ctx, dest, hz(d), t0 + s * STEP, .5, STEP * 2); return; }
  bassNote(ctx, dest, hz(ROOT[mi]) / 2, t0, STEP * 6); bassNote(ctx, dest, hz(ROOT[mi]) / 2, t0 + STEP * 8, STEP * 6);
  const up = cyc % 2 === 1 && mi >= 4 ? 0 : 0;
  for (const [s, d, l] of MEL[mi]) {
    const f = hz(d) * (up ? 2 : 1), t = t0 + s * STEP, dur = l * STEP;
    if (l >= 4) for (let r = 0; r < l * 2; r++) pluckOud(ctx, dest, f, t + r * STEP / 2, r ? .26 + (r % 2) * .06 : .55, STEP / 2 + .05); // ريشة: تريمولو
    else pluckOud(ctx, dest, f, t, .55, dur);
  }
}
let mT = 0, mBar = 0, mNext = 0;
function tick() {
  if (!AC || !fxCfg.music) return;
  while (mNext < AC.currentTime + 1.2) { scheduleBar(AC, MG, mNext, mBar++); mNext += BAR; }
}
export function music() {
  if (!AC) return;
  const v = fxCfg.music ? (fxCfg.mvol ?? 35) / 100 * .7 : 0;
  MG.gain.setTargetAtTime(v, AC.currentTime, .4);
  clearInterval(mT); mT = 0;
  if (fxCfg.music) { if (mNext < AC.currentTime) { mNext = AC.currentTime + .1; mBar = 0; } tick(); mT = setInterval(tick, 400); }
}
export function setVolumes() { if (!AC) return; SG.gain.value = (fxCfg.svol ?? 80) / 80; music(); }
// للتجربة: بيطلع المقطع كملف صوت
export async function renderMusic(sec = 30, sr = 44100) {
  const ctx = new OfflineAudioContext(1, Math.floor(sr * sec), sr), g = ctx.createGain(); g.gain.value = .7; g.connect(ctx.destination);
  for (let b = 0, t = .05; t < sec; b++, t += BAR) scheduleBar(ctx, g, t, b);
  return ctx.startRendering();
}
document.addEventListener('visibilitychange', () => { if (!AC) return; if (document.hidden) { clearInterval(mT); mT = 0; MG.gain.value = 0; } else music(); });

// للملصقات: مخرج الصوت حسب إعدادات المؤثرات
export function audioOut() { if (!fxCfg.sound) return null; try { const a = ac(); return { ctx: a, dest: SG }; } catch (e) { return null; } }

/* ---------- لحظات قوية: أكل الشايب أو البنت ---------- */
function seatPt(v) {
  const tb = document.getElementById('gtable'), av = document.querySelector('#seat' + v + ' .av'); if (!tb || !av) return null;
  const T = tb.getBoundingClientRect(), r = av.getBoundingClientRect();
  return { x: r.left - T.left + r.width / 2, y: r.top - T.top + r.height / 2, h: r.height, top: r.top - T.top < 60 };
}
function fxDiv(cls, p, html = '') { const d = document.createElement('div'); d.className = cls; d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; d.innerHTML = html; document.getElementById('gbub').appendChild(d); return d; }
export function trickMoment(trick, W, ct, dbl, toV, team, me) {
  const f = flags(ct); if (!f || !trick) return;
  const kh = f.k ? trick.find(x => x.c === KH) : null, qs = f.q ? trick.filter(x => isQ(x.c)) : [];
  if (!kh && !qs.length) return;
  const isK = !!kh, d = isK ? dbl && dbl[KH] != null : qs.some(x => dbl && dbl[x.c] != null);
  const ours = p => me != null && (p === me || (team && p === (me + 2) % 4));
  const p = seatPt(toV(W)); if (!p) return;
  const strong = isK || d, txt = (W === me ? 'أكلت ' : 'أكل ') + (isK ? 'الشايب' : qs.length > 1 ? qs.length + ' بنات' : 'بنت') + (d ? (isK ? ' مدبّل! ×2' : ' مدبّلة! ×2') : '!');
  const fl = fxDiv('mflash ' + (isK ? 'k' : 'q') + (d ? ' d' : ''), p); setTimeout(() => fl.remove(), 900);
  const lb = fxDiv('mlabel ' + (isK ? 'k' : 'q'), { x: p.x, y: p.top ? p.y + p.h / 2 + 34 : p.y - p.h / 2 - 22 }, txt); setTimeout(() => lb.remove(), 1900);
  { const W2 = document.getElementById('gtable').clientWidth, w = lb.offsetWidth; lb.style.left = Math.min(Math.max(p.x, w / 2 + 6), W2 - w / 2 - 6) + 'px'; }
  if (!reduced()) { const tb = document.getElementById('gtable'), a = isK ? 8 : d ? 4 : 0; if (a) tb.animate([0, 1, 2, 3, 4, 5].map(i => ({ transform: `translate(${i % 2 ? a : -a}px,${i % 3 ? a / 2 : -a / 2}px)` })).concat([{ transform: 'none' }]), { duration: isK ? 420 : 260 }); }
  sfx(strong ? 'boom' : 'thud'); buzz(isK ? [45, 40, 70] : d ? 40 : 18);
  // إذا إنت أو شريكك طعميتوا الخصم: لمعة ذهبية عندكم
  if (!ours(W)) for (const x of (isK ? [kh] : qs)) if (ours(x.p)) { const q = seatPt(toV(x.p)); if (q) { const g = fxDiv('mgold', q, '<i></i><i></i><i></i><i></i><i></i><i></i>'); setTimeout(() => g.remove(), 1100); setTimeout(() => sfx('gold'), 250); } }
}
