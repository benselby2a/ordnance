// What the game is about: the coach banner (the tutorial's next instruction, or a challenge's goal and verdict), the shot
// budget and stars, and the game over card with the kill camera. `d` carries the app's parts; its getters read what
// changes during play.
import { later, cancel } from './clock.js';
import { achieved, status as chStatus, starText, parseBest } from './challenges.js';
import { tutorialStep } from './tutorial.js';
import { describe } from './setup.js';
import { parseResults, addResult, summarise } from './results.js';
import { encodeLink } from '../sim/shotlog.js';
import { CAMPAIGNS } from '../data/campaigns.js';

export function createMission(d) {
  const { $, scn, gunYear, engine, drill, slots, targetSpecOf, saveSlot, placeTargets, placePlates, replayShot, applyView } = d;
  // ---- the coach banner: the tutorial's next instruction, or a challenge's goal, shots used and result
  const ch = scn.challenge ?? null;
  let chUsed = 0, chMet = false, chBusy = false, tutorDone = false, tutorSawReport = false;
  // a mission can have several targets on the range at once (scn.targets): the shot budget is shared and the mission is won when every one is down (or just the named one);
  // a 'hold' mission also fails if one reaches the gun
  const missionSpecs = scn.targets?.length > 1 ? scn.targets.map(targetSpecOf) : null; let breached = false, escaped = false;   // lost: one reached the gun, or one drove out of sight
  const namedIx = scn.objective === 'named' && missionSpecs ? Math.min(missionSpecs.length - 1, scn.named ?? missionSpecs.length - 1) : -1;
  const missionMet = () => (namedIx >= 0 ? !!slots[namedIx]?.met : slots.every((S) => S.met));
  const goalFor = (spec) => (scn.mission && spec?.kind !== 'wall' ? 'knockout' : ch.goal);   // in a mission a vehicle counts only when it is out of action, not merely pierced
  const HOLD_LINE_M = 100 * 0.9144;
  const tutorCtx = { chosen: false, laid: false, fired: false, view: 'crew' };
  const tutorTrav = () => (d.targetSpec?.zM ? Math.atan2(d.targetSpec.zM, d.targetSpec.rangeYd * 0.9144) * 10800 / Math.PI : 0);   // the target's bearing in minutes of arc: the tutorial wants the gun laid onto it
  let lastTutorStep = 0;
  // ---- game over: when the target is destroyed the result is stored, the stars are locked for the rest of the visit, and a card offers the menu or carrying on
  let finished = false, goPending = false, sessionShots = 0, sessionHits = 0, results = (() => { try { return parseResults(
    localStorage.getItem('ord-results') || '[]'); } catch { return []; } })();
  let goStars = 0, killRec = null, goShown = false;   // goShown: the "complete" card has been up, so End Scenario may show once it is closed
  function flagOver(stars) {
    if (finished) return;
    if (scn.tutorial) markDone();   // the tutorial's shot counts as done before the kill cam locks the stars
    finished = true; goPending = true; goStars = stars; killRec = d.lastRec; killShown = false;
    results = addResult(results, { scn: scn.id, title: scn.title.replace(/\s+[★☆]+$/, ''), t: Date.now(), shots: sessionShots, hits: sessionHits, stars: ch ? stars : 0, year: gunYear });
    if (!scn.tutorial) try { localStorage.setItem('ord-results', JSON.stringify(results)); } catch { /* storage full or off */ }
    if ($('card').hidden) later(tryGameOver, 700);   // otherwise the report's closing starts it
  }
  let goReplay = false, goTimer = 0, reportAfter = false, killShown = false, numSnap = '';   // reportAfter: the killing shot's replay comes first, then its report, then the card
  function tryGameOver() {
    if (!goPending || !$('card').hidden || d.shellUp || chBusy || d.inReplay || d.reportDue) return;   // reportDue: the shot's report has not shown yet (the killing shot's replay comes first, then it)
    goPending = false;
    if (killRec && !killShown) {   // the report is gone: the killing shot plays again in slower motion, and the card follows when the replay ends
      goReplay = true; replayShot(killRec); return;
    }
    showGameOver();
  }
  function showGameOver() {
    if (!(ch && d.cams.hasImpact)) applyView('crew', true);   // a won mission stays on the target   // the end of the game is seen from the crew view
    const r = results[results.length - 1], box = $('gameover');
    $('go-title').textContent = scn.tutorial ? 'Tutorial complete' : ch ? 'Challenge complete' : 'Target destroyed';
    $('go-sub').textContent = r.title;
    const body = $('go-body'); body.textContent = '';
    for (const [k, v] of summarise(r, !!ch, goStars)) { const row = body.insertRow(); row.insertCell().textContent = k; row.insertCell().textContent = v; }
    $('go-report').hidden = true; $('go-show').setAttribute('aria-expanded', 'false'); $('go-show').hidden = !killRec; $('go-replay').hidden = $('go-link').hidden = !killRec;
    box.hidden = false; goShown = true; coach(); engine.invalidate();
  }
  // the killing shot's report, replay and link, from the game over card
  const OUTCOME_TEXT = { perforation: 'Went through', ricochet: 'Ricochet', shatter: 'Shattered', failure: 'Failed', embedded: 'Stuck in the plate', ground: 'Hit the ground', burst: 'Burst' };
  function killReport() {
    const r = killRec, body = $('go-report'); body.textContent = '';
    if (!r) return;
    const len = (m) => d.metric ? `${Math.round(m)} m` : `${Math.round(m / 0.9144)} yd`, spd = (v) => d.metric ? `${Math.round(v)} m/s` : `${Math.round(v / 0.3048)} ft/s`;
    const rows = [['Round', r.round.toUpperCase()], ['Range', len(r.out.range)], ['Time of flight', r.out.tof.toFixed(2) + ' s'], ['Muzzle velocity', spd(r.mv)],
      ['Elevation', (r.elev / 60).toFixed(2) + '° up'], ['Outcome', OUTCOME_TEXT[r.out.outcome] ?? r.out.outcome], ['Striking speed', spd(r.out.vr)]];
    const t = d.tankState;
    if (t) {
      const fx = [t.fire && 'on fire', t.ammoBlown && 'ammunition exploded', t.wrecked && 'blown apart', t.dead?.length && `${t.dead.length} crew killed`, t.engineOut && 'engine out'].filter(Boolean);
      if (fx.length) rows.push(['Target', fx.join(', ')]);
    }
    for (const [k, v] of rows) { const row = body.insertRow(); row.insertCell().textContent = k; row.insertCell().textContent = v; }
  }
  $('go-show').addEventListener('click', () => { const rp = $('go-report'); if (rp.hidden) killReport(); rp.hidden = !rp.hidden; $('go-show').setAttribute('aria-expanded', String(!rp.hidden)); });
  $('go-replay').addEventListener('click', () => { if (!killRec) return; $('gameover').hidden = true; goReplay = true; replayShot(killRec); });
  $('go-link').addEventListener('click', () => {
    if (!killRec) return;
    const url = location.origin + location.pathname + '#s=' + encodeLink(killRec);
    (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(() => {
      $('go-link').textContent = 'Link copied';
      later(() => { $('go-link').textContent = 'Copy replay link'; }, 2500);
    }, () => {
      prompt('Copy this link', url);
    });
  });
  $('go-continue').addEventListener('click', () => { $('gameover').hidden = true; engine.invalidate(); });
  const campaignOfScn = () => CAMPAIGNS.find((k) => k.missions.some((m) => m.id === scn.id));
  { const sub = $('card-sub'); if (sub) sub.textContent = scn.title.replace(/\s+[★☆]+$/, ''); }   // the shot report is headed with the scenario, not always the proving ground
  // a campaign mission ends on its campaign's mission list
  function leaveToMenu() {
    try { const k = campaignOfScn(); if (k) sessionStorage.setItem('ord-opencamp', k.id); else sessionStorage.removeItem('ord-opencamp'); } catch { /* ignore */ }
    if (d.restartIfWaiting()) return;
    try { sessionStorage.removeItem('ord-started'); } catch { /* ignore */ }
    location.reload();
  }
  $('go-menu').addEventListener('click', leaveToMenu);
  $('endscn').addEventListener('click', leaveToMenu);
  let best = (() => { try { return parseBest(localStorage.getItem('ord-best') || '{}'); } catch { return {}; } })();
  const freeGoal = ['truck', 'halftrack'].includes(scn.target.kind) ? 'knockout' : 'perforate';
  function markDone(stars = 1) {
    if (finished || (best[scn.id] || 0) >= stars) return;
    best = { ...best, [scn.id]: stars };
    try { localStorage.setItem('ord-best', JSON.stringify(best)); } catch { /* ignore */ }
  }
  const GOALS = { perforate: 'Get a round through the armour.', knockout: 'Knock it out: set it on fire, or kill enough of its crew or wreck enough of its gun and drive that it cannot fight on.' };
  let hiNow = '';
  function highlight(sel) {   // ring the controls the tutorial wants pressed
    if (sel === hiNow) return; hiNow = sel;
    document.querySelectorAll('.tut-hi').forEach((e) => e.classList.remove('tut-hi'));
    if (sel) document.querySelectorAll(sel).forEach((e) => e.classList.add('tut-hi'));
  }
  const TANK_ICON = '<svg viewBox="0 0 38 22"><path class="tk" d="M3 15h32l-2 5H6zM9 15l2-5h14l3 5zM17 10l1-4h9v2h-6l-1 2z"/><path class="x" d="M5 2l28 18M33 2L5 20"/></svg>';
  function tgtIcons() {   // one tank icon per target of a mission; a red cross goes through each as it is destroyed
    const host = $('coach-tgts'); if (!host) return;
    const n = ch && missionSpecs ? slots.length : 0;
    if (host.children.length !== n) {
      host.innerHTML = '';
      for (let i = 0; i < n; i++) { const s = document.createElement('span'), mk = slots[i].targetSpec?.mark; s.innerHTML = TANK_ICON + (mk ? `<i>${mk}</i>` : ''); host.append(s); }
    }
    for (let i = 0; i < n; i++) host.children[i].classList.toggle('down', !!slots[i].met && !d.shellUp);
  }
  let coachTimer = 0, lastCoachKey = '';
  function coach() {
    const box = $('coach'), txt = $('coach-text'), btn = $('coach-btn'), btn2 = $('coach-btn2');
    let text = '', action = null, action2 = null;
    document.body.dataset.left = missionSpecs && !finished && !breached && !missionMet() ? '1' : '';   // targets still to deal with: the controls stay up under the shot report
    if (!$('card').hidden && scn.tutorial && tutorCtx.fired) tutorSawReport = true;
    if (d.inReplay || !$('card').hidden || !$('briefing').hidden) { box.hidden = true; return; }   // not over a replay, the shot report, or the scenario's introduction message (the banner waits until it is closed)
    if (scn.tutorial && !tutorDone) {
      tutorCtx.view = d.cams.view; const step = tutorialStep(drill.state, tutorCtx); text = step.text; highlight(step.hi);
      if (step.i !== lastTutorStep) { lastTutorStep = step.i; if (step.tab === 'ammo') d.panel.openAmmo(); }   // the ammunition step opens the ammo menu
      if (step.done) { markDone(); if (tutorSawReport) { tutorDone = true; highlight(''); box.hidden = true; return; } action = ['Got it', () => { tutorDone = true; coach(); }]; }   // the report has been read and closed: the last tip goes with it
    } else if (ch) {
      const st = chStatus(ch, chUsed, chMet && !breached);
      if (breached) {
        text = escaped ? 'It got away. Stop every vehicle before it leaves the road, then try again.' : 'It reached the gun. Hold the position, then try again.';
        action = ['Try again', challengeReset];
        action2 = ['Back to campaign', leaveToMenu];
      }
      else if (chBusy) text = `Shot ${chUsed} of ${ch.shots} is on its way.`;
      else if (st.state === 'won') { text = `Done in ${chUsed} shot${chUsed > 1 ? 's' : ''}: ${starText(st.stars)}${best[scn.id] ? `  Best ${starText(best[scn.id])}` : ''}`; }
      else if (st.state === 'lost') { text = 'Out of shots. '; action = ['Try again', challengeReset]; action2 = ['Back to campaign', leaveToMenu]; }
      else {
        text = `${missionSpecs ? (namedIx >= 0 ? `Knock out the ${describe(missionSpecs[namedIx], d.weather, d.metric).target.split(', ').slice(0, 2).join(' ')}. ` : `Targets down: ${slots.filter(
          (S) => S.met).length} of ${slots.length}. `) : ''}${missionSpecs && namedIx < 0 ? 'Knock out each: a hole alone is not enough. '
          : GOALS[ch.goal]} Shot ${chUsed + 1} of ${ch.shots}.${best[scn.id] ? `  Best ${starText(best[scn.id])}` : ''}`;
      }
    }
    if (!(scn.tutorial && !tutorDone)) highlight('');
    document.body.dataset.spent = ch && !chBusy && (breached || chStatus(ch, chUsed, chMet && !breached).state === 'lost') ? '1' : '';   // out of shots (or overrun): the controls go until Try again
    // won: only after the "complete" card has been up; lost: with the verdict
    {
      const over = goShown || (!!ch && !finished && !chBusy && (breached || chStatus(ch, chUsed, chMet && !breached).state === 'lost')), b = $('endscn');
      if (b) b.hidden = !over || scn.tutorial && !finished;
    }
    tgtIcons();
    box.hidden = !text;
    // a mission's status slides down for three seconds when it changes, then slides away; a verdict with a button, and the tutorial, stay up
    const auto = !!ch && !scn.tutorial && !action && !!text, key = text + '|' + (action ? action[0] : '');
    if (ch && chBusy && !breached) { /* a shot in the air: leave the banner as it is */ }
    else if (!auto) { cancel(coachTimer); box.classList.remove('away'); lastCoachKey = ''; }
    else if (key !== lastCoachKey) {
      lastCoachKey = key; cancel(coachTimer); box.classList.remove('away', 'drop'); void box.offsetWidth; box.classList.add('drop');
      coachTimer = later(() => { box.classList.remove('drop'); box.classList.add('away'); }, 3000);
    } txt.textContent = text; btn.hidden = !action;
    if (action) { btn.textContent = action[0]; btn.onclick = action[1]; }
    btn2.hidden = !action2; if (action2) { btn2.textContent = action2[0]; btn2.onclick = action2[1]; }
  }
  function challengeReset() {
    chUsed = 0;
    chMet = false;
    chBusy = false;
    breached = escaped = false;
    d.resetGun();   // the gun starts the scenario again too, as well as the targets
    if (missionSpecs) placeTargets(missionSpecs); else if (d.targetSpec) placePlates(d.targetSpec);
    coach();
  }
  function challengeShot(rec, tof, tankAfter) {
    chUsed++; const S = slots[d.cur]; saveSlot();
    if (achieved(goalFor(S.targetSpec), rec.out.outcome, tankAfter)) S.met = true;   // this target is down for good
    chMet = missionMet(); chBusy = true; coach();
    const win = () => {
      const st = chStatus(ch, chUsed, chMet);
      if (st.state === 'won' && !finished && st.stars > (best[scn.id] || 0)) {
        best = { ...best, [scn.id]: st.stars };
        try { localStorage.setItem('ord-best', JSON.stringify(best)); } catch { /* ignore */ }
      }
      if (st.state === 'won') flagOver(st.stars);
    };
    win();   // a winning shot is known the moment it is fired: flag it now so its replay comes before the shot report
    later(() => {   // the rest of the verdict waits for the shell to land
      chBusy = false; win();
      coach();
    }, 3500 + tof * 1000);
  }
  /** A shot the player fired (not a replay): counted, then judged by the kind of game this is. */
  function shotFired(rec, tof, tankAfter) {
    tutorCtx.fired = true;
    sessionShots++;
    if (rec.out.plate != null) sessionHits++;
    if (ch) challengeShot(rec, tof, tankAfter);
    else if (scn.tutorial) { if (rec.out.plate != null) flagOver(1); }   // the tutorial's first hit gets the kill camera too
    // a free scenario is done the first time its goal is met; game over only when a vehicle is really knocked out
    else if (achieved(freeGoal, rec.out.outcome, tankAfter)) { markDone(); if (achieved('knockout', rec.out.outcome, tankAfter)) flagOver(1); }
  }
  function noteLaid(aim) { if (aim.elev > 0 && Math.abs(aim.trav - tutorTrav()) < 100) tutorCtx.laid = true; }
  // ---- the kill camera: the winning shot is replayed, then its report, then the card
  /** The game is won and its killing shot is still to be shown. */
  const killCamDue = () => goPending && !!killRec;
  /** The shell of the killing shot has landed: replay it before the report. `replayed`: a shot has already been replayed. */
  function startKillCam(replayed) {
    if (!killCamDue() || replayed) return false;
    goReplay = reportAfter = true; numSnap = $('numbers').innerHTML; replayShot(killRec); return true;
  }
  /** End the kill camera's replay after `ms` unless it has ended itself. */
  function armKillCamEnd(ms) {
    if (goReplay) { cancel(goTimer); goTimer = later(() => { if (goReplay) d.endReplay(); }, ms); }
  }
  function replayEnded() {
    if (!goReplay) return;
    goReplay = false;
    cancel(goTimer);
    if (reportAfter) {
      reportAfter = false;
      killShown = true;
      later(() => { $('numbers').innerHTML = numSnap; d.showReport(); }, 400);   /* the replay cleared the figures: put back the ones of the real shot */
    } else later(showGameOver, 300);
  }
  return {
    coach, flagOver, tryGameOver, shotFired, markDone, leaveToMenu, noteLaid, killCamDue, startKillCam, armKillCamEnd, replayEnded, tutorCtx, missionSpecs,
    /** Still being fought: a vehicle that reaches the line, or drives out of sight, can still lose it. */
    get running() { return !!ch && !breached && !finished; },
    holdLine: HOLD_LINE_M,
    breach(away = false) { breached = true; if (away) escaped = true; coach(); },
    get breached() { return breached; },
    get finished() { return finished; },
    get best() { return best; },
    /** Let the banner drop in again, e.g. after the intro. */
    announce() { lastCoachKey = ''; coach(); },
  };
}
