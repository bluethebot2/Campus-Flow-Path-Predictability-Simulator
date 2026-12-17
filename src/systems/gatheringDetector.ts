import {
  CAMPUS_BUILDINGS,
  CAMPUS_GRAPH,
  WAITING_SPOTS,
} from '../data/campusGraph';
import type {
  ActiveGatheringRipple,
  GatheringSeverity,
  GatheringSnapshot,
  MonitoredLocation,
  SpotGatheringMetrics,
  StudentAgent,
  ZoneGatheringMetrics,
} from '../types/campus';

/**
 * Phase 5 — Gathering Detector Module (strictly decoupled from Movement System).
 *
 * Continuously observes visible student agent coordinates across:
 *   1. All 18 verified waiting pinpoints (gazebos & Common Wait for Friend spots)
 *   2. Key pedestrian footpath junctions where corridors converge
 *   3. Campus zones (aggregated for Card 2 & future Phase 8 Calculator input)
 *
 * Tracks both Pass-Through counts (entry crossings) and Peak Dwell/Waiting counts.
 */

const ROLLING_WINDOW_SECONDS = 35;
const RIPPLE_HOLD_SECONDS = 2.6;

/** Key multi-way footpath junctions monitored in addition to the 18 waiting pinpoints. */
const KEY_JUNCTION_SPECS: Array<{
  nodeId: string;
  label: string;
  zoneId: string;
  zoneName: string;
  radius: number;
}> = [
  {
    nodeId: 'n_spine_b1_b2',
    label: 'B1–B2 Spine Junction',
    zoneId: 'B1',
    zoneName: 'Blok 1 (B1)',
    radius: 36,
  },
  {
    nodeId: 'n_spine_mosque_se',
    label: 'Mosque SE Spine Junction',
    zoneId: 'MOSQUE',
    zoneName: 'Mosque',
    radius: 36,
  },
  {
    nodeId: 'n_spine_b6_link',
    label: 'Blok 6 South Spine Junction',
    zoneId: 'B6',
    zoneName: 'Blok 6 (B6)',
    radius: 36,
  },
  {
    nodeId: 'n_spine_shortcut_merge',
    label: 'Central Spine Shortcut Merge',
    zoneId: 'B5',
    zoneName: 'Blok 5 (B5)',
    radius: 38,
  },
  {
    nodeId: 'n_spine_south_v',
    label: 'Southern Main Path Bend',
    zoneId: 'CAFE',
    zoneName: 'Cafe',
    radius: 36,
  },
  {
    nodeId: 'n_sc_east_hub',
    label: 'East Lawn Shortcut Hub',
    zoneId: 'B6',
    zoneName: 'Blok 6 (B6)',
    radius: 40,
  },
  {
    nodeId: 'n_b4_b5_mid',
    label: 'Blok 4–Blok 5 Bridge',
    zoneId: 'B4',
    zoneName: 'Blok 4 (B4)',
    radius: 34,
  },
  {
    nodeId: 'n_cafe_west_corridor',
    label: 'Cafe West Frontage',
    zoneId: 'CAFE',
    zoneName: 'Cafe',
    radius: 38,
  },
];

const BUILDING_NAME_BY_ID: Record<string, string> = Object.fromEntries(
  CAMPUS_BUILDINGS.map((b) => [b.id, b.name]),
);

function buildMonitoredLocations(): MonitoredLocation[] {
  const spots: MonitoredLocation[] = WAITING_SPOTS.map((spot) => ({
    id: spot.id,
    label: spot.label,
    zoneId: spot.buildingId ?? 'CAFE',
    zoneName: spot.zone,
    kind: 'waiting_spot',
    position: spot.position,
    radius: spot.spotType === 'waiting_gazebo_large' ? 48 : 38,
  }));

  const junctions: MonitoredLocation[] = [];
  for (const spec of KEY_JUNCTION_SPECS) {
    const node = CAMPUS_GRAPH.nodes[spec.nodeId];
    if (!node) continue;
    junctions.push({
      id: `junc_${spec.nodeId}`,
      label: spec.label,
      zoneId: spec.zoneId,
      zoneName: spec.zoneName,
      kind: 'junction',
      position: { x: node.x, y: node.y },
      radius: spec.radius,
    });
  }

  return [...spots, ...junctions];
}

export const MONITORED_LOCATIONS: MonitoredLocation[] = buildMonitoredLocations();

interface InternalSpotTracker {
  location: MonitoredLocation;
  /** Agent IDs currently inside radius on the previous tick (for edge-triggered pass-through). */
  presentAgentIds: Set<string>;
  /** Timestamps (elapsedSimSeconds) of recent pass-through crossings for rolling window. */
  recentCrossingTimes: number[];
  passThroughCount: number;
  peakDwellCount: number;
  peakGatheringCount: number;
  lastSeverity: GatheringSeverity;
  holdRemaining: number;
}

export interface GatheringDetectorState {
  elapsedSeconds: number;
  trackers: Record<string, InternalSpotTracker>;
  /** Per-zone presence tracking so zone pass-throughs count cleanly without double-counting spots. */
  zonePresentAgentIds: Record<string, Set<string>>;
  zonePassThroughCounts: Record<string, number>;
  zonePeakDwellCounts: Record<string, number>;
  snapshot: GatheringSnapshot;
}

function createEmptySnapshot(): GatheringSnapshot {
  const spots: Record<string, SpotGatheringMetrics> = {};
  for (const loc of MONITORED_LOCATIONS) {
    spots[loc.id] = {
      locationId: loc.id,
      label: loc.label,
      zoneId: loc.zoneId,
      zoneName: loc.zoneName,
      kind: loc.kind,
      position: loc.position,
      currentCount: 0,
      currentDwellCount: 0,
      passThroughCount: 0,
      recentPassThroughCount: 0,
      peakDwellCount: 0,
      peakGatheringCount: 0,
      severity: 'none',
      holdRemaining: 0,
    };
  }

  const zones: Record<string, ZoneGatheringMetrics> = {};
  for (const b of CAMPUS_BUILDINGS) {
    zones[b.id] = {
      zoneId: b.id,
      zoneName: b.name,
      passThroughCount: 0,
      peakDwellCount: 0,
      currentCount: 0,
      currentDwellCount: 0,
      severity: 'none',
    };
  }

  return {
    spots,
    zones,
    activeRipples: [],
    totalPassThroughs: 0,
    maxPeakDwell: 0,
    yellowCount: 0,
    redCount: 0,
  };
}

/**
 * Initializes a fresh Gathering Detector state (called on startup or Master Seed reset).
 */
export function createGatheringDetectorState(): GatheringDetectorState {
  const trackers: Record<string, InternalSpotTracker> = {};
  for (const loc of MONITORED_LOCATIONS) {
    trackers[loc.id] = {
      location: loc,
      presentAgentIds: new Set<string>(),
      recentCrossingTimes: [],
      passThroughCount: 0,
      peakDwellCount: 0,
      peakGatheringCount: 0,
      lastSeverity: 'none',
      holdRemaining: 0,
    };
  }

  const zonePresentAgentIds: Record<string, Set<string>> = {};
  const zonePassThroughCounts: Record<string, number> = {};
  const zonePeakDwellCounts: Record<string, number> = {};
  for (const b of CAMPUS_BUILDINGS) {
    zonePresentAgentIds[b.id] = new Set<string>();
    zonePassThroughCounts[b.id] = 0;
    zonePeakDwellCounts[b.id] = 0;
  }

  return {
    elapsedSeconds: 0,
    trackers,
    zonePresentAgentIds,
    zonePassThroughCounts,
    zonePeakDwellCounts,
    snapshot: createEmptySnapshot(),
  };
}

/**
 * Classifies immediate gathering density at a monitored spot into none / yellow / red:
 * - Red (High-Density Bottleneck): >= 3 simultaneous agents OR >= 2 agents dwelling/waiting together
 * - Yellow (Moderate Gathering / Early Watch): >= 2 simultaneous agents OR
 *   1 dwelling agent at an active spot with >= 2 recent pass-through crossings
 */
function evaluateInstantSeverity(
  currentCount: number,
  currentDwellCount: number,
  recentPassThroughCount: number,
): GatheringSeverity {
  if (currentCount >= 3 || (currentCount >= 2 && currentDwellCount >= 2)) {
    return 'red';
  }
  if (
    currentCount >= 2 ||
    (currentDwellCount >= 1 && recentPassThroughCount >= 2)
  ) {
    return 'yellow';
  }
  return 'none';
}

function severityRank(sev: GatheringSeverity): number {
  if (sev === 'red') return 2;
  if (sev === 'yellow') return 1;
  return 0;
}

/**
 * Runs one observation pass over the current agent positions.
 * Pure observer — never mutates agent locomotion or routing.
 */
export function observeGatherings(
  state: GatheringDetectorState,
  agents: readonly StudentAgent[],
  dtSeconds: number,
): GatheringSnapshot {
  const now = state.elapsedSeconds + Math.max(0, dtSeconds);
  state.elapsedSeconds = now;

  // Observe visible agents (agents currently hidden inside a building during class cooldown are excluded)
  const visibleAgents = agents.filter((a) => !a.isHiddenInBuilding);

  const nextSpots: Record<string, SpotGatheringMetrics> = {};
  const activeRipples: ActiveGatheringRipple[] = [];

  // Track zone-level presence & dwell cleanly across all spots belonging to each zone
  const zoneCurrentAgents: Record<string, Set<string>> = {};
  const zoneCurrentDwellers: Record<string, Set<string>> = {};
  const zoneTopSeverity: Record<string, GatheringSeverity> = {};
  for (const b of CAMPUS_BUILDINGS) {
    zoneCurrentAgents[b.id] = new Set<string>();
    zoneCurrentDwellers[b.id] = new Set<string>();
    zoneTopSeverity[b.id] = 'none';
  }

  let totalPassThroughs = 0;
  let maxPeakDwell = 0;

  for (const loc of MONITORED_LOCATIONS) {
    const tracker = state.trackers[loc.id];
    const rSq = loc.radius * loc.radius;
    const currentPresent = new Set<string>();
    let currentDwellCount = 0;

    for (const agent of visibleAgents) {
      const dx = agent.position.x - loc.position.x;
      const dy = agent.position.y - loc.position.y;
      if (dx * dx + dy * dy <= rSq) {
        currentPresent.add(agent.id);
        zoneCurrentAgents[loc.zoneId]?.add(agent.id);

        const isDwelling =
          agent.status === 'dwelling' || agent.status === 'waiting_for_class';
        if (isDwelling) {
          currentDwellCount += 1;
          zoneCurrentDwellers[loc.zoneId]?.add(agent.id);
        }

        // Edge-triggered entry -> increment Pass-Through count
        if (!tracker.presentAgentIds.has(agent.id)) {
          tracker.passThroughCount += 1;
          tracker.recentCrossingTimes.push(now);
        }
      }
    }

    // Prune rolling window crossings older than ROLLING_WINDOW_SECONDS
    const cutoff = now - ROLLING_WINDOW_SECONDS;
    while (
      tracker.recentCrossingTimes.length > 0 &&
      tracker.recentCrossingTimes[0] < cutoff
    ) {
      tracker.recentCrossingTimes.shift();
    }

    const currentCount = currentPresent.size;
    tracker.presentAgentIds = currentPresent;
    if (currentDwellCount > tracker.peakDwellCount) {
      tracker.peakDwellCount = currentDwellCount;
    }
    if (currentCount > tracker.peakGatheringCount) {
      tracker.peakGatheringCount = currentCount;
    }

    const recentPassThroughCount = tracker.recentCrossingTimes.length;
    const instantSeverity = evaluateInstantSeverity(
      currentCount,
      currentDwellCount,
      recentPassThroughCount,
    );

    // Smooth hold decay so ripples do not flicker frame-to-frame
    let effectiveSeverity: GatheringSeverity = instantSeverity;
    if (severityRank(instantSeverity) >= severityRank(tracker.lastSeverity)) {
      effectiveSeverity = instantSeverity;
      tracker.lastSeverity = instantSeverity;
      tracker.holdRemaining =
        instantSeverity === 'none' ? 0 : RIPPLE_HOLD_SECONDS;
    } else if (tracker.holdRemaining > 0) {
      tracker.holdRemaining = Math.max(0, tracker.holdRemaining - dtSeconds);
      if (tracker.holdRemaining > 0) {
        effectiveSeverity = tracker.lastSeverity;
      } else {
        effectiveSeverity = instantSeverity;
        tracker.lastSeverity = instantSeverity;
        if (instantSeverity !== 'none') {
          tracker.holdRemaining = RIPPLE_HOLD_SECONDS;
        }
      }
    } else {
      tracker.lastSeverity = instantSeverity;
    }

    if (
      severityRank(effectiveSeverity) >
      severityRank(zoneTopSeverity[loc.zoneId] ?? 'none')
    ) {
      zoneTopSeverity[loc.zoneId] = effectiveSeverity;
    }

    totalPassThroughs += tracker.passThroughCount;
    if (tracker.peakDwellCount > maxPeakDwell) {
      maxPeakDwell = tracker.peakDwellCount;
    }

    const metrics: SpotGatheringMetrics = {
      locationId: loc.id,
      label: loc.label,
      zoneId: loc.zoneId,
      zoneName: loc.zoneName,
      kind: loc.kind,
      position: loc.position,
      currentCount,
      currentDwellCount,
      passThroughCount: tracker.passThroughCount,
      recentPassThroughCount,
      peakDwellCount: tracker.peakDwellCount,
      peakGatheringCount: tracker.peakGatheringCount,
      severity: effectiveSeverity,
      holdRemaining: tracker.holdRemaining,
    };
    nextSpots[loc.id] = metrics;

    if (effectiveSeverity === 'yellow' || effectiveSeverity === 'red') {
      const intensity =
        effectiveSeverity === 'red'
          ? Math.min(1, 0.72 + Math.max(0, currentCount - 2) * 0.1)
          : Math.min(0.85, 0.55 + currentCount * 0.12);

      activeRipples.push({
        locationId: loc.id,
        label: loc.label,
        zoneId: loc.zoneId,
        zoneName: loc.zoneName,
        kind: loc.kind,
        position: loc.position,
        severity: effectiveSeverity,
        currentCount,
        currentDwellCount,
        passThroughCount: tracker.passThroughCount,
        peakDwellCount: tracker.peakDwellCount,
        intensity,
      });
    }
  }

  // Update zone-level Pass-Through & Peak Dwell tallies
  const nextZones: Record<string, ZoneGatheringMetrics> = {};
  for (const b of CAMPUS_BUILDINGS) {
    const prevSet = state.zonePresentAgentIds[b.id] ?? new Set<string>();
    const currSet = zoneCurrentAgents[b.id] ?? new Set<string>();
    for (const agentId of currSet) {
      if (!prevSet.has(agentId)) {
        state.zonePassThroughCounts[b.id] =
          (state.zonePassThroughCounts[b.id] ?? 0) + 1;
      }
    }
    state.zonePresentAgentIds[b.id] = currSet;

    const dwellHere = zoneCurrentDwellers[b.id]?.size ?? 0;
    if (dwellHere > (state.zonePeakDwellCounts[b.id] ?? 0)) {
      state.zonePeakDwellCounts[b.id] = dwellHere;
    }

    nextZones[b.id] = {
      zoneId: b.id,
      zoneName: BUILDING_NAME_BY_ID[b.id] ?? b.name,
      passThroughCount: state.zonePassThroughCounts[b.id] ?? 0,
      peakDwellCount: state.zonePeakDwellCounts[b.id] ?? 0,
      currentCount: currSet.size,
      currentDwellCount: dwellHere,
      severity: zoneTopSeverity[b.id] ?? 'none',
    };
  }

  // Sort active ripples: Red bottlenecks first, then highest live count, then pass-through count
  activeRipples.sort((a, b) => {
    const rankDiff = severityRank(b.severity) - severityRank(a.severity);
    if (rankDiff !== 0) return rankDiff;
    if (b.currentCount !== a.currentCount) return b.currentCount - a.currentCount;
    return b.passThroughCount - a.passThroughCount;
  });

  const redCount = activeRipples.filter((r) => r.severity === 'red').length;
  const yellowCount = activeRipples.filter((r) => r.severity === 'yellow').length;

  const snapshot: GatheringSnapshot = {
    spots: nextSpots,
    zones: nextZones,
    activeRipples,
    totalPassThroughs,
    maxPeakDwell,
    yellowCount,
    redCount,
  };

  state.snapshot = snapshot;
  return snapshot;
}
