# Pass Advisor · Pass Decision Simulator

**[▶ Live demo](https://littlecaps.github.io/pass-advisor/)** — runs entirely in the browser, nothing to install.

Given a frozen snapshot of both teams' **static positions**, the app estimates, for every point on the pitch:

1. **Pass success probability P** — how likely is a completed pass?
2. **Advantage gain ΔV (reward − risk)** — how worthwhile is it once the pass succeeds?
3. **Expected value EV = P × max(0, ΔV)** — the combined recommendation.

**Best Receiver** starts with the question “Who should receive?” Switch to **[Best Location](https://littlecaps.github.io/pass-advisor/?target=location)** to search for space across the whole pitch. Both use the same team-level heatmap.

![Expected value surface](figures/app_ev.png)

| Pass success P | Advantage ΔV | Formation presets |
|---|---|---|
| ![P](figures/app_success.png) | ![ΔV](figures/app_advantage.png) | ![formations](figures/app_formations.png) |

---

## Quick start

Open `pass_advisor.html` in any modern browser (or use the live demo above). **Zero dependencies, works offline.** The model and the UI live in this single HTML file — no Python, no build step.

---

## Usage

### Arranging positions

- **Drag** any red/blue dot to move a player; touch drag works on mobile.
- **Formation presets**: the "Teams" panel re-arranges either team with one click
  (4-3-3, 4-4-2, 4-3-1-2, 4-2-3-1, 4-1-4-1, 5-3-2, 5-4-1).
  Red attacks to the right; Blue is mirrored automatically. The other team stays put, and you can keep dragging to fine-tune.
- "Reset positions" restores the initial example scene.

### Jersey numbers

- Each dot shows a jersey number; both teams default to 1–11.
- **Click** a player to select it, then edit the number (1–99) in the "Teams" panel.

### Choosing the passer

Click or tap a red player to set the passer (yellow ring). Dragging moves a player without changing the passer. The ball follows the passer, who is excluded from attacking control in both success and reward. Hovering only updates the readout.

### The recommended target (white ★)

- **Best Receiver** (default) aims at each teammate’s current position, excluding the passer, coincident positions and any receiver ruled offside. The white ★ and ring identify the selected player. The yellow arrow points to them. The table highlights the height used for each player. Choose Auto for the largest of Ground, Low and High, or fix the height for all candidates. Raw physics uses the unadjusted individual control probability.
- **P** ranks teammates by estimated first control. **ΔV** ranks by advantage alone, independent of height. **EV** uses the individual estimate times positive advantage. If no player qualifies or no EV is positive on the EV surface, no star is drawn. Ties use roster order.
- **Best Location** searches an 84×54 grid, allowing open space. Choose a fixed height or Raw physics. Each mode remembers its own height selection during the session.
- The heatmap and cursor always show **team-level location values**. In Auto, they use the winning receiver’s height (Ground if there is no winner). The receiver table gives **individual estimates**. The distance layers and Literature only mode omit recommendations.

### How the receiver estimate works

At each time step all other players compete for control. Let `p` be the raw team probability on a route and `q_j` the part credited to the intended teammate j. Another teammate getting there first contributes to p but contributes zero to q_j. For each height h, the receiver estimate is `P_j(h) = calibrate(p, h) × q_j / p` when p is positive and zero otherwise. This preserves the team total across potential first controllers on that same route. Each table row has a different route.

This is an experimental allocation. The World Cup results below evaluate **team completion only**. The identity of the receiver has not been calibrated. All heights use one ground trajectory and the same conditional share. Auto compares model estimates for three recorded height categories, without simulating a lifted ball clearing a defender.

### Offside rule

- On by default ("Offside rule" checkbox in the Surface panel).
- The dashed orange line is the offside line for the red team: the **second-last blue defender**, never behind the ball or the halfway line.
- Targets beyond the line are darkened, count as illegal passes (P = 0, EV = 0), and are excluded from the ★ recommendation. Uncheck to disable.

### Readouts and parameters

- Choose **Pass height** (Auto by default in Best Receiver, Ground by default in Best Location) for the probability calibration. Choose **Raw physics** to disable calibration. The readout shows the original and selected estimates together.
- Hover anywhere to see P / reward / risk / ΔV / EV at that point in real time (Readout panel; reward/risk breakdown is behind a click-to-expand).
- Three sliders under the collapsible "Model parameters" panel: w (risk weight — higher is more conservative), initial ball speed, reward softness.
- Detailed explanations are hidden behind small "?" expanders in each panel — click to reveal.

---

## Repository layout

```
pass_advisor/
├── pass_advisor.html      # the app (single-file web page: model + UI)
├── index.html             # identical copy served by GitHub Pages
├── README.md              # this file
├── scripts/calibrate.mjs   # optional Node script for reproducing the calibration
├── LICENSE                # MIT
└── figures/
    ├── app_success.png        # screenshot: pass success surface (default scene)
    ├── app_advantage.png      # screenshot: advantage ΔV surface (diverging colormap)
    ├── app_ev.png             # screenshot: expected value surface + recommended ★
    └── app_formations.png     # screenshot: 4-3-3 vs 5-4-1 formation presets
```

---

## Model (current version)

Coordinates: 105 × 68 m pitch; red attacks to the right (increasing x), toward the goal at (105, 34).

- **Pass success** uses a ground-pass adaptation of [Spearman et al. (2017)](https://www.researchgate.net/publication/315166647_Physics-Based_Modeling_of_Pass_Probabilities_in_Soccer), equations 1–6. A ball with initial speed 16 m/s follows quadratic drag (k = ρ Cᴅ A / 2m) and stops at the requested point. Each player starts at rest, accelerates at 4 m/s² and tops out at 7 m/s. These motion settings and the stop are simulator assumptions.
  - At each 0.04 s midpoint, each non-passer has control rate 4.30/s times logistic(π(t − arrival time)/(√3 × 0.45 s)). The paper supplies the rate and time uncertainty. Sum competing rates H and allocate free probability × (1 − exp(−H dt)) in proportion to each rate. Stop when free probability falls below 1e−7 or after 25 s.
  - Raw probability p counts any other teammate gaining control, including along the path. A zero-length pass returns zero. The simulator has no player velocity inputs, aerial trajectory or kicking error.
  - The project converts p to a completion estimate P using a logistic calibration fitted separately by height (below). For Best Location this preserves the P-only recommendation because the mapping is strictly increasing. Receiver rankings can change because each player has a different share of control. EV rankings can change.
- **Reward** = static control score (nearest teammate excluding the passer vs. nearest opponent, logistic distance difference with default scale 3 m) × proximity to goal (exp(−distance-to-goal/20), weighted toward the central channel)
- **Risk** = Gaussian density of defenders around the target × (higher further upfield)
- **Advantage ΔV** = reward − w × risk (w = 0.85 by default)
- **Expected value EV** = P × max(0, ΔV)
- **Offside constraint** (optional, on by default): offside line = max(second-last defender x, ball x, halfway line); targets beyond it get P = EV = 0 and are excluded from the recommendation

### World Cup calibration

We fitted a separate intercept a and slope b for each recorded pass height using [StatsBomb Open Data](https://github.com/statsbomb/open-data) for the [2022 FIFA World Cup](https://github.com/statsbomb/open-data/blob/master/data/matches/43/106.json). These are project estimates. Spearman et al. supply the physical framework. For 0 < p < 1 the displayed estimate is

```
P = 1 / (1 + exp(−a − b × ln(p / (1 − p))))
```

| Pass height | Fitted passes | a | b |
|---|---:|---:|---:|
| Ground | 30,830 | 2.326182 | 0.573034 |
| Low | 4,080 | 1.037375 | 0.743428 |
| High | 6,889 | −0.026748 | 0.248609 |

The 48 group matches provided 41,803 usable passes. Four had p = 0 and were excluded from the logistic fit. The mapping preserves 0 and 1. The offside mask still sets ineligible P and EV to zero. Only the probability mapping varies with height. Every trajectory uses ground physics, with the fitted parameters based on 16 m/s.

| Retrospective check | Passes | Actual | Raw mean | Calibrated mean | Brier, raw → calibrated | AUC, raw → calibrated |
|---|---:|---:|---:|---:|---:|---:|
| 16 post-group matches | 13,841 | 84.1% | 66.2% | 83.7% | .150 → .090 | .859 → .898 |
| Final, included above | 805 | 80.5% | 66.4% | 82.1% | .142 → .105 | .862 → .886 |

To reproduce, run `node scripts/calibrate.mjs /path/to/open-data/data` with the StatsBomb matches, events and three-sixty files (competition 43, season 106). The script fits by maximum likelihood and checks the coefficients against the web app. It uses the first two periods, a known outcome, a matching 360 frame with a visible teammate and opponent, and the event origin as the passer. Absence of a pass outcome means completion. The simulated offside mask is off during replay because defenders can be outside the frame. Recorded offsides count as failures.

**Limits.** Knockout results informed the choice of a height-specific calibration, though no knockout rows entered the fit. The recorded endpoint can reveal interceptions, and height is observed after the pass. These figures describe recorded passes. They cannot establish pre-kick accuracy or the value of unexplored targets. The app extrapolates to the full pitch, other speeds and hypothetical formations. High-ball ranking remains weak (final AUC .648).

---

## Literature

| # | Paper | Key contribution | Used here for |
|---|-------|------------------|---------------|
| ① | **SoccerMap** (Fernández & Bornn 2020) | Predicts a pass-success-probability surface for every pitch location; searches a 5×5 grid around expected teammate runs for the optimal pass | Success surface + grid search for the optimum |
| ② | **U-Net EPV / OJN-Pass-EPV benchmark** (Overmeer, Janssen & Nuijten 2025) | Splits each pass target's value into reward vs risk; 15-second evaluation window; adds ball-height features; first EPV benchmark | Advantage ΔV = reward − w×risk |
| ③ | **OBPV** (Ogawa, Umemoto & Fujii 2025) | Extends OBSO (accurate mainly near goal) to pitch-wide space value, especially for transitions | Pitch-wide (not only box) evaluation |
| ④ | **Physics-Based Pass Probabilities** (Spearman et al. 2017) | Physics-based motion model of pass completion; competing time-dependent control rates | Equations 1–6 with static inputs |
| ⑤ | **OBSO / Beyond Expected Goals** (Spearman 2018) | Off-Ball Scoring Opportunity: the classic pitch-control × space-value framework | Soft-Voronoi control probability |

### Citations

```
[1] Fernández, J., & Bornn, L. (2020). SoccerMap: A Deep Learning Architecture
    for Visually-Interpretable Analysis in Soccer. ECML-PKDD 2020.
    arXiv:2010.10202.

[2] Overmeer, P., Janssen, T., & Nuijten, W. (2025). Revisiting Expected
    Possession Value in Football: Introducing a Benchmark, U-Net Architecture,
    and Reward and Risk for Passes. arXiv:2502.02565.

[3] Ogawa, R., Umemoto, R., & Fujii, K. (2025). Pitch-wide Space Evaluation
    for Transitions in Soccer (OBPV). arXiv:2505.14711.

[4] Spearman, W., Basye, A., Dick, G., Hotovy, R., & Pop, P. (2017).
    Physics-Based Modeling of Pass Probabilities in Soccer.
    MIT Sloan Sports Analytics Conference 2017.

[5] Spearman, W. (2018). Beyond Expected Goals.
    MIT Sloan Sports Analytics Conference 2018.
```

> Method details of ①②③ (SoccerMap's 5×5 grid optimum search, U-Net EPV's reward/risk split and the OJN-Pass-EPV benchmark, OBPV's pitch-wide extension of OBSO) were checked against the original PDFs during development.

---

## Next steps (smallest investment first)

1. **Receiver validation**: evaluate with intended receiver labels and observed first controls for each pass height.
2. **Player velocities**: positions are currently static. Adding velocity vectors and using "expected position one second ahead" in the success model (the core of pitch control) gets much closer to the real game.
3. **Validate prospectively**: test on a separate competition using intended targets identified before the outcome, including aerial trajectories.
4. **Python backend**: only needed to plug in trained deep models (SoccerMap / U-Net EPV) — then consider Streamlit / Dash.

---

## License

MIT — see [LICENSE](LICENSE).
