import React, { useMemo } from 'react';
import {
  Droplets,
  LocateFixed,
  Move,
  RotateCcw,
  X,
} from 'lucide-react';
import { CAMPUS_BUILDINGS } from '../data/campusGraph';
import type {
  DispenserSnapshot,
  WaterDispenserUnit,
} from '../types/campus';

interface DispenserManagerPanelProps {
  snapshot: DispenserSnapshot;
  zoneFilter: string;
  onChangeZoneFilter: (filter: string) => void;
  selectedDispenserId: string | null;
  placingDispenserId: string | null;
  onSelectDispenser: (unit: WaterDispenserUnit) => void;
  onStartPlaceDispenser: (unitId: string) => void;
  onCancelPlacement: () => void;
  onRestoreUnit: (unitId: string) => void;
  onResetAllDispensers: () => void;
}

/**
 * Compact Phase 7 Dispenser Manager rendered inside Card 2's "Dispensers" tab.
 * Exposes all 38 persistent unit IDs, live U_z zone supply deltas, one-click
 * click-to-place relocation, single-unit restore, and full Reset to Default Layout.
 */
export const DispenserManagerPanel: React.FC<DispenserManagerPanelProps> = ({
  snapshot,
  zoneFilter,
  onChangeZoneFilter,
  selectedDispenserId,
  placingDispenserId,
  onSelectDispenser,
  onStartPlaceDispenser,
  onCancelPlacement,
  onRestoreUnit,
  onResetAllDispensers,
}) => {
  const filteredUnits = useMemo(() => {
    if (zoneFilter === 'ALL') return snapshot.units;
    if (zoneFilter === 'RELOCATED') {
      return snapshot.units.filter((u) => u.isRelocated);
    }
    return snapshot.units.filter((u) => u.currentZoneId === zoneFilter);
  }, [snapshot.units, zoneFilter]);

  // Zones currently holding at least 1 unit OR changed from baseline (live U_z view)
  const zoneSummaryRows = useMemo(() => {
    return CAMPUS_BUILDINGS.map((b) => {
      const current = snapshot.countsByZone[b.id] ?? 0;
      const baseline = snapshot.defaultCountsByZone[b.id] ?? 0;
      return {
        id: b.id,
        shortLabel: b.shortLabel,
        name: b.name,
        current,
        baseline,
        delta: current - baseline,
      };
    }).filter((z) => z.current > 0 || z.baseline > 0);
  }, [snapshot.countsByZone, snapshot.defaultCountsByZone]);

  return (
    <div className="space-y-3">
      {/* Summary Header & Reset to Default Layout */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <span>Water Dispensers</span>
          </div>
          <div className="font-mono text-[11px] tabular-nums text-slate-400">
            <span className="text-cyan-300 font-semibold">
              {snapshot.units.length}
            </span>{' '}
            units
            <span className="text-slate-600 mx-1" aria-hidden="true">
              ·
            </span>
            <span
              className={
                snapshot.relocatedCount > 0
                  ? 'text-emerald-300 font-semibold'
                  : 'text-slate-500'
              }
            >
              {snapshot.relocatedCount} moved
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={snapshot.relocatedCount === 0}
          onClick={onResetAllDispensers}
          className={`flex w-full items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
            snapshot.relocatedCount > 0
              ? 'border-cyan-500/40 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/20 cursor-pointer'
              : 'border-slate-800/75 bg-slate-950/35 text-slate-500 cursor-not-allowed'
          }`}
        >
          <RotateCcw className="h-3 w-3 shrink-0" />
          <span>Reset to Default Layout</span>
        </button>
      </div>

      {/* Live Per-Zone Supply (U_z) Quick Filter */}
      <section className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-[10.5px]">
          <label htmlFor="dispenser-zone-filter" className="font-medium text-slate-300">
            Zone Inventory (U_z)
          </label>
          <span className="text-slate-500">Before vs What-If</span>
        </div>

        <select
          id="dispenser-zone-filter"
          value={zoneFilter}
          onChange={(e) => onChangeZoneFilter(e.target.value)}
          className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400/70 focus:outline-none cursor-pointer"
        >
          <option value="ALL">All Campus Zones ({snapshot.units.length})</option>
          <option value="RELOCATED">
            Relocated Only ({snapshot.relocatedCount})
          </option>
          {CAMPUS_BUILDINGS.map((b) => {
            const count = snapshot.countsByZone[b.id] ?? 0;
            const base = snapshot.defaultCountsByZone[b.id] ?? 0;
            const diff = count - base;
            const diffStr = diff > 0 ? ` (+${diff})` : diff < 0 ? ` (${diff})` : '';
            return (
              <option key={b.id} value={b.id}>
                {b.name} — {count}
                {diffStr}
              </option>
            );
          })}
        </select>

        {/* Compact U_z breakdown grid for instant zone comparison */}
        <div className="grid grid-cols-2 gap-1 pt-0.5">
          {zoneSummaryRows.map((z) => {
            const isActiveFilter = zoneFilter === z.id;
            return (
              <button
                key={`uz-${z.id}`}
                type="button"
                onClick={() =>
                  onChangeZoneFilter(isActiveFilter ? 'ALL' : z.id)
                }
                className={`flex items-center justify-between gap-1 rounded-md border px-2 py-1 text-left text-[10.5px] transition-colors cursor-pointer ${
                  isActiveFilter
                    ? 'border-cyan-400/55 bg-cyan-500/15 text-cyan-100'
                    : 'border-slate-800/70 bg-slate-950/40 text-slate-300 hover:bg-slate-800/50'
                }`}
              >
                <span className="truncate">{z.shortLabel}</span>
                <span className="font-mono tabular-nums shrink-0">
                  <span className={z.current > 0 ? 'text-cyan-300' : 'text-slate-500'}>
                    {z.current}
                  </span>
                  {z.delta !== 0 && (
                    <span
                      className={
                        z.delta > 0
                          ? 'ml-0.5 text-emerald-400'
                          : 'ml-0.5 text-amber-300'
                      }
                    >
                      {z.delta > 0 ? `+${z.delta}` : z.delta}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="h-px bg-slate-800/75" />

      {/* Unit Picker List */}
      <section className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-[10.5px]">
          <span className="font-medium text-slate-300">
            Select Unit to Relocate
          </span>
          <span className="font-mono text-slate-500 tabular-nums">
            {filteredUnits.length} shown
          </span>
        </div>

        {filteredUnits.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-700/70 bg-slate-950/35 px-2.5 py-2 text-[11px] text-slate-400">
            {zoneFilter === 'RELOCATED'
              ? 'All 38 units are in their default baseline zones. Click Move on any unit or drag a droplet pin on the map.'
              : 'No water dispensers currently in this zone. Move any unit here to test a What-If layout.'}
          </div>
        ) : (
          <div className="space-y-1 max-h-56 overflow-y-auto hud-scroll pr-0.5">
            {filteredUnits.map((unit) => {
              const isPlacing = placingDispenserId === unit.id;
              const isSelected = selectedDispenserId === unit.id;

              return (
                <div
                  key={unit.id}
                  className={`rounded-lg border px-2 py-1.5 transition-colors ${
                    isPlacing
                      ? 'border-cyan-400/70 bg-cyan-500/15'
                      : isSelected
                        ? 'border-sky-400/55 bg-sky-500/10'
                        : 'border-slate-800/75 bg-slate-950/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectDispenser(unit)}
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer group"
                      title={`Focus ${unit.id}`}
                    >
                      <Droplets
                        className={`h-3.5 w-3.5 shrink-0 ${
                          unit.isRelocated ? 'text-emerald-400' : 'text-cyan-400'
                        }`}
                      />
                      <span className="font-mono text-xs font-semibold text-slate-100 tabular-nums group-hover:text-cyan-200 transition-colors">
                        {unit.id}
                      </span>
                      {unit.isRelocated && (
                        <>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[10.5px] font-medium text-emerald-300 truncate">
                            Relocated
                          </span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {unit.isRelocated && (
                        <button
                          type="button"
                          onClick={() => onRestoreUnit(unit.id)}
                          title={`Restore ${unit.id} to ${unit.defaultZoneName}`}
                          aria-label={`Restore ${unit.id} to default zone`}
                          className="flex h-6 w-6 items-center justify-center rounded border border-slate-700/80 bg-slate-900/75 text-slate-300 hover:border-slate-500 hover:text-slate-100 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                        </button>
                      )}
                      {isPlacing ? (
                        <button
                          type="button"
                          onClick={onCancelPlacement}
                          className="flex items-center gap-1 rounded border border-cyan-400/60 bg-cyan-400/20 px-1.5 py-0.5 text-[10.5px] font-medium text-cyan-100 hover:bg-cyan-400/30 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <X className="h-2.5 w-2.5" />
                          <span>Cancel</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onStartPlaceDispenser(unit.id)}
                          className="flex items-center gap-1 rounded border border-slate-700/80 bg-slate-900/75 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Move className="h-2.5 w-2.5" />
                          <span>Move</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-0.5 flex items-center justify-between gap-2 text-[10.5px] text-slate-400">
                    <span className="truncate">{unit.locationLabel}</span>
                    {unit.isRelocated ? (
                      <span className="font-mono text-[10px] text-slate-500 shrink-0">
                        was {unit.defaultZoneId === 'BOYS_COLLEGE'
                          ? "Boys'"
                          : unit.defaultZoneId === 'GIRLS_COLLEGE'
                            ? "Girls'"
                            : unit.defaultZoneId}
                      </span>
                    ) : (
                      <LocateFixed className="h-2.5 w-2.5 text-slate-600 shrink-0" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
