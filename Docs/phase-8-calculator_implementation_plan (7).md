# Phase 8: Calculator Prediction Engine

Adds a strictly decoupled water-demand and queue-risk prediction engine connected live to our 60-second campus foot-traffic window and the 38-unit Dispenser Manager. Users can tune real-world "What-If" scaling assumptions in Card 1 and immediately see per-zone risk levels, unserved hotspots, and one-click relocation suggestions update in real time inside Card 2.

---

## User Review & Critical Decisions

> [!IMPORTANT] All key UX decisions were confirmed during clarification and are locked into this plan. Review the defaults below before we proceed.

- **Confirmed Decision 1 — Card 2 Tab Layout**: Add a dedicated **3rd "Calculator" tab** alongside **Hotspots** and **Dispensers** (`Calculator | Hotspots | Dispensers`), keeping Card 2 slim and translucent so the Cafe and Residential Colleges stay clearly visible.
- **Confirmed Decision 2 — Interactive Recommendations**: Each recommendation in the **"Suggested Moves (Based on Live Flow)"** callout includes a one-click **"Try Move"** button that relocates a real dispenser unit immediately (marking it `Relocated` and recalculating all zone ratios live, with full Undo / Reset support in the Dispensers tab).
- **Confirmed Decision 3 — Zone List Ordering**: Sort the per-zone risk list with **Unserved Hotspots and High Queue Risk zones at the top**, followed by Watch zones, active Smooth zones, and zero-traffic quiet zones at the bottom.
- **Default Parameters (`CALCULATOR_CONFIG`)**:
  - Service capacity `Cap_unit = 30` refills per 60s window per dispenser.
  - Unserved Hotspot traffic alert threshold `N_z >= 8` scaled students passing through a zero-dispenser zone (`U_z === 0`).
  - Safe donor eligibility: a zone can suggest donating a unit only if it has `U_z >= 2` and remains safely below the `0.70` Watch threshold even after giving up one unit.

---

## 1. Overview & Core Concept

- **What It Does**: Transforms live observed movement (`recentEntries` per campus zone over the rolling 60-second window) and current water dispenser placement (`U_z` per zone) into steady, transparent queue-risk predictions across all 12 anonymized campus zones.
- **Target Audience / Persona**: Campus planners, student researchers, and presentation viewers evaluating whether the baseline 38-unit layout matches real student walking paths—and testing "What-If" relocations before making physical changes.
- **Key Value**: Closes the full 8-phase analytical loop: observe movement → spot ripples → inspect baseline units → model scaled demand → test a relocation with one click (or drag) and immediately see Queue Risk drop.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Tune Assumptions in Card 1**: Below the existing Time Presets (`Morning Rush` / `Midday / Eve` / `Night`) and Master Seed controls, the user adjusts three clearly labeled What-If sliders:
   - **Scale Multiplier (`M`)**: `1x` to `10x` (default `4x`), scaling simulated agents up to estimated campus cohort flow.
   - **Base Refill Rate**: `10%` to `60%` (default `30%`), percentage of passing students seeking a water refill.
   - **Hostel Pre-Fill Rate**: `0%` to `80%` (default `40%`), modeling how residential pre-filling lowers daytime campus refill demand.
   - A compact inline formula summary updates live beneath the sliders (`Effective Refill Rate = Base × (1 − Pre-Fill)`), plus a quiet reset-sliders action when modified from defaults.
2. **Inspect Live Queue Risk in Card 2 (`Calculator` Tab)**:
   - **Scaled Campus Load Summary**: Compact two-metric strip showing estimated scaled traffic (`∑N_z`), estimated water demand (`∑D_z` vs total campus capacity), and live alert counts (Unserved / High Risk / Watch).
   - **Suggested Moves Callout**: Surfaces 1–2 live, context-aware relocations (for example, moving a unit from a low-stress surplus zone such as Boys' Residential College or Blok 6 into an unserved Cafe or stressed single-unit block like B2/B4/B5). Clicking **"Try Move"** immediately relocates that specific unit (keeping its persistent ID, e.g., `BRC-15` or `B6-06`), focuses the updated map zone briefly, and recalculates all ratios on the spot.
   - **Per-Zone Risk List (Highest Risk First)**: Displays each of the 12 campus zones with its current dispenser count (`U_z`), scaled traffic (`N_z`), estimated demand (`D_z`), utilization bar & ratio (`ρ_z`), and explicit dual-coded risk status:
     - **Unserved Hotspot** (Red Alert, `U_z = 0` & `N_z >= 8`)
     - **High Queue Risk** (Red, `ρ_z >= 1.00`, with a subtle single-unit stress note when `U_z === 1`, such as B2, B4, or B5)
     - **Watch** (Amber, `0.70 <= ρ_z < 1.00`)
     - **Smooth** (Emerald, `ρ_z < 0.70`)
   - Clicking any zone row selects and centers that building on the map.
   - **Honest Observation Disclaimer**: Clean inline note at the bottom of the Calculator tab stating: *"Estimates based on user-defined assumptions, not live CCTV."*
3. **Live Cross-Tab Synchronization**: Dragging or click-placing any dispenser on the map—or clicking **Reset to Default Layout** in the Dispensers tab—immediately recomputes `ρ_z`, risk statuses, and Suggested Moves without resetting the running simulation.

### Visual Identity & Theme

- **Aesthetic Direction**: Continuation of the crisp dark-mode architectural blueprint & scientific simulation HUD (`#09101B` canvas, cool slate translucent panels).
- **Color Palette & Mood (60-30-10)**:
  - **60% Canvas**: Deep slate map field (`#09101B`).
  - **30% Structural Surfaces**: Translucent slate HUD glass with subtle hairline dividers (`border-slate-800/75`), preserving full map legibility around Cafe and Residential Colleges.
  - **10% Semantic Risk Accents (Dual-Coded — Never Color Alone)**:
    - Smooth: Emerald (`text-emerald-300`) paired with check/nominal indicator and `"Smooth"` text.
    - Watch: Amber (`text-amber-300`) paired with warning symbol and `"Watch"` text.
    - High Queue Risk / Unserved Hotspot: Coral Rose (`text-rose-300` / `bg-rose-500/12`) paired with alert icon and explicit `"High Queue Risk"` or `"Unserved Hotspot"` label (strictly avoiding the word `"habis"`).
    - Interactive Controls & Sliders: Sky / Cyan accents (`sky-400` / `cyan-400`) matching the existing simulator language.
- **Typography & Hierarchy**: Existing `Plus Jakarta Sans` display/body hierarchy paired with tabular monospace (`font-mono tabular-nums`) for all slider values, `N_z`, `D_z`, `U_z`, and `ρ_z` ratios so live numbers never jitter horizontally.
- **Anti-Slop Discipline**: Zero static pill enclosures around risk metadata (clean unboxed text with subtle typographic separators and slim utilization progress bars), zero thick left accent borders, and zero university identifiers.

### Interactive Feedback & Motion

- Slider drags update `N_z`, `D_z`, `ρ_z`, and Suggested Moves synchronously with zero perceptible lag (`<= 16ms`).
- One-click **"Try Move"** provides instant confirmation via the Dispenser Manager's existing `Relocated` marker state, live map droplet repositioning, and immediate removal/updating of the resolved suggestion in Card 2.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Strict Decoupling of the Prediction Calculator Engine**
  - *Chosen Approach*: Build the Calculator Engine as a pure, stateless calculation module that takes `(GatheringSnapshot, DispenserSnapshot, CalculatorParams)` and returns a complete `CalculatorSnapshot` (campus summary, sorted per-zone risk rows, and suggested moves).
  - *Why*: Keeps Movement, Gathering Detection, Visualisation, Dispenser Management, and Prediction Math 100% decoupled—any dispenser drag or slider change recalculates instantly in React memoization without touching the animation loop.
  - *Alternatives Considered*: Embedding demand math inside the Gathering Detector tick loop; rejected because it would couple assumption sliders to raw movement observation and violate module separation.

- **Decision 2: Safe Donor Verification for Suggested Moves**
  - *Chosen Approach*: Before recommending a move from Donor Zone `A` to Stressed/Unserved Zone `B`, the engine simulates `U_A - 1` and verifies Donor `A` still stays below `0.70` utilization (and prefers zones with the largest spare capacity headroom, such as Boys' Residential College, Girls' Residential College, or B6).
  - *Why*: Prevents oscillating recommendations where moving a unit fixes one hotspot only to break the donor zone.
  - *Alternatives Considered*: Picking the highest-unit zone blindly regardless of its own demand; rejected because during Night preset, residential colleges carry heavier traffic.

- **Decision 3: Rolling 60-Second Window vs Cumulative Entries**
  - *Chosen Approach*: Drive `N_z` strictly from `GatheringSnapshot.zones[z].recentEntries` (the 60-second rolling window added in our MVP 3 audit).
  - *Why*: Keeps `D_z` and `ρ_z` steady and meaningful during long observation sessions instead of inflating infinitely toward red across every zone.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌───────────────────────────┐   ┌────────────────────────────┐
│    Gathering Detector     │   │  Dispenser Management Sys  │
│  (60s rolling C_pass /    │   │  (38 units + live U_z &    │
│   recentEntries per zone) │   │   relocate/restore helpers)│
└─────────────┬─────────────┘   └─────────────┬──────────────┘
              │                               │
              │ GatheringSnapshot             │ DispenserSnapshot
              ▼                               ▼
┌────────────────────────────────────────────────────────────┐
│              Prediction Calculator Engine (Pure)           │
│  CALCULATOR_CONFIG (Cap_unit=30, thresholds, defaults)     │
│  Inputs: GatheringSnapshot + DispenserSnapshot + Sliders   │
│  Math: N_z = recentEntries * M                             │
│        EffRate = BaseRefill * (1 - HostelPreFill)          │
│        D_z = N_z * EffRate                                 │
│        rho_z = U_z > 0 ? D_z / (U_z * Cap_unit) : Infinity │
│  Outputs: CampusTotals + Sorted ZoneRisks + SuggestedMoves │
└─────────────────────────────┬──────────────────────────────┘
                              │ CalculatorSnapshot
         ┌────────────────────┴────────────────────┐
         ▼                                         ▼
┌─────────────────────────┐             ┌──────────────────────────────────┐
│  Card 1: What-If Sliders│             │  Card 2: 3-Tab Right Panel       │
│  • Scale Multiplier (M) │             │  [Calculator | Hotspots | Units] │
│  • Base Refill Rate (%) │             │  • Scaled Campus Load KPIs       │
│  • Hostel Pre-Fill (%)  │             │  • Suggested Moves + "Try Move"  │
│  • Live Eff. Rate note  │             │  • Sorted Zone Risk List (ρ_z)   │
└─────────────────────────┘             │  • Observation-based disclaimer  │
                                        └──────────────────────────────────┘
```

### Data Model & State

- **`CalculatorConfig`**: Single centralized object at the top of the calculator module holding `capPerUnitPerWindow: 30`, `watchThresholdRho: 0.70`, `highRiskThresholdRho: 1.00`, `unservedTrafficThreshold: 8`, `donorSafeHeadroomRho: 0.70`, `maxSuggestions: 2`, and default slider bounds/values (`M: 4`, `baseRefillRate: 0.30`, `hostelPreFillRate: 0.40`).
- **`CalculatorParams`**: React state owned at the app root (`scaleMultiplier`, `baseRefillRate`, `hostelPreFillRate`) passed to Card 1 sliders and into the memoized Calculator Engine.
- **`ZonePredictionMetrics`**: Per-zone record containing `zoneId`, `zoneName`, `recentEntries`, `dispenserCount` (`U_z`), `estimatedTraffic` (`N_z`), `estimatedDemand` (`D_z`), `serviceCapacity`, `rho` (`number`, may be `Infinity`), `riskStatus` (`'unserved_hotspot' | 'high_queue_risk' | 'watch' | 'smooth'`), `isSingleUnitStressed` (`boolean`), and `isQuiet` (`boolean`).
- **`SuggestedRelocation`**: Actionable recommendation containing `id`, `fromZoneId`, `fromZoneName`, `donorUnitId`, `toZoneId`, `toZoneName`, `reason`, `targetRiskStatus`, and `projectedTargetRho`.
- **`CalculatorSnapshot`**: Aggregated totals (`totalScaledTraffic`, `totalEstimatedDemand`, `totalCapacity`, `effectiveRefillRate`, risk counts), priority-sorted `zones` array, and up to 2 `suggestedMoves`.

### Interactive Component & State Mapping

- **Card 1 What-If Sliders (`onChange`)**: Mutate `CalculatorParams` state → `useMemo` recomputes `CalculatorSnapshot` immediately → Card 2 Calculator tab updates `N_z`, `D_z`, `ρ_z`, risk statuses, and suggestions in the same frame.
- **Card 2 Tab Switcher (`Calculator | Hotspots | Dispensers`)**: Switches right-panel content cleanly without shifting camera or altering simulation state; defaults to `Calculator` (or switches seamlessly to `Dispensers` when a user clicks a 4+ map cluster badge).
- **Suggested Move `"Try Move"` Button (`onClick`)**: Resolves a clean destination snap target inside the target zone via the Dispenser Manager's zone anchor helper, invokes the existing `handleRelocateDispenser(donorUnitId, targetSnap)`, marks the unit `Relocated`, updates `DispenserSnapshot` (`U_z`), and triggers immediate live recalculation of `CalculatorSnapshot`.
- **Zone Risk Row (`onClick`)**: Selects that campus building in the Bottom-Center Inspector and smoothly focuses the map camera on that zone's center.
