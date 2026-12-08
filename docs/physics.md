# Physics reference

This file gives the equations the sim uses, their sources, and the golden tests that pin them down. Write code against this file. If code and this file disagree, one of them is a bug: fix it, or raise it.

**Verification status.** Each section is marked:
- **verified:** checked against the cited source in an earlier session.
- **to verify:** written from standard texts, but not yet checked line by line. The lead task that implements the section must check it against the source first and mark it verified.
- **outline:** the approach only. The implementing task fills in the equations.

**Main sources:**
- **[McCoy]** R. L. McCoy, *Modern Exterior Ballistics* (1999). Point-mass and modified point-mass models, yaw of repose, stability.
- **[C&J]** D. E. Carlucci & S. S. Jacobson, *Ballistics: Theory and Design of Guns and Ammunition*. Interior and terminal ballistics.
- **[STANAG 4355]** NATO, *The Modified Point Mass and Five Degrees of Freedom Trajectory Models*.
- **[ICAO]** ICAO Doc 7488, *Manual of the ICAO Standard Atmosphere*.
- **[B&L]** Bird & Livingston, *WWII Ballistics: Armor and Gunnery*. Penetration data and the formulas fitted to it.

---

## 1. Atmosphere (`core/atmosphere.js`): to verify

ICAO standard atmosphere for the troposphere (h < 11 km):

- T(h) = T₀ + L·h, with T₀ = 288.15 K and L = −0.0065 K/m
- p(h) = p₀ · (T/T₀)^(−g₀/(L·R)), with p₀ = 101,325 Pa, g₀ = 9.80665 m/s², R = 287.053 J/(kg·K)
- ρ = p / (R·T)
- a = √(γ·R·T), with γ = 1.4

**Humidity** uses virtual temperature: T_v = T / (1 − (e/p)(1 − 0.622)), with e the water vapour pressure from relative humidity and a saturation-pressure formula (Buck or Magnus). Use T_v in ρ. The speed of sound uses T, with a small humidity correction that is optional.

**Non-standard conditions:** the user sets the ground temperature, pressure and altitude, and the profile above follows the standard lapse rate from there.

**Wind:**
- A vector in the horizontal plane at a reference height h_ref = 2 m.
- Varies with height by a power law, w(h) = w_ref · (h/h_ref)^α, with α ≈ 0.14 over open desert (estimate, `E`).
- Gusts are seeded smooth noise in time, from `core/rng.js`.

**Golden tests** (ICAO table; standard day, dry):

| h (m) | T (K) | p (Pa) | ρ (kg/m³) | a (m/s) |
|---|---|---|---|---|
| 0 | 288.15 | 101,325 | 1.2250 | 340.29 |
| 1,000 | 281.65 | 89,875 | 1.1117 | 336.43 |
| 2,000 | 275.15 | 79,495 | 1.0066 | 332.53 |

Tolerance: 0.05% on each value.

---

## 2. Flight: point mass (`core/exterior.js`): to verify

The state is position **r** and velocity **v** in the ballistic frame. Air-relative velocity: **u** = **v** − **w**(y), with u = |**u**|.

- d**r**/dt = **v**
- d**v**/dt = −(ρ·S·C_D(M) / (2m)) · u · **u** + **g**
- S = π·d²/4 (d is the reference diameter, the calibre)
- M = u / a(y) (Mach number)
- **g** = (0, −g, 0)

**C_D(M)** is a table for each projectile, interpolated linearly in M (piecewise-cubic later, if validation needs it). It is first estimated from the projectile's shape, then scaled by a single form factor i fitted to the range table's times of flight (§6).

**Integration:**
- RK4 with fixed dt = 1 ms.
- **Impact:** find where the path crosses the surface by linear interpolation between steps, then take one fractional RK4 step to that point.
- Ricochet and target hits are detected by segment-against-shape tests on each step.

**Test switches.** `fly(projectile, muzzleState, atmosphere, opts)` accepts `opts.spin = false`, `opts.cd = <constant>` (overrides the Cd table), `opts.atmosphere = 'constant'` (fixed ρ and a at the ground values, no wind), `opts.rho` (overrides density; 0 is a vacuum), `opts.gravity` (0 for the no-gravity test), `opts.baseHeight` (trunnion height above the ground, for air and wind) and `opts.groundAt(x, z)` (ground height; default flat). The analytic tests below use these, so each isolates one effect.

**Golden tests:**

1. **Vacuum.** With ρ = 0:
   - range on flat ground R = v₀²·sin(2θ)/g
   - time of flight T = 2·v₀·sin θ / g
   - apex height H = (v₀·sin θ)²/(2g)

   Tolerance 1e-6 relative. Test v₀ = 800 m/s at θ = 0.5°, 5° and 45°.
2. **Quadratic drag, no gravity.** g = 0, `opts.cd` constant, `opts.atmosphere = 'constant'`, no wind. With k = ρ·S·C_D/(2m):
   - v(x) = v₀·e^(−k·x)
   - t(x) = (e^(k·x) − 1)/(k·v₀)

   Tolerance 1e-6 relative at x = 500, 1,000 and 2,000 m.
3. **Wind symmetry.** With **spin off** (spin drift is one-sided by nature), a crosswind of +w and −w gives mirror-image lateral deflection, to 1e-9.
4. **Monotonic range.** Range increases with elevation from 0° to 15° (the 6-pounder's limit).
5. **Determinism.** Two runs with the same input give arrays that match bit for bit (`assert.deepStrictEqual` on Float64Arrays).

---

## 3. Flight: spin and drift (modified point mass)

**Implemented (task 2.L3), simplified.** `fly()` adds the yaw-of-repose lift; Magnus force and the C_Npα term are folded into one effective lift slope. The steady yaw is `α_R = 2 I_x p (v × a) / (ρ S d C_Mα v⁴)`, set by gyroscopic precession against the overturning moment. The lift it causes is `a = (C_Lα I_x p / (m d C_Mα u²)) (a_pm × u)`, in which the air density cancels. Spin decays by `dp/dt = ρ S d² u C_lp p / (2 I_x)`. Stability `s_g` is exported by `core/exterior.js`. The coefficients are estimates (`E`), and C_Lα is scaled so the drift at 1,800 m matches the Litz rule `1.25 (s_g + 1.2) t^1.4` inches. Replace them with shape-derived values when a source is found. Tests: `core/exterior.spin.test.js`.

### Outline (original plan)

These terms are added in Phase 2, by the lead,, transcribed from [McCoy] (chapter on the modified point-mass trajectory) and [STANAG 4355].

| Term | What it does |
|---|---|
| Spin rate | Starts at p₀ = 2π·v₀/(n·d), where n is the rifling twist in calibres per turn. It decays through the spin-damping moment coefficient C_lp |
| Yaw of repose | The small steady tilt of the projectile's axis off the flight path, which follows from spin, the overturning moment C_Mα and the curvature of the path. It adds lift (C_Lα) and Magnus force (C_Npα) |
| Spin drift | The lateral drift that results. It is to the right for right-hand twist |
| Gyroscopic stability | s_g = (I_x·p)² / (2·ρ·I_y·S·d·u²·C_Mα). The muzzle value must be above 1. Report s_g in the shot report |

**Golden tests:**
- s_g > 1 at the muzzle for every 6-pounder round, at standard conditions.
- Drift is zero when p = 0.
- Drift flips sign when the twist direction flips.
- If [McCoy] contains a published worked example, reproduce it to its printed precision.

The aerodynamic coefficients for these terms (C_Lα, C_Mα, C_Npα, C_lp) are estimated from the projectile's shape, using McDrag-style or semi-empirical methods. They are marked `E` in the data sheet.

---

## 4. Inside the barrel (`core/interior.js`): to verify

This is the standard single-chamber model from [C&J]. Symbols:

| Symbol | Meaning |
|---|---|
| C | Propellant charge mass |
| m | Projectile mass |
| A | Bore area |
| V_c | Chamber volume |
| x | Shot travel |
| v | Shot velocity |
| z | Fraction of the propellant burnt (0 to 1) |
| F | Propellant force constant ("impetus") |
| η | Covolume |
| δ | Propellant density |
| γ | Ratio of specific heats |
| S_b | Burning surface of the propellant |
| V_g | Initial volume of the propellant grains |
| a_v | Vieille burn-rate coefficient |

**Equations:**

- **Noble-Abel energy balance (Résal):**

  p · [V_c + A·x − (C/δ)(1 − z) − η·C·z] = F·C·z − (γ − 1)·(½·m_e·v² + E_loss)

  Here m_e = m·(1 + C/(3m)) is the Lagrange effective mass, and E_loss covers heat lost to the barrel and the work of engraving and friction.
- **Pressures (Lagrange gradient):**
  - p_base = p / (1 + C/(3m))
  - p_breech = p_base · (1 + C/(2m))
- **Burn rate (Vieille's law):** r = a_v·pⁿ.
- **Burnt fraction:** dz/dt = (S_b(z)/V_g)·r, where S_b(z)/V_g is the form function, the burning surface over the initial grain volume. For tubular cordite with one perforation, the surface stays close to constant (neutral burning).
- **Shot motion:**
  - m·dv/dt = A·p_base − R_bore(x, v)
  - dx/dt = v
  - The shot starts moving only once A·p_base exceeds the shot-start force.

**Outputs:** muzzle velocity, the curves p(t), p_breech(t), p_base(t) and p against travel, the barrel time, and the peak breech pressure.

**Calibration:** a_v, and the loss factors where data is missing, are fitted so the muzzle velocity and peak pressure match the data sheet for each round.

**Effects:**
- **Charge temperature** changes the burn rate, with a_v multiplied by (1 + k_T·(T_charge − T_ref)). T_ref is the standard charge temperature stated by the range table (data, not code). Fit k_T to the range table's temperature correction if the table has one.
- **Barrel wear** (counted in effective full charges) adds chamber volume and lowers the shot-start force.
- **Heat** raises the charge temperature for a round left sitting in a hot chamber.

**Golden tests:**
- **Work on the shot:** with no bore friction, the work done on it, ∫A·p_base dx, equals ½·m·v² to 1e-6 relative. This checks the integration.
- **Closed vessel:** hold the shot fixed and burn the whole charge (z = 1). The pressure must equal F·C / (V_c − η·C) to 1e-9 relative.
- **Muzzle velocity** within ±1% and peak pressure within ±3% of the data sheet values (`PLAN.md` §9).

---

## 5. Recoil (`core/recoil.js`): outline

- **Free recoil momentum:** m_r·V_r = m·v₀ + k_g·C·v₀, with k_g the gas momentum factor (from sources; typically quoted as 1.5–1.75). A muzzle brake reduces the gas term by its efficiency.
- **Recoil motion:** the recoiling mass against a hydraulic buffer, with force K·ẋ² through the orifice, plus a recuperator spring with a preload. Recoil length comes from the data sheet; K is fitted to it.
- **Run-out:** the spring returns the recoiling parts, with the buffer damping the run-out.
- **Carriage:** transmitted force against the spades and wheels, which can produce jump if the trail isn't set.

**Golden tests:**
- The momentum of the recoiling parts at the end of the gas phase equals the free-recoil momentum.
- The recoil length matches the data sheet within 5%.
- The recoiling parts return to battery.

---

## 6. Drag calibration and validation: outline

- `tools/firetable.mjs` writes elevation, time of flight, remaining velocity and drift against range for each round.
- `tools/validate.mjs` (under 5 s, so it fits the fast tier) compares that output with `data/validation/*.json`, which is transcribed from the range table.
- **If the range table can't be found:** validate against the best published firing table (Bird & Livingston, Hogg) at confidence B, and say so in the try-out note and the shot report. The targets in `PLAN.md` §9 are unchanged; only the evidence behind them is weaker, and the report shows that.
- **Fitting:** one form factor i per projectile, fitted with a 1-D minimiser on time-of-flight error. The fitted i and its residual errors are recorded in `data/research.md`. Don't fit more parameters than the table can support.

---

## 7. Damage (terminal ballistics): outline, Phase 7

| Effect | Approach | Source |
|---|---|---|
| Armour penetration | de Marre form v_lim = K·d^0.75·e^0.7 / m^0.5, adjusted for angle; or Thompson's formula; constants fitted to WW2 trial data | [B&L], [C&J] |
| Angle of impact | Effective thickness e/cos θ, with normalisation (the shot turning into the plate) that depends on its cap | [B&L] |
| Shatter gap | Shot breaking up against face-hardened plate over a band of velocities | [B&L] |
| Ricochet | A critical angle depending on the ratio of thickness to calibre, and on velocity | [B&L] |
| Spall behind the plate | A fragment cone whose half-angle and fragment count depend on the energy left over | Estimate (`E`), documented |
| HE fragments | Gurney velocity for a cylinder V = √(2E)·(M/C + ½)^(−½); fragment sizes from the Mott distribution N(>m) = N₀·exp(−(m/μ)^½) | [C&J] |
| Earth and sand | Poncelet: m·dv/dt = −A·(a + b·v²), giving depth x = (m/(2bA))·ln(1 + b·v₀²/a) | [C&J] |
| Concrete and brick | Petry or NDRC formula | [C&J] |

**Golden tests:**
- Penetration at the standard ranges falls inside the spread of trial data (`PLAN.md` §9).
- Penetration falls as the angle increases.
- Results don't depend on mesh tessellation (the same hit on finer geometry gives the same result).

---

## Gotchas

Add short notes here when a session learns something the next one needs.
