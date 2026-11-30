// الشلّة — لوحة الاختيار فوق إيدك: التسماية والتدبيل (الطاولة وورقك بيضلوا ظاهرين)
import { $ } from './ui.js?v=7';
import { cardHTML } from './fx.js?v=7';
let handler = null;
export function showPick(html, onClick) {
  const el = $('#gpick'); el.innerHTML = html; el.hidden = false;
  el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); handler = onClick;
}
export function hidePick() { const el = $('#gpick'); if (!el) return; el.hidden = true; el.innerHTML = ''; handler = null; }
export const pickClick = e => { if (handler) handler(e); };
export const pickOpen = () => !$('#gpick').hidden;
// التسمايات: صف مربعات صغير متل جواكر، الشرح بالضغط المطوّل
const SHORT = { king: 'ختيار', queens: 'بنات', diamonds: 'ديناري', ltoosh: 'لطوش', trix: 'تركس', complex: 'كومبلكس' };
export function chooserHTML({ title, all, used, CICON, CDESC, rec, why }) {
  const tip = ct => (why ? why(ct) : CDESC[ct]).replace(/"/g, '');
  return `<div class="pk-h"><b>${title}</b><small class="pk-tip">اضغط مطوّل للشرح</small></div><div class="pk-row">${all.map(ct => {
    const u = used.includes(ct), r = rec === ct && !u;
    return `<button class="pk-c ${r ? 'rec' : ''} ${u ? 'used' : ''}" data-ct="${ct}" data-tip="${tip(ct)}" ${u ? 'disabled' : ''}><i class="ci ${ct}">${CICON[ct]}</i><span>${SHORT[ct]}</span></button>`;
  }).join('')}</div>`;
}
// ضغط مطوّل على مربع = الشرح بسطر صغير
let lp = null;
addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('#gpick [data-tip]'); if (!b) return;
  clearTimeout(lp); lp = setTimeout(() => { const t = document.querySelector('#gpick .pk-tip'); if (t) { t.textContent = b.dataset.tip; t.classList.add('on'); } b.dataset.lp = '1'; }, 420);
});
addEventListener('pointerup', () => clearTimeout(lp)); addEventListener('pointercancel', () => clearTimeout(lp));
export const wasLong = b => { if (b && b.dataset.lp) { delete b.dataset.lp; return true; } return false; };
// التدبيل: الورق اللي بيندبّل بس، بتضغط عليه
export function doubleHTML(cards, on, tip = '') {
  return `<div class="pk-h"><b>دبّل ورقتك</b><small>${tip || 'كل ورقة مدبّلة بتضاعف'}</small></div><div class="pk-dbl">${cards.map(c => `<button class="pk-d ${on[c] ? 'on' : ''}" data-dc="${c}">${cardHTML(c)}<em>${on[c] ? 'مدبّلة ✓' : 'دبّل'}</em></button>`).join('')}<button class="btn pk-go" data-go="1">جاهز</button></div>`;
}
