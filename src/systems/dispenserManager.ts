import {
  CAMPUS_BUILDINGS,
  CAMPUS_GRAPH,
  WAITING_SPOTS,
} from '../data/campusGraph';
import type {
  CampusBuilding,
  DispenserSnapshot,
  DispenserSnapTarget,
  DispenserZoneCluster,
  Point2D,
  WaterDispenserUnit,
} from '../types/campus';

/**
 * Phase 7 — Dispenser Management System (strictly decoupled from Movement,
 * Gathering Detector, and Visualisation System).
 *
 * Manages all 38 baseline campus water dispensers with persistent unique IDs,
 * smart-snap relocation across buildings, waiting gazebos, and footpaths,
 * automatic zone assignment, Relocated tracking, and live per-zone counts (U_z)
 * ready for Phase 8's Prediction Calculator.
 */

export const TOTAL_CAMPUS_DISPENSERS = 38;
export const CLUSTER_THRESHOLD = 4;

const SPOT_SNAP_RADIUS_PX = 24;
const CORRIDOR_SNAP_RADIUS_PX = 22;
const BUILDING_DROP_BUFFER_PX = 10;

interface BaselineZoneSpec {
  zoneId: string;
  idPrefix: string;
  count: number;
}

/**
 * Exact 38-unit "Before" baseline inventory across the 8 default campus zones.
 */
export const DEFAULT_DISPENSER_SPECS: readonly BaselineZoneSpec[] = [
  { zoneId: 'B1', idPrefix: 'B1', count: 2 },
  { zoneId: 'B2', idPrefix: 'B2', count: 1 },
  { zoneId: 'B3', idPrefix: 'B3', count: 4 },
  { zoneId: 'B4', idPrefix: 'B4', count: 1 },
  { zoneId: 'B5', idPrefix: 'B5', count: 1 },
  { zoneId: 'B6', idPrefix: 'B6', count: 6 },
  { zoneId: 'BOYS_COLLEGE', idPrefix: 'BRC', count: 15 },
  { zoneId: 'GIRLS_COLLEGE', idPrefix: 'GRC', count: 8 },
] as const;

function localToWorld(
  center: Point2D,
  angleDeg: number,
  lx: number,
  ly: number,
): Point2D {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: Math.round((center.x + lx * cos - ly * sin) * 10) / 10,
    y: Math.round((center.y + lx * sin + ly * cos) * 10) / 10,
  };
}

interface ZoneAnchorLayout {
  clusterAnchor: Point2D;
  individualSlots: [Point2D, Point2D, Point2D];
}

/**
 * Clean, collision-free interior anchors for every campus building so droplet pins
 * and 4+ cluster badges never clash with building titles, gazebos, or B1–B6 steppers.
 */
const ZONE_ANCHORS: Record<string, ZoneAnchorLayout> = {
  B1: {
    clusterAnchor: localToWorld({ x: 472, y: 242 }, 33, -98, -14),
    individualSlots: [
      localToWorld({ x: 472, y: 242 }, 33, -98, -14),
      localToWorld({ x: 472, y: 242 }, 33, 102, 12),
      localToWorld({ x: 472, y: 242 }, 33, -16, -24),
    ],
  },
  B2: {
    clusterAnchor: localToWorld({ x: 726, y: 316 }, -56, -44, 34),
    individualSlots: [
      localToWorld({ x: 726, y: 316 }, -56, -44, 34),
      localToWorld({ x: 726, y: 316 }, -56, 40, 34),
      localToWorld({ x: 726, y: 316 }, -56, -44, -34),
    ],
  },
  B3: {
    clusterAnchor: localToWorld({ x: 374, y: 406 }, 33, 86, 16),
    individualSlots: [
      localToWorld({ x: 374, y: 406 }, 33, 86, 16),
      localToWorld({ x: 374, y: 406 }, 33, -92, 18),
      localToWorld({ x: 374, y: 406 }, 33, 86, -22),
    ],
  },
  B4: {
    clusterAnchor: localToWorld({ x: 520, y: 610 }, -56, 40, -10),
    individualSlots: [
      localToWorld({ x: 520, y: 610 }, -56, 40, -10),
      localToWorld({ x: 520, y: 610 }, -56, 40, 28),
      localToWorld({ x: 520, y: 610 }, -56, -42, 0),
    ],
  },
  B5: {
    clusterAnchor: localToWorld({ x: 682, y: 638 }, -56, 12, -24),
    individualSlots: [
      localToWorld({ x: 682, y: 638 }, -56, 12, -24),
      localToWorld({ x: 682, y: 638 }, -56, -16, 22),
      localToWorld({ x: 682, y: 638 }, -56, 24, 22),
    ],
  },
  B6: {
    clusterAnchor: localToWorld({ x: 862, y: 394 }, -56, -76, 38),
    individualSlots: [
      localToWorld({ x: 862, y: 394 }, -56, -76, 38),
      localToWorld({ x: 862, y: 394 }, -56, 66, 24),
      localToWorld({ x: 862, y: 394 }, -56, -54, -24),
    ],
  },
  BOYS_COLLEGE: {
    clusterAnchor: localToWorld({ x: 1278, y: 344 }, 8, 34, 38),
    individualSlots: [
      localToWorld({ x: 1278, y: 344 }, 8, 34, 38),
      localToWorld({ x: 1278, y: 344 }, 8, -32, 38),
      localToWorld({ x: 1278, y: 344 }, 8, 34, -34),
    ],
  },
  GIRLS_COLLEGE: {
    clusterAnchor: localToWorld({ x: 1244, y: 664 }, 8, 38, 46),
    individualSlots: [
      localToWorld({ x: 1244, y: 664 }, 8, 38, 46),
      localToWorld({ x: 1244, y: 664 }, 8, -36, 46),
      localToWorld({ x: 1244, y: 664 }, 8, 38, -40),
    ],
  },
  CAFE: {
    clusterAnchor: localToWorld({ x: 1230, y: 468 }, 8, 12, 32),
    individualSlots: [
      localToWorld({ x: 1230, y: 468 }, 8, 12, 32),
      localToWorld({ x: 1230, y: 468 }, 8, -14, -32),
      localToWorld({ x: 1230, y: 468 }, 8, 14, -32),
    ],
  },
  MOSQUE: {
    clusterAnchor: localToWorld({ x: 602, y: 462 }, -56, -22, 58),
    individualSlots: [
      localToWorld({ x: 602, y: 462 }, -56, -22, 58),
      localToWorld({ x: 602, y: 462 }, -56, -34, -8),
      localToWorld({ x: 602, y: 462 }, -56, 14, -32),
    ],
  },
  MOSQUE_SHELTER: {
    clusterAnchor: { x: 698, y: 424 },
    individualSlots: [
      { x: 698, y: 424 },
      { x: 670, y: 424 },
      { x: 698, y: 440 },
    ],
  },
  MAIN_HALL: {
    clusterAnchor: localToWorld({ x: 224, y: 486 }, 35, 34, 34),
    individualSlots: [
      localToWorld({ x: 224, y: 486 }, 35, 34, 34),
      localToWorld({ x: 224, y: 486 }, 35, -38, 32),
      localToWorld({ x: 224, y: 486 }, 35, 36, -32),
    ],
  },
};

const BUILDING_BY_ID: Record<string, CampusBuilding> = Object.fromEntries(
  CAMPUS_BUILDINGS.map((b) => [b.id, b]),
);

const DEFAULT_COUNTS_BY_ZONE: Record<string, number> = (() => {
  const map: Record<string, number> = {};
  for (const b of CAMPUS_BUILDINGS) {
    map[b.id] = 0;
  }
  for (const spec of DEFAULT_DISPENSER_SPECS) {
    map[spec.zoneId] = spec.count;
  }
  return map;
})();

/** Precomputed polyline segments for every footpath edge (for corridor smart-snap). */
interface CorridorSegment {
  a: Point2D;
  b: Point2D;
  pathType: 'main' | 'shortcut';
}

const CORRIDOR_SEGMENTS: CorridorSegment[] = (() => {
  const segs: CorridorSegment[] = [];
  for (const edge of CAMPUS_GRAPH.edges) {
    const from = CAMPUS_GRAPH.nodes[edge.from];
    const to = CAMPUS_GRAPH.nodes[edge.to];
    if (!from || !to) continue;
    const pts: Point2D[] = [
      { x: from.x, y: from.y },
      ...(edge.waypoints ?? []),
      { x: to.x, y: to.y },
    ];
    for (let i = 1; i < pts.length; i += 1) {
      segs.push({ a: pts[i - 1], b: pts[i], pathType: edge.pathType });
    }
  }
  return segs;
})();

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

function closestPointOnSegment(
  p: Point2D,
  a: Point2D,
  b: Point2D,
): { point: Point2D; distSq: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-9) {
    const px = p.x - a.x;
    const py = p.y - a.y;
    return { point: { x: a.x, y: a.y }, distSq: px * px + py * py };
  }
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq),
  );
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  const ex = p.x - projX;
  const ey = p.y - projY;
  return {
    point: {
      x: Math.round(projX * 10) / 10,
      y: Math.round(projY * 10) / 10,
    },
    distSq: ex * ex + ey * ey,
  };
}

function isPointInBuilding(
  pt: Point2D,
  building: CampusBuilding,
  bufferPx: number,
): boolean {
  const polys = [building.polygon, ...(building.secondaryPolygons ?? [])];
  const bufferSq = bufferPx * bufferPx;
  for (const poly of polys) {
    if (isPointInPolygon(pt, poly)) return true;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      if (closestPointOnSegment(pt, poly[j], poly[i]).distSq <= bufferSq) {
        return true;
      }
    }
  }
  return false;
}

function findNearestBuilding(pt: Point2D): CampusBuilding {
  let best = CAMPUS_BUILDINGS[0];
  let bestDistSq = Infinity;
  for (const b of CAMPUS_BUILDINGS) {
    const dx = pt.x - b.labelAnchor.x;
    const dy = pt.y - b.labelAnchor.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = b;
    }
  }
  return best;
}

/**
 * Builds the immutable DispenserSnapshot (units + live U_z countsByZone + relocatedCount).
 */
export function buildDispenserSnapshot(
  units: WaterDispenserUnit[],
): DispenserSnapshot {
  const countsByZone: Record<string, number> = {};
  for (const b of CAMPUS_BUILDINGS) {
    countsByZone[b.id] = 0;
  }

  let relocatedCount = 0;
  for (const unit of units) {
    countsByZone[unit.currentZoneId] =
      (countsByZone[unit.currentZoneId] ?? 0) + 1;
    if (unit.isRelocated) {
      relocatedCount += 1;
    }
  }

  return {
    units,
    countsByZone,
    defaultCountsByZone: { ...DEFAULT_COUNTS_BY_ZONE },
    relocatedCount,
  };
}

/**
 * Initializes all 38 water dispenser units in their exact "Before" baseline zones.
 */
export function createDefaultDispenserUnits(): WaterDispenserUnit[] {
  const units: WaterDispenserUnit[] = [];

  for (const spec of DEFAULT_DISPENSER_SPECS) {
    const building = BUILDING_BY_ID[spec.zoneId];
    const anchors = ZONE_ANCHORS[spec.zoneId];
    const zoneName = building?.name ?? spec.zoneId;

    for (let i = 1; i <= spec.count; i += 1) {
      const id = `${spec.idPrefix}-${String(i).padStart(2, '0')}`;
      const pos =
        spec.count >= CLUSTER_THRESHOLD
          ? anchors.clusterAnchor
          : anchors.individualSlots[(i - 1) % 3];

      units.push({
        id,
        defaultZoneId: spec.zoneId,
        defaultZoneName: zoneName,
        defaultPosition: { ...pos },
        currentZoneId: spec.zoneId,
        currentZoneName: zoneName,
        placementKind: 'building_zone',
        attachedSpotId: null,
        locationLabel: zoneName,
        position: { ...pos },
        isRelocated: false,
      });
    }
  }

  return units;
}

export function createInitialDispenserSnapshot(): DispenserSnapshot {
  return buildDispenserSnapshot(createDefaultDispenserUnits());
}

/**
 * Smart-snap drop resolver for both click-to-place and direct drag-and-drop.
 * Priority:
 *  1. Any of the 18 waiting gazebos / Wait for Friend spots (within 24px)
 *  2. Any eligible campus building polygon (B1–B6, Residential Colleges, Cafe, Mosque, Shelter, Main Hall)
 *  3. Any main yellow or green shortcut footpath corridor (within 22px)
 * Returns null if the cursor is outside all eligible campus locations.
 */
export function resolveDispenserDropTarget(
  worldPt: Point2D,
): DispenserSnapTarget | null {
  // 1. Smart snap to any of the 18 waiting gazebos / Wait for Friend spots
  let bestSpot = null;
  let bestSpotDistSq = SPOT_SNAP_RADIUS_PX * SPOT_SNAP_RADIUS_PX;
  for (const spot of WAITING_SPOTS) {
    const dx = worldPt.x - spot.position.x;
    const dy = worldPt.y - spot.position.y;
    const dSq = dx * dx + dy * dy;
    if (dSq <= bestSpotDistSq) {
      bestSpotDistSq = dSq;
      bestSpot = spot;
    }
  }

  if (bestSpot) {
    const zoneId = bestSpot.buildingId ?? 'CAFE';
    const zoneName = BUILDING_BY_ID[zoneId]?.name ?? bestSpot.zone;
    // Slight northeast offset so the droplet pin sits neatly beside the waiting pinpoint
    const snappedPos: Point2D = {
      x: Math.round((bestSpot.position.x + 11) * 10) / 10,
      y: Math.round((bestSpot.position.y - 11) * 10) / 10,
    };
    return {
      position: snappedPos,
      zoneId,
      zoneName,
      placementKind: 'waiting_spot',
      attachedSpotId: bestSpot.id,
      locationLabel: bestSpot.label,
      snapAnchor: { ...bestSpot.position },
    };
  }

  // 2. Building footprint check (prioritize smaller landmark polygons like Mosque Shelter first)
  const orderedBuildings = [...CAMPUS_BUILDINGS].sort((a, b) => {
    if (a.id === 'MOSQUE_SHELTER') return -1;
    if (b.id === 'MOSQUE_SHELTER') return 1;
    return 0;
  });

  for (const building of orderedBuildings) {
    if (isPointInBuilding(worldPt, building, BUILDING_DROP_BUFFER_PX)) {
      const clampedPos: Point2D = {
        x: Math.round(worldPt.x * 10) / 10,
        y: Math.round(worldPt.y * 10) / 10,
      };
      return {
        position: clampedPos,
        zoneId: building.id,
        zoneName: building.name,
        placementKind: 'building_zone',
        attachedSpotId: null,
        locationLabel: building.name,
        snapAnchor: clampedPos,
      };
    }
  }

  // 3. Smart snap to any yellow main or green shortcut footpath corridor
  let bestSegPoint: Point2D | null = null;
  let bestSegPathType: 'main' | 'shortcut' = 'main';
  let bestSegDistSq = CORRIDOR_SNAP_RADIUS_PX * CORRIDOR_SNAP_RADIUS_PX;

  for (const seg of CORRIDOR_SEGMENTS) {
    const res = closestPointOnSegment(worldPt, seg.a, seg.b);
    if (res.distSq <= bestSegDistSq) {
      bestSegDistSq = res.distSq;
      bestSegPoint = res.point;
      bestSegPathType = seg.pathType;
    }
  }

  if (bestSegPoint) {
    const nearest = findNearestBuilding(bestSegPoint);
    const pathName =
      bestSegPathType === 'shortcut' ? 'Shortcut Path' : 'Main Footpath';
    return {
      position: bestSegPoint,
      zoneId: nearest.id,
      zoneName: nearest.name,
      placementKind: 'footpath_corridor',
      attachedSpotId: null,
      locationLabel: `${pathName} (near ${nearest.shortLabel})`,
      snapAnchor: bestSegPoint,
    };
  }

  return null;
}

/**
 * Relocates a specific unit by persistent ID to a resolved drop target,
 * automatically updating its assigned zone and marking it as Relocated.
 */
export function relocateDispenserUnit(
  units: readonly WaterDispenserUnit[],
  unitId: string,
  target: DispenserSnapTarget,
): DispenserSnapshot {
  const nextUnits = units.map((unit) => {
    if (unit.id !== unitId) return unit;

    const movedDist = Math.hypot(
      target.position.x - unit.defaultPosition.x,
      target.position.y - unit.defaultPosition.y,
    );
    const isRelocated =
      target.zoneId !== unit.defaultZoneId ||
      target.placementKind !== 'building_zone' ||
      movedDist > 8;

    return {
      ...unit,
      currentZoneId: target.zoneId,
      currentZoneName: target.zoneName,
      placementKind: target.placementKind,
      attachedSpotId: target.attachedSpotId,
      locationLabel: target.locationLabel,
      position: { ...target.position },
      isRelocated,
    };
  });

  return buildDispenserSnapshot(nextUnits);
}

/**
 * Restores a single relocated unit back to its original baseline zone and position.
 */
export function restoreSingleDispenserUnit(
  units: readonly WaterDispenserUnit[],
  unitId: string,
): DispenserSnapshot {
  const nextUnits = units.map((unit) => {
    if (unit.id !== unitId) return unit;
    return {
      ...unit,
      currentZoneId: unit.defaultZoneId,
      currentZoneName: unit.defaultZoneName,
      placementKind: 'building_zone' as const,
      attachedSpotId: null,
      locationLabel: unit.defaultZoneName,
      position: { ...unit.defaultPosition },
      isRelocated: false,
    };
  });

  return buildDispenserSnapshot(nextUnits);
}

/**
 * Computes clean hybrid map display items from the current 38 units:
 * - Zones with 4+ building-anchored units render as 1 compact cluster badge
 * - Zones with 1–3 building-anchored units render as neat individual droplet pins
 * - Units placed on a specific waiting gazebo or footpath corridor ALWAYS render
 *   as individual droplet pins right at that location (with gentle spread if multiple share a spot)
 */
export function buildDispenserMapDisplay(units: readonly WaterDispenserUnit[]): {
  clusters: DispenserZoneCluster[];
  individualPins: Array<{ unit: WaterDispenserUnit; renderPos: Point2D }>;
} {
  const zoneAnchoredByZone: Record<string, WaterDispenserUnit[]> = {};
  const spotAndCorridorUnits: WaterDispenserUnit[] = [];

  for (const unit of units) {
    if (unit.placementKind === 'building_zone') {
      if (!zoneAnchoredByZone[unit.currentZoneId]) {
        zoneAnchoredByZone[unit.currentZoneId] = [];
      }
      zoneAnchoredByZone[unit.currentZoneId].push(unit);
    } else {
      spotAndCorridorUnits.push(unit);
    }
  }

  const clusters: DispenserZoneCluster[] = [];
  const individualPins: Array<{ unit: WaterDispenserUnit; renderPos: Point2D }> =
    [];

  // Building-anchored units: 4+ -> cluster badge, 1–3 -> neat individual pins
  for (const [zoneId, zoneUnits] of Object.entries(zoneAnchoredByZone)) {
    const anchors = ZONE_ANCHORS[zoneId];
    const zoneName = BUILDING_BY_ID[zoneId]?.name ?? zoneId;

    if (zoneUnits.length >= CLUSTER_THRESHOLD) {
      const relocatedInsideCount = zoneUnits.filter((u) => u.isRelocated).length;
      clusters.push({
        zoneId,
        zoneName,
        position: anchors?.clusterAnchor ?? zoneUnits[0].position,
        units: zoneUnits,
        relocatedInsideCount,
      });
    } else {
      zoneUnits.forEach((unit, idx) => {
        // Keep exact custom drop position for relocated units; use clean interior slots for baseline units
        const renderPos = unit.isRelocated
          ? unit.position
          : (anchors?.individualSlots[idx % 3] ?? unit.position);
        individualPins.push({ unit, renderPos });
      });
    }
  }

  // Waiting-spot & corridor units always render individually (fan out gently if 2+ share the exact same spot)
  const spotOccupancy: Record<string, number> = {};
  for (const unit of spotAndCorridorUnits) {
    const key = unit.attachedSpotId ?? `${Math.round(unit.position.x)},${Math.round(unit.position.y)}`;
    const stackIdx = spotOccupancy[key] ?? 0;
    spotOccupancy[key] = stackIdx + 1;

    const offsetAngle = stackIdx * 1.15;
    const spread = stackIdx === 0 ? 0 : 12;
    const renderPos: Point2D = {
      x: Math.round((unit.position.x + Math.cos(offsetAngle) * spread) * 10) / 10,
      y: Math.round((unit.position.y + Math.sin(offsetAngle) * spread) * 10) / 10,
    };
    individualPins.push({ unit, renderPos });
  }

  return { clusters, individualPins };
}

/**
 * Builds a clean, label-safe drop target inside any campus zone for one-click
 * relocation (e.g. Phase 8 "Try Move"), automatically selecting an interior slot
 * away from the building text label and away from any existing pins in that zone.
 */
export function buildZoneRelocationTarget(
  zoneId: string,
  existingUnits: readonly WaterDispenserUnit[],
): DispenserSnapTarget | null {
  const bldg = BUILDING_BY_ID[zoneId];
  if (!bldg) return null;

  const anchors = ZONE_ANCHORS[zoneId];
  const existingInZone = existingUnits.filter(
    (u) => u.currentZoneId === zoneId && u.placementKind === 'building_zone',
  );

  let chosenPos: Point2D = anchors?.clusterAnchor ?? bldg.labelAnchor;

  if (anchors) {
    // Pick the interior slot farthest from any currently occupied slot in this zone
    let bestSlot = anchors.individualSlots[0];
    let bestMinDistSq = -1;

    for (const slot of anchors.individualSlots) {
      if (existingInZone.length === 0) {
        bestSlot = slot;
        break;
      }
      let minDistSq = Infinity;
      for (const u of existingInZone) {
        const dx = u.position.x - slot.x;
        const dy = u.position.y - slot.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < minDistSq) minDistSq = dSq;
      }
      if (minDistSq > bestMinDistSq) {
        bestMinDistSq = minDistSq;
        bestSlot = slot;
      }
    }
    chosenPos = bestSlot;
  }

  return {
    position: { ...chosenPos },
    zoneId: bldg.id,
    zoneName: bldg.name,
    placementKind: 'building_zone',
    attachedSpotId: null,
    locationLabel: bldg.name,
    snapAnchor: { ...chosenPos },
  };
}
