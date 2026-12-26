// Classical pieces for two hands, simplified from public-domain scores.
import { seq, rep, hand, octave, shift, harmonise } from './build.js';
const W = t => ({ about: t });

// ---- Largo ---------------------------------------------------------------------------------
const largoA = 'E4q. G4e G4h | E4q. D4e C4h | D4q. E4e G4q. E4e | D4w', largoB = 'E4q. G4e G4h | E4q. D4e C4h | D4q E4q D4q. C4e | C4w';
const largoC = 'A4q. C5e C5h | B4q G4q A4h | A4q C5q B4q G4q | A4w';
const largo = seq(largoA, largoB, largoC, largoC, largoA, 'E4q. G4e G4h | C5q. D5e E5h | D5q. C5e D5q A4q | C5w');
const largoCh = 'C | C | G | G | C | C | G | C | F | Em Am | F G | Am | F | Em Am | F G | Am | C | C | G | G | C | C | F | C';

// ---- Spring --------------------------------------------------------------------------------
const spA = 'B4q B4q B4q A4e G4e | D5h. D5e C5e | B4q B4q B4q A4e G4e | D5h. D5e C5e | B4q C5e D5e C5q B4q';
const spB = 'D5q C5e B4e C5q D5q | E5q D5h G4q | D5q C5e B4e C5q D5q | E5q D5h G4q | E5q D5h C5q | B4q A4e G4e A4h';
const spring = `G4q | ${spA} | A4q F#4q D4q G4q | ${spA} | A4h Rq G4q | ${spB} | G4h Rq G4q | ${spB} | G4w`;
const spChA = 'G | G | G | G | G C | D', spChB = 'G | C G G G | G | C G G G | C G | G D | G';
const springCh = `N | ${spChA} | ${spChA} | ${spChB} | ${spChB}`;

// ---- Blue Danube ---------------------------------------------------------------------------
const danube = low => {
  const e = (a, b) => low ? `${b}` : `[${a} ${b}]`;
  const echo = (a, b, c, d) => `${e(a, b)}q | ${e(a, b)}h ${e(c, d)}q | ${e(c, d)}h`;
  return `C4q | C4q E4q G4q | G4h ${echo('E5', 'G5', 'C5', 'E5')} C4q | C4q E4q G4q | G4h ${echo('F5', 'G5', 'B4', 'F5')} B3q | B3q D4q A4q | A4h ${echo('F5', 'A5', 'B4', 'F5')} B3q | B3q D4q A4q | A4h ${echo('E5', 'A5', 'C5', 'E5')} C4q | C4q E4q G4q | C5h ${echo('G5', 'C6', 'E5', 'G5')} C4q | C4q E4q G4q | C5h ${echo('A5', 'C6', 'F5', 'A5')} D4q | D4q F4q A4q | A4h.~ | A4q F#4q G4q | E5h.~ | E5q C5q E4q | E4h D4q | A4h G4q | C4h Rq`;
};
const danubeCh = 'N | C | C | C | C | C | G7 | G7 | G7 | G7 | G7 | G7 | G7 | G7 | C | C | C | C | C | C | C | C | F | F | F | Dm | Dm | G7 | C | C | G7 | G7 | C';

// ---- Eine kleine Nachtmusik ----------------------------------------------------------------
const einA = 'G4q Re D4e G4q Re D4e | G4e D4e G4e B4e D5q Rq | C5q Re A4e C5q Re A4e | C5e A4e F#4e A4e D4q Rq';
const einB = 'G4e Re G4q. B4e A4e G4e | G4e F#4e F#4q. A4e C5e F#4e | A4e G4e G4q. B4e A4e G4e | G4e F#4e F#4q. A4e C5e F#4e';
const einC = 'G4e G4e F#4s E4s F#4e G4e G4e A4s G4s A4e | B4e B4e C5s B4s C5e D5q Rq';
const einD = 'D5h E5h | C5q C5q B4q B4q | A4q A4q G4e F#4e E4e F#4e | G4e Re A4e Re B4e Re Rq | D5h E5h | D5e C5e C5e C5e C5e B4e B4e B4e | B4e A4e A4e A4e G4e F#4e E4e F#4e | G4h. Rq';

// ---- Mountain King -------------------------------------------------------------------------
const mkA1 = 'A3e^1 B3e^2 C4e^3 D4e^4 E4e^5 C4e^3 E4q^5 | D#4e^4 B3e^2 D#4q^4 D4e^4 Bb3e^2 D4q^4 | A3e^1 B3e^2 C4e^1 D4e^2 E4e^3 C4e^1 E4e^2 A4e^5', mkA = `${mkA1} | G4e^4 E4e^2 C4e^1 E4e^2 G4h^4`;
const mkB1 = 'E4e F#4e G#4e A4e B4e G#4e B4q', mkB = `${mkB1} | C5e G#4e C5q B4e G#4e B4q | ${mkB1} | C5e G#4e C5q B4h`;
const mkEnd = `${mkA1} | E4e C4e E4e C4e A3h`;
const mkChA = 'Am | B7 Bb | Am | C', mkChB = 'E | Am E | E | Am E';

// ---- Toreador ------------------------------------------------------------------------------
const toreador = 'C5h D5q. C5e | A4h A4h | A4q. G4e A4q. Bb4e | A4w | Bb4h G4q. C5e | A4w | F4h D4q. G4e | C4w | G4w | G4q D5q C5q Bb4q | A4q G4q A4q Bb4q | A4w | E4h A4h | A4h G#4q. B4e | E5w~ | E5w | E5q D5e3 E5e3 D5e3 C5q D5q | G4q A4q Bb4h~ | Bb4q A4e3 Bb4e3 A4e3 F4q D5q | C5w';
const torCh = 'F | F | F | F | C7 | F | Dm G7 | C | C7 | C7 | F | F | Am | E7 | A | A | Gm | Gm C7 | C7 F | F';

// ---- Jesu, Joy of Man's Desiring -----------------------------------------------------------
const t3 = s => s.split(' ').map(n => n + 'e3').join(' ');
const jesuEnd = [t3('D5 G5 F#5 G5 D5 B4 G4 A4 B4'), t3('C5 D5 E5 D5 C5 B4 A4 B4 G4'), t3('F#4 G4 A4 D4 F#4 A4 C5 B4 A4'), t3('B4 G4 A4 B4 D5 C5 C5 E5 D5'), t3('D5 G5 F#5 G5 D5 B4 G4 A4 B4'), t3('E4 D5 C5 B4 A4 G4 D4 G4 F#4')].join(' | ');
const jesu = seq(`Re3 ${t3('G4 A4 B4 D5 C5 C5 E5 D5')}`, jesuEnd, t3('G4 B4 D5 G5 D5 B4 G4 B4 D5'),
  `B4h C5q | D5h D5q | C5h B4q | A4q A4q ${t3('A4 C5 B4')} | ${t3('C5 A4 F#4 D4 F#4 A4 C5 B4 A4')} | B4h C5q | D5h B4q | A4e B4s C5s B4q A4q`,
  t3('G4 B4 A4 B4 D5 C5 C5 E5 D5'), jesuEnd, `${t3('G4 B4 D5')} G5h`);
const jesuTail = 'G Em Em | Am G C | D D D7 | G Em C | G Em Em | C A7 D7';
const jesuCh = `G G C | ${jesuTail} | G | G G C | G | D7 D7 G | D | D7 | G G C | G G Em | Am G D7 | G G C | ${jesuTail} | G`;

// ---- Minuet in G ---------------------------------------------------------------------------
const minA1 = 'D5q G4e A4e B4e C5e | D5q G4q G4q | E5q C5e D5e E5e F#5e | G5q G4q G4q | C5q D5e C5e B4e A4e | B4q C5e B4e A4e G4e';
const minR = seq(minA1, 'F#4q G4e A4e B4e G4e | A4h.', minA1, 'A4q B4e A4e G4e F#4e | G4h.');
const minB = 'B5q G5e A5e B5e G5e | A5q D5e E5e F#5e D5e | G5q E5e F#5e G5e D5e | C#5q B4e C#5e A4q | A4e B4e C#5e D5e E5e F#5e | G5q F#5q E5q | F#5q A4q C#5q | D5h. | D5q G4e F#4e G4q | E5q G4e F#4e G4q | D5q C5q B4q | A4e G4e F#4e G4e A4q | D4e E4e F#4e G4e A4e B4e | C5q B4q A4q | B4e D5e G4q F#4q | [B3 D4 G4]h.';
const minLA = '[G3 B3 D4]h A3q | B3h. | C4h. | B3h. | A3h. | G3h. | D4q B3q G3q | D4q D3e C4e B3e A3e | B3h A3q | G3q B3q G3q | C4h. | B3q C4e B3e A3e G3e | A3h F#3q | G3h B3q | C4q D4q D3q | G3h G2q';
const minLB = 'G3h. | F#3h. | E3q G3q E3q | A3h A2q | A3h. | B3q D4q C#4q | D4q F#3q A3q | D4q D3q C4q | B3h B3q | C4h C4q | B3q A3q G3q | D4h Rq | D3h F#3q | E3q G3q F#3q | G3q B2q D3q | G3q D3q G2q';
const minCh = 'G | G | C | G | D7 | G | D | D | G | G | C | G | D7 | G | D7 | G';
const minChB = 'G | D | Em | A | A7 | G Em A7 | D A7 A7 | D | G | C | G | D | D7 | D7 | G D7 D7 | G';

// ---- Canon in D ----------------------------------------------------------------------------
const canonCh4 = 'D A | Bm F#m | G D | G A';
const canon1 = 'F#5h E5h | D5h C#5h | B4h A4h | B4h C#5h', canon2 = 'D5h C#5h | B4h A4h | G4h F#4h | G4h E4h';
const canon12 = '[D5 F#5]h [C#5 E5]h | [B4 D5]h [A4 C#5]h | [G4 B4]h [F#4 A4]h | [G4 B4]h [E4 C#5]h';
const canon3 = 'D4q F#4q A4q G4q | F#4q D4q F#4q E4q | D4q B3q D4q A4q | G4q B4q A4q G4q | F#4q D4q E4q C#5q | D5q F#5q A5q A4q | B4q G4q A4q F#4q | D4q D5q D5q. C#5e';
const canon4 = 'D5e C#5e D5e D4e C#4e A4e E4e F#4e | D4e D5e C#5e B4e C#5e F#5e A5e B5e | G5e F#5e E5e G5e F#5e E5e D5e C#5e | B4e A4e G4e F#4e E4e G4e F#4e E4e';
const canon5 = 'D4e E4e F#4e G4e A4e E4e A4e G4e | F#4e B4e A4e G4e A4e G4e F#4e E4e | D4e B3e B4e C#5e D5e C#5e B4e A4e | G4e F#4e E4e B4e A4e B4e A4e G4e';
const canonBass = 'D3h A2h | B2h F#2h | G2h D2h | G2h A2h';
const canonRoll = 'D3e A3e D3e A3e A2e E3e A2e E3e | B2e F#3e B2e F#3e F#2e C#3e F#2e C#3e | G2e D3e G2e D3e D2e A2e D2e A2e | G2e D3e G2e D3e A2e E3e A2e E3e';

// ---- Moonlight -----------------------------------------------------------------------------
const tri = (a, b, c) => `${a}e3 ${b}e3 ${c}e3`;
const moon = (() => {
  const am = tri('E3', 'A3', 'C4'), e7 = tri('E3', 'B3', 'D4'), dm = tri('F3', 'A3', 'D4'), four = x => rep(x, 4).replaceAll(' | ', ' ');
  const call = '[E3 E4]e3 A3e3 E4e3';
  const intro = [four(am), four(am), `${tri('F3', 'A3', 'C4')} ${tri('F3', 'A3', 'C4')} ${tri('F3', 'Bb3', 'D4')} ${tri('F3', 'Bb3', 'D4')}`, `${tri('E3', 'G#3', 'D4')} ${tri('E3', 'A3', 'C4')} ${tri('E3', 'A3', 'B3')} ${tri('D3', 'G#3', 'B3')}`];
  const song = [`${tri('C3', 'E3', 'A3')} ${am} ${am} ${call}`, `[E3 E4]e3 B3e3 D4e3 ${e7} ${e7} [E3 E4]e3 B3e3 E4e3`, `[E3 E4]e3 A3e3 C4e3 ${am} [F3 F4]e3 A3e3 D4e3 ${dm}`];
  const toC = [`[E3 E4]e3 G3e3 C4e3 ${tri('E3', 'G3', 'C4')} [F3 D4]e3 G3e3 B3e3 [G3 G4]e3 B3e3 D4e3`, `[E3 C4]e3 G3e3 C4e3 ${tri('E3', 'G3', 'C4')} ${tri('E3', 'G3', 'C4')} ${tri('E3', 'G3', 'C4')}`];
  const close = [`[E3 E4]e3 A3e3 C4e3 ${am} [D3 B3]e3 G#3e3 B3e3 ${tri('D3', 'G#3', 'B3')}`, `${tri('C3', 'E3', 'A3')} ${tri('E3', 'A3', 'C4')} ${tri('A3', 'C4', 'E4')} ${tri('C4', 'E4', 'A4')}`, '[C4 E4 A4]w'];
  return seq(...intro, ...song, ...toC, intro[2], intro[3], ...song, ...close);
})();
const moonL = 'A2w | G2w | F2h D2h | E2h E2h | A2w | G#2w | A2h D2h | G2h G2h | C3w | F2h D2h | E2h E2h | A2w | G#2w | A2h D2h | E2h E2h | A2w | [A2 E3]w'.replace('| C3w |', '| C2w |');
const moonCh = 'Am | Am/G | F Bb | E7 Am E7 E7 | Am | E7 | Am Dm | C G7 | C | F Bb | E7 Am E7 E7 | Am | E7 | Am Dm | Am E7 | Am | Am';

// ---- Gymnopedie No. 1 ----------------------------------------------------------------------
const gymR = seq('Rh. | Rh. | Rh. | Rh.', 'Rq F#5q A5q | G5q F#5q C#5q | B4q C#5q D5q | A4h.', 'F#4h.~ | F#4h.~ | F#4h.~ | F#4h.', 'Rq F#5q A5q | G5q F#5q C#5q | B4q C#5q D5q | A4h.',
  'C#5h. | F#5h. | E4h.~ | E4h.~ | E4h. | A4q B4q C5q | E5q D5q B4q | D5q C5q B4q | D5h.~ | D5h D5q | E5q F5q G5q | A5q C5q D5q | E5q D5q B4q | D5h.~ | D5h D5q',
  'G5h. | F#5h. | B4q A4q B4q | C#5q D5q E5q | C#5q D5q E5q | F#4h. | [E4 A4 C5]h. | [F#4 A4 D5]h.');
const gymL = (() => {
  const G = 'G2q [B3 D4 F#4]h^521', D = 'D2q [A3 C#4 F#4]h^531', g = 'G2q [B3 D4]h^21', d = 'D2q [A3 C#4]h^31';
  return seq(G, D, G, D, G, D, G, D, g, d, g, d, G, D, G, D, 'F#2q [A3 C#4 F#4]h | B2q [B3 D4 F#4]h | E2q [G3 B3]h^31 | E2q [B3 D4]h^21 | D2q [F3 A3 D4]h | A2q [A3 C4 E4]h | D2q [G3 B3 E4]h | D2q [G3 B3 E4]h | D2q [E3 A3 D4]h | D2q [F#3 A3 D4]h | D2q [A3 C4 F4]h | D2q [A3 C4 E4]h | D2q [G3 B3 E4]h | D2q [E3 A3 D4]h | D2q [F#3 A3 D4]h',
    'E2q [B3 E4 G4]h | F#2q [A3 C#4 F#4]h | B2q [B3 D4 F#4]h | E2q [C#4 E4 A4]h | E2q [A3 C#4 F#4]h | E2q [A3 D4]q^21 [G3 B3 D4]q | [A2 G3]h. | [D2 A2 D3]h.').replace(/(?<=^|\| )([A-G]#?2q)/g, '$1^5');   // the little finger takes every low note
})();
const gymCh = `${rep('Gmaj7 | Dmaj7', 4)} | ${rep('Gmaj7 | Dmaj7', 4)} | F#m | Bm | Em | Em7 | Dm | Am | Em | Em7 | Am7 | D7 | F | Am | Em7 | Am7 | D7 | Em | F#m | Bm | A | F#m | E7 | Am7 | D`;

// ---- Prelude in C --------------------------------------------------------------------------
const preludeBars = `C4 E4 G4 C5 E5|C4 D4 A4 D5 F5|B3 D4 G4 D5 F5|C4 E4 G4 C5 E5|C4 E4 A4 E5 A5|C4 D4 F#4 A4 D5|B3 D4 G4 D5 G5|B3 C4 E4 G4 C5|A3 C4 E4 G4 C5|D3 A3 D4 F#4 C5|G3 B3 D4 G4 B4|G3 Bb3 E4 G4 C#5|F3 A3 D4 A4 D5|F3 Ab3 D4 F4 B4|E3 G3 C4 G4 C5|E3 F3 A3 C4 F4|D3 F3 A3 C4 F4|G2 D3 G3 B3 F4|C3 E3 G3 C4 E4|C3 G3 Bb3 C4 E4|F2 F3 A3 C4 E4|F#2 C3 A3 C4 Eb4|Ab2 F3 B3 C4 D4|G2 F3 G3 B3 D4|G2 E3 G3 C4 E4|G2 D3 G3 C4 F4|G2 D3 G3 B3 F4|G2 Eb3 A3 C4 F#4|G2 E3 G3 C4 G4|G2 D3 G3 C4 F4|G2 D3 G3 B3 F4|C2 C3 G3 Bb3 E4`.split('|').map(b => b.split(' '));
const preR = ([, , x, y, z]) => rep(`Re ${x}s ${y}s ${z}s ${x}s ${y}s ${z}s`, 2).replace(' | ', ' '), preL = ([a, b]) => rep(`${a}s ${b}s Re Rq`, 2).replace(' | ', ' ');
const preludeCh = 'C | Dm7 | G7 | C | Am | D7 | G | Cmaj7 | Am7 | D7 | G | A7 | Dm | Ddim7 | C | Fmaj7 | Dm7 | G7 | C | C7 | Fmaj7 | F#dim7 | G7 | G7 | C | Gsus4 | G7 | F#dim7 | C | Gsus4 | G7 | C7 | F | G7 | C';

// ---- Turkish March -------------------------------------------------------------------------
const turk = full => {
  const d = (a, b) => full ? `[${a} ${b}]q` : `${b}q`;
  const A = 'C5q Rq D5e C5e B4e C5e | E5q Rq F5e E5e D#5e E5e | B5e A5e G#5e A5e B5e A5e G#5e A5e';
  const turn = `B5q ${d('F#5', 'A5')} ${d('E5', 'G5')} ${d('F#5', 'A5')}`;
  const up = 'B4e A4e G#4e A4e';
  const first = `${A} | C6h A5q C6q | ${turn} | ${turn} | B5q ${d('F#5', 'A5')} ${d('E5', 'G5')} ${d('D#5', 'F#5')}`;
  const b1 = `${d('E5', 'G5')} ${d('E5', 'G5')} A5e G5e F5e E5e`, b2 = `${d('C5', 'E5')} ${d('C5', 'E5')} F5e E5e D5e C5e`;
  const middle = `${b1} | D5h ${d('C5', 'E5')} ${d('D5', 'F5')} | ${b1} | ${full ? '[B4 D5]h' : 'D5h'} ${d('A4', 'C5')} ${d('B4', 'D5')} | ${b2} | B4h ${d('A4', 'C5')} ${d('B4', 'D5')} | ${b2}`;
  const last = `${A} | C6h A5q B5q | C6q B5q A5q G#5q | A5q E5q F5q D5q | C5h B4q. A4e | A4h Rh`;
  return `${up} | ${first} | E5h ${up} | ${first} | E5h ${d('C5', 'E5')} ${d('D5', 'F5')} | ${middle} | ${full ? '[G#4 B4]h' : 'B4h'} ${up} | ${last}`;
};
const turkL = (() => {
  const a = 'A3q [C4 E4]q [C4 E4]q [C4 E4]q', e = 'E3q [B3 E4]q [B3 E4]q [B3 E4]q';
  const first = seq(a, a, 'A3q [C4 E4]q A3q [C4 E4]q', a, e, e, 'E3q [B3 E4]q B2q B2q', 'E3h Rh');
  const mid = 'C3q C4q E3q E4q | G3h Rh | C3q C4q E3q E4q | G3h Rh | A2q A3q C3q C4q | E3h Rh | A2q A3q C3q C4q | E3h Rh';
  return seq('Rh', first, first, mid, a, a, 'A3q [C4 E4]q A3q [C4 E4]q', 'F3q [A3 D#4]q [A3 D#4]q [A3 D#4]q', 'E3q [A3 E4]q D3q [F3 B3]q', 'C3q [E3 A3]q D3q [F3 B3]q', '[E3 A3]q [E3 A3]q [E3 G#3]q [E3 G#3]q', 'A2h Rh');
})();
const turkFirst = 'Am | Am | Am | Am | Em | Em | Em B7 | Em';
const turkCh = `N | ${turkFirst} | ${turkFirst} | C | G | C | G | Am | E | Am | E | Am | Am | Am | F7 | Am Bdim | Am Bdim | Am E | Am`;

// ---- Fur Elise -----------------------------------------------------------------------------
const el1 = 'E5s^5 D#5s^4 E5s^5 B4s^2 D5s^4 C5s^3', el2 = 'A4e^1 Rs C4s^1 E4s^2 A4s^4', el3 = 'B4e^5 Rs E4s^1 G#4s^2 B4s^4', el4 = 'C5e^5 Rs E4s^1 E5s^5 D#5s^4', el7 = 'B4e^5 Rs E4s^1 C5s^4 B4s^3';
const elUp = 'E5s^5 D#5s^4', elBack = `A4e^2 Re ${elUp}`, elOn = 'A4e^2 Rs B4s^1 C5s^2 D5s^3', elEnd = 'A4q^2 Re';
const elA = end => seq(el1, el2, el3, el4, el1, el2, el7, end);
// The end of the middle part is an echo: the two hands pass the same two keys back and forth.
const elB = 'E5e.^4 G4s^1 F5s^5 E5s^4 | D5e.^3 F4s^1 E5s^4 D5s^3 | C5e.^2 E4s^1 D5s^3 C5s^2 | B4e^1 Rs E4s^1 E5s^5 Rs | Rs E5s^1 E6s^5 Rs Rs D#5s^4 | E5e^5 Rs D#5s^4 E5s^5 D#5s^4';
const elAm = 'A2s^5 E3s^2 A3s^1 Rs Re', elE = 'E2s^5 E3s^2 G#3s^1 Rs Re', elAL = `Rq. | ${elAm} | ${elE} | ${elAm} | Rq. | ${elAm} | ${elE} | ${elAm}`;
const elBL = `C3s^5 G3s^2 C4s^1 Rs Re | G2s^5 G3s^2 B3s^1 Rs Re | ${elAm} | E2s^5 E3s^2 E4s^1 Rs Rs <treble> E4s^5 | E5s^1 Rs Rs D#5s^2 E5s^1 Rs | Rs D#5s^2 E5s^1 Rs Re`;
const elACh = 'N | Am | E | Am | N | Am | E | Am', elBCh = 'C | G | Am | E | E | E';
const twice = s => s.replace(/([A-G][#b]?\d|R)(s|e|q)(\.?)/g, (_, n, l, dot) => n + { s: 'e', e: 'q', q: 'h' }[l] + dot);
const elEasyL = 'Rh. | A2h. | E3h. | A2h. | Rh. | A2h. | E3h. | A2h.';

export default [
  {
    id: 'largo-new-world', title: 'Largo from the New World Symphony', composer: 'Anton\u00edn Dvo\u0159\u00e1k', origin: 'Symphony No. 9, 1893', level: 3, key: 'C', time: [4, 4], tempo: 66, tags: ['classical', 'calm', 'favorite'],
    blurb: 'Dvo\u0159\u00e1k wrote this symphony in New York and gave the melody to the English horn, a low cousin of the oboe.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { R: largo, L: hand('bass', largoCh.replace(/Em Am/g, 'Em').replace(/F G/g, 'F')).replaceAll('G2w', 'G3w').replaceAll('E2w', 'E3w').replaceAll('F2w', 'F3w').replaceAll('A2w', 'A3w'), ...W('One long bass note in each bar') },
      medium: { R: largo, L: hand('block', largoCh), level: 3, ...W('With warm held chords') },
      full: { R: harmonise(largo, largoCh, { floor: 60, minDur: 1.5 }), L: hand('rocking', largoCh), level: 4, ...W('Two-note chords over a slow, walking bass') }
    }, chords: largoCh
  },
  {
    id: 'spring-vivaldi', title: 'Spring', composer: 'Antonio Vivaldi', origin: 'The Four Seasons, 1725', level: 4, key: 'G', time: [4, 4], tempo: 104, tags: ['classical'],
    blurb: 'Vivaldi printed poems with The Four Seasons; this opening greets the return of spring.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { pickup: 1, R: spring, L: hand('bass', springCh, 4, 1), ...W('The famous opening over simple bass notes') },
      medium: { pickup: 1, R: spring, L: hand('march', springCh, 4, 1), level: 5, tempo: 120, ...W('With a dancing left hand') }
    }, chords: springCh
  },
  {
    id: 'blue-danube', title: 'The Blue Danube', composer: 'Johann Strauss II', origin: 'Vienna, 1867', level: 4, key: 'C', time: [3, 4], tempo: 132, tags: ['classical', 'dance'],
    blurb: 'Vienna\u2019s favorite waltz, played there every New Year\u2019s Day.',
    versionOrder: ['easy', 'full'],
    versions: {
      easy: { pickup: 1, R: danube(true), L: hand('bass', danubeCh, 3, 1), tempo: 116, ...W('Single notes over one bass note in each bar') },
      full: { pickup: 1, R: danube(false), L: hand('waltz', danubeCh, 3, 1), level: 5, tempo: 144, ...W('With the answering chords and a true waltz bass') }
    }, chords: danubeCh
  },
  {
    id: 'eine-kleine-nachtmusik', title: 'Eine kleine Nachtmusik', composer: 'Wolfgang Amadeus Mozart', origin: 'K. 525, 1787', level: 4, key: 'G', time: [4, 4], tempo: 112, tags: ['classical'],
    blurb: 'The title simply means \u201ca little night music\u201d; it is the opening of a serenade for strings.',
    versionOrder: ['full'],
    versions: {
      full: {
        R: seq(einA, einB, einC, einD),
        L: seq('G3q Re D3e G3q Re D3e | G3e D3e G3e B3e D4q Rq | C4q Re A3e C4q Re A3e | C4e A3e F#3e A3e D3q Rq', 'G3q G3q G3q G3q | A3q A3q A3q A3q | B3q B3q B3q B3q | A3q A3q D3q D3q', 'G3h E3q F#3q | G3q A3q D3q Rq',
          'G2q D3q G2q C3q | D3h G3h | D3h D3h | G3q D3q G2q Rq | G2q D3q G2q C3q | D3h G3h | D3h D3h | G2h. Rq'), ...W('The opening, with both hands in unison at the start')
      }
    }, chords: 'G | G | D7 | D7 | G | D7 | G | D7 | G C | G D | G C | D7 G | D7 | G | G C | D7 G | D7 | G'
  },
  {
    id: 'mountain-king', title: 'In the Hall of the Mountain King', composer: 'Edvard Grieg', origin: 'Peer Gynt, 1875', level: 4, key: 'Am', time: [4, 4], tempo: 108, tags: ['classical', 'fun'],
    blurb: 'Trolls creep up on Peer Gynt: it starts on tiptoe and is meant to get faster and faster.',
    versionOrder: ['easy', 'full'],
    versions: {
      easy: { R: seq(mkA, mkB, mkEnd), L: seq('A2w | B2h Bb2h | A2w | C3w', 'E2w | A2h E2h | E2w | A2h E2h', 'A2w | B2h Bb2h | A2w | A2w'), chords: `${mkChA} | ${mkChB} | Am | B7 Bb | Am | Am`, ...W('The creeping tune over single bass notes') },
      full: {
        R: seq(rep('Rq [C4 E4]q Rq [C4 E4]q | Rq [D#4 F#4]q Rq [D4 F4]q | Rq [C4 E4]q Rq [C4 E4]q | Rq [C4 E4]q Rq [C4 E4]q', 1), octave(seq(mkB, mkA, mkB, mkEnd), 1), '[C5 E5 A5]q Rq Rh | [C5 E5 A5]q Rq Rh'),
        L: seq(octave(mkA, -1).replace(/\^\d/g, ''), hand('march', `${mkChB} | ${mkChA} | ${mkChB} | Am | B7 Bb | Am | Am`), 'A2q Rq Rh | A2q Rq Rh'), level: 5, tempo: 132, ...W('The left hand creeps in first, then the right hand runs away with it')
      }
    }, chords: `${mkChA} | ${mkChB} | ${mkChA} | ${mkChB} | Am | B7 Bb | Am | Am | Am | Am`
  },
  {
    id: 'toreador-song', title: 'Toreador Song', composer: 'Georges Bizet', origin: 'Carmen, 1875', level: 4, key: 'F', time: [4, 4], tempo: 108, tags: ['opera'],
    blurb: 'The bullfighter Escamillo\u2019s chorus from Carmen, an opera that became a triumph only after Bizet\u2019s death.',
    versionOrder: ['full'],
    versions: { full: { R: toreador, L: hand('march', torCh), ...W('The refrain with a strutting left hand') } }, chords: torCh
  },
  {
    id: 'jesu-joy', title: 'Jesu, Joy of Man\u2019s Desiring', composer: 'Johann Sebastian Bach', origin: 'Cantata BWV 147, 1723', level: 5, key: 'G', time: [3, 4], tempo: 72, tags: ['classical', 'calm'],
    blurb: 'Bach wound this stream of triplets around a slow hymn tune, which appears in the middle.',
    versionOrder: ['full'],
    versions: { full: { R: jesu, L: hand('bass', jesuCh, 3), ...W('Flowing triplets over a steady bass') } }, chords: jesuCh
  },
  {
    id: 'minuet-in-g', title: 'Minuet in G', composer: 'Christian Petzold', origin: 'Anna Magdalena Bach\u2019s notebook, 1725', level: 3, key: 'G', time: [3, 4], tempo: 104, tags: ['classical', 'favorite'],
    blurb: 'For two centuries people thought Bach wrote it; it was copied into a notebook he gave his wife.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { R: minR, L: 'G3h. | B3h. | C4h. | B3h. | A3h. | G3h. | D3h. | D3h. | G3h. | B3h. | C4h. | B3h. | A3h. | G3h. | D3h. | G3h.', chords: minCh, tempo: 92, ...W('First half, one bass note in each bar') },
      medium: { R: minR, L: minLA.replace('[G3 B3 D4]h', 'G3h'), chords: minCh, level: 4, ...W('First half with the original left hand') },
      full: { R: seq(minR, minB), L: seq(minLA, minLB), level: 5, tempo: 116, ...W('Both halves, as in the notebook') }
    }, chords: `${minCh} | ${minChB}`
  },
  {
    id: 'canon-in-d', title: 'Canon in D', composer: 'Johann Pachelbel', origin: 'Germany, about 1690', level: 3, key: 'D', time: [4, 4], tempo: 84, tags: ['classical', 'wedding', 'favorite'],
    blurb: 'Eight bass notes repeat from beginning to end while the melody above keeps growing.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { key: 'C', R: shift(seq(canon1, canon2, canon1, canon2, 'D5w'), -1, -2), L: seq(rep('C3h^1 G2h^2 | A2h^1 E2h^4 | F2h^3 C3h^1 | F2h^3 G2h^2', 4), 'C3w^1'), chords: seq(rep('C G | Am Em | F C | F G', 4), 'C'), tempo: 80, ...W('Slow notes, moved to the white keys') },
      medium: { R: seq(canon1, canon12, canon3, canon12, '[F#4 A4 D5]w'), L: seq(rep(canonBass, 5), 'D3w'), chords: seq(rep(canonCh4, 5), 'D'), level: 4, ...W('The first variations over the famous bass') },
      full: { R: seq(canon1, canon12, canon3, canon4, canon5, canon12, '[F#4 A4 D5]w'), L: seq(rep(canonBass, 2), rep(canonRoll, 2), rep(canonBass, 2), canonRoll, 'D3w'), level: 5, tempo: 88, ...W('More variations, with running eighth notes') }
    }, chords: seq(rep(canonCh4, 7), 'D')
  },
  {
    id: 'moonlight-sonata', title: 'Moonlight Sonata (opening)', composer: 'Ludwig van Beethoven', origin: 'Op. 27 No. 2, 1801', level: 5, key: 'Am', time: [4, 4], tempo: 52, tags: ['classical', 'calm'],
    blurb: 'Beethoven called it \u201calmost a fantasia\u201d; the moonlight came later, from a poet who heard a lake at night in it.',
    versionOrder: ['full'],
    versions: { full: { R: moon, L: moonL, ...W('The opening in {A} minor, with a short ending. Hold the top notes, or use the pedal') } }, chords: moonCh
  },
  {
    id: 'gymnopedie-1', title: 'Gymnop\u00e9die No. 1', composer: 'Erik Satie', origin: 'Paris, 1888', level: 5, key: 'D', time: [3, 4], tempo: 72, tags: ['classical', 'calm'],
    blurb: 'Satie marked it \u201cslow and mournful\u201d and left more silence in it than most composers dared.',
    versionOrder: ['full'],
    versions: { full: { R: gymR, L: gymL, ...W('The first half, nearly as written') } }, chords: gymCh
  },
  {
    id: 'prelude-in-c', title: 'Prelude in C', composer: 'Johann Sebastian Bach', origin: 'The Well-Tempered Clavier, 1722', level: 4, key: 'C', time: [4, 4], tempo: 60, tags: ['classical', 'calm'],
    blurb: 'There is no melody at all here, only one broken chord melting into the next.',
    versionOrder: ['easy', 'full'],
    versions: {
      easy: { R: seq(...preludeBars.slice(0, 19).map(preR)), L: seq(...preludeBars.slice(0, 19).map(preL)), chords: preludeCh.split(' | ').slice(0, 19).join(' | '), tempo: 48, ...W('The first nineteen bars, which end at rest on {C}') },
      full: {
        R: seq(...preludeBars.map(preR), 'Re F3s A3s C4s F4s C4s A3s C4s A3s F3s A3s F3s D3s F3s D3s', 'Re G4s B4s D5s F5s D5s B4s D5s B4s G4s B4s D4s F4s E4s D4s', '[E4 G4 C5]w'),
        L: seq(...preludeBars.map(preL), 'C2s C3s Re Rq Rh', 'C2s B2s Re Rq Rh', '[C2 C3]w'), level: 5, ...W('The whole prelude')
      }
    }, chords: preludeCh
  },
  {
    id: 'turkish-march', title: 'Turkish March', composer: 'Wolfgang Amadeus Mozart', origin: 'Sonata K. 331, about 1783', level: 5, key: 'Am', time: [4, 4], tempo: 132, tags: ['classical', 'fun'],
    blurb: 'Mozart imitates the drums and cymbals of Turkish military bands, which were all the rage in Vienna.',
    versionOrder: ['easy', 'full'],
    versions: {
      easy: { pickup: 2, R: turk(false), L: hand('bass', turkCh.replace('F7', 'F').replace(/Bdim/g, 'E'), 4, 2), chords: turkCh, tempo: 104, ...W('The running tune over single bass notes') },
      full: { pickup: 2, R: turk(true), L: turkL, level: 6, ...W('With Mozart\u2019s left hand') }
    }, chords: turkCh
  },
  {
    id: 'fur-elise', title: 'F\u00fcr Elise', composer: 'Ludwig van Beethoven', origin: 'WoO 59, 1810', level: 3, key: 'Am', time: [3, 8], tempo: 60, tags: ['classical', 'favorite'],
    blurb: 'It was published only forty years after Beethoven\u2019s death, and nobody is certain who Elise was.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { time: [3, 4], pickup: 1, tempo: 104, R: twice(`${elUp} | ${elA(elBack)} | ${elA(elEnd)}`), L: `Rq | ${elEasyL} | ${elEasyL}`, chords: `N | ${elACh} | ${elACh}`, ...W('The famous theme in eighth notes over single bass notes') },
      medium: { time: [3, 4], pickup: 1, tempo: 116, R: twice(`${elUp} | ${elA(elBack)} | ${elA(elEnd)}`), L: twice(`Re | ${elAL} | ${elAL}`), chords: `N | ${elACh} | ${elACh}`, level: 4, ...W('The theme with its rolling left hand') },
      full: {
        pickup: 1, R: seq(elUp, elA(elBack), elA(elOn), elB, elA(elOn), elB, elA(elEnd)),
        L: seq('Re', elAL, elAL, elBL, `<bass> ${elAL}`, elBL, `<bass> ${elAL}`.replace(/A2s\^5 E3s\^2 A3s\^1 Rs Re$/, '[A2 E3]q Re')),
        chords: `N | ${elACh} | ${elACh} | ${elBCh} | ${elACh} | ${elBCh} | ${elACh}`, level: 6, tempo: 63, ...W('The whole first section, almost exactly as Beethoven wrote it')
      }
    }, chords: `N | ${elACh} | ${elACh}`
  }
];
