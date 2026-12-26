// Ear exercises. same-note: one note is played, find it on the keyboard.
// higher-lower: two notes, say which way it moved. melody: hear it, then play it back.
const ear = (kind, prefix, prompt) => (level, notes, text = prompt) => ({ level, kind, prompt: text, notes, prefix });
const same = ear('same-note', 'ear-note'), move = ear('higher-lower', 'ear-move', 'Is the second note higher or lower than the first?'), tune = ear('melody', 'ear-tune');
const three = 'Listen, then find the note. It is {C4}, {D4} or {E4}.', five = 'Listen, then find the note between {C4} and {G4}.', left = 'Listen, then find the low note between {C3} and {G3}.', wide = 'Listen, then find the note between {C4} and {C5}. All of them are white keys.', black = 'Listen, then find the note between {F4} and {C5}. It may be a black key.';
const from = (n, extra = '') => `Listen, then play it back. It starts on {${n}}.${extra}`;

const list = [
  same(1, 'C4h', three), same(1, 'E4h', three), same(1, 'D4h', three), same(1, 'G4h', five), same(1, 'E4h', five), same(2, 'F4h', five), same(2, 'C3h', left), same(2, 'G3h', left), same(2, 'E3h', left),
  same(3, 'A4h', wide), same(3, 'C5h', wide), same(3, 'B4h', wide), same(4, 'F#4h', black), same(4, 'Bb4h', black),
  move(1, 'C4h C5h'), move(1, 'G4h C4h'), move(1, 'C4h G4h'), move(1, 'A4h D4h'), move(2, 'E4h G4h'), move(2, 'C4h D4h'), move(2, 'F4h E4h'), move(3, 'G3h A3h'), move(3, 'C5h B4h'), move(4, 'G4h F#4h'), move(4, 'A4h Bb4h'),
  tune(1, 'C4q D4q E4h', from('C4')), tune(1, 'E4q D4q C4h', from('E4')), tune(1, 'C4q E4q C4h', from('C4')), tune(1, 'E4q E4q D4q C4q', from('E4')),
  tune(2, 'C4q D4q E4q F4q G4h', from('C4')), tune(2, 'G4q E4q C4h', from('G4', ' Listen for the skips.')), tune(2, 'E4q G4q F4q D4q C4h', from('E4')), tune(2, 'C4q G4q E4q C4q', from('C4', ' The first jump is a big one.')),
  tune(3, 'C4q D4e E4e F4q G4q', from('C4', ' Two notes are quick.')), tune(3, 'G4q. A4e G4q E4q', from('G4')), tune(3, 'G3q C4q E4q C4q', from('G3')), tune(3, 'C5q B4q A4q G4h', from('C5')),
  tune(4, 'A4q B4q C5q G#4q A4h', from('A4', ' One of the notes is a black key.')), tune(4, 'G4q B4q D5q C5e B4e A4h', from('G4')), tune(4, 'F4q A4q C5q Bb4e A4e G4q F4h', from('F4', ' One of the notes is a black key.')),
  tune(5, 'E5q D5e C5e B4q G4q A4q C5h', from('E5'))
];
const count = {};
export const earExercises = list.map(({ prefix, ...x }) => ({ id: `${prefix}-${count[prefix] = (count[prefix] ?? 0) + 1}`, ...x }));
