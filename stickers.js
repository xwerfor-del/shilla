// الشلّة — الملصقات المتحركة: "أبو الشلّة" بيعبّر عن كل عبارة، بحركة وصوت. كلها مرسومة ومؤلفة هون.
const NS = 'http://www.w3.org/2000/svg';
const OUT = '#2A160B', SKIN = '#F2C190', SKIN2 = '#D99A66', HAIR = '#2B1B12';

/* ---------- الشخصية ---------- */
const MOUTHS = {
  smile: '<path d="M84 121 Q100 133 116 121" fill="none" stroke="#5A1E12" stroke-width="4" stroke-linecap="round"/>',
  grin: '<path d="M80 118 Q100 140 120 118 Z" fill="#7A1E14" stroke="#5A1E12" stroke-width="3" stroke-linejoin="round"/><path d="M84 119 L116 119 L114 124 L86 124Z" fill="#fff"/>',
  laugh: '<path d="M78 115 Q100 152 122 115 Z" fill="#6A140E" stroke="#4A100A" stroke-width="3" stroke-linejoin="round"/><path d="M82 116 L118 116 L116 122 L84 122Z" fill="#fff"/><ellipse cx="100" cy="135" rx="10" ry="6" fill="#E0546A"/>',
  sad: '<path d="M86 130 Q100 120 114 130" fill="none" stroke="#5A1E12" stroke-width="4" stroke-linecap="round"/>',
  o: '<ellipse cx="100" cy="126" rx="8" ry="10" fill="#6A140E" stroke="#4A100A" stroke-width="3"/>',
  smirk: '<path d="M86 124 Q104 130 118 118" fill="none" stroke="#5A1E12" stroke-width="4" stroke-linecap="round"/>',
  flat: '<path d="M88 125 L112 125" fill="none" stroke="#5A1E12" stroke-width="4" stroke-linecap="round"/>',
};
function mascotClassic() {
  return `
  <defs>
    <radialGradient id="sk" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#FFD9AE"/><stop offset=".7" stop-color="${SKIN}"/><stop offset="1" stop-color="${SKIN2}"/></radialGradient>
    <linearGradient id="sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3C8A63"/><stop offset="1" stop-color="#1E5A3E"/></linearGradient>
    <radialGradient id="gold" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#FFF0B8"/><stop offset=".6" stop-color="#F2C062"/><stop offset="1" stop-color="#B9822C"/></radialGradient>
  </defs>
  <g id="behind"></g>
  <g id="char">
    <ellipse cx="100" cy="214" rx="62" ry="7" fill="#000" opacity=".28"/>
    <g id="body"><path d="M38 220 Q40 168 100 162 Q160 168 162 220 Z" fill="url(#sh)" stroke="${OUT}" stroke-width="3.5"/>
      <path d="M84 165 L100 186 L116 165" fill="#F6EFE2" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/></g>
    <g id="hd">
      <ellipse cx="46" cy="100" rx="9" ry="13" fill="url(#sk)" stroke="${OUT}" stroke-width="3"/><ellipse cx="154" cy="100" rx="9" ry="13" fill="url(#sk)" stroke="${OUT}" stroke-width="3"/>
      <ellipse cx="100" cy="98" rx="53" ry="58" fill="url(#sk)" stroke="${OUT}" stroke-width="3.5"/>
      <path d="M50 84 Q48 40 100 38 Q152 40 150 84 Q140 62 118 60 Q110 52 100 58 Q84 52 70 62 Q56 66 50 84Z" fill="${HAIR}" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M70 52 Q86 44 104 46" fill="none" stroke="#5A4232" stroke-width="4" stroke-linecap="round" opacity=".8"/><circle cx="72" cy="112" r="8" fill="#F08A80" opacity=".45"/><circle cx="128" cy="112" r="8" fill="#F08A80" opacity=".45"/>
      <g id="eyes">
        <g id="eL"><ellipse cx="80" cy="90" rx="10" ry="12" fill="#fff" stroke="${OUT}" stroke-width="2.5"/><circle class="pup" cx="81" cy="92" r="5" fill="#1B120C"/><circle cx="83" cy="89" r="1.6" fill="#fff"/>
          <rect class="lid" x="68" y="76" width="24" height="28" rx="10" fill="${SKIN}" stroke="${OUT}" stroke-width="2.5" transform="scale(1 0)" style="transform-box:fill-box;transform-origin:50% 0"/></g>
        <g id="eR"><ellipse cx="120" cy="90" rx="10" ry="12" fill="#fff" stroke="${OUT}" stroke-width="2.5"/><circle class="pup" cx="121" cy="92" r="5" fill="#1B120C"/><circle cx="123" cy="89" r="1.6" fill="#fff"/>
          <rect class="lid" x="108" y="76" width="24" height="28" rx="10" fill="${SKIN}" stroke="${OUT}" stroke-width="2.5" transform="scale(1 0)" style="transform-box:fill-box;transform-origin:50% 0"/></g>
      </g>
      <rect id="bL" x="68" y="68" width="24" height="7" rx="3.5" fill="${HAIR}"/><rect id="bR" x="108" y="68" width="24" height="7" rx="3.5" fill="${HAIR}"/>
      <ellipse cx="100" cy="104" rx="8" ry="7" fill="${SKIN2}" stroke="${OUT}" stroke-width="2.5"/><ellipse cx="97" cy="101" rx="2.5" ry="2" fill="#FFE3C4"/>
      <g id="mouth" transform="translate(0 7)">${Object.entries(MOUTHS).map(([k, v]) => `<g class="m-${k}" opacity="${k === 'smile' ? 1 : 0}">${v}</g>`).join('')}</g>
      <path id="must" d="M72 114 Q86 102 100 111 Q114 102 128 114 Q118 120 108 115 Q100 119 92 115 Q82 120 72 114Z" fill="${HAIR}" stroke="${OUT}" stroke-width="2.5" stroke-linejoin="round"/>
    </g>
    <g id="hL"><circle cx="46" cy="186" r="15" fill="url(#sk)" stroke="${OUT}" stroke-width="3"/></g>
    <g id="hR"><circle cx="154" cy="186" r="15" fill="url(#sk)" stroke="${OUT}" stroke-width="3"/></g>
  </g>
  <g id="front"></g>
  <g id="lbl"></g>`;
}
function mascotAli() {
  const curls = [[55,76,11],[60,58,14],[76,44,16],[96,37,16],[117,39,16],[136,48,15],[148,64,12],[151,80,9],[72,60,11],[92,54,11],[113,55,11],[130,62,10],[100,64,7],[84,64,7],[121,67,6]];
  return `
  <defs>
    <radialGradient id="sk" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#F7CFA6"/><stop offset=".7" stop-color="#E5AE82"/><stop offset="1" stop-color="#C98E62"/></radialGradient>
    <linearGradient id="sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBFAF6"/><stop offset="1" stop-color="#D9D4CA"/></linearGradient>
    <radialGradient id="gold" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#FFF0B8"/><stop offset=".6" stop-color="#F2C062"/><stop offset="1" stop-color="#B9822C"/></radialGradient>
    <radialGradient id="hr" cx="40%" cy="30%" r="70%"><stop offset="0" stop-color="#3A2A22"/><stop offset="1" stop-color="#140D0A"/></radialGradient>
  </defs>
  <g id="behind"></g>
  <g id="char">
    <ellipse cx="100" cy="214" rx="62" ry="7" fill="#000" opacity=".28"/>
    <g id="body"><path d="M38 220 Q40 168 100 162 Q160 168 162 220 Z" fill="url(#sh)" stroke="${OUT}" stroke-width="3.5"/>
      <path d="M80 166 Q100 180 120 166" fill="none" stroke="#B9B2A6" stroke-width="4" stroke-linecap="round"/></g>
    <g id="hd">
      <ellipse cx="51" cy="102" rx="8" ry="12" fill="url(#sk)" stroke="${OUT}" stroke-width="3"/><ellipse cx="149" cy="102" rx="8" ry="12" fill="url(#sk)" stroke="${OUT}" stroke-width="3"/>
      <ellipse cx="100" cy="102" rx="48" ry="58" fill="url(#sk)" stroke="${OUT}" stroke-width="3.5"/>
      <path d="M72 140 Q100 166 128 140 Q122 156 100 160 Q78 156 72 140Z" fill="#3A2A22" opacity=".22"/>
      <g id="hair">${curls.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#hr)" stroke="${OUT}" stroke-width="2.5"/>`).join('')}
        <path d="M70 44 q6 -4 12 0 M92 33 q6 -4 12 0 M114 35 q5 -2 9 2" fill="none" stroke="#5A4232" stroke-width="2.5" stroke-linecap="round" opacity=".9"/></g>
      <circle cx="74" cy="116" r="7" fill="#F08A80" opacity=".3"/><circle cx="126" cy="116" r="7" fill="#F08A80" opacity=".3"/>
      <g id="eyes">
        <g id="eL"><ellipse cx="81" cy="96" rx="9.5" ry="10.5" fill="#fff" stroke="${OUT}" stroke-width="2.5"/><circle class="pup" cx="82" cy="97" r="5" fill="#2A1A10"/><circle cx="84" cy="94.5" r="1.6" fill="#fff"/>
          <rect class="lid" x="69" y="83" width="24" height="26" rx="10" fill="#E5AE82" stroke="${OUT}" stroke-width="2.5" transform="scale(1 0)" style="transform-box:fill-box;transform-origin:50% 0"/></g>
        <g id="eR"><ellipse cx="119" cy="96" rx="9.5" ry="10.5" fill="#fff" stroke="${OUT}" stroke-width="2.5"/><circle class="pup" cx="120" cy="97" r="5" fill="#2A1A10"/><circle cx="122" cy="94.5" r="1.6" fill="#fff"/>
          <rect class="lid" x="107" y="83" width="24" height="26" rx="10" fill="#E5AE82" stroke="${OUT}" stroke-width="2.5" transform="scale(1 0)" style="transform-box:fill-box;transform-origin:50% 0"/></g>
      </g>
      <rect id="bL" x="68" y="77" width="26" height="8" rx="3.5" fill="#1B120C"/><rect id="bR" x="106" y="77" width="26" height="8" rx="3.5" fill="#1B120C"/>
      <path d="M100 98 Q96 110 92 114 Q100 118 106 113" fill="none" stroke="${OUT}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="88" cy="112" r="1.8" fill="#3A2216"/>
      <g id="mouth" transform="translate(0 10)">${Object.entries(MOUTHS).map(([k, v]) => `<g class="m-${k}" opacity="${k === 'smile' ? 1 : 0}">${v}</g>`).join('')}</g>
      <path id="must" d="M76 124 Q88 117 100 121 Q112 117 124 124 Q127 129 126 133 Q118 124 108 125 Q100 127 92 125 Q82 124 74 133 Q73 129 76 124Z" fill="#2A1A10" stroke="${OUT}" stroke-width="1.8" stroke-linejoin="round"/>
    </g>
    <g id="hL"><circle cx="46" cy="186" r="15" fill="url(#sk)" stroke="${OUT}" stroke-width="3"/></g>
    <g id="hR"><circle cx="154" cy="186" r="15" fill="url(#sk)" stroke="${OUT}" stroke-width="3"/></g>
  </g>
  <g id="front"></g>
  <g id="lbl"></g>`;
}
export let MASCOT = 'classic';
export const setMascot = m => { MASCOT = m; };
const mascot = () => MASCOT === 'ali' ? mascotAli() : mascotClassic();
const SUITC = { '♥': '#D21F3C', '♦': '#D21F3C', '♠': '#1B1B1B', '♣': '#1B1B1B' };
const card = (x, y, r, s, w = 30, extra = '') => `<g ${extra} style="transform-box:fill-box;transform-origin:50% 50%"><rect x="${x - w / 2}" y="${y - w * .7}" width="${w}" height="${w * 1.4}" rx="${w * .12}" fill="#FFFDF7" stroke="${OUT}" stroke-width="2.2"/>
  <text x="${x - w * .3}" y="${y - w * .3}" font-size="${w * .34}" font-weight="800" font-family="Georgia,serif" fill="${SUITC[s]}">${r}</text><text x="${x}" y="${y + w * .28}" font-size="${w * .5}" text-anchor="middle" fill="${SUITC[s]}">${s}</text></g>`;

/* ---------- أدوات الحركة ---------- */
let ROOT = null;
const $s = sel => ROOT.querySelector(sel);
function A(el, frames, o) {
  if (typeof el === 'string') el = $s(el); if (!el) return;
  if (!el.style.transformBox) { el.style.transformBox = 'fill-box'; el.style.transformOrigin = o.origin || '50% 50%'; }
  if (o.origin) el.style.transformOrigin = o.origin;
  // أول حركة على العنصر بتمسك أول إطار من البداية، والباقي بيمسك آخر إطار بس، لحتى ما يغطوا على بعض
  el._n = (el._n || 0) + 1;
  return el.animate(frames, { duration: o.dur || 400, delay: o.at || 0, easing: o.ease || 'cubic-bezier(.3,.7,.3,1)', fill: o.fill || (el._n === 1 ? 'both' : 'forwards'), iterations: o.it || 1, direction: o.dir || 'normal' });
}
const SPRING = 'cubic-bezier(.2,1.6,.4,1)';
function setMouth(k, at) { for (const m of ROOT.querySelectorAll('#mouth > g')) A(m, [{ opacity: m.classList.contains('m-' + k) ? 1 : 0 }, { opacity: m.classList.contains('m-' + k) ? 1 : 0 }], { at, dur: 1, fill: 'forwards' }); }
function blink(at) { for (const l of ROOT.querySelectorAll('.lid')) A(l, [{ transform: 'scale(1,0)' }, { transform: 'scale(1,1)' }, { transform: 'scale(1,0)' }], { at, dur: 220, origin: '50% 0' }); }
function brows(at, l, r, dur = 200) { A('#bL', [{ transform: 'none' }, { transform: l }], { at, dur }); A('#bR', [{ transform: 'none' }, { transform: r }], { at, dur }); }
let LBL_AT = 600;
function label(text, at, color = '#FFD36B', y = 30) {
  LBL_AT = at;
  $s('#lbl').innerHTML = `<text id="lt" x="100" y="${y}" text-anchor="middle" font-size="27" font-weight="900" font-family="'Baloo Bhaijaan 2','IBM Plex Sans Arabic',sans-serif" fill="${color}" stroke="${OUT}" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${text}</text>`;
  A('#lt', [{ transform: 'scale(0) rotate(-12deg)', opacity: 0 }, { transform: 'scale(1.25) rotate(4deg)', opacity: 1, offset: .6 }, { transform: 'scale(1) rotate(0)', opacity: 1 }], { at, dur: 420, ease: 'ease-out' });
}
function shake(at, amp = 6, dur = 300) { A('#stk', [0, 1, 2, 3, 4, 5].map(i => ({ transform: `translate(${i % 2 ? amp : -amp}px,${i % 3 ? -amp / 2 : amp / 2}px)` })).concat([{ transform: 'none' }]), { at, dur, ease: 'linear' }); }
function laughBob(at, n = 6, dur = 900) { A('#hd', [{ transform: 'none' }, { transform: 'translateY(-5px) rotate(-3deg)' }, { transform: 'translateY(2px) rotate(3deg)' }, { transform: 'none' }], { at, dur: dur / n * 2, it: n / 2, origin: '50% 90%' }); }
function puff(x, y, at, col = '#FFE9A8') {
  let s = ''; for (let i = 0; i < 8; i++) s += `<path class="ray" d="M${x} ${y} l0 -10" stroke="${col}" stroke-width="4" stroke-linecap="round" transform="rotate(${i * 45} ${x} ${y})"/>`;
  const g = document.createElementNS(NS, 'g'); g.innerHTML = s; $s('#front').appendChild(g);
  A(g, [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.6)', opacity: 1, offset: .4 }, { transform: 'scale(2.2)', opacity: 0 }], { at, dur: 500, origin: '50% 50%' });
}
const add = (where, html) => { const g = document.createElementNS(NS, 'g'); g.innerHTML = html; $s(where).appendChild(g); return g; };

/* ---------- الملصقات ---------- */
const S = {};
S['كب إيدك'] = () => {
  const R0 = [-28, -14, 0, 14, 28];
  const fan = add('#front', R0.map((r, i) => card(100 + (i - 2) * 9, 50, ['A', 'K', 'Q', 'J', '10'][i], ['♠', '♥', '♣', '♦', '♠'][i], 28, `class="fc"`)).join(''));
  [...fan.querySelectorAll('.fc')].forEach((c, i) => { c.style.transformOrigin = '50% 100%'; A(c, [{ transform: `rotate(${R0[i]}deg)` }, { transform: `rotate(${R0[i]}deg)` }], { dur: 1, origin: '50% 100%' }); });
  A(fan, [{ transform: 'translateY(30px) scale(.6)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], { dur: 300, ease: SPRING });
  A('#hL', [{ transform: 'none' }, { transform: 'translate(36px,-118px)' }], { dur: 300, ease: SPRING }); A('#hR', [{ transform: 'none' }, { transform: 'translate(-36px,-118px)' }], { dur: 300, ease: SPRING });
  A(fan, [{ transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }], { at: 300, dur: 120, it: 4, dir: 'alternate' });
  setMouth('grin', 0); brows(150, 'translateY(-6px) rotate(-8deg)', 'translateY(-6px) rotate(8deg)');
  // الضربة
  A(fan, [{ transform: 'translateY(0)' }, { transform: 'translateY(120px) scale(.9)' }], { at: 780, dur: 130, ease: 'cubic-bezier(.6,0,1,1)' });
  A('#hL', [{ transform: 'translate(36px,-118px)' }, { transform: 'translate(30px,-6px)' }], { at: 780, dur: 130, ease: 'cubic-bezier(.6,0,1,1)' });
  A('#hR', [{ transform: 'translate(-36px,-118px)' }, { transform: 'translate(-30px,-6px)' }], { at: 780, dur: 130, ease: 'cubic-bezier(.6,0,1,1)' });
  A('#hd', [{ transform: 'none' }, { transform: 'translateY(8px)' }, { transform: 'none' }], { at: 900, dur: 260 });
  shake(910, 7, 320);
  [...fan.querySelectorAll('.fc')].forEach((c, i) => A(c, [{ transform: `rotate(${R0[i]}deg)`, opacity: 1 }, { transform: `translate(${(i - 2) * 46}px,${-70 + Math.abs(i - 2) * 10}px) rotate(${R0[i] + (i - 2) * 160}deg)`, opacity: 1, offset: .7 }, { transform: `translate(${(i - 2) * 60}px,-20px) rotate(${R0[i] + (i - 2) * 220}deg)`, opacity: 0 }], { at: 920, dur: 900, ease: 'cubic-bezier(.1,.8,.3,1)', origin: '50% 50%' }));
  puff(100, 175, 910); setMouth('laugh', 920); laughBob(1100, 6, 900); label('كب إيدك!', 950);
  return 2600;
};
S['أكلو'] = () => {
  const k = add('#behind', `<mask id="bm" maskUnits="userSpaceOnUse" x="-50" y="-50" width="300" height="320"><rect x="-50" y="-50" width="300" height="320" fill="#fff"/><g id="bites"></g></mask><g mask="url(#bm)"><g id="kc">${card(44, 120, 'K', '♥', 64)}</g></g>`).querySelector('#kc');
  A(k, [{ transform: 'translateY(-200px) rotate(-30deg)' }, { transform: 'translateY(0) rotate(-8deg)' }], { dur: 450, ease: SPRING });
  const bites = $s('#bites'); bites.innerHTML = [[70, 84], [78, 118], [72, 152]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="#000"/>`).join('');
  [...bites.children].forEach((b, i) => { A(b, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { at: 600 + i * 260, dur: 90, origin: '50% 50%' }); A(k, [{ transform: 'rotate(-8deg)' }, { transform: 'translateX(-4px) rotate(-11deg)' }, { transform: 'rotate(-8deg)' }], { at: 600 + i * 260, dur: 140 }); });
  A('#char', [{ transform: 'translateX(34px)' }, { transform: 'translateX(34px)' }], { dur: 1 });
  A('#hL', [{ transform: 'none' }, { transform: 'translate(-6px,-54px) rotate(-20deg)' }], { at: 420, dur: 260, ease: SPRING });
  setMouth('o', 300); setMouth('laugh', 1350); brows(1350, 'translateY(-5px) rotate(-10deg)', 'translateY(-5px) rotate(10deg)');
  laughBob(1400, 8, 1100); A('#hR', [{ transform: 'none' }, { transform: 'translate(-10px,-30px)' }, { transform: 'translate(-6px,-24px)' }], { at: 1400, dur: 250, it: 4, dir: 'alternate' });
  const tears = add('#front', '<path d="M66 98 q-4 10 0 14 q4 -4 0 -14Z" fill="#7CC8FF" stroke="#2A5A8A" stroke-width="1.5"/><path d="M134 98 q-4 10 0 14 q4 -4 0 -14Z" fill="#7CC8FF" stroke="#2A5A8A" stroke-width="1.5"/>');
  A(tears, [{ transform: 'translate(34px,0)', opacity: 0 }, { transform: 'translate(34px,0)', opacity: 1, offset: .2 }, { transform: 'translate(34px,34px)', opacity: 0 }], { at: 1450, dur: 700, it: 2 });
  label('أكلو!', 1300);
  return 2800;
};
S['فرش ههههه'] = () => {
  const deck = add('#front', Array.from({ length: 9 }, (_, i) => card(100, 168, ['A', 'K', 'Q', 'J', '10', '9', '8', '7', '6'][i], ['♠', '♥', '♣', '♦'][i % 4], 26, `class="dc"`)).join(''));
  A(deck, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { dur: 300, ease: SPRING });
  [...deck.querySelectorAll('.dc')].forEach((c, i) => { const k = i - 4; A(c, [{ transform: 'none' }, { transform: `translate(${k * 19}px,${Math.abs(k) * 4 - 6}px) rotate(${k * 9}deg)` }], { at: 450 + i * 45, dur: 380, ease: SPRING }); });
  A('#hR', [{ transform: 'none' }, { transform: 'translate(-120px,-6px)' }], { at: 420, dur: 520, ease: 'ease-in-out' });
  for (let i = 0; i < 5; i++) puff(30 + i * 35, 140 + (i % 2) * 14, 600 + i * 90, '#FFF6C9');
  setMouth('grin', 200); setMouth('laugh', 1000); brows(1000, 'translateY(-5px) rotate(-10deg)', 'translateY(-5px) rotate(10deg)');
  laughBob(1050, 8, 1200); for (const e of ROOT.querySelectorAll('.lid')) A(e, [{ transform: 'scale(1,0)' }, { transform: 'scale(1,.7)' }], { at: 1000, dur: 120, origin: '50% 0' });
  const tears = add('#front', '<path d="M66 100 q-4 10 0 14 q4 -4 0 -14Z" fill="#7CC8FF" stroke="#2A5A8A" stroke-width="1.5"/><path d="M134 100 q-4 10 0 14 q4 -4 0 -14Z" fill="#7CC8FF" stroke="#2A5A8A" stroke-width="1.5"/>');
  A(tears, [{ transform: 'translateY(0)', opacity: 0 }, { opacity: 1, offset: .15 }, { transform: 'translateY(40px)', opacity: 0 }], { at: 1100, dur: 600, it: 2 });
  label('فرش ههههه', 900);
  return 2700;
};
S['شال التسماية'] = () => {
  const rays = add('#behind', `<g id="rays">${Array.from({ length: 12 }, (_, i) => `<path d="M100 40 L94 -40 L106 -40Z" fill="#FFE08A" opacity=".55" transform="rotate(${i * 30} 100 40)"/>`).join('')}</g>`);
  A(rays, [{ transform: 'scale(0) rotate(0)', opacity: 0 }, { transform: 'scale(1) rotate(60deg)', opacity: 1 }], { at: 700, dur: 1800, origin: '50% 50%', ease: 'ease-out' });
  const b = add('#front', `<g id="badge"><circle cx="100" cy="40" r="30" fill="url(#gold)" stroke="${OUT}" stroke-width="3.5"/><circle cx="100" cy="40" r="22" fill="none" stroke="#8A5A14" stroke-width="2" stroke-dasharray="4 3"/><text x="100" y="51" text-anchor="middle" font-size="30" fill="#7A1E14">★</text></g>`);
  A(b, [{ transform: 'translateY(150px) scale(.5)' }, { transform: 'translateY(150px) scale(.5)', offset: .3 }, { transform: 'translateY(-8px) scale(1.15)', offset: .8 }, { transform: 'translateY(0) scale(1)' }], { at: 100, dur: 800, ease: 'ease-out' });
  A('#hL', [{ transform: 'none' }, { transform: 'none', offset: .3 }, { transform: 'translate(30px,-140px)' }], { at: 100, dur: 700, ease: 'ease-out' }); A('#hR', [{ transform: 'none' }, { transform: 'none', offset: .3 }, { transform: 'translate(-30px,-140px)' }], { at: 100, dur: 700, ease: 'ease-out' });
  A(b, [{ transform: 'rotate(-6deg)' }, { transform: 'rotate(6deg)' }], { at: 900, dur: 260, it: 6, dir: 'alternate' });
  setMouth('grin', 700); A('#bL', [{ transform: 'none' }, { transform: 'translateY(-8px)' }], { at: 900, dur: 140, it: 6, dir: 'alternate' }); A('#bR', [{ transform: 'none' }, { transform: 'translateY(-8px)' }], { at: 970, dur: 140, it: 6, dir: 'alternate' });
  puff(100, 40, 750, '#FFF6C9'); label('شال التسماية!', 1000, '#FFD36B', 214);
  A('#hd', [{ transform: 'none' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(6deg)' }, { transform: 'none' }], { at: 1000, dur: 1000, origin: '50% 90%' });
  return 2700;
};
S['ساڤا'] = () => {
  A('#char', [{ transform: 'translateX(170px) rotate(18deg)' }, { transform: 'translateX(-8px) rotate(-4deg)', offset: .7 }, { transform: 'none' }], { dur: 650, ease: 'ease-out', origin: '50% 100%' });
  A('#hR', [{ transform: 'none' }, { transform: 'translate(4px,-96px)' }], { at: 500, dur: 260, ease: SPRING });
  A('#hR', [{ transform: 'translate(4px,-96px) rotate(-25deg)' }, { transform: 'translate(4px,-96px) rotate(25deg)' }], { at: 760, dur: 200, it: 6, dir: 'alternate', origin: '50% 100%' });
  setMouth('grin', 500); brows(700, 'translateY(-4px)', 'translateY(-4px)');
  A(ROOT.querySelector('#eL .lid'), [{ transform: 'scale(1,0)' }, { transform: 'scale(1,1)', offset: .2 }, { transform: 'scale(1,1)', offset: .8 }, { transform: 'scale(1,0)' }], { at: 1350, dur: 600, origin: '50% 0' });
  A('#bL', [{ transform: 'translateY(-4px)' }, { transform: 'translateY(4px) rotate(10deg)' }, { transform: 'translateY(-4px)' }], { at: 1350, dur: 600 });
  setMouth('smirk', 1350); setMouth('grin', 1950);
  const sp = add('#front', '<text x="168" y="60" font-size="22" fill="#FFE08A">✦</text><text x="150" y="40" font-size="14" fill="#FFE08A">✦</text>');
  A(sp, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.2)' }, { opacity: 0 }], { at: 1400, dur: 600 });
  label('ساڤا!', 600, '#9CF0C0');
  return 2500;
};
S['ڤيرنا'] = () => {
  const c = add('#front', card(150, 150, 'J', '♣', 30, 'id="vc"'));
  A('#hR', [{ transform: 'none' }, { transform: 'translate(-8px,-26px)' }], { dur: 300 }); A(c, [{ transform: 'none' }, { transform: 'translate(-8px,-26px)' }], { dur: 300 });
  brows(200, 'translateY(4px) rotate(14deg)', 'translateY(4px) rotate(-14deg)'); setMouth('flat', 200);
  A('#hd', [{ transform: 'none' }, { transform: 'rotate(-8deg)' }], { at: 500, dur: 200, origin: '50% 90%' });
  A('#hR', [{ transform: 'translate(-8px,-26px)' }, { transform: 'translate(-30px,-10px)', offset: .3 }, { transform: 'translate(20px,-60px) rotate(30deg)' }], { at: 700, dur: 260, ease: 'cubic-bezier(.5,0,.2,1)' });
  A(c, [{ transform: 'translate(-8px,-26px)' }, { transform: 'translate(-30px,-10px)', offset: .15 }, { transform: 'translate(30px,-150px) rotate(540deg) scale(.15)', opacity: 1, offset: .95 }, { transform: 'translate(30px,-150px) scale(0)', opacity: 0 }], { at: 700, dur: 700, ease: 'cubic-bezier(.4,0,.2,1)' });
  const trail = add('#behind', '<path d="M150 140 Q170 60 184 8" fill="none" stroke="#FFE08A" stroke-width="5" stroke-linecap="round" stroke-dasharray="6 10"/>');
  A(trail, [{ opacity: 0 }, { opacity: .9, offset: .3 }, { opacity: 0 }], { at: 750, dur: 700 });
  puff(184, 10, 1380, '#FFE08A'); setMouth('smirk', 1100); A('#hd', [{ transform: 'rotate(-8deg)' }, { transform: 'rotate(4deg)' }, { transform: 'none' }], { at: 1100, dur: 400, origin: '50% 90%' });
  A('#hL', [{ transform: 'none' }, { transform: 'translate(10px,-20px)' }], { at: 1150, dur: 300 });
  label('ڤيرنا!', 900, '#FF9A7A');
  return 2500;
};
S['سلم على وضحه'] = () => {
  const ch = add('#front', `<g id="chart"><rect x="140" y="56" width="70" height="104" rx="10" fill="#14201A" stroke="#E0303F" stroke-width="2.5" opacity=".92"/><path d="M148 70 L162 76 L170 72 L182 104 L190 98 L202 146" fill="none" stroke="#E0303F" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/><path d="M192 142 L203 150 L206 136" fill="none" stroke="#E0303F" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity="0"/></g>`);
  A(ch, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { at: 100, dur: 300, ease: SPRING });
  A(ch.querySelectorAll('path')[0], [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { at: 400, dur: 1000, ease: 'ease-in' });
  A(ch.querySelectorAll('path')[1], [{ opacity: 0 }, { opacity: 1 }], { at: 1250, dur: 100 });
  A('#char', [{ transform: 'translateX(-34px) scale(.9)' }, { transform: 'translateX(-34px) scale(.9)' }], { dur: 1, origin: '50% 100%' });
  setMouth('sad', 0); brows(0, 'translateY(2px) rotate(-14deg)', 'translateY(2px) rotate(14deg)');
  A('#hL', [{ transform: 'none' }, { transform: 'translate(-4px,-86px)' }], { at: 300, dur: 400, ease: 'ease-out' });
  A('#hL', [{ transform: 'translate(-4px,-86px) rotate(-14deg)' }, { transform: 'translate(-4px,-86px) rotate(14deg)' }], { at: 700, dur: 420, it: 4, dir: 'alternate', origin: '50% 100%' });
  const sw = add('#front', '<path d="M116 64 q-6 12 0 16 q6 -4 0 -16Z" fill="#9AD8FF" stroke="#2A5A8A" stroke-width="1.5"/>');
  A(sw, [{ transform: 'translateY(0)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'translateY(26px)', opacity: 0 }], { at: 900, dur: 900, it: 2 });
  A('#hd', [{ transform: 'none' }, { transform: 'rotate(6deg) translateY(4px)' }], { at: 1300, dur: 900, origin: '50% 90%' });
  for (const p of ROOT.querySelectorAll('.pup')) A(p, [{ transform: 'none' }, { transform: 'translateY(4px)' }], { at: 1300, dur: 500 });
  label('سلم على وضحه', 500, '#FFB0A8');
  return 2900;
};
S['اللعب اونو'] = () => {
  const u = add('#front', `<g id="uno" transform="translate(26 22)"><rect x="118" y="96" width="46" height="66" rx="8" fill="#1B1B1B" stroke="${OUT}" stroke-width="3"/>
    <path d="M141 103 A22 26 0 0 1 157 129 L141 129Z" fill="#E0303F"/><path d="M157 129 A22 26 0 0 1 141 155 L141 129Z" fill="#2F7DE1"/><path d="M141 155 A22 26 0 0 1 125 129 L141 129Z" fill="#3FB868"/><path d="M125 129 A22 26 0 0 1 141 103 L141 129Z" fill="#F2C42C"/>
    <ellipse cx="141" cy="129" rx="13" ry="17" fill="#fff" transform="rotate(25 141 129)"/><text x="141" y="137" text-anchor="middle" font-size="20" font-weight="900" fill="#1B1B1B" font-family="Arial" direction="ltr" unicode-bidi="bidi-override">+4</text></g>`);
  A('#char', [{ transform: 'translateX(-16px)' }, { transform: 'translateX(-16px)' }], { dur: 1 });
  A(u, [{ transform: 'translate(40px,80px) rotate(30deg) scale(.4)', opacity: 0 }, { transform: 'translate(-10px,-8px) rotate(-8deg) scale(1.15)', opacity: 1 }], { at: 200, dur: 420, ease: SPRING });
  A('#hR', [{ transform: 'none' }, { transform: 'translate(12px,-14px)' }], { at: 200, dur: 420, ease: SPRING });
  A('#bL', [{ transform: 'none' }, { transform: 'translateY(-10px) rotate(-14deg)' }], { at: 500, dur: 200 }); A('#bR', [{ transform: 'none' }, { transform: 'translateY(3px) rotate(6deg)' }], { at: 500, dur: 200 });
  setMouth('smirk', 500);
  A('#hd', [{ transform: 'rotate(-10deg)' }, { transform: 'rotate(10deg)' }], { at: 800, dur: 180, it: 6, dir: 'alternate', origin: '50% 90%' });
  A(u, [{ transform: 'translate(-10px,-8px) rotate(-8deg) scale(1.15)' }, { transform: 'translate(-14px,-12px) rotate(-4deg) scale(1.22)' }], { at: 800, dur: 200, it: 6, dir: 'alternate' });
  A('#hL', [{ transform: 'none' }, { transform: 'translate(-10px,-78px)' }], { at: 900, dur: 300, ease: SPRING });
  A('#hL', [{ transform: 'translate(-10px,-78px) rotate(-14deg)' }, { transform: 'translate(-10px,-78px) rotate(14deg)' }], { at: 1200, dur: 160, it: 6, dir: 'alternate' });
  label('اللعب أونو', 700, '#9CD0FF');
  return 2600;
};
S['بعصها'] = () => {
  const pos = [[70, 186], [100, 186], [130, 186], [85, 146], [115, 146], [100, 106]];
  const t = add('#front', pos.map(([x, y], i) => card(x + 0, y, ['A', 'K', 'Q', 'J', '10', '7'][i], ['♠', '♥', '♣', '♦', '♥', '♠'][i], 26, `class="tw"`)).join(''));
  A('#char', [{ transform: 'translateX(-36px) scale(.8)' }, { transform: 'translateX(-36px) scale(.8)' }], { dur: 1, origin: '50% 100%' });
  A(t, [{ transform: 'translateX(28px)' }, { transform: 'translateX(28px)' }], { dur: 1 });
  [...t.querySelectorAll('.tw')].forEach((c, i) => A(c, [{ transform: 'translateY(-60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { at: 100 + i * 170, dur: 220, ease: SPRING }));
  setMouth('o', 100); brows(100, 'translateY(-6px)', 'translateY(-6px)');
  A(t, [{ transform: 'translateX(28px) rotate(0)' }, { transform: 'translateX(28px) rotate(-3deg)' }, { transform: 'translateX(28px) rotate(3deg)' }, { transform: 'translateX(28px) rotate(0)' }], { at: 1150, dur: 300, origin: '50% 100%' });
  [...t.querySelectorAll('.tw')].forEach((c, i) => A(c, [{ transform: 'none' }, { transform: `translate(${(i % 3 - 1) * 50 + (i > 2 ? 20 : 0)}px,${i > 2 ? 90 - i * 6 : 14}px) rotate(${(i % 2 ? 1 : -1) * (90 + i * 20)}deg)` }], { at: 1460 + (5 - i) * 30, dur: 420, ease: 'cubic-bezier(.5,0,.9,.6)' }));
  shake(1520, 5, 260);
  setMouth('sad', 1500); brows(1500, 'translateY(2px) rotate(-12deg)', 'translateY(2px) rotate(12deg)');
  A('#hR', [{ transform: 'none' }, { transform: 'translate(-52px,-102px) rotate(-20deg)' }], { at: 1600, dur: 300, ease: SPRING });
  for (const l of ROOT.querySelectorAll('.lid')) A(l, [{ transform: 'scale(1,0)' }, { transform: 'scale(1,1)' }], { at: 1650, dur: 150, origin: '50% 0' });
  A('#hd', [{ transform: 'none' }, { transform: 'translateY(6px) rotate(-4deg)' }], { at: 1650, dur: 400, origin: '50% 90%' });
  label('بعصها!', 1550, '#FFB27A');
  return 2900;
};
const PALM = `<g id="palm"><path d="M-14 6 Q-16 -10 -12 -14 L-12 -30 Q-12 -35 -8 -35 Q-4 -35 -4 -30 L-4 -36 Q-4 -41 0 -41 Q4 -41 4 -36 L4 -32 Q4 -37 8 -37 Q12 -37 12 -32 L12 -24 Q12 -28 15 -28 Q19 -28 19 -23 L18 2 Q16 16 2 18 Q-12 18 -14 6Z" fill="url(#sk)" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M-14 -2 Q-24 -10 -26 -4 Q-26 2 -16 8" fill="url(#sk)" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/></g>`;
S['ماتعرف تلعب'] = () => {
  const cs = add('#front', [[70, 196, 'K', '♥', -12], [100, 200, '7', '♣', 4], [128, 196, 'Q', '♠', 14]].map(([x, y, r, su, rot]) => `<g transform="rotate(${rot} ${x} ${y})">${card(x, y, r, su, 24)}</g>`).join(''));
  A(cs, [{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { dur: 300, ease: SPRING });
  setMouth('o', 200); brows(200, 'translateY(-4px)', 'translateY(-4px)');
  A('#hL', [{ transform: 'none' }, { transform: 'translate(38px,-118px)' }], { at: 500, dur: 300, ease: SPRING });
  A('#hd', [{ transform: 'none' }, { transform: 'rotate(-4deg) translateY(4px)' }], { at: 600, dur: 250, origin: '50% 90%' });
  setMouth('sad', 650); brows(650, 'translateY(3px) rotate(-14deg)', 'translateY(3px) rotate(14deg)');
  for (const l of ROOT.querySelectorAll('.lid')) A(l, [{ transform: 'scale(1,0)' }, { transform: 'scale(1,.55)' }], { at: 650, dur: 160, origin: '50% 0' });
  A('#hd', [{ transform: 'rotate(-4deg) translateY(4px)' }, { transform: 'rotate(5deg) translateY(4px)' }], { at: 900, dur: 260, it: 6, dir: 'alternate', origin: '50% 90%' });
  A('#hL', [{ transform: 'translate(38px,-118px) rotate(-6deg)' }, { transform: 'translate(40px,-116px) rotate(6deg)' }], { at: 900, dur: 260, it: 6, dir: 'alternate' });
  A('#hR', [{ transform: 'none' }, { transform: 'translate(-24px,-4px) scale(1.15)' }], { at: 1000, dur: 300, ease: SPRING });
  A('#hR', [{ transform: 'translate(-24px,-4px) scale(1.15)' }, { transform: 'translate(-30px,-10px) scale(1.15)' }], { at: 1300, dur: 300, it: 4, dir: 'alternate' });
  const dots = add('#front', '<text x="150" y="64" font-size="20" font-weight="900" fill="#FFB0A8">؟!</text>');
  A(dots, [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.2)' }, { opacity: 1, transform: 'scale(1)' }], { at: 1100, dur: 400 });
  label('ماتعرف تلعب', 800, '#FFB0A8');
  return 2800;
};
S['مالك فيها'] = () => {
  const fan = add('#front', [-18, 0, 18].map((r, i) => `<g transform="rotate(${r} ${62 + i * 9} 196)">${card(62 + i * 9, 180, ['A', 'K', 'Q'][i], ['♠', '♥', '♦'][i], 22)}</g>`).join(''));
  A(fan, [{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { dur: 300, ease: SPRING });
  A('#hL', [{ transform: 'none' }, { transform: 'translate(16px,-4px)' }], { dur: 300 });
  const p = add('#front', `<g id="pw" transform="translate(162 150)">${PALM}</g>`);
  A('#hR', [{ opacity: 1 }, { opacity: 0 }], { at: 450, dur: 60 });
  A(p, [{ transform: 'translate(0,40px) scale(.3)', opacity: 0 }, { transform: 'translate(-6px,-24px) scale(1.4)', opacity: 1, offset: .7 }, { transform: 'translate(-6px,-20px) scale(1.3)', opacity: 1 }], { at: 450, dur: 380, ease: 'ease-out', origin: '50% 100%' });
  shake(800, 3, 160);
  A('#hd', [{ transform: 'none' }, { transform: 'rotate(-7deg) translateX(-3px)' }], { at: 600, dur: 300, origin: '50% 90%' });
  A('#bR', [{ transform: 'none' }, { transform: 'translateY(-11px) rotate(-10deg)' }], { at: 700, dur: 220, ease: SPRING });
  A('#bL', [{ transform: 'none' }, { transform: 'translateY(2px) rotate(8deg)' }], { at: 700, dur: 220 });
  A(ROOT.querySelector('#eL .lid'), [{ transform: 'scale(1,0)' }, { transform: 'scale(1,.45)' }], { at: 700, dur: 200, origin: '50% 0' });
  setMouth('smirk', 700);
  A('#bR', [{ transform: 'translateY(-11px) rotate(-10deg)' }, { transform: 'translateY(-15px) rotate(-14deg)' }], { at: 1300, dur: 160, it: 4, dir: 'alternate' });
  A(p, [{ transform: 'translate(-6px,-20px) scale(1.3)' }, { transform: 'translate(-10px,-22px) scale(1.36)' }], { at: 1400, dur: 220, it: 4, dir: 'alternate', origin: '50% 100%' });
  label('مالك فيها', 750, '#9CF0C0');
  return 2700;
};
delete S['شال التسماية'];
export const STICKER_IDS = Object.keys(S);
export const lastLabelAt = () => LBL_AT;
export const hasSticker = id => !!S[id];

// بيرسم الملصق جوّا عنصر، وبيرجّع مدته
export function playSticker(host, id) {
  host.innerHTML = `<svg viewBox="-10 -10 220 240" xmlns="${NS}" style="width:100%;height:100%;overflow:visible"><g id="pop"><g id="stk">${mascot()}</g></g></svg>`;
  ROOT = host;
  const dur = S[id]();
  blink(dur - 700);
  A('#pop', [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: .6 }, { transform: 'scale(1)', opacity: 1 }], { dur: 260, origin: '50% 100%', ease: 'ease-out' });
  return dur;
}

/* ---------- الأصوات ---------- */
function nz(ctx) { if (!ctx._nb) { const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; ctx._nb = b; } return ctx._nb; }
function noise(ctx, dst, t, dur, type, f0, f1, v, q = 1) {
  const s = ctx.createBufferSource(); s.buffer = nz(ctx); const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f).connect(g).connect(dst); s.start(t, Math.random() * .5); s.stop(t + dur + .05);
}
function tn(ctx, dst, t, f0, f1, dur, v, type = 'sine', vib = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + .1); }
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.setValueAtTime(v, t + dur * .7); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  let n = o; if (type === 'sawtooth' || type === 'square') { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; o.connect(lp); n = lp; }
  n.connect(g).connect(dst); o.start(t); o.stop(t + dur + .05);
}
// ضحكة كرتونية: نبضات صوت مفلترة متل "ها ها ها"
function laugh(ctx, dst, t, n = 5, f = 260) {
  for (let i = 0; i < n; i++) {
    const tt = t + i * .14, o = ctx.createOscillator(), g = ctx.createGain(), b1 = ctx.createBiquadFilter(), b2 = ctx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f * (1 + .08 * (i % 2)) * (1 - i * .03), tt); o.frequency.linearRampToValueAtTime(f * .85, tt + .1);
    b1.type = 'bandpass'; b1.frequency.value = 800; b1.Q.value = 3; b2.type = 'bandpass'; b2.frequency.value = 1250; b2.Q.value = 4;
    g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(.5, tt + .02); g.gain.exponentialRampToValueAtTime(.001, tt + .11);
    o.connect(b1); o.connect(b2); b1.connect(g); b2.connect(g); g.connect(dst); o.start(tt); o.stop(tt + .13);
    noise(ctx, dst, tt, .05, 'bandpass', 1800, 0, .08, 1);
  }
}
const pop = (ctx, d, t, v = .3) => { tn(ctx, d, t, 900, 300, .09, v); };
const thump = (ctx, d, t, v = .7) => { tn(ctx, d, t, 140, 50, .25, v); noise(ctx, d, t, .12, 'lowpass', 600, 0, .35); };
const flutter = (ctx, d, t, n = 10) => { for (let i = 0; i < n; i++) noise(ctx, d, t + i * .035 + Math.random() * .02, .05, 'bandpass', 1600 + Math.random() * 1200, 0, .18, 1.5); };
const SND = {
  'كب إيدك': (c, d, t) => { noise(c, d, t + .05, .3, 'bandpass', 900, 2200, .12); for (let i = 0; i < 4; i++) noise(c, d, t + .3 + i * .12, .06, 'bandpass', 2000, 0, .1); thump(c, d, t + .9); flutter(c, d, t + .92, 14); laugh(c, d, t + 1.15, 5); },
  'أكلو': (c, d, t) => { noise(c, d, t, .35, 'bandpass', 3000, 600, .12); thump(c, d, t + .42, .4); for (let i = 0; i < 3; i++) { const tt = t + .6 + i * .26; noise(c, d, tt, .09, 'lowpass', 1200, 0, .5); tn(c, d, tt + .02, 260, 120, .07, .25, 'square'); } laugh(c, d, t + 1.4, 7, 240); },
  'فرش ههههه': (c, d, t) => { pop(c, d, t + .05, .2); for (let i = 0; i < 9; i++) { noise(c, d, t + .45 + i * .045, .05, 'bandpass', 1400 + i * 180, 0, .2); } tn(c, d, t + .6, 1200, 2400, .35, .05); laugh(c, d, t + 1.0, 8, 280); },
  'شال التسماية': (c, d, t) => { noise(c, d, t + .1, .5, 'bandpass', 500, 3000, .08); [[523, 0], [659, .14], [784, .28]].forEach(([f, dt]) => tn(c, d, t + .7 + dt, f, f, .16, .18, 'square')); [523, 659, 784, 1046].forEach(f => tn(c, d, t + 1.15, f, f, .9, .1, 'sawtooth', 4)); },
  'ساڤا': (c, d, t) => { noise(c, d, t, .5, 'bandpass', 600, 2500, .1); tn(c, d, t + .7, 1100, 1900, .22, .14, 'sine'); tn(c, d, t + 1.0, 1500, 1050, .35, .14, 'sine'); pop(c, d, t + 1.4, .15); },
  'ڤيرنا': (c, d, t) => { tn(c, d, t + .2, 200, 160, .3, .12, 'sawtooth'); noise(c, d, t + .7, .7, 'bandpass', 400, 5000, .3, 2); tn(c, d, t + .72, 300, 2400, .65, .07, 'sine'); pop(c, d, t + 1.38, .35); noise(c, d, t + 1.38, .2, 'highpass', 3000, 0, .12); },
  'سلم على وضحه': (c, d, t) => { [[392, 0, .4], [370, .45, .4], [349, .9, .4], [330, 1.35, 1.1]].forEach(([f, dt, du]) => tn(c, d, t + .2 + dt, f, dt > 1 ? f * .97 : f, du, .22, 'sawtooth', dt > 1 ? 9 : 3)); },
  'اللعب اونو': (c, d, t) => { pop(c, d, t + .2, .2); const o = c.createOscillator(), g = c.createGain(), tt = t + .8; o.frequency.setValueAtTime(180, tt); for (let i = 0; i < 8; i++) o.frequency.linearRampToValueAtTime(i % 2 ? 260 - i * 8 : 520 - i * 25, tt + .07 * (i + 1)); g.gain.setValueAtTime(.3, tt); g.gain.exponentialRampToValueAtTime(.001, tt + .7); o.connect(g).connect(d); o.start(tt); o.stop(tt + .75); for (let i = 0; i < 3; i++) tn(c, d, t + 1.2 + i * .32, 520, 520, .08, .06, 'triangle'); },
  'ماتعرف تلعب': (c, d, t) => { pop(c, d, t + .1, .12); tn(c, d, t + .6, 900, 600, .05, .12, 'square'); tn(c, d, t + .72, 900, 600, .05, .12, 'square'); noise(c, d, t + .95, .8, 'lowpass', 1200, 250, .2); tn(c, d, t + 1.1, 330, 220, .5, .06, 'sawtooth', 4); },
  'مالك فيها': (c, d, t) => { noise(c, d, t + .42, .25, 'bandpass', 600, 2400, .25, 1.5); thump(c, d, t + .78, .3); tn(c, d, t + .8, 1320, 1320, .4, .08, 'sine'); tn(c, d, t + 1.3, 700, 1100, .15, .07, 'triangle'); },
  'بعصها': (c, d, t) => { for (let i = 0; i < 6; i++) noise(c, d, t + .1 + i * .17, .05, 'bandpass', 2200, 0, .16); tn(c, d, t + 1.15, 400, 380, .3, .04, 'triangle', 8); noise(c, d, t + 1.46, .55, 'bandpass', 2500, 700, .4, .8); flutter(c, d, t + 1.5, 10); thump(c, d, t + 1.55, .35); noise(c, d, t + 1.85, .9, 'lowpass', 1400, 300, .16); },
};
const VOL = { 'ماتعرف تلعب': 4, 'مالك فيها': 2.2, 'كب إيدك': 1, 'أكلو': 1.7, 'فرش ههههه': 2, 'شال التسماية': 2.2, 'ساڤا': 4.5, 'ڤيرنا': 1.6, 'سلم على وضحه': 3.2, 'اللعب اونو': 2.4, 'بعصها': 1.7 };
export function stickerSound(ctx, dst, t, id) { try { if (!SND[id]) return; const g = ctx.createGain(); g.gain.value = (VOL[id] || 1) * .9; g.connect(dst); SND[id](ctx, g, t); } catch (e) { } }

/* ---------- بالموقع: الملصق بيطلع فوق صاحبه مع صوته ---------- */
export const VOICE = { 'كب إيدك': 'kab', 'فرش ههههه': 'farsh', 'أكلو': 'akalo', 'ماتعرف تلعب': 'mataaref', 'سلم على وضحه': 'salem', 'ساڤا': 'sava', 'ڤيرنا': 'verna', 'اللعب اونو': 'uno', 'مالك فيها': 'malak', 'بعصها': 'baasa' };
const vbuf = new Map();
async function voice(ctx, id) {
  const k = VOICE[id]; if (!k) return null; if (vbuf.has(k)) return vbuf.get(k);
  const p = fetch(`v-${k}.m4a`).then(r => r.arrayBuffer()).then(b => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej))).catch(() => null);
  vbuf.set(k, p); return p;
}
export async function popSticker(layer, x, y, id, audio) {
  const el = document.createElement('div'); el.className = 'stkpop'; el.style.left = x + 'px'; el.style.top = y + 'px'; layer.appendChild(el);
  const dur = playSticker(el, id);
  if (audio) {
    const { ctx, dest } = audio, t = ctx.currentTime + .05;
    stickerSound(ctx, dest, t, id); // المؤثرات الكرتونية
    voice(ctx, id).then(b => { if (!b) return; const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = 1.4; s.buffer = b; s.connect(g).connect(dest); s.start(Math.max(ctx.currentTime, t + Math.max(0, lastLabelAt() - 150) / 1000)); });
  }
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 350); }, dur + 250);
  return dur;
}
// صورة صغيرة ثابتة للزر
export function stickerThumb(host, id) { playSticker(host, id); host.getAnimations({ subtree: true }).forEach(a => { try { a.finish(); } catch (e) { } }); }

// الملصق فوق صورة اللاعب (أو تحتها إذا كان فوق بالطاولة)
export function stickerAt(v, id, audio) {
  const tb = document.getElementById('gtable'), av = document.querySelector('#seat' + v + ' .av'); if (!tb || !av) return;
  const T = tb.getBoundingClientRect(), r = av.getBoundingClientRect(), W = 150, H = 165;
  let x = r.left - T.left + r.width / 2, y = r.top - T.top - 6;
  if (y - H < 4) y = r.bottom - T.top + H + 8;
  x = Math.min(Math.max(x, W / 2 + 4), T.width - W / 2 - 4); y = Math.min(y, T.height - 4);
  return popSticker(document.getElementById('gbub'), x, y, id, audio);
}
