// Finished-scenario results: what the player did when the target went down. Pure, so it is tested in Node.
// Stored under localStorage 'ord-results' as a list, newest last, capped so it cannot grow without end.
export const CAP = 60;

/** @returns {{scn:string,title:string,t:number,shots:number,hits:number,stars:number,year:number|null}[]} read defensively */
export function parseResults(text) {
  try {
    const a = JSON.parse(text);
    if (!Array.isArray(a)) return [];
    return a.filter((r) => r && typeof r.scn === 'string' && Number.isFinite(r.shots)).map((r) => ({
      scn: r.scn, title: String(r.title ?? r.scn), t: Number(r.t) || 0, shots: r.shots | 0, hits: r.hits | 0,
      stars: Number.isInteger(r.stars) && r.stars >= 0 && r.stars <= 3 ? r.stars : 0, year: Number.isFinite(r.year) ? r.year : null,
    })).slice(-CAP);
  } catch { return []; }
}

export const addResult = (list, r) => [...list, r].slice(-CAP);

/** The lines the game over card shows. `challenge` is true for scenarios scored in stars. */
export function summarise(r, challenge, stars) {
  const acc = r.shots ? Math.round(100 * r.hits / r.shots) : 0;
  return [
    ['Shots fired', String(r.shots)],
    ['Hits on target', `${r.hits} (${acc}%)`],
    [challenge ? 'Stars' : 'Result', challenge ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : 'Target destroyed'],
  ];
}
