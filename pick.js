// الشلّة — لوحة الاختيار فوق إيدك: التسماية والتدبيل (الطاولة وورقك بيضلوا ظاهرين)
import { $ } from './ui.js?v=6';
import { cardHTML } from './fx.js?v=6';
let handler = null;
export function showPick(html, onClick) {
  const el = $('#gpick'); el.innerHTML = html; el.hidden = false;
  el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); handler = onClick;
}
export function hidePick() { const el = $('#gpick'); if (!el) return; el.hidden = true; el.innerHTML = ''; handler = null; }
export const pickClick = e => { if (handler) handler(e); };
export const pickOpen = () => !$('#gpick').hidden;
// أزرار التسمايات
export function chooserHTML({ title, all, used, CNAME, CICON, CDESC, rec, why }) {
  return `<div class="pk-h"><b>${title}</b></div><div class="pk-grid n${all.length}">${all.map(ct => {
    const u = used.includes(ct), r = rec === ct;
    return `<button class="pk-c ${r ? 'rec' : ''}" data-ct="${ct}" ${u ? 'disabled' : ''}><i class="ci ${ct}">${CICON[ct]}</i><span><b>${CNAME[ct]}</b><small>${u ? 'لعبتها ✓' : (why ? why(ct) : CDESC[ct])}</small></span>${r ? '<em>المدرب</em>' : ''}</button>`;
  }).join('')}</div>`;
}
// التدبيل: الورق اللي بيندبّل بس، بتضغط عليه
export function doubleHTML(cards, on, tip = '') {
  return `<div class="pk-h"><b>بتدبّل؟</b>${tip ? `<small>${tip}</small>` : ''}</div><div class="pk-dbl">${cards.map(c => `<button class="pk-d ${on[c] ? 'on' : ''}" data-dc="${c}">${cardHTML(c)}<em>${on[c] ? 'مدبّلة ✓' : 'دبّل'}</em></button>`).join('')}</div><button class="btn wide" data-go="1">جاهز</button>`;
}
