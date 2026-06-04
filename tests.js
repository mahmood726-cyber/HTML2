/* Node tests for the TSA engine.  Run: node tests.js */
var T = require('./engine.js');
var pass = 0, fail = 0;
function approx(name, got, want, tol) {
  tol = tol == null ? 1e-3 : tol;
  if (got == null || !isFinite(got)) { console.log('FAIL ' + name + ': got ' + got); fail++; return; }
  if (Math.abs(got - want) <= tol) pass++;
  else { console.log('FAIL ' + name + ': got ' + got + ' want ' + want + ' (tol ' + tol + ')'); fail++; }
}
function ok(name, c) { if (c) pass++; else { console.log('FAIL ' + name); fail++; } }

// normal quantiles / CDF
approx('zAlpha(0.05,2-sided)', T.zAlpha(0.05, true), 1.959964, 1e-5);
approx('zBeta(0.80)', T.zBeta(0.80), 0.841621, 1e-5);
approx('pnorm(1.959964)=0.975', T.pnorm(1.959964), 0.975, 1e-4);
approx('pnorm(0)=0.5', T.pnorm(0), 0.5, 1e-6);

// O'Brien-Fleming boundary: z_k = z_{1-a/2}/sqrt(t)
approx('OBF boundary t=1', T.obfBoundary(1, 0.05, true), 1.959964, 1e-5);
approx('OBF boundary t=0.5', T.obfBoundary(0.5, 0.05, true), 1.959964 / Math.sqrt(0.5), 1e-5);
approx('OBF boundary t=0.25', T.obfBoundary(0.25, 0.05, true), 1.959964 / 0.5, 1e-5);
// alpha spent at full information ~ alpha
approx('OBF alpha spent t=1', T.obfAlphaSpent(1, 0.05, true), 0.05, 1e-3);
ok('OBF alpha spent t=0.5 < alpha', T.obfAlphaSpent(0.5, 0.05, true) < 0.05);
approx('Pocock alpha spent t=1', T.pocockAlphaSpent(1, 0.05), 0.05, 1e-9);

// RIS binary: pc=0.20, pe=0.15, alpha=.05 2-sided, power=.80 -> ~1805 total
var rb = T.risBinary(0.20, 0.15, 0.05, 0.80, true);
approx('RIS binary nPerArm', rb.nPerArm, 902.6, 1.5);
approx('RIS binary total', rb.ris, 1805.2, 3);

// RIS continuous: sd=1, delta=0.5, alpha=.05, power=.80 -> ~63 per arm
var rc = T.risContinuous(1, 0.5, 0.05, 0.80, true);
approx('RIS continuous nPerArm', rc.nPerArm, 62.79, 0.5);
approx('RIS continuous total', rc.ris, 125.57, 1);

// diversity adjustment factor
approx('AF(D2=0.5)', T.adjustmentFactor(0.5), 2, 1e-9);
approx('AF(D2=0)', T.adjustmentFactor(0), 1, 1e-9);
approx('adjustedRIS(1000,0.5)', T.adjustedRIS(1000, 0.5), 2000, 1e-6);

// design effect from study variances
approx('designEffect tau2=0 -> 1', T.designEffectFromStudies(0, [0.04, 0.09, 0.01]), 1, 1e-9);
approx('designEffect equal-var -> 1', T.designEffectFromStudies(0.1, [0.04, 0.04]), 1, 1e-9);
approx('designEffect unequal-var', T.designEffectFromStudies(0.05, [0.01, 0.09]), 1.0320, 1e-3);

// monitoring verdict
var m = T.monitor(900, 1805, 3.2, 0.05, true);
ok('monitor info fraction ~0.5', Math.abs(m.infoFraction - 900 / 1805) < 1e-9);
ok('monitor boundary at half-info ~2.77', Math.abs(m.boundary - 1.959964 / Math.sqrt(900 / 1805)) < 1e-6);
ok('monitor z=3.2 crosses boundary', m.crossed === true);
ok('monitor z below boundary does not cross', T.monitor(180, 1805, 1.5, 0.05, true).crossed === false);
ok('monitor mentions non-binding futility', /NON-BINDING/.test(m.note));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail === 0 ? 0 : 1);
