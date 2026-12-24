// The game's clock: it stands still while the page is hidden (another tab, a minimised window, the app in the background), so nothing goes on that the
// player cannot see. Anything timed in a scenario uses now(), later() and cancel() in place of performance.now(), setTimeout and clearTimeout.
// The engine stops drawing by itself (ui/lifecycle.js); loading and the page's own housekeeping keep the browser's timers.

/** @param {{time: () => number, set: Function, clear: Function}} host the real clock and timers (handed in, so it can be tested) */
export function createClock({ time, set, clear }) {
  let lost = 0, stoppedAt = null, ids = 0; const waiting = new Map();   // lost: how long it has stood still so far (ms)
  const now = () => (stoppedAt ?? time()) - lost;
  const arm = (id, w) => { w.h = set(() => { waiting.delete(id); w.fn(); }, Math.max(0, w.due - now())); };
  return {
    now,
    later(fn, ms = 0) { const id = ++ids, w = { fn, due: now() + ms, h: null }; waiting.set(id, w); if (stoppedAt === null) arm(id, w); return id; },
    cancel(id) { const w = waiting.get(id); if (!w) return; if (w.h !== null) clear(w.h); waiting.delete(id); },
    pause() { if (stoppedAt !== null) return; stoppedAt = time(); for (const w of waiting.values()) { clear(w.h); w.h = null; } },
    resume() { if (stoppedAt === null) return; lost += time() - stoppedAt; stoppedAt = null; for (const [id, w] of waiting) arm(id, w); },
    get paused() { return stoppedAt !== null; },
    /** How long the clock has stood still in all: takes a time from the screen (a frame callback's) to the game's. */
    get lost() { return lost; },
  };
}

export const clock = createClock({ time: () => performance.now(), set: (f, ms) => setTimeout(f, ms), clear: (h) => clearTimeout(h) });
export const { now, later, cancel } = clock;
if (typeof document !== 'undefined') {
  const follow = () => { if (document.hidden) clock.pause(); else clock.resume(); };
  document.addEventListener('visibilitychange', follow); follow();
}
