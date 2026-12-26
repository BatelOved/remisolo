// Where the log lives. Same shape for both stores:
//   load() -> {events, kv}   write({events, kv}) -> Promise<true if saved>   retry()
//   onRemote(fn)  changes made by another tab   onProblem(fn), problem  null or {code, text}   persist()
// A failed write is kept and tried again, so a full or lost database never loses practice while the page is open.
import { mergeEvent, mergeKv } from './log.js';

const TEXT = {
  unsupported: 'This browser cannot save your progress. You can still practice, but this session will be forgotten when you close it.',
  blocked: 'Your progress cannot be saved right now. If private browsing is on, turn it off and reopen Remisolo.',
  full: 'The iPad is out of storage, so new practice is not being saved. Free some space and keep this page open: it will be saved then.',
  failed: 'Saving failed. Keep this page open; Remisolo will try again.',
  outdated: 'Remisolo was updated in another tab. Close this tab or reload it to carry on.'
};
const problemOf = err => {
  const code = err?.name === 'QuotaExceededError' ? 'full' : err?.name === 'VersionError' ? 'outdated' : err?.name === 'SecurityError' ? 'blocked' : 'failed';
  return { code, text: TEXT[code] };
};

const DB_VERSION = 1;
function upgrade(db, from) {
  // One step per version, never edited after release.
  if (from < 1) { db.createObjectStore('events', { keyPath: 'id' }); db.createObjectStore('kv', { keyPath: 'k' }); }
}

const openDb = (idb, name) => new Promise((ok, no) => {
  const r = idb.open(name, DB_VERSION);
  r.onupgradeneeded = e => upgrade(r.result, e.oldVersion);
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});

/** Opens the database. Never rejects: if saving is impossible the store works in memory and `problem` says why. */
export async function openStore({ name = 'remisolo', timeout = 6000, ...given } = {}) {
  // In some privacy modes even looking at these throws.
  const get = key => { try { return globalThis[key]; } catch { return null; } };
  let refused = false;
  const indexedDB = 'indexedDB' in given ? given.indexedDB : (() => { try { return globalThis.indexedDB; } catch { refused = true; return null; } })();
  const channel = 'channel' in given ? given.channel : get('BroadcastChannel');
  const pending = { events: new Map(), kv: new Map() };
  const remote = new Set(), problems = new Set();
  let db = null, dead = null, stuck = false, running = null, loaded = false;
  let bus = null; try { bus = channel ? new channel(name) : null; } catch { /* one tab only, then */ }
  bus?.unref?.();
  if (bus) bus.onmessage = ({ data }) => { if (data && Array.isArray(data.events) && Array.isArray(data.kv)) remote.forEach(f => f(data)); };

  const store = {
    problem: null,
    onRemote(f) { remote.add(f); return () => remote.delete(f); },
    onProblem(f) { problems.add(f); return () => problems.delete(f); },
    async load() {
      const got = db ? await readAll().catch(async () => { await attach().catch(report); return db ? readAll() : null; }).catch(e => (report(e), null)) : null;
      loaded = true;
      return got ?? { events: [], kv: [] };
    },
    write({ events = [], kv = [] }) {
      for (const e of events) pending.events.set(e.id, structuredClone(mergeEvent(pending.events.get(e.id), e)));
      for (const x of kv) pending.kv.set(x.k, structuredClone(mergeKv(pending.kv.get(x.k), x)));
      return store.retry();
    },
    /** Saves everything still waiting. Resolves to true when nothing is left. */
    async retry() {
      while (running) await running;
      if (!pending.events.size && !pending.kv.size) return true;
      running = flush();
      try { return await running; } finally { running = null; }
    },
    async persist() {
      try { const s = globalThis.navigator?.storage; return !!s?.persist && (await s.persisted?.() || await s.persist()); } catch { return false; }
    },
    close() { bus?.close(); db?.close(); db = null; dead = TEXT.failed; }
  };

  function report(err) {
    const p = err ? problemOf(err) : null;
    if (p?.code === store.problem?.code) return;
    store.problem = p; problems.forEach(f => f(p));
  }
  async function attach() {
    db = await openDb(indexedDB, name);
    db.onclose = () => { db = null; };                                            // iPadOS may drop it in the background: reopened on next use
    db.onversionchange = () => { db?.close(); db = null; dead = 'outdated'; report({ name: 'VersionError' }); };
  }
  const readAll = () => new Promise((ok, no) => {
    const tx = db.transaction(['events', 'kv']), a = tx.objectStore('events').getAll(), b = tx.objectStore('kv').getAll();
    tx.oncomplete = () => ok({ events: a.result, kv: b.result });
    tx.onerror = tx.onabort = () => no(tx.error);
  });
  // Read, merge and write inside one transaction: two tabs can write the same record in any order.
  const writeAll = (events, kv) => new Promise((ok, no) => {
    const tx = db.transaction(['events', 'kv'], 'readwrite');
    let why = null;
    const each = (st, key, list, merge) => {
      for (const x of list) {
        const r = st.get(x[key]);
        r.onsuccess = () => { if (why) return; try { const m = merge(r.result, x); if (m !== r.result) st.put(m); } catch (err) { why = err; tx.abort(); } };
      }
    };
    each(tx.objectStore('events'), 'id', events, mergeEvent);
    each(tx.objectStore('kv'), 'k', kv, mergeKv);
    tx.oncomplete = () => ok();
    tx.onerror = tx.onabort = () => no(why ?? tx.error ?? new Error('aborted'));
  });
  async function flush() {
    const events = [...pending.events.values()], kv = [...pending.kv.values()];
    if (dead || stuck || !indexedDB) return false;
    for (let attempt = 0; ; attempt++) {
      try {
        if (!db) await attach();
        await writeAll(events, kv);
        break;
      } catch (err) {
        if (attempt === 0 && err?.name !== 'QuotaExceededError' && !dead) { try { db?.close(); } catch { /* already closed */ } db = null; continue; }
        report(err); return false;
      }
    }
    for (const e of events) if (pending.events.get(e.id) === e) pending.events.delete(e.id);
    for (const x of kv) if (pending.kv.get(x.k) === x) pending.kv.delete(x.k);
    report(null);
    bus?.postMessage({ events, kv });
    return true;
  }

  if (!indexedDB) { const code = refused ? 'blocked' : 'unsupported'; store.problem = { code, text: TEXT[code] }; return store; }
  const opening = attach();
  let timer;
  const slow = new Promise(ok => { timer = setTimeout(ok, timeout, 'slow'); });
  try {
    if (await Promise.race([opening, slow]) === 'slow') {
      stuck = true;
      store.problem = { code: 'blocked', text: TEXT.blocked };
      // Opened after all: hand over what was saved before, then save what was practiced meanwhile.
      opening.then(async () => { stuck = false; const data = await readAll(); if (loaded) remote.forEach(f => f(data)); report(null); await store.retry(); }).catch(report);
    }
  } catch (err) { store.problem = err?.name === 'VersionError' ? problemOf(err) : { code: 'blocked', text: TEXT.blocked }; }
  clearTimeout(timer);
  return store;
}

/** Same behavior without a browser. `from` shares the data of another memory store, like a second tab or a reload. */
export function memoryStore(from) {
  const data = from?.data ?? { events: new Map(), kv: new Map(), open: new Set() };
  const remote = new Set(), problems = new Set();
  const store = {
    data, problem: null, fail: null, writes: 0,
    onRemote(f) { remote.add(f); return () => remote.delete(f); },
    onProblem(f) { problems.add(f); return () => problems.delete(f); },
    async load() { return structuredClone({ events: [...data.events.values()], kv: [...data.kv.values()] }); },
    waiting: [],
    async write(batch) { store.waiting.push(structuredClone({ events: batch.events ?? [], kv: batch.kv ?? [] })); return store.retry(); },
    async retry() {
      if (store.fail) { store.problem = problemOf({ name: store.fail }); problems.forEach(f => f(store.problem)); return false; }
      if (store.problem) { store.problem = null; problems.forEach(f => f(null)); }
      for (const b of store.waiting.splice(0)) {
        store.writes++;
        for (const e of b.events) data.events.set(e.id, mergeEvent(data.events.get(e.id), e));
        for (const x of b.kv) data.kv.set(x.k, mergeKv(data.kv.get(x.k), x));
        for (const other of data.open) if (other !== remote) other.forEach(f => f(structuredClone(b)));
      }
      return true;
    },
    async persist() { return true; },
    close() { data.open.delete(remote); }
  };
  data.open.add(remote);
  return store;
}
