// The learning path. Note names in text are written {C4} so the app can show Do or C.
// done is the line shown when the lesson is finished. newRhythms and a step's time are used by the app and by tools/check-music.mjs to keep the order honest.
import { midiOf } from '../core/notation.js';

const n = names => names ? names.split(' ').map(midiOf) : [];
const explain = (title, text, picture, highlight) => ({ type: 'explain', title, text, ...(picture && { picture }), ...(highlight && { highlight: n(highlight) }) });
const tied = (...a) => ({ ...explain(...a), music: { R: 'G4h.~ | G4h E4q' }, time: [3, 4] });
const find = (names, count) => ({ type: 'find', notes: n(names), count });
const read = (names, count, clef = 'treble') => ({ type: 'read', notes: n(names), count, clef });
const rhythm = (pattern, tempo, time = [4, 4]) => ({ type: 'rhythm', pattern, tempo, time });
const play = (title, phrase, tempo = 72, time = [4, 4]) => ({ type: 'play', title, phrase, time, tempo });
// tempoPct: suggested speed for a first performance. old() is a song from an earlier lesson, played again for pleasure.
const song = (songId, versionId = 'easy', tempoPct) => ({ type: 'song', songId, versionId, ...(tempoPct && { tempoPct }) });
const old = (songId, versionId = 'easy') => ({ ...song(songId, versionId), review: true });
const tip = text => ({ type: 'tip', text });

// Fuer Elise in 3/8, with the same fingers as the song.
const eliseA = 'E5s^5 D#5s^4 E5s^5 B4s^2 D5s^4 C5s^3 | A4e^1 Rs C4s^1 E4s^2 A4s^4';
const eliseR = `${eliseA} | B4e^5 Rs E4s^1 G#4s^2 B4s^4 | C5e^5 Rs E4s^1 E5s^5 D#5s^4 | ${eliseA} | B4e^5 Rs E4s^1 C5s^4 B4s^3`;
const eliseAm = 'A2s^5 E3s^2 A3s^1 Rs Re', eliseE = 'E2s^5 E3s^2 G#3s^1 Rs Re';
const middleR = ['E5e.^4 G4s^1 F5s^5 E5s^4', 'D5e.^3 F4s^1 E5s^4 D5s^3', 'C5e.^2 E4s^1 D5s^3 C5s^2', 'B4e^1 Rs E4s^1 E5s^5 Rs', 'Rs E5s^1 E6s^5 Rs Rs D#5s^4', 'E5e^5 Rs D#5s^4 E5s^5 D#5s^4'];
const middleL = ['C3s^5 G3s^2 C4s^1 Rs Re', 'G2s^5 G3s^2 B3s^1 Rs Re', eliseAm, 'E2s^5 E3s^2 E4s^1 Rs Rs <treble> E4s^5', 'E5s^1 Rs Rs D#5s^2 E5s^1 Rs', 'Rs D#5s^2 E5s^1 Rs Re'];

const course = [
  {
    id: 'first-sounds', title: 'First sounds', summary: 'Sit well, find your way on the keyboard and play your first songs with the right hand.',
    lessons: [
      {
        id: 'l01', title: 'Finding {C4}', goal: 'Play your first song with three notes.', done: 'You played your first song with three notes.', newNotes: 'C4 D4 E4', newRhythms: ['q', 'h', 'w', '4/4'],
        steps: [
          explain('Sit like a pianist', 'Sit on the front half of the seat, facing the middle of the keyboard. Let your shoulders drop and keep your forearms level with the keys. Curve your fingers as if you were holding a small orange.', 'posture'),
          explain('The map of the keyboard', 'Black keys come in groups of two and three. {C} is always the white key just left of a group of two. The one nearest the middle is {C4}. Your right thumb rests there. Thumb is 1, next finger 2, middle finger 3: they play {C4}, {D4} and {E4}.', 'keyboard', 'C4 D4 E4'),
          find('C4 D4 E4', 9),
          play('Three steps down', { R: 'E4h^3 D4h^2 | C4w^1 | C4q^1 D4q^2 E4h^3 | C4w^1' }, 66),
          song('hot-cross-buns')
        ]
      },
      {
        id: 'l02', title: 'Notes on the page', goal: 'Read {C4}, {D4} and {E4} and know how long to hold them.', done: 'You read three notes from the page and held each one for its full length.', newNotes: '',
        steps: [
          explain('Five lines, one idea', 'Music is written on five lines called a staff. Higher on the staff means further right on the keyboard. The curly sign is the treble clef, and it usually belongs to the right hand. {C4} sits on its own little line just below. The {C} nearest the middle is called middle {C}.', 'staff', 'C4 D4 E4'),
          explain('Long and short', 'A filled note with a stem lasts one beat. A hollow note with a stem lasts two. A hollow note without a stem lasts four. Count evenly from one to four in every bar.', 'rhythm'),
          rhythm('q q h | q q q q | h h | w |', 76),
          read('C4 D4 E4', 10),
          song('au-clair-de-la-lune')
        ]
      },
      {
        id: 'l03', title: 'All five fingers', goal: 'Add {F4} and {G4} and play a tune everyone knows.', done: 'You played with all five fingers of your right hand.', newNotes: 'F4 G4',
        steps: [
          explain('Fingers have numbers', 'Your thumb is 1 and your little finger is 5, on both hands. With the thumb on {C4}, each finger has its own white key up to {G4}. The small numbers in the music tell you which finger to use.', 'fingers', 'C4 D4 E4 F4 G4'),
          find('C4 D4 E4 F4 G4', 10),
          play('Up and down the hand', { R: 'C4q^1 D4q^2 E4q^3 F4q^4 | G4h^5 G4h^5 | G4q^5 F4q^4 E4q^3 D4q^2 | C4w^1' }, 72),
          read('E4 F4 G4', 8),
          song('mary-had-a-little-lamb')
        ]
      },
      {
        id: 'l04', title: 'A melody by Beethoven', goal: 'Play Ode to Joy with five fingers.', done: 'You played a melody by Beethoven.', newNotes: '',
        steps: [
          explain('Listen before you play', 'This tune moves almost entirely by step, from one key to its neighbor. Look at the first line and trace its shape with your eyes: up a little, all the way down, and back. Seeing the shape makes reading much easier.', 'staff', 'E4 F4 G4'),
          read('C4 D4 E4 F4 G4', 10),
          play('The opening', { R: 'E4q^3 E4q^3 F4q^4 G4q^5 | G4q^5 F4q^4 E4q^3 D4q^2 | C4q^1 C4q^1 D4q^2 E4q^3 | E4h^3 D4h^2' }, 80),
          song('ode-to-joy')
        ]
      },
      {
        id: 'l05', title: 'Steps and skips', goal: 'Tell at a glance whether notes are neighbors or jump over a key.', done: 'You told steps from skips and played a tune full of both.', newNotes: '',
        steps: [
          explain('Line to space, line to line', 'If one note is on a line and the next is in the space beside it, you play the key next door. That is a step. If both are on lines, or both in spaces, you jump over one key. That is a skip. Follow the gold mark. The number is your finger.', 'staff', 'C4 E4 G4'),
          play('Steps, then skips', { R: 'C4q^1 D4q^2 E4q^3 F4q^4 | G4q^5 E4q^3 C4h^1 | D4q^2 F4q^4 E4q^3 G4q^5 | C4w^1' }, 76),
          read('C4 E4 G4 D4 F4', 12),
          song('lightly-row')
        ]
      },
      {
        id: 'l06', title: 'Singing with one hand', goal: 'Join the notes so the line sounds sung.', done: 'You joined your notes into one singing line.', newNotes: '',
        steps: [
          explain('Joined up', 'Let each key come up only when the next one goes down, as if you were walking from finger to finger. Musicians call this legato. It is the most beautiful habit you can build early.', 'hand-right'),
          play('Walk from finger to finger', { R: 'E4h^3 E4q^3 D4q^2 | C4h^1 C4h^1 | G4h^5 G4q^5 F4q^4 | E4w^3' }, 72),
          song('go-tell-aunt-rhody'),
          tip('Hum the tune while you play. Your hands follow your voice more easily than your eyes.'),
          old('hot-cross-buns')
        ]
      }
    ]
  },
  {
    id: 'left-hand', title: 'The left hand', summary: 'Meet the bass clef and give your left hand its own five notes.',
    lessons: [
      {
        id: 'l07', title: 'The left hand arrives', goal: 'Find {C3} and play a tune with the left hand.', done: 'You found {C3} and played your first tune with the left hand.', newNotes: 'C3 D3 E3',
        steps: [
          explain('The same keys, lower down', 'Go left past the group of three black keys to the next group of two. The white key just left of that group is {C3}. Put your left little finger there. The thumb now points to the right, so the numbers run the other way: 5, 4, 3.', 'hand-left', 'C3 D3 E3'),
          find('C3 D3 E3', 9),
          play('Three notes for the left hand', { L: 'C3q^5 D3q^4 E3h^3 | E3q^3 D3q^4 C3h^5 | C3w^5' }, 66),
          song('hot-cross-buns', 'medium')
        ]
      },
      {
        id: 'l08', title: 'The bass clef', goal: 'Read five notes for the left hand.', done: 'You read five notes in the bass clef.', newNotes: 'F3 G3',
        steps: [
          explain('A staff for low notes', 'The left hand usually reads the bass clef. Its two dots sit around the line of {F3}, so that line is a landmark you can always count from. {C3} is in the second space, and {G3} is in the top space.', 'staff', 'C3 F3 G3'),
          find('C3 D3 E3 F3 G3', 10),
          read('C3 F3 G3', 9, 'bass'),
          play('Beethoven in the bass', { L: 'E3q^3 E3q^3 F3q^2 G3q^1 | G3q^1 F3q^2 E3q^3 D3q^4 | C3q^5 C3q^5 D3q^4 E3q^3 | D3h^4 C3h^5' }, 72),
          read('C3 D3 E3 F3 G3', 10, 'bass'),
          old('hot-cross-buns', 'medium')
        ]
      },
      {
        id: 'l09', title: 'Two staves, one player', goal: 'Read music for both hands.', done: 'You read two staves and passed a song from hand to hand.', newNotes: '', newRhythms: ['Rq', 'Rh', 'Rw'],
        steps: [
          explain('The grand staff', 'Piano music joins two staves with a bracket. The top one is for the right hand and the bottom one for the left. {C4} lives between them, which is why it is called middle {C}.', 'grand-staff', 'C3 C4'),
          explain('Silence counts too', 'A rest is a silence you count, just like a note. There is one for one beat, one for two beats and one for a whole bar. Lift your hand lightly and keep counting.', 'rhythm'),
          play('Question and answer', { R: 'C4q^1 E4q^3 G4h^5 | Rw | G4q^5 E4q^3 C4h^1 | Rw', L: 'Rw | C3q^5 E3q^3 G3h^1 | Rw | G3q^1 E3q^3 C3h^5' }, 72),
          read('C4 E4 G4', 6),
          read('C3 E3 G3', 6, 'bass'),
          song('goodnight-ladies')
        ]
      }
    ]
  },
  {
    id: 'hands-together', title: 'Hands together', summary: 'Join both hands in three calm stages.',
    lessons: [
      {
        id: 'l10', title: 'Long notes below', goal: 'Hold bass notes while the right hand sings.', done: 'You played with both hands together for the first time.', newNotes: '',
        steps: [
          explain('One hand rests', 'The left hand presses one key and stays there for a whole bar. Your attention can stay on the melody. Play the first notes of each bar exactly together, like one hand with ten fingers.', 'grand-staff', 'C3 G3 E4'),
          play('Hold and sing', { R: 'C4q^1 D4q^2 E4q^3 F4q^4 | G4q^5 F4q^4 E4q^3 D4q^2 | C4w^1', L: 'C3w^5 | G3w^1 | C3w^5' }, 66),
          song('mary-had-a-little-lamb', 'medium'),
          tip('If it falls apart, play only the first beat of each bar with both hands. Then put the rest back in.')
        ]
      },
      {
        id: 'l11', title: 'Taking turns', goal: 'Pass a melody from hand to hand without a gap.', done: 'You passed a melody between your hands.', newNotes: '',
        steps: [
          explain('A conversation', 'When one hand rests, it should already be waiting on its next key. Look ahead during the long notes. The listener should not hear where one hand stops and the other begins.', 'grand-staff'),
          play('Pass it on', { R: 'E4q^3 D4q^2 C4h^1 | Rw | C4q^1 D4q^2 E4h^3 | Rw', L: 'Rw | E3q^3 D3q^4 C3h^5 | Rw | C3q^5 D3q^4 E3h^3' }, 76),
          song('go-tell-aunt-rhody', 'medium')
        ]
      },
      {
        id: 'l12', title: 'Moving together', goal: 'Play two moving lines at once.', done: 'You moved both hands at the same time.', newNotes: '',
        steps: [
          explain('Slow is the shortcut', 'Now both hands move. Practice two bars at a time at a speed where nothing goes wrong, then speed up. Your brain is learning one shape made by two hands, not two separate parts.', 'grand-staff'),
          play('In mirror', { R: 'C4h^1 D4h^2 | E4h^3 F4h^4 | G4w^5', L: 'G3h^1 F3h^2 | E3h^3 D3h^4 | C3w^5' }, 66),
          play('Side by side', { R: 'C4h^1 D4h^2 | E4h^3 D4h^2 | C4w^1', L: 'C3h^5 D3h^4 | E3h^3 D3h^4 | C3w^5' }, 66),
          song('lightly-row', 'medium', 80),
          old('ode-to-joy')
        ]
      },
      {
        id: 'l13', title: 'Two familiar tunes', goal: 'Enjoy what you can already do.', done: 'You played two songs that people sing all over the world.', newNotes: '', newRhythms: ['h.', 'pickup'],
        steps: [
          explain('Starting before the bar', 'Some songs begin with a few notes before the first full bar. They lean into the first strong beat. A dot after a note makes it half as long again, so a dotted half note lasts three beats.', 'rhythm'),
          rhythm('h. q | h. q | q q h | w |', 84),
          song('when-the-saints', 'easy', 70),
          song('jingle-bells', 'easy', 80)
        ]
      }
    ]
  },
  {
    id: 'rhythm', title: 'Rhythm wakes up', summary: 'Eighth notes, dotted rhythms and the swing of three beats.',
    lessons: [
      {
        id: 'l14', title: 'Two notes in one beat', goal: 'Play even eighth notes.', done: 'You played eighth notes, two to a beat.', newNotes: 'B3', newRhythms: ['e', 'Re'],
        steps: [
          explain('Eighth notes', 'Two eighth notes share one beat, and a beam often joins them. Say \u201cone and two and\u201d while you tap. The \u201cand\u201d falls exactly halfway.', 'rhythm'),
          rhythm('q q e e q | e e e e h | q e e q e e | w |', 72),
          find('B3 C4', 4),
          play('Skipping feet', { R: 'E4q^3 E4e^3 E4e^3 G4h^5 | D4q^2 D4e^2 D4e^2 F4h^4 | D4q^2 E4e^3 F4e^4 E4q^3 D4q^2 | C4w^1' }, 72),
          song('skip-to-my-lou', 'easy', 80)
        ]
      },
      {
        id: 'l15', title: 'Long, short', goal: 'Feel the dotted quarter note.', done: 'You played Ode to Joy in its real rhythm.', newNotes: '', newRhythms: ['q.'],
        steps: [
          explain('The dotted quarter', 'A dotted quarter note lasts a beat and a half, and the eighth note after it slips in just before the next beat. Count \u201cone and two and\u201d: the short note is on the second \u201cand\u201d.', 'rhythm'),
          rhythm('q. e h | q. e q q | q q q. e | w |', 76),
          play('The real ending', { R: 'C4q^1 C4q^1 D4q^2 E4q^3 | E4q.^3 D4e^2 D4h^2 | C4q^1 D4q^2 E4q^3 C4q^1 | D4q.^2 C4e^1 C4h^1' }, 76),
          song('ode-to-joy', 'medium'),
          old('mary-had-a-little-lamb', 'medium')
        ]
      },
      {
        id: 'l16', title: 'Three beats', goal: 'Play in three and share a melody between the hands.', done: 'You counted in three and played Amazing Grace.', newNotes: 'A3', newRhythms: ['3/4', 'tie', 'Rh.'],
        steps: [
          explain('One, two, three', 'The numbers after the clef say how many beats fill a bar. In three, the first beat is a little heavier and the next two are light, like a slow waltz step.', 'staff'),
          rhythm('h q | q q q | h e e | h. |', 80, [3, 4]),
          tied('Tied notes', 'A curved line between two notes of the same height is a tie. Press the key once and hold it for both notes together.', 'staff', 'G4'),
          find('G3 A3 B3 C4', 8),
          song('amazing-grace')
        ]
      },
      {
        id: 'l17', title: 'Reaching for {A4}', goal: 'Stretch one key beyond the hand and come back.', done: 'You reached {A4} and came back.', newNotes: 'A4',
        steps: [
          explain('One key further', '{A4} is just above {G4}. For the next songs, move your whole hand one key up, so that finger 5 lands on {A4}. The finger numbers show you where. Moving the hand is better than stretching it.', 'hand-right', 'G4 A4'),
          read('F4 G4 A4', 8),
          play('Up to the top and home', { R: 'G4q.^4 A4e^5 G4q^4 F4q^3 | E4q^2 F4q^3 G4h^4 | G4e^4 A4e^5 G4e^4 F4e^3 E4q^2 F4q^3 | G4w^4' }, 76),
          song('london-bridge'),
          song('frere-jacques')
        ]
      }
    ]
  },
  {
    id: 'wider', title: 'A wider keyboard', summary: 'Leave the five-finger position and let the hand travel.',
    lessons: [
      {
        id: 'l18', title: 'Moving house', goal: 'Shift the hand smoothly in the middle of a song.', done: 'You moved your hand in the middle of a song.', newNotes: '',
        steps: [
          explain('When the numbers jump', 'If a finger number does not match the position you are in, the hand is about to move. Move during the longest note you can find, and look at the new key before you go.', 'fingers'),
          play('A small shift', { R: 'C4q^1 C4q^1 G4q^4 G4q^4 | A4q^5 A4q^5 G4h^4 | F4q^4 F4q^4 E4q^3 E4q^3 | D4q^2 D4q^2 C4h^1' }, 76),
          song('twinkle-twinkle'),
          song('twinkle-twinkle', 'medium')
        ]
      },
      {
        id: 'l19', title: 'Up to the next {C}', goal: 'Reach {C5} and feel a whole octave.', done: 'You passed your thumb under and reached the next {C}.', newNotes: 'B4 C5',
        steps: [
          explain('The octave', 'From {C4} to {C5} is an octave: the same name, eight white keys apart. The two sound so alike that they almost melt together. Play them one after the other and listen.', 'keyboard', 'C4 C5'),
          find('A4 B4 C5', 9),
          read('G4 A4 B4 C5', 10),
          play('Eight steps', { R: 'C4q^1 D4q^2 E4q^3 F4q^1 | G4q^2 A4q^3 B4q^4 C5q^5 | C5q^5 B4q^4 A4q^3 G4q^2 | F4q^1 E4q^3 D4q^2 C4q^1' }, 72),
          tip('To pass the thumb under, let it travel toward its key while the other fingers are still playing. Keep the wrist level.'),
          song('joy-to-the-world', 'easy', 70)
        ]
      },
      {
        id: 'l20', title: 'Rolling along', goal: 'Play in 6/8 time.', done: 'You played in 6/8 time.', newNotes: '', newRhythms: ['6/8'],
        steps: [
          explain('Two big beats', 'In 6/8 there are six eighth notes in a bar, felt as two big beats of three. Think of a boat rocking: one two three, four five six. A dotted quarter note fills one big beat.', 'rhythm'),
          rhythm('q. q. | q e q. | e e e e e e | h. |', 84, [6, 8]),
          play('Rocking', { R: 'C4q^1 D4e^2 E4q.^3 | E4q^3 F4e^4 G4q.^5 | G4q^5 F4e^4 E4q^3 D4e^2 | C4h.^1' }, 84, [6, 8]),
          song('row-your-boat'),
          old('amazing-grace')
        ]
      },
      {
        id: 'l21', title: 'A long, slow song', goal: 'Shape Dvo\u0159\u00e1k\u2019s Largo over quiet bass notes.', done: 'You played Dvo\u0159\u00e1k\u2019s Largo with both hands.', newNotes: 'D5 E5',
        steps: [
          explain('Above {C5}', '{D5} and {E5} continue up the staff: {D5} is on the fourth line and {E5} is in the top space. Slide the whole hand up when you need them.', 'staff', 'C5 D5 E5'),
          read('A4 B4 C5 D5 E5', 10),
          play('The climb at the end', { R: 'E4q.^1 G4e^2 G4h^2 | C5q.^1 D5e^2 E5h^3 | D5q.^2 C5e^1 D5q^3 A4q^1 | C5w^3' }, 63),
          song('largo-new-world')
        ]
      }
    ]
  },
  {
    id: 'sharps-flats', title: 'Black keys and new homes', summary: 'Sharps, flats, and playing from {G} and {F}.',
    lessons: [
      {
        id: 'l22', title: 'Sharps and the {G} position', goal: 'Play {F#4} and make {G4} your new home.', done: 'You played {F#4} and made yourself at home in {G}.', newNotes: 'F#4 G2',
        steps: [
          explain('What a sharp does', 'A sharp raises a note to the very next key on the right, usually a black one. {F#4} is the first black key in its group of three. A sharp next to the clef counts for the whole piece.', 'keyboard', 'F4 F#4 G4'),
          find('F4 F#4 G4', 9),
          find('G2 G3 G4', 6),
          play('At home on {G4}', { R: 'G4q^1 A4q^2 B4q^3 C5q^4 | D5h^5 B4h^3 | C5q^4 A4q^2 F#4q^1 A4q^3 | G4w^2', L: 'G2w^5 | G2w^5 | D3w^1 | G2w^5' }, 72),
          song('yankee-doodle', 'easy', 70),
          song('oh-susanna', 'easy', 70)
        ]
      },
      {
        id: 'l23', title: 'Flats and the {F} position', goal: 'Play {Bb4} and move your home to {F4}.', done: 'You played {Bb4} and made yourself at home in {F}.', newNotes: 'Bb4',
        steps: [
          explain('What a flat does', 'A flat lowers a note to the very next key on the left. {Bb4} is the last black key in its group of three. With one flat next to the clef, {F4} is home.', 'keyboard', 'A4 Bb4 B4'),
          find('A4 Bb4 B4', 9),
          play('At home on {F4}', { R: 'F4q^1 G4q^2 A4q^3 Bb4q^4 | C5h^5 A4h^3 | Bb4q^4 G4q^2 E4q^1 G4q^3 | F4w^2', L: 'F3w^2 | F3w^2 | C3w^5 | F3w^2' }, 72),
          song('o-christmas-tree'),
          song('happy-birthday')
        ]
      },
      {
        id: 'l24', title: 'A darker color', goal: 'Hear the difference between major and minor.', done: 'You played your first song in a minor key.', newNotes: 'A2 G#4',
        steps: [
          explain('Minor', 'Music built on {A} with mostly white keys sounds more serious than music built on {C}. This is minor. {G#4}, just below {A4}, pulls the ear back home.', 'keyboard', 'A4 G#4 E4'),
          find('A2 G#4 A4', 8),
          play('Home in {A} minor', { R: 'A4q^1 B4q^2 C5q^3 D5q^4 | E5h^5 C5h^3 | B4q^2 G#4q^1 A4q^2 B4q^3 | A4w^2', L: 'A2w^5 | A2w^5 | E3w^1 | A2w^5' }, 72),
          song('go-down-moses'),
          old('happy-birthday')
        ]
      },
      {
        id: 'l24b', title: 'The top of the staff', goal: 'Read up to {G5} and play Greensleeves.', done: 'You read up to {G5} and played Greensleeves.', newNotes: 'F5 F#5 G5',
        steps: [
          explain('Three notes at the top', '{E5} sits in the top space. {F5} is on the top line, and {G5} rests just above it. {F5} and {F#5} share the same line, so look for the sharp sign.', 'staff', 'E5 F5 G5'),
          find('F5 F#5 G5', 9),
          read('D5 E5 F5 G5', 10),
          song('row-your-boat', 'medium'),
          play('Up to the top', { R: 'C5q^2 D5e^3 E5e^4 F5e^5 E5e^4 | D5q^3 B4e^2 G4e^1 A4e^2 B4e^3 | G5q.^5 G5e^5 F#5e^4 E5e^3 | D5h.^2', L: 'A2h.^5 | G3h.^1 | C3h.^4 | G3h.^1' }, 66, [6, 8]),
          song('greensleeves', 'easy', 70)
        ]
      }
    ]
  },
  {
    id: 'chords', title: 'First chords', summary: 'Three notes at once, then one after another.',
    lessons: [
      {
        id: 'l25', title: 'Three keys, one sound', goal: 'Play your first chords with the left hand.', done: 'You played your first chords.', newNotes: 'B2', newRhythms: ['chord'],
        steps: [
          explain('A chord', 'Press {C3}, {E3} and {G3} together with fingers 5, 3 and 1. That is a chord. Drop your hand with a loose wrist so that all three keys land at once.', 'keyboard', 'C3 E3 G3'),
          explain('Two close relatives', 'From the {C} chord, keep {C3} and move the other fingers up to {F3} and {A3} for the {F} chord. For the {G} chord with its extra note, play {B2}, {F3} and {G3}. The hand barely travels.', 'keyboard', 'B2 C3 F3 G3 A3'),
          play('Three shapes', { L: '[C3 E3 G3]w^531 | [C3 F3 A3]w^521 | [B2 F3 G3]w^521 | [C3 E3 G3]w^531' }, 72),
          play('Under a melody', { R: 'E4q^3 E4q^3 F4q^4 G4q^5 | A4h^5 F4h^3 | D4q^1 E4q^2 F4q^3 D4q^1 | C4w^1', L: '[C3 E3 G3]w^531 | [C3 F3 A3]w^521 | [B2 F3 G3]w^521 | [C3 E3 G3]w^531' }, 66),
          song('clementine', 'easy', 70)
        ]
      },
      {
        id: 'l26', title: 'Songs with chords', goal: 'Accompany a whole song yourself.', done: 'You accompanied two whole songs with chords.', newNotes: 'Bb3 F#3',
        steps: [
          explain('Changing in time', 'Look for the fingers that stay where they are and move only the others. Prepare the next shape in the air during the last beat of the bar.', 'hand-left'),
          find('F#3 A3 Bb3', 6),
          play('Quick changes', { L: '[C3 E3 G3]h^531 [C3 F3 A3]h^521 | [C3 E3 G3]h^531 [B2 F3 G3]h^521 | [C3 F#3 A3]h^521 [B2 D3 G3]h^531 | [C3 E3 G3]w^531' }, 66),
          song('when-the-saints', 'medium', 70),
          song('jingle-bells', 'medium', 70)
        ]
      },
      {
        id: 'l27', title: 'The waltz bass', goal: 'Play bass, chord, chord under a tune in three.', done: 'You played a waltz bass under Happy Birthday.', newNotes: 'F2 Bb2', newRhythms: ['e.', 's'],
        steps: [
          explain('Low, high, high', 'The left hand plays one low note on the first beat and a small chord on the other two. Keep the chords light. The low note carries the music.', 'grand-staff', 'F2 C3 F3'),
          find('F2 Bb2 C3', 8),
          play('One, two, three', { L: 'F2q^5 [C3 F3]q^21 [C3 F3]q^21 | C3q^5 [E3 G3]q^31 [E3 G3]q^31 | Bb2q^5 [D3 F3]q^31 [D3 F3]q^31 | F2q^5 [C3 F3]q^21 [C3 F3]q^21' }, 84, [3, 4]),
          explain('Long, very short', 'A dotted eighth note takes three quarters of a beat, and a sixteenth note takes the last quarter. You already know this rhythm: it is how everyone sings the word \u201cHappy\u201d.', 'rhythm'),
          rhythm('e. s q q | h e. s | q q q | h. |', 84, [3, 4]),
          song('happy-birthday', 'medium')
        ]
      },
      {
        id: 'l28', title: 'Broken chords', goal: 'Let chords ripple instead of ring.', done: 'You turned chords into ripples.', newNotes: '',
        steps: [
          explain('One note at a time', 'Play the notes of a chord one after another and the music starts to flow. Keep the hand shaped around the whole chord, even though only one finger plays.', 'keyboard', 'C3 E3 G3'),
          play('Ripples', { L: 'C3q^5 E3q^3 G3q^1 E3q^3 | C3q^5 F3q^2 A3q^1 F3q^2 | B2q^5 F3q^2 G3q^1 F3q^2 | C3q^5 E3q^3 G3h^1' }, 76),
          play('A melody on top', { R: 'E4h^3 G4h^5 | A4h^5 F4h^3 | D4h^1 F4h^3 | E4w^3', L: 'C3q^5 E3q^3 G3q^1 E3q^3 | C3q^5 F3q^2 A3q^1 F3q^2 | B2q^5 F3q^2 G3q^1 F3q^2 | C3q^5 E3q^3 G3h^1' }, 66),
          song('red-river-valley', 'easy', 70),
          old('oh-susanna')
        ]
      }
    ]
  },
  {
    id: 'expression', title: 'Touch and color', summary: 'Smooth, short, loud and soft: how notes become music.',
    lessons: [
      {
        id: 'l29', title: 'A cradle song', goal: 'Play a soft, unbroken line.', done: 'You played a lullaby softly and smoothly.', newNotes: '',
        steps: [
          explain('Soft but clear', 'To play softly, press the keys more slowly, not more timidly. Stay close to the keys and let the arm hang. The melody should always be a little stronger than the bass.', 'posture'),
          play('One breath', { R: 'G4q.^3 E4e^1 E4q^1 | G4h.^3 | C5q^5 B4q.^4 A4e^3 | A4q^3 G4h^2', L: 'C3h.^5 | C3h.^5 | C3h.^5 | C3h.^5' }, 69, [3, 4]),
          song('brahms-lullaby'),
          tip('Lift both hands together at the end of each phrase, like a singer taking a breath.')
        ]
      },
      {
        id: 'l30', title: 'Loud and soft', goal: 'Make an echo.', done: 'You made an echo with loud and soft.', newNotes: '',
        steps: [
          explain('Signs for volume', 'The letter f stands for forte, which means loud. The letter p stands for piano, which means soft. The instrument was named for being able to do both.', 'staff'),
          play('Call and echo', { R: 'G4q^1 B4q^3 D5h^5 | G4q^1 B4q^3 D5h^5 | E5q^5 D5q^4 C5q^3 B4q^2 | A4h^1 G4h^1' }, 88),
          song('spring-vivaldi'),
          tip('Vivaldi says each phrase twice. Play the first one brightly and the second one from far away.')
        ]
      },
      {
        id: 'l31', title: 'Short and secret', goal: 'Play detached notes with a light bounce.', done: 'You played short, light notes with both hands.', newNotes: 'D#4 E2',
        steps: [
          explain('Staccato', 'A dot above or below a note means short. Touch the key and let the finger spring back as if it were warm. The time until the next note stays the same. The song below looks plain on the page, but play every quarter and eighth note this way.', 'hand-right'),
          find('D#4 E2 Bb2 B2', 8),
          play('On tiptoe', { R: 'A3e^1 B3e^2 C4e^3 D4e^4 E4e^5 C4e^3 E4q^5 | D#4e^4 B3e^2 D#4q^4 D4e^4 Bb3e^2 D4q^4 | A3e^1 B3e^2 C4e^3 D4e^4 E4e^5 C4e^3 E4e^5 C4e^3 | A3w^1' }, 72),
          song('mountain-king', 'easy', 70),
          old('greensleeves')
        ]
      }
    ]
  },
  {
    id: 'reading', title: 'Reading with ease', summary: 'Read by landmarks and shapes instead of note by note.',
    lessons: [
      {
        id: 'l32', title: 'Landmarks', goal: 'Find any note from the nearest one you know.', done: 'You found notes from the nearest landmark.', newNotes: '',
        steps: [
          explain('Four lighthouses', 'Learn four notes by heart: {C4} between the staves, {G4} on the second line of the treble clef, {F3} on the fourth line of the bass clef, and {C5} in the third space. Every other note is only a few steps from one of them.', 'grand-staff', 'F3 C4 G4 C5'),
          read('C4 G4 C5 B4 A4 D5', 12),
          read('F3 G3 E3 C3 A3 D3', 12, 'bass'),
          song('santa-lucia')
        ]
      },
      {
        id: 'l33', title: 'Below and above the staff', goal: 'Read low notes on ledger lines.', done: 'You read notes on ledger lines, above the staff and below it.', newNotes: 'A5',
        steps: [
          explain('Little extra lines', 'Ledger lines carry the staff further. {A5} is on the first extra line above the treble staff. In the bass, {G2} is on the lowest line and {E2} is on the first extra line below.', 'grand-staff', 'E2 G2 A5'),
          read('E5 F5 G5 A5', 10),
          read('E2 F2 G2 A2 B2', 12, 'bass'),
          play('Far apart', { R: 'E5q^1 G5q^3 A5q^4 G5q^3 | F5q^2 A5q^4 G5h^3 | E5w^1', L: 'C3h^1 G2h^2 | F2h^3 G2h^2 | C3w^1' }, 66),
          song('twinkle-twinkle', 'full', 70)
        ]
      },
      {
        id: 'l34', title: 'A famous bass line', goal: 'Play Pachelbel\u2019s Canon and hear eight notes repeat.', done: 'You played Pachelbel\u2019s Canon over eight repeating notes.', newNotes: '',
        steps: [
          explain('Read the pattern, not the notes', 'The left hand plays the same eight notes all the way through. Once you see that, half of the page is already learned. Look for repeats like this in every new piece.', 'grand-staff', 'C3 G2 A2 E2 F2'),
          play('Eight notes', { L: 'C3h^1 G2h^2 | A2h^1 E2h^4 | F2h^3 C3h^1 | F2h^3 G2h^2 | C3w^1' }, 76),
          song('canon-in-d'),
          old('largo-new-world')
        ]
      },
      {
        id: 'l35', title: 'First sight', goal: 'Play something new without stopping.', done: 'You played music you had never seen before.', newNotes: '',
        steps: [
          explain('Before the first note', 'Check three things: the clef and key, the number of beats, and the position of your hands. Then start slowly and do not stop for mistakes. Keeping the beat matters more than any single note.', 'staff'),
          play('New to you: one', { R: 'E4q^3 G4q^5 F4q^4 E4q^3 | D4q^2 F4q^4 E4h^3 | C4q^1 E4q^3 D4q.^2 C4e^1 | C4w^1', L: 'C3w^5 | G3w^1 | G3w^1 | C3w^5' }, 66),
          play('New to you: two', { R: 'A4q^1 C5q^3 E5q^5 | D5q^4 B4h^2 | C5e^3 B4e^2 A4q^1 G#4q^1 | A4h.^2', L: 'A2h.^5 | E3h.^1 | E3h.^1 | A2h.^5' }, 72, [3, 4]),
          read('C4 E4 G4 B4 D5 F5', 10),
          read('G2 B2 D3 F3 A3 C3', 10, 'bass'),
          song('auld-lang-syne', 'easy', 70)
        ]
      }
    ]
  },
  {
    id: 'first-pieces', title: 'Your first pieces', summary: 'Real pieces to keep in your fingers, all the way to F\u00fcr Elise.',
    lessons: [
      {
        id: 'l36', title: 'A dance from an old notebook', goal: 'Play the Minuet in {G}.', done: 'You played the Minuet in {G}.', newNotes: '',
        steps: [
          explain('How to learn a longer piece', 'Work in lines, not from beginning to end. Start with the last line and add the one before it. That way you always play toward music you already know.', 'staff'),
          find('F#5 G5 F#4 G4', 8),
          play('The rising line', { R: 'D5q^5 G4e^1 A4e^2 B4e^3 C5e^4 | D5q^5 G4q^1 G4q^1 | E5q^3 C5e^1 D5e^2 E5e^3 F#5e^4 | G5q^5 G4q^1 G4q^1' }, 80, [3, 4]),
          song('minuet-in-g')
        ]
      },
      {
        id: 'l37', title: 'A silent night', goal: 'Play a complete song with a waltz bass.', done: 'You played Silent Night with a waltz bass.', newNotes: '',
        steps: [
          explain('Two voices, two weights', 'Give the melody the weight of your arm and let the left hand only brush the keys. Try the left hand alone, very softly, until it can play without your attention.', 'grand-staff'),
          play('The bass alone', { L: 'C3q^5 [E3 G3]q^31 [E3 G3]q^31 | G2q^5 [D3 F3]q^31 [D3 F3]q^31 | F2q^5 [C3 F3]q^21 [C3 F3]q^21 | C3q^5 [E3 G3]q^31 [E3 G3]q^31' }, 80, [3, 4]),
          song('silent-night', 'medium')
        ]
      },
      {
        id: 'l38', title: 'Meeting Elise', goal: 'Learn the most famous nine notes in piano music.', done: 'You played the theme of F\u00fcr Elise.', newNotes: 'D#5',
        steps: [
          explain('A question between two keys', 'The theme rocks between {E5} and {D#5}, the white key and the black key just below it. Use fingers 5 and 4, keep them close to the keys, and let the sound float.', 'keyboard', 'D#5 E5'),
          play('The nine notes', { R: 'Rh E5e^5 D#5e^4 | E5e^5 D#5e^4 E5e^5 B4e^2 D5e^4 C5e^3 | A4h.^1' }, 80, [3, 4]),
          song('fur-elise'),
          tip('Leave out the left hand at first and listen to how the melody hangs in the air.')
        ]
      },
      {
        id: 'l39', title: 'The rolling left hand', goal: 'Join the two hands of F\u00fcr Elise.', done: 'You joined both hands in F\u00fcr Elise.', newNotes: 'G#3',
        steps: [
          explain('One wave, two hands', 'The left hand rolls up three notes and the right hand carries on where it stops. Think of one long wave passing from hand to hand. Turn the left wrist gently to the right as you climb.', 'hand-left', 'A2 E3 A3'),
          play('The two waves', { L: 'A2e^5 E3e^2 A3e^1 Re Rq | E2e^5 E3e^2 G#3e^1 Re Rq | A2e^5 E3e^2 A3e^1 Re Rq' }, 80, [3, 4]),
          play('Hand to hand', { R: 'A4q^1 Re C4e^1 E4e^2 A4e^4 | B4q^5 Re E4e^1 G#4e^2 B4e^4 | C5h.^5', L: 'A2e^5 E3e^2 A3e^1 Re Rq | E2e^5 E3e^2 G#3e^1 Re Rq | A2e^5 E3e^2 A3e^1 Re Rq' }, 72, [3, 4]),
          song('fur-elise', 'medium', 70)
        ]
      },
      {
        id: 'l40a', title: 'Elise in small notes', goal: 'Read the theme the way Beethoven wrote it.', done: 'You read F\u00fcr Elise the way Beethoven wrote it.', newNotes: '', newRhythms: ['3/8', 'Rq.', 'Rs'],
        steps: [
          explain('The same music, written smaller', 'Beethoven wrote the piece in 3/8. What you played as eighth notes now looks like sixteenth notes, but it sounds the same. Your fingers already know it, so let your eyes catch up.', 'rhythm'),
          play('The theme', { R: `Rq E5s^5 D#5s^4 | ${eliseR} | A4q.^2` }, 46, [3, 8]),
          play('With the rolling left hand', { R: `Rq E5s^5 D#5s^4 | ${eliseR} | A4q.^2`, L: `Rq. | Rq. | ${eliseAm} | ${eliseE} | ${eliseAm} | Rq. | ${eliseAm} | ${eliseE} | ${eliseAm}` }, 44, [3, 8]),
          song('fur-elise', 'medium', 80)
        ]
      },
      {
        id: 'l40b', title: 'The echo between the hands', goal: 'Play the middle part of F\u00fcr Elise.', done: 'You passed the echo of F\u00fcr Elise from hand to hand.', newNotes: 'E6',
        steps: [
          explain('Four steps down, then an echo', 'The middle part walks down four steps. Then both hands pass {E5} and {D#5} back and forth, and the right hand touches {E6} once, an octave higher. Keep both hands close together and listen for one even line.', 'grand-staff', 'D#5 E5 E6'),
          play('Four steps down', { R: `A4e^2 Rs B4s^1 C5s^2 D5s^3 | ${middleR.slice(0, 3).join(' | ')} | B4q.^1`, L: `${eliseAm} | ${middleL.slice(0, 3).join(' | ')} | E2s^5 E3s^2 E4s^1 Rs Re` }, 44, [3, 8]),
          explain('A new clef on the way', 'In the echo the left hand climbs high, so a small treble clef appears on its staff. From there you read its notes like those of the right hand. A small bass clef brings you back.', 'grand-staff', 'E4 D#5 E5'),
          play('The echo', { R: `${middleR.slice(3).join(' | ')} | E5q.^5`, L: `${middleL.slice(3).join(' | ')} | Rq.` }, 40, [3, 8]),
          play('Down, across and home', { R: `${middleR.join(' | ')} | ${eliseR.split(' | ').slice(0, 1)} | A4q.^1`, L: `${middleL.join(' | ')} | <bass> Rq. | ${eliseAm}` }, 44, [3, 8]),
          old('canon-in-d')
        ]
      },
      {
        id: 'l40', title: 'Elise, as Beethoven wrote her', goal: 'Play the whole first section.', done: 'You played the whole first section of F\u00fcr Elise.', newNotes: '',
        steps: [
          explain('A map of the piece', 'The theme comes twice, then the middle part and the theme, and then both once more. You have played every bar of it already. Start slowly enough for the middle part and keep that speed all the way.', 'grand-staff'),
          song('fur-elise', 'full', 70),
          tip('You began with three notes. From here, every song in the library is open to you, so follow the ones you love.')
        ]
      }
    ]
  }
];

export const units = course.map(({ lessons: ls, ...u }) => ({ ...u, lessonIds: ls.map(l => l.id) }));
export const lessons = course.flatMap(u => u.lessons.map(({ newNotes, newRhythms = [], ...l }) => ({ ...l, unit: u.id, newNotes: n(newNotes), newRhythms })));
