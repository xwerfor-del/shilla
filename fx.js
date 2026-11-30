// الشلّة — الصوت والاهتزاز والحركة
import { suit, rank, RL, SU, cname } from './engine.js?v=7';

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
const SFX = {
  card: () => noise(.06, 2400, .45),
  shuffle: () => { for (let i = 0; i < 14; i++) noise(.03, 1500 + Math.random() * 900, .22, i * .035); },
  deal: () => noise(.04, 3000, .18),
  sweep: () => noise(.28, 600, .25, 0, 2800),
  turn: () => tone(880, .12, .05, 0, 'sine'),
  good: () => [660, 880].forEach((f, i) => tone(f, .22, .08, i * .08, 'triangle')),
  bad: () => { tone(220, .28, .1); tone(165, .32, .08, .12); },
  chime: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .35, .1, i * .09, 'triangle')),
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .5, .1, i * .11, 'triangle')),
  pop: () => tone(1200, .06, .05, 0, 'triangle'),
  tap: () => tone(700, .035, .035, 0, 'triangle'),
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

/* ---------- الموسيقى: لحن شرقي هادي مولّد، بلا ملفات ---------- */
// مقام حجاز على ري: ري مي♭ فا# صول لا سي♭ دو
const HJ = [293.7, 311.1, 370, 392, 440, 466.2, 523.3, 587.3];
let mT = 0, mStep = 0;
function pluck(fq, at, vol, dur = 1.4) {
  const a = AC, t = a.currentTime + at, o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter();
  o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = fq; o2.frequency.value = fq * 2.001; lp.type = 'lowpass'; lp.frequency.value = 1800;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(lp); o2.connect(lp); lp.connect(g).connect(MG); o.start(t); o2.start(t); o.stop(t + dur + .1); o2.stop(t + dur + .1);
}
function bar() {
  if (!AC || !fxCfg.music) return;
  const pat = [[0, 2, 4, 3], [4, 3, 2, 1], [0, 3, 5, 4], [2, 1, 0, 0]][mStep++ % 4];
  pluck(HJ[0] / 2, 0, .05, 3.2); if (mStep % 2) pluck(HJ[4] / 2, 1.6, .035, 2.4);
  pat.forEach((n, i) => { if (Math.random() < .82) pluck(HJ[n], .4 * i + (i % 2 ? .05 : 0), .045 + Math.random() * .02); });
  if (Math.random() < .3) pluck(HJ[7], 1.7, .03, 1.8);
}
export function music() {
  if (!AC) return;
  const v = fxCfg.music ? (fxCfg.mvol ?? 35) / 100 : 0;
  MG.gain.setTargetAtTime(v, AC.currentTime, .4);
  clearInterval(mT); mT = 0;
  if (fxCfg.music) { bar(); mT = setInterval(bar, 3200); }
}
export function setVolumes() { if (!AC) return; SG.gain.value = (fxCfg.svol ?? 80) / 80; music(); }
document.addEventListener('visibilitychange', () => { if (!AC) return; if (document.hidden) { clearInterval(mT); mT = 0; MG.gain.value = 0; } else music(); });
