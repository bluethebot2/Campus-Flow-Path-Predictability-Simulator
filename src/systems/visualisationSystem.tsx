import React from 'react';
import { AlertTriangle, Flame, LocateFixed, Waves } from 'lucide-react';
import type {
  ActiveGatheringRipple,
  GatheringSnapshot,
  SpotGatheringMetrics,
} from '../types/campus';

/**
 * Phase 6 — Visualisation System Module (strictly decoupled from Movement & Gathering Detector).
 *
 * Renders localized pulsing concentric ripples (gelombang) directly over zones, junctions,
 * and waiting pinpoints where agents accumulate — keeping all walking paths completely clean.
 */

interface GatheringRippleLayerProps {
  activeRipples: ActiveGatheringRipple[];
}

export const GatheringRippleLayer: React.FC<GatheringRippleLayerProps> = ({
  activeRipples,
}) => {
  if (activeRipples.length === 0) return null;

  return (
    <g className="pointer-events-none" aria-label="Active gathering ripples">
      <defs>
        <radialGradient id="ripple-fill-yellow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FACC15" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ripple-fill-red" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.46" />
          <stop offset="55%" stopColor="#EF4444" stopOpacity="0.20" />
          <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
        </radialGradient>
      </defs>

      {activeRipples.map((ripple) => {
        const isRed = ripple.severity === 'red';
        const baseRadius = (isRed ? 34 : 28) * ripple.intensity;
        const strokeColor = isRed ? '#FB7185' : '#FBBF24';
        const ringClass = isRed ? 'ripple-ring-red' : 'ripple-ring-yellow';
        const ringDelays = isRed ? ['0s', '-0.42s', '-0.84s'] : ['0s', '-1.25s'];

        return (
          <g
            key={`ripple-${ripple.locationId}`}
            transform={`translate(${ripple.position.x}, ${ripple.position.y})`}
          >
            {/* Soft localized core radial glow — strictly confined to gathering epicenter */}
            <circle
              r={baseRadius * 1.15}
              fill={isRed ? 'url(#ripple-fill-red)' : 'url(#ripple-fill-yellow)'}
            />

            {/* Pulsing concentric wave rings */}
            {ringDelays.map((delay, idx) => (
              <circle
                key={idx}
                r={baseRadius}
                fill="none"
                stroke={strokeColor}
                strokeWidth={isRed ? 2.1 : 1.7}
                className={ringClass}
                style={{ animationDelay: delay }}
              />
            ))}

            {/* Subtle inner anchor ring */}
            <circle
              r={isRed ? 11.5 : 9.5}
              fill="none"
              stroke={strokeColor}
              strokeWidth={1.2}
              strokeOpacity={isRed ? 0.8 : 0.65}
            />
          </g>
        );
      })}
    </g>
  );
};

interface HotspotRippleListPanelProps {
  snapshot: GatheringSnapshot;
  onFocusHotspot: (spot: {
    locationId: string;
    kind: 'waiting_spot' | 'junction';
    x: number;
    y: number;
  }) => void;
}

/**
 * Live Card 2 Yellow / Red Ripple Hotspot list & observed Pass-Through / Peak Dwell summary.
 */
export const HotspotRippleListPanel: React.FC<HotspotRippleListPanelProps> = ({
  snapshot,
  onFocusHotspot,
}) => {
  const topObservedSpots: SpotGatheringMetrics[] = Object.values(snapshot.spots)
    .filter((s) => s.passThroughCount > 0 || s.peakDwellCount > 0)
    .sort((a, b) => {
      if (b.passThroughCount !== a.passThroughCount) {
        return b.passThroughCount - a.passThroughCount;
      }
      return b.peakDwellCount - a.peakDwellCount;
    })
    .slice(0, 4);

  return (
    <div className="space-y-3">
      {/* Section header with clean unboxed tabular counts */}
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-200">
          Yellow / Red Ripple Hotspots
        </h3>
        <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
          <span className={snapshot.redCount > 0 ? 'text-rose-400 font-semibold' : 'text-slate-500'}>
            {snapshot.redCount} Red
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className={snapshot.yellowCount > 0 ? 'text-amber-300 font-semibold' : 'text-slate-500'}>
            {snapshot.yellowCount} Yellow
          </span>
        </div>
      </div>

      {/* Live Active Ripples */}
      {snapshot.activeRipples.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-700/70 bg-slate-950/40 px-3 py-2.5 text-xs text-slate-400 leading-relaxed flex items-start gap-2">
          <Waves className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" />
          <span>
            Flow is currently smooth across all 18 waiting spots and 8 junctions. Add
            agents via (+) on B1–B6 to observe gathering waves.
          </span>
        </div>
      ) : (
        <div className="space-y-1.5 max-h-48 overflow-y-auto hud-scroll pr-0.5">
          {snapshot.activeRipples.map((ripple) => {
            const isRed = ripple.severity === 'red';
            return (
              <button
                key={ripple.locationId}
                type="button"
                onClick={() =>
                  onFocusHotspot({
                    locationId: ripple.locationId,
                    kind: ripple.kind,
                    x: ripple.position.x,
                    y: ripple.position.y,
                  })
                }
                className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                  isRed
                    ? 'border-rose-500/45 bg-rose-500/10 hover:bg-rose-500/16'
                    : 'border-amber-400/40 bg-amber-400/10 hover:bg-amber-400/16'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isRed ? (
                      <Flame className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                    )}
                    <span className="truncate text-xs font-semibold text-slate-100">
                      {ripple.label}
                    </span>
                  </div>
                  <LocateFixed className="h-3 w-3 text-slate-400 shrink-0" />
                </div>

                <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className={
                      isRed
                        ? 'font-medium text-rose-300'
                        : 'font-medium text-amber-200'
                    }
                  >
                    {isRed ? 'High-Density Bottleneck' : 'Moderate Watch'}
                  </span>
                  <span className="font-mono text-slate-300 tabular-nums">
                    Now {ripple.currentCount}
                    {ripple.currentDwellCount > 0
                      ? ` (${ripple.currentDwellCount} wait)`
                      : ''}
                  </span>
                </div>

                <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[10.5px] text-slate-400 tabular-nums">
                  <span className="truncate">{ripple.zoneName}</span>
                  <span className="shrink-0">
                    Pass {ripple.passThroughCount} · Peak {ripple.peakDwellCount}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Top Observed Spots (Pass-Through & Peak Dwell Ledger) */}
      <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
        <div className="flex items-baseline justify-between text-[11px]">
          <span className="font-medium text-slate-300">Top Observed Spots</span>
          <span className="font-mono text-slate-500 tabular-nums">
            Pass-Through · Peak Dwell
          </span>
        </div>

        {topObservedSpots.length === 0 ? (
          <div className="text-[11px] text-slate-500">
            Waiting for first crossings across monitored spots…
          </div>
        ) : (
          <div className="space-y-1">
            {topObservedSpots.map((spot) => (
              <button
                key={`top-${spot.locationId}`}
                type="button"
                onClick={() =>
                  onFocusHotspot({
                    locationId: spot.locationId,
                    kind: spot.kind,
                    x: spot.position.x,
                    y: spot.position.y,
                  })
                }
                className="flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left text-[11px] text-slate-300 hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <span className="truncate">{spot.label}</span>
                <span className="font-mono text-slate-400 tabular-nums shrink-0">
                  {spot.passThroughCount} · {spot.peakDwellCount}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
