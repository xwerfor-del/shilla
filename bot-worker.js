// الشلّة — تفكير البوتات في الخلفية حتى لا تعلق الشاشة
import * as A from './ai.js?v=4';
import * as E from './engine.js?v=4';
self.onmessage = e => {
  const { id, kind, a } = e.data; let r = null;
  try {
    if (kind === 'pimc') r = A.pimc(a.st, a.know, a.p, a.opts);
    else if (kind === 'contract') r = A.chooseContract(a.hand, a.avail, a.owner, a.team, a.opts);
    else if (kind === 'double') r = A.decideDouble(a.st, a.p, a.cards, a.opts);
    else if (kind === 'det') r = E.determined(a.st, a.limit);
    self.postMessage({ id, r });
  } catch (err) { self.postMessage({ id, err: String(err) }); }
};
