// The numbers card (task 1.C6): fills a table from sim events. It reads events only and never the
// sim, so what it shows is exactly what the sim announced. Period units, with a metric toggle.
import { EVENTS } from '../sim/events.js';
import { distance, speed, seconds, height, angleDeg, arc } from './format.js';
import { toMinutes } from './aim.js';

// Sideways miss from the aim line: the lateral position at impact less where the traverse alone would put it.
function driftText(impact, result, metric) {
  const d = impact.pos.z * Math.cos(result.traverse) - impact.pos.x * Math.sin(result.traverse);   // perpendicular to the aim line
  return `${d >= -0.005 ? 'R ' : 'L '}${height(Math.abs(d), metric)}`;   // a miss under half a centimetre is not called left
}

/** This shot's effects as one line, with the dead as a number and not by name: "3 crew killed, engine disabled". */
function effectText(effects) {
  const dead = effects.filter((e) => / killed$/.test(e)), men = dead.length && dead.every((e) => /^man \d/.test(e));   // the men behind a wall are not a crew
  const n = dead.length ? [`${dead.length} ${men ? (dead.length > 1 ? 'men' : 'man') : 'crew'} killed`] : [];
  return [...n, ...effects.filter((e) => !dead.includes(e))].join(', ');
}
const VERDICT = { perforated: 'Perforated', stopped: 'Stopped', ricochet: 'Ricochet' };
function heRows(h, metric) {
  return [
    ['Burst', h.onPlate ? 'On ' + h.onPlate : 'On the ground'],
    ['Fragment speed', speed(h.fragmentSpeed, metric)],
    ['Lethal radius', height(h.lethalRadius, metric)],
    ['Blast radius', height(h.blastRadius, metric) + ' (7 kPa)'],
    ...(h.craterRadius > 0 ? [['Crater', height(h.craterRadius * 2, metric) + ' across']] : []),
  ];
}
function armourRows(a, metric) {
  if (a.material) return [
    ['Wall', VERDICT[a.outcome] ?? a.outcome],
    ['Speed at wall', speed(a.speed, metric)],
    ['Reaches', height(a.depth, metric) + ' deep'],
    ...(a.outcome === 'perforated' ? [['Speed through', speed(a.vResidual, metric)]] : []),
    ...(a.tank ? [['Effect', effectText(a.tank.effects)], ['Tank', a.tank.status]] : []),
  ];
  if (a.outcome === 'burst') return a.tank ? [['Area hit', a.tank.area], ['Effect', effectText(a.tank.effects)], ['Tank', a.tank.status]] : [];
  return [
    ['Plate', VERDICT[a.outcome] + (a.shattered ? ', shot shattered' : '')],
    ['Speed at plate', speed(a.speed, metric)],
    ['Limit speed', speed(a.vLimit, metric)],
    ...(a.outcome === 'perforated' ? [['Speed through', speed(a.vResidual, metric)]] : []),
    ['Angle to normal', angleDeg(a.theta)],
    ...(a.tank ? [['Area hit', a.tank.area], ['Effect', effectText(a.tank.effects)], ['Tank', a.tank.status]] : []),
  ];
}

/** Pure: the rows for a shot, from the two events. */
export function rows(impact, result, metric) {
  if (!impact) return [['Range', '--'], ['Time of flight', '--'], ['Drop', '--'], ['Remaining velocity', '--'], ['Angle of fall', '--']];
  // drop below the line of departure at the point of impact: range * tan(elevation) minus the height reached
  const drop = result ? impact.rangeFlat * Math.tan(result.elevation) - impact.pos.y : null;
  return [
    ['Range', distance(impact.rangeFlat, metric)],
    ['Time of flight', seconds(impact.timeOfFlight)],
    ['Drop', drop === null ? '--' : height(drop, metric)],
    ['Remaining velocity', speed(impact.speed, metric)],
    ['Angle of fall', angleDeg(impact.angle)],
    ...(result ? [['Drift', driftText(impact, result, metric)]] : []),
    ...(result ? [['Fired at', arc(toMinutes(result.elevation))]] : []),
    ...(result?.armour ? armourRows(result.armour, metric) : []),
    ...(result?.he ? heRows(result.he, metric) : []),
  ];
}

/** Wire a table body element to a bus. Returns {setMetric, clear}. */
export function bindNumbers(bus, tbody) {
  let impact = null, result = null, metric = false;
  const draw = () => {
    tbody.replaceChildren(...rows(impact, result, metric).map(([k, v]) => {
      const tr = document.createElement('tr'), th = document.createElement('th'), td = document.createElement('td');
      th.textContent = k; td.textContent = v; tr.append(th, td); return tr;
    }));
  };
  bus.on(EVENTS.impact, (e) => { impact = e; result = null; });
  bus.on(EVENTS.shotResult, (e) => { result = e; draw(); });
  draw();
  return { setMetric(m) { metric = m; draw(); }, clear() { impact = result = null; draw(); } };
}
