# Week 1: Frame — Campus Flow & Path Predictability Simulator (Cleaned V2 — Anonymized)

> **Architecture × Game Design × Predictive Math Sandbox 🛠️✨**

**Disclaimer:** This prototype is built from my own daily experience as a university student and from a campus water dispenser list. It does not use live CCTV, physical sensors, or real-time crowd data. Foot traffic numbers, agent routines, and calculator multipliers are all user-defined assumptions. Results represent "what-if" estimates inside a simulated footpath ecosystem, not exact real-world crowd predictions.

---

## Introduction

* **Campaign:** Friday Night Buildin' (GDGoC UTM) — Theme 1: *Cities & Communities of Tomorrow*
* **Selected Lane:** Mobility (Pedestrian Walking Corridors) & Public Space / Local Services
* **Setting:** Anonymized University Campus Layout
* **Role / Mode:** Solo Builder (with AI Co-Pilot)

---

## 1. Problem Brief

### Core Problem: Frequent Changes in Campus Water Facilities
The campus has experienced several changes in its water facilities over time:
* Initially, students used coin-operated water machines.
* Later, the university introduced filtered water dispensers, which frequently ran empty during peak hours.
* After that, students increasingly relied on bottled water sold around campus.
* Eventually, the university reintroduced self-service QR-payment mineral water dispensers.

### Key Observation
* The campus has repeatedly changed its approach to providing drinking water for students.
* Students still need convenient, reliable, and accessible drinking water around campus.
* This raises an important design question: *Are current dispenser locations aligned with students' actual daily walking paths and waiting spots?*

### Target Users
1. **Students & Residential College Residents**
   * Need to know where water dispensers are located across campus.
   * Want to identify nearby dispensers and avoid unnecessary walking.
   * Benefit from seeing which zones have accessible water facilities and lower queue risk.
2. **Campus Management & Vendors**
   * Need a visual simulation of student walking corridors and gathering areas.
   * Want to identify high-traffic corridors and waiting areas where students naturally congregate.
   * Can test "what-if" placements for new water dispensers or food stalls before committing budget.
   * Can spot **High-Density / Crowded Areas (Red Ripple)** versus underused spaces.

> **Terminology Note:** **Red Area / Red Ripple** = visual indicator for a High-Density Area (Crowded Area) or High Queue Risk zone where simulated students accumulate relative to available water supply.

---

## 2. Data Plan & Spatial Reference (Sketch-Verified)

### A. Campus Water Dispenser Inventory (38 Units Total)

| No. | Campus Zone / Building | Dispenser Units |
| :--- | :--- | :--- |
| 1 | Blok 1 (B1) | 2 |
| 2 | Blok 2 (B2) | 1 |
| 3 | Blok 3 + Library (B3) | 4 (2 + 2) |
| 4 | Blok 4 (B4) | 1 |
| 5 | Blok 5 (B5) | 1 |
| 6 | Blok 6 (B6) | 6 (4 + 2) |
| 7 | Boys' Residential College (Upper/North) | 15 |
| 8 | Girls' Residential College (Lower/South) | 8 |
| — | **All Zones (Total)** | **38** |

### B. Verified Campus Buildings & Landmarks (Based on Master Sketch)
All zones present in the hand-drawn master sketch to keep UI mockups and code aligned:
* **Academic / Faculty Blocks (6):** Blok 1 (B1), Blok 2 (B2), Blok 3 + Library (B3), Blok 4 (B4), Blok 5 (B5), Blok 6 (B6).
* **Campus Landmarks & Facilities:**
  * **Main Hall:** Landmark (0 dispensers listed).
  * **Mosque:** Central purple structure.
  * **Mosque Shelter:** Small standalone purple box northeast of the Mosque.
  * **Cafe:** Positioned directly between Boys' Residential College (north) and Girls' Residential College (south).
* **Student Residential Colleges (2):**
  * **Boys' Residential College:** Upper/north block directly above the Cafe (15 dispenser units).
  * **Girls' Residential College:** Lower/south block directly below the Cafe (8 dispenser units).
* **Excluded Background Structure:** Hatched utility building southeast of B5 — **ignored / non-interactive** (no agents, paths, or dispensers).

### C. Verified Waiting Gazebo / Pondok Registry (18 Locations Total)
Reconciled directly against the master sketch:

* **Inside Buildings (14 markers):** B1 (3), B2 (1 large central hub), B3 + Library (2), B4 (2), B5 (2), B6 (3), Mosque interior (1).
* **Outside Buildings (4 markers):** Mosque Northeast Shelter (1), Cafe & Student Residential College "Common Wait for Friend" zones (3: 1 north of Cafe at the green-yellow path junction by Boys' Residential College; 2 stacked south of Cafe at the yellow path bend and Girls' Residential College corner).

```json
[
  { "id": "gazebo_B1_west", "zone": "Blok 1 (B1)", "in_building": true, "spot_type": "waiting_gazebo", "location_description": "Inside Blok 1 along the lower-left (west) yellow interior footpath." },
  { "id": "gazebo_B1_south", "zone": "Blok 1 (B1)", "in_building": true, "spot_type": "waiting_gazebo", "location_description": "Inside Blok 1 along the lower-middle (south) yellow interior footpath." },
  { "id": "gazebo_B1_northeast", "zone": "Blok 1 (B1)", "in_building": true, "spot_type": "waiting_gazebo", "location_description": "Inside Blok 1 along the upper-right (northeast) yellow interior footpath." },
  { "id": "gazebo_B2_center_hub", "zone": "Blok 2 (B2)", "in_building": true, "spot_type": "waiting_gazebo_large", "location_description": "Center of Blok 2 inside the yellow footpath loop (drawn larger in sketch as a major central gathering hub)." },
  { "id": "gazebo_B3_north", "zone": "Blok 3 + Library (B3)", "in_building": true, "spot_type": "waiting_gazebo", "location_description": "Inside Blok 3 upper-left section (over the B3 area)." },
  { "id": "gazebo_B3_library", "zone": "Blok 3 + Library (B3)", "in_building": true, "spot_type": "waiting_gazebo", "location_description": "Inside Blok 3 + Library central area, just above the '+ library' section." },
  { "id": "gazebo_B4_northwest", "zone": "Blok 4 (B4)", "in_building": true, "spot_type": "waiting_gazebo", "location_description": "Inside Blok 4 upper-left (northwest) interior yellow footpath." },
  { "id": "gazebo_B4_southeast", "zone": "Blok 4 (B4)", "in_building": true, "spot_type": "waiting_gazebo", "location_description": "Inside Blok 4 lower-right (southeast) interior yellow footpath." },
  { "id": "gazebo_B5_northeast", "zone": "Blok 5 (B5)", "in_building": true, "spot_type": "waiting_gazebo", "location_description": "Inside Blok 5 upper-right (northeast) end of the interior yellow loop." },
  { "id": "gazebo_B5_southwest", "zone": "Blok 5 (B5)", "in_building": true, "spot_type": "waiting_gazebo", "location_description": "Inside Blok 5 lower-left (southwest) end of the interior yellow loop." },
  { "id": "gazebo_B6_northeast", "zone": "Blok 6 (B6)", "in_building": true, "spot_type": "waiting_gazebo", "location_description": "Inside Blok 6 upper-right (northeast) tip of the interior yellow loop." },
  { "id": "gazebo_B6_center", "zone": "Blok 6 (B6)", "in_building": true, "spot_type": "waiting_gazebo", "location_description": "Inside Blok 6 center corridor along the interior yellow loop." },
  { "id": "gazebo_B6_southwest", "zone": "Blok 6 (B6)", "in_building": true, "spot_type": "waiting_gazebo", "location_description": "Inside Blok 6 lower-left (southwest) end of the interior yellow loop." },
  { "id": "gazebo_mosque_interior", "zone": "Mosque", "in_building": true, "spot_type": "waiting_gazebo", "location_description": "Inside the Mosque along its eastern edge near the yellow main footpath entrance." },
  { "id": "gazebo_mosque_shelter", "zone": "Mosque Shelter", "in_building": false, "spot_type": "waiting_gazebo", "location_description": "Inside the small standalone purple shelter directly northeast of the Mosque along the yellow main footpath facing Blok 2." },
  { "id": "wait_cafe_north_junction", "zone": "Cafe / Boys' Residential College Junction", "in_building": false, "spot_type": "common_wait_for_friend", "location_description": "North of the Cafe at the southwest corner of Boys' Residential College, where the green shortcut meets the yellow main footpath." },
  { "id": "wait_cafe_south_bend", "zone": "Cafe / South Main Path Bend", "in_building": false, "spot_type": "common_wait_for_friend", "location_description": "South of the Cafe at the bend along the yellow main footpath leading toward Girls' Residential College." },
  { "id": "wait_cafe_south_dorm", "zone": "Cafe / Girls' Residential College Corner", "in_building": false, "spot_type": "common_wait_for_friend", "location_description": "South of the Cafe at the northwest corner of Girls' Residential College, directly below the main path bend." }
]
```

---

## 3. Implementation Pipeline (V2)

### MVP 1 — Map, Environment & Basic Movement

#### Phase 1: Create the Environment & UI Shell
* Build the empty simulation canvas matching the master sketch layout.
* Add footpath layers:
  * **Yellow paths:** Main pedestrian footpaths.
  * **Green paths:** Shortcut footpaths (desire lines).
* Add all anonymized campus building zones and landmarks (B1–B6, Main Hall, Mosque + Mosque Shelter, Cafe, Boys' Residential College & Girls' Residential College). *Exclude the hatched utility building southeast of B5 from interactive zones.*
* Plot all 18 verified waiting gazebos (pondok) and "Common Wait for Friend" pins.
* Define **5 Core Activity Areas:** Waiting Gazebo (Pondok), Cafe, Mosque, Class (B1–B6), and Student Residential College (Boys' & Girls').
* No agent behaviour yet.
* Add two placeholder UI container cards:
  * **Card 1:** Agent list, environment/scenario controls, and active master seed.
  * **Card 2:** Calculator prediction panel and live list of Yellow/Red ripple hotspot zones.

#### Phase 2: Spawn Agents (Testing)
* Spawn 5 test student agents (NPCs) in the environment.
* Assign each agent an initial spawn position (starting from Student Residential College zones).

#### Phase 3: Agent Movement
* Enable agents to walk along valid yellow (main) and green (shortcut) footpath graphs.
* Ensure agents can pathfind smoothly between destinations.
* Keep all locomotion logic encapsulated inside the **Movement System**.

#### Phase 3.2: Adding and Removing Agents
* Each eligible faculty block (B1–B6) has `(+)` and `(−)` controls (Maximum 5 agents per block; up to 30 agents total across all 6 blocks, or configurable global cap of 15 for lightweight mode).
* **`(+)` Add Agent:** Spawns a new student agent from a Student Residential College and routes them along campus paths to the selected faculty block.
* **`(−)` Remove Agent:** Removes one agent assigned to the selected faculty block.
* **Exclusions:** Cafe, Main Hall, Mosque, Student Residential Colleges, and waiting gazebos do not have `(+)` / `(−)` faculty controls.
* **UI Behaviour:** Each faculty block displays its current agent count and updates immediately on add/remove. Movement remains delegated to the Movement System.

---

### MVP 2 — Scripted Behaviour & Agent Profiles

#### Phase 4: Seeded Agent Behaviour & Schedules
* Implement deterministic, scripted `if/else` behaviour driven by a **Master Seed** (so scenarios are reproducible).
* **Student Agent Profile Schema:**
  * **Faculty:** Assigned faculty block (B1–B6).
  * **Active Time Slots (multi-select):** Morning Rush, Midday / Evening, Night.
  * **Distribution Percentages (balanced to 100% per time slot):**
    * *Morning Rush:* 80% Class, 10% Cafe, 10% Residential College / Gazebo (Total: 100%)
    * *Midday / Evening:* 50% Class, 30% Cafe, 20% Residential College (Total: 100%)
    * *Night:* 10% Class, 20% Cafe, 70% Residential College (Total: 100%)
  * **Number of Classes:** Determined by Master Seed.
  * **Preferred Path:** Main (Yellow) vs. Shortcut (Green), determined by Master Seed.
* **Base Routine Loop:**
  * Travel to Class, Cafe, or Residential College based on active time slot.
  * If `destination == Class`: wait briefly at entry/gazebo → enter building (temporarily hidden for class cooldown duration) → reappear → transition to next Class, Cafe, or Residential College.
  * **Dwell Rule:** Upon arriving at any destination (including gazebo or cafe), the agent pauses for a seeded random duration (dwell time) before starting the next trip.

#### Phase 4.2: Agent Behaviour Display (Agent Profile Library)
* Display active agents inside **Card 1** as expandable summary cards.
* Collapsed card view shows: Agent ID, Assigned Faculty, Current Activity, Preferred Path, and Class Schedule summary.
* Clicking a card expands it (or opens a side drawer) to reveal the full seeded profile and live state transitions.
* Keeping cards collapsible preserves a clean UI when scaling from 15 to 30 active agents.

---

### MVP 3 — Crowd Detection & Ripple Visualisation

#### Phase 5: Gathering Detection
* Continuously monitor agent coordinates across zones, path junctions, and waiting gazebos.
* Detect when multiple agents accumulate within a defined radius or zone simultaneously.
* Keep the **Gathering Detector** decoupled from the Movement System.

#### Phase 6: Visualisation (Ripple: Yellow to Red)
* Render dynamic visual ripples over zones and paths where agents accumulate.
* **Colour Coding:**
  * **Yellow Ripple:** Moderate gathering / early queue watch.
  * **Red Ripple:** High-density gathering / bottleneck or high queue risk.
* Update ripples reactively whenever the Gathering Detector or Calculator Engine emits new results.

---

### MVP 4 — Interactive Water Dispenser Management

#### Phase 7: Water Dispenser Placement & Management
* Display all 38 water dispenser units on the campus map using the verified Data Plan inventory (Blok 1: 2, Blok 2: 1, Blok 3: 4, Blok 4: 1, Blok 5: 1, Blok 6: 6, Boys' Residential College: 15, Girls' Residential College: 8).
* Assign each unit a persistent unique ID tied to its zone (e.g., `B6-01` through `B6-06`, `BRC-01` through `BRC-15`, `GRC-01` through `GRC-08`).
* Allow users to select any dispenser by ID/tag and drag or pinpoint its exact placement on the map.
* **Eligible placement zones:** Buildings, campus walking paths, waiting gazebos, and Mosque.
* Allow reassigning a dispenser's zone tag while preserving its unique ID, triggering a live recalculation in Phase 8.

---

### MVP 5 — Calculator Prediction Engine

#### Phase 8: Calculator Prediction (Recommended Solution)
> **Problem Solved:** How to turn a small sample of simulated agents (5–30 dots) into meaningful, honest "what-if" water demand and bottleneck estimates without pretending to use live CCTV data.

1. **What the Simulator Counts (3 Observable Inputs per Zone $z$):**
   * **Pass-Through Count ($C_{\text{pass}}$):** How many times agents enter or cross zone $z$ during a rolling simulation window (measures foot traffic exposure).
   * **Peak Dwell / Gathering Count ($C_{\text{dwell}}$):** Maximum agents pausing simultaneously in zone $z$ or its waiting gazebo (measures burst congestion).
   * **Assigned Dispenser Units ($U_z$):** Current number of water dispensers placed in zone $z$ (live from Phase 7).

2. **Underlying Theory (3 Lightweight, Defensible Models):**
   * **Super-Agent / Cohort Scaling (Agent-Based Modeling):** Each simulated dot represents a cohort of students using a user-adjustable Scale Multiplier $M$ (e.g., 1 dot = 20 or 30 students, or a $4\times$ flow multiplier):
     $$N_z = C_{\text{pass}} \times M$$
   * **Behavioral Conversion / Refill Rate ($R_{\text{refill}}$):** Not everyone walking past needs water. Multiply estimated traffic by an adjustable Refill Probability (e.g., 25%–40%, modified by the Hostel Pre-Fill Rate slider: higher pre-fill lowers campus demand):
     $$R_{\text{eff}} = R_{\text{base}} \times (1 - R_{\text{prefill}})$$
     $$D_z = N_z \times R_{\text{eff}}$$
   * **Supply-to-Demand Utilization Ratio (Simplified Queueing Theory, $\rho = \lambda / \mu$):** Compare estimated demand against the zone's hourly dispenser service capacity ($\text{Cap}_{\text{unit}}$, e.g., 30 refills per hour per dispenser):
     $$\rho_z = \frac{D_z}{U_z \times \text{Cap}_{\text{unit}}}$$

3. **Decision Thresholds (Drives Card 2 & Ripple Colours):**
   * **Smooth (Green):** $\rho_z < 0.70$ — Sufficient dispensers for simulated flow.
   * **Watch / Moderate Queue (Yellow Ripple):** $0.70 \le \rho_z < 1.00$ — Demand approaching unit capacity.
   * **High Queue Risk / Bottleneck (Red Ripple):** $\rho_z \ge 1.00$ — Demand meets or exceeds unit capacity (especially critical in single-unit blocks like B2, B4, and B5).
   * **Unserved Hotspot (Red Alert):** $U_z = 0$ while $N_z$ exceeds traffic threshold — Signals an opportunity to relocate or add a water dispenser or stall (e.g., busy Cafe/Waiting junctions).

4. **Why This Approach Works Best:**
   * Directly connects Phase 7 (moving dispensers) to Phase 8 (live stress score drop), making the "what-if" sandbox immediately tangible during demos.
   * Transparent and academically grounded (Cohort Scaling + Simplified M/M/c Queueing Utilization) while staying honest about prototype assumptions.
   * Runs in $O(N)$ simple arithmetic per simulation tick with zero external math libraries.

---

## 4. Core System Architecture & Responsibilities

* **Movement System:** Controls agent pathfinding, speed, and transitions along yellow/green footpath graphs.
* **Gathering Detector:** Observes agent positions and counts pass-through and dwell clusters independently of movement.
* **Dispenser Management System:** Tracks the 38 unique dispenser IDs, map coordinates, and zone assignments.
* **Calculator Prediction Engine:** Applies Cohort Scaling, Refill Probability, and Utilization Ratio ($\rho$) to score each zone's queue risk.
* **Visualisation System:** Renders map layers, agent animations, Yellow/Red ripples, and live Card 1 / Card 2 readouts.

### Important Implementation Note
* Movement, gathering detection, and calculator scoring operate in a continuous simulation loop.
* Visualisation updates reactively as new detection and utilisation metrics become available.
* This remains an assumption-driven educational and urban-design prototype, not a measurement of real-time campus crowd density.
