// ============================================================
// dgp-tsa.mjs -- Known-truth DGP for TRIAL SEQUENTIAL ANALYSIS.
//
// HTML2 computes a Required Information Size, a diversity-adjusted RIS, and an
// O'Brien-Fleming monitoring boundary z_k = z_{1-a/2}/sqrt(t_k). Those formulas
// are deterministic; what they CLAIM is an operating characteristic: that
// monitoring a cumulative meta-analysis against the OBF boundary controls the
// type-I error at alpha (unlike naive repeated significance testing), and that
// reaching the (adjusted) RIS delivers the planned power. Only simulation can
// confirm that claim. This DGP supplies it.
//
// Sequential information accrues as a Brownian motion in information time. The
// cumulative SCORE statistic S(t) has independent increments S(t_k)-S(t_{k-1}) ~
// N(drift*(t_k-t_{k-1}), t_k-t_{k-1}); the cumulative z at look k is
// z_k = S(t_k)/sqrt(t_k). Under H0 drift=0; under H1 drift is set so the
// fixed-sample z at full information (t=1) equals z_{1-a/2}+z_power (the RIS
// design point), i.e. drift = that value.
//
// Seeded -> reproducible. Standalone.
// ============================================================

export function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randn(rng) {
  let u1 = rng(), u2 = rng();
  if (u1 < 1e-12) u1 = 1e-12;
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// Returns the cumulative z at each look fraction for one sequential trajectory.
// drift is on the score scale at t=1 (so S(1) ~ N(drift,1) -> final z ~ N(drift,1)).
export function generatePath(fractions, drift, rng) {
  let S = 0, prevT = 0;
  const z = [];
  for (const t of fractions) {
    const dt = t - prevT;
    S += drift * dt + Math.sqrt(dt) * randn(rng);   // Brownian increment with drift
    z.push(S / Math.sqrt(t));
    prevT = t;
  }
  return z;   // z[k] = cumulative z at look k
}
