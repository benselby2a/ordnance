// Draws the app icons with no image files as input: a gun-sight reticle on dark paper, written as PNG (zlib is in Node).
// Run: node tools/make-icons.mjs   -> icons/icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

const BG = [47, 45, 38], PAPER = [232, 223, 196], RED = [179, 38, 30], INK = [28, 26, 23];

/** Colour at (u, v) in -1..1 (art box), or null for the background. */
function art(u, v) {
  const r = Math.hypot(u, v);
  if (r < 0.1) return RED;
  if (Math.abs(r - 0.62) < 0.05) return PAPER;                                  // the sight's tube
  if (Math.abs(r - 0.3) < 0.018) return PAPER;                                  // inner ring
  if ((Math.abs(u) < 0.022 && r < 0.62 && r > 0.14) || (Math.abs(v) < 0.022 && r < 0.62 && r > 0.14)) return PAPER;   // crosshair
  for (const k of [0.38, 0.46, 0.54]) if (Math.abs(u) < 0.045 && Math.abs(v - k) < 0.012) return PAPER;               // range ticks below
  return null;
}

function png(size, scale, full) {
  const SS = 3, raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const u = (((x + (sx + 0.5) / SS) / size) * 2 - 1) / scale, v = (((y + (sy + 0.5) / SS) / size) * 2 - 1) / scale;
        const c = art(u, v) || BG; r += c[0]; g += c[1]; b += c[2];
      }
      const o = y * (size * 4 + 1) + 1 + x * 4, n = SS * SS;
      raw[o] = Math.round(r / n); raw[o + 1] = Math.round(g / n); raw[o + 2] = Math.round(b / n); raw[o + 3] = 255;
    }
  }
  const chunk = (type, data) => { const t = Buffer.from(type), len = Buffer.alloc(4); len.writeUInt32BE(data.length); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])) >>> 0); return Buffer.concat([len, t, data, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const out = new URL('../icons/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const [name, size, scale] of [['icon-192.png', 192, 0.96], ['icon-512.png', 512, 0.96], ['icon-maskable-512.png', 512, 0.72], ['apple-touch-icon.png', 180, 0.9]]) {
  writeFileSync(new URL(name, out), png(size, scale));
  console.log('wrote icons/' + name);
}
