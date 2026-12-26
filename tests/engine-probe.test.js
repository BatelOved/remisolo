import test from 'node:test';
import assert from 'node:assert/strict';
import { createProbe } from '../js/engine/probe.js';

const R = 48000;
function run(sound, chunk = 512) { const p = createProbe(R); p.mark(); for (let i = 0; i + chunk <= sound.length; i += chunk) p.push(i / R, sound.slice(i, i + chunk), i / R * 1000); return p; }
const tone = f => Float32Array.from({ length: R * 2 }, (_, i) => i < R / 2 ? 0 : 0.2 * Math.exp(-(i - R / 2) / R) * (Math.sin(2 * Math.PI * f * i / R) + 0.5 * Math.sin(4 * Math.PI * f * i / R)));

test('names the tones of a note and sees an unbroken stream', () => {
  const p = run(tone(330)), d = p.describe();
  assert.ok(Math.abs(d.tones[0].hz - 330) < 1 && Math.abs(d.tones[1].hz - 660) < 1);
  assert.ok(d.level > -20 && d.floor < -60); assert.equal(d.clicks, 0);
  assert.equal(p.flow().gaps, 0);
});
test('notices breaks in the sound and wipes its memory', () => {
  const x = tone(330); for (let i = 0; i < x.length; i += 480) x.fill(0, i, i + 24);
  const p = run(x); assert.ok(p.describe().clicks > 5);
  p.clear(); assert.equal(p.describe(), null);
});
