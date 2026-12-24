// The marks on a knocked-out vehicle: the skull sprite over it and the scorched ground under it (drawn on canvases, no image files).
import * as THREE from 'three';
import { OVERLAY_LAYER } from '../render/overlay.js';

export function skullSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = 'rgba(20,16,12,.78)'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
  g.lineWidth = 5; g.strokeStyle = '#d9402a'; g.stroke();
  g.fillStyle = '#f2ead2';
  g.beginPath();
  g.arc(64, 54, 31, Math.PI, 0);
  g.lineTo(95, 70);
  g.quadraticCurveTo(95, 80, 82, 82);
  g.lineTo(82, 98);
  g.lineTo(46, 98);
  g.lineTo(46, 82);
  g.quadraticCurveTo(33, 80, 33, 70);
  g.closePath();
  g.fill();
  g.fillStyle = '#14110d'; for (const x of [50, 78]) { g.beginPath(); g.ellipse(x, 62, 9, 11, 0, 0, 7); g.fill(); }
  g.beginPath(); g.moveTo(64, 72); g.lineTo(58, 84); g.lineTo(70, 84); g.fill();
  g.strokeStyle = '#14110d'; g.lineWidth = 3; for (const x of [55, 64, 73]) { g.beginPath(); g.moveTo(x, 90); g.lineTo(x, 98); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;   // drawn after the tone mapping, in display colours
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false }));
  s.scale.set(1.5, 1.5, 1); s.layers.set(OVERLAY_LAYER);   // not part of the world: drawn over the finished picture, so no haze, smoke or hill dims it
  s.visible = false; return s;
}
export function scorchMesh() {   // the burnt ground under a wreck: a dark irregular patch with a ragged edge
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(12,9,6,.85)'); gr.addColorStop(0.55, 'rgba(18,14,9,.6)'); gr.addColorStop(1, 'rgba(20,16,10,0)');
  g.fillStyle = gr;
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = i / 40 * 6.2832, r = 56 + 8 * Math.sin(a * 5 + 1) + 5 * Math.sin(a * 11);
    i ? g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r) : g.moveTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(8,6,4,.25)'; g.beginPath(); g.arc(20 + Math.random() * 88, 20 + Math.random() * 88, 2 + Math.random() * 5, 0, 7); g.fill(); }   // soot flecks
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    polygonOffsetUnits: -2, fog: true }));
  m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 1; return m;
}

/** A white number with a dark outline on a transparent canvas, for hulls, turrets and doors. */
export function numberTexture(text, band = null) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  if (band) { g.fillStyle = band; g.fillRect(14, 112, 228, 14); g.strokeStyle = 'rgba(25,25,20,0.9)'; g.lineWidth = 3; g.strokeRect(14, 112, 228, 14); }   // a coloured bar under it, so the targets differ even when the digits blur
  g.font = 'bold 104px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = 'rgba(25,25,20,0.9)'; g.lineJoin = 'round'; g.strokeText(text, 128, 70); g.fillStyle = '#ece8dc'; g.fillText(text, 128, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}

/** Number decals on the sides of a soft vehicle. `spots` are [x, y, z] in its local frame; z > 0 is the right side. Returns a dispose function. */
export const bandFor = (text) => ['#e3c93a', '#d9d4c4', '#c4402f', '#3f7fbf'][(Number(String(text).slice(-1)) + 3) % 4];   // by the last digit
export function addNumberDecals(body, text, spots, size = [0.9, 0.45]) {
  const tex = numberTexture(text, bandFor(text)), mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6,
    polygonOffsetUnits: -6 });
  const geo = new THREE.PlaneGeometry(size[0], size[1]);
  for (const [x, y, z] of spots) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = z > 0 ? 0 : Math.PI; body.add(m); }
  return () => { tex.dispose(); mat.dispose(); geo.dispose(); };
}
