# Campus Flow & Path Predictability Simulator — Phase 1 Implementation Plan

Build Phase 1 of a lightweight, 100% anonymized, client-only 2D interactive campus map prototype that translates the hand-drawn master sketch into a dark-mode architectural canvas backed by a structured pedestrian graph, ready to plug directly into Phases 2–8 without rewriting the map.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> All Phase 1 scope boundaries, strict anonymization rules, and your three clarifying preferences are locked in below. Review and approve to begin building Phase 1 only (no agents, movement, ripples, dispensers, or calculator math yet).

- **Confirmed Decision 1 — Map Exploration**: Interactive pan, zoom (wheel, buttons, and fit-to-screen reset), and click-to-inspect details for every building and all 18 waiting pinpoints.
- **Confirmed Decision 2 — Verification Mode**: Include a toggleable **Verify Layout** overlay that numbers all 18 pinpoints (`#1–#18`), reveals pedestrian graph junctions and edge connections, and provides a quick coordinate/zone audit view prior to Phase 2.
- **Confirmed Decision 3 — Background Context**: Render subtle, low-contrast perimeter loop roads, the northwest roundabout, terraced contours south of Main Hall, and dark-emerald tree silhouettes matching the hand-drawn sketch.
- **Strict Scope & Privacy Guardrail**: Zero real university, street, town, mosque, or faculty names anywhere in UI, tooltips, metadata, or code comments. The hatched utility structure southeast of Blok 5 is completely omitted. No "habis" terminology—reserved terminology uses "Queue Risk" / "High Demand".

---

## 1. Overview & Core Concept

- **What It Does**: Presents an interactive, dark-mode stylized 2D campus map matching the exact spatial proportions and orientations of the hand-drawn master sketch. It layers all 12 anonymized campus buildings/landmarks, the dual pedestrian network (Yellow Main Footpaths and Green Shortcut Footpaths), and all 18 verified waiting gazebos and "Common Wait for Friend" pinpoints inside a clean floating-HUD shell.
- **Target Audience / Persona**: University students, campus planners, and solo simulation designers auditing spatial accuracy, footpath connectivity, and waiting-spot alignment before activating agent traffic, crowd ripples, water dispensers, and queue-risk math in subsequent phases.
- **Key Value**: Establishes an exact, verified geometric and graph foundation upfront so Phases 2–8 (Movement, Gathering Detection, 38 Water Dispensers, and Queue-Risk Calculator) attach cleanly via structured `(x, y)` coordinates and adjacency lists without map rework.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **Immediate Map Orientation (Zero-State)**: The user lands directly on the full-viewport dark architectural campus map centered cleanly between two sleek collapsible floating HUD cards, framed by the top observation-model disclaimer bar and bottom-left map legend.
2. **Pan, Zoom & Label Control**: Users drag to pan, scroll or click bottom-right zoom controls (`+`, `−`, Reset Fit) to inspect tight building interiors (like B1, B5, B6, or the Cafe corridor), and toggle pinpoint/building labels on or off via a compact map toolbar.
3. **Click-to-Inspect Verification**: Clicking any of the 12 buildings or 18 waiting pinpoints highlights its footprint or marker ring and opens a compact, dismissible inspector popover showing its anonymized label, category, spot ID, location note, and core activity area classification.
4. **Layout & Graph Verification Mode**: Toggling **Verify Layout** overlays numbered badges (`#1`–`#18`) on every waiting pinpoint and exposes the underlying footpath graph nodes and junction connections so the user can sign off on every single position before moving to Phase 2.
5. **HUD Shell Exploration**: Users can collapse or expand Card 1 (Left: Phase 2–4 placeholder for Agent Profile List, Scenario/Environment Controls, and Master Seed) and Card 2 (Right: Phase 6–8 placeholder for Prediction Calculator & Yellow/Red Ripple Hotspot List) to maximize unobstructed map visibility.

### Visual Identity & Theme
- **Aesthetic Direction**: Refined dark-mode architectural cartography inspired by the dark map mockup—calm deep navy-slate terrain, crisp geometric building blocks, softly illuminated yellow and green pedestrian corridors, and frosted translucent HUD surfaces—while strictly honoring the hand-drawn sketch's building angles, relative sizes, and right-side Cafe-between-Colleges layout.
- **Color Palette & Mood (60-30-10 Budget)**:
  - *60% Dominant Map Canvas*: Deep slate-navy backdrop (`#0A111C` / `#0F172A`), subtle road ribbons (`#172234` with `#23334B` hairlines), muted organic tree silhouettes (`#102727` with `#183C39` strokes).
  - *30% Structural Surfaces & Buildings*: Academic blocks (`#1A273B` fill, `#334A6B` stroke), Mosque & Mosque Shelter subtle plum-slate tint (`#241F38` fill, `#5B4B7A` stroke), Residential Colleges warm slate-amber accent outline (`#26232D` fill, `#785A46` stroke), Cafe distinct burgundy-slate (`#2C1E2E` fill, `#8A4E6E` stroke), and frosted HUD cards (`rgba(13, 21, 34, 0.84)` with `backdrop-blur-md` and `1px` `#24344D` hairline border).
  - *10% Semantic Corridor & Marker Accents*:
    - Main Footpath: Luminous warm amber-yellow (`#FACC15` core with soft `#EAB308` outer glow).
    - Shortcut Footpath: Crisp emerald-green (`#22C55E` core with subtle `#10B981` glow).
    - Waiting Gazebo Pinpoint: Warm gold-amber marker (`#F59E0B`), with `B2` central hub rendered larger with a double concentric halo.
    - Common Wait for Friend Pinpoint: Coral-rose marker (`#F43F5E`) at the 3 Cafe / Residential College junctions.
- **Typography & Hierarchy**:
  - *Display / Building & Panel Titles*: `Plus Jakarta Sans` (SemiBold 600 / Bold 700), with subtle dark-mode tracking (`+0.01em`) for crisp legibility on dark surfaces.
  - *Body & Controls*: `DM Sans` (Regular 400 / Medium 500) at 13px–14px for clean HUD descriptions, legend entries, and inspector notes.
  - *Graph Coordinates, Pin Indices & Future Metrics*: `IBM Plex Mono` with `tabular-nums` for `#01–#18` verification tags, `(x, y)` coordinates, and future seed/calculator slots.
- **Visual Discipline**: Zero static pill badge clutter on metadata (clean inline text separated by `·`), zero thick left accent stripes, zero decorative pulsing status dots, and clean single-line controls throughout.

### Interactive Feedback & Motion
- Smooth 150ms–180ms hover highlighting on building polygons and waiting pinpoints (subtle stroke brightening and marker ring elevation using compositor transforms/opacity).
- Fluid pointer-drag panning and focal-point zooming with gentle transitions when clicking Reset Fit or focusing an inspected spot.
- Crisp collapsible card drawers on Left and Right HUD containers that tuck cleanly into compact floating header tabs when minimized.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Interactive SVG Map Engine (with Structured World Coordinate Graph)**
  - *Chosen Approach*: Render the Phase 1 campus map using a crisp, hardware-accelerated interactive SVG viewport over a normalized `1400 × 860` architectural coordinate system, driven purely by typed graph and geometry data structures.
  - *Why*: SVG guarantees razor-sharp building edges, angled typography, glow filters for yellow/green footpaths, native hit-testing for click-to-inspect on all 12 zones and 18 pinpoints, and zero blurriness at any zoom level. Because all coordinates live in a decoupled graph data layer, Phases 2–8 can either render animated SVG agent/ripple layers directly on top or share the exact same coordinate transform with an HTML5 Canvas overlay.
  - *Alternatives Considered*: Raw HTML5 2D Canvas from Phase 1—offers high particle throughput for thousands of dots, but adds unnecessary boilerplate for crisp zoomed text, hit-testing, and accessibility when our simulator scales to 5–30 agents.

- **Decision 2 — Sketch-True Spatial Geometry Over Mockup Distortion**
  - *Chosen Approach*: Faithfully reproduce the exact tilted grid orientation and spatial topology from the hand-drawn sketch: Main Hall, B3 + Library, and B1 angled along the NW–SE axis; B2, Mosque, Mosque Shelter, B4, B5, and L-shaped B6 angled perpendicularly along the SW–NE axis; and the right-side residential strip placing **Cafe directly between Boys' Residential College (north) and Girls' Residential College (south)**.
  - *Why*: The AI-rendered mockup drifted several buildings and placed Cafe away from the residential axis. Grounding every node and polygon directly in the hand-drawn sketch guarantees that every footpath junction and all 18 waiting pinpoints match real-world daily walking geometry.

- **Decision 3 — Phase 1 Placeholder HUD Architecture Without Fake Telemetry**
  - *Chosen Approach*: Build Card 1 (Left) and Card 2 (Right) as clean, collapsible, well-structured architectural shells clearly marked as Phase 2–8 modules (displaying disabled/previewed structural slots for Morning Rush / Midday-Evening / Night, Master Seed, Agent Profile List, Prediction Calculator, and Yellow/Red Ripple Hotspot List), without faking agent counts or live metrics.
  - *Why*: Keeps Phase 1 honest and strictly scoped while validating HUD ergonomics, visual balance, and collapse behavior before live simulation state is wired.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                     Campus Spatial & Graph Data Layer                      │
│  ┌──────────────────────┐  ┌─────────────────────┐  ┌───────────────────┐  │
│  │ Campus Zone Registry │  │  Pedestrian Graph   │  │ 18 Waiting Spots  │  │
│  │ (12 Buildings/Zones, │  │  (Nodes + Typed     │  │ Registry (14 In + │  │
│  │  5 Activity Areas,   │  │  Yellow/Green Edges │  │  4 Out, Anchored  │  │
│  │  Polygons & Anchors) │  │  + Adjacency Index) │  │  to Graph Nodes)  │  │
│  └──────────┬───────────┘  └──────────┬──────────┘  └─────────┬─────────┘  │
└─────────────┼─────────────────────────┼───────────────────────┼────────────┘
              │                         │                       │
              ▼                         ▼                       ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                   Phase 1 Interactive Visualisation Shell                  │
│                                                                            │
│  ┌──────────────────────── Top Disclaimer Bar ──────────────────────────┐  │
│  │ "Campus Flow Simulator • Observation-based 'What-If' prototype..."   │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
│  ┌──────────────┐   ┌──────────────────────────────────┐  ┌─────────────┐  │
│  │ Left HUD     │   │    Interactive 2D Campus Map     │  │ Right HUD   │  │
│  │ Card 1       │   │  • Pan / Zoom / Fit Transform    │  │ Card 2      │  │
│  │ (Collapsible │   │  • Roads, Roundabout & Trees     │  │ (Collapsible│  │
│  │  Phase 2–4   │   │  • 12 Geometric Building Blocks  │  │  Phase 6–8  │  │
│  │  Shell)      │   │  • Yellow Main & Green Shortcuts │  │  Shell)     │  │
│  └──────────────┘   │  • 18 Waiting Pinpoints          │  └─────────────┘  │
│                     │  • Verify Overlay (#1–18 + Graph)│                   │
│  ┌──────────────┐   │  • Click-to-Inspect Popover      │  ┌─────────────┐  │
│  │ Bottom-Left  │   └──────────────────────────────────┘  │ Bottom-Right│  │
│  │ Map Legend   │                                         │ Map Controls│  │
│  └──────────────┘                                         └─────────────┘  │
└────────────────────────────────────────────────────────────────────────────┘
              │ (Clean Interfaces Reserved for Phases 2–8)
              ▼
┌────────────────────────────────────────────────────────────────────────────┐
│  Future Pluggable Engine Modules (Not Active in Phase 1)                   │
│  [Movement System] · [Gathering Detector] · [38 Dispensers] · [Calculator] │
└────────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State
- **Campus Building / Zone Entity**: Stores `id`, anonymized `name`, `shortLabel`, `category` (`academic` | `landmark` | `residential`), `activityArea` (mapping to the 5 Core Activity Areas: Waiting Gazebo, Cafe, Mosque, Class, Residential College), `polygonPoints` in `(x, y)` world space, `labelAnchor` (x, y, rotation), `entryNodeIds` (connecting directly to the footpath graph), and `description`.
- **Pedestrian Footpath Graph**:
  - `GraphNode`: `{ id, x, y, kind: 'junction' | 'corridor' | 'entrance' | 'gazebo_anchor', zoneId? }`
  - `GraphEdge`: `{ id, from, to, pathType: 'main' | 'shortcut', waypoints?: Array<{x, y}> }`
  - Helper utilities compute edge lengths and build a fast lookup adjacency map ready for Phase 3 Dijkstra/A* pathfinding without changing any map coordinates.
- **18 Verified Waiting Pinpoints Registry**: Exact 18 records matching the blueprint JSON (`gazebo_B1_west` through `wait_cafe_south_dorm`), each enriched with `index` (`1`–`18`), verified `(x, y)` coordinates, `inBuilding` boolean, `spotType` (`waiting_gazebo` | `waiting_gazebo_large` | `common_wait_for_friend`), `zoneId`, `nearestNodeId`, and `locationDescription`.
- **Phase 1 UI Viewport State**:
  - `camera`: `{ x, y, scale }` for smooth pan and zoom.
  - `showLabels`: boolean toggling pinpoint text labels (and keeping clean building titles readable).
  - `verifyMode`: boolean toggling the `#1–#18` index badges, graph node dots, and verification audit summary.
  - `selectedEntity`: `{ type: 'building', id } | { type: 'spot', id } | null` driving the click-to-inspect detail card.
  - `leftCardOpen` / `rightCardOpen`: independent booleans for collapsing/expanding the two floating HUD cards.

### Interactive Component & State Mapping
- **Map Viewport (Pan & Zoom)**: Pointer drag updates `camera.x / camera.y`; wheel zoom and bottom-right `+` / `−` buttons adjust `camera.scale` smoothly clamped to `[0.65, 2.8]`; Reset Fit recenters the full campus canvas cleanly inside the available viewport.
- **Map Layer Toolbar**: Compact floating controls allow toggling **Pin Labels**, **Verify Layout (`#1–#18` & Graph)**, and **Reset View** with immediate visual updates.
- **Building & Pinpoint Hit Targets**: Clicking any building polygon or any of the 18 pinpoint markers sets `selectedEntity`, highlights that element with a crisp focus outline, and opens the Inspector panel displaying verified metadata (plus a `Next / Prev` step-through inside Verify Mode so the user can quickly review all 18 pinpoints one by one).
- **Collapsible HUD Cards (Card 1 & Card 2)**: Header collapse toggles smoothly fold each floating panel into a slim docked tab so the user can inspect the far-left (`Main Hall`, `B3`) and far-right (`Boys' Residential College`, `Cafe`, `Girls' Residential College`) zones with zero obstruction.
