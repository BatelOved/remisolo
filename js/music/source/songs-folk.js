// Folk songs, hymns and celebrations for two hands.
import { seq, rep, hand, octave, shift, harmonise } from './build.js';
const W = t => ({ about: t });

// ---- Drunken Sailor ------------------------------------------------------------------------
const sailor = 'A4q A4e A4e A4q A4e A4e | A4q D4q F4q A4q | G4q G4e G4e G4q G4e G4e | G4q C4q E4q G4q | A4q^1 A4e A4e A4q A4e A4e | A4q B4q C5q D5q | C5q A4q G4q E4q | D4h D4h | A4h A4q. A4e | A4q D4q F4q A4q | G4h G4q. G4e | G4q C4q E4q G4q | A4h^1 A4q. A4e | A4q B4q C5q D5q | C5q A4q G4q E4q | D4h D4h';
const sailorCh = 'Dm | Dm | C | C | Dm | Dm | C | Dm | Dm | Dm | C | C | Dm | Dm | C | Dm';

// ---- Red River Valley ----------------------------------------------------------------------
const river = 'A4q A4e A4e A4q G4e A4e | G4q F4q C4q F4q | A4q F4e A4e C5q Bb4e A4e | G4h C5q Bb4q | A4q A4e G4e F4q G4e A4e | C5q Bb4q D4q D4q | C4q E4e F4e G4e A4e G4q';
const riverCh = 'F | F | F | C7 | F | Bb | C7 | F';

// ---- O Christmas Tree ----------------------------------------------------------------------
const treeA = 'F4e F4e F4q G4q | A4e A4e A4q. A4e | G4e A4e Bb4q E4q';
const tree = `C4q | ${treeA} | G4q F4q C4q | ${treeA} | G4q F4q. C5e | C5e A4e D5q. C5e | C5e Bb4e Bb4q. Bb4e | Bb4e G4e C5q. Bb4e | Bb4e A4e A4q C4q | ${treeA} | G4q F4q Rq`;
const treeCh = 'N | F F C | F | Gm C7 C7 | C F F | F F C | F | Gm C7 C7 | C F F | F | Gm | C7 | F | F F C | F | Gm C7 C7 | C F F';

// ---- Amazing Grace -------------------------------------------------------------------------
const grace = 'G3q | C4h E4e C4e | E4h D4q | C4h A3q | G3h G3q | C4h E4e C4e | E4h D4q | G4h.~ | G4h E4e G4e | G4h E4e C4e | E4h D4q | C4h A3q | G3h G3q | C4h E4e C4e | E4h D4q | C4h.~ | C4h Rq';
const graceCh = 'N | C | C | F | C | C | C C G | G | G7 | C | C | F | C | C | C C G | C | C';
const graceG = shift(grace, 4, 7), graceGCh = 'N | G | G | C | G | G | G G D | D | D7 | G | G | C | G | G | G G D | G | G';

// ---- Happy Birthday ------------------------------------------------------------------------
const bday = 'D4q C4q F4q | E4h C4e C4e | D4q C4q G4q | F4h C4e C4e | C5q A4q F4q | E4q D4q Bb4e Bb4e | A4q F4q G4q';
const bdayEnd = 'C5q^5 A4q^3 F4q^1 | E4q^2 D4q^1 Bb4e^4 Bb4e^4 | A4q^3 F4q^1 G4q^2 | F4h^1 Rq', bdayPlay = `${bday.split(' | ').slice(0, 4).join(' | ')} | ${bdayEnd}`;
const dot = s => s.replaceAll('C4e C4e', 'C4e. C4s').replace('Bb4e^4 Bb4e^4', 'Bb4e.^4 Bb4s^4');
const bdayDot = bday.replaceAll('C4e C4e', 'C4e. C4s').replace('Bb4e Bb4e', 'Bb4e. Bb4s');
const bdayCh = 'N | F | C7 | C7 | F | F | Bb | F F C7 | F';

// ---- Silent Night --------------------------------------------------------------------------
const calm = 'G4q. A4e G4q | E4h.';
const silentA = seq(calm, calm, 'D5h D5q | B4h. | C5h C5q | G4h.', 'A4h A4q | C5q. B4e A4q', calm, 'A4h A4q | C5q. B4e A4q', calm);
const silent = seq(silentA, 'D5h D5q | F5q. D5e B4q | C5h. | E5h. | C5q G4q E4q | G4q. F4e D4q | C4h.~ | C4h.');
const silentCh = 'C | C | C | C | G7 | G7 | C | C | F | F | C | C | F | F | C | C | G7 | G7 | C | C | C | G7 | C | C';

// ---- Brahms Lullaby ------------------------------------------------------------------------
const lull = 'E4e E4e | G4q. E4e E4q | G4h E4e G4e | C5q B4q. A4e | A4q G4q D4e E4e | F4q D4q D4e E4e | F4h D4e F4e | B4e A4e G4q B4q | C5h C4e C4e | C5h A4e F4e | G4h E4e C4e | F4q G4q A4q | G4h C4e C4e | C5h A4e F4e | G4h E4e C4e | F4q E4q D4q | C4h Rq';
const lullCh = 'N | C | C | C | C | G7 | G7 | G7 | C | F | C | G7 | C | F | C | G7 | C';

// ---- Auld Lang Syne ------------------------------------------------------------------------
const auldA = 'F4q. F4e F4q A4q | G4q. F4e G4q A4q | F4q. F4e A4q C5q | D5h. D5q | C5q. A4e A4q F4q | G4q. F4e G4q A4q | F4q. D4e D4q C4q';
const auldB = 'C5q. A4e A4q F4q | G4q. F4e G4q D5q | C5q. A4e A4q C5q | D5h. D5q | C5q. A4e A4q F4q | G4q. F4e G4q A4q | F4q. D4e D4q C4q';
const auld = `C4q | ${auldA} | F4h. D5q | ${auldB} | F4h Rh`;
const auldCh = 'N | F | C7 | F | Bb | F | C7 | Bb C7 | F | F | C7 | F | Bb | F | C7 | Bb C7 | F';

// ---- Joy to the World ----------------------------------------------------------------------
const joy = 'C5h B4q. A4e | G4h. F4q | E4h D4h | C4h. G4q | A4h. A4q | B4h. B4q | C5h. C5q | C5q B4q A4q G4q | G4q. F4e E4q C5q | C5q B4q A4q G4q | G4q. F4e E4q E4q | E4q E4q E4q E4e F4e | G4h. F4e E4e | D4q D4q D4q D4e E4e | F4h. E4e D4e | C4q C5h A4q | G4q. F4e E4q F4q | E4h D4h | C4w';
const joyCh = 'C G | C | C G | C | F | G | C | C | C | C | C | C | C | G7 | G7 | C F | C | C G | C';

// ---- Greensleeves --------------------------------------------------------------------------
const gs = dotted => {
  const p = (a, b, c) => dotted ? `${a}e. ${b}s ${c}e` : `${a}e ${b}e ${c}e`;
  const end = `${p('C5', 'B4', 'A4')} ${p('G#4', 'F#4', 'G#4')} | A4q.`;
  const a = `C5q D5e ${p('E5', 'F5', 'E5')} | D5q B4e ${p('G4', 'A4', 'B4')}`;
  const c = `G5q. ${p('G5', 'F#5', 'E5')} | D5q B4e ${p('G4', 'A4', 'B4')}`;
  return `A4e | ${a} | C5q A4e ${p('A4', 'G#4', 'A4')} | B4q G#4e E4q A4e | ${a} | ${end} A4q Re | ${c} | C5q A4e ${p('A4', 'G#4', 'A4')} | B4q G#4e E4q. | ${c} | ${end} A4q Re`;
};
const gsCh = 'N | Am | G | Am | E | Am | G | Am E | Am | C | G | Am | E | C | G | Am E | Am';

// ---- Londonderry Air -----------------------------------------------------------------------
const derry = 'B3q C4q D4q | E4h. D4q | E4q A4q G4q E4q | D4q C4q A3h | Rq C4q E4q F4q | G4h. A4q | G4q E4q C4q E4q | D4w | Rq B3q C4q D4q | E4h. D4q | E4q A4q G4q E4q | D4q C4q A3h | Rq B3q C4q D4q | E4h. F4q | E4q D4q C4q D4q | C4w | Rq G4q A4q B4q | C5h. B4q | B4q A4q G4q A4q | G4q E4q C4h | Rq G4q A4q B4q | C5h. B4q | B4q A4q G4q E4q | D4w | Rq G4q G4q G4q | E5h. D5q | D5q C5q A4q C5q | G4q E4q C4h | Rq B3q C4q D4q | E4q A4q G4q E4q | D4q C4q A3q B3q | C4w';
const derryCh = 'N | C | C7 | F | F | C | Am | G | G7 | C | C7 | F | G7 | C | G | C | G7 | C | F | C | G7 | C | F | G | G7 | C | F | C | G7 | C | F G7 | C';

// ---- Santa Lucia ---------------------------------------------------------------------------
const luciaA = 'G4q G4q. C5e | C5e B4e B4h | F4q F4q. A4e | A4e G4e G4h | E4q A4q G4q | G4e F#4e F4h | F4q E4q D4q';
const luciaB = 'E5q D5q C5q | B4e A4e D5h | D5q C5q A4q | F#4e G4e C5h | E5e C5e C5e G4e G4e E4e | F4e D5e D5h';
const lucia = seq(luciaA, 'A4q G4h', luciaA, 'A4q G4h', luciaB, 'D5q A4q. B4e | D5q C5h', luciaB, 'D5q A4q. B4e | C5h.');
const luciaCh = 'C | G7 | G7 | C | C | G7 | G7 | C | C | G7 | G7 | C | C | G7 | G7 | C | C | Dm | F | C | C | G7 | G7 | C | C | Dm | F | C | C | G7 | G7 | C';

// ---- Go Down, Moses ------------------------------------------------------------------------
const moses = 'C5q^5 C5q^5 B4q^4 B4q^4 | C5q^5 C5q^5 A4h^3 | E4q^1 E4q^1 G#4q.^3 G#4e^3', mosesCh = 'N | Am E | Am | E | Am | Am E | Am | E | Am';

export default [
  {
    id: 'drunken-sailor', title: 'Drunken Sailor', composer: 'Traditional', origin: 'Sea shanty', level: 3, key: 'Dm', time: [4, 4], tempo: 116, tags: ['shanty', 'folk'],
    blurb: 'A working song from the age of sail, sung to keep the crew hauling in time.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { R: sailor, L: hand('fifth', sailorCh), ...W('Open fifths in the left hand') },
      medium: { R: sailor, L: hand('march', sailorCh), level: 4, tempo: 138, ...W('Full speed, with a rolling bass') }
    }, chords: sailorCh
  },
  {
    id: 'go-down-moses', title: 'Go Down, Moses', composer: 'Traditional', origin: 'African American spiritual, 1800s', level: 2, key: 'Am', time: [4, 4], tempo: 76, tags: ['spiritual', 'calm'],
    blurb: 'Enslaved people in the American South sang this story of Moses as a song about their own freedom.',
    versionOrder: ['easy'],
    versions: { easy: { pickup: 1, R: `E4q^1 | ${moses} | A4h.^4 E4q^1 | ${moses} | A4h.^4 Rq`, L: hand('bass', mosesCh, 4, 1).replaceAll('E2w', 'E3w').replaceAll('A2h E2h', 'A2h^5 E3h^1'), ...W('The verse over quiet bass notes') } },
    chords: mosesCh
  },
  {
    id: 'red-river-valley', title: 'Red River Valley', composer: 'Traditional', origin: 'North America', level: 3, key: 'F', time: [4, 4], tempo: 92, tags: ['folk', 'ballad'],
    blurb: 'A farewell song known across Canada and the American West since the 1800s.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { pickup: 2, R: `C4q F4q | ${river} | F4w`, L: hand('bass', `N | ${riverCh}`, 4, 2), chords: `N | ${riverCh}`, ...W('{F} position with single bass notes') },
      medium: { pickup: 2, R: `C4q F4q | ${river} | F4h C4q F4q | ${river} | F4w`, L: hand('rocking', `N | ${riverCh}`, 4, 2) + ' | ' + hand('broken', riverCh.replace(/F$/, 'F')), level: 4, ...W('Two verses, the second with broken chords') }
    }, chords: `N | ${riverCh} | ${riverCh}`
  },
  {
    id: 'o-christmas-tree', title: 'O Christmas Tree', composer: 'Traditional', origin: 'Germany', level: 3, key: 'F', time: [3, 4], tempo: 88, tags: ['winter'],
    blurb: 'The German original, O Tannenbaum, praises a fir tree for staying green through the winter.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { pickup: 1, R: tree, L: hand('high', treeCh.replace(/F F C(?=[ |])/g, 'F').replace(/Gm C7 C7/g, 'C7').replace(/C F F/g, 'F'), 3, 1), chords: treeCh.replace(/F F C(?=[ |])/g, 'F').replace(/Gm C7 C7/g, 'C7').replace(/C F F/g, 'F'), ...W('{F} position with one bass note in each bar') },
      medium: { pickup: 1, R: harmonise(tree, treeCh, { time: [3, 4], pickup: 1, floor: 60, flats: true }), L: hand('waltz', treeCh, 3, 1), level: 4, ...W('With two-note chords') }
    }, chords: treeCh
  },
  {
    id: 'amazing-grace', title: 'Amazing Grace', composer: 'Traditional', origin: 'United States, 1829', level: 2, key: 'C', time: [3, 4], tempo: 76, tags: ['hymn', 'favorite'],
    blurb: 'John Newton, once captain of slave ships, wrote the words; the melody, New Britain, was printed in 1829.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: {
        pickup: 1,
        R: 'Rq | C4h E4e C4e | E4h D4q | C4h Rq | Rh. | C4h E4e C4e | E4h D4q | G4h.~ | G4h E4e G4e | G4h E4e C4e | E4h D4q | C4h Rq | Rh. | C4h E4e C4e | E4h D4q | C4h.~ | C4h Rq',
        L: 'G3q | Rh. | Rh. | Rh A3q | G3h G3q | Rh. | Rh. | Rh. | Rh. | Rh. | Rh. | Rh A3q | G3h G3q | Rh. | Rh. | Rh. | Rh.', ...W('One melody shared between two hands')
      },
      medium: { pickup: 1, key: 'G', R: graceG, L: hand('fifth', graceGCh.replaceAll('G G D', 'G').replace('D7', 'D'), 3, 1), chords: graceGCh.replaceAll('G G D', 'G'), level: 3, ...W('In {G}, over open fifths') },
      full: { pickup: 1, key: 'G', R: harmonise(graceG, graceGCh, { time: [3, 4], pickup: 1, floor: 62, minDur: 2 }), L: hand('waltz', graceGCh, 3, 1), chords: graceGCh, level: 4, tempo: 84, ...W('With chords in both hands') }
    }, chords: graceCh
  },
  {
    id: 'happy-birthday', title: 'Happy Birthday', composer: 'Patty and Mildred Hill', origin: 'United States, 1893', level: 2, key: 'F', time: [3, 4], tempo: 96, tags: ['celebration', 'favorite'],
    blurb: 'Two sisters from Kentucky wrote the tune as Good Morning to All, a greeting song for a kindergarten class.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { pickup: 1, R: `C4e C4e | ${bdayPlay}`, ...W('Right hand only') },
      medium: { pickup: 1, R: `C4e. C4s | ${dot(bdayPlay)}`, L: hand('waltz', bdayCh, 3, 1), level: 3, tempo: 104, ...W('With a waltz bass') },
      full: {
        pickup: 1, R: `C4e. C4s | ${dot(bdayPlay).replace('F4h^1 Rq', 'F4h^1 C5e. C5s')} | ${harmonise(octave(`${bdayDot} | F4h Rq`, 1), bdayCh.slice(4), { time: [3, 4], floor: 65, flats: true })}`,
        L: hand('waltz', `${bdayCh} | ${bdayCh.slice(4)}`, 3, 1), chords: `${bdayCh} | ${bdayCh.slice(4)}`, level: 4, tempo: 112, ...W('Twice, the second time grander and higher')
      }
    }, chords: bdayCh
  },
  {
    id: 'silent-night', title: 'Silent Night', composer: 'Franz Xaver Gruber', origin: 'Austria, 1818', level: 3, key: 'C', time: [3, 4], tempo: 84, tags: ['winter', 'favorite'],
    blurb: 'First sung with a guitar in a village church near Salzburg on Christmas Eve 1818.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { R: silent, L: hand('high', silentCh.replaceAll('F | F', 'F | F').replaceAll('G7', 'G'), 3), ...W('Long bass notes under the melody') },
      medium: { R: silent, L: hand('waltz', silentCh, 3), level: 3, ...W('With a gentle waltz bass') },
      full: { R: harmonise(silent, silentCh, { time: [3, 4], floor: 62 }), L: seq(hand('rolling', silentCh.split(' | ').slice(0, 22).join(' | '), 3).replaceAll('F2e C3e F3e C3e F3e C3e', 'C3e F3e A3e F3e A3e F3e'), 'C3e G3e C3e G3e C3e G3e | C3h.'), level: 5, ...W('Rolling left hand and two-note chords') }
    }, chords: silentCh
  },
  {
    id: 'brahms-lullaby', title: 'Lullaby', composer: 'Johannes Brahms', origin: 'Op. 49 No. 4, 1868', level: 3, key: 'C', time: [3, 4], tempo: 76, tags: ['classical', 'calm', 'favorite'],
    blurb: 'Brahms wrote it for a friend, Bertha Faber, when her second son was born.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { pickup: 1, R: lull, L: hand('high', lullCh.replaceAll('G7', 'G'), 3, 1), ...W('One long bass note in each bar') },
      medium: { pickup: 1, R: lull, L: hand('waltz', lullCh, 3, 1), level: 3, ...W('With a rocking accompaniment') },
      full: { pickup: 1, R: harmonise(lull, lullCh, { time: [3, 4], pickup: 1, floor: 60 }), L: seq(hand('N', 'N', 3, 1), 'C3q G3q E3q | C3q G3q E3q | C3q G3q E3q | C3q G3q E3q | G2q F3q D3q | G2q F3q D3q | G2q F3q D3q | C3q G3q E3q | F2q C3q A2q | C3q G3q E3q | G2q F3q D3q | C3q G3q E3q | F2q C3q A2q | C3q G3q E3q | G2q F3q D3q | C3h Rq'), level: 4, ...W('Two-note chords over a cradle rhythm') }
    }, chords: lullCh
  },
  {
    id: 'auld-lang-syne', title: 'Auld Lang Syne', composer: 'Traditional', origin: 'Scotland', level: 3, key: 'F', time: [4, 4], tempo: 92, tags: ['folk', 'celebration', 'favorite'],
    blurb: 'Robert Burns sent the words to a publisher in 1788; the title means \u201clong, long ago\u201d.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { pickup: 1, R: auld, L: hand('bass', auldCh.replace(/Bb C7/g, 'Bb'), 4, 1), chords: auldCh, ...W('One long bass note in each bar') },
      medium: { pickup: 1, R: auld, L: hand('block', auldCh, 4, 1), ...W('With held chords') },
      full: { pickup: 1, R: harmonise(auld, auldCh, { pickup: 1, floor: 60, flats: true }), L: hand('march', auldCh, 4, 1), level: 4, tempo: 104, ...W('Two-note chords and a stepping bass') }
    }, chords: auldCh
  },
  {
    id: 'joy-to-the-world', title: 'Joy to the World', composer: 'Lowell Mason, after Handel', origin: 'United States, 1839', level: 3, key: 'C', time: [4, 4], tempo: 112, tags: ['winter', 'hymn'],
    blurb: 'It opens with nothing more than a scale of {C}, walking all the way down.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { R: joy, L: hand('high', joyCh), ...W('A falling scale over long bass notes') },
      medium: { R: harmonise(joy, joyCh, { floor: 60, minDur: 1.5 }), L: hand('march', joyCh), level: 4, tempo: 120, ...W('With fuller chords') }
    }, chords: joyCh
  },
  {
    id: 'greensleeves', title: 'Greensleeves', composer: 'Traditional', origin: 'England, 1500s', level: 3, key: 'Am', time: [6, 8], tempo: 84, tags: ['folk', 'favorite'],
    blurb: 'Already famous in Shakespeare\u2019s day: he mentions it in The Merry Wives of Windsor.',
    versionOrder: ['easy', 'medium', 'full'],
    versions: {
      easy: { pickup: 1, R: gs(false), L: hand('high', gsCh, 3, 0.5).replaceAll('A3', 'A2').replaceAll('E3h.', 'E3h.'), ...W('Even eighths over long bass notes') },
      medium: { pickup: 1, R: gs(true), L: hand('sway', gsCh.replace(/\b(Am|G|E|C)\b(?= \|)|\b(Am)$/g, '$&'), 3, 0.5), level: 4, ...W('The lilting dotted rhythm with a swaying bass') },
      full: { pickup: 1, R: harmonise(gs(true), gsCh, { time: [6, 8], pickup: 1, floor: 65, minDur: 1.5 }), L: hand('jig', gsCh, 3, 0.5), level: 5, tempo: 90, ...W('With rising broken chords') }
    }, chords: gsCh
  },
  {
    id: 'londonderry-air', title: 'Londonderry Air', composer: 'Traditional', origin: 'Ireland, printed 1855', level: 4, key: 'C', time: [4, 4], tempo: 76, tags: ['folk', 'calm'],
    blurb: 'Many people know this Irish melody as Danny Boy, but the tune was in print long before those words.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { pickup: 3, R: derry, L: hand('bass', derryCh, 4, 3), ...W('A long melody over single bass notes') },
      medium: { pickup: 3, R: harmonise(derry, derryCh, { pickup: 3, floor: 64, minDur: 3 }), L: hand('rocking', derryCh, 4, 3), level: 5, ...W('With a moving bass') }
    }, chords: derryCh
  },
  {
    id: 'santa-lucia', title: 'Santa Lucia', composer: 'Traditional', origin: 'Naples', level: 3, key: 'C', time: [3, 4], tempo: 108, tags: ['folk'],
    blurb: 'A Neapolitan boatman invites you out onto the bay in the cool of the evening.',
    versionOrder: ['easy', 'medium'],
    versions: {
      easy: { R: lucia, L: hand('bass', luciaCh, 3), ...W('One bass note in each bar') },
      medium: { R: lucia, L: hand('waltz', luciaCh, 3), level: 4, tempo: 120, ...W('With a waltz bass') }
    }, chords: luciaCh
  }
];
