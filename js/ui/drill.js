// One note at a time: find it by name, read it from the staff, or repeat it by ear.
import { h, fill, svg } from './dom.js';
import { icon } from './icons.js';
import { btn } from './widgets.js';
import { createPiano, rangeFor } from './piano.js';
import { engrave } from './engrave.js';
import { direction } from './words.js';
import { parseVersion } from '../core/notation.js';

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nameOf = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);
/** One note large on its staff. */
export function noteCard(midis, clef, sp = 17, names = 'none') {
  const list = [midis].flat().map(m => typeof m === 'number' ? nameOf(m) : m), hand = clef === 'bass' ? 'L' : 'R', tok = list.length > 1 ? `[${list.join(' ')}]w` : `${list[0]}w`;
  const v = parseVersion({ id: 'card', title: 'Note', time: [4, 4], key: 'C', tempo: 60, versions: { x: { [hand]: tok } } }, 'x');
  return svg(engrave(v, { sp, single: true, stretch: 1.1, clef, bare: true, numbers: false, fingers: false, names, margin: 0.8, label: `A note in the ${clef} clef` }).svg);
}

/**
 * options: kind 'find'|'read', items: [{midi, clef}] or next() -> item|null, retry (keep asking until right), quick (test: no help),
 *          range: midis for the keyboard, onAnswer({midi, clef, correct, ms}), onDone(answers), onTouch, showNames
 */
export function noteDrill(ctx, scope, { kind, items, next, total, retry = true, quick = false, range, onAnswer, onDone, onTouch }) {
  const answers = [], pool = items?.slice();
  const card = h('div', { style: { 'min-height': kind === 'read' ? '260px' : '0', display: 'grid', 'place-items': 'center' } }), ask = h('div.ask'), reply = h('div.reply', { role: 'status' });
  const pips = h('div.pips', { 'aria-hidden': 'true' }), box = h('div.keysbox');
  if (total) pips.append(...Array.from({ length: Math.min(total, 30) }, () => h('i')));
  const size = innerHeight < 780 ? (quick ? 18 : 20) : 25;
  let item = null, shown = 0, missed = false, busy = false, piano = null, wrongs = 0;
  const wide = (document.querySelector('.stage')?.clientWidth ?? 1000) > 900;
  const [from, to] = range?.length === 2 && range[1] - range[0] > 11 ? range : rangeFor(range ?? items?.map(i => i.midi) ?? [48, 72], wide ? 17 : 10);
  piano = createPiano({ from, to, names: ctx.names, show: quick || kind === 'find' ? 'none' : 'c', onDown: m => ctx.input.press(m), onUp: m => ctx.input.release(m) });
  box.append(piano.el);
  const say = (text, cls = '', ic) => { reply.className = `reply ${cls}`; fill(reply, ic ? icon(ic, 26) : null, h('span', text)); };
  const help = quick ? null : btn('Show me', () => { if (!item || busy) return; if (!missed) { missed = true; } piano.set(item.midi, 'hint'); say(`It is ${noteName()}, the marked key.`); onTouch?.(); }, { kind: 'soft sm', icon: 'help' });

  const noteName = () => ctx.note(item.name ?? item.midi);
  function ask1() {
    if (scope.closed) return;
    item = next ? next() : pool.shift();
    if (!item) { ctx.input.setExpected?.([]); onDone(answers); return; }
    missed = false; busy = false; wrongs = 0; piano.clear(); say('');
    pips.children[answers.length]?.classList.add('now');
    if (kind === 'find') fill(ask, 'Find ', h('em', { class: 'pop' }, noteName()));
    else { fill(card, h('div.pop', noteCard(item.name ?? item.midi, item.clef, size))); ask.textContent = ''; }
    ctx.input.setExpected?.([{ midi: item.midi }]);
    shown = performance.now();
  }
  function settle(correct, helped) {
    const a = { midi: item.midi, clef: item.clef ?? 'treble', correct, ms: Math.round(performance.now() - shown) };
    const pip = pips.children[answers.length]; if (pip) { pip.className = correct ? 'ok' : helped ? 'help' : 'bad'; pip.append(icon(correct ? 'check' : helped ? 'helped' : 'cross', 16)); }
    answers.push(a); onAnswer?.(a, item); return a;
  }
  scope.listen(ctx.input, 'note', e => {
    if (e.type !== 'on' || !item || busy) return;
    onTouch?.();
    const right = e.midi === item.midi, heardWell = (e.confidence ?? 1) >= 0.5;
    if (!right && !heardWell) { say('I didn’t catch that one. Play it again.'); return; }
    if (right) {
      busy = true;
      if (quick) { settle(true); piano.flash(e.midi, 'ok', 250); scope.timeout(ask1, 260); return; }
      settle(!missed, missed); piano.clear(); piano.set(e.midi, 'ok');
      if (kind === 'read') fill(card, noteCard(item.name ?? item.midi, item.clef, size, ctx.names));
      say(missed ? `Yes, that is ${noteName()}.` : `${noteName()}`, 'ok pop', 'check');
      scope.timeout(ask1, missed ? 1200 : 700);
      return;
    }
    if (quick || !retry) { busy = true; settle(false); piano.flash(e.midi, 'bad', 300); scope.timeout(ask1, 380); return; }
    missed = true; wrongs++;
    piano.flash(e.midi, 'bad', 800);
    const same = e.midi % 12 === item.midi % 12;
    const way = direction(e.midi, item.midi);
    say(same ? `That is ${ctx.note(e.midi)} too, but too ${e.midi > item.midi ? 'high' : 'low'}. Go ${way}.` : kind === 'find' ? `That was ${ctx.note(e.midi)}. ${noteName()} is ${way}.` : `That was ${ctx.note(e.midi)}. Look again.`, 'bad', 'cross');
    if (wrongs >= 2) scope.timeout(() => { if (item && !busy) { piano.set(item.midi, 'hint'); } }, 820);
  });
  const el = h('div.task', kind === 'read' ? card : ask, reply, pips, help);
  /** Gives up on this note. */
  const skip = () => { if (!item || busy) return; busy = true; settle(false); scope.timeout(ask1, 200); };
  return { el, box, start: ask1, skip, get answers() { return answers; } };
}
