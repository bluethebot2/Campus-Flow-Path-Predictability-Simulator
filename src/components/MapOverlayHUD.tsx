import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Crosshair,
  Droplets,
  Eye,
  EyeOff,
  Info,
  Layers,
  LocateFixed,
  Maximize2,
  Minus,
  Move,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  CAMPUS_BUILDINGS,
  CAMPUS_GRAPH,
  WAITING_SPOTS,
} from '../data/campusGraph';
import { CalculatorPanel } from './CalculatorPanel';
import { DispenserManagerPanel } from './DispenserManagerPanel';
import {
  ELIGIBLE_FACULTY_BLOCKS,
  MAX_AGENTS_PER_BLOCK,
  MAX_TOTAL_AGENTS,
  SCENARIO_PRESETS,
  SCENARIO_PRESET_LIST,
  isEligibleFacultyBlock,
} from '../systems/movementSystem';
import {
  CALCULATOR_CONFIG,
  DEFAULT_CALCULATOR_PARAMS,
} from '../systems/predictionCalculator';
import { HotspotRippleListPanel } from '../systems/visualisationSystem';
import type {
  CalculatorParams,
  CalculatorSnapshot,
  DispenserSnapshot,
  FacultyBlockId,
  GatheringSnapshot,
  InspectableEntity,
  ScenarioTimeSlot,
  StudentAgent,
  SuggestedRelocation,
} from '../types/campus';

export type RightCardTab = 'calc' | 'hotspots' | 'dispensers';

interface MapOverlayHUDProps {
  zoomScale: number;
  showLabels: boolean;
  onToggleLabels: () => void;
  verifyMode: boolean;
  onToggleVerifyMode: () => void;
  showDispensers: boolean;
  onToggleDispensers: () => void;
  leftCardOpen: boolean;
  onToggleLeftCard: () => void;
  rightCardOpen: boolean;
  onToggleRightCard: () => void;
  rightCardTab: RightCardTab;
  onChangeRightCardTab: (tab: RightCardTab) => void;
  dispenserZoneFilter: string;
  onChangeDispenserZoneFilter: (filter: string) => void;
  dispenserSnapshot: DispenserSnapshot;
  placingDispenserId: string | null;
  onStartPlaceDispenser: (unitId: string) => void;
  onCancelPlacement: () => void;
  onRestoreDispenserUnit: (unitId: string) => void;
  onResetAllDispensers: () => void;
  calculatorParams: CalculatorParams;
  onChangeCalculatorParams: (params: CalculatorParams) => void;
  calculatorSnapshot: CalculatorSnapshot;
  onTrySuggestedMove: (suggestion: SuggestedRelocation) => void;
  selectedEntity: InspectableEntity | null;
  onSelectEntity: (entity: InspectableEntity | null) => void;
  onFocusPoint: (x: number, y: number, targetScale?: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  agents: StudentAgent[];
  agentCountsByBlock: Record<FacultyBlockId, number>;
  gatheringSnapshot: GatheringSnapshot;
  monitoredJunctionCount: number;
  zoneRollingWindowSeconds: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  simSpeed: 1 | 2;
  onChangeSimSpeed: (speed: 1 | 2) => void;
  activeScenario: ScenarioTimeSlot;
  onChangeScenario: (scenario: ScenarioTimeSlot) => void;
  masterSeed: string;
  onApplyMasterSeed: (seed: string) => void;
  onCycleMasterSeed: () => void;
  onAddAgent: (blockId: FacultyBlockId) => void;
  onRemoveAgent: (blockId: FacultyBlockId) => void;
}

const FACULTY_DISPLAY_NAMES: Record<FacultyBlockId, string> = {
  B1: 'Blok 1 (B1)',
  B2: 'Blok 2 (B2)',
  B3: 'Blok 3 + Library (B3)',
  B4: 'Blok 4 (B4)',
  B5: 'Blok 5 (B5)',
  B6: 'Blok 6 (B6)',
};

export const MapOverlayHUD: React.FC<MapOverlayHUDProps> = ({
  zoomScale,
  showLabels,
  onToggleLabels,
  verifyMode,
  onToggleVerifyMode,
  showDispensers,
  onToggleDispensers,
  leftCardOpen,
  onToggleLeftCard,
  rightCardOpen,
  onToggleRightCard,
  rightCardTab,
  onChangeRightCardTab,
  dispenserZoneFilter,
  onChangeDispenserZoneFilter,
  dispenserSnapshot,
  placingDispenserId,
  onStartPlaceDispenser,
  onCancelPlacement,
  onRestoreDispenserUnit,
  onResetAllDispensers,
  calculatorParams,
  onChangeCalculatorParams,
  calculatorSnapshot,
  onTrySuggestedMove,
  selectedEntity,
  onSelectEntity,
  onFocusPoint,
  onZoomIn,
  onZoomOut,
  onResetView,
  agents,
  agentCountsByBlock,
  gatheringSnapshot,
  monitoredJunctionCount,
  zoneRollingWindowSeconds,
  isPlaying,
  onTogglePlay,
  simSpeed,
  onChangeSimSpeed,
  activeScenario,
  onChangeScenario,
  masterSeed,
  onApplyMasterSeed,
  onCycleMasterSeed,
  onAddAgent,
  onRemoveAgent,
}) => {
  const [seedDraft, setSeedDraft] = useState(masterSeed);
  const [expandedAgentIds, setExpandedAgentIds] = useState<Record<string, boolean>>({});
  const [legendOpen, setLegendOpen] = useState(true);

  useEffect(() => {
    setSeedDraft(masterSeed);
  }, [masterSeed]);

  const toggleExpandAgent = (agentId: string) => {
    setExpandedAgentIds((prev) => ({ ...prev, [agentId]: !prev[agentId] }));
  };

  const activePreset = SCENARIO_PRESETS[activeScenario];
  const inClassCount = agents.filter((a) => a.isHiddenInBuilding).length;

  const selectedBuilding =
    selectedEntity?.type === 'building'
      ? CAMPUS_BUILDINGS.find((b) => b.id === selectedEntity.id) ?? null
      : null;

  const selectedSpot =
    selectedEntity?.type === 'spot'
      ? WAITING_SPOTS.find((s) => s.id === selectedEntity.id) ?? null
      : null;

  const selectedAgent =
    selectedEntity?.type === 'agent'
      ? agents.find((a) => a.id === selectedEntity.id) ?? null
      : null;

  const selectedDispenser =
    selectedEntity?.type === 'dispenser'
      ? dispenserSnapshot.units.find((u) => u.id === selectedEntity.id) ?? null
      : null;

  const buildingSpots = selectedBuilding
    ? WAITING_SPOTS.filter((s) => s.buildingId === selectedBuilding.id)
    : [];

  const totalGraphNodes = Object.keys(CAMPUS_GRAPH.nodes).length;
  const mainEdgeCount = CAMPUS_GRAPH.edges.filter((e) => e.pathType === 'main').length;
  const shortcutEdgeCount = CAMPUS_GRAPH.edges.filter((e) => e.pathType === 'shortcut').length;

  const topActiveZones = Object.values(gatheringSnapshot.zones)
    .filter((z) => z.totalEntries > 0)
    .sort((a, b) => {
      if (b.recentEntries !== a.recentEntries) {
        return b.recentEntries - a.recentEntries;
      }
      if (b.totalEntries !== a.totalEntries) {
        return b.totalEntries - a.totalEntries;
      }
      return b.peakDwellCount - a.peakDwellCount;
    })
    .slice(0, 4);

  const stepSpot = (direction: -1 | 1) => {
    const currentIndex = selectedSpot ? selectedSpot.index - 1 : -1;
    const nextIdx =
      currentIndex === -1
        ? 0
        : (currentIndex + direction + WAITING_SPOTS.length) % WAITING_SPOTS.length;
    const target = WAITING_SPOTS[nextIdx];
    onSelectEntity({ type: 'spot', id: target.id });
    onFocusPoint(target.position.x, target.position.y, Math.max(zoomScale, 1.35));
  };

  const locateAgent = (agent: StudentAgent) => {
    onSelectEntity({ type: 'agent', id: agent.id });
    if (agent.isHiddenInBuilding) {
      const bldg = CAMPUS_BUILDINGS.find((b) => b.id === agent.assignedFaculty);
      if (bldg) {
        onFocusPoint(bldg.labelAnchor.x, bldg.labelAnchor.y, Math.max(zoomScale, 1.25));
        return;
      }
    }
    onFocusPoint(agent.position.x, agent.position.y, Math.max(zoomScale, 1.25));
  };

  const handleSeedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = seedDraft.trim();
    if (!cleaned) return;
    onApplyMasterSeed(cleaned);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3.5 sm:p-4">
      {/* TOP BAR: Brand, Disclaimer Center, and Compact Map Tools Right */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="hidden xl:flex items-center gap-2.5 hud-glass pointer-events-auto rounded-lg px-3.5 py-2">
          <Compass className="h-4 w-4 text-amber-400 shrink-0" />
          <span className="font-display text-sm font-semibold tracking-tight text-slate-100 whitespace-nowrap">
            Campus Flow
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-xs text-sky-300 tabular-nums whitespace-nowrap">
            {agents.length} Active{inClassCount > 0 ? ` (${inClassCount} in class)` : ''}
          </span>
        </div>

        {/* Required Top Disclaimer Bar */}
        <div
          role="note"
          className="hud-glass pointer-events-auto mx-auto flex items-center gap-2.5 rounded-lg px-4 py-2 text-xs text-slate-300"
        >
          <Info className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          <span className="leading-snug">
            Campus Flow Simulator • Observation-based &lsquo;What-If&rsquo; prototype — No
            live CCTV, sensors, or real-time data.
          </span>
        </div>

        {/* Compact Map View Toggles */}
        <div className="hud-glass pointer-events-auto flex items-center gap-1 rounded-lg p-1 ml-auto xl:ml-0">
          <button
            type="button"
            onClick={onToggleDispensers}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showDispensers
                ? 'bg-cyan-400/15 text-cyan-200'
                : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
            }`}
            title="Show or hide water dispenser markers on the map"
          >
            <Droplets className="h-3.5 w-3.5" />
            <span>Dispensers</span>
          </button>

          <button
            type="button"
            onClick={onToggleLabels}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showLabels
                ? 'bg-amber-400/15 text-amber-200'
                : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
            }`}
            title="Toggle waiting pinpoint and agent labels"
          >
            {showLabels ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" />
            )}
            <span>Pin Labels</span>
          </button>

          <button
            type="button"
            onClick={onToggleVerifyMode}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              verifyMode
                ? 'bg-sky-400/18 text-sky-200'
                : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
            }`}
            title="Toggle #01–#18 verification indices and detection radius rings"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>Verify Layout</span>
          </button>
        </div>
      </div>

      {/* MIDDLE ZONE: Left Collapsible Card 1 & Right Collapsible Card 2 */}
      <div className="relative flex flex-1 items-start justify-between py-3.5 pointer-events-none min-h-0">
        {/* CARD 1 (LEFT): Scenario Presets, Master Seed, Faculty Block Controls & Expandable Agent Profile Library */}
        <aside className="pointer-events-auto flex flex-col max-h-[calc(100vh-14.5rem)]">
          {leftCardOpen ? (
            <div className="hud-glass flex w-[308px] sm:w-[328px] flex-col rounded-xl overflow-hidden max-h-[calc(100vh-14.5rem)]">
              <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <SlidersHorizontal className="h-4 w-4 text-amber-400 shrink-0" />
                  <h2 className="truncate text-sm font-semibold text-slate-100">
                    Scenario &amp; Agent Profiles
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onToggleLeftCard}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-800/80 hover:text-slate-100 transition-colors cursor-pointer"
                  aria-label="Collapse Scenario and Agent Profiles panel"
                  title="Collapse panel"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>

              <div className="hud-scroll flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
                {/* Playback & Speed Row */}
                <section className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onTogglePlay}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isPlaying
                        ? 'bg-sky-500/18 text-sky-200 hover:bg-sky-500/26'
                        : 'bg-amber-400/18 text-amber-200 hover:bg-amber-400/26'
                    }`}
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        <span>Play</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-1 rounded-lg bg-slate-900/80 p-0.5 border border-slate-800/80">
                    {([1, 2] as const).map((speed) => (
                      <button
                        key={speed}
                        type="button"
                        onClick={() => onChangeSimSpeed(speed)}
                        className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                          simSpeed === speed
                            ? 'bg-slate-700/80 text-slate-100'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {speed}x
                      </button>
                    ))}
                  </div>

                  <span className="font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                    {agents.length} / {MAX_TOTAL_AGENTS}
                  </span>
                </section>

                <div className="h-px bg-slate-800/80" />

                {/* Phase 4: Time Preset Selector with 100% Activity Probabilities */}
                <section className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-200">
                      Time Preset
                    </h3>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      100% split
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-950/75 p-1 border border-slate-800/80">
                    {SCENARIO_PRESET_LIST.map((preset) => {
                      const isActive = preset.id === activeScenario;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onChangeScenario(preset.id)}
                          className={`rounded-md px-1.5 py-1.5 text-center text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            isActive
                              ? 'bg-sky-500/20 text-sky-200 shadow-sm'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {preset.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  {/* Balanced 100% proportion bar & tabular breakdown */}
                  <div className="space-y-1.5">
                    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                      <div
                        style={{ width: `${activePreset.classPct}%` }}
                        className="bg-sky-400 transition-all duration-200"
                      />
                      <div
                        style={{ width: `${activePreset.cafePct}%` }}
                        className="bg-rose-400 transition-all duration-200"
                      />
                      <div
                        style={{ width: `${activePreset.residentialPct}%` }}
                        className="bg-amber-400 transition-all duration-200"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                      <span className="text-sky-300">
                        Class {activePreset.classPct}%
                      </span>
                      <span className="text-rose-300">
                        Cafe {activePreset.cafePct}%
                      </span>
                      <span className="text-amber-300">
                        {activePreset.residentialLabel} {activePreset.residentialPct}%
                      </span>
                    </div>
                  </div>
                </section>

                <div className="h-px bg-slate-800/80" />

                {/* Phase 4: Deterministic Master Seed (PRNG) */}
                <section className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label
                      htmlFor="master-seed-input"
                      className="text-xs font-semibold text-slate-200"
                    >
                      Master Seed
                    </label>
                    <span className="text-[11px] text-slate-500">
                      Reproducible PRNG
                    </span>
                  </div>
                  <form onSubmit={handleSeedSubmit} className="flex items-center gap-1.5">
                    <input
                      id="master-seed-input"
                      type="text"
                      value={seedDraft}
                      onChange={(e) => setSeedDraft(e.target.value)}
                      placeholder="CAMPUS-SEED-001"
                      className="min-w-0 flex-1 rounded-lg border border-slate-700/80 bg-slate-950/75 px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-400/70 focus:outline-none tabular-nums"
                    />
                    <button
                      type="submit"
                      title="Apply seed and replay deterministically"
                      className="flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/25 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Apply</span>
                    </button>
                    <button
                      type="button"
                      onClick={onCycleMasterSeed}
                      title="Try another deterministic seed"
                      aria-label="Cycle to another deterministic seed"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/80 text-slate-300 hover:border-slate-500 hover:text-slate-100 transition-colors cursor-pointer shrink-0"
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </section>

                <div className="h-px bg-slate-800/80" />

                {/* Phase 8: What-If Assumptions Sliders */}
                <section className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-200">
                      What-If Assumptions
                    </h3>
                    {calculatorParams.scaleMultiplier !==
                      DEFAULT_CALCULATOR_PARAMS.scaleMultiplier ||
                    Math.abs(
                      calculatorParams.baseRefillRate -
                        DEFAULT_CALCULATOR_PARAMS.baseRefillRate,
                    ) > 0.001 ||
                    Math.abs(
                      calculatorParams.hostelPreFillRate -
                        DEFAULT_CALCULATOR_PARAMS.hostelPreFillRate,
                    ) > 0.001 ? (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeCalculatorParams({
                            ...DEFAULT_CALCULATOR_PARAMS,
                          })
                        }
                        className="text-[11px] text-sky-300 hover:text-sky-200 transition-colors cursor-pointer"
                      >
                        Reset defaults
                      </button>
                    ) : (
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        Eff. {Math.round(calculatorSnapshot.effectiveRefillRate * 100)}%
                      </span>
                    )}
                  </div>

                  {/* Slider 1: Scale Multiplier (M) */}
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-[11px]">
                      <label
                        htmlFor="slider-scale-multiplier"
                        className="text-slate-300"
                      >
                        Scale Multiplier (M)
                      </label>
                      <span className="font-mono font-semibold text-sky-300 tabular-nums">
                        {calculatorParams.scaleMultiplier}x
                      </span>
                    </div>
                    <input
                      id="slider-scale-multiplier"
                      type="range"
                      min={CALCULATOR_CONFIG.sliders.scaleMultiplier.min}
                      max={CALCULATOR_CONFIG.sliders.scaleMultiplier.max}
                      step={CALCULATOR_CONFIG.sliders.scaleMultiplier.step}
                      value={calculatorParams.scaleMultiplier}
                      onChange={(e) =>
                        onChangeCalculatorParams({
                          ...calculatorParams,
                          scaleMultiplier: Number(e.target.value),
                        })
                      }
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-sky-400"
                    />
                  </div>

                  {/* Slider 2: Base Refill Rate */}
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-[11px]">
                      <label
                        htmlFor="slider-base-refill"
                        className="text-slate-300"
                      >
                        Base Refill Rate
                      </label>
                      <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                        {Math.round(calculatorParams.baseRefillRate * 100)}%
                      </span>
                    </div>
                    <input
                      id="slider-base-refill"
                      type="range"
                      min={Math.round(
                        CALCULATOR_CONFIG.sliders.baseRefillRate.min * 100,
                      )}
                      max={Math.round(
                        CALCULATOR_CONFIG.sliders.baseRefillRate.max * 100,
                      )}
                      step={Math.round(
                        CALCULATOR_CONFIG.sliders.baseRefillRate.step * 100,
                      )}
                      value={Math.round(calculatorParams.baseRefillRate * 100)}
                      onChange={(e) =>
                        onChangeCalculatorParams({
                          ...calculatorParams,
                          baseRefillRate: Number(e.target.value) / 100,
                        })
                      }
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
                    />
                  </div>

                  {/* Slider 3: Hostel Pre-Fill Rate */}
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-[11px]">
                      <label
                        htmlFor="slider-hostel-prefill"
                        className="text-slate-300"
                      >
                        Hostel Pre-Fill Rate
                      </label>
                      <span className="font-mono font-semibold text-emerald-300 tabular-nums">
                        {Math.round(calculatorParams.hostelPreFillRate * 100)}%
                      </span>
                    </div>
                    <input
                      id="slider-hostel-prefill"
                      type="range"
                      min={Math.round(
                        CALCULATOR_CONFIG.sliders.hostelPreFillRate.min * 100,
                      )}
                      max={Math.round(
                        CALCULATOR_CONFIG.sliders.hostelPreFillRate.max * 100,
                      )}
                      step={Math.round(
                        CALCULATOR_CONFIG.sliders.hostelPreFillRate.step * 100,
                      )}
                      value={Math.round(calculatorParams.hostelPreFillRate * 100)}
                      onChange={(e) =>
                        onChangeCalculatorParams({
                          ...calculatorParams,
                          hostelPreFillRate: Number(e.target.value) / 100,
                        })
                      }
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-emerald-400"
                    />
                  </div>

                  <div className="flex items-center justify-between text-[10.5px] text-slate-400 font-mono tabular-nums pt-0.5">
                    <span>
                      Eff. Rate:{' '}
                      <span className="text-slate-200">
                        {Math.round(calculatorSnapshot.effectiveRefillRate * 100)}%
                      </span>
                    </span>
                    <span className="text-slate-500">
                      Cap {calculatorSnapshot.capPerUnitPerWave}/unit/wave
                    </span>
                  </div>
                </section>

                <div className="h-px bg-slate-800/80" />

                {/* Phase 3.2: Compact 2-Column Faculty Block Controls (B1–B6 ONLY) */}
                <section className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-200">
                      Faculty Blocks (B1–B6)
                    </h3>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      Max {MAX_AGENTS_PER_BLOCK} / block
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {ELIGIBLE_FACULTY_BLOCKS.map((blockId) => {
                      const count = agentCountsByBlock[blockId] ?? 0;
                      const canRemove = count > 0;
                      const canAdd = count < MAX_AGENTS_PER_BLOCK;
                      return (
                        <div
                          key={blockId}
                          className="flex items-center justify-between gap-1 rounded-lg border border-slate-800/75 bg-slate-950/50 px-2 py-1.5"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onSelectEntity({ type: 'building', id: blockId })
                            }
                            className="font-display text-xs font-semibold text-slate-200 hover:text-sky-300 transition-colors cursor-pointer"
                          >
                            {blockId}
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={!canRemove}
                              onClick={() => onRemoveAgent(blockId)}
                              aria-label={`Remove agent from ${blockId}`}
                              className={`flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                                canRemove
                                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 cursor-pointer'
                                  : 'border-slate-800/50 bg-slate-950/40 text-slate-600 cursor-not-allowed'
                              }`}
                            >
                              <Minus className="h-2.5 w-2.5" />
                            </button>
                            <span
                              className={`w-6 text-center font-mono text-[11px] font-medium tabular-nums ${
                                count > 0 ? 'text-sky-300' : 'text-slate-500'
                              }`}
                            >
                              {count}/{MAX_AGENTS_PER_BLOCK}
                            </span>
                            <button
                              type="button"
                              disabled={!canAdd}
                              onClick={() => onAddAgent(blockId)}
                              aria-label={`Add agent to ${blockId}`}
                              className={`flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                                canAdd
                                  ? 'border-sky-500/40 bg-sky-500/12 text-sky-300 hover:bg-sky-500/22 cursor-pointer'
                                  : 'border-slate-800/50 bg-slate-950/40 text-slate-600 cursor-not-allowed'
                              }`}
                            >
                              <Plus className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <div className="h-px bg-slate-800/80" />

                {/* Phase 4.2: Agent Profile Library (Expandable / Collapsible Mini-Cards) */}
                <section className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-200">
                      Agent Profile Library
                    </h3>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {agents.length} profiles
                    </span>
                  </div>

                  {agents.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-700/70 bg-slate-950/40 px-3 py-2.5 text-xs text-slate-400">
                      No active agents. Click (+) on any faculty block B1–B6 to spawn a
                      seeded student.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {agents.map((agent) => {
                        const isExpanded = Boolean(expandedAgentIds[agent.id]);
                        const isSelected =
                          selectedEntity?.type === 'agent' &&
                          selectedEntity.id === agent.id;
                        const pathLabel =
                          agent.pathPreference === 'shortcut' ? 'Shortcut' : 'Main';
                        const timerText =
                          agent.status !== 'walking' && agent.stateTimer > 0
                            ? ` · ${agent.stateTimer.toFixed(1)}s`
                            : '';

                        return (
                          <div
                            key={agent.id}
                            className={`rounded-lg border transition-colors ${
                              isSelected
                                ? 'border-sky-400/60 bg-sky-500/10'
                                : 'border-slate-800/75 bg-slate-950/50'
                            }`}
                          >
                            {/* Collapsed Header Summary: ID, Faculty, Current Activity, Preferred Path */}
                            <button
                              type="button"
                              onClick={() => toggleExpandAgent(agent.id)}
                              aria-expanded={isExpanded}
                              className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left hover:bg-slate-900/50 transition-colors cursor-pointer rounded-lg"
                            >
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-center gap-1.5 text-xs">
                                  <span className="font-mono font-semibold text-sky-300 tabular-nums">
                                    {agent.id}
                                  </span>
                                  <span className="text-slate-600" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="font-semibold text-slate-100">
                                    {agent.assignedFaculty}
                                  </span>
                                  <span className="text-slate-600" aria-hidden="true">
                                    ·
                                  </span>
                                  <span
                                    className={
                                      agent.pathPreference === 'shortcut'
                                        ? 'text-emerald-400 font-medium'
                                        : 'text-amber-300 font-medium'
                                    }
                                  >
                                    {pathLabel}
                                  </span>
                                </div>
                                <div className="truncate text-[11px] text-slate-400 font-mono tabular-nums">
                                  <span
                                    className={
                                      agent.isHiddenInBuilding
                                        ? 'text-violet-300'
                                        : agent.status === 'walking'
                                          ? 'text-slate-300'
                                          : 'text-teal-300'
                                    }
                                  >
                                    {agent.currentActivity}
                                    {timerText}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0 text-slate-500">
                                <span className="font-mono text-[10px] tabular-nums">
                                  {agent.classesAttended}/{agent.numberOfClasses} cls
                                </span>
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </div>
                            </button>

                            {/* Expanded Full Seeded Routine View */}
                            {isExpanded && (
                              <div className="border-t border-slate-800/75 px-2.5 py-2.5 space-y-2 text-[11px]">
                                <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-slate-300">
                                  <div>
                                    <span className="text-slate-500">Origin: </span>
                                    {agent.originCollege === 'BOYS_COLLEGE'
                                      ? "Boys' College"
                                      : "Girls' College"}
                                  </div>
                                  <div>
                                    <span className="text-slate-500">Classes: </span>
                                    <span className="font-mono tabular-nums">
                                      {agent.classesAttended}/{agent.numberOfClasses}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-slate-500">Pref Path: </span>
                                    <span
                                      className={
                                        agent.pathPreference === 'shortcut'
                                          ? 'text-emerald-300'
                                          : 'text-amber-200'
                                      }
                                    >
                                      {agent.pathPreference === 'shortcut'
                                        ? 'Green Shortcut'
                                        : 'Yellow Main'}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-slate-500">Class Timer: </span>
                                    <span className="font-mono tabular-nums">
                                      {agent.seededClassDuration.toFixed(1)}s
                                    </span>
                                  </div>
                                  <div className="col-span-2">
                                    <span className="text-slate-500">Dwell Range: </span>
                                    <span className="font-mono tabular-nums">
                                      {agent.seededDwellMin.toFixed(1)}s –{' '}
                                      {agent.seededDwellMax.toFixed(1)}s
                                    </span>
                                    <span className="mx-1.5 text-slate-600">·</span>
                                    <span className="text-slate-500">Target: </span>
                                    <span>{agent.targetZoneLabel}</span>
                                  </div>
                                </div>

                                {agent.recentHistory.length > 0 && (
                                  <div className="space-y-0.5 border-t border-slate-800/60 pt-1.5 text-[10.5px] text-slate-400">
                                    <div className="text-slate-500">Routine Log</div>
                                    {agent.recentHistory.slice(0, 3).map((item, idx) => (
                                      <div key={idx} className="truncate">
                                        {idx === 0 ? '→ ' : '· '}
                                        {item}
                                      </div>
                                    ))}
                                  </div>
                                )}

                                <div className="flex items-center justify-between pt-0.5">
                                  <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                                    {agent.isHiddenInBuilding
                                      ? `Inside ${agent.assignedFaculty} (hidden)`
                                      : `Speed ${agent.speed} px/s`}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => locateAgent(agent)}
                                    className="flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/12 px-2 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/22 transition-colors cursor-pointer"
                                  >
                                    <LocateFixed className="h-3 w-3" />
                                    <span>Locate</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onToggleLeftCard}
              className="hud-glass flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-600 transition-colors cursor-pointer"
              title="Expand Scenario and Agent Profiles panel"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400" />
              <span className="whitespace-nowrap">Scenario &amp; Profiles</span>
              <span className="font-mono text-[11px] text-sky-300 tabular-nums">
                ({agents.length})
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            </button>
          )}
        </aside>

        {/* CARD 2 (RIGHT): Slimmer Translucent 3-Tab Panel (Calc | Hotspots | Units) */}
        <aside className="pointer-events-auto flex flex-col max-h-[calc(100vh-14.5rem)] items-end">
          {rightCardOpen ? (
            <div className="hud-glass-translucent flex w-[262px] sm:w-[278px] flex-col rounded-xl overflow-hidden max-h-[calc(100vh-14.5rem)]">
              <div className="border-b border-slate-800/75 px-3.5 py-2.5 shrink-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {rightCardTab === 'calc' ? (
                      <Calculator className="h-4 w-4 text-sky-400 shrink-0" />
                    ) : rightCardTab === 'dispensers' ? (
                      <Droplets className="h-4 w-4 text-cyan-400 shrink-0" />
                    ) : (
                      <TrendingUp className="h-4 w-4 text-emerald-400 shrink-0" />
                    )}
                    <h2 className="truncate text-[13px] font-semibold text-slate-100">
                      {rightCardTab === 'calc'
                        ? 'Queue Calculator'
                        : rightCardTab === 'dispensers'
                          ? 'Dispenser Manager'
                          : 'Flow & Hotspots'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleRightCard}
                    className="rounded-md p-1 text-slate-400 hover:bg-slate-800/80 hover:text-slate-100 transition-colors cursor-pointer shrink-0"
                    aria-label="Collapse right panel"
                    title="Collapse panel"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* Persistent 1-line Live Risk Summary Strip visible across all 3 tabs */}
                <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono tabular-nums">
                  {calculatorSnapshot.unservedHotspotCount > 0 ||
                  calculatorSnapshot.highQueueRiskCount > 0 ||
                  calculatorSnapshot.watchCount > 0 ? (
                    <div className="flex items-center gap-2 truncate">
                      <AlertTriangle
                        className={`h-3 w-3 shrink-0 ${
                          calculatorSnapshot.unservedHotspotCount > 0 ||
                          calculatorSnapshot.highQueueRiskCount > 0
                            ? 'text-rose-400'
                            : 'text-amber-400'
                        }`}
                      />
                      {calculatorSnapshot.highQueueRiskCount > 0 && (
                        <span className="text-rose-300 whitespace-nowrap">
                          High {calculatorSnapshot.highQueueRiskCount}
                        </span>
                      )}
                      {calculatorSnapshot.unservedHotspotCount > 0 && (
                        <span className="text-rose-300 whitespace-nowrap">
                          Unserved {calculatorSnapshot.unservedHotspotCount}
                        </span>
                      )}
                      {calculatorSnapshot.watchCount > 0 && (
                        <span className="text-amber-300 whitespace-nowrap">
                          Watch {calculatorSnapshot.watchCount}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-emerald-300/90 truncate">
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                      <span className="font-sans text-[10.5px] truncate">
                        All active zones smooth
                      </span>
                    </div>
                  )}
                  <span className="text-slate-500 whitespace-nowrap shrink-0">
                    {calculatorParams.scaleMultiplier}x
                  </span>
                </div>
              </div>

              {/* Compact 3-Tab Segmented Switcher: Calc | Hotspots | Units */}
              <div className="px-3.5 pt-2.5 pb-1 shrink-0">
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-800/80 bg-slate-950/65 p-0.5">
                  <button
                    type="button"
                    onClick={() => onChangeRightCardTab('calc')}
                    className={`rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      rightCardTab === 'calc'
                        ? 'bg-sky-500/20 text-sky-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Calc
                    {(calculatorSnapshot.unservedHotspotCount +
                      calculatorSnapshot.highQueueRiskCount >
                      0 ||
                      calculatorSnapshot.watchCount > 0) && (
                      <span
                        className={`ml-1 font-mono text-[10px] tabular-nums ${
                          calculatorSnapshot.unservedHotspotCount +
                            calculatorSnapshot.highQueueRiskCount >
                          0
                            ? 'text-rose-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {calculatorSnapshot.unservedHotspotCount +
                          calculatorSnapshot.highQueueRiskCount +
                          calculatorSnapshot.watchCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onChangeRightCardTab('hotspots')}
                    className={`rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      rightCardTab === 'hotspots'
                        ? 'bg-emerald-500/18 text-emerald-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Hotspots
                    {gatheringSnapshot.activeRipples.length > 0 && (
                      <span
                        className={`ml-1 font-mono text-[10px] tabular-nums ${
                          gatheringSnapshot.redCount > 0
                            ? 'text-rose-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {gatheringSnapshot.activeRipples.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onChangeRightCardTab('dispensers')}
                    className={`rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      rightCardTab === 'dispensers'
                        ? 'bg-cyan-500/18 text-cyan-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Units
                    <span className="ml-1 font-mono text-[10px] tabular-nums text-cyan-300">
                      {dispenserSnapshot.relocatedCount > 0
                        ? `${dispenserSnapshot.relocatedCount}*`
                        : dispenserSnapshot.units.length}
                    </span>
                  </button>
                </div>
              </div>

              <div className="hud-scroll flex-1 overflow-y-auto px-3.5 py-2.5 space-y-3.5">
                {rightCardTab === 'calc' ? (
                  <CalculatorPanel
                    snapshot={calculatorSnapshot}
                    relocatedCount={dispenserSnapshot.relocatedCount}
                    onFocusZone={(zoneId) => {
                      onSelectEntity({ type: 'building', id: zoneId });
                      const bldg = CAMPUS_BUILDINGS.find((b) => b.id === zoneId);
                      if (bldg) {
                        onFocusPoint(
                          bldg.labelAnchor.x,
                          bldg.labelAnchor.y,
                          Math.max(zoomScale, 1.25),
                        );
                      }
                    }}
                    onTrySuggestedMove={onTrySuggestedMove}
                    onResetAllDispensers={onResetAllDispensers}
                  />
                ) : rightCardTab === 'dispensers' ? (
                  <DispenserManagerPanel
                    snapshot={dispenserSnapshot}
                    zoneFilter={dispenserZoneFilter}
                    onChangeZoneFilter={onChangeDispenserZoneFilter}
                    selectedDispenserId={
                      selectedEntity?.type === 'dispenser'
                        ? selectedEntity.id
                        : null
                    }
                    placingDispenserId={placingDispenserId}
                    onSelectDispenser={(unit) => {
                      onSelectEntity({ type: 'dispenser', id: unit.id });
                      onFocusPoint(
                        unit.position.x,
                        unit.position.y,
                        Math.max(zoomScale, 1.3),
                      );
                    }}
                    onStartPlaceDispenser={onStartPlaceDispenser}
                    onCancelPlacement={onCancelPlacement}
                    onRestoreUnit={onRestoreDispenserUnit}
                    onResetAllDispensers={onResetAllDispensers}
                  />
                ) : (
                  <>
                    {/* Observed Zone-Level Inputs feeding Phase 8 Prediction Calculator */}
                    <section className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-xs font-semibold text-slate-200">
                          Observed Flow Inputs
                        </h3>
                        <span className="font-mono text-[10.5px] text-slate-500 tabular-nums">
                          {zoneRollingWindowSeconds}s window
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg border border-slate-800/75 bg-slate-950/45 px-2.5 py-1.5">
                          <div className="text-[10.5px] text-slate-400">Zone Entries</div>
                          <div className="mt-0.5 flex items-baseline gap-1.5 font-mono tabular-nums">
                            <span className="text-sm font-semibold text-sky-300">
                              {gatheringSnapshot.totalPassThroughs}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              ({gatheringSnapshot.totalZoneRecentEntries}/{zoneRollingWindowSeconds}s)
                            </span>
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-800/75 bg-slate-950/45 px-2.5 py-1.5">
                          <div className="text-[10.5px] text-slate-400">Peak Dwell</div>
                          <div className="mt-0.5 font-mono text-sm font-semibold text-amber-300 tabular-nums">
                            {gatheringSnapshot.maxPeakDwell}
                          </div>
                        </div>
                      </div>

                      {/* Compact Top Active Zones (unique zone entries: recent / total) */}
                      <div className="space-y-1 pt-0.5">
                        <div className="flex items-baseline justify-between text-[10.5px]">
                          <span className="font-medium text-slate-300">Top Active Zones</span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {zoneRollingWindowSeconds}s · Total
                          </span>
                        </div>
                        {topActiveZones.length === 0 ? (
                          <div className="text-[10.5px] text-slate-500">
                            Observing unique campus zone entries…
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            {topActiveZones.map((zone) => {
                              const bldg = CAMPUS_BUILDINGS.find(
                                (b) => b.id === zone.zoneId,
                              );
                              return (
                                <button
                                  key={`zone-${zone.zoneId}`}
                                  type="button"
                                  onClick={() => {
                                    onSelectEntity({ type: 'building', id: zone.zoneId });
                                    if (bldg) {
                                      onFocusPoint(
                                        bldg.labelAnchor.x,
                                        bldg.labelAnchor.y,
                                        Math.max(zoomScale, 1.25),
                                      );
                                    }
                                  }}
                                  className="flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left text-[11px] text-slate-300 hover:bg-slate-800/55 transition-colors cursor-pointer"
                                >
                                  <span className="truncate">{zone.zoneName}</span>
                                  <span className="font-mono text-slate-400 tabular-nums shrink-0">
                                    <span className="text-sky-300">{zone.recentEntries}</span>
                                    <span className="text-slate-600"> · </span>
                                    {zone.totalEntries}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </section>

                    <div className="h-px bg-slate-800/75" />

                    {/* Phase 5–6 Live Yellow / Red Ripple Hotspot List */}
                    <section>
                      <HotspotRippleListPanel
                        snapshot={gatheringSnapshot}
                        monitoredJunctionCount={monitoredJunctionCount}
                        onFocusHotspot={({ locationId, kind, x, y }) => {
                          if (kind === 'waiting_spot') {
                            onSelectEntity({ type: 'spot', id: locationId });
                          }
                          onFocusPoint(x, y, Math.max(zoomScale, 1.35));
                        }}
                      />
                    </section>

                    <div className="flex items-center justify-between border-t border-slate-800/75 pt-2 text-[10.5px] text-slate-500">
                      <span>Active Seed</span>
                      <span className="font-mono text-slate-400 tabular-nums truncate max-w-[130px]">
                        {masterSeed}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onToggleRightCard}
              className="hud-glass-translucent flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-600 transition-colors cursor-pointer"
              title="Expand Calculator, Hotspots, and Units panel"
            >
              <ChevronLeft className="h-3.5 w-3.5 text-slate-400" />
              <Calculator className="h-3.5 w-3.5 text-sky-400" />
              <span className="whitespace-nowrap">Calc &amp; Units</span>
              {calculatorSnapshot.unservedHotspotCount +
                calculatorSnapshot.highQueueRiskCount >
              0 ? (
                <span className="font-mono text-[11px] tabular-nums text-rose-400">
                  (
                  {calculatorSnapshot.unservedHotspotCount +
                    calculatorSnapshot.highQueueRiskCount}
                  )
                </span>
              ) : calculatorSnapshot.watchCount > 0 ? (
                <span className="font-mono text-[11px] tabular-nums text-amber-300">
                  ({calculatorSnapshot.watchCount})
                </span>
              ) : null}
            </button>
          )}
        </aside>
      </div>

      {/* BOTTOM ROW: Bottom-Left Legend, Bottom-Center Inspector / Verify Audit, Bottom-Right Zoom */}
      <div className="flex items-end justify-between gap-3">
        {/* BOTTOM-LEFT MAP LEGEND (Click to minimize / expand) */}
        {legendOpen ? (
          <div
            role="button"
            tabIndex={0}
            onClick={() => setLegendOpen(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setLegendOpen(false);
              }
            }}
            aria-expanded={true}
            title="Click to minimize Map Legend"
            className="hud-glass pointer-events-auto rounded-xl px-3.5 py-3 min-w-[214px] text-left hover:border-slate-600/80 transition-colors cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-slate-400" />
                <span className="font-display text-xs font-semibold text-slate-200">
                  Map Legend
                </span>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </div>
            <ul className="space-y-1.5 text-xs text-slate-300">
              <li className="flex items-center gap-2.5">
                <span className="inline-block h-[3px] w-5 rounded-full bg-[#FDE047] shadow-[0_0_8px_rgba(250,204,21,0.75)] shrink-0" />
                <span>Main Footpath</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="inline-block h-[3px] w-5 rounded-full bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.75)] shrink-0" />
                <span>Shortcut Footpath</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="inline-flex h-3.5 w-5 items-center justify-center shrink-0">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#38BDF8] ring-2 ring-sky-400/35" />
                </span>
                <span>Moving Agent</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="inline-flex h-3.5 w-5 items-center justify-center shrink-0">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B] ring-2 ring-amber-400/30" />
                </span>
                <span>Waiting Gazebo</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="inline-flex h-3.5 w-5 items-center justify-center shrink-0">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F43F5E] ring-2 ring-rose-400/35" />
                </span>
                <span>Common Wait for Friend</span>
              </li>
              {showDispensers && (
                <li className="flex items-center gap-2.5">
                  <span className="inline-flex h-3.5 w-5 items-center justify-center shrink-0">
                    <Droplets className="h-3.5 w-3.5 text-cyan-400" />
                  </span>
                  <span>Water Dispenser (38)</span>
                </li>
              )}
              <li className="flex items-center gap-2.5 pt-1 border-t border-slate-800/80">
                <span className="inline-flex h-3.5 w-5 items-center justify-center shrink-0">
                  <span className="h-3 w-3 rounded-full border border-amber-400 bg-amber-400/20" />
                </span>
                <span>Moderate Ripple (Watch)</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="inline-flex h-3.5 w-5 items-center justify-center shrink-0">
                  <span className="h-3 w-3 rounded-full border border-rose-400 bg-rose-500/25" />
                </span>
                <span>Bottleneck Ripple (High)</span>
              </li>
              {verifyMode && (
                <>
                  <li className="flex items-center gap-2.5 pt-1 border-t border-slate-800/80 text-sky-300">
                    <span className="inline-flex h-3.5 w-5 items-center justify-center shrink-0">
                      <span className="h-2 w-2 rounded-full bg-sky-400" />
                    </span>
                    <span>Graph Junction Node</span>
                  </li>
                  <li className="flex items-center gap-2.5 text-slate-300">
                    <span className="inline-flex h-3.5 w-5 items-center justify-center shrink-0">
                      <span className="h-3 w-3 rounded-full border border-dashed border-amber-300/80" />
                    </span>
                    <span>Detection Radius Ring</span>
                  </li>
                </>
              )}
            </ul>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setLegendOpen(true)}
            aria-expanded="false"
            title="Click to expand Map Legend"
            className="hud-glass pointer-events-auto flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-600 transition-colors cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="whitespace-nowrap">Map Legend</span>
            <ChevronUp className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          </button>
        )}

        {/* BOTTOM-CENTER: Placement Mode Banner OR Contextual Inspector (Dispenser / Agent / Spot / Building) */}
        <div className="pointer-events-auto mx-auto hidden md:block max-w-[520px] flex-1">
          {placingDispenserId && (
            <div className="hud-glass flex items-center justify-between gap-3 rounded-xl border-cyan-400/50 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <Droplets className="h-4 w-4 text-cyan-300 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-cyan-100">
                    Relocating{' '}
                    <span className="font-mono text-cyan-300">
                      {placingDispenserId}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">
                    Click any building, Cafe, Mosque, footpath, or waiting gazebo · Esc to cancel
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onCancelPlacement}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
            </div>
          )}

          {!placingDispenserId && selectedDispenser && (
            <div className="hud-glass rounded-xl px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                      {selectedDispenser.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        selectedDispenser.isRelocated
                          ? 'font-medium text-emerald-300'
                          : 'text-slate-300'
                      }
                    >
                      {selectedDispenser.isRelocated
                        ? 'Relocated (What-If)'
                        : 'Default Baseline'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {selectedDispenser.placementKind === 'waiting_spot'
                        ? 'Waiting Spot'
                        : selectedDispenser.placementKind === 'footpath_corridor'
                          ? 'Footpath Corridor'
                          : 'Zone Interior'}
                    </span>
                  </div>
                  <h3 className="mt-0.5 text-sm font-semibold text-slate-100 truncate">
                    {selectedDispenser.locationLabel}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-300">
                    <span>Assigned Zone: {selectedDispenser.currentZoneName}</span>
                    {selectedDispenser.isRelocated && (
                      <span className="text-slate-400">
                        Default: {selectedDispenser.defaultZoneName}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onStartPlaceDispenser(selectedDispenser.id)}
                      className="flex items-center gap-1.5 rounded-md border border-cyan-500/45 bg-cyan-500/15 px-2.5 py-1 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 transition-colors cursor-pointer"
                    >
                      <Move className="h-3 w-3" />
                      <span>Relocate Unit</span>
                    </button>
                    {selectedDispenser.isRelocated && (
                      <button
                        type="button"
                        onClick={() => onRestoreDispenserUnit(selectedDispenser.id)}
                        className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Restore Baseline</span>
                      </button>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectEntity(null)}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer shrink-0"
                  title="Close inspector"
                  aria-label="Close inspector"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {!placingDispenserId && selectedAgent && (
            <div className="hud-glass rounded-xl px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono font-semibold text-sky-300 tabular-nums">
                      {selectedAgent.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        selectedAgent.isHiddenInBuilding
                          ? 'text-violet-300 font-medium'
                          : 'text-slate-200'
                      }
                    >
                      {selectedAgent.currentActivity}
                      {selectedAgent.status !== 'walking' && selectedAgent.stateTimer > 0
                        ? ` (${selectedAgent.stateTimer.toFixed(1)}s)`
                        : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        selectedAgent.pathPreference === 'shortcut'
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                      }
                    >
                      Prefers{' '}
                      {selectedAgent.pathPreference === 'shortcut'
                        ? 'Shortcut Green'
                        : 'Main Yellow'}
                    </span>
                  </div>
                  <h3 className="mt-0.5 text-sm font-semibold text-slate-100 truncate">
                    {FACULTY_DISPLAY_NAMES[selectedAgent.assignedFaculty]} ·{' '}
                    {selectedAgent.classesAttended}/{selectedAgent.numberOfClasses} Classes
                  </h3>
                  <div className="mt-1 text-xs text-slate-300">
                    Origin:{' '}
                    {selectedAgent.originCollege === 'BOYS_COLLEGE'
                      ? "Boys' Residential College"
                      : "Girls' Residential College"}{' '}
                    ·{' '}
                    {selectedAgent.isHiddenInBuilding
                      ? `Inside ${selectedAgent.assignedFaculty} during class cooldown`
                      : `Target: ${selectedAgent.targetZoneLabel}`}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-400 tabular-nums">
                    <span>
                      dwell: {selectedAgent.seededDwellMin.toFixed(1)}–
                      {selectedAgent.seededDwellMax.toFixed(1)}s
                    </span>
                    <span>class: {selectedAgent.seededClassDuration.toFixed(1)}s</span>
                    <span>trips: {selectedAgent.tripsCompleted}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectEntity(null)}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer shrink-0"
                  title="Close inspector"
                  aria-label="Close inspector"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {!placingDispenserId && selectedSpot && (
            <div className="hud-glass rounded-xl px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono font-semibold text-amber-300 tabular-nums">
                      #{String(selectedSpot.index).padStart(2, '0')} / 18
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {selectedSpot.spotType === 'common_wait_for_friend'
                        ? 'Common Wait for Friend'
                        : selectedSpot.spotType === 'waiting_gazebo_large'
                          ? 'Central Waiting Hub'
                          : 'Waiting Gazebo'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedSpot.inBuilding ? 'Inside Building' : 'Outdoor'}</span>
                  </div>
                  <h3 className="mt-0.5 text-sm font-semibold text-slate-100 truncate">
                    {selectedSpot.label} — {selectedSpot.zone}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {selectedSpot.locationDescription}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-400 tabular-nums">
                    <span>id: {selectedSpot.id}</span>
                    <span>
                      pass-through:{' '}
                      {gatheringSnapshot.spots[selectedSpot.id]?.passThroughCount ?? 0}
                    </span>
                    <span>
                      peak dwell:{' '}
                      {gatheringSnapshot.spots[selectedSpot.id]?.peakDwellCount ?? 0}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => stepSpot(-1)}
                    className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer"
                    title="Previous waiting pinpoint"
                    aria-label="Previous waiting pinpoint"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepSpot(1)}
                    className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer"
                    title="Next waiting pinpoint"
                    aria-label="Next waiting pinpoint"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectEntity(null)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer"
                    title="Close inspector"
                    aria-label="Close inspector"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {!placingDispenserId && selectedBuilding && (
            <div className="hud-glass rounded-xl px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{selectedBuilding.activityArea}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{selectedBuilding.category} Zone</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {buildingSpots.length} waiting pin
                      {buildingSpots.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <h3 className="mt-0.5 text-sm font-semibold text-slate-100">
                    {selectedBuilding.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {selectedBuilding.description}
                  </p>
                  {(() => {
                    const zoneStats = gatheringSnapshot.zones[selectedBuilding.id];
                    const zoneDispensers =
                      dispenserSnapshot.countsByZone[selectedBuilding.id] ?? 0;
                    const baselineDispensers =
                      dispenserSnapshot.defaultCountsByZone[selectedBuilding.id] ?? 0;
                    const delta = zoneDispensers - baselineDispensers;
                    return (
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                        {zoneStats && (
                          <>
                            <span>
                              entries:{' '}
                              <span className="text-sky-300">{zoneStats.totalEntries}</span>
                            </span>
                            <span>
                              recent ({zoneRollingWindowSeconds}s):{' '}
                              <span className="text-slate-200">
                                {zoneStats.recentEntries}
                              </span>
                            </span>
                            <span>peak dwell: {zoneStats.peakDwellCount}</span>
                          </>
                        )}
                        <span>
                          U_z:{' '}
                          <span className="text-cyan-300">{zoneDispensers}</span>
                          {delta !== 0 && (
                            <span
                              className={
                                delta > 0
                                  ? 'ml-1 text-emerald-400'
                                  : 'ml-1 text-amber-300'
                              }
                            >
                              ({delta > 0 ? `+${delta}` : delta})
                            </span>
                          )}
                        </span>
                      </div>
                    );
                  })()}

                  {/* Phase 3.2: Inline (+)/(−) controls ONLY for eligible faculty blocks B1–B6 */}
                  {isEligibleFacultyBlock(selectedBuilding.id) && (() => {
                    const facultyId = selectedBuilding.id;
                    const blockCount = agentCountsByBlock[facultyId] ?? 0;
                    const inClassHere = agents.filter(
                      (a) => a.assignedFaculty === facultyId && a.isHiddenInBuilding,
                    ).length;
                    return (
                      <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-slate-800/80 bg-slate-950/55 px-3 py-1.5">
                        <span className="text-xs text-slate-300">
                          Assigned Agents
                          {inClassHere > 0 ? (
                            <span className="ml-1.5 font-mono text-[11px] text-violet-300 tabular-nums">
                              ({inClassHere} in class)
                            </span>
                          ) : null}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={blockCount <= 0}
                            onClick={() => onRemoveAgent(facultyId)}
                            className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            aria-label={`Remove agent from ${facultyId}`}
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="font-mono text-xs font-semibold text-sky-300 tabular-nums">
                            {blockCount} / {MAX_AGENTS_PER_BLOCK}
                          </span>
                          <button
                            type="button"
                            disabled={blockCount >= MAX_AGENTS_PER_BLOCK}
                            onClick={() => onAddAgent(facultyId)}
                            className="flex h-6 w-6 items-center justify-center rounded-md border border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            aria-label={`Add agent to ${facultyId}`}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {buildingSpots.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {buildingSpots.map((spot) => (
                        <button
                          key={spot.id}
                          type="button"
                          onClick={() => {
                            onSelectEntity({ type: 'spot', id: spot.id });
                            onFocusPoint(
                              spot.position.x,
                              spot.position.y,
                              Math.max(zoomScale, 1.35),
                            );
                          }}
                          className="rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-200 hover:bg-amber-400/20 transition-colors cursor-pointer"
                        >
                          #{String(spot.index).padStart(2, '0')} {spot.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectEntity(null)}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer shrink-0"
                  title="Close inspector"
                  aria-label="Close inspector"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {!placingDispenserId &&
            !selectedDispenser &&
            !selectedAgent &&
            !selectedSpot &&
            !selectedBuilding &&
            verifyMode && (
            <div className="hud-glass flex items-center justify-between gap-4 rounded-xl px-4 py-2.5 text-xs">
              <div className="space-y-0.5">
                <div className="font-semibold text-sky-200">
                  Layout Verification Overlay Active
                </div>
                <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {CAMPUS_BUILDINGS.length} Zones · {WAITING_SPOTS.length} Pins +{' '}
                  {monitoredJunctionCount} Junctions · {totalGraphNodes} Nodes ·{' '}
                  {mainEdgeCount} Main / {shortcutEdgeCount} Shortcut
                </div>
              </div>
              <button
                type="button"
                onClick={() => stepSpot(1)}
                className="rounded-lg bg-sky-400/15 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-400/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Audit Pin #01 →
              </button>
            </div>
          )}
        </div>

        {/* BOTTOM-RIGHT ZOOM & FIT CONTROLS */}
        <div className="hud-glass pointer-events-auto flex flex-col items-center rounded-xl p-1 gap-1">
          <button
            type="button"
            onClick={onZoomIn}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:bg-slate-800/80 transition-colors cursor-pointer"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <Plus className="h-4 w-4" />
          </button>
          <div className="px-1 font-mono text-[10px] text-slate-400 tabular-nums select-none">
            {Math.round(zoomScale * 100)}%
          </div>
          <button
            type="button"
            onClick={onZoomOut}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:bg-slate-800/80 transition-colors cursor-pointer"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <Minus className="h-4 w-4" />
          </button>
          <div className="my-0.5 h-px w-5 bg-slate-800" />
          <button
            type="button"
            onClick={onResetView}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800/80 hover:text-slate-100 transition-colors cursor-pointer"
            title="Reset map fit"
            aria-label="Reset map fit"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
