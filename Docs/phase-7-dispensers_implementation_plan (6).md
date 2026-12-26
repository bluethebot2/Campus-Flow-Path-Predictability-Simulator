# Phase 7 — Dispenser Management System ("Before" Baseline & "What-If" Relocation)

This phase adds a strictly decoupled Dispenser Management System managing all 38 campus water dispensers in their current default baseline zones, enabling clean map visualization and interactive "What-If" relocation while exposing live per-zone unit counts (`U_z`) for Phase 8.

## User Review & Critical Decisions

> [!IMPORTANT]
> The following design choices were confirmed during clarification and shape this implementation:
> - **Confirmed Decision 1 (Panel Placement)**: House the Dispenser Manager as a dedicated **Dispensers** tab inside Card 2 alongside the existing **Hotspots** tab, keeping the map unobstructed with zero extra floating drawers.
> - **Confirmed Decision 2 (High-Count Map Display)**: Render a compact water-droplet **cluster badge** for zones holding `4+` zone-level units (`B3 = 4`, `B6 = 6`, `Girls' College = 8`, `Boys' College = 15`) and neat **individual droplet pins** for zones holding `1–3` units (`B1 = 2`, `B2 = 1`, `B4 = 1`, `B5 = 1`) as well as any unit placed onto a specific gazebo or footpath corridor.
> - **Confirmed Decision 3 (Relocation Interaction)**: Support **both** click-to-place (pick any unit ID, then click an eligible destination on the map) and direct drag-and-drop on individual pins, with **smart snap** to the 18 waiting pinpoints, footpath corridors, and eligible campus zones.

---

## 1. Overview & Core Concept

- **What It Does**: Initializes the full 38-unit "Before" baseline across 8 default campus zones (`B1: 2`, `B2: 1`, `B3: 4`, `B4: 1`, `B5: 1`, `B6: 6`, `Boys' College: 15`, `Girls' College: 8`), displays them cleanly on the dark-mode map with a show/hide toggle, lets users inspect and relocate any unit by persistent unique ID onto any eligible academic block, residential college, Cafe, Mosque, corridor, or waiting pinpoint, tracks every relocation against the baseline, and maintains live `U_z` per-zone unit counts for Phase 8.
- **Target Audience / Persona**: Campus facility planners and simulation reviewers testing whether shifting under-utilized dispensers toward high-traffic walkways, Cafe/Mosque hubs, or waiting gazebos improves coverage before running Phase 8 demand predictions.
- **Key Value**: Lets planners compare the exact existing 38-unit campus layout against custom "What-If" interventions in seconds, with one-click reset back to baseline and zero clutter on the map.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **Baseline Inspection**: Opening the map shows all 38 dispensers in their default zones—crisp cyan droplet pins in `B1` (`2`), `B2` (`1`), `B4` (`1`), `B5` (`1`), and compact count cluster badges in `B3` (`4`), `B6` (`6`), `Girls' Residential College` (`8`), and `Boys' Residential College` (`15`). A **Dispensers** toggle in the top-right map toolbar lets users hide or show all dispenser markers anytime.
2. **Browsing & Filtering in Card 2**: Switching Card 2's segmented header from **Hotspots** to **Dispensers** reveals the live baseline summary (`38 Units · X Relocated`), a quick zone filter (`All`, `Relocated`, or any campus zone), and a clean list of dispenser units grouped by zone showing persistent ID (`B6-06`), current zone/spot, and relocation state. Clicking a cluster badge on the map automatically opens Card 2's **Dispensers** tab filtered to that zone so individual unit IDs can be picked cleanly.
3. **Click-to-Place Relocation**: Clicking **Move** on any unit (whether inside a cluster or an individual pin) activates a clear placement banner at the bottom-center of the map (`Placing B6-06 — click any zone, gazebo, or footpath to place · Esc to cancel`). Moving the cursor over the map shows a live ghost droplet preview that gently snaps onto nearby waiting pinpoints (`24px` snap radius) or footpath segments (`22px` snap radius) and previews the destination zone label before clicking to confirm.
4. **Direct Drag-and-Drop Relocation**: Users can also press and drag any individual water-droplet pin directly across the canvas (without panning the map) and drop it onto another building, waiting gazebo, Cafe, Mosque, or footpath corridor—with the same smart-snap feedback and automatic zone reassignment.
5. **Tracking Changes & Baseline Reset**: Moved units keep their persistent unique ID (e.g., `B6-06`), automatically update their assigned zone, display an emerald **Relocated** indicator both in Card 2 and via a subtle emerald accent ring on the map pin, and can be restored individually or all at once via **Reset to Default Layout**.

### Visual Identity & Theme
- **Aesthetic Direction**: Refined dark-mode architectural cartography—high-legibility cyan-teal water iconography that remains immediately distinct from moving sky-blue student dots, amber waiting gazebos, rose Wait for Friend pins, and yellow/green footpaths.
- **Color Palette & Mood**:
  - *Baseline Dispenser Pin / Cluster*: Crisp cyan-teal droplet (`#06B6D4` fill, `#CFFAFE` highlight) seated inside a compact dark slate housing (`#0B1626`) with a `#22D3EE` hairline border.
  - *Relocated Dispenser Pin*: Same droplet silhouette with an unmistakable emerald ring accent (`#34D399`) and explicit `Relocated` text label in Card 2 and the bottom-center inspector (dual-coded, never color-alone).
  - *Active Placement / Smart-Snap Target*: Soft dashed cyan snap ring around the hovered waiting gazebo, footpath point, or building zone.
- **Typography & Hierarchy**: Consistent `Plus Jakarta Sans` section headers, `DM Sans` body copy, and `IBM Plex Mono` (`tabular-nums`) for persistent unit IDs (`BRC-01`, `B6-06`), cluster totals, and `U_z` per-zone counts. Zero static pill enclosures—metadata uses clean unboxed text with `·` separators.
- **Interactive Feedback & Motion**: Smooth `≤150ms` hover/selection transitions using compositor-only `transform` and `opacity`; clicking outside or pressing `Escape` cancels placement mode cleanly without dead states.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Hybrid Cluster (`4+`) vs. Individual (`1–3`) Map Rendering**
  - *Chosen Approach*: Zones with `4+` building-anchored units automatically render as one neat water-droplet cluster badge (displaying count + relocated dot if any unit inside was moved there); zones with `1–3` building-anchored units render as neatly spaced individual droplet pins. Any unit snapped onto a specific waiting gazebo, Wait for Friend spot, or footpath corridor always renders as its own individual pin at that exact spot.
  - *Why*: Eliminates visual congestion inside `Boys' College (15)` and `Girls' College (8)` while keeping individual "What-If" spot placements directly visible and draggable on the map.
  - *Alternatives Considered*: Drawing all 38 individual icons inside residential polygons (overcrowds residential labels and hides nearby Wait for Friend pins).

- **Decision 2 — Card 2 Tabbed Workspace (`Hotspots` | `Dispensers`)**
  - *Chosen Approach*: Add a clean two-tab segmented switcher inside Card 2's header so **Hotspots** (Phase 5–6 live ripples & Phase 8 zone inputs) and **Dispensers** (Phase 7 38-unit manager & `U_z` inventory) share the slimmer translucent right panel, with live indicator counts visible on the inactive tab.
  - *Why*: Preserves the unobstructed campus canvas and existing left-shift map framing without adding a third floating HUD card.
  - *Alternatives Considered*: Adding a third floating drawer (reduces visible map area on standard laptop viewports).

- **Decision 3 — Automatic Zone Assignment & `U_z` Exposure for Phase 8**
  - *Chosen Approach*: Resolve every drop position in priority order: (1) snapped waiting pinpoint -> its parent building zone (or `CAFE` for the 3 Wait for Friend pins near the Cafe), (2) building footprint polygon check across all eligible zones (`B1–B6`, `BOYS_COLLEGE`, `GIRLS_COLLEGE`, `CAFE`, `MOSQUE`, `MOSQUE_SHELTER`, `MAIN_HALL`), (3) snapped footpath corridor -> nearest adjacent campus zone for clean `U_z` attribution while recording `placementKind: 'footpath_corridor'` and the corridor label.
  - *Why*: Guarantees every one of the 38 units always maps deterministically to a valid campus zone in `U_z` (`sum(U_z) === 38`) so Phase 8's Prediction Calculator never loses or double-counts a relocated dispenser.
  - *Alternatives Considered*: Leaving corridor-placed units unassigned (`null` zone), which would under-count campus supply in Phase 8 zone ratios.

- **Decision 4 — Strict Module Decoupling**
  - *Chosen Approach*: Keep the Dispenser Management System completely isolated from Movement, Gathering Detector, and Visualisation System—communicating only through clean immutable snapshots (`DispenserSnapshot`) orchestrated in the root app state.
  - *Why*: Upholds the 8-phase pipeline boundary so Phase 8 can read `GatheringSnapshot` and `DispenserSnapshot` side-by-side without tangling simulation systems.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram
```text
┌───────────────────────────────────────────────────────────────────────────┐
│                      App Simulation Orchestrator                          │
│  • Holds decoupled Movement, Gathering, and Dispenser states              │
│  • Exposes live DispenserSnapshot (units + U_z zone counts) for Phase 8   │
│  • Coordinates active placement / drag-and-drop & Reset to Default        │
└──────────┬────────────────────────┬──────────────────────────┬────────────┘
           │                        │                          │
           ▼                        ▼                          ▼
┌─────────────────────┐  ┌──────────────────────┐  ┌────────────────────────┐
│ Movement & Gathering│  │ Dispenser Manager    │  │ Map Canvas & Card 2    │
│ (UNCHANGED)         │  │ Module (NEW, Phase 7)│  │                        │
│ • 30-max agents     │  │ • 38 baseline units  │  │ • Top toggle: show/hide│
│ • 25 gathering spots│  │   with persistent ID │  │ • Hybrid SVG layer:    │
│ • Calm Y/R ripples  │  │ • Smart-snap engine  │  │   4+ cluster badges &  │
│ • Zone entries      │  │   (spots/paths/zones)│  │   1-3 draggable pins   │
│                     │  │ • Auto zone resolver │  │ • Card 2 Tabs:         │
│                     │  │ • Relocated tracker  │  │   [Hotspots|Dispensers]│
│                     │  │ • Live U_z counters  │  │ • Placement HUD banner │
└─────────────────────┘  └──────────────────────┘  └────────────────────────┘
```

### Data Model & State
- **`WaterDispenserUnit`**:
  - `id`: Immutable persistent identifier (`B1-01`..`B1-02`, `B2-01`, `B3-01`..`B3-04`, `B4-01`, `B5-01`, `B6-01`..`B6-06`, `BRC-01`..`BRC-15`, `GRC-01`..`GRC-08`).
  - `defaultZoneId` / `defaultPosition`: Original baseline assignment for instant single-unit or full-campus reset.
  - `currentZoneId` / `currentZoneName`: Auto-updated zone ID and neutral display name after every move.
  - `placementKind`: `'building_zone' | 'waiting_spot' | 'footpath_corridor'`.
  - `attachedSpotId` / `locationLabel`: Linked waiting pinpoint ID (if snapped to one of the 18 spots) and clean human-readable location label.
  - `position`: World `(x, y)` coordinates.
  - `isRelocated`: Boolean comparing current placement against baseline.
- **`DispenserSnapshot`**:
  - `units`: All 38 `WaterDispenserUnit` records.
  - `countsByZone` (`U_z`): Live `Record<string, number>` across all 12 campus zones (always summing to 38, ready for Phase 8).
  - `defaultCountsByZone`: Baseline counts for clean delta display (e.g., `B2: 2 (+1)` vs `B6: 5 (-1)`).
  - `relocatedCount`: Total units moved from baseline.

### Interactive Component & State Mapping
- **Top Toolbar Dispenser Toggle**: Toggles visibility of the map's dispenser markers (`showDispensers`, default `true`) without affecting Card 2's inventory or `U_z` state.
- **Card 2 Tab Switcher (`Hotspots` | `Dispensers`)**: Switches smoothly between Phase 5–6 live gathering hotspots and the Phase 7 Dispenser Manager; displays relocated count or active ripple count inline.
- **Map Cluster Badge Click**: Opens Card 2 to the **Dispensers** tab pre-filtered to that zone and highlights the zone on the map so users can pick any individual unit ID (`BRC-01`..`BRC-15`, `GRC-01`..`GRC-08`, `B6-01`..`B6-06`, `B3-01`..`B3-04`).
- **Click-to-Place & Direct Drag Handlers**:
  - Selecting **Move** on any unit sets `placingUnitId`; hovering the map runs the smart-snap resolver to preview valid snap position and target zone; clicking confirms relocation; pressing `Escape` or clicking Cancel exits cleanly.
  - Dragging an individual droplet pin suppresses canvas pan via pointer capture, updates the live snap preview during drag, and commits the move on pointer release (or ignores drops outside all eligible campus locations with a gentle revert).
- **Bottom-Center Dispenser Inspector**: Selecting any individual dispenser pin shows its persistent ID, baseline vs. current zone, placement type, **Move Unit** action, and **Restore Unit** (if relocated).
- **Reset to Default Layout**: Restores all 38 units to their original baseline zones and coordinates in one click, clearing all `Relocated` flags and resetting `U_z` back to the "Before" distribution.
