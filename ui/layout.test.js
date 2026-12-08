import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PALETTE, TEXT_PAIRS, contrast } from './palette.js';
import { layout, layoutMode, overlaps } from './layout.js';

const SIZES = [[390, 844, 'portrait-phone'], [844, 390, 'landscape-phone'], [1440, 900, 'desktop']];

test('layout mode for the three target viewports', () => {
  for (const [w, h, mode] of SIZES) assert.equal(layoutMode(w, h), mode, `${w}x${h}`);
});

test('panels fit inside the viewport and never overlap', () => {
  for (const [w, h] of SIZES) {
    const { panels } = layout(w, h);
    const list = Object.values(panels);
    for (const p of list) {
      assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= w && p.y + p.h <= h, `${w}x${h} inside`);
      assert.ok(p.w >= 44 && p.h >= 44);
    }
    assert.ok(!overlaps(panels.card, panels.sheet), `${w}x${h} overlap`);
  }
});

test('every text colour pair has contrast of at least 4.5:1', () => {
  for (const [fg, bg] of TEXT_PAIRS) {
    const c = contrast(PALETTE[fg], PALETTE[bg]);
    assert.ok(c >= 4.5, `${fg} on ${bg} is ${c.toFixed(2)}:1`);
  }
});

test('paperwork.css declares exactly the palette values', () => {
  const css = readFileSync(new URL('./paperwork.css', import.meta.url), 'utf8');
  for (const [name, value] of Object.entries(PALETTE)) {
    const m = css.match(new RegExp(name + '\\s*:\\s*(#[0-9a-fA-F]{6})'));
    assert.ok(m, `${name} missing in css`);
    assert.equal(m[1].toLowerCase(), value.toLowerCase(), name);
  }
});
