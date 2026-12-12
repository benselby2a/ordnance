// Export and import of everything the game keeps on the device (settings, best stars, the shot log) as one JSON file, so it can be
// moved to another browser or kept as a backup. Pure apart from the storage object it is given, so it is tested in Node.
import { parseLog } from '../sim/shotlog.js';

export const KEYS = ['ord-ui', 'ord-best', 'ord-log', 'ord-results', 'ord-fired'];
const MAX_BYTES = 5 * 1024 * 1024;

/** The text of a backup file for what `storage` (a localStorage) holds. */
export function exportData(storage, now = new Date()) {
  const data = {};
  for (const k of KEYS) { const v = storage.getItem(k); if (v != null) data[k] = v; }
  return JSON.stringify({ app: 'ordnance', format: 1, saved: now.toISOString(), data }, null, 1);
}

const isPlainObject = (x) => x && typeof x === 'object' && !Array.isArray(x);

/** Check a backup file's text. Returns {ok:true, data:{key:string}, shots:number} or {ok:false, error}. Nothing is trusted: unknown keys are dropped, the log is cleaned. */
export function parseBackup(text) {
  if (typeof text !== 'string' || text.length > MAX_BYTES) return { ok: false, error: 'That file is too big to be a save file.' };
  let j; try { j = JSON.parse(text); } catch { return { ok: false, error: 'That is not a save file (it is not valid JSON).' }; }
  if (!isPlainObject(j) || j.app !== 'ordnance' || !isPlainObject(j.data)) return { ok: false, error: 'That is not an Ordnance save file.' };
  const data = {}; let shots = 0;
  for (const k of KEYS) {
    const raw = j.data[k]; if (raw == null) continue;
    if (typeof raw !== 'string') return { ok: false, error: `The save file's ${k} is damaged.` };
    let v; try { v = JSON.parse(raw); } catch { return { ok: false, error: `The save file's ${k} is damaged.` }; }
    if (k === 'ord-log') { const log = parseLog(raw); shots = log.length; data[k] = JSON.stringify(log); }
    else if (isPlainObject(v)) data[k] = JSON.stringify(v);
    else return { ok: false, error: `The save file's ${k} is damaged.` };
  }
  if (!Object.keys(data).length) return { ok: false, error: 'The save file holds nothing to restore.' };
  return { ok: true, data, shots };
}

/** Replace what the game keeps with the checked data from parseBackup. Keys the file lacks are left as they are. */
export function applyBackup(storage, data) { for (const k of KEYS) if (data[k] != null) storage.setItem(k, data[k]); }
