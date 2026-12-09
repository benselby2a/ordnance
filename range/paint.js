// Procedural paint (graphics step 2): weathered metal drawn on a canvas, no image files. Deterministic: the same seed gives the
// same dirt. Returns a map and a bump map from the same drawing, so scratches and chips catch the light.
import * as THREE from 'three';

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const mix = (a, b, k) => { const r = (a >> 16) & 255, g = (a >> 8) & 255, bl = a & 255, r2 = (b >> 16) & 255, g2 = (b >> 8) & 255, b2 = b & 255; return (Math.round(r + (r2 - r) * k) << 16) | (Math.round(g + (g2 - g) * k) << 8) | Math.round(bl + (b2 - bl) * k); };

/**
 * @param {{base:number, seed?:number, size?:number, dust?:number, dustColour?:number, rust?:number, chips?:number, streaks?:number, panels?:boolean}} o
 *   dust: 0..1 how much sand has settled; rust: orange-brown patches; chips: bare metal where the paint has gone; streaks: rain and oil runs
 */
export function paintTextures({ base, seed = 1, size = 256, dust = 0.35, dustColour = 0xb09a6c, rust = 0.15, chips = 0.25, streaks = 0.5, panels = false } = {}) {
  const r = rng(seed), mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const col = mk(), bmp = mk(), g = col.getContext('2d'), b = bmp.getContext('2d');
  g.fillStyle = hex(base); g.fillRect(0, 0, size, size); b.fillStyle = '#808080'; b.fillRect(0, 0, size, size);
  // mottled paint: soft blotches a little lighter and darker
  for (let i = 0; i < 90; i++) { const x = r() * size, y = r() * size, rad = 8 + r() * 30, k = (r() - 0.5) * 0.18; g.fillStyle = hex(mix(base, k > 0 ? 0xffffff : 0x000000, Math.abs(k))); g.globalAlpha = 0.25; g.beginPath(); g.arc(x, y, rad, 0, 6.2832); g.fill(); }
  g.globalAlpha = 1;
  if (panels) { g.strokeStyle = 'rgba(0,0,0,0.35)'; b.strokeStyle = '#404040'; g.lineWidth = b.lineWidth = 1; for (const t of [0.0, 0.5]) { g.strokeRect(t * size + 1, 1, size / 2 - 2, size - 2); b.strokeRect(t * size + 1, 1, size / 2 - 2, size - 2); } }
  // streaks: thin vertical runs of dark or pale
  for (let i = 0; i < streaks * 60; i++) { const x = r() * size, y = r() * size * 0.7, len = 20 + r() * 90, dark = r() < 0.6; g.strokeStyle = dark ? 'rgba(20,16,10,0.16)' : 'rgba(210,200,170,0.14)'; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y + len); g.stroke(); }
  // dust: settles low (large v is the bottom of a face drawn upright) and in speckles everywhere
  const dg = g.createLinearGradient(0, 0, 0, size); dg.addColorStop(0, 'rgba(0,0,0,0)'); dg.addColorStop(0.55, 'rgba(0,0,0,0)'); dg.addColorStop(1, hex(dustColour));
  g.globalAlpha = Math.min(1, dust * 1.4); g.fillStyle = dg; g.fillRect(0, 0, size, size); g.globalAlpha = 1;
  for (let i = 0; i < dust * 900; i++) { g.fillStyle = hex(mix(dustColour, base, r() * 0.5)); g.globalAlpha = 0.25 + r() * 0.3; g.fillRect(r() * size, r() * size, 1 + r() * 1.5, 1 + r() * 1.5); }
  g.globalAlpha = 1;
  // rust patches
  for (let i = 0; i < rust * 40; i++) { const x = r() * size, y = r() * size, rad = 2 + r() * 9; g.fillStyle = hex(mix(0x6b3a1c, 0x8a4a22, r())); g.globalAlpha = 0.35 + r() * 0.3; g.beginPath(); g.arc(x, y, rad, 0, 6.2832); g.fill(); b.fillStyle = '#9a9a9a'; b.beginPath(); b.arc(x, y, rad * 0.8, 0, 6.2832); b.fill(); }
  g.globalAlpha = 1;
  // chips and scratches: bare metal, bright, and a little recessed in the bump map
  for (let i = 0; i < chips * 120; i++) { const x = r() * size, y = r() * size, w = 1 + r() * 4, h = 1 + r() * 3; g.fillStyle = hex(mix(0x6f6e68, 0xb8b6ac, r())); g.fillRect(x, y, w, h); b.fillStyle = '#555555'; b.fillRect(x, y, w, h); }
  for (let i = 0; i < chips * 30; i++) { const x = r() * size, y = r() * size, len = 6 + r() * 30, a = r() * 6.28; g.strokeStyle = 'rgba(190,188,176,0.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); b.strokeStyle = '#606060'; b.beginPath(); b.moveTo(x, y); b.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); b.stroke(); }
  // grain noise over both
  const gd = g.getImageData(0, 0, size, size), bd = b.getImageData(0, 0, size, size);
  for (let i = 0; i < size * size; i++) { const n = (r() - 0.5) * 16; gd.data[4 * i] += n; gd.data[4 * i + 1] += n; gd.data[4 * i + 2] += n; const m = (r() - 0.5) * 18; bd.data[4 * i] += m; bd.data[4 * i + 1] += m; bd.data[4 * i + 2] += m; }
  g.putImageData(gd, 0, 0); b.putImageData(bd, 0, 0);
  const map = new THREE.CanvasTexture(col), bump = new THREE.CanvasTexture(bmp);
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bump };
}

/** A lit steel-like material with that paint. `metal` 0..1: bare steel reflects the sky, paint barely does. */
export function paintedMaterial(opts, { roughness = 0.7, metalness = 0.25, bumpScale = 1.2 } = {}) {
  const { map, bump } = paintTextures(opts);
  const m = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale, roughness, metalness });
  m.userData.textures = [map, bump];
  return m;
}
export function disposePaint(m) { for (const t of m.userData.textures || []) t.dispose(); m.dispose(); }
