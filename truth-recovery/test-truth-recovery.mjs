// node --test truth-recovery/test-truth-recovery.mjs
// Measured invariants for the TSA truth-recovery yardstick. Seeded; no
// hand-entered numbers (boundary constants are recomputed, not asserted blind).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createRequire } from 'module';
import { makeRng } from './dgp-tsa.mjs';
import { runTypeI, runPower } from './harness.mjs';
import { lanDemetsBoundaries, obfSpend } from './lan-demets.mjs';
const require = createRequire(import.meta.url);
const T = require('../engine.js');

describe('TSA engine + spending', () => {
  it('OBF spends exactly alpha at t=1 and is monotone increasing', () => {
    assert.ok(Math.abs(obfSpend(1, 0.05) - 0.05) < 1e-3);
    assert.ok(obfSpend(0.3, 0.05) < obfSpend(0.6, 0.05));
  });
  it('Lan-DeMets boundaries match the fixed-sample z at a single look and fall with t', () => {
    const b1 = lanDemetsBoundaries([1], 0.05);
    assert.ok(Math.abs(b1[0] - T.zAlpha(0.05, true)) < 0.02, `1-look LD boundary ${b1[0]}`);
    const b = lanDemetsBoundaries([0.25, 0.5, 0.75, 1.0], 0.05);
    for (let k = 1; k < b.length; k++) assert.ok(b[k] < b[k - 1], `boundary not decreasing at ${k}`);
  });
});

describe('Truth-recovery (measured)', () => {
  it('naive repeated testing inflates type-I far above alpha; OBF curbs most of it', () => {
    const r = runTypeI(10, 30000, makeRng(20260613));
    assert.ok(r.naiveTypeI > 0.15, `naive type-I ${r.naiveTypeI} not inflated`);
    assert.ok(r.obfTypeI < r.naiveTypeI - 0.08, `OBF ${r.obfTypeI} not much better than naive ${r.naiveTypeI}`);
  });

  it('the shipped z/sqrt(t) OBF over-spends as looks accumulate; exact Lan-DeMets holds alpha', () => {
    const r = runTypeI(10, 30000, makeRng(20260613));
    // shipped approximation creeps above nominal with many looks...
    assert.ok(r.obfTypeI > 0.06, `shipped OBF type-I at 10 looks ${r.obfTypeI} (expected mild over-spend)`);
    // ...while the exact spending boundary stays at ~alpha (MC tolerance ~0.005).
    assert.ok(Math.abs(r.ldTypeI - 0.05) < 0.01, `Lan-DeMets type-I ${r.ldTypeI} not near nominal`);
  });

  it('reaching the design RIS delivers at least the planned power (sequential >= fixed-sample)', () => {
    const r = runPower(5, 30000, makeRng(20260614), 0.80);
    assert.ok(r.obfPower >= r.fixedSamplePower - 0.005, `OBF power ${r.obfPower} < fixed ${r.fixedSamplePower}`);
    assert.ok(r.obfPower > 0.78 && r.obfPower < 0.84, `OBF power ${r.obfPower} off design`);
  });
});
