// The piano over the cable. Knows the odd ways browsers deliver key presses. Emits through callbacks only.
const VIRTUAL = /^\s*(midiweb (in|out)|network session|session \d+)/i;    // software connections, never a piano

/** Reads raw bytes. Handles several messages in one delivery, a left-out first byte, timing bytes and system messages. */
export function makeReader(onNote) {
  let status = 0, args = [];
  return bytes => {
    for (const b of bytes) {
      if (b >= 0xf8) continue;                                             // clock and active sensing may sit anywhere
      if (b >= 0x80) { status = b < 0xf0 ? b : 0; args = []; continue; }
      if (!status) continue;
      args.push(b);
      const cmd = status & 0xf0, need = cmd === 0xc0 || cmd === 0xd0 ? 1 : 2;
      if (args.length < need) continue;
      if (cmd === 0x90 && args[1] > 0) onNote('on', args[0], args[1]);
      else if (cmd === 0x80 || cmd === 0x90) onNote('off', args[0], args[1]);
      else if (cmd === 0xb0 && (args[0] === 120 || args[0] === 123)) onNote('all-off');
      args = [];
    }
  };
}
export function bytesOf(e) {
  let d = e?.data ?? e?.detail?.data ?? e?.detail ?? [];
  if (d instanceof ArrayBuffer) d = new Uint8Array(d);
  return Array.from(typeof d === 'object' && d.length === undefined ? Object.values(d) : d, Number).filter(b => b >= 0 && b <= 255);
}

const PATIENCE = 8000;

export function createCable({ nav, now, onNote, onChange, every = setInterval, cancel = clearInterval, later = setTimeout, cancelLater = clearTimeout }) {
  let access = null, asking = null, timer = 0, signature = '', lastAsk = -1e9, quiet = true, closed = false;
  const hooked = new Map(), held = new Set();                              // hooked keeps the ports, or the browser may drop them
  const pianos = a => { try { return a ? [...a.inputs.values()].filter(i => i.state !== 'disconnected' && !VIRTUAL.test(i.name || '')) : []; } catch { return []; } };
  const live = () => pianos(access);
  const idOf = i => i.id ?? i.name;
  const letGo = () => { for (const m of held) onNote({ type: 'off', midi: m, velocity: 0, time: now() }); held.clear(); };

  function hook(port) {
    let route = null; const seen = new WeakSet();
    const read = makeReader((type, midi, velocity) => {
      if (type === 'all-off') return letGo();
      if (type === 'on') { if (held.has(midi)) onNote({ type: 'off', midi, velocity: 0, time: now() }); held.add(midi); } else if (!held.delete(midi)) return;
      onNote({ type, midi, velocity, time: now() });
    });
    // Some browsers deliver through the property, some as an event, some both ways. The first way to speak wins.
    const via = name => e => { if (seen.has(e)) return; if (e && typeof e === 'object') seen.add(e); route ??= name; if (route === name) read(bytesOf(e)); };
    const a = via('property'), b = via('event');
    try { port.onmidimessage = a; } catch {}
    try { port.addEventListener?.('midimessage', b); } catch {}
    try { Promise.resolve(port.open?.()).catch(() => {}); } catch {}
    return () => { try { port.onmidimessage = null; } catch {} try { port.removeEventListener?.('midimessage', b); } catch {} };
  }
  function scan() {
    const ports = live();
    for (const [id, h] of hooked) if (!ports.some(p => p === h.port)) { h.off(); hooked.delete(id); }
    for (const p of ports) if (!hooked.has(idOf(p))) hooked.set(idOf(p), { port: p, off: hook(p) });
    if (!ports.length) letGo();
    const s = ports.map(p => idOf(p)).join('|');
    if (s !== signature) { signature = s; onChange(); }
  }
  /** Takes an answer into use, unless the one in use already has a piano. */
  function adopt(a) {
    if (closed || !a || a === access || access && !pianos(a).length && live().length) return;
    try { if (access?.removeEventListener) access.removeEventListener('statechange', scan); else if (access) access.onstatechange = null; } catch {}
    access = a;
    if (a.addEventListener) a.addEventListener('statechange', scan); else a.onstatechange = scan;
    if (!timer) timer = every(scan, 1000);                                 // some browsers never announce a plugged cable
    scan();
  }
  /** One request at a time. 'none' means answered. */
  function ask() {
    if (asking) return asking;
    lastAsk = now(); closed = false;
    let request; try { request = Promise.resolve(nav.requestMIDIAccess()); } catch (e) { request = Promise.reject(e); }
    const answered = request.then(a => { adopt(a); return 'none'; }, () => 'refused');
    let clock; const slow = new Promise(r => { clock = later(() => r('no-answer'), PATIENCE); });
    const mine = asking = Promise.race([answered, slow]).then(r => { cancelLater(clock); if (asking === mine) asking = null; return r; });
    return mine;
  }
  return {
    get device() { const p = live(); return p.length ? p.map(i => i.name || 'Piano').join(', ') : null; },
    /**
     * Asks for the ports. Without a piano every call asks anew: some browsers show a newly plugged cable only in a fresh answer.
     * An answer that takes longer than eight seconds counts as 'no-answer'; if it comes later it is still used.
     */
    async connect() {
      if (typeof nav?.requestMIDIAccess !== 'function') return 'unsupported';
      if (live().length) { for (const h of hooked.values()) try { Promise.resolve(h.port.open?.()).catch(() => {}); } catch {} scan(); return 'connected'; }
      const answer = await ask();
      scan();
      return live().length ? 'connected' : answer;
    },
    /** After coming back to the page: looks for a piano again, only when permission was given before and answers come without a question. */
    async recheck() {
      if (!access || !quiet || asking || live().length || now() - lastAsk < 3000) return;
      const begun = now(), answer = await ask();
      if (answer !== 'none' || now() - begun > 1000) quiet = false;        // that looked like a question to the learner: never again by itself
      scan();
    },
    scan,
    close() { closed = true; cancel(timer); timer = 0; for (const h of hooked.values()) h.off(); hooked.clear(); letGo(); access = null; signature = ''; }
  };
}
