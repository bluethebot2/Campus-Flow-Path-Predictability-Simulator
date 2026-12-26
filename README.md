# Campus Flow & Path Predictability Simulator

An observation-based, interactive **“What-If”** campus pedestrian and water-dispenser simulation built for **Friday Night Buildin’** (*Theme 1: Cities & Communities of Tomorrow*).

Instead of relying on static floorplans or campus-wide averages, this simulator models daily student movement across academic blocks, waiting shelters, and residential colleges to spot hidden bottlenecks and unserved corridors—and lets planners test relocating dispensers before physical changes are made.

> **Live Demo:** https://campus-flow-path-predictability-simulator.ai.studio  
> **Video Walkthrough:** https://youtu.be/un70NKh4GYI?is=Jh3HUMmAu08kLEXc
---

## Disclaimer & Honest Limitations

* **Observation-based prototype:** Foot traffic, peak multipliers, and refill/pre-fill rates are user-adjustable assumptions based on daily student observation—**no live CCTV, sensors, or real-time tracking data** are used.
* **Flat 2D spatial model:** The map models horizontal walking corridors and waiting spots only; it does not simulate stairs or vertical movement between building floors.
* **Scenario estimates, not forecasts:** Outputs are designed for exploring *“what-if”* placement ideas rather than predicting exact real-world queues.

---

## Key Features

* **Rule-Based Agent Movement (No AI APIs):** Deterministic, reproducible `if-else` agent routines driven by a **Master Seed** across **3 Time Presets** (*Morning*, *Midday / Eve*, *Night*) along yellow main footpaths and green shortcut corridors.
* **Expandable Agent Profile Library:** Inspect individual agents (`Origin`, `Preferred Path`, `Classes`, `Dwell Range`, and live `Routine Log`).
* **Two-Layer Gathering Detection:**
  * *Live Spot Ripples:* Localized Yellow (*Moderate Watch*) and Red (*High-Density Bottleneck*) pulsing rings with a `1.4s` hold-decay smoother across 25 non-overlapping monitored spots (18 waiting pins + 7 footpath junctions).
  * *Rolling 60-Second Zone Counter:* Counts unique polygon zone entries across 12 campus zones so one student walking past multiple interior spots is counted once per zone entry.
* **Interactive What-If Queue Calculator:** Tracks **38 water dispenser units** with persistent IDs (e.g., `BRC-15`) and recalculates queue stress live whenever sliders change or a dispenser is moved.
* **Suggested Moves (`Try Move`):** Flags unserved high-traffic zones (e.g., `Mosque Shelter` with 0 units) and lets users test relocating a spare unit from a low-stress donor zone (e.g., `Boys' Residential College`).
* **Verify Layout Audit Mode:** Built-in spatial verification overlay displaying `12 Zones · 18 Pins + 7 Junctions · 80 Nodes · 78 Main / 15 Shortcut` alongside dashed detection-radius rings and pin-by-pin auditing (`Audit Pin #01`).

---

## How the Math Works

Tunable thresholds live inside centralized config objects so assumptions can be tested live in the UI:

1. **Effective Refill Rate (`Eff. Rate`):**
   ```text
   Eff. Rate = Base Refill Rate × (1 − Hostel Pre-Fill Rate)
   Default:    30% × (1 − 40%) = 0.30 × 0.60 = 18%
   ```
   *(If 30% of passing students want water and 40% of those already filled up at the hostel, 18% still need campus dispensers.)*

2. **Per-Zone & Campus Load (Rolling 60-Second Window):**
   * **Estimated Traffic (`N`):** `Raw Zone Entries × Scale Multiplier (M)` *(default `4x`)*
   * **Estimated Demand (`D`):** `N × Eff. Rate`
   * **Capacity:** `Units × 15 refills/unit/wave` *(38 units × 15 = 570 total campus refills)*
   * **Queue Stress Ratio (`ρ`):** `D ÷ (Units × 15)`
     * `ρ < 0.70` → **Smooth** (Green)
     * `0.70 ≤ ρ < 1.00` → **Watch** (Yellow)
     * `ρ ≥ 1.00` → **High Queue Risk** (Red)
     * `Units = 0` with active traffic → **Unserved Hotspot**

---

## Architecture & Tech Stack

Runs **client-side in the browser** using **React (TSX), TypeScript, and Vite**—no backend server, database, SQL, or external API keys required.

```text
campusGraph.ts + seededRandom.ts
        │
        ▼
movementSystem.ts (Seeded Routines)
        │
        ▼
gatheringDetector.ts (25 Spot Circles + 12 Polygon Zones, 60s Window)
        │
        ▼
dispenserManager.ts (38 Units) ──► predictionCalculator.ts (What-If + Queue Risk)
        │                                     │
        └──────────────────┬──────────────────┘
                           ▼
   visualisationSystem.tsx + HUD Components (Map Ripples, Badges, Suggested Moves)
```

---

## Project Structure

```text
.
├── README.md 
├── index.html
├── metadata.json                    # App metadata
├── package.json
├── tsconfig.json
├── vite.config.ts
├── .env.example                     # Default template; no API keys required
├── .gitignore
├── Docs/                            # all implementation plan & blueprint
├── public/
│   └── assets/
│       └── aistudio/                # Reference sketches & AI Studio screenshot assets
└── src/
    ├── main.tsx                     # App entry point
    ├── App.tsx                      # Simulation orchestrator & layout
    ├── index.css                    # Global styles
    ├── types/
    │   └── campus.ts                # Shared TypeScript interfaces & types
    ├── data/
    │   └── campusGraph.ts           # Zones, nodes, footpaths, pins & initial data
    ├── systems/
    │   ├── seededRandom.ts          # Deterministic PRNG (Master Seed)
    │   ├── movementSystem.ts        # Rule-based agent pathfinding & routines
    │   ├── gatheringDetector.ts     # Spot circles & 60s unique zone entry counter
    │   ├── dispenserManager.ts      # 38-unit inventory & relocation logic
    │   ├── predictionCalculator.ts  # Queue risk math & Suggested Moves
    │   └── visualisationSystem.tsx  # Gathering ripples & overlay rendering
    └── components/
        ├── CampusMapCanvas.tsx      # Interactive 2D campus map canvas
        ├── MapOverlayHUD.tsx        # Top bar, controls & map overlays
        ├── CalculatorPanel.tsx      # Queue Calculator & What-If panel UI
        └── DispenserManagerPanel.tsx # Dispenser placement & management UI
```

---

## Path to Scale (Future Roadmap)

* **Custom Map Uploader:** Allow any campus, town, or event planner to drop in their own floorplan and place custom zone blocks (residential, cafe, classroom, gathering spots).
* **Real-World Calibration:** Replace student-observation assumptions with anonymized manual headcounts or optional campus survey inputs.
* **Multi-Floor Support:** Add vertical movement nodes (stairs/elevators) for multi-storey academic buildings.
