import { CAMPUS_BUILDINGS, CAMPUS_GRAPH } from '../data/campusGraph';
import type {
  AgentActivityLabel,
  AgentPathPreference,
  AgentRouteLeg,
  DestinationIntent,
  FacultyBlockId,
  GraphEdge,
  Point2D,
  ResidentialCollegeId,
  ScenarioPresetConfig,
  ScenarioTimeSlot,
  StudentAgent,
} from '../types/campus';
import {
  hashSeedToUint32,
  nextSeededInt,
  nextSeededRandom,
  nextSeededRange,
} from './seededRandom';

/**
 * Eligible faculty blocks that support (+) and (−) agent controls in Phase 3.2.
 * Excludes Cafe, Main Hall, Mosque, Mosque Shelter, Residential Colleges, and waiting gazebos.
 */
export const ELIGIBLE_FACULTY_BLOCKS: readonly FacultyBlockId[] = [
  'B1',
  'B2',
  'B3',
  'B4',
  'B5',
  'B6',
] as const;

export const MAX_AGENTS_PER_BLOCK = 5;
export const MAX_TOTAL_AGENTS = ELIGIBLE_FACULTY_BLOCKS.length * MAX_AGENTS_PER_BLOCK;
export const DEFAULT_MASTER_SEED = 'CAMPUS-SEED-001';

/**
 * Phase 4 Time Presets — each balanced strictly to 100% activity distribution.
 */
export const SCENARIO_PRESETS: Record<ScenarioTimeSlot, ScenarioPresetConfig> = {
  morning_rush: {
    id: 'morning_rush',
    label: 'Morning Rush',
    shortLabel: 'Morning',
    classPct: 80,
    cafePct: 10,
    residentialPct: 10,
    residentialLabel: 'College / Gazebo',
  },
  midday_evening: {
    id: 'midday_evening',
    label: 'Midday / Evening',
    shortLabel: 'Midday / Eve',
    classPct: 50,
    cafePct: 30,
    residentialPct: 20,
    residentialLabel: 'Residential College',
  },
  night: {
    id: 'night',
    label: 'Night',
    shortLabel: 'Night',
    classPct: 10,
    cafePct: 20,
    residentialPct: 70,
    residentialLabel: 'Residential College',
  },
};

export const SCENARIO_PRESET_LIST: ScenarioPresetConfig[] = [
  SCENARIO_PRESETS.morning_rush,
  SCENARIO_PRESETS.midday_evening,
  SCENARIO_PRESETS.night,
];

/** Primary gazebo / entrance target nodes for each campus zone. */
const ZONE_TARGET_NODES: Record<string, string[]> = {
  B1: ['n_b1_west_pin', 'n_b1_south_pin', 'n_b1_ne_pin'],
  B2: ['n_b2_center_hub', 'n_b2_sw_entry', 'n_b2_nw_mid'],
  B3: ['n_b3_north_pin', 'n_b3_library_pin'],
  B4: ['n_b4_nw_pin', 'n_b4_se_pin'],
  B5: ['n_b5_ne_pin', 'n_b5_sw_pin'],
  B6: ['n_b6_ne_pin', 'n_b6_center_pin', 'n_b6_sw_pin'],
  CAFE: ['n_cafe_west_corridor', 'n_cafe_north_junc', 'n_cafe_south_bend'],
  MOSQUE_SHELTER: ['n_spine_shelter'],
  BOYS_COLLEGE: ['n_boys_entry', 'n_cafe_north_junc'],
  GIRLS_COLLEGE: ['n_girls_entry', 'n_girls_corner'],
};

/** Popular waiting gazebos used when Morning Rush rolls Residential College / Gazebo. */
const CAMPUS_GAZEBO_TARGETS: Array<{ zoneId: string; label: string; nodeId: string }> = [
  { zoneId: 'B2', label: 'B2 Central Hub Gazebo', nodeId: 'n_b2_center_hub' },
  { zoneId: 'MOSQUE_SHELTER', label: 'Mosque NE Shelter', nodeId: 'n_spine_shelter' },
  { zoneId: 'CAFE', label: 'Cafe North Waiting Area', nodeId: 'n_cafe_north_junc' },
  { zoneId: 'CAFE', label: 'Cafe South Path Bend', nodeId: 'n_cafe_south_bend' },
];

const ZONE_LABELS: Record<string, string> = Object.fromEntries(
  CAMPUS_BUILDINGS.map((b) => [b.id, b.name]),
);

const EDGE_BY_ID: Record<string, GraphEdge> = Object.fromEntries(
  CAMPUS_GRAPH.edges.map((e) => [e.id, e]),
);

export function isEligibleFacultyBlock(zoneId: string): zoneId is FacultyBlockId {
  return (ELIGIBLE_FACULTY_BLOCKS as readonly string[]).includes(zoneId);
}

/**
 * Samples an edge's straight or quadratic-curved geometry into finely spaced points
 * matching `edgeToSvgPath` so agents glide smoothly along both yellow and green paths.
 */
function sampleEdgePoints(
  edge: GraphEdge,
  fromNodeId: string,
  toNodeId: string,
): Point2D[] {
  const fromNode = CAMPUS_GRAPH.nodes[fromNodeId];
  const toNode = CAMPUS_GRAPH.nodes[toNodeId];
  if (!fromNode || !toNode) return [];

  const isForward = edge.from === fromNodeId;
  const rawWaypoints = edge.waypoints ?? [];
  const orderedWaypoints = isForward ? rawWaypoints : [...rawWaypoints].reverse();

  const controlPts: Point2D[] = [
    { x: fromNode.x, y: fromNode.y },
    ...orderedWaypoints,
    { x: toNode.x, y: toNode.y },
  ];

  if (controlPts.length === 2) {
    return controlPts;
  }

  const sampled: Point2D[] = [controlPts[0]];
  let currentStart = controlPts[0];
  const stepsPerCurve = 10;

  for (let i = 1; i < controlPts.length - 1; i += 1) {
    const ctrl = controlPts[i];
    const nextEnd =
      i === controlPts.length - 2
        ? controlPts[i + 1]
        : {
            x: (controlPts[i].x + controlPts[i + 1].x) / 2,
            y: (controlPts[i].y + controlPts[i + 1].y) / 2,
          };

    for (let s = 1; s <= stepsPerCurve; s += 1) {
      const t = s / stepsPerCurve;
      const omt = 1 - t;
      sampled.push({
        x: omt * omt * currentStart.x + 2 * omt * t * ctrl.x + t * t * nextEnd.x,
        y: omt * omt * currentStart.y + 2 * omt * t * ctrl.y + t * t * nextEnd.y,
      });
    }
    currentStart = nextEnd;
  }

  return sampled;
}

function buildRouteLeg(
  edgeId: string,
  fromNodeId: string,
  toNodeId: string,
): AgentRouteLeg | null {
  const edge = EDGE_BY_ID[edgeId];
  if (!edge) return null;

  const points = sampleEdgePoints(edge, fromNodeId, toNodeId);
  if (points.length < 2) return null;

  const cumulativeDistances: number[] = [0];
  let totalLength = 0;
  for (let i = 1; i < points.length; i += 1) {
    totalLength += Math.hypot(
      points[i].x - points[i - 1].x,
      points[i].y - points[i - 1].y,
    );
    cumulativeDistances.push(totalLength);
  }

  return {
    edgeId,
    fromNodeId,
    toNodeId,
    pathType: edge.pathType,
    points,
    cumulativeDistances,
    totalLength,
  };
}

function evaluateLegAtDistance(
  leg: AgentRouteLeg,
  dist: number,
): { position: Point2D; headingRad: number } {
  const clamped = Math.max(0, Math.min(leg.totalLength, dist));
  const { points, cumulativeDistances } = leg;

  for (let i = 1; i < points.length; i += 1) {
    const segStart = cumulativeDistances[i - 1];
    const segEnd = cumulativeDistances[i];
    if (clamped <= segEnd || i === points.length - 1) {
      const segLen = segEnd - segStart;
      const ratio = segLen > 0.0001 ? (clamped - segStart) / segLen : 0;
      const p0 = points[i - 1];
      const p1 = points[i];
      return {
        position: {
          x: p0.x + (p1.x - p0.x) * ratio,
          y: p0.y + (p1.y - p0.y) * ratio,
        },
        headingRad: Math.atan2(p1.y - p0.y, p1.x - p0.x),
      };
    }
  }

  const last = points[points.length - 1];
  return { position: { ...last }, headingRad: 0 };
}

/**
 * Dijkstra shortest-path router over CAMPUS_GRAPH respecting seeded footpath preference:
 * - 'main': strongly favors Yellow Main Footpaths
 * - 'shortcut': actively favors Green Shortcut Footpaths
 */
export function findPathBetweenNodes(
  startNodeId: string,
  goalNodeId: string,
  preference: AgentPathPreference,
): AgentRouteLeg[] {
  if (startNodeId === goalNodeId) return [];
  if (!CAMPUS_GRAPH.nodes[startNodeId] || !CAMPUS_GRAPH.nodes[goalNodeId]) {
    return [];
  }

  const dist: Record<string, number> = { [startNodeId]: 0 };
  const prev: Record<string, { nodeId: string; edgeId: string }> = {};
  const visited = new Set<string>();
  const queue: string[] = [startNodeId];

  while (queue.length > 0) {
    let bestIdx = 0;
    let bestDist = dist[queue[0]] ?? Infinity;
    for (let i = 1; i < queue.length; i += 1) {
      const candidateDist = dist[queue[i]] ?? Infinity;
      if (candidateDist < bestDist) {
        bestDist = candidateDist;
        bestIdx = i;
      }
    }

    const current = queue.splice(bestIdx, 1)[0];
    if (visited.has(current)) continue;
    visited.add(current);
    if (current === goalNodeId) break;

    const neighbors = CAMPUS_GRAPH.adjacency[current] ?? [];
    for (const adj of neighbors) {
      if (visited.has(adj.targetNodeId)) continue;

      let weightMultiplier = 1;
      if (preference === 'main' && adj.pathType === 'shortcut') {
        weightMultiplier = 2.25;
      } else if (preference === 'shortcut' && adj.pathType === 'shortcut') {
        weightMultiplier = 0.55;
      }

      const nextDist = bestDist + adj.length * weightMultiplier;
      if (nextDist < (dist[adj.targetNodeId] ?? Infinity)) {
        dist[adj.targetNodeId] = nextDist;
        prev[adj.targetNodeId] = { nodeId: current, edgeId: adj.edgeId };
        queue.push(adj.targetNodeId);
      }
    }
  }

  if (!prev[goalNodeId]) return [];

  const reversedSteps: Array<{ edgeId: string; from: string; to: string }> = [];
  let cursor = goalNodeId;
  while (cursor !== startNodeId && prev[cursor]) {
    const step = prev[cursor];
    reversedSteps.push({ edgeId: step.edgeId, from: step.nodeId, to: cursor });
    cursor = step.nodeId;
  }

  reversedSteps.reverse();
  const legs: AgentRouteLeg[] = [];
  for (const step of reversedSteps) {
    const leg = buildRouteLeg(step.edgeId, step.from, step.to);
    if (leg) legs.push(leg);
  }
  return legs;
}

function pushHistory(history: string[], entry: string): string[] {
  return [entry, ...history].slice(0, 4);
}

function pickSeededZoneNode(
  zoneId: string,
  rngState: number,
  avoidNodeId?: string,
): { nodeId: string; nextState: number } {
  const candidates = ZONE_TARGET_NODES[zoneId] ?? ['n_spine_shelter'];
  const filtered =
    avoidNodeId && candidates.length > 1
      ? candidates.filter((id) => id !== avoidNodeId)
      : candidates;
  const pick = nextSeededInt(rngState, 0, filtered.length - 1);
  return { nodeId: filtered[pick.value], nextState: pick.nextState };
}

/**
 * Deterministically creates a seeded Student Agent profile from the Master Seed.
 */
function createSeededStudentAgent(
  numericId: number,
  facultyBlock: FacultyBlockId,
  masterSeed: string,
  forcedOrigin?: ResidentialCollegeId,
): StudentAgent {
  const id = `A-${String(numericId).padStart(2, '0')}`;
  let rngState = hashSeedToUint32(`${masterSeed.trim() || DEFAULT_MASTER_SEED}:${id}:${facultyBlock}`);

  // 1. Seeded Origin Residential College
  const originRoll = nextSeededRandom(rngState);
  rngState = originRoll.nextState;
  const originCollege: ResidentialCollegeId =
    forcedOrigin ?? (originRoll.value < 0.5 ? 'BOYS_COLLEGE' : 'GIRLS_COLLEGE');

  // 2. Seeded Preferred Path (Main Yellow vs. Shortcut Green)
  const pathRoll = nextSeededRandom(rngState);
  rngState = pathRoll.nextState;
  const pathPreference: AgentPathPreference =
    pathRoll.value < 0.52 ? 'shortcut' : 'main';

  // 3. Seeded Number of Classes (2 to 5)
  const classCountRoll = nextSeededInt(rngState, 2, 5);
  rngState = classCountRoll.nextState;
  const numberOfClasses = classCountRoll.value;

  // 4. Seeded Dwell & Class Cooldown Timings
  const dwellMinRoll = nextSeededRange(rngState, 1.8, 2.6);
  rngState = dwellMinRoll.nextState;
  const dwellSpanRoll = nextSeededRange(rngState, 1.2, 2.2);
  rngState = dwellSpanRoll.nextState;
  const classDurRoll = nextSeededRange(rngState, 4.5, 7.2);
  rngState = classDurRoll.nextState;
  const speedRoll = nextSeededRange(rngState, 56, 72);
  rngState = speedRoll.nextState;

  const seededDwellMin = Math.round(dwellMinRoll.value * 10) / 10;
  const seededDwellMax = Math.round((dwellMinRoll.value + dwellSpanRoll.value) * 10) / 10;
  const seededClassDuration = Math.round(classDurRoll.value * 10) / 10;
  const speed = Math.round(speedRoll.value);

  // Start at residential college entrance heading to assigned faculty block
  const startNodeId =
    originCollege === 'BOYS_COLLEGE' ? 'n_boys_entry' : 'n_girls_entry';
  const startNode = CAMPUS_GRAPH.nodes[startNodeId];
  const goalPick = pickSeededZoneNode(facultyBlock, rngState);
  rngState = goalPick.nextState;

  const routeLegs = findPathBetweenNodes(startNodeId, goalPick.nodeId, pathPreference);
  const firstLeg = routeLegs[0];
  const initialEval = firstLeg
    ? evaluateLegAtDistance(firstLeg, 0)
    : { position: { x: startNode.x, y: startNode.y }, headingRad: 0 };

  const originName =
    originCollege === 'BOYS_COLLEGE' ? "Boys' College" : "Girls' College";

  return {
    id,
    assignedFaculty: facultyBlock,
    originCollege,
    pathPreference,
    numberOfClasses,
    classesAttended: 0,
    seededDwellMin,
    seededDwellMax,
    seededClassDuration,
    rngState,
    status: routeLegs.length > 0 ? 'walking' : 'waiting_for_class',
    isHiddenInBuilding: false,
    currentActivity: 'Walking to Class',
    destinationIntent: 'class',
    position: initialEval.position,
    headingRad: initialEval.headingRad,
    currentNodeId: startNodeId,
    targetZoneId: facultyBlock,
    targetZoneLabel: ZONE_LABELS[facultyBlock] ?? facultyBlock,
    routeLegs,
    legIndex: 0,
    legDistance: 0,
    speed,
    stateTimer: 0,
    currentPathType: firstLeg?.pathType ?? 'main',
    tripsCompleted: 0,
    recentHistory: [`Departed ${originName} → ${facultyBlock}`],
  };
}

/**
 * Phase 2 + 4: Spawns 5 initial test student agents deterministically from the Master Seed
 * starting from Boys' and Girls' Residential Colleges.
 */
export function createInitialTestAgents(
  masterSeed: string = DEFAULT_MASTER_SEED,
): {
  agents: StudentAgent[];
  nextIdCounter: number;
} {
  const initialPlan: Array<{
    faculty: FacultyBlockId;
    origin: ResidentialCollegeId;
  }> = [
    { faculty: 'B1', origin: 'BOYS_COLLEGE' },
    { faculty: 'B2', origin: 'GIRLS_COLLEGE' },
    { faculty: 'B3', origin: 'BOYS_COLLEGE' },
    { faculty: 'B5', origin: 'GIRLS_COLLEGE' },
    { faculty: 'B6', origin: 'BOYS_COLLEGE' },
  ];

  const agents = initialPlan.map((entry, idx) =>
    createSeededStudentAgent(idx + 1, entry.faculty, masterSeed, entry.origin),
  );

  return {
    agents,
    nextIdCounter: initialPlan.length + 1,
  };
}

/**
 * Rebuilds the current per-block roster cleanly from a new Master Seed so any seed run
 * is 100% reproducible while preserving the user's chosen B1–B6 block counts.
 */
export function rebuildRosterForSeed(
  existingAgents: StudentAgent[],
  masterSeed: string,
): {
  agents: StudentAgent[];
  nextIdCounter: number;
} {
  if (existingAgents.length === 0) {
    return createInitialTestAgents(masterSeed);
  }

  const counts = getAgentCountsByBlock(existingAgents);
  const rebuilt: StudentAgent[] = [];
  let counter = 1;

  for (const blockId of ELIGIBLE_FACULTY_BLOCKS) {
    const n = counts[blockId];
    for (let i = 0; i < n; i += 1) {
      rebuilt.push(createSeededStudentAgent(counter, blockId, masterSeed));
      counter += 1;
    }
  }

  return { agents: rebuilt, nextIdCounter: counter };
}

export function getAgentCountsByBlock(
  agents: StudentAgent[],
): Record<FacultyBlockId, number> {
  const counts: Record<FacultyBlockId, number> = {
    B1: 0,
    B2: 0,
    B3: 0,
    B4: 0,
    B5: 0,
    B6: 0,
  };
  for (const agent of agents) {
    counts[agent.assignedFaculty] += 1;
  }
  return counts;
}

/**
 * Phase 3.2 (+): Spawns a new seeded student from a Residential College routed to `facultyBlock`.
 */
export function spawnAgentForBlock(
  agents: StudentAgent[],
  facultyBlock: FacultyBlockId,
  nextIdCounter: number,
  masterSeed: string,
): { agents: StudentAgent[]; nextIdCounter: number; spawnedAgent: StudentAgent | null } {
  const currentCount = agents.filter(
    (a) => a.assignedFaculty === facultyBlock,
  ).length;
  if (currentCount >= MAX_AGENTS_PER_BLOCK) {
    return { agents, nextIdCounter, spawnedAgent: null };
  }

  const spawnedAgent = createSeededStudentAgent(
    nextIdCounter,
    facultyBlock,
    masterSeed,
  );

  return {
    agents: [...agents, spawnedAgent],
    nextIdCounter: nextIdCounter + 1,
    spawnedAgent,
  };
}

/**
 * Phase 3.2 (−): Removes one student agent assigned to `facultyBlock`.
 */
export function removeAgentFromBlock(
  agents: StudentAgent[],
  facultyBlock: FacultyBlockId,
): { agents: StudentAgent[]; removedAgentId: string | null } {
  let removeIdx = -1;
  for (let i = agents.length - 1; i >= 0; i -= 1) {
    if (agents[i].assignedFaculty === facultyBlock) {
      removeIdx = i;
      break;
    }
  }
  if (removeIdx === -1) {
    return { agents, removedAgentId: null };
  }

  const removedAgentId = agents[removeIdx].id;
  return {
    agents: [...agents.slice(0, removeIdx), ...agents.slice(removeIdx + 1)],
    removedAgentId,
  };
}

/**
 * Deterministic Phase 4 if/else next-destination planner driven by the active time preset.
 * Probabilities sum to 100% per preset:
 * - Morning Rush: 80% Class, 10% Cafe, 10% Residential College / Gazebo
 * - Midday / Evening: 50% Class, 30% Cafe, 20% Residential College
 * - Night: 10% Class, 20% Cafe, 70% Residential College
 */
function planNextSeededTrip(
  agent: StudentAgent,
  scenario: ScenarioTimeSlot,
): StudentAgent {
  const preset = SCENARIO_PRESETS[scenario];
  let rngState = agent.rngState;

  const rollStep = nextSeededRandom(rngState);
  rngState = rollStep.nextState;
  const rollPct = rollStep.value * 100;

  let nextIntent: DestinationIntent;
  if (rollPct < preset.classPct) {
    nextIntent = 'class';
  } else if (rollPct < preset.classPct + preset.cafePct) {
    nextIntent = 'cafe';
  } else {
    nextIntent = 'residential_gazebo';
  }

  let targetZoneId: string;
  let targetZoneLabel: string;
  let targetNodeId: string;
  let nextActivity: AgentActivityLabel;

  if (nextIntent === 'class') {
    targetZoneId = agent.assignedFaculty;
    targetZoneLabel = ZONE_LABELS[agent.assignedFaculty] ?? agent.assignedFaculty;
    const nodePick = pickSeededZoneNode(
      agent.assignedFaculty,
      rngState,
      agent.currentNodeId,
    );
    rngState = nodePick.nextState;
    targetNodeId = nodePick.nodeId;
    nextActivity = 'Walking to Class';
  } else if (nextIntent === 'cafe') {
    targetZoneId = 'CAFE';
    targetZoneLabel = ZONE_LABELS.CAFE ?? 'Cafe';
    const nodePick = pickSeededZoneNode('CAFE', rngState, agent.currentNodeId);
    rngState = nodePick.nextState;
    targetNodeId = nodePick.nodeId;
    nextActivity = 'Walking to Cafe';
  } else {
    // Morning Rush splits residential_gazebo 50/50 between Campus Gazebo and Residential College
    let chooseGazebo = false;
    if (scenario === 'morning_rush') {
      const splitRoll = nextSeededRandom(rngState);
      rngState = splitRoll.nextState;
      chooseGazebo = splitRoll.value < 0.5;
    }

    if (chooseGazebo) {
      const gPick = nextSeededInt(rngState, 0, CAMPUS_GAZEBO_TARGETS.length - 1);
      rngState = gPick.nextState;
      const chosen = CAMPUS_GAZEBO_TARGETS[gPick.value];
      targetZoneId = chosen.zoneId;
      targetZoneLabel = chosen.label;
      targetNodeId = chosen.nodeId;
      nextActivity = 'Walking to Gazebo';
    } else {
      targetZoneId = agent.originCollege;
      targetZoneLabel = ZONE_LABELS[agent.originCollege] ?? agent.originCollege;
      const nodePick = pickSeededZoneNode(
        agent.originCollege,
        rngState,
        agent.currentNodeId,
      );
      rngState = nodePick.nextState;
      targetNodeId = nodePick.nodeId;
      nextActivity = 'Walking to College';
    }
  }

  // If already standing on targetNodeId, dwell briefly instead of zero-length walk
  if (targetNodeId === agent.currentNodeId) {
    const dwellRoll = nextSeededRange(
      rngState,
      agent.seededDwellMin,
      agent.seededDwellMax,
    );
    rngState = dwellRoll.nextState;
    return {
      ...agent,
      rngState,
      status: 'dwelling',
      isHiddenInBuilding: false,
      destinationIntent: nextIntent,
      targetZoneId,
      targetZoneLabel,
      currentActivity:
        nextIntent === 'cafe'
          ? 'At Cafe'
          : nextIntent === 'class'
            ? 'Waiting at Gazebo'
            : 'At Residential College',
      stateTimer: Math.round(dwellRoll.value * 10) / 10,
      routeLegs: [],
      legIndex: 0,
      legDistance: 0,
    };
  }

  const routeLegs = findPathBetweenNodes(
    agent.currentNodeId,
    targetNodeId,
    agent.pathPreference,
  );
  const firstLeg = routeLegs[0];
  const evalStart = firstLeg
    ? evaluateLegAtDistance(firstLeg, 0)
    : { position: agent.position, headingRad: agent.headingRad };

  return {
    ...agent,
    rngState,
    status: 'walking',
    isHiddenInBuilding: false,
    destinationIntent: nextIntent,
    targetZoneId,
    targetZoneLabel,
    currentActivity: nextActivity,
    routeLegs,
    legIndex: 0,
    legDistance: 0,
    position: evalStart.position,
    headingRad: evalStart.headingRad,
    currentPathType: firstLeg?.pathType ?? 'main',
    stateTimer: 0,
    recentHistory: pushHistory(
      agent.recentHistory,
      `${nextActivity} (${targetZoneLabel})`,
    ),
  };
}

/**
 * Phase 3 & 4: Pure simulation tick advancing locomotion, pre-class gazebo waits,
 * hidden in-class cooldowns, destination dwells, and deterministic if/else transitions.
 */
export function stepMovementSystem(
  agents: StudentAgent[],
  dtSeconds: number,
  activeScenario: ScenarioTimeSlot,
): StudentAgent[] {
  if (dtSeconds <= 0 || agents.length === 0) return agents;

  return agents.map((agent) => {
    // 1. Pre-class brief wait at faculty gazebo -> enter building (hidden during class cooldown)
    if (agent.status === 'waiting_for_class') {
      const remaining = agent.stateTimer - dtSeconds;
      if (remaining > 0) {
        return { ...agent, stateTimer: remaining };
      }

      const nextAttended =
        agent.classesAttended >= agent.numberOfClasses
          ? 1
          : agent.classesAttended + 1;

      return {
        ...agent,
        status: 'in_class',
        isHiddenInBuilding: true,
        currentActivity: 'In Class',
        stateTimer: agent.seededClassDuration,
        classesAttended: nextAttended,
        recentHistory: pushHistory(
          agent.recentHistory,
          `Entered ${agent.assignedFaculty} for Class ${nextAttended}/${agent.numberOfClasses}`,
        ),
      };
    }

    // 2. Hidden inside faculty building during class cooldown -> reappear and roll next trip
    if (agent.status === 'in_class') {
      const remaining = agent.stateTimer - dtSeconds;
      if (remaining > 0) {
        return { ...agent, stateTimer: remaining };
      }

      const reappeared: StudentAgent = {
        ...agent,
        isHiddenInBuilding: false,
        recentHistory: pushHistory(
          agent.recentHistory,
          `Exited ${agent.assignedFaculty} after class`,
        ),
      };
      return planNextSeededTrip(reappeared, activeScenario);
    }

    // 3. Dwelling at Cafe, Residential College, or Waiting Gazebo -> roll next trip
    if (agent.status === 'dwelling') {
      const remaining = agent.stateTimer - dtSeconds;
      if (remaining > 0) {
        return { ...agent, stateTimer: remaining };
      }
      return planNextSeededTrip(agent, activeScenario);
    }

    // 4. Walking smoothly along yellow/green footpath legs
    let legIndex = agent.legIndex;
    let legDistance = agent.legDistance + agent.speed * dtSeconds;
    const legs = agent.routeLegs;

    while (legIndex < legs.length && legDistance >= legs[legIndex].totalLength) {
      legDistance -= legs[legIndex].totalLength;
      legIndex += 1;
    }

    // Arrived at destination node
    if (legIndex >= legs.length) {
      const finalLeg = legs[legs.length - 1];
      const arrivedNodeId = finalLeg?.toNodeId ?? agent.currentNodeId;
      const arrivedNode = CAMPUS_GRAPH.nodes[arrivedNodeId];
      const arrivedPos = arrivedNode
        ? { x: arrivedNode.x, y: arrivedNode.y }
        : agent.position;

      // If destination == Class: briefly wait at faculty waiting gazebo before entering building
      if (agent.destinationIntent === 'class') {
        const waitRoll = nextSeededRange(agent.rngState, 1.6, 2.8);
        return {
          ...agent,
          rngState: waitRoll.nextState,
          status: 'waiting_for_class',
          isHiddenInBuilding: false,
          currentActivity: 'Waiting at Gazebo',
          currentNodeId: arrivedNodeId,
          position: arrivedPos,
          routeLegs: [],
          legIndex: 0,
          legDistance: 0,
          stateTimer: Math.round(waitRoll.value * 10) / 10,
          tripsCompleted: agent.tripsCompleted + 1,
          recentHistory: pushHistory(
            agent.recentHistory,
            `Waiting at ${agent.assignedFaculty} gazebo`,
          ),
        };
      }

      // Otherwise pause for seeded dwell duration at Cafe / Residential College / Gazebo
      const dwellRoll = nextSeededRange(
        agent.rngState,
        agent.seededDwellMin,
        agent.seededDwellMax,
      );
      const dwellActivity: AgentActivityLabel =
        agent.destinationIntent === 'cafe'
          ? 'At Cafe'
          : agent.targetZoneId === 'BOYS_COLLEGE' ||
              agent.targetZoneId === 'GIRLS_COLLEGE'
            ? 'At Residential College'
            : 'Waiting at Gazebo';

      return {
        ...agent,
        rngState: dwellRoll.nextState,
        status: 'dwelling',
        isHiddenInBuilding: false,
        currentActivity: dwellActivity,
        currentNodeId: arrivedNodeId,
        position: arrivedPos,
        routeLegs: [],
        legIndex: 0,
        legDistance: 0,
        stateTimer: Math.round(dwellRoll.value * 10) / 10,
        tripsCompleted: agent.tripsCompleted + 1,
        recentHistory: pushHistory(
          agent.recentHistory,
          `${dwellActivity} (${agent.targetZoneLabel})`,
        ),
      };
    }

    const activeLeg = legs[legIndex];
    const evaluated = evaluateLegAtDistance(activeLeg, legDistance);

    return {
      ...agent,
      legIndex,
      legDistance,
      currentNodeId: activeLeg.fromNodeId,
      position: evaluated.position,
      headingRad: evaluated.headingRad,
      currentPathType: activeLeg.pathType,
    };
  });
}

/**
 * Extracts remaining SVG polyline points for visualizing a selected visible agent's active route.
 */
export function getAgentRemainingRoutePoints(agent: StudentAgent): Point2D[] {
  if (
    agent.isHiddenInBuilding ||
    agent.status !== 'walking' ||
    agent.routeLegs.length === 0
  ) {
    return [];
  }
  const pts: Point2D[] = [agent.position];
  for (let i = agent.legIndex; i < agent.routeLegs.length; i += 1) {
    const leg = agent.routeLegs[i];
    if (i === agent.legIndex) {
      for (let j = 0; j < leg.points.length; j += 1) {
        if (leg.cumulativeDistances[j] > agent.legDistance) {
          pts.push(leg.points[j]);
        }
      }
    } else {
      pts.push(...leg.points.slice(1));
    }
  }
  return pts;
}
