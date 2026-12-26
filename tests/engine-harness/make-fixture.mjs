// Packs a few recorded notes into tests/engine-notes.bin for the quick tests: 16 kHz, 8-bit mu-law. node make-fixture.mjs <samples dir>/<piano>
import { writeFileSync } from 'node:fs';
import { loadPiano } from './scene.js';
const keys = [38, 43, 48, 52, 55, 60, 62, 64, 65, 67, 72, 76, 84, 91], n = 16000, piano = loadPiano(process.argv[2], 16000, 1), out = Buffer.alloc(16 + keys.length * n);
keys.forEach((m, k) => { out[k] = m; const x = piano(m); let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); for (let i = 0; i < n; i++) { const v = (x[i] ?? 0) / p; out[16 + k * n + i] = 128 + Math.round(127 * Math.sign(v) * Math.log(1 + 255 * Math.abs(v)) / Math.log(256)); } });
writeFileSync(new URL('../engine-notes.bin', import.meta.url), out);
