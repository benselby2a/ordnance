// The drill state machine (task 2.L2). It reads the step list from the gun's data file (steps,
// their `requires`, durations and failure chances) and keeps the gun's firing state: breech,
// chamber, cocking, and what happened on the last shot. No rendering, no clock of its own: every
// call carries the time `t` (s), so Node tests walk the whole drill and replays are exact.
//
// State vocabulary used by `requires`: breechOpen, breechClosed, chamberEmpty, chamberHasLive,
// chamberHasCase, roundSelected, roundHome, cocked, noPending (no hangfire still burning).
import { stream } from '../core/rng.js';

const CONDITIONS = {
  breechOpen: (s) => s.breech === 'open',
  breechClosed: (s) => s.breech === 'closed',
  chamberEmpty: (s) => s.chamber === null,
  chamberOccupied: (s) => s.chamber !== null,
  chamberHasLive: (s) => s.chamber !== null && s.chamber.kind === 'live',
  chamberHasCase: (s) => s.chamber !== null && s.chamber.kind === 'case',
  roundSelected: (s) => s.selected !== null,
  roundShort: (s) => s.chamber !== null && s.chamber.kind === 'live' && !s.chamber.home,
  roundHome: (s) => s.chamber !== null && s.chamber.home,
  cocked: (s) => s.cocked,
  noPending: (s) => s.pending === null,
};
const WHY = {
  breechOpen: 'the breech is not open', breechClosed: 'the breech is not closed', chamberEmpty: 'the chamber is not empty',
  chamberOccupied: 'there is nothing in the chamber to take out', chamberHasLive: 'there is no live round in the chamber', chamberHasCase: 'there is no case in the chamber',
  roundSelected: 'no round has been chosen', roundHome: 'the round is not home', roundShort: 'the round is already home', cocked: 'the gun is not cocked', noPending: 'a hangfire is still burning',
};

/**
 * @param {object} gun  the loaded gun data (SI), with `drill` and `firing`
 * @param {{seed:number, rounds:string[]}} cfg  the shot seed and the round ids available (by date)
 */
export function createDrill(gun, { seed, rounds, selected }) {
  const steps = new Map(gun.drill.map((s) => [s.id, s]));
  const rng = stream(seed, 'drill');
  const s = { breech: 'closed', chamber: null, selected: selected ?? null, cocked: false, pending: null, failedAt: null, shots: 0 };

  const check = (id) => {
    const st = steps.get(id);
    if (!st) return { ok: false, reason: `unknown step ${id}` };
    for (const c of st.requires) if (!CONDITIONS[c](s)) return { ok: false, reason: WHY[c] };
    return { ok: true, step: st };
  };

  // A hangfire fires late: settle it if its time has come.
  function settle(t, events) {
    if (s.pending && t >= s.pending.at) {
      const p = s.pending; s.pending = null;
      s.chamber = { ...s.chamber, kind: 'case', home: true }; s.cocked = false; s.shots++;
      events.push({ type: 'fired', t: p.at, delayed: true, round: s.chamber.round });
    }
  }

  return {
    /** A copy of the state, for the UI and tests. */
    get state() { return { ...s, chamber: s.chamber && { ...s.chamber }, pending: s.pending && { ...s.pending } }; },
    steps: gun.drill,
    /** Can this step be done now? {ok, reason}. */
    can(id) { return check(id); },
    /**
     * Do a step at time t. Returns {ok, reason, events, duration}. `args`: chooseRound {round},
     * load {short: true if pushed short}.
     */
    do(id, args = {}, t = 0) {
      const events = [];
      settle(t, events);
      const c = check(id);
      if (!c.ok) return { ok: false, reason: c.reason, events, duration: 0 };   // events: a hangfire that went off first
      const dur = c.step.duration;
      switch (id) {
        case 'chooseRound':
          if (!rounds.includes(args.round)) return { ok: false, reason: `round ${args.round} is not available`, events, duration: 0 };
          s.selected = args.round; events.push({ type: 'roundChosen', t, round: args.round });
          break;
        case 'openBreech': {
          if (s.pending) {   // opening on a hangfire: the round is still burning
            events.push({ type: 'danger', t, reason: 'breech opened on a hangfire' });
          } else if (s.failedAt !== null && t - s.failedAt < gun.firing.safeWait && s.chamber && s.chamber.kind === 'live') {
            events.push({ type: 'danger', t, reason: 'breech opened before the safe wait after a misfire' });
          }
          s.failedAt = null;
          s.breech = 'open';
          if (s.chamber) { events.push({ type: s.chamber.kind === 'case' ? 'caseEjected' : 'roundUnloaded', t, round: s.chamber.round }); s.chamber = null; s.cocked = false; s.pending = null; }
          events.push({ type: 'breechOpened', t });
          break;
        }
        case 'load': {
          // a round can stick short on its own (fouled chamber, a bent rim): the chance can be scaled (0: never)
          const stuck = !!args.short || ((args.stickScale ?? 0) > 0 && gun.firing.stickProbability > 0 && rng() < gun.firing.stickProbability * args.stickScale);
          s.chamber = { kind: 'live', round: s.selected, home: !stuck };
          events.push({ type: 'loaded', t, round: s.selected, home: !stuck });
          if (stuck && !args.short) events.push({ type: 'stuck', t });
          if (s.chamber.home) { s.breech = 'closed'; s.cocked = true; events.push({ type: 'breechClosed', t: t + dur, auto: true }); }   // a round fully home closes the breech
          break;
        }
        case 'ram':
          s.chamber = { ...s.chamber, home: true }; s.breech = 'closed'; s.cocked = true;
          events.push({ type: 'rammed', t }, { type: 'breechClosed', t: t + dur, auto: true });
          break;
        case 'closeBreech':
          if (s.chamber && !s.chamber.home) return { ok: false, reason: WHY.roundHome + ': the breech will not close', events, duration: 0 };
          s.breech = 'closed'; s.cocked = s.chamber !== null; events.push({ type: 'breechClosed', t, auto: false });
          break;
        case 'unload':
          if (s.chamber === null) return { ok: false, reason: 'the chamber is empty', events, duration: 0 };
          events.push({ type: s.chamber.kind === 'case' ? 'caseEjected' : 'roundUnloaded', t, round: s.chamber.round });
          s.chamber = null; s.cocked = false;
          break;
        case 'recock':
          s.cocked = true; events.push({ type: 'cocked', t });
          break;
        case 'fire': {
          const f = gun.firing, u = rng();
          s.cocked = false;
          if (u < f.misfireProbability) { s.failedAt = t; events.push({ type: 'misfire', t, wait: f.safeWait }); }
          else if (u < f.misfireProbability + f.hangfireProbability) {
            const delay = f.hangfireDelay * rng();
            s.pending = { at: t + delay }; s.failedAt = t; events.push({ type: 'hangfire', t, delay, wait: f.safeWait });
          } else {
            s.chamber = { ...s.chamber, kind: 'case', home: true }; s.shots++;
            events.push({ type: 'fired', t, delayed: false, round: s.chamber.round });
          }
          break;
        }
        default: return { ok: false, reason: `step ${id} has no effect`, events, duration: 0 };
      }
      return { ok: true, reason: '', events, duration: dur };
    },
    /** The gun as it stood at the start: breech closed on an empty chamber, the first choice of round. */
    reset() { Object.assign(s, { breech: 'closed', chamber: null, selected: selected ?? null, cocked: false, pending: null, failedAt: null }); },
    /** Advance time with no step (a hangfire may go off). */
    tick(t) { const events = []; settle(t, events); return events; },
    /** True when it is safe to open after a failure at time `failedAt`. */
    safeToOpen(t) { return s.failedAt === null || t - s.failedAt >= gun.firing.safeWait; },
  };
}
