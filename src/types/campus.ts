export type Point2D = {
  x: number;
  y: number;
};

export type BuildingCategory = 'academic' | 'landmark' | 'residential' | 'social';

/**
 * The 5 core activity areas defined in the campus simulation architecture.
 */
export type CoreActivityArea =
  | 'Class'
  | 'Waiting Gazebo'
  | 'Cafe'
  | 'Mosque'
  | 'Residential College';

export interface CampusBuilding {
  id: string;
  name: string;
  shortLabel: string;
  subLabel?: string;
  category: BuildingCategory;
  activityArea: CoreActivityArea;
  /** Ordered polygon vertices in normalized world coordinates (1400 x 860). */
  polygon: Point2D[];
  /** Optional secondary architectural footprint (e.g. attached annex). */
  secondaryPolygons?: Point2D[][];
  labelAnchor: {
    x: number;
    y: number;
    rotation?: number;
  };
  /** Graph node IDs serving as entrances for Phases 2–4 pathfinding. */
  entryNodeIds: string[];
  /** Planned dispenser inventory reference from blueprint (read-only metadata for Phase 7). */
  plannedDispenserSlots: number;
  description: string;
}

export type WaitingSpotType =
  | 'waiting_gazebo'
  | 'waiting_gazebo_large'
  | 'common_wait_for_friend';

export interface WaitingSpot {
  /** 1-based verification index (#01 to #18). */
  index: number;
  id: string;
  zone: string;
  buildingId: string | null;
  inBuilding: boolean;
  spotType: WaitingSpotType;
  label: string;
  position: Point2D;
  /** Closest graph node ID for Phase 3+ agent dwell attachment. */
  nearestNodeId: string;
  locationDescription: string;
}

export type PathType = 'main' | 'shortcut';

export type GraphNodeKind = 'junction' | 'corridor' | 'entrance' | 'gazebo_anchor';

export interface GraphNode {
  id: string;
  x: number;
  y: number;
  kind: GraphNodeKind;
  zoneId?: string;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  pathType: PathType;
  /** Optional intermediate control points for curved or bent footpaths. */
  waypoints?: Point2D[];
}

export interface GraphAdjacencyEntry {
  edgeId: string;
  targetNodeId: string;
  pathType: PathType;
  length: number;
}

export interface CampusGraph {
  nodes: Record<string, GraphNode>;
  edges: GraphEdge[];
  adjacency: Record<string, GraphAdjacencyEntry[]>;
}

export interface TreeCluster {
  id: string;
  cx: number;
  cy: number;
  blobs: Array<{ dx: number; dy: number; r: number }>;
}

export type FacultyBlockId = 'B1' | 'B2' | 'B3' | 'B4' | 'B5' | 'B6';

export type ResidentialCollegeId = 'BOYS_COLLEGE' | 'GIRLS_COLLEGE';

export type AgentPathPreference = 'main' | 'shortcut';

export type AgentStatus =
  | 'walking'
  | 'waiting_for_class'
  | 'in_class'
  | 'dwelling';

export type DestinationIntent = 'class' | 'cafe' | 'residential_gazebo';

export type AgentActivityLabel =
  | 'Walking to Class'
  | 'Waiting at Gazebo'
  | 'In Class'
  | 'Walking to Cafe'
  | 'At Cafe'
  | 'Walking to College'
  | 'At Residential College'
  | 'Walking to Gazebo';

export interface AgentRouteLeg {
  edgeId: string;
  fromNodeId: string;
  toNodeId: string;
  pathType: PathType;
  /** Pre-sampled smooth points along the edge (including curved waypoints). */
  points: Point2D[];
  /** Cumulative distances along `points` for constant-speed interpolation. */
  cumulativeDistances: number[];
  totalLength: number;
}

export interface StudentAgent {
  id: string;
  assignedFaculty: FacultyBlockId;
  originCollege: ResidentialCollegeId;
  /** Seeded preference: Main (Yellow) vs Shortcut (Green). */
  pathPreference: AgentPathPreference;
  /** Seeded daily class count (2 to 5 classes). */
  numberOfClasses: number;
  /** Classes completed so far in the current run. */
  classesAttended: number;
  /** Seeded timing profile for dwell and class cooldown durations. */
  seededDwellMin: number;
  seededDwellMax: number;
  seededClassDuration: number;
  /** Internal pure PRNG state for deterministic per-agent transitions. */
  rngState: number;
  status: AgentStatus;
  /** True while inside a faculty building during class cooldown. */
  isHiddenInBuilding: boolean;
  /** Human-readable current activity shown in Card 1 and Inspector. */
  currentActivity: AgentActivityLabel;
  /** Intended activity driving arrival behavior. */
  destinationIntent: DestinationIntent;
  /** Current world position along the footpath graph. */
  position: Point2D;
  /** Heading angle in radians for subtle directional cues. */
  headingRad: number;
  /** Current node when resting or starting a leg. */
  currentNodeId: string;
  /** Target zone ID the agent is currently heading toward or resting at. */
  targetZoneId: string;
  targetZoneLabel: string;
  /** Remaining ordered legs of the active route. */
  routeLegs: AgentRouteLeg[];
  /** Active leg index inside `routeLegs`. */
  legIndex: number;
  /** Distance traveled along the active leg in world pixels. */
  legDistance: number;
  /** Walking speed in world pixels per second. */
  speed: number;
  /** Remaining dwell / wait / class cooldown timer in seconds. */
  stateTimer: number;
  /** Active footpath type currently being walked. */
  currentPathType: PathType;
  /** Counter of completed trips. */
  tripsCompleted: number;
  /** Recent routine milestones for expanded Agent Profile Library view. */
  recentHistory: string[];
}

export type InspectableEntity =
  | { type: 'building'; id: string }
  | { type: 'spot'; id: string }
  | { type: 'agent'; id: string }
  | { type: 'dispenser'; id: string };

/**
 * Time-slot scenario presets with balanced 100% activity probabilities.
 */
export type ScenarioTimeSlot = 'morning_rush' | 'midday_evening' | 'night';

export interface ScenarioPresetConfig {
  id: ScenarioTimeSlot;
  label: string;
  shortLabel: string;
  classPct: number;
  cafePct: number;
  residentialPct: number;
  residentialLabel: string;
}

export type GatheringSeverity = 'none' | 'yellow' | 'red';

export type MonitoredLocationKind = 'waiting_spot' | 'junction';

export interface MonitoredLocation {
  id: string;
  label: string;
  zoneId: string;
  zoneName: string;
  kind: MonitoredLocationKind;
  position: Point2D;
  radius: number;
}

export interface SpotGatheringMetrics {
  locationId: string;
  label: string;
  zoneId: string;
  zoneName: string;
  kind: MonitoredLocationKind;
  position: Point2D;
  /** Visible agents currently within gathering radius. */
  currentCount: number;
  /** Agents currently dwelling/waiting within gathering radius. */
  currentDwellCount: number;
  /** Total distinct entry/pass-through crossings observed. */
  passThroughCount: number;
  /** Recent pass-through crossings inside the rolling observation window. */
  recentPassThroughCount: number;
  /** Peak simultaneous dwelling/waiting agents observed here. */
  peakDwellCount: number;
  /** Peak simultaneous total agents observed here. */
  peakGatheringCount: number;
  /** Active ripple severity (with smooth short hold decay). */
  severity: GatheringSeverity;
  /** Remaining hold timer in seconds while fading smoothly after dispersal. */
  holdRemaining: number;
}

export interface ZoneGatheringMetrics {
  zoneId: string;
  zoneName: string;
  /** Cumulative unique zone entries (strictly once per zone entry, never summing spot circles). */
  totalEntries: number;
  /** Unique zone entries within the rolling observation window (e.g. 60s) for steady Phase 8 demand math. */
  recentEntries: number;
  /** Alias for totalEntries preserved for clean readability. */
  passThroughCount: number;
  peakDwellCount: number;
  currentCount: number;
  currentDwellCount: number;
  severity: GatheringSeverity;
}

export interface ActiveGatheringRipple {
  locationId: string;
  label: string;
  zoneId: string;
  zoneName: string;
  kind: MonitoredLocationKind;
  position: Point2D;
  severity: 'yellow' | 'red';
  currentCount: number;
  currentDwellCount: number;
  passThroughCount: number;
  peakDwellCount: number;
  /** Normalized visual intensity [0.5 .. 1.0] for ring radius scaling. */
  intensity: number;
}

export interface GatheringSnapshot {
  spots: Record<string, SpotGatheringMetrics>;
  zones: Record<string, ZoneGatheringMetrics>;
  activeRipples: ActiveGatheringRipple[];
  /** Sum of unique campus zone entries across all 12 zones (never sums overlapping spot circles). */
  totalPassThroughs: number;
  /** Sum of rolling-window recent unique zone entries across all 12 zones. */
  totalZoneRecentEntries: number;
  maxPeakDwell: number;
  yellowCount: number;
  redCount: number;
}

export type DispenserPlacementKind =
  | 'building_zone'
  | 'waiting_spot'
  | 'footpath_corridor';

export interface WaterDispenserUnit {
  /** Persistent immutable unit ID (e.g., B1-01, B6-06, BRC-01, GRC-08). */
  id: string;
  /** Original "Before" baseline campus zone ID. */
  defaultZoneId: string;
  defaultZoneName: string;
  defaultPosition: Point2D;
  /** Current assigned campus zone ID (auto-updated on drop for U_z calculations). */
  currentZoneId: string;
  currentZoneName: string;
  /** Placement category for clean map rendering and inspection. */
  placementKind: DispenserPlacementKind;
  /** Waiting pinpoint ID when snapped directly to one of the 18 gazebos / Wait for Friend spots. */
  attachedSpotId: string | null;
  /** Human-readable current location description. */
  locationLabel: string;
  /** Current world coordinates on the 1400 x 860 map. */
  position: Point2D;
  /** True whenever the unit has been relocated from its baseline zone or position. */
  isRelocated: boolean;
}

export interface DispenserSnapTarget {
  position: Point2D;
  zoneId: string;
  zoneName: string;
  placementKind: DispenserPlacementKind;
  attachedSpotId: string | null;
  locationLabel: string;
  /** Visual snap anchor point (e.g., exact gazebo center or footpath projection) for feedback ring. */
  snapAnchor: Point2D;
}

export interface DispenserZoneCluster {
  zoneId: string;
  zoneName: string;
  position: Point2D;
  units: WaterDispenserUnit[];
  relocatedInsideCount: number;
}

export interface DispenserSnapshot {
  units: WaterDispenserUnit[];
  /** Live per-zone dispenser counts (U_z) across all 12 campus zones (always sums to 38). */
  countsByZone: Record<string, number>;
  /** Baseline "Before" per-zone dispenser counts for delta comparison. */
  defaultCountsByZone: Record<string, number>;
  /** Total units currently marked as Relocated. */
  relocatedCount: number;
}

export interface CalculatorParams {
  /** Scale multiplier M (1x to 10x, default 4x). */
  scaleMultiplier: number;
  /** Base refill probability (0.10 to 0.60, default 0.30). */
  baseRefillRate: number;
  /** Residential pre-fill probability (0.00 to 0.80, default 0.40). */
  hostelPreFillRate: number;
}

export type ZoneQueueRiskStatus =
  | 'unserved_hotspot'
  | 'high_queue_risk'
  | 'watch'
  | 'smooth'
  | 'unserved_low_demand';

export interface ZonePredictionMetrics {
  zoneId: string;
  zoneName: string;
  shortLabel: string;
  /** Observed 60s rolling unique entries (C_pass). */
  recentEntries: number;
  /** Live dispenser count (U_z) from DispenserSnapshot. */
  dispenserCount: number;
  /** Baseline dispenser count for delta reference. */
  defaultDispenserCount: number;
  /** Estimated scaled foot traffic: N_z = recentEntries * M. */
  estimatedTraffic: number;
  /** Estimated water refill demand: D_z = N_z * effectiveRefillRate. */
  estimatedDemand: number;
  /** Zone service capacity per simulated peak wave: U_z * Cap_unit. */
  serviceCapacity: number;
  /** Queue risk utilization ratio rho_z (0 when D_z === 0, Infinity when U_z === 0 and D_z > 0). */
  rho: number;
  riskStatus: ZoneQueueRiskStatus;
  /** True when a 1-unit block (e.g. B2, B4, B5) is at Watch or High Queue Risk. */
  isSingleUnitStressed: boolean;
  /** True when N_z === 0. */
  isQuiet: boolean;
}

export interface SuggestedRelocation {
  id: string;
  donorUnitId: string;
  fromZoneId: string;
  fromZoneName: string;
  fromShortLabel: string;
  toZoneId: string;
  toZoneName: string;
  toShortLabel: string;
  targetRiskStatus: 'unserved_hotspot' | 'high_queue_risk' | 'watch';
  /** Human-readable explanation of why this move helps. */
  reason: string;
  /** Projected utilization ratio at the destination after adding +1 dispenser. */
  projectedTargetRho: number;
  /** Projected utilization ratio at the donor zone after donating -1 dispenser. */
  projectedDonorRho: number;
}

export interface CalculatorSnapshot {
  params: CalculatorParams;
  /** Effective refill rate = BaseRefillRate * (1 - HostelPreFillRate). */
  effectiveRefillRate: number;
  /** Service capacity per dispenser per simulated peak wave (Cap_unit). */
  capPerUnitPerWave: number;
  /** Sum of N_z across all 12 campus zones. */
  totalScaledTraffic: number;
  /** Sum of D_z across all 12 campus zones. */
  totalEstimatedDemand: number;
  /** Total campus dispenser capacity across all 38 units. */
  totalCampusCapacity: number;
  /** Overall campus load ratio (totalEstimatedDemand / totalCampusCapacity). */
  campusUtilizationRatio: number;
  unservedHotspotCount: number;
  highQueueRiskCount: number;
  watchCount: number;
  smoothCount: number;
  unservedLowDemandCount: number;
  /** Priority-sorted per-zone predictions (Unserved & High Queue Risk first). */
  zones: ZonePredictionMetrics[];
  /** Live actionable 1–2 relocation suggestions. */
  suggestedMoves: SuggestedRelocation[];
}

export interface PhaseModuleContracts {
  movementSystemReady: true;
  seededBehaviourReady: true;
  gatheringDetectorReady: true;
  visualisationSystemReady: true;
  dispenserManagerReady: true;
  predictionCalculatorReady: true;
}
