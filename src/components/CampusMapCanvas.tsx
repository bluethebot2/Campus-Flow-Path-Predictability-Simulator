import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  AMPHITHEATER_TERRACES,
  BACKGROUND_ROADS,
  CAMPUS_BUILDINGS,
  CAMPUS_GRAPH,
  MAP_WORLD_HEIGHT,
  MAP_WORLD_WIDTH,
  ROUNDABOUT_CENTER,
  TREE_CLUSTERS,
  WAITING_SPOTS,
  edgeToSvgPath,
  polygonToSvgPoints,
} from '../data/campusGraph';
import {
  ELIGIBLE_FACULTY_BLOCKS,
  MAX_AGENTS_PER_BLOCK,
  getAgentRemainingRoutePoints,
} from '../systems/movementSystem';
import {
  GatheringRippleLayer,
  VerifyDetectionRingsLayer,
} from '../systems/visualisationSystem';
import type {
  ActiveGatheringRipple,
  CampusBuilding,
  FacultyBlockId,
  InspectableEntity,
  MonitoredLocation,
  StudentAgent,
  WaitingSpot,
} from '../types/campus';

export interface CameraState {
  x: number;
  y: number;
  scale: number;
}

interface CampusMapCanvasProps {
  camera: CameraState;
  onCameraChange: React.Dispatch<React.SetStateAction<CameraState>>;
  showLabels: boolean;
  verifyMode: boolean;
  selectedEntity: InspectableEntity | null;
  onSelectEntity: (entity: InspectableEntity | null) => void;
  agents: StudentAgent[];
  agentCountsByBlock: Record<FacultyBlockId, number>;
  activeRipples: ActiveGatheringRipple[];
  monitoredLocations: readonly MonitoredLocation[];
  onAddAgent: (blockId: FacultyBlockId) => void;
  onRemoveAgent: (blockId: FacultyBlockId) => void;
}

const MIN_SCALE = 0.65;
const MAX_SCALE = 2.8;

/**
 * Clean open-margin world coordinates for on-map (+) / (−) faculty block steppers.
 * Strictly limited to eligible academic blocks B1 through B6.
 */
const FACULTY_CONTROL_ANCHORS: Record<FacultyBlockId, { x: number; y: number }> = {
  B1: { x: 526, y: 158 },
  B2: { x: 774, y: 194 },
  B3: { x: 320, y: 496 },
  B4: { x: 452, y: 698 },
  B5: { x: 668, y: 744 },
  B6: { x: 982, y: 294 },
};

/** Smart per-spot label offsets to prevent overlap when pin labels are toggled on. */
const SPOT_LABEL_OFFSETS: Record<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }> = {
  gazebo_B1_west: { dx: -8, dy: 20, anchor: 'end' },
  gazebo_B1_south: { dx: 0, dy: 22, anchor: 'middle' },
  gazebo_B1_northeast: { dx: 10, dy: -16, anchor: 'start' },
  gazebo_B2_center_hub: { dx: 0, dy: 26, anchor: 'middle' },
  gazebo_B3_north: { dx: -10, dy: -16, anchor: 'end' },
  gazebo_B3_library: { dx: 10, dy: 20, anchor: 'start' },
  gazebo_B4_northwest: { dx: -10, dy: -16, anchor: 'end' },
  gazebo_B4_southeast: { dx: 10, dy: 20, anchor: 'start' },
  gazebo_B5_northeast: { dx: 14, dy: -14, anchor: 'start' },
  gazebo_B5_southwest: { dx: -10, dy: 20, anchor: 'end' },
  gazebo_B6_northeast: { dx: 12, dy: -14, anchor: 'start' },
  gazebo_B6_center: { dx: 16, dy: 4, anchor: 'start' },
  gazebo_B6_southwest: { dx: -12, dy: 18, anchor: 'end' },
  gazebo_mosque_interior: { dx: -14, dy: 18, anchor: 'end' },
  gazebo_mosque_shelter: { dx: 14, dy: -14, anchor: 'start' },
  wait_cafe_north_junction: { dx: -14, dy: -16, anchor: 'end' },
  wait_cafe_south_bend: { dx: -16, dy: -14, anchor: 'end' },
  wait_cafe_south_dorm: { dx: -16, dy: 18, anchor: 'end' },
};

function getBuildingColors(building: CampusBuilding, active: boolean, hovered: boolean) {
  const isLit = active || hovered;
  switch (building.category) {
    case 'academic':
      return {
        fill: active ? '#213552' : hovered ? '#1C2E47' : '#162336',
        stroke: active ? '#7DD3FC' : isLit ? '#60A5FA' : '#354E73',
        text: active ? '#F8FAFC' : '#E2E8F0',
      };
    case 'landmark':
      if (building.id === 'MOSQUE' || building.id === 'MOSQUE_SHELTER') {
        return {
          fill: active ? '#32264D' : hovered ? '#2A2142' : '#211A34',
          stroke: active ? '#C4B5FD' : isLit ? '#A78BFA' : '#655191',
          text: active ? '#F5F3FF' : '#DDD6FE',
        };
      }
      return {
        fill: active ? '#22334A' : hovered ? '#1C2B40' : '#152132',
        stroke: active ? '#93C5FD' : isLit ? '#64748B' : '#3B5273',
        text: active ? '#F8FAFC' : '#CBD5E1',
      };
    case 'social':
      return {
        fill: active ? '#3D223B' : hovered ? '#331E33' : '#281829',
        stroke: active ? '#F472B6' : isLit ? '#D977A6' : '#8C4E70',
        text: active ? '#FDF2F8' : '#FBCFE8',
      };
    case 'residential':
      return {
        fill: active ? '#362925' : hovered ? '#2C2324' : '#221D24',
        stroke: active ? '#FDBA74' : isLit ? '#C28A62' : '#7C5A44',
        text: active ? '#FFF7ED' : '#FDE6CC',
      };
  }
}

export const CampusMapCanvas: React.FC<CampusMapCanvasProps> = ({
  camera,
  onCameraChange,
  showLabels,
  verifyMode,
  selectedEntity,
  onSelectEntity,
  agents,
  agentCountsByBlock,
  activeRipples,
  monitoredLocations,
  onAddAgent,
  onRemoveAgent,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startCamX: number;
    startCamY: number;
    moved: boolean;
  } | null>(null);

  const mainEdges = useMemo(
    () =>
      CAMPUS_GRAPH.edges
        .filter((e) => e.pathType === 'main')
        .map((e) => ({ id: e.id, d: edgeToSvgPath(CAMPUS_GRAPH, e) })),
    [],
  );

  const shortcutEdges = useMemo(
    () =>
      CAMPUS_GRAPH.edges
        .filter((e) => e.pathType === 'shortcut')
        .map((e) => ({ id: e.id, d: edgeToSvgPath(CAMPUS_GRAPH, e) })),
    [],
  );

  const graphNodeList = useMemo(() => Object.values(CAMPUS_GRAPH.nodes), []);

  const clientToSvgPoint = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: MAP_WORLD_WIDTH / 2, y: MAP_WORLD_HEIGHT / 2 };
    const rect = svg.getBoundingClientRect();
    const scaleX = MAP_WORLD_WIDTH / rect.width;
    const scaleY = MAP_WORLD_HEIGHT / rect.height;
    // Account for preserveAspectRatio="xMidYMid meet"
    const uniformScale = Math.max(scaleX, scaleY);
    const renderedWidth = MAP_WORLD_WIDTH / uniformScale;
    const renderedHeight = MAP_WORLD_HEIGHT / uniformScale;
    const offsetX = (rect.width - renderedWidth) / 2;
    const offsetY = (rect.height - renderedHeight) / 2;
    return {
      x: (clientX - rect.left - offsetX) * uniformScale,
      y: (clientY - rect.top - offsetY) * uniformScale,
    };
  }, []);

  const handleWheel = useCallback(
    (e: React.WheelEvent<SVGSVGElement>) => {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89;
      const pointerSvg = clientToSvgPoint(e.clientX, e.clientY);

      onCameraChange((prev) => {
        const nextScale = Math.min(
          MAX_SCALE,
          Math.max(MIN_SCALE, prev.scale * zoomFactor),
        );
        if (nextScale === prev.scale) return prev;
        const ratio = nextScale / prev.scale;
        return {
          scale: nextScale,
          x: pointerSvg.x - (pointerSvg.x - prev.x) * ratio,
          y: pointerSvg.y - (pointerSvg.y - prev.y) * ratio,
        };
      });
    },
    [clientToSvgPoint, onCameraChange],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (e.button !== 0) return;
      dragRef.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startCamX: camera.x,
        startCamY: camera.y,
        moved: false,
      };
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    },
    [camera.x, camera.y],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dxScreen = e.clientX - drag.startClientX;
      const dyScreen = e.clientY - drag.startClientY;
      if (!drag.moved && Math.hypot(dxScreen, dyScreen) > 4) {
        drag.moved = true;
        setIsDragging(true);
      }
      if (!drag.moved) return;

      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const uniformScale = Math.max(
        MAP_WORLD_WIDTH / rect.width,
        MAP_WORLD_HEIGHT / rect.height,
      );

      onCameraChange((prev) => ({
        ...prev,
        x: drag.startCamX + dxScreen * uniformScale,
        y: drag.startCamY + dyScreen * uniformScale,
      }));
    },
    [onCameraChange],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const drag = dragRef.current;
      if (drag && (e.currentTarget as Element).hasPointerCapture(drag.pointerId)) {
        (e.currentTarget as Element).releasePointerCapture(drag.pointerId);
      }
      const wasDragged = drag?.moved ?? false;
      dragRef.current = null;
      setIsDragging(false);

      // Clicking empty canvas clears selection
      if (!wasDragged && (e.target as Element).getAttribute('data-canvas-bg') === 'true') {
        onSelectEntity(null);
      }
    },
    [onSelectEntity],
  );

  const renderSpotMarker = (spot: WaitingSpot) => {
    const isSelected =
      selectedEntity?.type === 'spot' && selectedEntity.id === spot.id;
    const isHovered = hoveredKey === `spot:${spot.id}`;
    const isFriendPin = spot.spotType === 'common_wait_for_friend';
    const isLargeHub = spot.spotType === 'waiting_gazebo_large';

    const coreColor = isFriendPin ? '#F43F5E' : '#F59E0B';
    const softRingColor = isFriendPin
      ? 'rgba(244, 63, 94, 0.32)'
      : 'rgba(245, 158, 11, 0.30)';
    const baseRadius = isLargeHub ? 8.5 : 5.2;
    const labelOffset = SPOT_LABEL_OFFSETS[spot.id] ?? {
      dx: 10,
      dy: -12,
      anchor: 'start',
    };

    return (
      <g
        key={spot.id}
        transform={`translate(${spot.position.x}, ${spot.position.y})`}
        className="cursor-pointer"
        role="button"
        tabIndex={0}
        aria-label={`Pin ${spot.index}: ${spot.label} (${spot.zone})`}
        onPointerEnter={() => setHoveredKey(`spot:${spot.id}`)}
        onPointerLeave={() => setHoveredKey(null)}
        onClick={(e) => {
          e.stopPropagation();
          onSelectEntity({ type: 'spot', id: spot.id });
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectEntity({ type: 'spot', id: spot.id });
          }
        }}
      >
        {/* Invisible generous hit target for effortless clicking */}
        <circle r={isLargeHub ? 18 : 13} fill="transparent" />

        {/* Subtle concentric halo for selected, hovered, or B2 central hub */}
        {(isLargeHub || isSelected || isHovered) && (
          <circle
            r={isSelected ? baseRadius + 9 : isLargeHub ? baseRadius + 7 : baseRadius + 5}
            fill={softRingColor}
            stroke={isSelected ? coreColor : 'none'}
            strokeWidth={isSelected ? 1.5 : 0}
            className="transition-all duration-150"
          />
        )}

        {/* Double ring for B2 large central hub */}
        {isLargeHub && (
          <circle
            r={baseRadius + 3}
            fill="none"
            stroke="#FBBF24"
            strokeWidth={1.3}
            strokeOpacity={0.85}
          />
        )}

        {/* Primary subtle pinpoint marker */}
        <circle
          r={baseRadius}
          fill={coreColor}
          stroke="#09101B"
          strokeWidth={2}
          className="transition-transform duration-150"
        />
        <circle
          r={isLargeHub ? 3.2 : 1.9}
          fill="#FFFBEB"
          fillOpacity={0.92}
        />

        {/* Verification mode index badge (#01 to #18) */}
        {verifyMode && (
          <g transform={`translate(${isLargeHub ? 12 : 9}, ${isLargeHub ? -12 : -9})`}>
            <rect
              x={-11}
              y={-8}
              width={22}
              height={15}
              rx={3.5}
              fill={isSelected ? coreColor : '#0B1322'}
              stroke={coreColor}
              strokeWidth={1.1}
            />
            <text
              x={0}
              y={2.5}
              textAnchor="middle"
              fill={isSelected ? '#09101B' : '#F8FAFC'}
              fontSize={9}
              fontWeight={600}
              fontFamily="IBM Plex Mono, monospace"
            >
              {String(spot.index).padStart(2, '0')}
            </text>
          </g>
        )}

        {/* Toggleable pinpoint text label */}
        {showLabels && (
          <g
            transform={`translate(${labelOffset.dx}, ${labelOffset.dy})`}
            className="pointer-events-none select-none"
          >
            <text
              textAnchor={labelOffset.anchor}
              fill="#09101B"
              stroke="#09101B"
              strokeWidth={4}
              strokeLinejoin="round"
              fontSize={10.5}
              fontWeight={500}
              fontFamily="DM Sans, sans-serif"
            >
              {verifyMode ? `#${spot.index} ${spot.label}` : spot.label}
            </text>
            <text
              textAnchor={labelOffset.anchor}
              fill={isFriendPin ? '#FDA4AF' : '#FDE68A'}
              fontSize={10.5}
              fontWeight={500}
              fontFamily="DM Sans, sans-serif"
            >
              {verifyMode ? `#${spot.index} ${spot.label}` : spot.label}
            </text>
          </g>
        )}
      </g>
    );
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#09101B]">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${MAP_WORLD_WIDTH} ${MAP_WORLD_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`h-full w-full touch-none select-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <defs>
          {/* Subtle architectural blueprint grid */}
          <pattern
            id="campus-grid"
            width="40"
            height="40"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="#1A2940"
              strokeWidth="0.65"
              strokeOpacity="0.45"
            />
          </pattern>

          {/* Soft vignette over dark navy terrain */}
          <radialGradient id="terrain-glow" cx="50%" cy="48%" r="62%">
            <stop offset="0%" stopColor="#122036" stopOpacity="0.55" />
            <stop offset="70%" stopColor="#0B1322" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#070C15" stopOpacity="0.7" />
          </radialGradient>

          {/* Corridor glow filters matching dark stylized map vibe */}
          <filter id="glow-main" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="glow-shortcut" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="glow-agent" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Full-bleed interactive hit backdrop */}
        <rect
          x={-2000}
          y={-2000}
          width={5400}
          height={4860}
          fill="#09101B"
          data-canvas-bg="true"
        />

        {/* World-space camera transform group */}
        <g transform={`translate(${camera.x}, ${camera.y}) scale(${camera.scale})`}>
          {/* Architectural terrain plate */}
          <rect
            x={-400}
            y={-300}
            width={MAP_WORLD_WIDTH + 800}
            height={MAP_WORLD_HEIGHT + 600}
            fill="url(#campus-grid)"
            data-canvas-bg="true"
          />
          <rect
            x={0}
            y={0}
            width={MAP_WORLD_WIDTH}
            height={MAP_WORLD_HEIGHT}
            fill="url(#terrain-glow)"
            data-canvas-bg="true"
          />

          {/* LAYER 1: Subtle Background Roads, Roundabout & Amphitheater Terraces */}
          <g className="pointer-events-none">
            {BACKGROUND_ROADS.map((d, idx) => (
              <g key={`road-${idx}`}>
                <path
                  d={d}
                  fill="none"
                  stroke="#162336"
                  strokeWidth={idx === 0 ? 22 : 12}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={d}
                  fill="none"
                  stroke="#223550"
                  strokeWidth={idx === 0 ? 1.1 : 0.8}
                  strokeDasharray={idx === 0 ? '8 8' : undefined}
                  strokeOpacity={0.55}
                  strokeLinecap="round"
                />
              </g>
            ))}

            {/* Northwest Roundabout */}
            <circle
              cx={ROUNDABOUT_CENTER.cx}
              cy={ROUNDABOUT_CENTER.cy}
              r={ROUNDABOUT_CENTER.rOuter}
              fill="#162336"
              stroke="#273B57"
              strokeWidth={1.4}
            />
            <circle
              cx={ROUNDABOUT_CENTER.cx}
              cy={ROUNDABOUT_CENTER.cy}
              r={ROUNDABOUT_CENTER.rInner}
              fill="#0E2226"
              stroke="#1E3F3D"
              strokeWidth={1.2}
            />

            {/* Stepped amphitheater / terrace contours south of Main Hall */}
            {AMPHITHEATER_TERRACES.map((d, idx) => (
              <path
                key={`terrace-${idx}`}
                d={d}
                fill="none"
                stroke="#23344F"
                strokeWidth={2.2}
                strokeOpacity={0.62 - idx * 0.08}
                strokeLinecap="round"
              />
            ))}
          </g>

          {/* LAYER 2: Subtle Dark-Emerald Tree Silhouettes */}
          <g className="pointer-events-none" opacity={0.82}>
            {TREE_CLUSTERS.map((cluster) => (
              <g key={cluster.id} transform={`translate(${cluster.cx}, ${cluster.cy})`}>
                {cluster.blobs.map((blob, i) => (
                  <circle
                    key={i}
                    cx={blob.dx}
                    cy={blob.dy}
                    r={blob.r}
                    fill="#0E2626"
                    stroke="#193F3C"
                    strokeWidth={1.2}
                  />
                ))}
              </g>
            ))}
          </g>

          {/* LAYER 3: 12 Anonymized Geometric Campus Buildings */}
          <g>
            {CAMPUS_BUILDINGS.map((building) => {
              const isSelected =
                selectedEntity?.type === 'building' &&
                selectedEntity.id === building.id;
              const isHovered = hoveredKey === `building:${building.id}`;
              const colors = getBuildingColors(building, isSelected, isHovered);

              return (
                <g
                  key={building.id}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={building.name}
                  onPointerEnter={() => setHoveredKey(`building:${building.id}`)}
                  onPointerLeave={() => setHoveredKey(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectEntity({ type: 'building', id: building.id });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectEntity({ type: 'building', id: building.id });
                    }
                  }}
                >
                  {/* Main architectural block */}
                  <polygon
                    points={polygonToSvgPoints(building.polygon)}
                    fill={colors.fill}
                    stroke={colors.stroke}
                    strokeWidth={isSelected ? 2.4 : 1.5}
                    strokeLinejoin="round"
                    className="transition-colors duration-150"
                  />

                  {/* Secondary annex polygon (e.g. Mosque SE annex) */}
                  {building.secondaryPolygons?.map((poly, idx) => (
                    <polygon
                      key={`${building.id}-sec-${idx}`}
                      points={polygonToSvgPoints(poly)}
                      fill={colors.fill}
                      stroke={colors.stroke}
                      strokeWidth={isSelected ? 2.2 : 1.3}
                      strokeLinejoin="round"
                      className="transition-colors duration-150"
                    />
                  ))}

                  {/* Subtle residential house icon matching sketch blocks */}
                  {building.category === 'residential' && (
                    <g
                      transform={`translate(${building.labelAnchor.x}, ${building.labelAnchor.y - 24})`}
                      className="pointer-events-none"
                      opacity={0.72}
                    >
                      <path
                        d="M -11 2 L 0 -9 L 11 2 M -7 1 L -7 10 L 7 10 L 7 1"
                        fill="none"
                        stroke="#D6A583"
                        strokeWidth={1.6}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                  )}

                  {/* Clean anonymized building labels */}
                  {building.id !== 'MOSQUE_SHELTER' && (
                    <g
                      transform={`translate(${building.labelAnchor.x}, ${building.labelAnchor.y})${
                        building.labelAnchor.rotation
                          ? ` rotate(${building.labelAnchor.rotation})`
                          : ''
                      }`}
                      className="pointer-events-none select-none"
                    >
                      {building.category === 'residential' ? (
                        <>
                          <text
                            textAnchor="middle"
                            y={2}
                            fill={colors.text}
                            fontSize={12}
                            fontWeight={600}
                            fontFamily="Plus Jakarta Sans, sans-serif"
                          >
                            {building.id === 'BOYS_COLLEGE' ? "Boys'" : "Girls'"}
                          </text>
                          <text
                            textAnchor="middle"
                            y={17}
                            fill="#CBD5E1"
                            fontSize={10.5}
                            fontWeight={500}
                            fontFamily="DM Sans, sans-serif"
                          >
                            Residential College
                          </text>
                        </>
                      ) : (
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill={colors.text}
                          stroke="#0C1524"
                          strokeWidth={3.5}
                          paintOrder="stroke"
                          fontSize={building.id === 'CAFE' ? 13 : 14.5}
                          fontWeight={700}
                          fontFamily="Plus Jakarta Sans, sans-serif"
                          letterSpacing="0.02em"
                        >
                          {building.shortLabel}
                        </text>
                      )}
                    </g>
                  )}

                  {/* Subtle Mosque Shelter label when labels or verify mode active */}
                  {building.id === 'MOSQUE_SHELTER' && (showLabels || verifyMode) && (
                    <text
                      x={building.labelAnchor.x + 14}
                      y={building.labelAnchor.y - 2}
                      fill="#C4B5FD"
                      stroke="#09101B"
                      strokeWidth={3}
                      paintOrder="stroke"
                      fontSize={9.5}
                      fontWeight={500}
                      fontFamily="DM Sans, sans-serif"
                      className="pointer-events-none select-none"
                    >
                      Mosque Shelter
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          {/* LAYER 4: Green Shortcut Footpaths (Desire Lines) */}
          <g className="pointer-events-none">
            {shortcutEdges.map((edge) => (
              <g key={edge.id}>
                <path
                  d={edge.d}
                  fill="none"
                  stroke="#22C55E"
                  strokeWidth={7}
                  strokeOpacity={0.18}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#glow-shortcut)"
                />
                <path
                  d={edge.d}
                  fill="none"
                  stroke="#22C55E"
                  strokeWidth={2.7}
                  strokeOpacity={0.92}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            ))}
          </g>

          {/* LAYER 5: Yellow Main Pedestrian Footpaths */}
          <g className="pointer-events-none">
            {mainEdges.map((edge) => (
              <g key={edge.id}>
                <path
                  d={edge.d}
                  fill="none"
                  stroke="#FACC15"
                  strokeWidth={7.5}
                  strokeOpacity={0.22}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#glow-main)"
                />
                <path
                  d={edge.d}
                  fill="none"
                  stroke="#FDE047"
                  strokeWidth={3.1}
                  strokeOpacity={0.95}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            ))}
          </g>

          {/* LAYER 6: Verification Mode Graph Junctions & Detection Radius Audit Rings */}
          {verifyMode && (
            <g className="pointer-events-none">
              <VerifyDetectionRingsLayer monitoredLocations={monitoredLocations} />
              {graphNodeList.map((node) => {
                const fill =
                  node.kind === 'junction'
                    ? '#38BDF8'
                    : node.kind === 'entrance'
                      ? '#A78BFA'
                      : node.kind === 'gazebo_anchor'
                        ? '#F59E0B'
                        : '#94A3B8';
                return (
                  <circle
                    key={node.id}
                    cx={node.x}
                    cy={node.y}
                    r={node.kind === 'junction' ? 3.5 : 2.6}
                    fill={fill}
                    stroke="#09101B"
                    strokeWidth={1}
                    opacity={0.9}
                  />
                );
              })}
            </g>
          )}

          {/* LAYER 6.5: Phase 6 Visualisation System — Localized Concentric Ripples (Yellow / Red) */}
          <GatheringRippleLayer activeRipples={activeRipples} />

          {/* LAYER 7: All 18 Verified Waiting Pinpoints */}
          <g>{WAITING_SPOTS.map(renderSpotMarker)}</g>

          {/* LAYER 8: Selected Agent Route Preview & Moving Student Agents (Phases 2–3) */}
          <g>
            {selectedEntity?.type === 'agent' && (() => {
              const selectedAgent = agents.find((a) => a.id === selectedEntity.id);
              if (!selectedAgent) return null;
              const routePts = getAgentRemainingRoutePoints(selectedAgent);
              if (routePts.length < 2) return null;
              const polylinePoints = routePts
                .map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
                .join(' ');
              return (
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth={3.6}
                  strokeOpacity={0.85}
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="pointer-events-none"
                />
              );
            })()}

            {agents
              .filter((agent) => !agent.isHiddenInBuilding)
              .map((agent) => {
                const isSelected =
                  selectedEntity?.type === 'agent' && selectedEntity.id === agent.id;
                const isHovered = hoveredKey === `agent:${agent.id}`;
                const isWalking = agent.status === 'walking';
                const deg = (agent.headingRad * 180) / Math.PI;

              return (
                <g
                  key={agent.id}
                  transform={`translate(${agent.position.x.toFixed(2)}, ${agent.position.y.toFixed(2)})`}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`Student ${agent.id}, assigned to ${agent.assignedFaculty}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerEnter={() => setHoveredKey(`agent:${agent.id}`)}
                  onPointerLeave={() => setHoveredKey(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectEntity({ type: 'agent', id: agent.id });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectEntity({ type: 'agent', id: agent.id });
                    }
                  }}
                >
                  {/* Generous invisible hit circle */}
                  <circle r={13} fill="transparent" />

                  {/* Outer cyan glow halo */}
                  <circle
                    r={isSelected ? 12 : isHovered ? 10.5 : 8.5}
                    fill={isSelected ? 'rgba(56, 189, 248, 0.34)' : 'rgba(56, 189, 248, 0.22)'}
                    stroke={isSelected ? '#7DD3FC' : 'none'}
                    strokeWidth={isSelected ? 1.4 : 0}
                    filter="url(#glow-agent)"
                  />

                  {/* Subtle forward motion chevron while walking */}
                  {isWalking && (
                    <g transform={`rotate(${deg.toFixed(1)})`} className="pointer-events-none">
                      <polygon
                        points="9,0 5,-2.6 5,2.6"
                        fill="#7DD3FC"
                        fillOpacity={0.9}
                      />
                    </g>
                  )}

                  {/* Agent core body */}
                  <circle
                    r={5.2}
                    fill={isWalking ? '#38BDF8' : '#2DD4BF'}
                    stroke="#09101B"
                    strokeWidth={1.8}
                  />
                  <circle r={2} fill="#F0F9FF" />

                  {/* Compact label when Pin Labels or Verify Mode is active or selected */}
                  {(showLabels || verifyMode || isSelected) && (
                    <g transform="translate(0, -13)" className="pointer-events-none select-none">
                      <rect
                        x={-24}
                        y={-9}
                        width={48}
                        height={14}
                        rx={3.5}
                        fill="#09101B"
                        fillOpacity={0.88}
                        stroke="#38BDF8"
                        strokeOpacity={isSelected ? 0.9 : 0.45}
                        strokeWidth={0.9}
                      />
                      <text
                        x={0}
                        y={1}
                        textAnchor="middle"
                        fill="#E0F2FE"
                        fontSize={8.5}
                        fontWeight={600}
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {agent.id}·{agent.assignedFaculty}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* LAYER 9: Phase 3.2 On-Map (+) / (−) Controls ONLY on Eligible Faculty Blocks (B1–B6) */}
          <g>
            {ELIGIBLE_FACULTY_BLOCKS.map((blockId) => {
              const anchor = FACULTY_CONTROL_ANCHORS[blockId];
              const count = agentCountsByBlock[blockId] ?? 0;
              const canRemove = count > 0;
              const canAdd = count < MAX_AGENTS_PER_BLOCK;

              return (
                <g
                  key={`ctrl-${blockId}`}
                  transform={`translate(${anchor.x}, ${anchor.y})`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Dark architectural stepper container */}
                  <rect
                    x={-44}
                    y={-12}
                    width={88}
                    height={24}
                    rx={6}
                    fill="#0D1626"
                    fillOpacity={0.92}
                    stroke={count > 0 ? '#38BDF8' : '#334A6B'}
                    strokeOpacity={count > 0 ? 0.72 : 0.7}
                    strokeWidth={1.1}
                  />

                  {/* (−) Remove button */}
                  <g
                    className={canRemove ? 'cursor-pointer' : 'cursor-not-allowed'}
                    role="button"
                    tabIndex={canRemove ? 0 : -1}
                    aria-label={`Remove one student agent from ${blockId}`}
                    onClick={() => {
                      if (canRemove) onRemoveAgent(blockId);
                    }}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && canRemove) {
                        e.preventDefault();
                        onRemoveAgent(blockId);
                      }
                    }}
                  >
                    <rect
                      x={-42}
                      y={-10}
                      width={22}
                      height={20}
                      rx={4.5}
                      fill={canRemove ? '#16243A' : 'transparent'}
                    />
                    <text
                      x={-31}
                      y={1}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={canRemove ? '#E2E8F0' : '#475569'}
                      fontSize={13}
                      fontWeight={600}
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      −
                    </text>
                  </g>

                  {/* Live agent count readout */}
                  <text
                    x={0}
                    y={0.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={count > 0 ? '#7DD3FC' : '#94A3B8'}
                    fontSize={10.5}
                    fontWeight={600}
                    fontFamily="IBM Plex Mono, monospace"
                    className="pointer-events-none select-none"
                  >
                    {count}/{MAX_AGENTS_PER_BLOCK}
                  </text>

                  {/* (+) Add button */}
                  <g
                    className={canAdd ? 'cursor-pointer' : 'cursor-not-allowed'}
                    role="button"
                    tabIndex={canAdd ? 0 : -1}
                    aria-label={`Add one student agent to ${blockId}`}
                    onClick={() => {
                      if (canAdd) onAddAgent(blockId);
                    }}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && canAdd) {
                        e.preventDefault();
                        onAddAgent(blockId);
                      }
                    }}
                  >
                    <rect
                      x={20}
                      y={-10}
                      width={22}
                      height={20}
                      rx={4.5}
                      fill={canAdd ? '#16243A' : 'transparent'}
                    />
                    <text
                      x={31}
                      y={1}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={canAdd ? '#38BDF8' : '#475569'}
                      fontSize={13}
                      fontWeight={600}
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      +
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </g>
      </svg>
    </div>
  );
};
