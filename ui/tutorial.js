// The tutorial: which instruction to show now, from the drill's state. Pure, so it is tested in Node.
// st: the drill state ({breech, chamber, selected, cocked, pending}); ctx: {chosen} the player has chosen a round, {laid} the gun has been laid, {fired} a shot has been fired.
// `tab` is the panel tab that holds the controls for the step.
export const TUTORIAL_STEPS = 6;

/** @returns {{i:number, of:number, text:string, done:boolean}} */
export function tutorialStep(st, ctx) {
  const mk = (i, text, done = false, tab = null, hi = '') => ({ i, of: TUTORIAL_STEPS, text, done, tab, hi });   // hi: a selector for the controls to press, which the app highlights
  if (ctx.fired && !st.pending) return mk(6, 'That was your first shot. The report shows where it hit and whether it got through. Settings, then Shot log, lets you replay or share any shot.', true);
  if (st.pending) return mk(5, 'The round is on its way. Watch it fly.');
  if (st.breech === 'closed') {
    if (!st.chamber || st.chamber.kind === 'case') return mk(1, 'Step 1 of 5: press OPEN BREECH. A gun is loaded from the rear. Tip: click and drag (or swipe) the view to look around the gun.', false, null, '[data-step="openBreech"]');
    if (!ctx.laid) return mk(4, ctx.view === 'sight' ? 'Step 4 of 5: lay the gun. The tank is off to one side: tap the TRAV arrows to swing the crosshair onto it, then the ELEV up arrow a few times to raise the barrel a little (it is only 100 yd away). You can also click and drag, or swipe, anywhere on the screen to aim the gun, and pinch or scroll to zoom in.' : 'Step 4 of 5: lay the gun. Press the camera button to go to the sight, where the target is. The tank is off to one side, so you will have to aim at it.', false, 'view', ctx.view === 'sight' ? '[aria-label^=\"Traverse\"], [aria-label=\"Elevation up one minute\"]' : '#snap');
    return st.cocked ? mk(5, 'Step 5 of 5: press FIRE.', false, null, '.ctl-fire') : mk(5, 'Press RECOCK, then FIRE.', false, null, '[data-step="recock"]');
  }
  if (!st.chamber && !ctx.chosen) return mk(2, 'Step 2 of 5: choose your ammunition. Tap the ammo button beside LOAD, then AP (armour-piercing), the round for tanks.', false, 'ammo', '#ammo-btn, .ammo-menu .chip[data-round="ap"]');
  if (!st.chamber) return mk(3, 'Step 3 of 5: press LOAD to put the round in the breech.', false, null, '[data-step="load"]');
  return st.chamber.home ? mk(3, 'Step 3 of 5: the round is home. Press CLOSE BREECH.', false, null, '[data-step="closeBreech"]') : mk(3, 'Step 3 of 5: press RAM HOME to push the round into the chamber.', false, null, '[data-step="ram"]');
}
