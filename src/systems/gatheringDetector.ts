import {
  CAMPUS_BUILDINGS,
  CAMPUS_GRAPH,
  WAITING_SPOTS,
} from '../data/campusGraph';
import type {
  ActiveGatheringRipple,
  CampusBuilding,
  GatheringSeverity,
  GatheringSnapshot,
  MonitoredLocation,
  Point2D,
  SpotGatheringMetrics,
  StudentAgent,
  ZoneGatheringMetrics,
} from '../types/campus';

/**
 * Phase 5 — Gathering Detector Module (strictly decoupled from Movement System).
 *
 * All tunable detection thresholds, radii, rolling windows, and hold decay timers
 * live in GATHERING_CONFIG below so parameters can be adjusted from one place.
 */
export const GATHERING_CONFIG = {
  /** Detection radius (world px) for standard waiting gazebos & Common Wait for Friend pins. */
  standardGazeboRadiusPx: 24,
  /** Detection radius (world px) for the large B2 central waiting hub. */
  largeHubRadiusPx: 34,
  /** Detection radius (world px) for monitored footpath junctions. */
  junctionRadiusPx: 25,
  /** Perimeter margin (world px) around building footprints for accurate zone-entry detection. */
  zoneBoundaryBufferPx: 16,
  /** Rolling window (seconds) for per-spot recent crossings metadata. */
  spotRollingWindowSeconds: 35,
  /** Rolling window (seconds) for per-zone recentEntries so Phase 8 demand stays steady over time. */
  zoneEntryRollingWindowSeconds: 60,
  /** Anti-flicker hold duration (seconds) before a ripple steps down after dispersal. */
  rippleHoldSeconds: 1.4,
  /**
   * Yellow Ripple (Moderate Watch):
   * - Never triggers for 0–1 solo agent (even if dwelling or high pass-throughs)
   * - Triggers when >= 2 agents are actively dwelling/waiting together OR >= 3 converge
   */
  yellowMinDwellCount: 2,
  yellowMinTotalCount: 3,
  /**
   * Red Ripple (High-Density Bottleneck):
   * - Triggers when >= 3 agents are actively dwelling/waiting together OR >= 4 bunch up simultaneously
   */
  redMinDwellCount: 3,
  redMinTotalCount: 4,
} as const;

/**
 * Non-overlapping footpath junctions monitored in addition to the 18 verified waiting pinpoints.
 * Note: Blok 6 South Spine Junction (28.4px from B6 SW Gazebo) is intentionally omitted
 * so no footpath junction circle overlaps an adjacent gazebo radius.
 */
const KEY_JUNCTION_SPECS: Array<{
  nodeId: string;
  label: string;
  zoneId: string;
  zoneName: string;
}> = [
  {
    nodeId: 'n_spine_b1_b2',
    label: 'B1–B2 Spine Junction',
    zoneId: 'B1',
    zoneName: 'Blok 1 (B1)',
  },
  {
    nodeId: 'n_spine_mosque_se',
    label: 'Mosque SE Spine Junction',
    zoneId: 'MOSQUE',
    zoneName: 'Mosque',
  },
  {
    nodeId: 'n_spine_shortcut_merge',
    label: 'Central Spine Shortcut Merge',
    zoneId: 'B5',
    zoneName: 'Blok 5 (B5)',
  },
  {
    nodeId: 'n_spine_south_v',
    label: 'Southern Main Path Bend',
    zoneId: 'CAFE',
    zoneName: 'Cafe',
  },
  {
    nodeId: 'n_sc_east_hub',
    label: 'East Lawn Shortcut Hub',
    zoneId: 'B6',
    zoneName: 'Blok 6 (B6)',
  },
  {
    nodeId: 'n_b4_b5_mid',
    label: 'Blok 4–Blok 5 Bridge',
    zoneId: 'B4',
    zoneName: 'Blok 4 (B4)',
  },
  {
    nodeId: 'n_cafe_west_corridor',
    label: 'Cafe West Frontage',
    zoneId: 'CAFE',
    zoneName: 'Cafe',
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
    radius:
      spot.spotType === 'waiting_gazebo_large'
        ? GATHERING_CONFIG.largeHubRadiusPx
        : GATHERING_CONFIG.standardGazeboRadiusPx,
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
      radius: GATHERING_CONFIG.junctionRadiusPx,
    });
  }

  return [...spots, ...junctions];
}

export const MONITORED_LOCATIONS: MonitoredLocation[] = buildMonitoredLocations();

/** Standard ray-casting point-in-polygon check. */
function isPointInPolygon(pt: Point2D, poly: readonly Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersects =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** Squared distance from point p to line segment ab. */
function distSqToSegment(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-9) {
    const px = p.x - a.x;
    const py = p.y - a.y;
    return px * px + py * py;
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  const ex = p.x - projX;
  const ey = p.y - projY;
  return ex * ex + ey * ey;
}

function isPointWithinBufferedPolygon(
  pt: Point2D,
  poly: readonly Point2D[],
  bufferSq: number,
): boolean {
  if (isPointInPolygon(pt, poly)) return true;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    if (distSqToSegment(pt, poly[j], poly[i]) <= bufferSq) {
      return true;
    }
  }
  return false;
}

/** Precomputed bounding boxes per building for fast per-frame zone containment checks. */
interface ZoneFootprintCache {
  building: CampusBuilding;
  polygons: Point2D[][];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const ZONE_FOOTPRINTS: ZoneFootprintCache[] = CAMPUS_BUILDINGS.map((building) => {
  const polygons = [building.polygon, ...(building.secondaryPolygons ?? [])];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const poly of polygons) {
    for (const pt of poly) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
  }
  const pad = GATHERING_CONFIG.zoneBoundaryBufferPx;
  return {
    building,
    polygons,
    minX: minX - pad,
    maxX: maxX + pad,
    minY: minY - pad,
    maxY: maxY + pad,
  };
});

function isAgentInsideZoneFootprint(
  pt: Point2D,
  cache: ZoneFootprintCache,
  bufferSq: number,
): boolean {
  if (
    pt.x < cache.minX ||
    pt.x > cache.maxX ||
    pt.y < cache.minY ||
    pt.y > cache.maxY
  ) {
    return false;
  }
  for (const poly of cache.polygons) {
    if (isPointWithinBufferedPolygon(pt, poly, bufferSq)) {
      return true;
    }
  }
  return false;
}

interface InternalSpotTracker {
  location: MonitoredLocation;
  /** Agent IDs currently owned by this spot on the previous tick (for edge-triggered pass-through). */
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
  /** True zone-level presence sets (strictly once per campus zone entry). */
  zonePresentAgentIds: Record<string, Set<string>>;
  /** Cumulative unique zone entries per building. */
  zoneTotalEntries: Record<string, number>;
  /** Rolling-window entry timestamps per building (feeds steady Phase 8 demand math). */
  zoneRecentEntryTimes: Record<string, number[]>;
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
      totalEntries: 0,
      recentEntries: 0,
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
    totalZoneRecentEntries: 0,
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
  const zoneTotalEntries: Record<string, number> = {};
  const zoneRecentEntryTimes: Record<string, number[]> = {};
  const zonePeakDwellCounts: Record<string, number> = {};
  for (const b of CAMPUS_BUILDINGS) {
    zonePresentAgentIds[b.id] = new Set<string>();
    zoneTotalEntries[b.id] = 0;
    zoneRecentEntryTimes[b.id] = [];
    zonePeakDwellCounts[b.id] = 0;
  }

  return {
    elapsedSeconds: 0,
    trackers,
    zonePresentAgentIds,
    zoneTotalEntries,
    zoneRecentEntryTimes,
    zonePeakDwellCounts,
    snapshot: createEmptySnapshot(),
  };
}

/**
 * Classifies immediate gathering density at a monitored spot into none / yellow / red:
 * - None: 0–1 visible agent (1 solo agent NEVER triggers a ripple, even if dwelling)
 * - Yellow (Moderate Watch): currentDwellCount >= 2 OR currentCount >= 3
 * - Red (High-Density Bottleneck): currentDwellCount >= 3 OR currentCount >= 4
 */
function evaluateInstantSeverity(
  currentCount: number,
  currentDwellCount: number,
): GatheringSeverity {
  if (currentCount <= 1) {
    return 'none';
  }
  if (
    currentDwellCount >= GATHERING_CONFIG.redMinDwellCount ||
    currentCount >= GATHERING_CONFIG.redMinTotalCount
  ) {
    return 'red';
  }
  if (
    currentDwellCount >= GATHERING_CONFIG.yellowMinDwellCount ||
    currentCount >= GATHERING_CONFIG.yellowMinTotalCount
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

  // Step 1: Single-owner nearest-spot assignment per visible agent.
  // Ensures no single student group ever triggers colliding double-ripples between adjacent spots.
  const spotAssignedAgents: Record<string, Set<string>> = {};
  const spotAssignedDwellCounts: Record<string, number> = {};
  for (const loc of MONITORED_LOCATIONS) {
    spotAssignedAgents[loc.id] = new Set<string>();
    spotAssignedDwellCounts[loc.id] = 0;
  }

  for (const agent of visibleAgents) {
    let bestLocId: string | null = null;
    let bestDistSq = Infinity;

    for (const loc of MONITORED_LOCATIONS) {
      const dx = agent.position.x - loc.position.x;
      const dy = agent.position.y - loc.position.y;
      const dSq = dx * dx + dy * dy;
      const rSq = loc.radius * loc.radius;
      if (dSq <= rSq && dSq < bestDistSq) {
        bestDistSq = dSq;
        bestLocId = loc.id;
      }
    }

    if (bestLocId) {
      spotAssignedAgents[bestLocId].add(agent.id);
      if (agent.status === 'dwelling' || agent.status === 'waiting_for_class') {
        spotAssignedDwellCounts[bestLocId] += 1;
      }
    }
  }

  // Step 2: Evaluate per-spot metrics, smooth hold decay, and active ripples
  const nextSpots: Record<string, SpotGatheringMetrics> = {};
  const activeRipples: ActiveGatheringRipple[] = [];
  const zoneTopSeverity: Record<string, GatheringSeverity> = {};
  for (const b of CAMPUS_BUILDINGS) {
    zoneTopSeverity[b.id] = 'none';
  }

  let maxPeakDwell = 0;
  const spotCutoff = now - GATHERING_CONFIG.spotRollingWindowSeconds;

  for (const loc of MONITORED_LOCATIONS) {
    const tracker = state.trackers[loc.id];
    const currentPresent = spotAssignedAgents[loc.id];
    const currentDwellCount = spotAssignedDwellCounts[loc.id];

    // Edge-triggered entry -> increment spot pass-through count
    for (const agentId of currentPresent) {
      if (!tracker.presentAgentIds.has(agentId)) {
        tracker.passThroughCount += 1;
        tracker.recentCrossingTimes.push(now);
      }
    }

    while (
      tracker.recentCrossingTimes.length > 0 &&
      tracker.recentCrossingTimes[0] < spotCutoff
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
    );

    // Smooth anti-flicker hold decay (1.4s)
    let effectiveSeverity: GatheringSeverity = instantSeverity;
    if (severityRank(instantSeverity) >= severityRank(tracker.lastSeverity)) {
      effectiveSeverity = instantSeverity;
      tracker.lastSeverity = instantSeverity;
      tracker.holdRemaining =
        instantSeverity === 'none' ? 0 : GATHERING_CONFIG.rippleHoldSeconds;
    } else if (tracker.holdRemaining > 0) {
      tracker.holdRemaining = Math.max(0, tracker.holdRemaining - dtSeconds);
      if (tracker.holdRemaining > 0) {
        effectiveSeverity = tracker.lastSeverity;
      } else {
        effectiveSeverity = instantSeverity;
        tracker.lastSeverity = instantSeverity;
        if (instantSeverity !== 'none') {
          tracker.holdRemaining = GATHERING_CONFIG.rippleHoldSeconds;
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

    if (tracker.peakDwellCount > maxPeakDwell) {
      maxPeakDwell = tracker.peakDwellCount;
    }

    nextSpots[loc.id] = {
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

    if (effectiveSeverity === 'yellow' || effectiveSeverity === 'red') {
      const intensity =
        effectiveSeverity === 'red'
          ? Math.min(1, 0.72 + Math.max(0, currentCount - 3) * 0.08)
          : Math.min(0.84, 0.56 + Math.max(0, currentCount - 2) * 0.1);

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

  // Step 3: True campus zone-level Pass-Through counting (strictly once per zone entry).
  // Uses building polygon footprints + perimeter corridor buffer rather than summing spot circles.
  const bufferSq =
    GATHERING_CONFIG.zoneBoundaryBufferPx * GATHERING_CONFIG.zoneBoundaryBufferPx;
  const zoneCutoff = now - GATHERING_CONFIG.zoneEntryRollingWindowSeconds;
  const nextZones: Record<string, ZoneGatheringMetrics> = {};
  let totalZoneEntries = 0;
  let totalZoneRecentEntries = 0;

  for (const footprint of ZONE_FOOTPRINTS) {
    const zoneId = footprint.building.id;
    const currSet = new Set<string>();
    const currDwellers = new Set<string>();

    for (const agent of visibleAgents) {
      if (isAgentInsideZoneFootprint(agent.position, footprint, bufferSq)) {
        currSet.add(agent.id);
        if (agent.status === 'dwelling' || agent.status === 'waiting_for_class') {
          currDwellers.add(agent.id);
        }
      }
    }

    const prevSet = state.zonePresentAgentIds[zoneId] ?? new Set<string>();
    const recentTimes = state.zoneRecentEntryTimes[zoneId] ?? [];

    for (const agentId of currSet) {
      if (!prevSet.has(agentId)) {
        state.zoneTotalEntries[zoneId] = (state.zoneTotalEntries[zoneId] ?? 0) + 1;
        recentTimes.push(now);
      }
    }

    while (recentTimes.length > 0 && recentTimes[0] < zoneCutoff) {
      recentTimes.shift();
    }

    state.zonePresentAgentIds[zoneId] = currSet;
    state.zoneRecentEntryTimes[zoneId] = recentTimes;

    const dwellHere = currDwellers.size;
    if (dwellHere > (state.zonePeakDwellCounts[zoneId] ?? 0)) {
      state.zonePeakDwellCounts[zoneId] = dwellHere;
    }
    if (state.zonePeakDwellCounts[zoneId] > maxPeakDwell) {
      maxPeakDwell = state.zonePeakDwellCounts[zoneId];
    }

    const totalEntries = state.zoneTotalEntries[zoneId] ?? 0;
    const recentEntries = recentTimes.length;
    totalZoneEntries += totalEntries;
    totalZoneRecentEntries += recentEntries;

    nextZones[zoneId] = {
      zoneId,
      zoneName: BUILDING_NAME_BY_ID[zoneId] ?? footprint.building.name,
      totalEntries,
      recentEntries,
      passThroughCount: totalEntries,
      peakDwellCount: state.zonePeakDwellCounts[zoneId] ?? 0,
      currentCount: currSet.size,
      currentDwellCount: dwellHere,
      severity: zoneTopSeverity[zoneId] ?? 'none',
    };
  }

  // Sort active ripples: Red bottlenecks first, then highest live count, then dwell count
  activeRipples.sort((a, b) => {
    const rankDiff = severityRank(b.severity) - severityRank(a.severity);
    if (rankDiff !== 0) return rankDiff;
    if (b.currentCount !== a.currentCount) return b.currentCount - a.currentCount;
    if (b.currentDwellCount !== a.currentDwellCount) {
      return b.currentDwellCount - a.currentDwellCount;
    }
    return b.passThroughCount - a.passThroughCount;
  });

  const redCount = activeRipples.filter((r) => r.severity === 'red').length;
  const yellowCount = activeRipples.filter((r) => r.severity === 'yellow').length;

  const snapshot: GatheringSnapshot = {
    spots: nextSpots,
    zones: nextZones,
    activeRipples,
    totalPassThroughs: totalZoneEntries,
    totalZoneRecentEntries,
    maxPeakDwell,
    yellowCount,
    redCount,
  };

  state.snapshot = snapshot;
  return snapshot;
}
