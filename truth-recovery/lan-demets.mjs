// ============================================================
// lan-demets.mjs -- EXACT O'Brien-Fleming alpha-spending boundaries via the
// Lan-DeMets recursion, offered as the calibrated replacement for the shipped
// z/sqrt(t) approximation in engine.js.
//
// The shipped boundary z_k = z_{1-a/2}/sqrt(t_k) places a CONSTANT boundary on
// the SCORE scale (u_k = z_{1-a/2}), so the cumulative probability of crossing
// at ANY of K looks exceeds alpha and grows with K (measured: 0.05 -> 0.071 at
// 10 looks). The Lan-DeMets method instead spends the OBF spending function
// alpha*(t) = 2[1 - Phi(z_{1-a/2}/sqrt(t))] incrementally, solving each look's
// boundary by propagating the density of the not-yet-crossed score process. The
// result controls the cumulative type-I error at alpha for ANY number of looks.
//
// Pure, dependency-free. Grid recursion (Armitage-McPherson-Rowe / Lan-DeMets).
// ============================================================

// standard normal pdf / cdf
function dnorm(x) { return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI); }
function erf(x) {
  const s = x < 0 ? -1 : 1; x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return s * y;
}
function pnorm(x) { return 0.5 * (1 + erf(x / Math.SQRT2)); }
function qnorm(p) {  // Acklam
  if (p <= 0) return -Infinity; if (p >= 1) return Infinity;
  const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
  const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
  const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
  const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
  const plow = 0.02425, phigh = 1 - plow; let q, r;
  if (p < plow) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p <= phigh) { q = p - 0.5; r = q * q; return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
  q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
}

// OBF (Lan-DeMets) cumulative spending function on the z-scale.
export function obfSpend(t, alpha) {
  if (t <= 0) return 0;
  const za = qnorm(1 - alpha / 2);
  return 2 * (1 - pnorm(za / Math.sqrt(t)));
}

// Solve exact two-sided z-boundaries b_k at info fractions for the OBF spend.
// Score-scale grid recursion: f_k = density of the not-yet-crossed score S(t_k);
// pick score boundary u_k so the symmetric tail mass of f_k beyond u_k equals the
// incremental spend; b_k = u_k / sqrt(t_k).
export function lanDemetsBoundaries(fractions, alpha, { lo = -10, hi = 10, m = 4000 } = {}) {
  const dx = (hi - lo) / m;
  const grid = Array.from({ length: m + 1 }, (_, i) => lo + i * dx);
  let f = null;                 // density of survivors on the score scale
  let prevSpend = 0, prevT = 0;
  const boundaries = [];
  for (let k = 0; k < fractions.length; k++) {
    const t = fractions[k], dt = t - prevT;
    if (k === 0) {
      f = grid.map(s => dnorm(s / Math.sqrt(t)) / Math.sqrt(t));   // N(0,t)
    } else {
      const sd = Math.sqrt(dt);
      const fnew = new Array(m + 1).fill(0);
      for (let i = 0; i <= m; i++) {                                // convolve survivors with N(0,dt)
        const fi = f[i]; if (fi < 1e-15) continue;
        const si = grid[i];
        const reach = Math.ceil((5 * sd) / dx);
        for (let j = Math.max(0, i - reach); j <= Math.min(m, i + reach); j++) {
          fnew[j] += fi * dnorm((grid[j] - si) / sd) / sd * dx;
        }
      }
      f = fnew;
    }
    const target = obfSpend(t, alpha) - prevSpend;                  // incremental alpha to spend now
    // find score boundary u so 2 * tail mass (|s|>=u) of f == target
    const u = solveBoundary(f, grid, dx, target);
    boundaries.push(u / Math.sqrt(t));                             // z-scale boundary
    for (let i = 0; i <= m; i++) if (Math.abs(grid[i]) >= u) f[i] = 0;  // remove crossed mass
    prevSpend = obfSpend(t, alpha); prevT = t;
  }
  return boundaries;
}

function tailMass(f, grid, dx, u) {
  let s = 0;
  for (let i = 0; i < f.length; i++) if (Math.abs(grid[i]) >= u) s += f[i] * dx;
  return s;
}
function solveBoundary(f, grid, dx, target) {
  if (target <= 0) return Infinity;
  let lo = 0, hi = 10;
  if (tailMass(f, grid, dx, hi) > target) return hi;     // cannot spend that much; cap
  for (let it = 0; it < 60; it++) {
    const mid = 0.5 * (lo + hi);
    if (tailMass(f, grid, dx, mid) > target) lo = mid; else hi = mid;
  }
  return 0.5 * (lo + hi);
}
