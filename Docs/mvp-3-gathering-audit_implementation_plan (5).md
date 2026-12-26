# MVP 3 Audit Tweaks — Gathering Rules, Non-Overlapping Radii & Right-Panel Framing

This refinement tightens the Gathering Detector and Visualisation System before Phase 7 so ripples fire only on genuine multi-student crowding, eliminates overlapping double-ripples, measures unique campus zone entries accurately for Phase 8, and keeps the eastern Cafe and Residential College corridor clearly visible while Card 2 is open.

## User Review & Critical Decisions

> [!IMPORTANT]
> The following preferences were confirmed during clarification and are incorporated into this plan:
> - **Confirmed Decision 1 (Card 2 Visibility)**: Make Card 2 slimmer and more translucent *and* gently shift the map framing left whenever Card 2 is open so the Cafe and Residential College hotspots remain unobstructed.
> - **Confirmed Decision 2 (Verify Layout Audit Rings)**: Display subtle dashed detection-radius rings around all monitored waiting spots and junctions whenever **Verify Layout** is toggled on.
> - **Confirmed Decision 3 (Zone-Level Pass-Through Display)**: Display total unique **Zone Entries** alongside a compact **Top Active Zones** list inside Card 2's Observed Flow Inputs section ahead of Phase 8.

---

## 1. Overview & Core Concept

- **What It Does**: Centralizes all gathering rules and radii into a single tweakable configuration object (`GATHERING_CONFIG`), raises ripple thresholds so solo agents never trigger false alarms, prunes overlapping detection circles, calms ripple pacing, upgrades Pass-Through counting to strict unique zone entries, and frames the map cleanly beside a slimmer right-hand HUD card.
- **Target Audience / Persona**: Campus flow researchers and planners inspecting bottleneck formation, tuning crowd thresholds, and verifying Phase 8 flow inputs without visual clutter.
- **Key Value**: Cleaner, calmer, trustworthy bottleneck signals—every Yellow or Red ripple reflects a real multi-student convergence or waiting cluster rather than noise or colliding detection rings.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **Live Crowding Observation**: With 5 initial students, solo walkers and lone gazebos remain calm (no ripples). When 2+ friends dwell together or 3+ walkers converge at a spot, a soft **Yellow (Moderate Watch)** ripple appears; when 3+ agents dwell together or 4+ converge simultaneously, a calm **Red (High-Density Bottleneck)** ripple activates. When the spot empties, the ripple clears cleanly after `1.4s`.
2. **Spatial Audit in Verify Layout**: Toggling **Verify Layout** overlays crisp dashed detection-radius circles (`24px` standard gazebos/junctions, `34px` B2 central hub) alongside the existing `#01–#18` pin badges and graph junction dots so non-overlapping coverage can be visually verified at a glance.
3. **Inspecting Eastern Hotspots with Card 2 Open**: Opening Card 2 reveals a slimmer translucent glass panel while smoothly nudging the resting map view slightly left so Boys' Residential College, Cafe, Girls' Residential College, and the three Wait for Friend pins stay in clear sight. Clicking any hotspot in Card 2 centers the target inside the *visible* map viewport between open side panels.
4. **Reviewing Zone-Level Flow Inputs**: Card 2's top Observed Flow Inputs section reports unique **Zone Entries** and **Peak Dwell**, followed by a compact **Top Active Zones** breakdown (unique entries + peak dwell per building) ready to feed Phase 8's Prediction Calculator.

### Visual Identity & Theme
- **Aesthetic Direction**: Calm, dark-mode architectural cartography—high legibility with restrained semantic accents and zero static pill badges.
- **Color Palette & Mood**: Preserves the deep slate/navy canvas (`#09101B`), glowing yellow main footpaths (`#FDE047`), green shortcut corridors (`#22C55E`), and dark glass HUD surfaces. Card 2 uses a lighter translucent glass backdrop (`rgba(13, 21, 35, 0.72)`) with a crisp hairline border (`rgba(51, 74, 107, 0.55)`) and narrower width (`268px–282px`) to preserve eastern canvas breathing room.
- **Typography & Hierarchy**: Keeps the existing `Plus Jakarta Sans` display headings, `DM Sans` UI body copy, and `IBM Plex Mono` with `tabular-nums` for all live counters, zone entries, and dwell tallies.
- **Interactive Feedback & Motion**:
  - **Yellow Ripple (Moderate Watch)**: Soft amber radial core + 2 concentric rings expanding gently on a `2.5s` cycle (`transform`/`opacity` only).
  - **Red Ripple (High-Density Bottleneck)**: Softened coral/rose radial core (reduced peak fill and stroke opacity) + 3 concentric rings slowed from `1.25s` to `1.8s` so high-density alerts remain unmistakable yet comfortable to watch over long sessions.
  - **Hold Decay**: Reduced from `2.6s` to `1.4s` for brisk, flicker-free clearing.
  - **Accessibility**: Dual-coded severity labels (`High-Density Bottleneck` / `Moderate Watch` + icons) and `prefers-reduced-motion` static fallback preserved.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Single `GATHERING_CONFIG` Object**
  - *Chosen Approach*: Consolidate all thresholds, radii, hold duration, rolling window, and zone boundary buffer into one exported `GATHERING_CONFIG` constant at the top of the Gathering Detector module.
  - *Why*: Makes future tuning and scenario calibration effortless from a single spot without hunting through helper functions.
  - *Alternatives Considered*: Scattering module-level constants across multiple functions (harder to audit and tweak).

- **Decision 2 — Recalibrated Gathering Rules**
  - *Chosen Approach*:
    - **None**: `0–1` visible agent (even if dwelling or after frequent pass-throughs).
    - **Yellow (Moderate Watch)**: `currentDwellCount >= 2` OR `currentCount >= 3`.
    - **Red (High-Density Bottleneck)**: `currentDwellCount >= 3` OR `currentCount >= 4`.
  - *Why*: Matches real campus crowd semantics—a lone student waiting is normal, two friends waiting warrants early watch, and three+ waiting or four+ bunching represents an actual bottleneck.
  - *Alternatives Considered*: Keeping recent pass-through velocity as a Yellow trigger for 1 dwelling student (caused false alarms on solo agents).

- **Decision 3 — Non-Overlapping Detection Radii + Single-Owner Spot Assignment**
  - *Chosen Approach*: Shrink standard waiting gazebos to `24px`, key footpath junctions to `25px`, and the B2 central hub to `34px`. Remove the redundant `Blok 6 South Spine Junction` (which sat only `28.4px` from `B6 SW Gazebo`), leaving 7 clean footpath junctions + 18 verified waiting spots (`25` monitored locations total). In addition, assign each visible agent to at most **one** monitored spot (the nearest location within radius) per tick.
  - *Why*: Eliminates double-ripples both around B4–B5 / B6 and between the two intentionally stacked south-Cafe pins (`#17` Path Bend and `#18` Girls College, `27.2px` apart in the master sketch) without moving any verified pin coordinates.
  - *Alternatives Considered*: Moving verified sketch pinpoints apart (rejected to preserve 100% spatial fidelity to the master sketch).

- **Decision 4 — True Zone-Level Pass-Through Counting**
  - *Chosen Approach*: Evaluate zone presence directly against each of the 12 campus building footprints (point-in-polygon with a small perimeter corridor buffer) using edge-triggered entry sets per zone, completely separate from spot-circle counts.
  - *Why*: An agent walking through Blok 1 past all three interior gazebos records strictly **+1** zone entry for Blok 1 rather than +3, providing accurate Phase 8 Prediction Calculator totals.
  - *Alternatives Considered*: Summing spot pass-throughs per building (inflates counts for multi-gazebo buildings like B1 and B6).

- **Decision 5 — Viewport-Aware Framing for Card 2**
  - *Chosen Approach*: Combine a slimmer, slightly more translucent Card 2 with a gentle leftward camera offset when Card 2 is open, and bias click-to-focus centering toward the unobstructed canvas center between open cards.
  - *Why*: Keeps the Cafe and both Residential Colleges visible at default zoom without shrinking the entire campus map or forcing users to collapse Card 2.
  - *Alternatives Considered*: Collapsing Card 2 by default (hides live hotspot monitoring on first load).

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram
```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    App Simulation Orchestrator                          │
│  • Runs decoupled rAF tick: Movement -> Gathering -> Visualisation      │
│  • Manages viewport-aware camera framing when Card 2 opens / closes     │
└───────────────┬─────────────────────────────────────────┬───────────────┘
                │                                         │
                ▼                                         ▼
┌───────────────────────────────────────┐ ┌───────────────────────────────┐
│  Movement System (UNCHANGED)          │ │  Gathering Detector Module    │
│  • Seeded routines & Dijkstra paths   │ │  • GATHERING_CONFIG (top)     │
│  • B1–B6 (+)/(−) spawn controls       │ │  • 18 pins + 7 junctions (25) │
│  • Emits visible StudentAgent coords  │ │  • Nearest-spot ownership     │
└───────────────────────────────────────┘ │  • True polygon zone-entry    │
                                          │    Pass-Through tracker (12)  │
                                          │  • 1.4s hold-decay smoother   │
                                          └───────────────┬───────────────┘
                                                          │ GatheringSnapshot
                                                          ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  Visualisation System & Map Canvas / HUD                                │
│  • GatheringRippleLayer: calm localized SVG ripples (2.5s Y / 1.8s R)   │
│  • Verify Layout Layer: dashed detection-radius rings (24/25/34px)      │
│  • Slimmer translucent Card 2: Zone Entries + Top Active Zones +        │
│    clickable Yellow/Red Ripple Hotspots (centers in visible viewport)   │
└─────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State
- **`GATHERING_CONFIG`**: Single structured configuration object holding `standardGazeboRadiusPx` (`24`), `largeHubRadiusPx` (`34`), `junctionRadiusPx` (`25`), `zoneBoundaryBufferPx` (`16`), `rippleHoldSeconds` (`1.4`), `yellowMinDwellCount` (`2`), `yellowMinTotalCount` (`3`), `redMinDwellCount` (`3`), and `redMinTotalCount` (`4`).
- **`GatheringSnapshot`**:
  - `totalPassThroughs`: Strictly the sum of unique **zone entries** across all 12 campus zones (not the sum of spot circles).
  - `zones`: Per-building unique entry counts, live occupants, peak dwell counts, and peak severity, feeding Card 2's **Top Active Zones** list and future Phase 8 scaling.
  - `spots` & `activeRipples`: Per-spot live counts, dwell counts, spot pass-throughs, peak dwell, and smoothed `yellow` / `red` severity.
- **`MONITORED_LOCATIONS`**: Exported read-only array of the 25 non-overlapping monitored spots (with their configured `radius`) so both the Gathering Detector and the **Verify Layout** audit ring overlay stay 100% synchronized from a single source of truth.

### Interactive Component & State Mapping
- **Verify Layout Toggle**: Turns on `#01–#18` badges, graph junction nodes, and dashed detection-radius circles around all 25 monitored locations (plus a matching Verify Mode legend entry).
- **Card 2 Collapse / Expand Toggle**: Toggles Card 2 open/closed and applies a gentle horizontal camera shift (`-86` world units when open on default view, smoothly reversed when closed) while keeping manual pan/zoom fully responsive.
- **Reset View Button**: Restores the balanced framing appropriate for the current Card 2 open/closed state so eastern Cafe & Residential College pins remain unobstructed.
- **Hotspot & Top Active Zone Click Handlers**: Focuses the map on the clicked hotspot or zone centered inside the unobstructed viewport between Card 1 and Card 2, and opens the bottom-center inspector for waiting spots or buildings.
