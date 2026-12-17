import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CampusMapCanvas,
  type CameraState,
} from './components/CampusMapCanvas';
import { MapOverlayHUD } from './components/MapOverlayHUD';
import { MAP_WORLD_HEIGHT, MAP_WORLD_WIDTH } from './data/campusGraph';
import {
  GATHERING_CONFIG,
  MONITORED_LOCATIONS,
  createGatheringDetectorState,
  observeGatherings,
} from './systems/gatheringDetector';
import {
  DEFAULT_MASTER_SEED,
  createInitialTestAgents,
  getAgentCountsByBlock,
  rebuildRosterForSeed,
  removeAgentFromBlock,
  spawnAgentForBlock,
  stepMovementSystem,
} from './systems/movementSystem';
import { deriveNextSeedString } from './systems/seededRandom';
import type {
  FacultyBlockId,
  GatheringSnapshot,
  InspectableEntity,
  ScenarioTimeSlot,
  StudentAgent,
} from './types/campus';

/**
 * Gentle leftward camera offset when Card 2 is open on the right, keeping
 * the Cafe, Boys'/Girls' Residential Colleges, and eastern Wait for Friend pins clearly visible.
 */
const RIGHT_CARD_OPEN_SHIFT_X = -112;

const MONITORED_JUNCTION_COUNT = MONITORED_LOCATIONS.filter(
  (loc) => loc.kind === 'junction',
).length;

export default function App() {
  const [showLabels, setShowLabels] = useState(false);
  const [verifyMode, setVerifyMode] = useState(false);
  const [leftCardOpen, setLeftCardOpen] = useState(true);
  const [rightCardOpen, setRightCardOpen] = useState(true);
  const [camera, setCamera] = useState<CameraState>({
    x: RIGHT_CARD_OPEN_SHIFT_X,
    y: 0,
    scale: 1,
  });
  const [selectedEntity, setSelectedEntity] = useState<InspectableEntity | null>(
    null,
  );

  // Phase 4: Deterministic Master Seed & Time Preset state
  const [masterSeed, setMasterSeed] = useState<string>(DEFAULT_MASTER_SEED);
  const [activeScenario, setActiveScenario] =
    useState<ScenarioTimeSlot>('morning_rush');

  // Phase 2, 3, 3.2 & 4 Movement System state
  const initialSpawn = useMemo(
    () => createInitialTestAgents(DEFAULT_MASTER_SEED),
    [],
  );
  const [agents, setAgents] = useState<StudentAgent[]>(initialSpawn.agents);
  const agentsRef = useRef<StudentAgent[]>(initialSpawn.agents);
  const nextAgentIdRef = useRef<number>(initialSpawn.nextIdCounter);
  const [isPlaying, setIsPlaying] = useState(true);
  const [simSpeed, setSimSpeed] = useState<1 | 2>(1);

  // Phase 5: Decoupled Gathering Detector state (strictly separate from Movement)
  const gatheringDetectorRef = useRef(createGatheringDetectorState());
  const [gatheringSnapshot, setGatheringSnapshot] = useState<GatheringSnapshot>(
    () => gatheringDetectorRef.current.snapshot,
  );

  const agentCountsByBlock = useMemo(
    () => getAgentCountsByBlock(agents),
    [agents],
  );

  // Decoupled simulation loop:
  //   1. Movement System steps agent coordinates & routines
  //   2. Gathering Detector observes resulting positions independently
  //   3. Visualisation System reacts to the emitted GatheringSnapshot
  useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    let lastTimestamp = performance.now();

    const tick = (now: number) => {
      const rawDt = (now - lastTimestamp) / 1000;
      lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0, rawDt)) * simSpeed;

      // Step 1: Movement System
      const nextAgents = stepMovementSystem(
        agentsRef.current,
        dt,
        activeScenario,
      );
      agentsRef.current = nextAgents;
      setAgents(nextAgents);

      // Step 2: Gathering Detector (decoupled observer)
      const nextSnapshot = observeGatherings(
        gatheringDetectorRef.current,
        nextAgents,
        dt,
      );
      setGatheringSnapshot(nextSnapshot);

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, simSpeed, activeScenario]);

  const handleToggleRightCard = useCallback(() => {
    setRightCardOpen((wasOpen) => {
      const nextOpen = !wasOpen;
      setCamera((prev) => ({
        ...prev,
        x: prev.x + (nextOpen ? RIGHT_CARD_OPEN_SHIFT_X : -RIGHT_CARD_OPEN_SHIFT_X),
      }));
      return nextOpen;
    });
  }, []);

  const handleApplyMasterSeed = useCallback((nextSeed: string) => {
    const cleaned = nextSeed.trim() || DEFAULT_MASTER_SEED;
    setMasterSeed(cleaned);

    const rebuilt = rebuildRosterForSeed(agentsRef.current, cleaned);
    agentsRef.current = rebuilt.agents;
    nextAgentIdRef.current = rebuilt.nextIdCounter;
    setAgents(rebuilt.agents);

    // Reset Gathering Detector cleanly for reproducible seed runs
    const freshDetector = createGatheringDetectorState();
    gatheringDetectorRef.current = freshDetector;
    setGatheringSnapshot(freshDetector.snapshot);

    setSelectedEntity((current) =>
      current?.type === 'agent' ? null : current,
    );
  }, []);

  const handleCycleMasterSeed = useCallback(() => {
    const nextSeed = deriveNextSeedString(masterSeed);
    handleApplyMasterSeed(nextSeed);
  }, [masterSeed, handleApplyMasterSeed]);

  const handleAddAgent = useCallback(
    (blockId: FacultyBlockId) => {
      const result = spawnAgentForBlock(
        agentsRef.current,
        blockId,
        nextAgentIdRef.current,
        masterSeed,
      );
      agentsRef.current = result.agents;
      nextAgentIdRef.current = result.nextIdCounter;
      setAgents(result.agents);
    },
    [masterSeed],
  );

  const handleRemoveAgent = useCallback((blockId: FacultyBlockId) => {
    const result = removeAgentFromBlock(agentsRef.current, blockId);
    agentsRef.current = result.agents;
    setAgents(result.agents);
    if (result.removedAgentId) {
      setSelectedEntity((current) =>
        current?.type === 'agent' && current.id === result.removedAgentId
          ? null
          : current,
      );
    }
  }, []);

  const zoomAroundCenter = useCallback((factor: number) => {
    const cx = MAP_WORLD_WIDTH / 2;
    const cy = MAP_WORLD_HEIGHT / 2;
    setCamera((prev) => {
      const nextScale = Math.min(2.8, Math.max(0.65, prev.scale * factor));
      if (nextScale === prev.scale) return prev;
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  }, []);

  const handleFocusPoint = useCallback(
    (worldX: number, worldY: number, targetScale = 1.4) => {
      const clampedScale = Math.min(2.8, Math.max(0.85, targetScale));
      // Center focused targets in the unobstructed viewport between open side cards
      const viewportCenterX =
        MAP_WORLD_WIDTH / 2 +
        (leftCardOpen ? 95 : 0) -
        (rightCardOpen ? 95 : 0);
      setCamera({
        scale: clampedScale,
        x: viewportCenterX - worldX * clampedScale,
        y: MAP_WORLD_HEIGHT / 2 - worldY * clampedScale,
      });
    },
    [leftCardOpen, rightCardOpen],
  );

  const handleResetView = useCallback(() => {
    setCamera({
      x: rightCardOpen ? RIGHT_CARD_OPEN_SHIFT_X : 0,
      y: 0,
      scale: 1,
    });
  }, [rightCardOpen]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#09101B]">
      <CampusMapCanvas
        camera={camera}
        onCameraChange={setCamera}
        showLabels={showLabels}
        verifyMode={verifyMode}
        selectedEntity={selectedEntity}
        onSelectEntity={setSelectedEntity}
        agents={agents}
        agentCountsByBlock={agentCountsByBlock}
        activeRipples={gatheringSnapshot.activeRipples}
        monitoredLocations={MONITORED_LOCATIONS}
        onAddAgent={handleAddAgent}
        onRemoveAgent={handleRemoveAgent}
      />

      <MapOverlayHUD
        zoomScale={camera.scale}
        showLabels={showLabels}
        onToggleLabels={() => setShowLabels((prev) => !prev)}
        verifyMode={verifyMode}
        onToggleVerifyMode={() => setVerifyMode((prev) => !prev)}
        leftCardOpen={leftCardOpen}
        onToggleLeftCard={() => setLeftCardOpen((prev) => !prev)}
        rightCardOpen={rightCardOpen}
        onToggleRightCard={handleToggleRightCard}
        selectedEntity={selectedEntity}
        onSelectEntity={setSelectedEntity}
        onFocusPoint={handleFocusPoint}
        onZoomIn={() => zoomAroundCenter(1.22)}
        onZoomOut={() => zoomAroundCenter(0.82)}
        onResetView={handleResetView}
        agents={agents}
        agentCountsByBlock={agentCountsByBlock}
        gatheringSnapshot={gatheringSnapshot}
        monitoredJunctionCount={MONITORED_JUNCTION_COUNT}
        zoneRollingWindowSeconds={GATHERING_CONFIG.zoneEntryRollingWindowSeconds}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((prev) => !prev)}
        simSpeed={simSpeed}
        onChangeSimSpeed={setSimSpeed}
        activeScenario={activeScenario}
        onChangeScenario={setActiveScenario}
        masterSeed={masterSeed}
        onApplyMasterSeed={handleApplyMasterSeed}
        onCycleMasterSeed={handleCycleMasterSeed}
        onAddAgent={handleAddAgent}
        onRemoveAgent={handleRemoveAgent}
      />
    </main>
  );
}
