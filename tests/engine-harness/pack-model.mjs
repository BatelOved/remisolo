// Shrinks trained weights to 8 bits and writes js/engine/model.js. node pack-model.mjs <weights.json>
import { readFileSync, writeFileSync } from 'node:fs';
const m = JSON.parse(readFileSync(process.argv[2])), layers = ['a', 'b', 'c', 'd'].map(k => {
  const W = m.layers[k + '.weight'], bytes = [], scale = [];
  for (const row of W) { const s = Math.max(...row.map(Math.abs)) / 127 || 1e-6; scale.push(+s.toPrecision(5)); for (const v of row) bytes.push(Math.round(v / s) + 128); }
  return { rows: W.length, cols: W[0].length, scale, bias: m.layers[k + '.bias'].map(v => +v.toFixed(4)), data: Buffer.from(bytes).toString('base64') };
});
writeFileSync(new URL('../../js/engine/model.js', import.meta.url), '// Weights of the note recognizer, trained on recorded pianos by tests/engine-harness/train.py. Generated file.\nexport const MODEL = ' + JSON.stringify({ ratios: m.ratios, offs: m.offs, ctx: m.ctx, layers }) + ';\n');
