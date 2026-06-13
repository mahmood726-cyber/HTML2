# Truth-recovery yardstick — HTML2 (Trial Sequential Analysis)

**Verdict: VALIDATION of the core TSA value + a PROVEN calibration improvement.
The shipped `z/√t` OBF boundary curbs most of the naive type-I inflation but still
over-spends as looks accumulate; an exact Lan-DeMets spending boundary (added)
holds the type-I error at α for any number of looks.**

## Method
- The app's RIS / boundary formulas are deterministic; what they *claim* is an
  operating characteristic — that monitoring a cumulative meta-analysis against
  the O'Brien-Fleming boundary controls type-I at α (unlike naive repeated
  testing) and that reaching the RIS delivers the planned power. Only simulation
  can confirm that. The DGP (`dgp-tsa.mjs`) accrues information as a Brownian
  motion in information time (independent score increments). Seeded → reproducible.
- The harness uses the app's OWN `engine.js` (`TSAEngine`, Node-exported) for the
  shipped boundary, and adds `lan-demets.mjs` (an exact OBF spending recursion)
  as the candidate fix.
- 40,000 reps. α=0.05 two-sided.

## Results

### Type-I error under H0
| looks | shipped OBF (z/√t) | naive repeated | exact Lan-DeMets |
|------:|-------------------:|---------------:|-----------------:|
| 1     | 0.0497 | 0.0497 | 0.0497 |
| 2     | 0.0527 | 0.0834 | 0.0507 |
| 3     | 0.0558 | 0.1069 | 0.0500 |
| 5     | 0.0600 | 0.1398 | 0.0478 |
| 10    | **0.0707** | **0.1936** | **0.0516** |

### Power at the design point (planned 0.80)
| looks | OBF sequential power | fixed-sample power |
|------:|---------------------:|-------------------:|
| 1 | 0.799 | 0.799 |
| 5 | 0.811 | 0.799 |

## Findings (all measured)
1. **Validation — the TSA value proposition holds.** Naive repeated significance
   testing inflates type-I badly (0.05 → 0.19 at 10 looks). The OBF boundary curbs
   most of that inflation (0.19 → 0.07). This is exactly why TSA exists, and the
   app delivers it.
2. **Honest correction — the shipped boundary is the *approximation*, not the
   exact spending function.** `z_k = z_{1-α/2}/√t_k` puts a *constant* boundary on
   the score scale, so the cumulative crossing probability still grows with the
   number of looks: 0.050 → 0.071 at 10 looks (~40% relative over-spend). The
   app's own `obfAlphaSpent(1)=0.05` check is **misleading** — it measures
   spending at the *final* look only, not the cumulative crossing probability
   across all looks, which is the quantity that actually inflates.
3. **Proven fix — exact Lan-DeMets boundaries.** Spending the OBF function
   `α*(t)=2[1−Φ(z_{1-α/2}/√t)]` incrementally (propagating the not-yet-crossed
   score density and solving each look's boundary) holds type-I at ~0.05 for
   *every* look count (0.0497–0.0516, within Monte-Carlo noise). Drop-in:
   `lanDemetsBoundaries(fractions, alpha)` in `lan-demets.mjs`.
4. **Power is honest.** Reaching the (adjusted) RIS delivers the planned power,
   and sequential monitoring gives a small bonus over the fixed-sample test
   (0.811 vs 0.799 at 5 looks) from early stopping for benefit.

## Recommendation
- Replace (or offer alongside) the `z/√t` boundary with `lanDemetsBoundaries`
  when the user specifies the planned looks; at minimum, relabel the current
  boundary as the "O'Brien-Fleming **approximation**" and note it mildly
  over-spends with many interim analyses. The exact boundaries are provided and
  validated here.

## What did NOT transfer
NPE/conformal/SBC/PartialID are estimator-of-μ machinery; TSA is a sequential
monitoring calculator, so only the known-truth (Brownian) simulation harness
transferred, plus a new exact-spending implementation. No runtime dependency added.

## Reproduce
```
node truth-recovery/harness.mjs --reps 40000
node --test truth-recovery/test-truth-recovery.mjs
```
