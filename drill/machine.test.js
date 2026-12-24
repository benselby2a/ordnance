import { test } from 'node:test';
import assert from 'node:assert/strict';
import gunData from '../data/guns/qf6pdr.js';
import { load } from '../data/load.js';
import { createDrill } from './machine.js';

const gun = load(gunData, 'gun');
const mk = (over = {}, seed = 1) => createDrill({ ...gun, firing: { ...gun.firing, ...over } }, { seed, rounds: ['ap', 'apcbc'] });
const types = (r) => r.events.map((e) => e.type);

test('the gun data loads with sources and SI units', () => {
  assert.ok(Math.abs(gun.calibre - 0.057) < 1e-12);
  assert.ok(Math.abs(gun.limits.elevationMax - 15 * Math.PI / 180) < 1e-12);
  assert.equal(gun.drill.length, 8);
});

test('the full drill: open, choose, load, fire, open, load, fire', () => {
  const d = mk({ misfireProbability: 0, hangfireProbability: 0 });
  assert.equal(d.can('fire').ok, false);                          // breech closed, nothing loaded
  assert.deepEqual(types(d.do('openBreech', {}, 0)), ['breechOpened']);
  assert.equal(d.do('chooseRound', { round: 'ap' }, 1).ok, true);
  assert.deepEqual(types(d.do('load', {}, 2)), ['loaded', 'breechClosed']);   // home: the breech closes itself
  assert.equal(d.state.breech, 'closed'); assert.equal(d.state.cocked, true);
  assert.deepEqual(types(d.do('fire', {}, 4)), ['fired']);
  assert.equal(d.state.chamber.kind, 'case');                      // the case stays in until the breech is opened
  assert.equal(d.do('fire', {}, 5).ok, false);
  assert.deepEqual(types(d.do('openBreech', {}, 6)), ['caseEjected', 'breechOpened']);
  assert.equal(d.do('load', {}, 7).ok, true);
  assert.equal(d.do('fire', {}, 9).ok, true);
  assert.equal(d.state.shots, 2);
});

test('failure: loading with the breech closed, or with no round chosen, or into a full chamber', () => {
  const d = mk();
  assert.match(d.do('load', {}, 0).reason, /breech is not open/);
  d.do('openBreech', {}, 0);
  assert.match(d.do('load', {}, 1).reason, /no round has been chosen/);
  assert.match(d.do('chooseRound', { round: 'apds' }, 1).reason, /not available/);
  d.do('chooseRound', { round: 'ap' }, 1); d.do('load', { short: true }, 2);
  assert.match(d.do('load', {}, 3).reason, /breech is not open|chamber is not empty/);
});

test('failure: a round pushed short will not let the breech close, and cannot be fired', () => {
  const d = mk();
  d.do('openBreech', {}, 0); d.do('chooseRound', { round: 'ap' }, 1);
  assert.deepEqual(types(d.do('load', { short: true }, 2)), ['loaded']);
  assert.equal(d.state.breech, 'open');
  const c = d.do('closeBreech', {}, 3);
  assert.equal(c.ok, false); assert.match(c.reason, /not home/);
  assert.equal(d.can('fire').ok, false);
  // opening unloads the short round; it can then be loaded properly
  assert.deepEqual(types(d.do('unload', {}, 4)), ['roundUnloaded']);
  assert.equal(d.do('load', {}, 5).ok, true); assert.equal(d.state.breech, 'closed');
});

test('failure: a misfire leaves the round in; recocking and firing again works; opening unloads it', () => {
  const d = mk({ misfireProbability: 1, hangfireProbability: 0 });
  d.do('openBreech', {}, 0); d.do('chooseRound', { round: 'ap' }, 1); d.do('load', {}, 2);
  const r = d.do('fire', {}, 3);
  assert.deepEqual(types(r), ['misfire']);
  assert.equal(d.state.chamber.kind, 'live');
  assert.equal(d.safeToOpen(10), false); assert.equal(d.safeToOpen(64), true);
  assert.equal(d.can('fire').ok, false);                           // not cocked after the failed strike
  assert.equal(d.do('recock', {}, 5).ok, true);
  assert.deepEqual(types(d.do('openBreech', {}, 70)), ['roundUnloaded', 'breechOpened']);
});

test('failure: a hangfire fires late; opening the breech before then is reported as dangerous', () => {
  const d = mk({ misfireProbability: 0, hangfireProbability: 1, hangfireDelay: 2 });
  d.do('openBreech', {}, 0); d.do('chooseRound', { round: 'ap' }, 1); d.do('load', {}, 2);
  const r = d.do('fire', {}, 3); assert.equal(types(r)[0], 'hangfire');
  const e = d.do('openBreech', {}, 3.0000001);               // the delay is drawn from [0, 2): the round is still burning
  assert.ok(e.events.some((x) => x.type === 'danger'));
  // and one that is left alone goes off by itself
  const d2 = mk({ misfireProbability: 0, hangfireProbability: 1, hangfireDelay: 2 });
  d2.do('openBreech', {}, 0); d2.do('chooseRound', { round: 'ap' }, 1); d2.do('load', {}, 2); d2.do('fire', {}, 3);
  const late = d2.tick(10); assert.deepEqual(late.map((x) => x.type), ['fired']); assert.equal(late[0].delayed, true);
  assert.equal(d2.state.shots, 1);
});

test('the same seed gives the same failures', () => {
  const run = (seed) => { const d = mk({ misfireProbability: 0.3, hangfireProbability: 0.3 }, seed); const out = [];
    for (let i = 0; i < 20; i++) {
      d.do('openBreech', {}, i * 100);
      d.do('chooseRound', { round: 'ap' }, i * 100 + 1);
      d.do('load', {}, i * 100 + 2);
      out.push(types(d.do('fire', {}, i * 100 + 3))[0]);
    }
    return out.join(); };
  assert.equal(run(5), run(5)); assert.notEqual(run(5), run(6));
});

test('a hangfire cannot be recocked or fired again while it is burning, and a late round fires only once', () => {
  const d = mk({ misfireProbability: 0, hangfireProbability: 1, hangfireDelay: 2 });
  d.do('openBreech', {}, 0); d.do('chooseRound', { round: 'ap' }, 1); d.do('load', {}, 2); d.do('fire', {}, 3);
  assert.match(d.do('recock', {}, 3.1).reason, /hangfire is still burning/);
  assert.match(d.do('fire', {}, 3.2).reason, /hangfire is still burning|not cocked/);
  d.tick(10); assert.equal(d.state.shots, 1);
});

test('a hangfire that goes off before a refused step is still reported', () => {
  const d = mk({ misfireProbability: 0, hangfireProbability: 1, hangfireDelay: 2 });
  d.do('openBreech', {}, 0); d.do('chooseRound', { round: 'ap' }, 1); d.do('load', {}, 2); d.do('fire', {}, 3);
  const r = d.do('recock', {}, 10);
  assert.equal(r.ok, false); assert.deepEqual(r.events.map((e) => e.type), ['fired']);
});

test('opening the breech before the safe wait after a misfire is reported as dangerous', () => {
  const d = mk({ misfireProbability: 1, hangfireProbability: 0, safeWait: 60 });
  d.do('openBreech', {}, 0); d.do('chooseRound', { round: 'ap' }, 1); d.do('load', {}, 2); d.do('fire', {}, 3);
  assert.ok(d.do('openBreech', {}, 10).events.some((e) => e.type === 'danger'));
});

test('a round can stick short on its own at the harder levels; ramming it home closes the breech', async () => {
  const { load } = await import('../data/load.js');
  const gunData = (await import('../data/guns/qf6pdr.js')).default;
  const gun = load(gunData, 'gun');
  gun.firing.stickProbability = 1;   // always, for the test
  const d = createDrill(gun, { seed: 1, rounds: ['ap'], selected: 'ap' });
  d.do('openBreech', {}, 1);
  const r = d.do('load', { stickScale: 1 }, 2);
  assert.ok(r.events.some((e) => e.type === 'stuck'));
  assert.equal(d.do('closeBreech', {}, 3).ok, false);
  assert.equal(d.can('ram').ok, true);
  d.do('ram', {}, 4);
  assert.equal(d.state.breech, 'closed'); assert.equal(d.state.chamber.home, true); assert.equal(d.state.cocked, true);
  // at the Recruit level (scale 0) it never sticks
  const d2 = createDrill(gun, { seed: 1, rounds: ['ap'], selected: 'ap' });
  d2.do('openBreech', {}, 1); const r2 = d2.do('load', { stickScale: 0 }, 2);
  assert.ok(!r2.events.some((e) => e.type === 'stuck'));
});
