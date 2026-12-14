// The marks on a knocked-out vehicle: the skull sprite over it and the scorched ground under it (drawn on canvases, no image files).
import * as THREE from 'three';

export function skullSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = 'rgba(20,16,12,.55)'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
  g.lineWidth = 5; g.strokeStyle = '#d9402a'; g.stroke();
  g.fillStyle = '#f2ead2'; g.beginPath(); g.arc(64, 54, 31, Math.PI, 0); g.lineTo(95, 70); g.quadraticCurveTo(95, 80, 82, 82); g.lineTo(82, 98); g.lineTo(46, 98); g.lineTo(46, 82); g.quadraticCurveTo(33, 80, 33, 70); g.closePath(); g.fill();
  g.fillStyle = '#14110d'; for (const x of [50, 78]) { g.beginPath(); g.ellipse(x, 62, 9, 11, 0, 0, 7); g.fill(); }
  g.beginPath(); g.moveTo(64, 72); g.lineTo(58, 84); g.lineTo(70, 84); g.fill();
  g.strokeStyle = '#14110d'; g.lineWidth = 3; for (const x of [55, 64, 73]) { g.beginPath(); g.moveTo(x, 90); g.lineTo(x, 98); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, depthFunc: THREE.AlwaysDepth, depthWrite: true, alphaTest: 0.3, transparent: true, fog: false }));
  s.scale.set(1.5, 1.5, 1); s.renderOrder = 999;   // it writes its own depth, so the haze pass hazes it as far away as the vehicle it marks and not as the hills behind it
  s.visible = false; return s;
}
export function scorchMesh() {   // the burnt ground under a wreck: a dark irregular patch with a ragged edge
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(12,9,6,.85)'); gr.addColorStop(0.55, 'rgba(18,14,9,.6)'); gr.addColorStop(1, 'rgba(20,16,10,0)');
  g.fillStyle = gr; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.2832, r = 56 + 8 * Math.sin(a * 5 + 1) + 5 * Math.sin(a * 11); i ? g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r) : g.moveTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.closePath(); g.fill();
  for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(8,6,4,.25)'; g.beginPath(); g.arc(20 + Math.random() * 88, 20 + Math.random() * 88, 2 + Math.random() * 5, 0, 7); g.fill(); }   // soot flecks
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true }));
  m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 1; return m;
}
