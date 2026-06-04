# E156-PROTOCOL — Trial Sequential Analysis &amp; Information-Size Calculator

- **Project:** html2-tsa (GitHub repo `HTML2`)
- **Built:** 2026-06-04
- **Type:** single-file offline browser tool + Node-testable engine
- **Dashboard:** GitHub Pages (`index.html`)

## Recon

No standalone TSA / information-size tool in the portfolio (the 15+ existing
meta-analysis apps cover pooling, NMA, DTA, IPD, HTA — none compute RIS or draw
alpha-spending boundaries). Net-new, not a duplicate.

- **Reused:** `chartkit.js` (e156 chart-kit, `renderCurve`), vendored verbatim.
- **Net-new:** TSA engine, RIS formulae, monitoring logic, UI.

## Body (E156 draft — CURRENT BODY)

A single statistically significant cumulative meta-analysis can be a false
positive when the accrued information is far below what a comparably-powered
single trial would require, yet most synthesis tools never compute that target.
This offline calculator derives the Required Information Size for a binary or
continuous outcome from the anticipated effect, two-sided α, and power, then
inflates it by the diversity factor `1/(1 − D²)` to account for between-study
heterogeneity. It draws the O'Brien-Fleming alpha-spending boundary
`z_k = z_{1−α/2}/√t_k` across information fractions and, given the accrued
information and observed pooled `|z|`, reports whether that boundary has actually
been crossed. Against hand-computed references it reproduces 25/25 checked
values, including the boundary identity, alpha spent at full information, and the
two-proportion and continuous information-size formulae. Futility is treated as
non-binding, so a result inside the inner wedge never forces a stop-for-harm
decision. The tool is a planning and monitoring aid that makes the
information-size question explicit; a formal TSA package should confirm any
boundary acted upon.

SUBMITTED: [ ]
