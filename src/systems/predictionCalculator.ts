import { CAMPUS_BUILDINGS } from '../data/campusGraph';
import type {
  CalculatorParams,
  CalculatorSnapshot,
  DispenserSnapshot,
  GatheringSnapshot,
  SuggestedRelocation,
  WaterDispenserUnit,
  ZonePredictionMetrics,
  ZoneQueueRiskStatus,
} from '../types/campus';

/**
 * Phase 8 — Prediction Calculator Engine (strictly decoupled from Movement,
 * Gathering Detector, Visualisation System, and Dispenser Manager).
 *
 * All tunable service capacity, risk thresholds, donor safety margins,
 * and What-If slider defaults live in CALCULATOR_CONFIG below.
 */
export const CALCULATOR_CONFIG = {
  /** Refill service capacity per dispenser unit per simulated peak wave (Cap_unit). */
  capPerUnitPerWave: 15,
  /** Utilization ratio threshold for Watch (Yellow). */
  watchThresholdRho: 0.7,
  /** Utilization ratio threshold for High Queue Risk (Red). */
  highRiskThresholdRho: 1.0,
  /** Scaled traffic threshold (N_z) above which a 0-unit zone triggers Unserved Hotspot. */
  unservedTrafficThreshold: 8,
  /** Maximum post-donation rho allowed for a zone to safely donate a dispenser. */
  donorSafeHeadroomRho: 0.7,
  /** Minimum units a zone must hold before donating (so no served zone drops to 0). */
  minDonorUnits: 2,
  /** Maximum live relocation suggestions shown at once. */
  maxSuggestions: 2,
  /** Default What-If slider bounds and values. */
  sliders: {
    scaleMultiplier: { min: 1, max: 10, step: 1, defaultValue: 4 },
    baseRefillRate: { min: 0.1, max: 0.6, step: 0.05, defaultValue: 0.3 },
    hostelPreFillRate: { min: 0.0, max: 0.8, step: 0.05, defaultValue: 0.4 },
  },
} as const;

export const DEFAULT_CALCULATOR_PARAMS: CalculatorParams = {
  scaleMultiplier: CALCULATOR_CONFIG.sliders.scaleMultiplier.defaultValue,
  baseRefillRate: CALCULATOR_CONFIG.sliders.baseRefillRate.defaultValue,
  hostelPreFillRate: CALCULATOR_CONFIG.sliders.hostelPreFillRate.defaultValue,
};

function classifyZoneRisk(
  dispenserCount: number,
  estimatedTraffic: number,
  rho: number,
): ZoneQueueRiskStatus {
  // Guard zero-dispenser zones BEFORE checking rho >= 1.00
  if (dispenserCount === 0) {
    if (estimatedTraffic >= CALCULATOR_CONFIG.unservedTrafficThreshold) {
      return 'unserved_hotspot';
    }
    return 'unserved_low_demand';
  }

  if (rho >= CALCULATOR_CONFIG.highRiskThresholdRho) {
    return 'high_queue_risk';
  }
  if (rho >= CALCULATOR_CONFIG.watchThresholdRho) {
    return 'watch';
  }
  return 'smooth';
}

function getZoneSortPriority(zone: ZonePredictionMetrics): number {
  switch (zone.riskStatus) {
    case 'unserved_hotspot':
      return 0;
    case 'high_queue_risk':
      return 1;
    case 'watch':
      return 2;
    case 'smooth':
      return zone.isQuiet ? 5 : 3;
    case 'unserved_low_demand':
      return zone.isQuiet ? 6 : 4;
  }
}

function pickDonorUnitId(
  units: readonly WaterDispenserUnit[],
  donorZoneId: string,
  alreadySuggestedUnitIds: ReadonlySet<string>,
): string | null {
  const candidates = units
    .filter(
      (u) =>
        u.currentZoneId === donorZoneId && !alreadySuggestedUnitIds.has(u.id),
    )
    // Prefer non-relocated units first, then highest unit ID (e.g. BRC-15, B6-06)
    .sort((a, b) => {
      if (a.isRelocated !== b.isRelocated) {
        return a.isRelocated ? 1 : -1;
      }
      return b.id.localeCompare(a.id, undefined, { numeric: true });
    });

  return candidates[0]?.id ?? null;
}

function buildSuggestedMoves(
  sortedZones: readonly ZonePredictionMetrics[],
  units: readonly WaterDispenserUnit[],
): SuggestedRelocation[] {
  const cap = CALCULATOR_CONFIG.capPerUnitPerWave;
  const stressedTargets = sortedZones.filter(
    (
      z,
    ): z is ZonePredictionMetrics & {
      riskStatus: 'unserved_hotspot' | 'high_queue_risk' | 'watch';
    } =>
      z.riskStatus === 'unserved_hotspot' ||
      z.riskStatus === 'high_queue_risk' ||
      z.riskStatus === 'watch',
  );

  if (stressedTargets.length === 0) {
    return [];
  }

  // Track virtual unit deltas if we emit 2 suggestions so we never double-assign one unit or over-drain a donor
  const virtualCounts: Record<string, number> = {};
  for (const z of sortedZones) {
    virtualCounts[z.zoneId] = z.dispenserCount;
  }

  const usedUnitIds = new Set<string>();
  const suggestions: SuggestedRelocation[] = [];

  for (const target of stressedTargets) {
    if (suggestions.length >= CALCULATOR_CONFIG.maxSuggestions) break;

    // Find safest surplus donor zone (U >= 2 and post-donation rho < donorSafeHeadroomRho)
    const eligibleDonors = sortedZones
      .filter((candidate) => {
        if (candidate.zoneId === target.zoneId) return false;
        const currentU = virtualCounts[candidate.zoneId] ?? 0;
        if (currentU < CALCULATOR_CONFIG.minDonorUnits) return false;

        const postU = currentU - 1;
        const postRho =
          candidate.estimatedDemand === 0
            ? 0
            : candidate.estimatedDemand / (postU * cap);
        return postRho < CALCULATOR_CONFIG.donorSafeHeadroomRho;
      })
      .sort((a, b) => {
        const aPostU = (virtualCounts[a.zoneId] ?? a.dispenserCount) - 1;
        const bPostU = (virtualCounts[b.zoneId] ?? b.dispenserCount) - 1;
        const aSpareCap = aPostU * cap - a.estimatedDemand;
        const bSpareCap = bPostU * cap - b.estimatedDemand;
        if (Math.abs(bSpareCap - aSpareCap) > 0.01) {
          return bSpareCap - aSpareCap;
        }
        return bPostU - aPostU;
      });

    let chosenDonor: ZonePredictionMetrics | null = null;
    let donorUnitId: string | null = null;

    for (const donor of eligibleDonors) {
      const candidateUnitId = pickDonorUnitId(units, donor.zoneId, usedUnitIds);
      if (candidateUnitId) {
        chosenDonor = donor;
        donorUnitId = candidateUnitId;
        break;
      }
    }

    if (!chosenDonor || !donorUnitId) continue;

    const targetNextU = (virtualCounts[target.zoneId] ?? target.dispenserCount) + 1;
    const donorNextU = (virtualCounts[chosenDonor.zoneId] ?? chosenDonor.dispenserCount) - 1;

    const projectedTargetRho =
      target.estimatedDemand === 0
        ? 0
        : target.estimatedDemand / (targetNextU * cap);
    const projectedDonorRho =
      chosenDonor.estimatedDemand === 0
        ? 0
        : chosenDonor.estimatedDemand / (donorNextU * cap);

    let reason: string;
    if (target.riskStatus === 'unserved_hotspot') {
      reason = `High flow at ${target.shortLabel} (${Math.round(target.estimatedTraffic)} scaled passes, 0 units) — try moving ${donorUnitId} from ${chosenDonor.shortLabel}.`;
    } else if (target.isSingleUnitStressed) {
      reason = `Single-unit bottleneck at ${target.shortLabel} (ρ = ${target.rho.toFixed(2)}) — adding ${donorUnitId} from ${chosenDonor.shortLabel} lowers ρ to ${projectedTargetRho.toFixed(2)}.`;
    } else if (target.riskStatus === 'high_queue_risk') {
      reason = `High queue risk at ${target.shortLabel} (ρ = ${target.rho.toFixed(2)}) — moving ${donorUnitId} from ${chosenDonor.shortLabel} eases load to ${projectedTargetRho.toFixed(2)}.`;
    } else {
      reason = `${target.shortLabel} approaching watch load (ρ = ${target.rho.toFixed(2)}) — ${donorUnitId} from ${chosenDonor.shortLabel} adds headroom.`;
    }

    suggestions.push({
      id: `${donorUnitId}->${target.zoneId}`,
      donorUnitId,
      fromZoneId: chosenDonor.zoneId,
      fromZoneName: chosenDonor.zoneName,
      fromShortLabel: chosenDonor.shortLabel,
      toZoneId: target.zoneId,
      toZoneName: target.zoneName,
      toShortLabel: target.shortLabel,
      targetRiskStatus: target.riskStatus,
      reason,
      projectedTargetRho,
      projectedDonorRho,
    });

    usedUnitIds.add(donorUnitId);
    virtualCounts[chosenDonor.zoneId] = donorNextU;
    virtualCounts[target.zoneId] = targetNextU;
  }

  return suggestions;
}

/**
 * Pure prediction calculator connecting live 60-second rolling zone entries (C_pass)
 * and live Phase 7 per-zone dispenser counts (U_z) to queue risk & smart recommendations.
 */
export function computePredictionSnapshot(
  gatheringSnapshot: GatheringSnapshot,
  dispenserSnapshot: DispenserSnapshot,
  params: CalculatorParams,
): CalculatorSnapshot {
  const cap = CALCULATOR_CONFIG.capPerUnitPerWave;
  const effectiveRefillRate =
    params.baseRefillRate * (1 - params.hostelPreFillRate);

  let totalScaledTraffic = 0;
  let totalEstimatedDemand = 0;
  let totalCampusCapacity = 0;

  let unservedHotspotCount = 0;
  let highQueueRiskCount = 0;
  let watchCount = 0;
  let smoothCount = 0;
  let unservedLowDemandCount = 0;

  const zoneMetrics: ZonePredictionMetrics[] = CAMPUS_BUILDINGS.map((bldg) => {
    const observed = gatheringSnapshot.zones[bldg.id];
    const recentEntries = observed?.recentEntries ?? 0;
    const dispenserCount = dispenserSnapshot.countsByZone[bldg.id] ?? 0;
    const defaultDispenserCount =
      dispenserSnapshot.defaultCountsByZone[bldg.id] ?? 0;

    const estimatedTraffic = recentEntries * params.scaleMultiplier;
    const estimatedDemand = estimatedTraffic * effectiveRefillRate;
    const serviceCapacity = dispenserCount * cap;

    // Guaranteed NaN-free rho calculation
    const rho =
      estimatedDemand <= 0
        ? 0
        : dispenserCount > 0
          ? estimatedDemand / serviceCapacity
          : Infinity;

    const riskStatus = classifyZoneRisk(dispenserCount, estimatedTraffic, rho);
    const isSingleUnitStressed =
      dispenserCount === 1 &&
      (riskStatus === 'high_queue_risk' || riskStatus === 'watch');
    const isQuiet = estimatedTraffic <= 0;

    totalScaledTraffic += estimatedTraffic;
    totalEstimatedDemand += estimatedDemand;
    totalCampusCapacity += serviceCapacity;

    switch (riskStatus) {
      case 'unserved_hotspot':
        unservedHotspotCount += 1;
        break;
      case 'high_queue_risk':
        highQueueRiskCount += 1;
        break;
      case 'watch':
        watchCount += 1;
        break;
      case 'smooth':
        smoothCount += 1;
        break;
      case 'unserved_low_demand':
        unservedLowDemandCount += 1;
        break;
    }

    return {
      zoneId: bldg.id,
      zoneName: bldg.name,
      shortLabel: bldg.shortLabel,
      recentEntries,
      dispenserCount,
      defaultDispenserCount,
      estimatedTraffic,
      estimatedDemand,
      serviceCapacity,
      rho,
      riskStatus,
      isSingleUnitStressed,
      isQuiet,
    };
  });

  // Sort highest-risk & unserved hotspots first
  zoneMetrics.sort((a, b) => {
    const prioDiff = getZoneSortPriority(a) - getZoneSortPriority(b);
    if (prioDiff !== 0) return prioDiff;

    if (a.riskStatus === 'unserved_hotspot' || a.riskStatus === 'unserved_low_demand') {
      if (b.estimatedTraffic !== a.estimatedTraffic) {
        return b.estimatedTraffic - a.estimatedTraffic;
      }
      return a.zoneName.localeCompare(b.zoneName);
    }

    if (b.rho !== a.rho) {
      return b.rho - a.rho;
    }
    if (b.estimatedDemand !== a.estimatedDemand) {
      return b.estimatedDemand - a.estimatedDemand;
    }
    if (b.dispenserCount !== a.dispenserCount) {
      return b.dispenserCount - a.dispenserCount;
    }
    return a.zoneName.localeCompare(b.zoneName);
  });

  const suggestedMoves = buildSuggestedMoves(
    zoneMetrics,
    dispenserSnapshot.units,
  );

  const campusUtilizationRatio =
    totalCampusCapacity > 0 ? totalEstimatedDemand / totalCampusCapacity : 0;

  return {
    params,
    effectiveRefillRate,
    capPerUnitPerWave: cap,
    totalScaledTraffic,
    totalEstimatedDemand,
    totalCampusCapacity,
    campusUtilizationRatio,
    unservedHotspotCount,
    highQueueRiskCount,
    watchCount,
    smoothCount,
    unservedLowDemandCount,
    zones: zoneMetrics,
    suggestedMoves,
  };
}
