// The tutorial: which instruction to show now, from the drill's state. Pure, so it is tested in Node.
// st: the drill state ({breech, chamber, selected, cocked, pending}); ctx: {chosen} the player has chosen a round, {laid} the gun has been laid, {fired} a shot has been fired.
// `tab` is the panel tab that holds the controls for the step.
export const TUTORIAL_STEPS = 6;

/** @returns {{i:number, of:number, text:string, done:boolean}} */
export function tutorialStep(st, ctx) {
  const mk = (i, text, done = false, tab = null) => ({ i, of: TUTORIAL_STEPS, text, done, tab });
  if (ctx.fired && !st.pending) return mk(6, 'That was your first shot. The report shows where it hit and whether it got through. Settings, then Shot log, lets you replay or share any shot.', true);
  if (st.pending) return mk(5, 'The round is on its way. Watch it fly.');
  if (st.breech === 'closed') {
    if (!st.chamber || st.chamber.kind === 'case') return mk(1, 'Step 1 of 5: press OPEN BREECH. A gun is loaded from the rear.');
    if (!ctx.laid) return mk(4, 'Step 4 of 5: lay the gun. Press the camera button to go to the sight, then tap the ELEV up arrow a few times to raise the barrel a little (or drag the elevation handwheel): the target is only 100 yd away.', false, 'view');
    return mk(5, st.cocked ? 'Step 5 of 5: press FIRE.' : 'Press RECOCK, then FIRE.');
  }
  if (!st.chamber && !ctx.chosen) return mk(2, 'Step 2 of 5: choose your ammunition. Tap the ammo button beside LOAD, then AP (armour-piercing), the round for tanks.', false, 'ammo');
  if (!st.chamber) return mk(3, 'Step 3 of 5: press LOAD to put the round in the breech.');
  return st.chamber.home ? mk(3, 'Step 3 of 5: the round is home. Press CLOSE BREECH.') : mk(3, 'Step 3 of 5: press RAM HOME to push the round into the chamber.');
}
