// الشلّة — واجهة التفكير: عامل خلفي إن توفر، وإلا على نفس الصفحة
import * as A from './ai.js?v=6';
import * as E from './engine.js?v=6';
let W = null, n = 0; const wait = new Map();
try {
  W = new Worker('bot-worker.js?v=6', { type: 'module' });
  W.onmessage = e => { const f = wait.get(e.data.id); if (!f) return; wait.delete(e.data.id); e.data.err ? f.rej(new Error(e.data.err)) : f.res(e.data.r); };
  W.onerror = () => { W = null; for (const [, f] of wait) f.rej(new Error('worker')); wait.clear(); };
} catch (e) { W = null; }
const local = (kind, a) => kind === 'pimc' ? A.pimc(a.st, a.know, a.p, a.opts) : kind === 'contract' ? A.chooseContract(a.hand, a.avail, a.owner, a.team, a.opts)
  : kind === 'double' ? A.decideDouble(a.st, a.p, a.cards, a.opts) : E.determined(a.st, a.limit);
export function think(kind, a) {
  const c = structuredClone(a); // نسخة ثابتة: الحالة الأصلية قد تتغير قبل الرد
  if (!W) return new Promise(r => setTimeout(() => r(local(kind, c)), 0));
  const id = ++n;
  return new Promise((res, rej) => { wait.set(id, { res, rej }); W.postMessage({ id, kind, a: c }); })
    .catch(() => local(kind, c));
}
