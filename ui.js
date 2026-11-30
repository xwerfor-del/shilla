// الشلّة — أدوات واجهة مشتركة
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
export const fmt = n => n > 0 ? '+' + n : String(n);

let sheetClose = null;
export function sheet(html, { onClick = null, dismiss = true, cls = '', onClose = null } = {}) {
  const ov = $('#sheet'), pn = $('#sheetPanel');
  pn.dataset.gen = String(Math.random()); pn.style.pointerEvents = '';
  pn.className = 'sheet-panel ' + cls; pn.innerHTML = html; ov.hidden = false;
  requestAnimationFrame(() => ov.classList.add('open'));
  pn.onclick = onClick;
  ov.onclick = e => { if (e.target === ov && dismiss) closeSheet(); };
  sheetClose = onClose;
  const f = pn.querySelector('input,button'); if (f && f.tagName === 'INPUT') setTimeout(() => f.focus(), 250);
  return pn;
}
export function closeSheet() {
  const ov = $('#sheet'), pn = $('#sheetPanel'); if (ov.hidden) return;
  ov.classList.remove('open'); const cb = sheetClose; sheetClose = null;
  pn.onclick = null; ov.onclick = null; pn.style.pointerEvents = 'none';
  const my = pn.dataset.gen = String(Math.random());
  setTimeout(() => { if (pn.dataset.gen !== my) return; ov.hidden = true; pn.innerHTML = ''; pn.style.pointerEvents = ''; }, 220);
  if (cb) cb();
}
export const sheetOpen = () => !$('#sheet').hidden;
export function toast(html, ms = 3200) {
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = html; $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), ms); setTimeout(() => t.remove(), ms + 400);
}
export function avatarHTML(src, letter, cls = '') {
  return src ? `<span class="avt ${cls}"><img src="${esc(src)}" alt=""></span>` : `<span class="avt ${cls} letter">${esc(letter || 'أ')}</span>`;
}

// الأيقونات: مرسومة بنفس السماكة والأسلوب
const IC = {
  home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  crown: '<path d="M3.5 8.5 8 12l4-7 4 7 4.5-3.5L18.5 19h-13z"/><path d="M6 21.5h12"/>',
  play: '<path d="M8.5 5.8v12.4a.8.8 0 0 0 1.2.7l10-6.2a.8.8 0 0 0 0-1.4l-10-6.2a.8.8 0 0 0-1.2.7z" fill="currentColor" stroke="none"/>',
  users: '<circle cx="9" cy="8" r="3.6"/><path d="M2.5 20c.8-3.8 3.4-5.6 6.5-5.6s5.7 1.8 6.5 5.6"/><circle cx="17.2" cy="9" r="2.7"/><path d="M16.8 14.4c2.5.3 4.1 1.9 4.7 5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.5-6.5 8-6.5s7 2 8 6.5"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 2H4.4z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/>',
  bolt: '<path d="M13.5 2.5 4.5 14h7l-1 7.5 9-11.5h-7z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  trophy: '<path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0z"/><path d="M7.5 6H4.5v1.5a3 3 0 0 0 3 3M16.5 6h3v1.5a3 3 0 0 1-3 3M12 13.5V17M8.5 20.5h7M9.5 17h5v3.5h-5z"/>',
  chart: '<path d="M4 20h16"/><rect x="5.5" y="12" width="3" height="6" rx="1"/><rect x="10.5" y="8" width="3" height="10" rx="1"/><rect x="15.5" y="4.5" width="3" height="13.5" rx="1"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  hash: '<path d="M5 9h14M5 15h14M10.5 4l-2 16M15.5 4l-2 16"/>',
  bot: '<rect x="4.5" y="8" width="15" height="11.5" rx="3.5"/><path d="M12 4v4"/><circle cx="12" cy="3.5" r="1"/><circle cx="9.3" cy="13.6" r="1.2" fill="currentColor"/><circle cx="14.7" cy="13.6" r="1.2" fill="currentColor"/>',
  star: '<path d="m12 3.2 2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.5l6-.8z"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5V5.5M8 7.5h8"/>',
  chev: '<path d="m14.5 6-6 6 6 6"/>',
  back: '<path d="m9.5 6 6 6-6 6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  chat: '<path d="M4.5 5.5h15v10.5H10l-5.5 4.5z"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  cards: '<rect x="3.5" y="5" width="10.5" height="14.5" rx="2"/><path d="M14 7.2l4.8 1.3a1 1 0 0 1 .7 1.2l-2.6 9.8"/>',
  table: '<ellipse cx="12" cy="12" rx="9" ry="6"/><ellipse cx="12" cy="12" rx="5" ry="3"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
};
export const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;

// جدول النتيجة المفصّل: مقسوم حسب الممالك، مع مجموع كل مملكة، والأعلى أخضر والأوطى أحمر
export function histHTML({ hist, cols, row, name, total, CNAME, CICON }) {
  const cell = (vals, cls = '') => { const mx = Math.max(...vals), mn = Math.min(...vals); return vals.map(v => `<td class="${cls} ${vals.length > 1 && mx !== mn ? (v === mx ? 'hi' : v === mn ? 'lo' : '') : ''}">${fmt(v)}</td>`).join(''); };
  const groups = []; for (const r of hist) { const g = groups[groups.length - 1]; if (g && g.o === r.o) g.rows.push(r); else groups.push({ o: r.o, rows: [r] }); }
  const body = groups.map(g => { const sum = row(g.rows.reduce((a, r) => a.map((x, i) => x + r.ds[i]), [0, 0, 0, 0]));
    return `<tr class="kh"><td colspan="${cols.length + 1}">مملكة ${esc(name(g.o))}</td></tr>` + g.rows.map(r => `<tr><td class="ctn"><i class="ci ${r.ct}">${CICON[r.ct]}</i>${CNAME[r.ct]}</td>${cell(row(r.ds))}</tr>`).join('')
      + (g.rows.length > 1 ? `<tr class="ks"><td>مجموع المملكة</td>${cell(sum)}</tr>` : ''); }).join('');
  return `<div class="scroll"><table class="hist"><thead><tr><th></th>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${body || `<tr><td colspan="${cols.length + 1}" class="muted">لسا ما خلصت ولا تسماية</td></tr>`}
    <tr class="tot"><td>المجموع</td>${cell(row(total))}</tr></tbody></table></div>`;
}

// الردود السريعة: صف إيموجي، وتحته صفحات 3×3 بتنسحب يمين وشمال
export function phrasesHTML(list, emojis, stickers = []) {
  const pages = []; for (let i = 0; i < stickers.length; i += 6) pages.push(stickers.slice(i, i + 6).map(x => ({ stk: x })));
  for (let i = 0; i < list.length; i += 9) pages.push(list.slice(i, i + 9));
  return `<div class="phr"><div class="emo">${emojis.map(x => `<button data-r="${x}">${x}</button>`).join('')}</div>
    <div class="pgs" onscroll="const i=Math.round(Math.abs(this.scrollLeft)/this.clientWidth);this.nextElementSibling.querySelectorAll('i').forEach((d,k)=>d.classList.toggle('on',k===i))">${pages.map(p => `<div class="pg ${p[0] && p[0].stk ? 'stp' : ''}">${p.map(r => r.stk ? `<button class="stb" data-r="stk:${esc(r.stk)}" aria-label="${esc(r.stk)}"><span data-sth="${esc(r.stk)}"></span></button>` : `<button data-r="${esc(r)}">${esc(r)}</button>`).join('')}</div>`).join('')}</div>
    <div class="dots">${pages.map((_, k) => `<i class="${k ? '' : 'on'}"></i>`).join('')}</div></div>`;
}
