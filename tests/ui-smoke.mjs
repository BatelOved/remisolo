// Walks every screen in Chromium and presses every button.
//   PLAYWRIGHT=/path/to/playwright/index.mjs node tests/ui-smoke.mjs [screen] [--size=1194x747] [--dark]
// Fails on any console error, failed file, outside request, or anything left running after a screen closes.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = process.env.ROOT_DIR ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lib = process.env.PLAYWRIGHT ?? '/opt/node-tools/node_modules/playwright/index.mjs';
const { chromium } = await import(pathToFileURL(lib).href);
const args = process.argv.slice(2), only = args.find(a => !a.startsWith('--')), size = (args.find(a => a.startsWith('--size='))?.slice(7) ?? '1194x747').split('x').map(Number), dark = args.includes('--dark');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.mp3': 'audio/mpeg', '.txt': 'text/plain' };
let bytes = 0;
const server = http.createServer((q, s) => {
  let p = decodeURIComponent(q.url.split('?')[0]);
  if (!p.startsWith('/remisolo/')) { s.writeHead(404).end(); return; }
  p = path.normalize(p.slice(9)); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { s.writeHead(404).end(); return; } bytes += d.length; s.writeHead(200, { 'content-type': TYPE[path.extname(p)] ?? 'application/octet-stream' }).end(d); });
});
await new Promise(r => server.listen(0, r));
const base = `http://localhost:${server.address().port}/remisolo/`;

const problems = [], where = { now: 'start' };
const bad = t => { problems.push(`[${where.now}] ${t}`); console.log('  ✗', where.now, t); };
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, colorScheme: dark ? 'dark' : 'light', permissions: ['microphone'], acceptDownloads: true });
await context.addInitScript(() => {
  globalThis.frames_ = 0; const raf = globalThis.requestAnimationFrame.bind(globalThis);
  globalThis.requestAnimationFrame = f => { globalThis.frames_++; return raf(f); };
  globalThis.tracks_ = []; const gum = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices);
  if (gum) navigator.mediaDevices.getUserMedia = async c => { const s = await gum(c); globalThis.tracks_.push(...s.getTracks()); return s; };
  for (const k of ['alert', 'confirm', 'prompt']) globalThis[k] = () => { throw new Error(`${k} was used`); };
});
const page = await context.newPage();
page.on('console', m => { if (m.type() === 'error') bad(`console: ${m.text().slice(0, 300)}`); });
page.on('pageerror', e => bad(`error: ${e.stack?.split('\n').slice(0, 3).join(' | ')}`));
page.on('requestfailed', r => bad(`failed: ${r.url()}`));
page.on('response', r => { if (r.status() >= 400) bad(`${r.status()} ${r.url()}`); });
page.on('request', r => { if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) bad(`outside request: ${r.url()}`); });

const ready = () => page.waitForFunction(() => globalThis.remisolo && !document.getElementById('splash'), null, { timeout: 30000 });
const go = async (n, p = {}) => { await page.evaluate(([n, p]) => { document.querySelectorAll('.cheer').forEach(e => e.click()); remisolo.go(n, p); }, [n, p]); await page.waitForTimeout(90); };
const quiet = async () => {
  await go('today'); await page.evaluate(() => { document.querySelectorAll('.cheer').forEach(e => e.click()); }); await page.waitForTimeout(450);
  const r = await page.evaluate(async () => { const a = frames_; await new Promise(r => setTimeout(r, 250)); return { frames: frames_ - a, mic: tracks_.filter(t => t.readyState === 'live').length, on: remisolo.input.status.micOn }; });
  if (r.frames) bad(`${r.frames} animation frames still running`);
  if (r.mic || r.on) bad(`microphone still open (${r.mic})`);
};
/** No raw {C4} may reach the screen, no empty message may lie on the music, and nothing British or half-written. */
const lookOver = async () => (await page.evaluate(() => {
  const out = [], seen = e => e.offsetParent && e.getClientRects().length, text = document.body.innerText;
  for (const w of [/\{[^}]*\}?/, /\bundefined\b|\bNaN\b|\[object/, /practis|favourit|colour|neighbour|licence/i]) { const m = w.exec(text); if (m) out.push(`text on screen: ${text.slice(Math.max(0, m.index - 30), m.index + 40).replace(/\n/g, ' ')}`); }
  for (const e of document.querySelectorAll('.livemsg, .toast')) if (seen(e) && !e.textContent.trim()) out.push('an empty message is showing');
  return out;
})).forEach(bad);
const BUTTONS = '.stage button:not(:disabled), .rail button', DIALOG = '.veil button:not(:disabled), .cheer button';
async function pressAll(name, params) {
  where.now = name; await go(name, params); await lookOver();
  const count = await page.locator(BUTTONS).evaluateAll(l => l.filter(b => b.offsetParent && !b.classList.contains('barhit')).length);
  const nav = name === 'today' ? 0 : 6;
  for (let i = nav && !(await page.evaluate(() => document.querySelector('.app').classList.contains('full'))) ? nav : 0; i < Math.min(count, 40); i++) {
    await go(name, params);
    const label = await page.evaluate(([sel, i]) => { const b = [...document.querySelectorAll(sel)].filter(b => b.offsetParent && !b.classList.contains('barhit'))[i]; if (!b) return null; const t = b.getAttribute('aria-label') || b.textContent; const r = b.getBoundingClientRect(); b.scrollIntoView({ block: 'nearest' }); b.click(); return `${t.trim().slice(0, 40)}|${Math.round(r.width)}x${Math.round(r.height)}`; }, [BUTTONS, i]);
    if (!label) continue;
    where.now = `${name} > ${label.split('|')[0]}`;
    if (label.startsWith('|')) bad('a button without a name');
    await page.waitForTimeout(110); await lookOver();
    // Whatever opened: press each of its buttons too.
    const inner = await page.locator(DIALOG).count();
    for (let j = 0; j < inner; j++) {
      if (j) { await go(name, params); await page.evaluate(([sel, i]) => [...document.querySelectorAll(sel)].filter(b => b.offsetParent && !b.classList.contains('barhit'))[i]?.click(), [BUTTONS, i]); await page.waitForTimeout(80); }
      const t = await page.evaluate(([sel, j]) => { const b = document.querySelectorAll(sel)[j]; b?.click(); return b?.textContent; }, [DIALOG, j]);
      where.now = `${name} > ${label.split('|')[0]} > ${t}`; await page.waitForTimeout(70);
    }
  }
  where.now = `after ${name}`; await quiet();
}

await page.goto(base); await ready();
const loaded = bytes;
where.now = 'welcome';
if (!await page.locator('[data-screen=welcome]').count()) bad('the first visit does not start with the welcome');
if (!only || only === 'first') {
  await page.click('text=Begin'); await page.click('.pick >> nth=0'); await page.click('text=With the keys on the screen'); await page.click('text=Start the first lesson');
  await page.waitForSelector('[data-screen=lesson]');
  // The whole first lesson, with the on-screen keys.
  where.now = 'first lesson';
  const took = await page.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms)), el = s => document.querySelector(s), byText = t => [...document.querySelectorAll('.stage button')].find(b => b.textContent.trim().startsWith(t) && b.offsetParent);
    const t0 = performance.now();
    while (performance.now() - t0 < 90000) {
      if (el('[data-screen=results]')) { byText('Next').click(); await wait(300); if (!el('[data-screen=lesson]')) throw new Error('did not return to the lesson'); }
      if (el('.task h1')?.textContent === 'Lesson done') return Math.round((performance.now() - t0) / 1000);
      const ask = el('.ask em')?.textContent;
      if (ask) { const m = [60, 62, 64].find(m => remisolo.note(m) === ask); remisolo.input.press(m); remisolo.input.release(m); await wait(820); continue; }
      const hints = [...document.querySelectorAll('.piano .hint, .piano .hintl')].map(k => Number(k.dataset.m));
      if (el('.playbtn') && /Play|Again/.test(el('.playbtn').textContent) && !byText('Next')) { el('.playbtn').click(); await wait(200); continue; }
      if (byText('Pause') && hints.length) { hints.forEach(m => { remisolo.input.press(m); remisolo.input.release(m); }); await wait(230); continue; }
      const next = byText('Next') ?? byText('Play it, it waits'); if (next) next.click(); await wait(260);
    }
    throw new Error(`the first lesson did not finish: ${el('.stage').textContent.slice(0, 200)}`);
  }).catch(e => bad(e.message));
  console.log(`first lesson: ${took} s`);
  where.now = 'after first lesson';
  const p = await page.evaluate(() => { const c = remisolo.coach.progress(); return { lessons: c.totals.lessonsDone, songs: c.totals.songsPlayed, minutes: remisolo.coach.today().activeMs }; });
  const same = await page.evaluate(() => { const c = remisolo.coach, played = new Set(remisolo.music.lessons[0].steps.map(s => s.songId).filter(Boolean)); return c.today().plan.filter(i => i.kind === 'song' && played.has(i.target.songId)).map(i => i.done); });
  if (same.includes(false)) bad('a song played inside the lesson is still open in the plan');
  if (p.lessons !== 1 || p.songs !== 1 || !(p.minutes > 3000)) bad(`progress was not kept: ${JSON.stringify(p)}`);
  await quiet();

  // Keep-going mode to the end without playing: the song never stops, and the results say so kindly.
  where.now = 'silent performance';
  await page.evaluate(() => remisolo.set({ listenWith: 'auto' }));
  await go('live', { warmupId: await page.evaluate(() => remisolo.music.warmups[0].id) }); await page.click('.playbtn');
  await page.waitForSelector('[data-screen=results]', { timeout: 60000 }).catch(() => bad('no results after a silent run'));
  // Reload in the middle of a song.
  where.now = 'reload'; await go('live', { songId: 'ode-to-joy' }); await page.click('.playbtn'); await page.waitForTimeout(3500); await page.reload(); await ready();
  if (!await page.locator('text=You were in the middle of this song').count()) bad('a reload in a song does not offer to continue');
  // Leaving the page stops the microphone and does not start it again.
  where.now = 'background'; await go('notes'); await page.waitForTimeout(700);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(100); if (await page.evaluate(() => tracks_.some(t => t.readyState === 'live'))) bad('the microphone stays on in the background');
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(500); if (await page.evaluate(() => tracks_.some(t => t.readyState === 'live'))) bad('the microphone came back by itself');
  where.now = 'practice alone'; await go('sheet', { songId: 'fur-elise' }); await page.waitForTimeout(300); if (await page.evaluate(() => tracks_.some(t => t.readyState === 'live'))) bad('the microphone is on in Practice alone');
}
if (!only || only === 'round2') {
  // Every line of the longest piece is on the page together with the next one.
  where.now = 'two lines'; await page.evaluate(() => remisolo.set({ onboarded: true, listenWith: 'auto' })); await go('live', { songId: 'fur-elise', versionId: 'full', wait: false }); await page.waitForTimeout(300);
  const lost = await page.evaluate(() => { const room = document.querySelector('.sheet').clientHeight, r = [...document.querySelectorAll('.sheet .sy')].map(g => g.getBoundingClientRect()); return r.slice(1).filter((x, i) => x.bottom - r[i].top > room).length; });
  if (lost) bad(`${lost} lines hide the next one`);
  // Turned on while paused: the microphone waits for the learner to go on.
  where.now = 'turn on while paused'; const mic = () => page.evaluate(() => remisolo.input.status.micOn);
  await page.click('.playbtn'); await page.waitForTimeout(700); await page.click('.pill button:has-text("Turn off")'); await page.click('.playbtn'); await page.click('.pill button:has-text("Turn on")'); await page.waitForTimeout(400);
  if (await mic()) bad('the microphone opened while the song is paused');
  await page.click('.playbtn'); await page.waitForTimeout(900); if (!await mic()) bad('the microphone did not come back with the song');
  // A celebration waits for the song and comes with its result.
  where.now = 'celebration'; await page.evaluate(() => { remisolo.cheerSoon.length = 0; remisolo.cheerSoon.push({ kind: 'day', title: 'x', streak: 2 }); }); await page.waitForTimeout(400);
  if (await page.locator('.cheer').count()) bad('a celebration during a song');
  await page.evaluate(() => remisolo.go('results', { songId: 'ode-to-joy', versionId: 'easy', result: { score: 100, pitch: 100, timing: 100, heard: 100, stars: 3, perNote: [], perBar: [], weakBars: [], facts: [] }, take: [], before: 62, whole: { tempoPct: 100 }, info: { mode: 'flow', hands: ['R'], tempoPct: 70, loop: { from: 1, to: 1 } } })); await page.waitForTimeout(400);
  if (await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.scoreline')); return r.getBoundingClientRect().right > document.querySelector('.res .l').getBoundingClientRect().right - 10; })) bad('the scores leave their panel');
  await page.waitForTimeout(900); if (!await page.locator('.cheer').count()) bad('no celebration on the result');
  await quiet();
}
if (!only || only === 'blocked') {
  // A blocked microphone pauses the song and offers a way on that works.
  where.now = 'blocked microphone'; await page.evaluate(() => { remisolo.set({ onboarded: true, listenWith: 'auto' }); globalThis.gum_ = navigator.mediaDevices.getUserMedia; navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  const state = () => page.evaluate(() => document.querySelector('[data-state]')?.dataset.state);
  await go('live', { songId: 'ode-to-joy' }); await page.click('.playbtn'); await page.waitForTimeout(700);
  if (await state() !== 'paused') bad(`the song did not pause: ${await state()}`);
  if (!await page.locator('.dlg h2', { hasText: 'The microphone is blocked' }).count()) bad('no word about the blocked microphone');
  await page.click('.dlg button:has-text("Use the screen keys")'); await page.waitForTimeout(4200);
  if (await state() !== 'playing') bad(`the song did not go on with the screen keys: ${await state()}`);
  await go('welcome'); await page.click('text=Begin'); await page.click('.pick >> nth=0'); await page.click('text=With the microphone'); await page.waitForTimeout(700);
  if (!await page.locator('h1', { hasText: 'The microphone is blocked' }).count()) bad('the first run gives the wrong advice for a blocked microphone');
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = gum_; });
  // A silent round of a loop says so and goes on.
  where.now = 'silent loop'; await page.evaluate(() => remisolo.set({ onboarded: true, listenWith: 'screen' }));
  await go('live', { songId: 'ode-to-joy', loop: { from: 2, to: 2 }, wait: false }); await page.click('.playbtn');
  await page.locator('.livemsg', { hasText: 'I didn’t hear you that time' }).waitFor({ timeout: 15000 }).catch(() => bad('a silent round got points'));
  // Titles of every warm-up and song, as they appear on their pages.
  where.now = 'titles'; for (const p of await page.evaluate(() => [...remisolo.music.warmups.map(w => ({ warmupId: w.id })), ...remisolo.music.songs.map(s => ({ songId: s.id }))])) { await page.evaluate(p => remisolo.go('live', p), p); await lookOver(); }
  await page.evaluate(() => remisolo.set({ listenWith: 'auto' })); await quiet();
}
await page.evaluate(() => { remisolo.set({ onboarded: true }); remisolo.coach.recordings.save({ title: 'Test', notes: [{ midi: 60, time: 0, dur: 300, velocity: 80 }, { midi: 64, time: 300, dur: 300, velocity: 80 }] }); });
const lessons = await page.evaluate(() => { const seen = new Set(), out = []; for (const l of remisolo.music.lessons) l.steps.forEach((s, i) => { const k = `${s.type}:${s.picture ?? ''}`; if (!seen.has(k)) { seen.add(k); out.push([l.id, i]); } }); return out; });
const result = { score: 71, pitch: 74, timing: 65, heard: 96, stars: 1, perNote: [], perBar: [0, 1, 2, 3].map(bar => ({ bar, score: [95, 40, 70, null][bar] })), weakBars: [1], facts: [{ type: 'wrong', bars: [1, 1], hand: 'R', expected: 65, played: 64, count: 1 }, { type: 'late', bars: [2, 3], hand: 'R', expected: null, played: null, count: 3 }] };
const LIST = [['today'], ['path'], ['songs'], ['song', { songId: 'fur-elise' }], ['live', { songId: 'ode-to-joy' }], ['live', { songId: 'fur-elise', versionId: 'full', loop: { from: 1, to: 2 }, tempoPct: 60 }], ['sheet', { songId: 'canon-in-d', versionId: 'full' }],
  ['results', { songId: 'ode-to-joy', versionId: 'easy', result, take: [{ midi: 64, start: 0, dur: 1, velocity: 80, verdict: 'correct', noteId: 'R0.0' }], info: { mode: 'flow', hands: ['R'], tempoPct: 100, loop: null } }], ['replay', { songId: 'ode-to-joy', versionId: 'easy', take: [{ midi: 64, start: 0, dur: 1, velocity: 80, verdict: 'correct', noteId: 'R0.0' }, { midi: 60, start: 1, dur: 1, velocity: 80, verdict: 'wrong', noteId: 'R1.0' }], hands: ['R'] }],
  ['results', { songId: 'ode-to-joy', versionId: 'easy', result: { ...result, score: 90, facts: [], weakBars: [], perBar: [{ bar: 2, score: 90 }] }, take: [], before: 40, whole: { tempoPct: 100, wait: false }, info: { mode: 'flow', hands: ['R'], tempoPct: 80, loop: { from: 2, to: 2 } } }],
  ['results', { songId: 'ode-to-joy', versionId: 'easy', result: { ...result, score: 0, heard: 0, stars: 0, facts: [], perBar: [], weakBars: [] }, take: [], info: { mode: 'flow', hands: ['R'], tempoPct: 100, loop: null } }],
  ['check'], ['practice'], ['notes'], ['reading'], ['ear'], ['ear', { exerciseId: 'ear-move-5' }], ['ear', { exerciseId: 'ear-tune-3' }], ['warmups'], ['free'], ...['overview', 'notes', 'songs', 'badges'].map(tab => ['progress', { tab }]), ...['general', 'listening', 'backup', 'privacy', 'help', 'credits'].map(tab => ['settings', { tab }]), ['welcome'], ...lessons.map(([lessonId, step]) => ['lesson', { lessonId, step }])];
for (const [n, p] of LIST) if (!only || only === n) { await pressAll(n, p); console.log('·', n, p?.tab ?? p?.songId ?? p?.exerciseId ?? (p ? JSON.stringify(p).slice(0, 60) : '')); await page.evaluate(() => remisolo.set({ onboarded: true, noteNames: 'solfege', theme: 'auto', listenWith: 'auto', lessMotion: false, sound: true })); }

// Every song and version draws, with one drawn head for each written note.
if (!only || only === 'songs-all') {
  where.now = 'all sheet music';
  const wrong = await page.evaluate(async () => {
    const { engrave } = await import('./js/ui/engrave.js'), { parseVersion } = await import('./js/core/notation.js'), out = [];
    for (const s of [...remisolo.music.songs, ...remisolo.music.warmups]) for (const v of Object.keys(s.versions)) for (const o of [{ width: 1100 }, { width: 780, names: 'solfege', sp: 9.5 }, { single: true }]) {
      const x = parseVersion(s, v), e = engrave(x, o), missing = x.notes.filter(n => !e.notes.has(n.id)).length;
      if (missing || /NaN|undefined|Infinity/.test(e.svg)) out.push(`${s.id}/${v}: ${missing} missing, ${/NaN|undefined|Infinity/.exec(e.svg)?.[0]}`);
      if (!o.single) for (const y of e.systems) if (y.x1 > o.width + 1) out.push(`${s.id}/${v}: line ${y.index} is ${Math.round(y.x1 - o.width)} px too wide at ${o.width}`);
    }
    return out;
  });
  wrong.forEach(bad);
}
await browser.close(); server.close();
console.log(`\nLoaded at start: ${(loaded / 1048576).toFixed(2)} MB`);
console.log(problems.length ? `${problems.length} problems` : 'All screens passed.');
process.exit(problems.length ? 1 : 0);
