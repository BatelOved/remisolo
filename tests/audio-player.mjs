// Browser check of the player: node tests/audio-player.mjs (needs Playwright with Chromium). Not part of the quick tests.
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? '/opt/node-tools/node_modules/')('playwright');
const root = new URL('..', import.meta.url).pathname, type = { js: 'text/javascript', mp3: 'audio/mpeg' };
const server = http.createServer((q, r) => { const f = root + q.url.split('?')[0]; if (q.url === '/blank') { r.setHeader('content-type', 'text/html'); return r.end('<button>x</button>'); } if (!existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', type[f.split('.').pop()] ?? 'application/octet-stream'); r.end(readFileSync(f)); }).listen(0);
const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] }), page = await browser.newPage(); let failed = 0;
page.on('pageerror', e => { failed++; console.log('page error', e.message); });
await page.goto(`http://localhost:${server.address().port}/blank`);
await page.evaluate(async () => { const { createAudio } = await import('/js/audio/index.js'); window.audio = createAudio(); await audio.load(); });
await page.click('button'); await page.evaluate(() => audio.unlock());
const results = await page.evaluate(async () => {
  const { parseVersion } = await import('/js/core/notation.js'), out = [], wait = ms => new Promise(r => setTimeout(r, ms)), near = (a, b, d) => Math.abs(a - b) <= d;
  const ok = (name, good, info = '') => out.push([name, !!good, String(info)]);
  const v = parseVersion({ id: 't', title: 't', key: 'C', time: [4, 4], tempo: 120, chords: 'C | G7 | F | C', versions: { x: { R: 'C4q D4q E4q F4q | G4q A4q B4q C5q | C4w | D4w |' } } }, 'x');
  let p = audio.createPlayer(v, { tempo: 120, countIn: 1 }), t = performance.now(); const beats = []; p.on('beat', b => beats.push(b));
  p.start(); ok('starts one bar early', near(p.position(), -4, 0.15), p.position()); await wait(1000); ok('runs at tempo, silently', near(p.position(), -4 + (performance.now() - t) / 500, 0.2), p.position());
  await wait(1500); let steps = [], a = p.position(), t0 = performance.now(); for (let i = 0; i < 40; i++) { await new Promise(requestAnimationFrame); const b = p.position(); steps.push(b - a); a = b; } ok('moves smoothly', Math.min(...steps) >= 0, Math.min(...steps)); ok('no drift', near((performance.now() - t) / 500 - 4, p.position(), 0.2));
  ok('beats are on the clock', beats.length >= 5 && beats.slice(1).every((b, i) => near(b.time - beats[i].time, 500, 6)), beats.map(b => Math.round(b.time)).join());
  p.setTempo(60); const q = p.position(), at = performance.now(); await wait(600); ok('tempo change is smooth', near(p.position() - q, (performance.now() - at) / 1000, 0.04)); ok('times before the change keep their place', near(p.timeToPosition(at - 500), q - 1, 0.05), p.timeToPosition(at - 500) - q);
  p.pause(); const h = p.position(); await wait(300); ok('pause holds', near(p.position(), h, 0.001)); p.resume(); await wait(300); ok('resume goes on', near(p.position(), h + 0.27, 0.08), p.position() - h);
  await audio.context.suspend(); await wait(100); const s = p.position(); await wait(500); ok('an interruption stops the clock', near(p.position(), s, 0.02), p.position() - s);
  document.dispatchEvent(new Event('pointerup')); await wait(500); ok('a tap wakes it where it was', p.position() - s > 0.2 && p.position() - s < 0.7, p.position() - s);
  p.seek(2); ok('seek', near(p.position(), 2, 0.05)); p.stop();
  p = audio.createPlayer(v, { tempo: 240, loop: { from: 1, to: 1 }, hands: ['R'], band: true, click: true, loopGap: 1 }); let loops = 0; p.on('loop', () => loops++); p.start(); await wait(3000); ok('loops', loops === 2, loops); ok('stays inside the loop', p.position() >= 3.4 && p.position() <= 8.6, p.position()); p.setTempo(200); await wait(200); p.stop();
  p = audio.createPlayer(v, { tempo: 400, hands: ['R'], band: true }); let end = 0; p.on('end', () => end++); p.start(); await wait(3400); ok('ends once', end === 1, end);
  p = audio.createPlayer(v, { tempo: 60, hands: ['R'], band: true }); p.start(); await wait(250); ok('knows what it sounds', audio.sounding().includes(60), audio.sounding()); p.stop(); audio.playNote(72, { dur: 0.2 }); audio.stopAll(); audio.setVolume(0.5);
  for (const bad of ['loud', null, undefined, NaN, {}, Infinity]) { let threw = false; try { audio.setVolume(bad); } catch { threw = true; } ok(`setVolume(${String(bad)}) does not throw`, !threw); }
  { const starts = [], real = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { starts.push(a[0]); return real.apply(this, a); };
    for (const countInClick of [true, false]) { starts.length = 0; const x = audio.createPlayer(v, { tempo: 240, countIn: 1, countInClick }); x.start(); await wait(1100); x.stop(); ok(`count-in ${countInClick ? 'sounds' : 'is silent'}`, starts.length === (countInClick ? 4 : 0), starts.length); }
    AudioBufferSourceNode.prototype.start = real; }
  { let g = null; const real = AudioParam.prototype.setTargetAtTime; AudioParam.prototype.setTargetAtTime = function (x, ...a) { if (a[1] === 0.15) g = x; return real.call(this, x, ...a); };
    const x = audio.createPlayer(v, { tempo: 60, band: true }); x.start(); audio.sounding(); ok('band is softer while the microphone listens', g === 0.5, g); await wait(1300); ok('and comes back afterwards', g === 1, g); x.stop(); AudioParam.prototype.setTargetAtTime = real; }
  void t0; return out;
});
for (const [n, good, info] of results) { if (!good) failed++; console.log(good ? 'ok' : 'NOT OK', '-', n, good ? '' : info); }
await browser.close(); server.close(); process.exitCode = failed ? 1 : 0;
