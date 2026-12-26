// First songs: one hand, shared hands, and simple hands-together versions.
import { seq, rep, hand, octave, harmonise } from './build.js';

const W = t => ({ about: t });

// ---- Ode to Joy (Beethoven, 9th symphony) --------------------------------------------------
const ode1 = 'E4q E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q';
const odeA = `${ode1} | E4q. D4e D4h`, odeZ = `${ode1} | D4q. C4e C4h`;
const odeB = 'D4q D4q E4q C4q | D4q E4e F4e E4q C4q | D4q E4e F4e E4q D4q';
const odeFull = seq(odeA, odeZ, `${odeB} | C4q D4q G3q E4q~`, 'E4q E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | D4q. C4e C4h');
const odeChords = 'C | G | C | C G | C | G | C | G C | G | G C | G C | D7 G | C | G | C | G C';

// ---- Twinkle -------------------------------------------------------------------------------
const twA = 'C4q C4q G4q G4q | A4q A4q G4h | F4q F4q E4q E4q | D4q D4q C4h';
const twB = 'G4q G4q F4q F4q | E4q E4q D4h';
const tw = seq(twA, twB, twB, twA);
// The hand moves down one key for the third bar. Every repeated key keeps its finger.
const twEasy = tw.replaceAll(twA, 'C4q^1 C4q^1 G4q^4 G4q^4 | A4q^5 A4q^5 G4h^4 | F4q^4 F4q^4 E4q^3 E4q^3 | D4q^2 D4q^2 C4h^1');
const twCh = 'C | F C | F C | G C | C F | C G | C F | C G | C | F C | F C | G C';

// ---- Jingle Bells --------------------------------------------------------------------------
const jingleEasy = seq('E4q E4q E4h | E4q E4q E4h | E4q G4q C4q D4q | E4w | F4q F4q F4q F4q | F4q E4q E4q E4q | E4q D4q D4q E4q | D4h G4h',
  'E4q E4q E4h | E4q E4q E4h | E4q G4q C4q D4q | E4w | F4q F4q F4q F4q | F4q E4q E4q E4q | G4q G4q F4q D4q | C4w');
const jbA = 'E4q E4q E4h | E4q E4q E4h | E4q G4q C4q. D4e | E4w | F4q F4q F4q. F4e | F4q E4q E4q E4e E4e';
const jbChorus = seq(jbA, 'E4q D4q D4q E4q | D4h G4h', jbA, 'G4q G4q F4q D4q | C4w');
const jbCh = 'C | C | C | C | F | C | D7 | G | C | C | C | C | F | C | G7 | C';
const jgA = 'B4q B4q B4h | B4q B4q B4h | B4q D5q G4q. A4e | B4w | C5q C5q C5q. C5e | C5q B4q B4q B4e B4e';
const jgVerse = seq('D4q B4q A4q G4q | D4h. D4e D4e | D4q B4q A4q G4q | E4w | E4q C5q B4q A4q | F#4w | D5q D5q C5q A4q | B4w',
  'D4q B4q A4q G4q | D4w | D4q B4q A4q G4q | E4h. E4q | E4q C5q B4q A4q | D5q D5q D5q D5q | E5q D5q C5q A4q | G4h D5h');
const jgFull = seq(jgVerse, jgA, 'B4q A4q A4q B4q | A4h D5h', jgA, 'D5q D5q C5q A4q | G4w');
const jgCh = 'G | G | G | C | C Am | D | D7 | G | G | G | G | C | C Am | D | D7 | G | G | G | G | G | C | G | A7 | D | G | G | G | G | C | G | D7 | G';

// ---- When the Saints -----------------------------------------------------------------------
const saints = 'C4q E4q F4q | G4w | Rq C4q E4q F4q | G4w | Rq C4q E4q F4q | G4h E4h | C4h E4h | D4w | Rq E4q E4q D4q | C4h. C4q | E4h G4q G4q | F4w | Rq E4q E4q F4q | G4h E4h | C4h D4h | C4w';
const saintsCh = 'N | C | C | C | C | C | C | G | G7 | C | C7 | F | F | C | C G | C';

// ---- Mary ----------------------------------------------------------------------------------
const mary = 'E4q D4q C4q D4q | E4q E4q E4h | D4q D4q D4h | E4q G4q G4h | E4q D4q C4q D4q | E4q E4q E4q E4q | D4q D4q E4q D4q | C4w';
const row = 'C4q. C4q. | C4q D4e E4q. | E4q D4e E4q F4e | G4h.^5 | C5e C5e C5e G4e G4e G4e | E4e E4e E4e C4e C4e C4e | G4q F4e E4q D4e | C4h.';
const rhody = 'E4h E4q D4q | C4h C4h | D4h D4h | F4q E4q D4q C4q | G4h G4q F4q | E4h E4h | D4q C4q D4q E4q | C4w';
const lightlyA = 'G4q E4q E4h | F4q D4q D4h', lightly = seq(lightlyA, 'C4q D4q E4q F4q | G4q G4q G4h', lightlyA, 'C4q E4q G4q G4q | C4w',
  'D4q D4q D4q D4q | D4q E4q F4h | E4q E4q E4q E4q | E4q F4q G4h', lightlyA, 'C4q E4q G4q G4q | C4w');
const london = 'G4q.^4 A4e G4q F4q | E4q^2 F4q G4h | D4q E4q F4h | E4q F4q G4h | G4q. A4e G4q F4q | E4q^2 F4q G4h | D4h G4h | E4q C4h.';
const buns = 'E4q D4q C4h | E4q D4q C4h | C4e C4e C4e C4e D4e D4e D4e D4e | E4q D4q C4h';
const frere = 'C4q D4q E4q C4q | C4q D4q E4q C4q | E4q F4q G4h | E4q F4q G4h | G4e A4e G4e F4e E4q C4q | G4e A4e G4e F4e E4q C4q';
const skipA = 'E4h C4h | E4q E4e E4e G4h | D4h Rh | D4q D4e D4e F4h | E4h C4h | E4q E4e E4e G4h | D4q E4e F4e E4q D4q | C4h C4h';
const susV = 'B4q D5q D5q. E5e | D5q B4q G4q A4q | B4q B4q A4q G4q | A4h. G4e A4e | B4q D5q D5q. E5e | D5q B4q G4q A4q | B4q B4q A4q A4q';
const susanna = `G4e A4e | ${susV} | G4h. G4e A4e | ${susV} | G4h Rh | C5h C5h | E5q E5h E5q | D5q D5q B4q G4q | A4h. G4e A4e | B4q D5q D5q. E5e | D5q B4q G4q A4q | B4q B4q A4q A4q | G4h Rh`;
const susCh = 'N | G | G | G | D | G | G | G D7 | G | G | G | G | D | G | G | G D7 | G | C | C | G | D7 | G | G | G D7 | G';

// ---- Goodnight, Ladies ---------------------------------------------------------------------
const ladiesR = 'E4h C4h | Rh C4h | E4h C4h | D4h D4h | E4h C4h | F4h F4q F4q | E4q E4q D4q D4q | C4w | Rw | Rw | Rw | Rw | E4q D4q C4q D4q | E4q E4q E4h | D4q D4q E4q D4q | C4w';
const ladiesL = 'Rw | G3h^1 Rh | Rw | Rw | Rw | Rw | Rw | Rw | E3q^3 D3q^4 C3q^5 D3q^4 | E3q^3 E3q^3 E3h^3 | D3q^4 D3q^4 D3h^4 | E3q^3 G3q^1 G3h^1 | Rw | Rw | Rw | Rw';

// ---- Yankee Doodle -------------------------------------------------------------------------
const yankee = 'G4q^2 G4q^2 A4q^3 B4q^4 | G4q^2 B4q^4 A4q^3 D4q^1 | G4q^3 G4q^3 A4q^4 B4q^5 | G4h^3 F#4h^2 | G4q^1 G4q^1 A4q^2 B4q^3 | C5q^4 B4q^3 A4q^2 G4q^1 | F#4q^3 D4q^1 E4q^2 F#4q^3 | G4h^4 G4h^4';
const yankeeB = 'E4q.^3 F#4e^4 E4q^3 D4q^2 | E4q^3 F#4q^4 G4h^5 | D4q.^3 E4e^4 D4q^3 C4q^2 | B3h^1 D4h^2 | E4q.^3 F#4e^4 E4q^3 D4q^2 | E4q^3 F#4q^4 G4q^5 E4q^2 | D4q^1 G4q^4 F#4q^3 A4q^5 | G4h^4 G4h^4';
const yankeeCh = 'G | G D7 | G | G D7 | G | C | D7 | G', yankeeBCh = 'C | C G | G | G | C | C | G D7 | G';

// ---- Clementine ----------------------------------------------------------------------------
const clem = 'F4q^2 C4q^1 A4e^4 A4e^4 | A4q^4 F4q^2 F4e^2 A4e^4 | C5q^5 C5q^5 Bb4e^4 A4e^3 | G4h^2 G4e^2 A4e^3 | Bb4q^4 Bb4q^4 A4e^3 G4e^2 | A4q^3 F4q^1 F4e^1 A4e^3 | G4q^2 C4q^1 E4e^2 G4e^3';
const clemCh = 'F | F | F | C7 | C7 | F | C7 | F', clemAll = `F4e^2 F4e^2 | ${clem} | F4h^2 F4e^2 F4e^2 | ${clem} | F4h^2 Rq`;

export default [
  {
    id: 'hot-cross-buns', title: 'Hot Cross Buns', composer: 'Traditional', origin: 'England', level: 1, key: 'C', time: [4, 4], tempo: 72, tags: ['first', 'nursery'],
    blurb: 'An old street cry of English bakers, built from just three notes.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { R: 'E4h D4h | C4w | E4h D4h | C4w | C4q C4q C4q C4q | D4q D4q D4q D4q | E4h D4h | C4w', chords: 'C G | C | C G | C | C | G | C G | C', ...W('Right hand, three notes') },
      medium: { L: 'E3h^3 D3h^4 | C3w^5 | E3h^3 D3h^4 | C3w^5 | C3q^5 C3q^5 C3q^5 C3q^5 | D3q^4 D3q^4 D3q^4 D3q^4 | E3h^3 D3h^4 | C3w^5', chords: 'C G | C | C G | C | C | G | C G | C', ...W('Left hand, three notes') },
      full: { R: seq(buns, buns), L: rep('C3q G3q C3h | C3q G3q C3h | C3h G3h | C3q G3q C3h', 2), tempo: 84, level: 2, ...W('Both hands, in its real rhythm') }
    },
    chords: 'C G C C | C G C C | C G | C G C C | C G C C | C G C C | C G | C G C C'
  },
  {
    id: 'au-clair-de-la-lune', title: 'Au clair de la lune', composer: 'Traditional', origin: 'France', level: 1, key: 'C', time: [4, 4], tempo: 84, tags: ['first', 'folk'],
    blurb: 'A French song from the 1700s about knocking on a neighbor\u2019s door by moonlight to borrow a pen.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { R: rep('C4q C4q C4q D4q | E4h D4h | C4q E4q D4q D4q | C4w', 2), chords: 'C | C G | C G | C | C | C G | C G | C', ...W('Right hand, the opening on three notes') },
      medium: {
        R: seq(rep('C4q C4q C4q D4q | E4h D4h | C4q E4q D4q D4q | C4w', 2), 'D4q D4q D4q D4q | Rw | D4q C4q Rh | Rw', 'C4q C4q C4q D4q | E4h D4h | C4q E4q D4q D4q | C4w'),
        L: seq(rep('C3w | C3h G3h | C3h G3h | C3w', 2), 'G3w | A3h A3h | Rh B3q A3q | G3w', 'C3w | C3h G3h | C3h G3h | C3w'), level: 2, ...W('The whole tune, shared by both hands')
      }
    },
    chords: 'C | C G | C G | C | C | C G | C G | C | G | D7 | G D7 | G | C | C G | C G | C'
  },
  {
    id: 'goodnight-ladies', title: 'Goodnight, Ladies', composer: 'Traditional', origin: 'United States, 1800s', level: 1, key: 'C', time: [4, 4], tempo: 88, tags: ['first', 'folk'],
    blurb: 'A farewell song that glee clubs loved to close with. Its second half shares a tune with Mary Had a Little Lamb.',
    versionOrder: ['easy'],
    versions: { easy: { R: ladiesR, L: ladiesL, ...W('One melody, passed from hand to hand') } },
    chords: 'C | C | C | G | C | F | C G | C | C | C | G | C | C | C | G | C'
  },
  {
    id: 'mary-had-a-little-lamb', title: 'Mary Had a Little Lamb', composer: 'Traditional', origin: 'United States', level: 1, key: 'C', time: [4, 4], tempo: 88, tags: ['first', 'nursery'],
    blurb: 'Thomas Edison spoke the words of this rhyme into his new phonograph in 1877.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { R: mary, ...W('Right hand only') },
      medium: { R: mary, L: 'C3w | C3w | G3w | C3w | C3w | C3w | G3w | C3w', ...W('Long bass notes under the tune') }
    },
    chords: 'C | C | G | C | C | C | G | C'
  },
  {
    id: 'lightly-row', title: 'Lightly Row', composer: 'Traditional', origin: 'Germany', level: 1, key: 'C', time: [4, 4], tempo: 92, tags: ['first', 'folk'],
    blurb: 'In Germany children know this tune as H\u00e4nschen klein, the story of a boy who sets out into the world.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { R: lightly, ...W('Right hand, five fingers on five keys') },
      medium: { R: lightly, L: 'C3h E3h | G3h F3h | C3h E3h | G3h E3h | C3h E3h | G3h F3h | E3h G3h | C3w | G3h F3h | G3h F3h | C3h E3h | C3h E3h | C3h E3h | G3h F3h | E3h G3h | C3w', level: 2, ...W('Both hands moving together') }
    },
    chords: 'C | G7 | C | C | C | G7 | C G | C | G7 | G7 | C | C | C | G7 | C G | C'
  },
  {
    id: 'go-tell-aunt-rhody', title: 'Go Tell Aunt Rhody', composer: 'Traditional', origin: 'United States', level: 1, key: 'C', time: [4, 4], tempo: 88, tags: ['first', 'folk'],
    blurb: 'A gentle American folk song whose melody grew out of an 18th-century opera tune by Jean-Jacques Rousseau.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { R: rhody, chords: 'C | C | G | G7 | C | C | G | C', ...W('Right hand only') },
      medium: {
        R: 'E4h E4q D4q | C4h C4h | Rw | Rw | G4h G4q F4q | E4h E4h | Rw | Rw | Rw | Rw | D4h D4h | F4q E4q D4q C4q | Rw | Rw | D4q C4q D4q E4q | C4w',
        L: 'Rw | Rw | D3h^4 D3h^4 | F3q^2 E3q^3 D3q^4 C3q^5 | Rw | Rw | D3q^4 C3q^5 D3q^4 E3q^3 | C3w^5 | E3h^3 E3q^3 D3q^4 | C3h^5 C3h^5 | Rw | Rw | G3h^1 G3q^1 F3q^2 | E3h^3 E3h^3 | Rw | Rw', ...W('The hands take turns, two bars each')
      }
    },
    chords: 'C | C | G | G7 | C | C | G | C | C | C | G | G7 | C | C | G | C'
  },
  {
    id: 'ode-to-joy', title: 'Ode to Joy', composer: 'Ludwig van Beethoven', origin: 'Symphony No. 9, 1824', level: 1, key: 'C', time: [4, 4], tempo: 96, tags: ['classical', 'favorite'],
    blurb: 'Beethoven could no longer hear when he finished the symphony that ends with this melody; today it is the anthem of Europe.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { R: seq(ode1, 'E4h D4h', ode1, 'D4h C4h', 'D4q D4q E4q C4q | D4q E4q E4q C4q | D4q E4q E4q D4q | C4q D4q G4h', ode1, 'D4h C4h'), ...W('Right hand, one position, plain rhythm') },
      medium: {
        R: seq(odeA, odeZ, `${odeB} | C4q D4q Rh`, odeZ),
        L: 'C3w | G3w | C3w | G3w | C3w | G3w | C3h E3h | G3h C3h | G3w | G3h C3h | G3h C3h | Rh G3h | C3w | G3w | C3h E3h | G3h C3h', level: 2, ...W('Beethoven\u2019s dotted rhythm with long bass notes')
      },
      full: { key: 'C', R: octave(odeFull, 1), L: hand('alberti', odeChords), tempo: 108, level: 4, ...W('An octave higher, with flowing broken chords') }
    },
    chords: odeChords
  },
  {
    id: 'twinkle-twinkle', title: 'Twinkle, Twinkle, Little Star', composer: 'Traditional', origin: 'France, 1761', level: 1, key: 'C', time: [4, 4], tempo: 92, tags: ['nursery', 'favorite'],
    blurb: 'The tune is the French song Ah! vous dirai-je, maman; Mozart wrote twelve piano variations on it.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { R: twEasy, ...W('Right hand only') },
      medium: { R: twEasy, L: 'C3h C3h | F3h E3h | D3h C3h | G3h C3h | E3h D3h | C3h G3h | E3h D3h | C3h G3h | C3h C3h | F3h E3h | D3h C3h | G3h C3h', level: 2, chords: 'C | F C | G C | G C | C G | C G | C G | C G | C | F C | G C | G C', ...W('A second tune in the left hand') },
      full: { R: octave(harmonise(tw, twCh, { floor: 60 }), 1), L: hand('alberti', twCh), tempo: 100, level: 4, ...W('Two-note chords over a classical left-hand pattern') }
    },
    chords: twCh
  },
  {
    id: 'jingle-bells', title: 'Jingle Bells', composer: 'James Lord Pierpont', origin: 'United States, 1857', level: 1, key: 'C', time: [4, 4], tempo: 100, tags: ['winter', 'favorite'],
    blurb: 'Published in 1857 as One Horse Open Sleigh. The words never mention Christmas at all.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { R: jingleEasy, ...W('The chorus on five keys, plain rhythm') },
      medium: { R: jbChorus, L: hand('block', jbCh), level: 3, tempo: 112, ...W('The chorus in its real rhythm, with chords') },
      full: { key: 'G', R: jgFull, L: hand('march', jgCh), chords: jgCh, level: 4, tempo: 132, ...W('Verse and chorus with a bouncing left hand') }
    },
    chords: jbCh
  },
  {
    id: 'when-the-saints', title: 'When the Saints Go Marching In', composer: 'Traditional', origin: 'United States', level: 2, key: 'C', time: [4, 4], tempo: 112, tags: ['gospel', 'jazz', 'favorite'],
    blurb: 'A gospel hymn that New Orleans brass bands made famous around the world.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { pickup: 3, R: saints, ...W('Right hand, five fingers on five keys') },
      medium: { pickup: 3, R: saints, L: hand('block', saintsCh, 4, 3), level: 3, tempo: 120, ...W('With held chords') },
      full: {
        pickup: 3, R: seq(harmonise(octave(saints, 1), saintsCh, { pickup: 3, floor: 64, minDur: 2 }), 'Rq C5q E5q F5q', ...octave(saints, 1).split(' | ').slice(1, 15), 'C5w'),
        L: seq(hand('march', saintsCh, 4, 3), 'C3w', hand('march', saintsCh, 4, 3).split(' | ').slice(1, 15).join(' | '), 'C3w'),
        chords: `${saintsCh} | C | ${saintsCh.slice(4)}`, level: 4, tempo: 144, ...W('Twice through, with a marching left hand')
      }
    },
    chords: saintsCh
  },
  {
    id: 'frere-jacques', title: 'Fr\u00e8re Jacques', composer: 'Traditional', origin: 'France', level: 2, key: 'C', time: [4, 4], tempo: 96, tags: ['round', 'nursery'],
    blurb: 'A round about a monk who has overslept and should be ringing the morning bells.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { R: seq(frere, rep('C4q Rq C4h', 2)), L: seq(rep('Rw', 6), rep('Rq G3q Rh', 2)), chords: 'C | C | C | C | C | C | C G C C | C G C C', ...W('Right hand, with one low note for the left') },
      medium: { R: seq(octave(frere, 1), rep('C5q G4q C5h', 2), 'C5w | Rw'), L: seq('Rw | Rw', octave(frere, -1), 'C3q^1 G2q^4 C3h^1 | C3q^1 G2q^4 C3h^1'), level: 4, ...W('As a round: the left hand answers two bars later') }
    },
    chords: 'C | C | C | C | C | C | C | C | C G C C | C G C C'
  },
  {
    id: 'london-bridge', title: 'London Bridge', composer: 'Traditional', origin: 'England', level: 2, key: 'C', time: [4, 4], tempo: 100, tags: ['nursery'],
    blurb: 'London\u2019s medieval bridge really did lose arches more than once, and this rhyme has outlived it by centuries.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { R: london, ...W('Right hand, with a dotted rhythm') },
      medium: { R: london, L: 'C3h E3h | C3h E3h | G3h F3h | E3h C3h | C3h E3h | C3h E3h | G3h F3h | E3q C3h.', ...W('With a walking left hand') }
    },
    chords: 'C | C | G7 | C | C | C | G7 | C'
  },
  {
    id: 'skip-to-my-lou', title: 'Skip to My Lou', composer: 'Traditional', origin: 'United States', level: 2, key: 'C', time: [4, 4], tempo: 104, tags: ['folk', 'dance'],
    blurb: 'A partner-swapping dance song from the American frontier; \u201clou\u201d comes from a Scots word for sweetheart.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { R: skipA, L: 'Rw | Rw | Rh B3h | Rw | Rw | Rw | Rw | Rw', ...W('Eighth notes, with one note for the left thumb') },
      medium: { R: skipA.replace('D4h Rh', 'D4h B3h'), L: 'C3h G3h | C3h G3h | G2h D3h | G2h D3h | C3h G3h | C3h G3h | G2h D3h | C3h C3h', level: 3, tempo: 116, ...W('With a rocking bass') }
    },
    chords: 'C | C | G7 | G7 | C | C | G7 | C'
  },
  {
    id: 'row-your-boat', title: 'Row, Row, Row Your Boat', composer: 'Traditional', origin: 'United States', level: 2, key: 'C', time: [6, 8], tempo: 90, tags: ['round', 'nursery'],
    blurb: 'First printed in the United States in 1852, and one of the best-known rounds in English.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { R: seq(row, row), ...W('Right hand, in rolling 6/8') },
      medium: { R: seq(row, row), L: rep(hand('sway', 'C | C | C | C | C | C | G G | C', 3), 2), level: 3, ...W('With a swaying left hand') }
    },
    chords: 'C | C | C | C | C | C | G7 | C | C | C | C | C | C | C | G7 | C'
  },
  {
    id: 'yankee-doodle', title: 'Yankee Doodle', composer: 'Traditional', origin: 'United States, 1700s', level: 3, key: 'G', time: [4, 4], tempo: 104, tags: ['folk', 'march'],
    blurb: 'British soldiers sang it to mock the American colonists, who liked it so much that they kept it.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { R: yankee, L: hand('bass', yankeeCh), chords: yankeeCh, ...W('The verse in {G}, over single bass notes') },
      medium: { R: seq(yankee, yankeeB), L: hand('march', `${yankeeCh} | ${yankeeBCh}`), level: 4, tempo: 120, ...W('Verse and chorus with a marching left hand') }
    },
    chords: `${yankeeCh} | ${yankeeBCh}`
  },
  {
    id: 'clementine', title: 'Oh My Darling, Clementine', composer: 'Percy Montrose', origin: 'United States, 1884', level: 3, key: 'F', time: [3, 4], tempo: 96, tags: ['folk', 'ballad'],
    blurb: 'A mock-tragic ballad from the days of the California gold rush, about a miner and his daughter.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { pickup: 1, R: clemAll, L: hand('block', `N | ${clemCh} | ${clemCh}`.replaceAll('C7', 'C'), 3, 1), ...W('Verse and chorus with just two chords') },
      medium: { pickup: 1, R: clemAll.replace(/([A-G]b?4)e(\^\d) ([A-G]b?4)e/g, '$1e.$2 $3s'), L: hand('waltz', `N | ${clemCh} | ${clemCh}`, 3, 1), tempo: 108, ...W('Its real rhythm over a waltz bass') }
    },
    chords: `N | ${clemCh} | ${clemCh}`
  },
  {
    id: 'oh-susanna', title: 'Oh! Susanna', composer: 'Stephen Foster', origin: 'United States, 1848', level: 3, key: 'G', time: [4, 4], tempo: 112, tags: ['folk'],
    blurb: 'Stephen Foster was in his early twenties when this song spread across America with the gold rush.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { pickup: 1, R: susanna, L: hand('bass', susCh.replaceAll('D7', 'D'), 4, 1), ...W('{G} position with single bass notes') },
      medium: { pickup: 1, R: susanna, L: hand('march', susCh, 4, 1), level: 4, tempo: 132, ...W('With a bouncing left hand') }
    },
    chords: susCh
  }
];
