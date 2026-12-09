// Sight optics (task 2.L4), pure maths so Node can test it. The telescope's graticule has range marks
// (how far to hold the crosshair above the target) and lead marks (how far ahead of a crossing
// target to aim). The marks come from the same physics the shot flies with, so they are right by
// construction for the round the graticule is made for.
import { solveElevation, shoot } from '../sim/solve.js';

const YD = 0.9144, MPH = 0.44704;

/**
 * The graticule for one round: elevation (rad above the line of sight's zero) for each range mark,
 * and the lead angle for each lead mark at a reference range.
 * @param {{sight:{graticuleRanges:number[], leadMarks:number[]}}} gun  loaded gun data (SI)
 * @param {object} round  projectile for sim/solve
 * @param {{leadRangeYd?:number}} [opt]
 * @returns {{range:{yd:number, elev:number}[], lead:{mph:number, angle:number}[]}}
 */
export function graticule(gun, round, { leadRangeYd = 1000 } = {}) {
  const range = gun.sight.graticuleRanges.map((yd) => ({ yd, elev: solveElevation(round, yd * YD) }));
  const tof = shoot(round, solveElevation(round, leadRangeYd * YD)).time;
  const lead = gun.sight.leadMarks.map((mph) => ({ mph, angle: Math.atan((mph * MPH * tof) / (leadRangeYd * YD)) }));
  return { range, lead };
}

/**
 * Screen positions (pixels from the crosshair; +y down, +x right) of the marks in a sight view with
 * the given vertical field of view. Marks are angles, so position = tan(angle) / tan(fov/2) * height/2.
 */
export function markPixels(grat, fovRad, heightPx) {
  const k = (heightPx / 2) / Math.tan(fovRad / 2);
  return {
    range: grat.range.map((m) => ({ yd: m.yd, y: Math.tan(m.elev) * k })),   // a longer range needs more elevation: its mark sits lower, and the target is laid on it
    lead: grat.lead.map((m) => ({ mph: m.mph, x: Math.tan(m.angle) * k })),
  };
}


/**
 * Lead marks for the range the gun is laid for: the angle a crossing target moves during the flight is speed x time of flight / range,
 * and that ratio changes with range (the shell is slower and later at long range), so the marks follow the laid elevation.
 */
export function leadMarks(gun, round, rangeYd) {
  const tof = shoot(round, solveElevation(round, rangeYd * YD)).time;
  return gun.sight.leadMarks.map((mph) => ({ mph, angle: Math.atan((mph * MPH * tof) / (rangeYd * YD)) }));
}
