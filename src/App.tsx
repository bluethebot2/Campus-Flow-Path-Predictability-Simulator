import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CampusMapCanvas,
  type CameraState,
} from './components/CampusMapCanvas';
import { MapOverlayHUD } from './components/MapOverlayHUD';
import { MAP_WORLD_HEIGHT, MAP_WORLD_WIDTH } from './data/campusGraph';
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
  InspectableEntity,
  ScenarioTimeSlot,
  StudentAgent,
} from './types/campus';

const DEFAULT_CAMERA: CameraState = {
  x: 0,
  y: 0,
  scale: 1,
};

export default function App() {
  const [camera, setCamera] = useState<CameraState>(DEFAULT_CAMERA);
  const [showLabels, setShowLabels] = useState(false);
  const [verifyMode, setVerifyMode] = useState(false);
  const [leftCardOpen, setLeftCardOpen] = useState(true);
  const [rightCardOpen, setRightCardOpen] = useState(true);
  const [selectedEntity, setSelectedEntity] = useState<InspectableEntity | null>(
    null,
  );

  // Phase 4: Deterministic Master Seed & Time Preset state
  const [masterSeed, setMasterSeed] = useState<string>(DEFAULT_MASTER_SEED);
  const [activeScenario, setActiveScenario] =
    useState<ScenarioTimeSlot>('morning_rush');

  // Phase 2, 3, 3.2 & 4 Movement & Seeded Behaviour state
  const initialSpawn = useMemo(
    () => createInitialTestAgents(DEFAULT_MASTER_SEED),
    [],
  );
  const [agents, setAgents] = useState<StudentAgent[]>(initialSpawn.agents);
  const nextAgentIdRef = useRef<number>(initialSpawn.nextIdCounter);
  const [isPlaying, setIsPlaying] = useState(true);
  const [simSpeed, setSimSpeed] = useState<1 | 2>(1);

  const agentCountsByBlock = useMemo(
    () => getAgentCountsByBlock(agents),
    [agents],
  );

  // Continuous Movement & Routine Loop driven by activeScenario
  useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    let lastTimestamp = performance.now();

    const tick = (now: number) => {
      const rawDt = (now - lastTimestamp) / 1000;
      lastTimestamp = now;
      const clampedDt = Math.min(0.05, Math.max(0, rawDt));
      setAgents((prev) =>
        stepMovementSystem(prev, clampedDt * simSpeed, activeScenario),
      );
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, simSpeed, activeScenario]);

  const handleApplyMasterSeed = useCallback((nextSeed: string) => {
    const cleaned = nextSeed.trim() || DEFAULT_MASTER_SEED;
    setMasterSeed(cleaned);
    setAgents((prev) => {
      const rebuilt = rebuildRosterForSeed(prev, cleaned);
      nextAgentIdRef.current = rebuilt.nextIdCounter;
      return rebuilt.agents;
    });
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
      setAgents((prev) => {
        const result = spawnAgentForBlock(
          prev,
          blockId,
          nextAgentIdRef.current,
          masterSeed,
        );
        nextAgentIdRef.current = result.nextIdCounter;
        return result.agents;
      });
    },
    [masterSeed],
  );

  const handleRemoveAgent = useCallback((blockId: FacultyBlockId) => {
    setAgents((prev) => {
      const result = removeAgentFromBlock(prev, blockId);
      if (result.removedAgentId) {
        setSelectedEntity((current) =>
          current?.type === 'agent' && current.id === result.removedAgentId
            ? null
            : current,
        );
      }
      return result.agents;
    });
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
      setCamera({
        scale: clampedScale,
        x: MAP_WORLD_WIDTH / 2 - worldX * clampedScale,
        y: MAP_WORLD_HEIGHT / 2 - worldY * clampedScale,
      });
    },
    [],
  );

  const handleResetView = useCallback(() => {
    setCamera(DEFAULT_CAMERA);
  }, []);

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
        onToggleRightCard={() => setRightCardOpen((prev) => !prev)}
        selectedEntity={selectedEntity}
        onSelectEntity={setSelectedEntity}
        onFocusPoint={handleFocusPoint}
        onZoomIn={() => zoomAroundCenter(1.22)}
        onZoomOut={() => zoomAroundCenter(0.82)}
        onResetView={handleResetView}
        agents={agents}
        agentCountsByBlock={agentCountsByBlock}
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
