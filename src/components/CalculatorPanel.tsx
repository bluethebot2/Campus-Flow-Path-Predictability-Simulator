import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Droplets,
  Info,
  Sparkles,
} from 'lucide-react';
import type {
  CalculatorSnapshot,
  SuggestedRelocation,
  ZonePredictionMetrics,
} from '../types/campus';

interface CalculatorPanelProps {
  snapshot: CalculatorSnapshot;
  relocatedCount: number;
  onFocusZone: (zoneId: string) => void;
  onTrySuggestedMove: (suggestion: SuggestedRelocation) => void;
  onResetAllDispensers: () => void;
}

function formatNumber(val: number): string {
  if (!Number.isFinite(val)) return '∞';
  if (val >= 100) return Math.round(val).toString();
  if (val >= 10) return val.toFixed(1);
  return val.toFixed(1);
}

function formatRho(zone: ZonePredictionMetrics): string {
  if (zone.dispenserCount === 0) {
    return zone.estimatedDemand > 0 ? '∞' : '0.00';
  }
  return zone.rho.toFixed(2);
}

function renderStatusMeta(zone: ZonePredictionMetrics): {
  label: string;
  textClass: string;
  barClass: string;
  barPct: number;
  icon: 'alert' | 'watch' | 'smooth' | 'quiet';
} {
  switch (zone.riskStatus) {
    case 'unserved_hotspot':
      return {
        label: 'Unserved Hotspot',
        textClass: 'text-rose-300',
        barClass: 'bg-rose-500',
        barPct: 100,
        icon: 'alert',
      };
    case 'high_queue_risk':
      return {
        label: 'High Queue Risk',
        textClass: 'text-rose-300',
        barClass: 'bg-rose-500',
        barPct: Math.min(100, Math.round(zone.rho * 100)),
        icon: 'alert',
      };
    case 'watch':
      return {
        label: 'Watch',
        textClass: 'text-amber-300',
        barClass: 'bg-amber-400',
        barPct: Math.min(100, Math.round(zone.rho * 100)),
        icon: 'watch',
      };
    case 'unserved_low_demand':
      return {
        label: 'Quiet / Unserved (Low Demand)',
        textClass: 'text-slate-400',
        barClass: 'bg-slate-600',
        barPct: zone.estimatedTraffic > 0 ? Math.min(45, Math.round((zone.estimatedTraffic / 8) * 45)) : 0,
        icon: 'quiet',
      };
    case 'smooth':
    default:
      return {
        label: zone.isQuiet ? 'Smooth · Quiet' : 'Smooth',
        textClass: zone.isQuiet ? 'text-slate-400' : 'text-emerald-300',
        barClass: zone.isQuiet ? 'bg-slate-700' : 'bg-emerald-400',
        barPct: Math.min(100, Math.round(zone.rho * 100)),
        icon: zone.isQuiet ? 'quiet' : 'smooth',
      };
  }
}

export const CalculatorPanel: React.FC<CalculatorPanelProps> = ({
  snapshot,
  relocatedCount,
  onFocusZone,
  onTrySuggestedMove,
  onResetAllDispensers,
}) => {
  const effectivePct = Math.round(snapshot.effectiveRefillRate * 100);
  const campusPct = Math.round(snapshot.campusUtilizationRatio * 100);

  return (
    <div className="space-y-3">
      {/* Scaled Campus Load Summary */}
      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-200">
            Scaled Campus Load
          </h3>
          <span className="font-mono text-[10.5px] text-slate-400 tabular-nums">
            Eff. {effectivePct}% · Cap {snapshot.capPerUnitPerWave}/unit
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-slate-800/75 bg-slate-950/45 px-2.5 py-1.5">
            <div className="text-[10.5px] text-slate-400">Est. Traffic (N)</div>
            <div className="mt-0.5 flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-sm font-semibold text-sky-300">
                {Math.round(snapshot.totalScaledTraffic)}
              </span>
              <span className="text-[10px] text-slate-500">
                ({snapshot.params.scaleMultiplier}x)
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/75 bg-slate-950/45 px-2.5 py-1.5">
            <div className="text-[10.5px] text-slate-400">Est. Demand (D)</div>
            <div className="mt-0.5 flex items-baseline gap-1 font-mono tabular-nums">
              <span className="text-sm font-semibold text-cyan-300">
                {formatNumber(snapshot.totalEstimatedDemand)}
              </span>
              <span className="text-[10px] text-slate-500">
                / {snapshot.totalCampusCapacity} ({campusPct}%)
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="h-px bg-slate-800/75" />

      {/* Suggested Moves (Based on Live Flow) with One-Click Try Move */}
      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
            <h3 className="text-xs font-semibold text-slate-200 truncate">
              Suggested Moves
            </h3>
          </div>
          {relocatedCount > 0 ? (
            <button
              type="button"
              onClick={onResetAllDispensers}
              className="text-[10.5px] text-cyan-300 hover:text-cyan-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              Reset ({relocatedCount})
            </button>
          ) : (
            <span className="text-[10.5px] text-slate-500 whitespace-nowrap">
              Live flow
            </span>
          )}
        </div>

        {snapshot.suggestedMoves.length === 0 ? (
          <div className="rounded-lg border border-slate-800/70 bg-slate-950/35 px-2.5 py-2 text-[11px] text-slate-400 leading-relaxed">
            {snapshot.totalScaledTraffic === 0
              ? 'Observing campus movement — live relocation suggestions will appear as traffic builds.'
              : 'All active zones are currently balanced within smooth capacity.'}
          </div>
        ) : (
          <div className="space-y-1.5">
            {snapshot.suggestedMoves.map((move) => {
              const isAlert =
                move.targetRiskStatus === 'unserved_hotspot' ||
                move.targetRiskStatus === 'high_queue_risk';
              return (
                <div
                  key={move.id}
                  className={`rounded-lg border px-2.5 py-2 space-y-1.5 ${
                    isAlert
                      ? 'border-rose-500/35 bg-rose-500/8'
                      : 'border-amber-400/30 bg-amber-400/8'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 text-[11px]">
                    <span className="flex items-center gap-1 font-mono text-slate-200 truncate">
                      <span className="text-cyan-300 font-semibold">
                        {move.donorUnitId}
                      </span>
                      <ArrowRight className="h-3 w-3 text-slate-500 shrink-0" />
                      <span className="truncate font-sans font-medium text-slate-100">
                        {move.toShortLabel}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onTrySuggestedMove(move)}
                      className="rounded-md border border-cyan-400/45 bg-cyan-400/15 px-2 py-0.5 text-[10.5px] font-medium text-cyan-200 hover:bg-cyan-400/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Try Move
                    </button>
                  </div>
                  <p className="text-[10.5px] leading-snug text-slate-300">
                    {move.reason}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="h-px bg-slate-800/75" />

      {/* Per-Zone Queue Risk List (Sorted Highest Risk & Unserved First) */}
      <section className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-200">
            Zone Queue Risk
          </h3>
          <span className="font-mono text-[10px] text-slate-500 tabular-nums">
            ρ = D / (U × {snapshot.capPerUnitPerWave})
          </span>
        </div>

        <div className="space-y-1.5">
          {snapshot.zones.map((zone) => {
            const meta = renderStatusMeta(zone);
            const delta = zone.dispenserCount - zone.defaultDispenserCount;

            return (
              <button
                key={zone.zoneId}
                type="button"
                onClick={() => onFocusZone(zone.zoneId)}
                className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                  zone.riskStatus === 'unserved_hotspot' ||
                  zone.riskStatus === 'high_queue_risk'
                    ? 'border-rose-500/35 bg-rose-500/8 hover:bg-rose-500/14'
                    : zone.riskStatus === 'watch'
                      ? 'border-amber-400/30 bg-amber-400/8 hover:bg-amber-400/14'
                      : 'border-slate-800/70 bg-slate-950/40 hover:border-slate-700/80 hover:bg-slate-900/55'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-medium text-slate-100 truncate">
                    {zone.zoneName}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-[11px] tabular-nums shrink-0">
                    <Droplets className="h-3 w-3 text-cyan-400/80" />
                    <span className="text-slate-200">{zone.dispenserCount}</span>
                    {delta !== 0 && (
                      <span
                        className={
                          delta > 0 ? 'text-emerald-300' : 'text-amber-300'
                        }
                      >
                        ({delta > 0 ? `+${delta}` : delta})
                      </span>
                    )}
                  </span>
                </div>

                {/* Dual-coded status line (explicit icon + text + tabular rho) */}
                <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px]">
                  <span className={`flex items-center gap-1 font-medium ${meta.textClass} truncate`}>
                    {meta.icon === 'alert' && (
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                    )}
                    {meta.icon === 'watch' && (
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                    )}
                    {meta.icon === 'smooth' && (
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                    )}
                    <span className="truncate">{meta.label}</span>
                  </span>
                  <span className="font-mono text-[10.5px] text-slate-300 tabular-nums shrink-0">
                    ρ {formatRho(zone)}
                  </span>
                </div>

                {/* Slim utilization bar */}
                <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-900">
                  <div
                    style={{ width: `${meta.barPct}%` }}
                    className={`h-full transition-all duration-200 ${meta.barClass}`}
                  />
                </div>

                {/* Clean unboxed metrics line */}
                <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[10px] text-slate-400 tabular-nums">
                  <span>
                    N {Math.round(zone.estimatedTraffic)} · D {formatNumber(zone.estimatedDemand)}
                  </span>
                  <span>
                    {zone.dispenserCount > 0
                      ? `Cap ${zone.serviceCapacity}`
                      : '0 units'}
                  </span>
                </div>

                {zone.isSingleUnitStressed && (
                  <div className="mt-1 text-[10px] text-amber-200/90">
                    Single-unit block — high sensitivity to peak class waves
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Honest Observation-Based Disclaimer */}
      <div className="flex items-start gap-1.5 border-t border-slate-800/75 pt-2.5 text-[10.5px] leading-snug text-slate-400">
        <Info className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
        <span>
          Estimates based on user-defined assumptions, not live CCTV. Capacity
          is modeled per simulated peak wave ({snapshot.capPerUnitPerWave}{' '}
          refills/unit).
        </span>
      </div>
    </div>
  );
};
