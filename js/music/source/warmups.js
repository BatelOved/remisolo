// Warm-ups, scales and finger exercises. All patterns are written for this app.
import { seq, rep, octave, shift } from './build.js';
const up = 'C4 D4 E4 F4 G4 A4 B4 C5'.split(' '), e = (s, l = 'e') => s.split(' ').map(n => n + l).join(' ');
const five = 'C4 D4 E4 F4 | G4 F4 E4 D4', both = (r, extra = {}) => ({ R: r, L: octave(r, -1), ...extra });
const q = s => s.split(' ').map(t => t === '|' ? t : t + 'q').join(' ');
const ee = s => s.split(' ').map(t => t === '|' ? t : t + 'e').join(' ');
// One-octave scales with standard fingering. Fingers are written out because that is the point of the exercise.
const scale = (notes, rf, lf, low) => {
  const line = (oct, f) => {
    const n = notes.map(x => x.replace(/\d/, d => Number(d) + oct)), all = [...n, ...n.slice(0, -1).reverse()], fs = [...f, ...f.slice(0, -1).reverse()];
    const t = all.map((x, i) => `${x}${i === all.length - 1 ? 'h' : 'q'}^${fs[i]}`);
    return `${t.slice(0, 4).join(' ')} | ${t.slice(4, 8).join(' ')} | ${t.slice(8, 12).join(' ')} | ${t.slice(12).join(' ')}`;
  };
  return { R: line(0, rf), L: line(low, lf) };
};
const RF = [1, 2, 3, 1, 2, 3, 4, 5], LF = [5, 4, 3, 2, 1, 3, 2, 1], F4 = [1, 2, 3, 4, 1, 2, 3, 4];
const cMaj = 'C4 D4 E4 F4 G4 A4 B4 C5'.split(' '), gMaj = 'G4 A4 B4 C5 D5 E5 F#5 G5'.split(' '), fMaj = 'F4 G4 A4 Bb4 C5 D5 E5 F5'.split(' '), aMin = 'A4 B4 C5 D5 E5 F5 G5 A5'.split(' ');
const scaleSet = (notes, rf = RF, low = -1) => {
  const s = scale(notes, rf, LF, low);
  return { easy: { R: s.R, about: 'Right hand only' }, medium: { L: s.L, about: 'Left hand only' }, full: { ...s, about: 'Both hands' } };
};
const contrary = {
  R: 'C4q^1 D4q^2 E4q^3 F4q^1 | G4q^2 A4q^3 B4q^4 C5q^5 | B4q^4 A4q^3 G4q^2 F4q^1 | E4q^3 D4q^2 C4h^1',
  L: 'C3q^1 B2q^2 A2q^3 G2q^1 | F2q^2 E2q^3 D2q^4 C2q^5 | D2q^4 E2q^3 F2q^2 G2q^1 | A2q^3 B2q^2 C3h^1'
};
const step = (n, from = 0) => up.slice(from, from + n);
const climb = pattern => { // repeats a finger shape from each white key, climbing one step at a time
  const keys = 'C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5'.split(' ');
  const bar = i => pattern.map(p => keys[i + p] + 'e').join(' ');
  return [0, 1, 2, 3, 4, 3, 2, 1].map(bar).join(' | ') + ' | C4w';
};
const versions = (easy, medium, full) => ({ versionOrder: ['easy', medium && 'medium', full && 'full'].filter(Boolean), versions: { easy, ...(medium && { medium }), ...(full && { full }) } });
const w = (id, title, level, why, v, more = {}) => ({ id, title, composer: 'Exercise', origin: 'Remisolo', level, why, blurb: why, key: 'C', time: [4, 4], tempo: 80, tags: ['warmup'], chords: null, versionOrder: Object.keys(v), versions: v, ...more });

export default [
  w('wu-five-steps', 'Five steps', 1, 'Each finger presses its own key and gets ready for the next one.',
    { easy: { R: seq(q('C4 D4 E4 F4'), q('G4 F4 E4 D4'), q('C4 D4 E4 F4'), q('G4 F4 E4 D4'), 'C4w'), about: 'Right hand' }, medium: { L: seq(q('C3 D3 E3 F3'), q('G3 F3 E3 D3'), q('C3 D3 E3 F3'), q('G3 F3 E3 D3'), 'C3w'), about: 'Left hand' }, full: { ...both(seq(q('C4 D4 E4 F4'), q('G4 F4 E4 D4'), q('C4 D4 E4 F4'), q('G4 F4 E4 D4'), 'C4w')), about: 'Both hands' } }),
  w('wu-slow-skips', 'Skips', 1, 'Playing every other key teaches your fingers the distance they meet in most melodies.',
    { easy: { R: seq(q('C4 E4 D4 F4'), q('E4 G4 F4 D4'), q('C4 E4 G4 E4'), 'C4w'), about: 'Right hand' }, medium: { L: seq(q('C3 E3 D3 F3'), q('E3 G3 F3 D3'), q('C3 E3 G3 E3'), 'C3w'), about: 'Left hand' } }),
  w('wu-mirror', 'Mirror hands', 2, 'Both thumbs start together and the same fingers move outward, which is the easiest way to begin with two hands.',
    { easy: { R: seq(q('C4 D4 E4 F4'), q('G4 F4 E4 D4'), q('C4 E4 D4 F4'), q('E4 G4 F4 D4'), 'C4w'), L: seq(q('G3 F3 E3 D3'), q('C3 D3 E3 F3'), q('G3 E3 F3 D3'), q('E3 C3 D3 F3'), 'G3w'), about: 'Both hands, moving apart and back' } }),
  w('wu-parallel', 'Side by side', 2, 'The hands move the same way with different fingers, so your ears have to lead.',
    { easy: { ...both(seq(q('C4 D4 E4 F4'), q('G4 F4 E4 D4'), q('C4 E4 D4 F4'), q('E4 G4 F4 D4'), 'C4w')), about: 'Both hands' } }),
  w('wu-weak-fingers', 'Fingers four and five', 2, 'The ring and little fingers are the shy ones; a short daily visit makes them steady.',
    { easy: { R: seq(q('E4 F4 G4 F4'), q('E4 G4 F4 G4'), q('E4 F4 E4 F4'), 'G4w'), about: 'Right hand' }, medium: { L: seq(q('E3 D3 C3 D3'), q('E3 C3 D3 C3'), q('E3 D3 E3 D3'), 'C3w'), about: 'Left hand' } }),
  w('wu-eighth-runs', 'Smooth runs', 3, 'Even eighth notes make fast passages sound calm.',
    { easy: { R: seq(ee('C4 D4 E4 F4 G4 F4 E4 D4'), ee('C4 D4 E4 F4 G4 F4 E4 D4'), ee('C4 E4 D4 F4 E4 G4 F4 D4'), 'C4w'), about: 'Right hand' }, full: { ...both(seq(ee('C4 D4 E4 F4 G4 F4 E4 D4'), ee('C4 D4 E4 F4 G4 F4 E4 D4'), ee('C4 E4 D4 F4 E4 G4 F4 D4'), 'C4w')), about: 'Both hands' } }),
  w('wu-two-against-one', 'One hand twice as fast', 3, 'Your hands learn to keep their own pace while sharing one beat.',
    { easy: { R: seq(ee('C4 D4 E4 F4 G4 F4 E4 D4'), ee('C4 D4 E4 F4 G4 F4 E4 D4'), 'C4q D4q E4q F4q | G4q F4q E4q D4q | C4w'), L: seq('C3q D3q E3q F3q | G3q F3q E3q D3q', ee('C3 D3 E3 F3 G3 F3 E3 D3'), ee('C3 D3 E3 F3 G3 F3 E3 D3'), 'C3w'), about: 'The hands swap roles halfway' } }),
  w('wu-hold-and-play', 'Hold and play', 3, 'One hand rests on a long note while the other moves, exactly what most songs ask for.',
    { easy: { R: seq('C4q D4q E4q F4q | G4q F4q E4q D4q', 'G4w | E4w', 'C4q E4q D4q F4q | E4q G4q F4q D4q', 'C4w'), L: seq('C3w | G3w', 'C3q D3q E3q F3q | G3q F3q E3q D3q', 'C3h E3h | G3h F3h', 'C3w'), about: 'Both hands' } }),
  w('wu-c-scale', '{C} major scale', 3, 'Passing the thumb under the hand lets you travel beyond five notes.', scaleSet(cMaj)),
  w('wu-contrary-scale', '{C} major, moving apart', 3, 'Both hands use the same finger at the same moment, so the crossings happen together.', { easy: { ...contrary, about: 'Both hands from the middle outward' } }),
  w('wu-g-scale', '{G} major scale', 4, 'The same fingers as {C} major with one new black key, {F#}.', scaleSet(gMaj), { key: 'G' }),
  w('wu-f-scale', '{F} major scale', 4, 'The right hand crosses after finger four here, because the fourth note is a black key.', scaleSet(fMaj, F4), { key: 'F' }),
  w('wu-a-minor-scale', '{A} minor scale', 4, 'All white keys, like {C} major, but starting on {A} gives it a darker colour.', scaleSet(aMin, RF, -1), { key: 'Am' }),
  w('wu-broken-chords', 'Broken chords', 4, 'Three notes, one after another, are the engine of countless accompaniments.',
    { easy: { R: 'C4q E4q G4q E4q | C4q F4q A4q F4q | B3q D4q G4q D4q | C4q E4q G4q E4q | C4w', about: 'Right hand' }, medium: { L: 'C3q E3q G3q E3q | C3q F3q A3q F3q | B2q D3q G3q D3q | C3q E3q G3q E3q | C3w', about: 'Left hand' }, full: { L: 'C3e G3e E3e G3e C3e G3e E3e G3e | C3e A3e F3e A3e C3e A3e F3e A3e | B2e G3e D3e G3e B2e G3e D3e G3e | C3e G3e E3e G3e C3e G3e E3e G3e | C3w', R: 'E4w | F4w | G4w | G4w | E4w', about: 'Left hand flowing under long notes' } }, { chords: 'C | F | G | C | C' }),
  w('wu-climbing', 'Climbing pattern', 4, 'One small shape moves up the keyboard step by step and gives every finger the same work.',
    { easy: { R: climb([0, 2, 1, 3, 2, 4, 3, 1]), about: 'Right hand' }, medium: { L: octave(climb([0, 2, 1, 3, 2, 4, 3, 1]), -1), about: 'Left hand' }, full: { ...both(climb([0, 2, 1, 3, 2, 4, 3, 1])), about: 'Both hands' } }),
  w('wu-chord-changes', 'Changing chords', 4, 'Moving between three shapes without looking frees your eyes for the music.',
    { easy: { L: '[C3 E3 G3]h Rh | [C3 F3 A3]h Rh | [C3 E3 G3]h Rh | [B2 F3 G3]h Rh | [C3 E3 G3]w', about: 'Left hand, with time to move' }, medium: { L: '[C3 E3 G3]h [C3 F3 A3]h | [C3 E3 G3]h [B2 F3 G3]h | [C3 E3 G3]h [C3 F3 A3]h | [B2 F3 G3]h [C3 E3 G3]h', about: 'Left hand, without a pause', chords: 'C F | C G7 | C F | G7 C' } }, { chords: 'C | F | C | G7 | C' }),
  w('wu-loud-soft', 'Loud and soft', 2, 'The same five notes first strong, then gentle: touch is what turns keys into music.',
    { easy: { R: seq(q('C4 D4 E4 F4'), 'G4w', q('G4 F4 E4 D4'), 'C4w', q('C4 D4 E4 F4'), 'G4w', q('G4 F4 E4 D4'), 'C4w'), about: 'Bars 1 to 4 loud, bars 5 to 8 soft' } })
];
