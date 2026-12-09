// Sound lab: audition the drill sounds and tune them by ear. Not part of the game.
import { createBlast } from './blast.js';
import { foleyPlan, TUNING } from './foley.js';
import { PARTS } from './modal.js';

const blast = createBlast(), $ = (id) => document.getElementById(id);
const dur = () => Number($('dur').value);
const show = () => { $('out').textContent = 'TUNING = ' + JSON.stringify(TUNING); $('dur-o').textContent = dur().toFixed(2) + ' s'; $('hard-o').textContent = $('hard').value; };
for (const k of ['openBreech', 'closeBreech', 'load', 'ram', 'unload', 'recock']) {
  const b = document.createElement('button'); b.textContent = k; b.addEventListener('click', () => { blast.unlock(); blast.playPlan(foleyPlan(k, dur(), { eject: $('eject').checked })); }); $('actions').append(b);
}
for (const p of Object.keys(PARTS)) {
  const b = document.createElement('button'); b.textContent = p; b.addEventListener('click', () => { blast.unlock(); blast.playPlan([{ type: 'strike', t: 0, part: p, v: Number($('hard').value) }]); }); $('parts').append(b);
}
for (const [k, lo, hi, step] of [['pitch', 0.5, 2, 0.01], ['decay', 0.3, 3, 0.05], ['bright', 0.3, 2.5, 0.05], ['wet', 0, 0.8, 0.01], ['vary', 0, 3, 0.05], ['level', 0.3, 2, 0.05]]) {
  const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output');
  i.type = 'range'; i.min = lo; i.max = hi; i.step = step; i.value = TUNING[k]; o.textContent = TUNING[k];
  i.addEventListener('input', () => { TUNING[k] = Number(i.value); o.textContent = i.value; show(); });
  l.append(k, i, o); $('tune').append(l);
}
$('dur').addEventListener('input', show); $('hard').addEventListener('input', show); show();
window.__lab = { blast, TUNING }; window.__ready = true;
