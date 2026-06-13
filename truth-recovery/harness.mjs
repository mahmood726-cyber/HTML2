// ============================================================
// harness.mjs -- Truth-recovery yardstick for HTML2 (Trial Sequential Analysis).
//
// Uses the app's OWN engine.js (window.TSAEngine, Node-exported) to test the
// operating characteristics its formulas claim:
//   (1) does the O'Brien-Fleming boundary CONTROL the type-I error at alpha
//       across sequential looks, where naive repeated testing does not?
//   (2) is the cumulative alpha actually spent <= alpha?
//   (3) does reaching the design RIS deliver the planned power?
//
// Truth-first: every number printed comes from seeded simulation here.
// Run:  node truth-recovery/harness.mjs --reps 20000
// ============================================================

import { createRequire } from 'module';
import { generatePath, makeRng } from './dgp-tsa.mjs';
import { lanDemetsBoundaries } from './lan-demets.mjs';
const require = createRequire(import.meta.url);
const T = require('../engine.js');

const BASE_SEED = 20260613;
const ALPHA = 0.05;

export function runTypeI(nLooks, reps, rng) {
  const fractions = Array.from({ length: nLooks }, (_, i) => (i + 1) / nLooks);
  const shippedB = fractions.map(t => T.obfBoundary(t, ALPHA, true));   // z/sqrt(t)
  const ldB = lanDemetsBoundaries(fractions, ALPHA);                    // exact spending
  const zc = T.zAlpha(ALPHA, true);                                     // 1.96
  let obf = 0, naive = 0, ld = 0;
  for (let r = 0; r < reps; r++) {
    const z = generatePath(fractions, 0, rng);   // drift 0 = H0
    let cObf = false, cNaive = false, cLd = false;
    for (let k = 0; k < nLooks; k++) {
      if (Math.abs(z[k]) >= shippedB[k]) cObf = true;
      if (Math.abs(z[k]) >= zc) cNaive = true;
      if (Math.abs(z[k]) >= ldB[k]) cLd = true;
    }
    if (cObf) obf++; if (cNaive) naive++; if (cLd) ld++;
  }
  return { nLooks, obfTypeI: +(obf / reps).toFixed(4), naiveTypeI: +(naive / reps).toFixed(4),
           ldTypeI: +(ld / reps).toFixed(4) };
}

export function runPower(nLooks, reps, rng, power = 0.80) {
  // design drift: at full information the fixed-sample z ~ N(za+zb, 1) so the
  // single-look power is `power`. Sequential power should be >= that (looks help).
  const drift = T.zAlpha(ALPHA, true) + T.zBeta(power);
  const fractions = Array.from({ length: nLooks }, (_, i) => (i + 1) / nLooks);
  let obfCross = 0, finalOnly = 0;
  for (let r = 0; r < reps; r++) {
    const z = generatePath(fractions, drift, rng);
    let crossed = false;
    for (let k = 0; k < nLooks; k++) if (Math.abs(z[k]) >= T.obfBoundary(fractions[k], ALPHA, true)) crossed = true;
    if (crossed) obfCross++;
    if (Math.abs(z[nLooks - 1]) >= T.zAlpha(ALPHA, true)) finalOnly++;   // fixed-sample test at t=1
  }
  return { nLooks, designPower: power, obfPower: +(obfCross / reps).toFixed(4),
           fixedSamplePower: +(finalOnly / reps).toFixed(4) };
}

const isMain = process.argv[1]?.endsWith('harness.mjs');
if (isMain) {
  const i = process.argv.indexOf('--reps');
  const reps = i >= 0 ? Number(process.argv[i + 1]) : 20000;
  const t0 = Date.now();
  console.log(`\n# Truth-recovery yardstick -- HTML2 (Trial Sequential Analysis)`);
  console.log(`reps=${reps}  alpha=0.05 two-sided  seed=${BASE_SEED}\n`);
  console.log('## Type-I error under H0: shipped OBF z/sqrt(t) vs naive vs exact Lan-DeMets\n');
  console.log('looks   shipped-OBF   naive   exact-LanDeMets');
  let rng = makeRng(BASE_SEED);
  for (const L of [1, 2, 3, 5, 10]) {
    const r = runTypeI(L, reps, rng);
    console.log(String(L).padStart(3), String(r.obfTypeI).padStart(11),
      String(r.naiveTypeI).padStart(8), String(r.ldTypeI).padStart(13));
  }
  console.log('\n## Alpha actually spent by OBF at t=1 (should equal alpha=0.05):',
    T.obfAlphaSpent(1, ALPHA, true).toFixed(4));
  console.log('\n## Power: OBF sequential vs fixed-sample test at design point (power=0.80)\n');
  console.log('looks   OBF power   fixed-sample power');
  rng = makeRng(BASE_SEED + 1);
  for (const L of [1, 3, 5]) {
    const r = runPower(L, reps, rng);
    console.log(String(L).padStart(3), String(r.obfPower).padStart(10), String(r.fixedSamplePower).padStart(15));
  }
  console.log(`\n(${(Date.now() - t0) / 1000}s)`);
}
