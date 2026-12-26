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

export function createCable({ nav, now, onNote, onChange, every = setInterval, cancel = clearInterval }) {
  let access = null, asking = null, timer = 0, signature = '';
  const hooked = new Map(), held = new Set();                              // hooked keeps the ports, or the browser may drop them
  const live = () => { try { return access ? [...access.inputs.values()].filter(i => i.state !== 'disconnected' && !VIRTUAL.test(i.name || '')) : []; } catch { return []; } };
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
  return {
    get device() { const p = live(); return p.length ? p.map(i => i.name || 'Piano').join(', ') : null; },
    /** Asks for permission the first time. Afterwards only looks again. */
    async connect() {
      if (!nav?.requestMIDIAccess) return 'unsupported';
      if (!access) {
        try { access = await (asking ??= nav.requestMIDIAccess()); } catch { asking = null; return 'refused'; }
        asking = null;
        if (!timer) {
          if (access.addEventListener) access.addEventListener('statechange', scan); else access.onstatechange = scan;
          timer = every(scan, 1000);                                       // some browsers never announce a plugged cable
        }
      } else if (access.inputs) for (const h of hooked.values()) try { Promise.resolve(h.port.open?.()).catch(() => {}); } catch {}
      scan();
      return live().length ? 'connected' : 'none';
    },
    scan,
    close() { cancel(timer); timer = 0; for (const h of hooked.values()) h.off(); hooked.clear(); letGo(); access = null; signature = ''; }
  };
}
