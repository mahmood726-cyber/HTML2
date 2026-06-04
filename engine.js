/* trial-sequential-analysis engine — pure, dependency-free, Node + browser.
 *
 * Computes the Required Information Size (RIS) for a meta-analysis, the
 * heterogeneity/diversity-adjusted RIS, and O'Brien-Fleming (Lan-DeMets)
 * alpha-spending monitoring boundaries.
 *
 * Rules baked in (see README "Provenance"):
 *  - O'Brien-Fleming boundary: z_k = z_{1-alpha/2} / sqrt(t_k).
 *  - Diversity adjustment factor AF = 1/(1 - D^2). TSA uses *diversity* D^2,
 *    not I^2; I^2 is offered only as a labelled proxy.
 *  - Heterogeneity design-effect (study-variance form) from advanced-stats.md.
 *  - Futility is treated as NON-BINDING (a crossed inner wedge never forces a
 *    stop-for-harm decision), per the standard TSA caution.
 */
(function (root) {
  'use strict';

  // ---- inverse normal CDF (Acklam) -----------------------------------------
  function qnorm(p) {
    if (p <= 0) return -Infinity; if (p >= 1) return Infinity;
    var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02,
      1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    var b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02,
      6.680131188771972e+01, -1.328068155288572e+01];
    var c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00,
      -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    var d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00,
      3.754408661907416e+00];
    var plow = 0.02425, phigh = 1 - plow, q, r;
    if (p < plow) { q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
    if (p <= phigh) { q = p - 0.5; r = q*q;
      return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1); }
    q = Math.sqrt(-2*Math.log(1-p));
    return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
  }
  // ---- normal CDF via erf (Abramowitz-Stegun 7.1.26, |err|<1.5e-7) ----------
  function erf(x) {
    var s = x < 0 ? -1 : 1; x = Math.abs(x);
    var t = 1 / (1 + 0.3275911 * x);
    var y = 1 - (((((1.061405429*t - 1.453152027)*t) + 1.421413741)*t - 0.284496736)*t + 0.254829592) * t * Math.exp(-x*x);
    return s * y;
  }
  function pnorm(x) { return 0.5 * (1 + erf(x / Math.SQRT2)); }

  function zAlpha(alpha, twoSided) { return qnorm(1 - (twoSided ? alpha / 2 : alpha)); }
  function zBeta(power) { return qnorm(power); }

  // ---- Required Information Size --------------------------------------------
  // Binary outcome, two proportions, equal allocation. Returns total RIS.
  function risBinary(pc, pe, alpha, power, twoSided) {
    var za = zAlpha(alpha, twoSided !== false), zb = zBeta(power);
    var diff = pc - pe;
    if (diff === 0) return { nPerArm: Infinity, ris: Infinity };
    var nPerArm = Math.pow(za + zb, 2) * (pc * (1 - pc) + pe * (1 - pe)) / (diff * diff);
    return { nPerArm: nPerArm, ris: 2 * nPerArm, za: za, zb: zb };
  }
  // Continuous outcome (mean difference), common SD, equal allocation.
  function risContinuous(sd, delta, alpha, power, twoSided) {
    var za = zAlpha(alpha, twoSided !== false), zb = zBeta(power);
    if (delta === 0) return { nPerArm: Infinity, ris: Infinity };
    var nPerArm = 2 * Math.pow(za + zb, 2) * sd * sd / (delta * delta);
    return { nPerArm: nPerArm, ris: 2 * nPerArm, za: za, zb: zb };
  }

  // ---- heterogeneity / diversity adjustment --------------------------------
  // AF = 1/(1 - D^2). D2 is diversity (or I^2 as a proxy), as a proportion 0..1.
  function adjustmentFactor(D2) {
    if (D2 == null || D2 <= 0) return 1;
    if (D2 >= 1) return Infinity;
    return 1 / (1 - D2);
  }
  function adjustedRIS(ris, D2) { return ris * adjustmentFactor(D2); }

  // Design effect from study variances (advanced-stats.md TSA form):
  // D = 1 + tau2 * ( sum(1/v_i^2)/(sum(1/v_i))^2 * k - 1 )
  function designEffectFromStudies(tau2, variances) {
    var k = variances.length;
    if (k === 0) return 1;
    var s1 = 0, s2 = 0;
    for (var i = 0; i < k; i++) { var v = variances[i]; s1 += 1 / v; s2 += 1 / (v * v); }
    return 1 + tau2 * (s2 / (s1 * s1) * k - 1);
  }

  // ---- O'Brien-Fleming monitoring boundary ---------------------------------
  // t = information fraction in (0,1]. Boundary on the z-scale.
  function obfBoundary(t, alpha, twoSided) {
    if (t <= 0) return Infinity;
    return zAlpha(alpha, twoSided !== false) / Math.sqrt(t);
  }
  // Cumulative alpha spent by the OBF (Lan-DeMets) spending function up to t.
  function obfAlphaSpent(t, alpha, twoSided) {
    if (t <= 0) return 0;
    var z = obfBoundary(t, alpha, twoSided);
    var oneTail = 1 - pnorm(z);
    return (twoSided !== false) ? 2 * oneTail : oneTail;
  }
  // Pocock (Lan-DeMets) spending function — cumulative alpha only (boundary is
  // near-constant and solved numerically; we expose the spent-alpha curve).
  function pocockAlphaSpent(t, alpha) {
    if (t <= 0) return 0; if (t >= 1) return alpha;
    return alpha * Math.log(1 + (Math.E - 1) * t);
  }

  function boundaryTable(alpha, twoSided, fractions) {
    fractions = fractions || [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
    return fractions.map(function (t) {
      return {
        t: t,
        obfZ: obfBoundary(t, alpha, twoSided),
        obfAlphaSpent: obfAlphaSpent(t, alpha, twoSided),
        pocockAlphaSpent: pocockAlphaSpent(t, alpha)
      };
    });
  }

  // ---- monitoring verdict --------------------------------------------------
  // accruedInfo: patients (or events) accrued so far; risAdj: adjusted RIS;
  // observedZ: current cumulative test statistic (|z| of the pooled estimate).
  function monitor(accruedInfo, risAdj, observedZ, alpha, twoSided) {
    var t = Math.min(accruedInfo / risAdj, 1);
    var b = obfBoundary(t, alpha, twoSided);
    return {
      infoFraction: t,
      boundary: b,
      observedZ: Math.abs(observedZ),
      crossed: Math.abs(observedZ) >= b,
      note: 'Futility (inner wedge) is treated as NON-BINDING: not crossing the ' +
            'benefit/harm boundary does not by itself justify stopping for futility.'
    };
  }

  var api = {
    qnorm: qnorm, pnorm: pnorm, zAlpha: zAlpha, zBeta: zBeta,
    risBinary: risBinary, risContinuous: risContinuous,
    adjustmentFactor: adjustmentFactor, adjustedRIS: adjustedRIS,
    designEffectFromStudies: designEffectFromStudies,
    obfBoundary: obfBoundary, obfAlphaSpent: obfAlphaSpent,
    pocockAlphaSpent: pocockAlphaSpent, boundaryTable: boundaryTable, monitor: monitor
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TSAEngine = api;
})(typeof window !== 'undefined' ? window : this);
