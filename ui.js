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
