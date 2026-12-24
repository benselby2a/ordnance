// Procedural paint (graphics step 2): weathered metal drawn on a canvas, no image files. Deterministic: the same seed gives the
// same dirt. Returns a map and a bump map from the same drawing, so scratches and chips catch the light.
import * as THREE from 'three';
import { ENV } from '../render/env.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const mix = (a, b, k) => {
  const r = (a >> 16) & 255, g = (a >> 8) & 255, bl = a & 255, r2 = (b >> 16) & 255, g2 = (b >> 8) & 255, b2 = b & 255;
  return (Math.round(r + (r2 - r) * k) << 16) | (Math.round(g + (g2 - g) * k) << 8) | Math.round(bl + (b2 - bl) * k);
};

/**
 * @param {{base:number, seed?:number, size?:number, dust?:number, dustColour?:number, rust?:number, chips?:number, streaks?:number, panels?:boolean}} o
 *   dust: 0..1 how much sand has settled; rust: orange-brown patches; chips: bare metal where the paint has gone; streaks: rain and oil runs
 */
export function paintTextures({ base, seed = 1, size = 256, dust = 0.35, dustColour = 0xb09a6c, rust = 0.15, chips = 0.25, streaks = 0.5, panels = false, camo = null } = {}) {
  const r = rng(seed), mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const col = mk(), bmp = mk(), g = col.getContext('2d'), b = bmp.getContext('2d');
  g.fillStyle = hex(base); g.fillRect(0, 0, size, size); b.fillStyle = '#808080'; b.fillRect(0, 0, size, size);
  // mottled paint: soft blotches a little lighter and darker
  for (let i = 0; i < 90; i++) {
    const x = r() * size, y = r() * size, rad = 8 + r() * 30, k = (r() - 0.5) * 0.18;
    g.fillStyle = hex(mix(base, k > 0 ? 0xffffff : 0x000000, Math.abs(k)));
    g.globalAlpha = 0.25;
    g.beginPath();
    g.arc(x, y, rad, 0, 6.2832);
    g.fill();
  }
  g.globalAlpha = 1;
  // camouflage: wavy bands and blotches of a second colour over the base (a DAK sand-and-green scheme), with soft edges
  if (camo) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < (camo.bands ?? 11); i++) {
      const x0 = r() * size, y0 = r() * size, len = size * (0.25 + r() * 0.35), a = r() * 6.2832, w = size * (0.05 + r() * 0.07), ph = r() * 6.28;
      g.strokeStyle = hex(mix(camo.colour, base, r() * 0.25)); g.lineWidth = w; g.globalAlpha = 0.95; g.beginPath();
      for (let t = 0; t <= 1.001; t += 0.1) {
        const wob = Math.sin(t * 5 + ph) * w * 0.9, px = x0 + Math.cos(a) * len * t - Math.sin(a) * wob, py = y0 + Math.sin(a) * len * t + Math.cos(a) * wob;
        t === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
      }
      g.stroke();
    }
    g.globalAlpha = 0.9;
    for (let i = 0; i < (camo.blobs ?? 10); i++) {
      g.fillStyle = hex(camo.colour);
      g.beginPath();
      g.ellipse(r() * size, r() * size, size * (0.03 + r() * 0.05), size * (0.02 + r() * 0.04), r() * 3, 0, 6.2832);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  if (panels) {
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    b.strokeStyle = '#404040';
    g.lineWidth = b.lineWidth = 1;
    for (const t of [0.0, 0.5]) { g.strokeRect(t * size + 1, 1, size / 2 - 2, size - 2); b.strokeRect(t * size + 1, 1, size / 2 - 2, size - 2); }
  }
  // streaks: thin vertical runs of dark or pale
  for (let i = 0; i < streaks * 60; i++) {
    const x = r() * size, y = r() * size * 0.7, len = 20 + r() * 90, dark = r() < 0.6;
    g.strokeStyle = dark ? 'rgba(20,16,10,0.16)' : 'rgba(210,200,170,0.14)';
    g.lineWidth = 1 + r() * 2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 4, y + len);
    g.stroke();
  }
  // dust: settles low (large v is the bottom of a face drawn upright) and in speckles everywhere
  const dg = g.createLinearGradient(0, 0, 0, size); dg.addColorStop(0, 'rgba(0,0,0,0)'); dg.addColorStop(0.55, 'rgba(0,0,0,0)'); dg.addColorStop(1, hex(dustColour));
  g.globalAlpha = Math.min(1, dust * 1.4); g.fillStyle = dg; g.fillRect(0, 0, size, size); g.globalAlpha = 1;
  for (let i = 0; i < dust * 900; i++) { g.fillStyle = hex(mix(dustColour, base, r() * 0.5)); g.globalAlpha = 0.25 + r() * 0.3; g.fillRect(r() * size, r() * size, 1 + r() * 1.5, 1 + r() * 1.5); }
  g.globalAlpha = 1;
  // rust patches
  for (let i = 0; i < rust * 40; i++) {
    const x = r() * size, y = r() * size, rad = 2 + r() * 9;
    g.fillStyle = hex(mix(0x6b3a1c, 0x8a4a22, r()));
    g.globalAlpha = 0.35 + r() * 0.3;
    g.beginPath();
    g.arc(x, y, rad, 0, 6.2832);
    g.fill();
    b.fillStyle = '#9a9a9a';
    b.beginPath();
    b.arc(x, y, rad * 0.8, 0, 6.2832);
    b.fill();
  }
  g.globalAlpha = 1;
  // chips and scratches: bare metal, bright, and a little recessed in the bump map
  for (let i = 0; i < chips * 120; i++) {
    const x = r() * size, y = r() * size, w = 1 + r() * 4, h = 1 + r() * 3;
    g.fillStyle = hex(mix(0x6f6e68, 0xb8b6ac, r()));
    g.fillRect(x, y, w, h);
    b.fillStyle = '#555555';
    b.fillRect(x, y, w, h);
  }
  for (let i = 0; i < chips * 30; i++) {
    const x = r() * size, y = r() * size, len = 6 + r() * 30, a = r() * 6.28;
    g.strokeStyle = 'rgba(190,188,176,0.55)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
    b.strokeStyle = '#606060';
    b.beginPath();
    b.moveTo(x, y);
    b.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    b.stroke();
  }
  // grain noise over both
  const gd = g.getImageData(0, 0, size, size), bd = b.getImageData(0, 0, size, size);
  for (let i = 0; i < size * size; i++) {
    const n = (r() - 0.5) * 16;
    gd.data[4 * i] += n;
    gd.data[4 * i + 1] += n;
    gd.data[4 * i + 2] += n;
    const m = (r() - 0.5) * 18;
    bd.data[4 * i] += m;
    bd.data[4 * i + 1] += m;
    bd.data[4 * i + 2] += m;
  }
  g.putImageData(gd, 0, 0); b.putImageData(bd, 0, 0);
  const map = new THREE.CanvasTexture(col), bump = new THREE.CanvasTexture(bmp);
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; }
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bump };
}

/** A lit steel-like material with that paint. `metal` 0..1: bare steel reflects the sky, paint barely does. */
const paintCache = new Map();   // the painted textures by their options: a replay or a second target of the same kind reuses them instead of painting and uploading them again (a stall)
export function paintedMaterial(opts, { roughness = 0.7, metalness = 0.25, bumpScale = 1.2 } = {}) {
  const key = JSON.stringify(opts ?? {}); let tex = paintCache.get(key);
  if (!tex) { tex = paintTextures(opts); tex.map.userData.shared = tex.bump.userData.shared = true; paintCache.set(key, tex); }
  const { map, bump } = tex;
  const m = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale, roughness, metalness });
  if (ENV.tex && metalness >= 0.15) { m.envMap = ENV.tex; m.envMapIntensity = 0.6 + 1.2 * metalness; }   // bare metal mirrors the sky and the sun glow: this is where the glints off a hull come from
  const tx = [map, bump]; tx.toJSON = () => tx.map(() => 0);   // a clone of the material (scorching on a hit) copies userData through JSON: without this it would encode both canvases to PNG each time, a stall on every hit
  m.userData.textures = tx;
  return m;
}

export function disposePaint(m) { for (const t of m.userData.textures || []) if (!t?.userData?.shared) t?.dispose?.(); m.dispose(); }

/**
 * Brick courses (running bond) or sandbag rows, drawn on a canvas. Returns {map, bump, tile:[w, h]}: the size in metres one
 * texture repeat covers, so a mesh can scale its UVs to keep bricks and bags a true size.
 */
export function masonryTextures(kind, seed = 3, size = 512) {
  const r = rng(seed), mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const col = mk(), bmp = mk(), g = col.getContext('2d'), b = bmp.getContext('2d');
  let tile;
  if (kind === 'brick') {   // 4 bricks across a 0.92 m tile, 8 courses of 0.075 m: a 9 in brick is 0.23 m long
    tile = [0.92, 0.6]; const cols = 4, rows = 8, w = size / cols, h = size / rows;
    g.fillStyle = '#b9b0a0'; g.fillRect(0, 0, size, size); b.fillStyle = '#303030'; b.fillRect(0, 0, size, size);   // mortar, recessed
    for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) {
      const x = i * w + (j % 2 ? w / 2 : 0) + 2, y = j * h + 2, k = r(), tone = mix(0x9a4a35, 0x7a3524, k) ;
      g.fillStyle = hex(mix(tone, r() < 0.12 ? 0xb89060 : tone, 0.5)); g.fillRect(x, y, w - 4, h - 4);
      b.fillStyle = '#b0b0b0'; b.fillRect(x, y, w - 4, h - 4);
      for (let s = 0; s < 14; s++) { g.fillStyle = `rgba(${40 + r() * 40},${20 + r() * 20},10,0.25)`; g.fillRect(x + r() * (w - 6), y + r() * (h - 6), 2 + r() * 4, 1 + r() * 3); }
    }
  } else {   // sandbags: rows of plump bags, each a rounded block with a seam and a tied end, staggered
    tile = [0.8, 0.8]; const cols = 2, rows = 4, w = size / cols, h = size / rows;
    g.fillStyle = '#6e623f'; g.fillRect(0, 0, size, size); b.fillStyle = '#202020'; b.fillRect(0, 0, size, size);
    for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) {
      const x = i * w + (j % 2 ? w / 2 : 0), y = j * h, tone = mix(0xa89868, 0x8a7b52, r());
      const rr = (ctx, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 22); ctx.fill(); };
      rr(g, hex(tone)); rr(b, '#c0c0c0');
      g.strokeStyle = 'rgba(60,50,30,0.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + w * 0.1, y + h * 0.5); g.lineTo(x + w * 0.9, y + h * 0.5 + (r() - 0.5) * 8); g.stroke();   // the sewn seam
      for (let s = 0; s < 300; s++) { g.fillStyle = `rgba(${60 + r() * 90},${50 + r() * 80},${30 + r() * 50},0.3)`; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 2); }   // weave and sand
      g.fillStyle = 'rgba(30,24,12,0.25)'; g.fillRect(x + 3, y + h - 12, w - 6, 8);   // shadow under the curve
    }
  }
  const gd = g.getImageData(0, 0, size, size);
  for (let i = 0; i < size * size; i++) { const n = (r() - 0.5) * 14; gd.data[4 * i] += n; gd.data[4 * i + 1] += n; gd.data[4 * i + 2] += n; }
  g.putImageData(gd, 0, 0);
  const map = new THREE.CanvasTexture(col), bump = new THREE.CanvasTexture(bmp);
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; }
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bump, tile };
}
