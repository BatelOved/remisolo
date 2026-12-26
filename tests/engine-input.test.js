import test from 'node:test';
import assert from 'node:assert/strict';
import { createInput } from '../js/engine/index.js';
import { makeReader } from '../js/engine/cable.js';
import { tickDelay } from '../js/engine/index.js';
import { FakePort, FakeTarget, fakeWorld, settle } from './engine-fakes.js';
import { playSession } from '../js/audio/session.js';
import { newSamples } from '../js/engine/capture.js';

const make = async (opts, port) => { const w = fakeWorld(opts), input = createInput({ env: w.env }), notes = [], states = []; input.on('note', e => notes.push(e)); input.on('status', s => states.push(s)); if (port) w.access.inputs.set(port.id, port); return { w, input, notes, states, idle: w.timers() }; };
const short = l => l.map(e => `${e.type}${e.midi}`).join(' ');

test('cable: every delivery style gives each note once', async () => {
  for (const via of ['property', 'event', 'same', 'both']) {
    const p = new FakePort('CASIO USB-MIDI', { via }), { input, notes } = await make({}, p);
    assert.equal(await input.connectCable(), 'connected');
    p.send(0x90, 60, 70); p.send(0x90, 64, 71); p.send(0x80, 60, 0); p.send(0x90, 64, 0); p.send(0x95, 60, 5); p.send(0x85, 60, 0);
    assert.equal(short(notes), 'on60 on64 off60 off64 on60 off60', via);
    assert.equal(notes[0].velocity, 70); assert.equal(notes[0].source, 'cable'); assert.equal(notes[0].confidence, 1);
  }
});
test('cable: bundled messages, a left-out first byte, clock bytes and system messages', () => {
  const got = [], read = makeReader((t, m, v) => got.push([t, m, v]));
  read([0x90, 60, 80, 0xf8, 64, 81, 0xfe, 67, 0xf8, 82]); read([0xf0, 1, 2, 3, 0xf7]); read([5, 6]); read([0xb0, 64, 127, 0xc0, 3, 0x90, 60, 0]); read([64, 0]);
  assert.deepEqual(got, [['on', 60, 80], ['on', 64, 81], ['on', 67, 82], ['off', 60, 0], ['off', 64, 0]]);
});
test('cable: virtual ports are ignored, refusal and missing support are told apart', async () => {
  const v = new FakePort('MIDIWeb In'), { input, w } = await make({}, v); w.access.inputs.set('n', new FakePort('Network Session 1', { id: 'n' })); w.access.inputs.set('s', new FakePort('Session 1', { id: 's' }));
  assert.equal(await input.connectCable(), 'none'); assert.equal(input.status.source, 'none');
  assert.equal(await (await make({ midi: false })).input.connectCable(), 'unsupported');
  assert.equal(await (await make({ midi: 'no' })).input.connectCable(), 'refused');
});
test('cable: "Try again" asks anew, for browsers that show a new port only in a fresh answer', async () => {
  const { w, input, notes } = await make({}), access = () => { const a = new FakeTarget(); a.inputs = new Map(w.access.inputs); return a; }; let asks = 0;
  w.env.navigator.requestMIDIAccess = () => { asks++; return Promise.resolve(access()); };
  assert.equal(await input.connectCable(), 'none'); const p = new FakePort('CT-S1'); w.access.inputs.set(p.id, p); w.tick(); assert.equal(input.status.source, 'none', 'the old answer never learns of it');
  assert.equal(await input.connectCable(), 'connected'); assert.equal(asks, 2); p.send(0x90, 60, 70); assert.equal(short(notes), 'on60');
  assert.equal(await input.connectCable(), 'connected'); assert.equal(asks, 2, 'a connected piano is left alone'); p.send(0x80, 60, 0); assert.equal(short(notes), 'on60 off60');
});
test('cable: no answer within eight seconds is reported, the next tap asks anew, a late answer still works', async () => {
  const { w, input } = await make({}), timers = [], answers = []; w.env.setTimeout = (f, ms) => { timers.push([f, ms]); return timers.length; }; w.env.clearTimeout = () => {};
  const x = createInput({ env: w.env }); w.env.navigator.requestMIDIAccess = () => new Promise(r => answers.push(r));
  const a = x.connectCable(), b = x.connectCable(); await settle(); assert.equal(answers.length, 1, 'two quick taps are one question'); assert.equal(timers[0][1], 8000); timers[0][0]();
  assert.deepEqual([await a, await b], ['no-answer', 'no-answer']); assert.equal(x.status.problem, 'no-answer');
  const c = x.connectCable(); await settle(); assert.equal(answers.length, 2); assert.equal(x.status.problem, null);
  const late = new FakeTarget(); late.inputs = new Map([['c', new FakePort('CT-S1')]]); answers[0](late); await settle(); assert.equal(x.status.source, 'cable'); assert.equal(x.status.problem, null);
  const empty = new FakeTarget(); empty.inputs = new Map(); answers[1](empty); assert.equal(await c, 'connected'); assert.equal(x.status.source, 'cable'); void input;
});
test('cable: coming back to the page looks again only with permission, and never turns into a loop of questions', async () => {
  const { w, input } = await make({}); let asks = 0, slow = 0; const focus = async () => { w.env.time += 5000; w.env.win.focus.forEach(f => f()); await settle(); };
  w.env.navigator.requestMIDIAccess = () => { asks++; w.env.time += slow; const a = new FakeTarget(); a.inputs = new Map(w.access.inputs); return Promise.resolve(a); };
  await focus(); assert.equal(asks, 0, 'never the first question'); await input.connectCable(); await focus(); assert.equal(asks, 2); w.env.win.focus.forEach(f => f()); assert.equal(asks, 2);
  slow = 2000; await focus(); await focus(); await focus(); assert.equal(asks, 3); w.access.inputs.set('c', new FakePort('CT-S1')); assert.equal(await input.connectCable(), 'connected');
});
test('cable: plugging in closes the microphone at once, unplugging brings it back only during an activity', async () => {
  const { w, input, notes, states } = await make({}); await input.connectCable();
  await input.startListening({ mic: true }); assert.equal(input.status.source, 'mic'); assert.ok(w.micLive());
  const p = new FakePort('CASIO USB-MIDI'); w.plug(p);
  assert.equal(input.status.source, 'cable'); assert.equal(input.status.micOn, false); assert.equal(w.micLive(), false);
  p.send(0x90, 60, 90); w.unplug(p); assert.equal(short(notes), 'on60 off60', 'held keys are let go');
  await settle(); assert.equal(input.status.source, 'mic');
  input.stopListening(); assert.equal(w.micLive(), false);
  const q = new FakePort('CASIO USB-MIDI', { id: 'again' }); w.access.inputs.set('again', q); w.tick(); assert.equal(input.status.source, 'cable', 'found without an announcement');
  q.send(0x90, 62, 90); assert.equal(notes.at(-1).midi, 62);
  await input.startListening({ mic: true }); assert.equal(w.log.asks, 2, 'never asks for the microphone while the cable is in');
  input.stopListening(); w.unplug(q); await settle(); assert.equal(w.micLive(), false); assert.ok(states.length > 4);
});
test('microphone: every way out releases it completely', async () => {
  const exits = {
    stop: ({ input }) => input.stopListening(),
    'without mic': ({ input }) => input.startListening({ mic: false }),
    hidden: ({ w }) => { w.doc.hidden = true; w.doc.fire('visibilitychange'); },
    pagehide: ({ w }) => w.env.win.pagehide.forEach(f => f()),
    freeze: ({ w }) => w.doc.fire('freeze'),
  };
  for (const [name, leave] of Object.entries(exits)) for (const worklet of [true, false]) {
    const x = await make({ worklet }); await x.input.startListening({ mic: true }); assert.ok(x.input.status.micOn, name);
    leave(x); await settle();
    assert.equal(x.w.micLive(), false, name); assert.equal(x.input.status.micOn, false, name); assert.equal(x.input.listening, false, name);
    const n = x.notes.length; x.w.log.wires.forEach(f => f(new Float32Array(512).fill(0.3))); assert.equal(x.notes.length, n);
    x.w.doc.hidden = false; x.w.doc.fire('visibilitychange'); x.w.tick(); await settle(); assert.equal(x.w.micLive(), false, name + ' stays off');
  }
});
test('microphone: a way that brings only silence is given up for the next, and nothing of it stays open', async () => {
  const cases = [[[], 'meter'], [['meter'], 'worklet'], [['meter', 'worklet'], 'script']];
  for (const [silent, wins] of cases) {
    const x = await make({ silent }); await x.input.startListening({ mic: true });
    assert.ok(x.input.status.micOn, wins); assert.equal(x.input.micTrail.at(-1).way, wins); assert.ok(x.input.micTrail.every((t, i, l) => t.ok === (i === l.length - 1)));
    assert.equal(x.w.log.contexts.filter(c => c.state !== 'closed').length, 1); assert.equal(x.w.log.asks, 1, 'asked only once');
    x.input.stopListening(); assert.equal(x.w.micLive(), false); assert.equal(x.w.timers(), x.idle, 'no timer left');
    await x.input.startListening({ mic: true }); assert.equal(x.input.micTrail.length, 1, 'the way that worked comes first'); x.input.stopListening();
  }
});
test('microphone: nothing but silence is reported and closed, at the start and later on', async () => {
  const x = await make({ silent: ['meter', 'worklet', 'script'] }); await x.input.startListening({ mic: true });
  assert.equal(x.input.status.problem, 'silent'); assert.equal(x.input.listening, false); assert.equal(x.w.micLive(), false); assert.equal(x.input.micTrail.length, 5);
  const y = await make({}); await y.input.startListening({ mic: true }); y.w.tick(); y.w.tick(); assert.ok(y.input.status.micOn); y.w.log.dead = true; for (let i = 0; i < 4; i++) y.w.tick(); await new Promise(r => setTimeout(r, 600)); assert.equal(y.input.status.problem, 'silent'); assert.equal(y.w.micLive(), false);
});
test('microphone: leaving while the ways are being tried closes everything', async () => {
  for (const ms of [1, 30, 70, 130, 180, 215]) {
    const x = await make({ silent: ['meter', 'worklet', 'script'] }), p = x.input.startListening({ mic: true });
    await new Promise(r => setTimeout(r, ms)); x.input.stopListening(); await p; await settle(); await new Promise(r => setTimeout(r, 50));
    assert.equal(x.w.micLive(), false, `after ${ms} ms`); assert.equal(x.input.status.micOn, false); assert.equal(x.input.status.problem, null); assert.equal(x.w.timers(), x.idle);
  }
});
test('microphone: the app never switches the tablet to "playing only" while it listens', async () => {
  const x = await make({}), nav = x.w.env.navigator, seen = []; let kind = 'playback';
  nav.audioSession = { get type() { return kind; }, set type(v) { kind = v; seen.push(v); } };
  const p = x.input.startListening({ mic: true }); playSession(nav); assert.equal(kind, 'auto'); await p; playSession(nav); assert.equal(kind, 'auto');
  x.input.stopListening(); assert.equal(kind, 'playback'); assert.deepEqual(seen, ['auto', 'playback']);
});
test('sound meter: readings are joined without a seam, whatever the clock says', () => {
  const x = Float32Array.from({ length: 6000 }, () => Math.random() - 0.5), buf = x.slice(1000, 3048);
  for (const [n, guess] of [[0, 128], [480, 512], [480, 384], [1900, 0], [1984, 9999]]) assert.equal(newSamples(buf, x.slice(3048 - n - 64, 3048 - n), guess), n);
  assert.equal(newSamples(buf, x.slice(0, 64), 5000), -1); assert.equal(newSamples(new Float32Array(2048), new Float32Array(64), 512), 512);
});
test('microphone: permission that arrives after leaving is thrown away', async () => {
  for (const leave of ['stop', 'hidden', 'cable']) {
    const x = await make({}); let answer; x.w.log.hold = new Promise(r => { answer = r; });
    if (leave === 'cable') await x.input.connectCable();
    const started = x.input.startListening({ mic: true }); await settle(); assert.equal(x.w.log.asks, 1);
    if (leave === 'stop') x.input.stopListening(); if (leave === 'hidden') { x.w.doc.hidden = true; x.w.doc.fire('visibilitychange'); } if (leave === 'cable') x.w.plug(new FakePort('CASIO'));
    answer(); await started; await settle();
    assert.equal(x.w.log.tracks[0].readyState, 'ended', leave); assert.equal(x.w.micLive(), false, leave); assert.equal(x.input.status.micOn, false, leave);
  }
  const x = await make({}); let go; x.w.log.moduleHold = new Promise(r => { go = r; }); const s = x.input.startListening({ mic: true }); await settle(); x.input.stopListening(); go(); await s; assert.equal(x.w.micLive(), false, 'stopped while the audio part was loading');
});
test('microphone: stop and start again while the question is on screen leaves exactly one open', async () => {
  const x = await make({}); let answer; x.w.log.hold = new Promise(r => { answer = r; });
  const a = x.input.startListening(); await settle(); x.input.stopListening(); const b = x.input.startListening(); await settle(); answer(); await Promise.all([a, b]); await settle();
  assert.equal(x.w.log.tracks.filter(t => t.readyState === 'live').length, 1); assert.equal(x.w.log.contexts.filter(c => c.state !== 'closed').length, 1); assert.ok(x.input.status.micOn);
  await Promise.all([x.input.startListening(), x.input.startListening()]); assert.equal(x.w.log.tracks.filter(t => t.readyState === 'live').length, 1);
  x.input.stopListening(); assert.equal(x.w.micLive(), false);
});
test('microphone: refusal and missing support are reported, hidden pages never listen', async () => {
  const a = await make({ micAnswer: 'no' }); await a.input.startListening(); assert.equal(a.input.status.problem, 'refused'); assert.equal(a.w.micLive(), false); assert.equal(a.input.listening, false);
  const b = await make({}); delete b.w.env.navigator.mediaDevices; await b.input.startListening(); assert.equal(b.input.status.problem, 'unsupported');
  const c = await make({}); c.w.doc.hidden = true; await c.input.startListening(); assert.equal(c.w.log.asks, 0);
});
test('screen keys', async () => {
  const { input, notes } = await make({}); input.press(60); input.release(60); input.release(60);
  assert.equal(short(notes), 'on60 off60'); assert.equal(notes[0].source, 'screen');
});
test('delay: a tick is found in noise, silence gives nothing', () => {
  const rate = 48000, x = new Float32Array(rate / 2).map((_, i) => 0.01 * Math.sin(i * i)); const quiet = x.slice(), at = Math.round(0.083 * rate);
  for (let i = 0; i < 576; i++) x[at + i] += 0.1 * Math.sin(2 * Math.PI * 2600 * i / rate) * Math.sin(Math.PI * i / 576);
  assert.ok(Math.abs(tickDelay([[5, x]], rate, 5, 2600) - 83) < 4); assert.equal(tickDelay([[5, quiet.fill(0)]], rate, 5, 2600), null);
});
test('sound check: a microphone that is taken away is reported with the reason', async () => {
  const x = await make({}); x.w.env.setTimeout = f => setTimeout(f, 1);
  const p = x.input.calibrate(s => { if (s.kind === 'key') { x.w.log.micAnswer = 'no'; x.w.log.tracks[0].onended(); } });
  await assert.rejects(p, e => e.code === 'interrupted'); assert.equal(x.w.micLive(), false);
});
test('microphone: taken away by the browser, it comes back by itself, but not endlessly and never in the background', async () => {
  const ways = { ended: w => w.log.tracks.at(-1).onended(), muted: w => { const t = w.log.tracks.at(-1); t.muted = true; t.onmute(); }, interrupted: w => { const c = w.log.contexts.at(-1); c.state = 'interrupted'; c.onstatechange(); } };
  const rest = async () => { await new Promise(r => setTimeout(r, 70)); await settle(); };
  for (const [name, take] of Object.entries(ways)) {
    const x = await make({}); await x.input.startListening({ mic: true });
    for (let i = 0; i < 3; i++) { take(x.w); await rest(); assert.ok(x.input.status.micOn, `${name} ${i}`); assert.equal(x.input.status.problem, null); assert.equal(x.w.log.tracks.filter(t => t.readyState === 'live').length, 1); assert.equal(x.w.log.contexts.filter(c => c.state !== 'closed').length, 1); }
    take(x.w); await rest(); assert.equal(x.input.status.problem, 'interrupted', name); assert.equal(x.w.micLive(), false); assert.equal(x.w.timers(), x.idle);
    assert.ok(!x.states.some(s => s.problem && s !== x.states.at(-1)), 'no false alarm on the way');
    const y = await make({}); await y.input.startListening({ mic: true }); take(y.w); y.input.stopListening(); await rest(); assert.equal(y.w.micLive(), false, name + ', then stopped'); assert.equal(y.input.status.problem, null);
    const z = await make({}); await z.input.startListening({ mic: true }); z.w.doc.hidden = true; take(z.w); await rest(); assert.equal(z.w.micLive(), false, name + ' in the background');
  }
  const m = await make({}); await m.input.startListening({ mic: true }); const t = m.w.log.tracks[0]; t.muted = true; t.onmute(); t.muted = false; await rest(); assert.equal(m.w.log.asks, 1, 'a short mute is waited out');
});
