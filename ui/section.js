// The cutaway (task 4.B1): a side section through the plate along the shot, drawn on a small canvas.
// It shows the plate at its angle, the shot's path in and out, and what became of it: a hole and plug,
// a dent with the depth it reached, or a skid. All geometry comes from the armour result; nothing is invented here.

/** Pure: the numbers the drawing needs, so a test can check them. */
export function sectionGeometry(a, plate) {
  const e = plate ? plate.e : 0.05, th = a.theta;
  const along = e / Math.cos(Math.min(th, 1.45));                      // the path length through the plate if it goes straight through
  // how deep a stopped shot got: in proportion to how much of the limit energy it used, up to the full path
  const depth = a.outcome === 'stopped' ? Math.min(1, a.energyFraction * a.energyFraction) * along * 0.9 : a.outcome === 'perforated' ? along : 0;
  return { e, theta: th, along, depth, eEff: a.eEff };
}

/** @param {HTMLCanvasElement} canvas */
export function createSection(canvas) {
  const g = canvas.getContext('2d');
  function draw(a, plate) {
    const W = canvas.width = 300, H = canvas.height = 130, geo = sectionGeometry(a, plate);
    g.clearRect(0, 0, W, H); g.fillStyle = '#efe6c4'; g.fillRect(0, 0, W, H);
    // the plate: a slab seen edge-on, drawn upright and tilted so the shot comes in from the left at its true angle to the normal
    const cx = 160, cy = 68, scale = 520, pw = Math.max(5, Math.min(60, geo.e * scale)), ph = 100;
    g.save(); g.translate(cx, cy);
    g.fillStyle = '#6d7276'; g.strokeStyle = '#2d3033'; g.lineWidth = 1.5; g.fillRect(-pw / 2, -ph / 2, pw, ph); g.strokeRect(-pw / 2, -ph / 2, pw, ph);
    g.strokeStyle = 'rgba(255,255,255,.18)'; for (let y = -ph / 2 + 8; y < ph / 2; y += 8) { g.beginPath(); g.moveTo(-pw / 2, y); g.lineTo(pw / 2, y); g.stroke(); }
    const th = a.theta, dx = Math.cos(th), dy = Math.sin(th), len = 120;   // the shot travels along (cos th, sin th) in section, normal is the x axis
    const ax = -pw / 2, ay = 0;                                            // where it touches the front face
    g.lineWidth = 3; g.lineCap = 'round';
    g.strokeStyle = '#b3261e'; g.beginPath(); g.moveTo(ax - len * dx, ay - len * dy); g.lineTo(ax, ay); g.stroke();
    if (a.outcome === 'perforated') {
      const ex = pw / 2 + 0, ey = (pw) * Math.tan(th) * 0; g.beginPath(); g.moveTo(ax, ay); g.lineTo(pw / 2, pw * dy / dx); g.stroke();
      const k = Math.max(0.3, a.vResidual / a.speed); g.beginPath(); g.moveTo(pw / 2, pw * dy / dx); g.lineTo(pw / 2 + 70 * k * dx, pw * dy / dx + 70 * k * dy); g.stroke();
      g.fillStyle = '#2d3033'; g.fillRect(pw / 2 - 1, pw * dy / dx - 5, 8, 10);                 // the plug pushed out of the back
    } else if (a.outcome === 'stopped') {
      const d = Math.min(pw, geo.depth * scale * Math.cos(th));
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + d, ay + d * dy / dx); g.stroke();
      if (a.energyFraction > 0.64) { g.fillStyle = '#5a5f63'; g.beginPath(); g.arc(pw / 2 + 4 * a.energyFraction, d * dy / dx, 7 * a.energyFraction, -Math.PI / 2, Math.PI / 2); g.fill(); }   // a bulge on the back
    } else {
      const rx = Math.cos(th), ry = -Math.sin(th); g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax - 80 * rx, ay + 80 * ry * 0.0 - 80 * Math.sin(th) * 0.9); g.stroke();   // off the face
    }
    g.restore();
    g.fillStyle = '#2d2a20'; g.font = '11px "Courier New", monospace'; g.textBaseline = 'top';
    g.fillText(`${(geo.e * 1000).toFixed(0)} mm plate, ${(th * 180 / Math.PI).toFixed(0)}° to normal, ${(geo.eEff * 1000).toFixed(0)} mm effective`, 6, 4);
    canvas.hidden = false;
  }
  return { draw, clear() { canvas.hidden = true; } };
}
