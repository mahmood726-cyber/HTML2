# Trial Sequential Analysis &amp; Information-Size Calculator

A single-file, fully offline tool for **trial sequential analysis (TSA)** of a
cumulative meta-analysis. It computes the Required Information Size (RIS),
inflates it for heterogeneity, and draws the O'Brien-Fleming alpha-spending
monitoring boundary so you can judge whether the pooled evidence is *conclusive*
or merely *nominally significant*.

**Live app:** open `index.html` (or the GitHub Pages link). No build, no
network, no dependencies.

## What it does

1. **Required Information Size** for a binary (two-proportion) or continuous
   (mean-difference) outcome, given α, power, and the anticipated effect.
2. **Heterogeneity adjustment** — multiplies the RIS by the diversity factor
   `1/(1 − D²)`.
3. **O'Brien-Fleming boundary** — `z_k = z_{1−α/2}/√t_k` across information
   fractions, with the OBF and Pocock alpha-spending curves tabulated.
4. **Monitoring verdict** — given accrued information and the observed pooled
   `|z|`, reports whether the boundary has been crossed.

## Provenance / gotchas handled

| Quantity | Rule used here |
|---|---|
| OBF boundary | `z_k = z_{1−α/2} / √t_k` |
| heterogeneity factor | `AF = 1/(1 − D²)` — **diversity** D², not I² |
| two-proportion RIS | `(z_α+z_β)²·[p_c(1−p_c)+p_e(1−p_e)]/(p_c−p_e)²` per arm |
| continuous RIS | `2·(z_α+z_β)²·σ²/Δ²` per arm |
| design-effect (study-variance form) | `D = 1 + τ²·(Σ(1/v²)/(Σ(1/v))²·k − 1)` |
| futility | **non-binding** — never forces a stop |

## Layout

```
index.html   single-file UI (loads engine.js + chartkit.js)
engine.js    pure TSA engine — runs in Node and the browser
tests.js     25 Node assertions vs reference values
chartkit.js  vendored e156 chart-kit (offline SVG curve), MIT
```

## Tests

```
node tests.js
# 25 passed, 0 failed
```

Checks cover the OBF boundary identity, alpha-spending at full information,
two-proportion and continuous RIS against hand-computed values, the diversity
factor, the study-variance design-effect, and the monitoring verdict.

## Reuse vs net-new

- **Reused:** the e156 `chartkit.js` `renderCurve` primitive, vendored, offline.
- **Net-new:** the entire TSA engine, monitoring logic, and UI. No standalone
  TSA/information-size tool exists elsewhere in the portfolio.

## Caveats

OBF here uses the closed-form Lan-DeMets approximation; a formal TSA package
(e.g. TSA v0.9, RTSA) should confirm any boundary you act on. Diversity D²
should come from your meta-analysis, not be guessed. MIT licensed.
