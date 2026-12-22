import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CampusMapCanvas,
  type CameraState,
} from './components/CampusMapCanvas';
import { MapOverlayHUD, type RightCardTab } from './components/MapOverlayHUD';
import { MAP_WORLD_HEIGHT, MAP_WORLD_WIDTH } from './data/campusGraph';
import {
  buildZoneRelocationTarget,
  createInitialDispenserSnapshot,
  relocateDispenserUnit,
  restoreSingleDispenserUnit,
} from './systems/dispenserManager';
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
import {
  DEFAULT_CALCULATOR_PARAMS,
  computePredictionSnapshot,
} from './systems/predictionCalculator';
import { deriveNextSeedString } from './systems/seededRandom';
import type {
  CalculatorParams,
  DispenserSnapTarget,
  DispenserSnapshot,
  FacultyBlockId,
  GatheringSnapshot,
  InspectableEntity,
  ScenarioTimeSlot,
  StudentAgent,
  SuggestedRelocation,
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
  const [showDispensers, setShowDispensers] = useState(true);
  const [leftCardOpen, setLeftCardOpen] = useState(true);
  const [rightCardOpen, setRightCardOpen] = useState(true);
  const [rightCardTab, setRightCardTab] = useState<RightCardTab>('calc');
  const [dispenserZoneFilter, setDispenserZoneFilter] = useState<string>('ALL');
  const [placingDispenserId, setPlacingDispenserId] = useState<string | null>(
    null,
  );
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

  // Phase 7: Decoupled Dispenser Management System state (38 units + live U_z per-zone counts)
  const [dispenserSnapshot, setDispenserSnapshot] = useState<DispenserSnapshot>(
    () => createInitialDispenserSnapshot(),
  );

  // Phase 8: Decoupled Prediction Calculator What-If parameters & live memoized snapshot
  const [calculatorParams, setCalculatorParams] = useState<CalculatorParams>(
    () => ({ ...DEFAULT_CALCULATOR_PARAMS }),
  );
  const calculatorSnapshot = useMemo(
    () =>
      computePredictionSnapshot(
        gatheringSnapshot,
        dispenserSnapshot,
        calculatorParams,
      ),
    [gatheringSnapshot, dispenserSnapshot, calculatorParams],
  );

  const agentCountsByBlock = useMemo(
    () => getAgentCountsByBlock(agents),
    [agents],
  );

  // Escape cancels active dispenser click-to-place mode
  useEffect(() => {
    if (!placingDispenserId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPlacingDispenserId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [placingDispenserId]);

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

  // Phase 7 Dispenser Management handlers
  const handleStartPlaceDispenser = useCallback((unitId: string) => {
    setShowDispensers(true);
    setPlacingDispenserId(unitId);
  }, []);

  const handleCancelPlacement = useCallback(() => {
    setPlacingDispenserId(null);
  }, []);

  const handleRelocateDispenser = useCallback(
    (unitId: string, target: DispenserSnapTarget) => {
      setDispenserSnapshot((prev) =>
        relocateDispenserUnit(prev.units, unitId, target),
      );
      setPlacingDispenserId(null);
      setSelectedEntity({ type: 'dispenser', id: unitId });
    },
    [],
  );

  const handleRestoreDispenserUnit = useCallback((unitId: string) => {
    setDispenserSnapshot((prev) =>
      restoreSingleDispenserUnit(prev.units, unitId),
    );
    setPlacingDispenserId((curr) => (curr === unitId ? null : curr));
  }, []);

  const handleResetAllDispensers = useCallback(() => {
    setDispenserSnapshot(createInitialDispenserSnapshot());
    setPlacingDispenserId(null);
    setDispenserZoneFilter((curr) => (curr === 'RELOCATED' ? 'ALL' : curr));
  }, []);

  // Phase 8: One-click "Try Move" handler from Suggested Moves callout
  const handleTrySuggestedMove = useCallback(
    (suggestion: SuggestedRelocation) => {
      setShowDispensers(true);
      setPlacingDispenserId(null);
      setDispenserSnapshot((prev) => {
        const target = buildZoneRelocationTarget(
          suggestion.toZoneId,
          prev.units,
        );
        if (!target) return prev;
        return relocateDispenserUnit(
          prev.units,
          suggestion.donorUnitId,
          target,
        );
      });
      setSelectedEntity({ type: 'dispenser', id: suggestion.donorUnitId });
    },
    [],
  );

  const handleClickDispenserCluster = useCallback(
    (zoneId: string) => {
      if (!rightCardOpen) {
        setRightCardOpen(true);
        setCamera((prev) => ({
          ...prev,
          x: prev.x + RIGHT_CARD_OPEN_SHIFT_X,
        }));
      }
      setRightCardTab('dispensers');
      setDispenserZoneFilter(zoneId);
      setSelectedEntity({ type: 'building', id: zoneId });
    },
    [rightCardOpen],
  );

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
        showDispensers={showDispensers}
        selectedEntity={selectedEntity}
        onSelectEntity={setSelectedEntity}
        agents={agents}
        agentCountsByBlock={agentCountsByBlock}
        activeRipples={gatheringSnapshot.activeRipples}
        monitoredLocations={MONITORED_LOCATIONS}
        dispenserUnits={dispenserSnapshot.units}
        placingDispenserId={placingDispenserId}
        onRelocateDispenser={handleRelocateDispenser}
        onClickDispenserCluster={handleClickDispenserCluster}
        onAddAgent={handleAddAgent}
        onRemoveAgent={handleRemoveAgent}
      />

      <MapOverlayHUD
        zoomScale={camera.scale}
        showLabels={showLabels}
        onToggleLabels={() => setShowLabels((prev) => !prev)}
        verifyMode={verifyMode}
        onToggleVerifyMode={() => setVerifyMode((prev) => !prev)}
        showDispensers={showDispensers}
        onToggleDispensers={() => setShowDispensers((prev) => !prev)}
        leftCardOpen={leftCardOpen}
        onToggleLeftCard={() => setLeftCardOpen((prev) => !prev)}
        rightCardOpen={rightCardOpen}
        onToggleRightCard={handleToggleRightCard}
        rightCardTab={rightCardTab}
        onChangeRightCardTab={setRightCardTab}
        dispenserZoneFilter={dispenserZoneFilter}
        onChangeDispenserZoneFilter={setDispenserZoneFilter}
        dispenserSnapshot={dispenserSnapshot}
        placingDispenserId={placingDispenserId}
        onStartPlaceDispenser={handleStartPlaceDispenser}
        onCancelPlacement={handleCancelPlacement}
        onRestoreDispenserUnit={handleRestoreDispenserUnit}
        onResetAllDispensers={handleResetAllDispensers}
        calculatorParams={calculatorParams}
        onChangeCalculatorParams={setCalculatorParams}
        calculatorSnapshot={calculatorSnapshot}
        onTrySuggestedMove={handleTrySuggestedMove}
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
