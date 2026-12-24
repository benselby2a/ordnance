import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import gunData from '../data/guns/qf6pdr.js';
import { load } from '../data/load.js';
import range from '../data/range.js';
import { trunnionRender } from '../sim/frames.js';
import { buildQF6 } from './qf6pdr.js';

const gun = load(gunData, 'gun');
const tr = trunnionRender(range);
const build = (mark = 'II') => buildQF6(new THREE.Scene(), gun, { trunnion: tr, mark });
const box = (o) => new THREE.Box3().setFromObject(o);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} against ${b}`);

test('dimensions equal the data file', () => {
  const g = build(); g.group.updateMatrixWorld(true);
  const wl = box(g.parts.wheelL), wr = box(g.parts.wheelR);
  near(wl.max.y - wl.min.y, gun.carriage.wheelDiameter, 1e-6, 'wheel diameter');
  near((wr.max.x + wr.min.x) / 2 - (wl.max.x + wl.min.x) / 2, gun.carriage.track, 1e-6, 'track');
  const sh = box(g.parts.shield);
  near(sh.max.x - sh.min.x, gun.shield.width, 1e-6, 'shield width'); near(sh.max.y - sh.min.y, gun.shield.height, 1e-6, 'shield height');
  near(sh.min.y, gun.shield.bottomHeight, 1e-6, 'shield bottom');
  const tl = box(g.parts.spadeL);
  near(tl.max.z - tr.z, 0.1 + gun.carriage.trailLength + 0.16, 0.2, 'trail length to the spade');
  const barrel = box(g.parts.barrel);
  near(barrel.max.z - barrel.min.z, g.barrelLength, 1e-3, 'barrel length');
  near(g.barrelLength, 43 * gun.calibre, 1e-9, 'Mk II barrel is 43 calibres');
  near(build('IV').barrelLength, 50 * gun.calibre, 1e-9, 'Mk IV barrel is 50 calibres');
});

test('the Mk IV has a muzzle brake and the Mk II does not', () => {
  assert.equal(build('II').parts.brake, undefined); assert.ok(build('IV').parts.brake);
});

test('the trunnion axis is at the trunnion height, and the muzzle sits on the bore axis', () => {
  const g = build(); g.group.updateMatrixWorld(true);
  near(g.parts.cradle.getWorldPosition(new THREE.Vector3()).y, range.trunnionHeight.v, 1e-12, 'trunnion height');
  const m = g.muzzle(); near(m.y, range.trunnionHeight.v, 1e-9, 'muzzle height at zero elevation'); near(m.z, tr.z + g.breechBack - g.barrelLength, 1e-9, 'muzzle z');
});

test('elevation raises the muzzle, clamps to the limits and turns the handwheel by the data ratio', () => {
  const g = build();
  const e = g.setElevation(0.1); near(e, 0.1, 1e-15, 'elevation');
  const m = g.muzzle(); near(m.y, range.trunnionHeight.v + Math.sin(0.1) * (g.barrelLength - g.breechBack), 1e-9, 'muzzle rise');
  assert.equal(g.setElevation(10), gun.limits.elevationMax); assert.equal(g.setElevation(-10), gun.limits.elevationMin);
  g.setElevation(Math.PI / 180);   // one degree
  near(Math.abs(g.parts.elevHandwheelSpin.rotation.x), gun.handwheels.elevation.turnsPerDegree * Math.PI * 2, 1e-9, 'handwheel turn for 1 degree');
});

test('traverse swings the muzzle sideways to the right and clamps', () => {
  const g = build(); g.setTraverse(0.05);
  assert.ok(g.muzzle().x > 0);
  assert.equal(g.setTraverse(9), gun.limits.traverseHalf);
});

test('recoil slides the barrel back by the data length, and the breech opens by the block travel', () => {
  const g = build(), z0 = g.muzzle().z;
  g.setRecoil(1); near(g.muzzle().z - z0, gun.recoil.normalLength, 1e-9, 'recoil'); g.setRecoil(0);
  const y0 = g.parts.block.position.y; g.setBreech(1); near(y0 - g.parts.block.position.y, gun.breech.blockTravel, 1e-12, 'block drop');
});

test('the sight looks down the bore direction and the eyepiece is behind the breech', () => {
  const g = build(); g.setElevation(0.05); g.group.updateMatrixWorld(true);
  const { pos, dir } = g.sightPose();
  near(dir.y, Math.sin(0.05), 1e-9, 'sight elevation'); assert.ok(dir.z < 0);
  assert.ok(pos.z > g.muzzle().z + 1);
});

test('the detail pass: barrel profile is continuous and tapers, details are merged into few meshes, the shield details sit with the shield', async () => {
  const { barrelRadius } = await import('./detail2.js');
  const L = 43 * gun.calibre;
  let prev = barrelRadius(0, L);
  for (let s = 0.005; s <= L; s += 0.005) {
    const r = barrelRadius(s, L);
    assert.ok(Math.abs(r - prev) < 0.009, `jump at ${s}`);
    assert.ok(r > gun.calibre / 2, 'bore stays inside the wall');
    prev = r;
  }
  assert.ok(barrelRadius(0.5, L) > barrelRadius(1.5, L), 'tapers');
  const g = build(); let meshes = 0, tris = 0;
  g.group.traverse((o) => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.count || 1); } });
  assert.ok(tris > 60000, `the model has detail: ${tris} triangles`); assert.ok(meshes < 260, `few draw calls: ${meshes} meshes`);
  assert.ok(g.parts.shieldDetail && Math.abs(g.parts.shieldDetail.position.z + 0.5) < 1e-9, 'shield details are in a group at the shield z (hidden with it in the sight view)');
});

test('a round goes in and comes out through the back of the breech, never through its side, and joins up with where it rests', () => {
  const g = build(), cart = g.parts.cartridge, p = new THREE.Vector3();
  const pts = [];
  for (const z of [-0.16, -0.08, 0, 0.1, 0.2, 0.3]) for (let i = 0; i < 8; i++) {
    const r = z < -0.1 ? 0.015 : 0.031;
    pts.push([r * Math.cos(i * Math.PI / 4), r * Math.sin(i * Math.PI / 4), z]);
  }
  for (const kind of ['load', 'unload', 'ram', 'eject']) for (const home of [true, false]) {
    let prev = null;
    for (let i = 0; i <= 200; i++) {
      g.animateCartridge(kind, i / 200, { home, live: kind !== 'eject' }); cart.updateMatrix();
      for (const q of pts) { p.set(...q).applyMatrix4(cart.matrix); if (p.z < 0.64) assert.ok(Math.hypot(p.x, p.y) < 0.034, `${kind} ${i}: touches the breech at ${p.toArray()}`); }
      if (prev) assert.ok(cart.position.distanceTo(prev) < 0.02, `${kind} jumps at ${i}`); prev = cart.position.clone();
    }
  }
  for (const home of [true, false]) {
    g.animateCartridge('load', 1, { home });
    const z = cart.position.z;
    g.setCartridge({ kind: 'live', home }, true);
    near(cart.position.z, z, 1e-9, 'resting place');
  }
});
