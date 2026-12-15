import type {
  CampusBuilding,
  CampusGraph,
  GraphAdjacencyEntry,
  GraphEdge,
  GraphNode,
  Point2D,
  TreeCluster,
  WaitingSpot,
} from '../types/campus';

/**
 * Normalized world coordinate space matching the master sketch proportions.
 * All buildings, footpaths, and waiting pinpoints live in this coordinate system
 * so Phases 2-8 (movement, gathering detection, dispensers, ripples) plug directly in.
 */
export const MAP_WORLD_WIDTH = 1400;
export const MAP_WORLD_HEIGHT = 860;

/**
 * Converts local building coordinates (lx along length, ly perpendicular CW)
 * into world coordinates around a given center and rotation in degrees.
 */
function localToWorld(
  center: Point2D,
  angleDeg: number,
  lx: number,
  ly: number,
): Point2D {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: Math.round((center.x + lx * cos - ly * sin) * 10) / 10,
    y: Math.round((center.y + lx * sin + ly * cos) * 10) / 10,
  };
}

function rectPolygon(
  center: Point2D,
  angleDeg: number,
  length: number,
  width: number,
): Point2D[] {
  const hl = length / 2;
  const hw = width / 2;
  return [
    localToWorld(center, angleDeg, -hl, -hw),
    localToWorld(center, angleDeg, hl, -hw),
    localToWorld(center, angleDeg, hl, hw),
    localToWorld(center, angleDeg, -hl, hw),
  ];
}

// Reference centers and orientations matching the hand-drawn master sketch
const B1_FRAME = { center: { x: 472, y: 242 }, angle: 33 };
const B2_FRAME = { center: { x: 726, y: 316 }, angle: -56 };
const B3_FRAME = { center: { x: 374, y: 406 }, angle: 33 };
const MAIN_HALL_FRAME = { center: { x: 224, y: 486 }, angle: 35 };
const MOSQUE_FRAME = { center: { x: 602, y: 462 }, angle: -56 };
const SHELTER_FRAME = { center: { x: 684, y: 428 }, angle: -56 };
const B4_FRAME = { center: { x: 520, y: 610 }, angle: -56 };
const B5_FRAME = { center: { x: 682, y: 638 }, angle: -56 };
const B6_FRAME = { center: { x: 862, y: 394 }, angle: -56 };
const BOYS_COLLEGE_FRAME = { center: { x: 1278, y: 344 }, angle: 8 };
const CAFE_FRAME = { center: { x: 1230, y: 468 }, angle: 8 };
const GIRLS_COLLEGE_FRAME = { center: { x: 1244, y: 664 }, angle: 8 };

const b1Pt = (lx: number, ly: number) =>
  localToWorld(B1_FRAME.center, B1_FRAME.angle, lx, ly);
const b2Pt = (lx: number, ly: number) =>
  localToWorld(B2_FRAME.center, B2_FRAME.angle, lx, ly);
const b3Pt = (lx: number, ly: number) =>
  localToWorld(B3_FRAME.center, B3_FRAME.angle, lx, ly);
const mainHallPt = (lx: number, ly: number) =>
  localToWorld(MAIN_HALL_FRAME.center, MAIN_HALL_FRAME.angle, lx, ly);
const mosquePt = (lx: number, ly: number) =>
  localToWorld(MOSQUE_FRAME.center, MOSQUE_FRAME.angle, lx, ly);
const shelterPt = (lx: number, ly: number) =>
  localToWorld(SHELTER_FRAME.center, SHELTER_FRAME.angle, lx, ly);
const b4Pt = (lx: number, ly: number) =>
  localToWorld(B4_FRAME.center, B4_FRAME.angle, lx, ly);
const b5Pt = (lx: number, ly: number) =>
  localToWorld(B5_FRAME.center, B5_FRAME.angle, lx, ly);
const b6Pt = (lx: number, ly: number) =>
  localToWorld(B6_FRAME.center, B6_FRAME.angle, lx, ly);
const boysPt = (lx: number, ly: number) =>
  localToWorld(BOYS_COLLEGE_FRAME.center, BOYS_COLLEGE_FRAME.angle, lx, ly);
const cafePt = (lx: number, ly: number) =>
  localToWorld(CAFE_FRAME.center, CAFE_FRAME.angle, lx, ly);
const girlsPt = (lx: number, ly: number) =>
  localToWorld(GIRLS_COLLEGE_FRAME.center, GIRLS_COLLEGE_FRAME.angle, lx, ly);

/**
 * 12 verified anonymized campus buildings and landmarks.
 * Note: The non-interactive hatched utility structure southeast of Blok 5 is intentionally excluded.
 */
export const CAMPUS_BUILDINGS: CampusBuilding[] = [
  {
    id: 'B1',
    name: 'Blok 1 (B1)',
    shortLabel: 'B1',
    subLabel: 'Blok 1',
    category: 'academic',
    activityArea: 'Class',
    polygon: rectPolygon(B1_FRAME.center, B1_FRAME.angle, 292, 106),
    labelAnchor: { x: 470, y: 238, rotation: 33 },
    entryNodeIds: ['n_b1_sw_outer', 'n_b1_se_outer', 'n_b1_b2_bridge_w'],
    plannedDispenserSlots: 2,
    description:
      'Northwestern academic block featuring a dual-courtyard interior walkway and three waiting gazebos.',
  },
  {
    id: 'B2',
    name: 'Blok 2 (B2)',
    shortLabel: 'B2',
    subLabel: 'Blok 2',
    category: 'academic',
    activityArea: 'Class',
    polygon: rectPolygon(B2_FRAME.center, B2_FRAME.angle, 184, 152),
    labelAnchor: { x: 726, y: 274, rotation: 0 },
    entryNodeIds: ['n_b2_nw_mid', 'n_b2_se_mid', 'n_b2_sw_entry'],
    plannedDispenserSlots: 1,
    description:
      'Central academic courtyard block anchored by the largest campus waiting hub inside its interior walkway loop.',
  },
  {
    id: 'B3',
    name: 'Blok 3 + Library (B3)',
    shortLabel: 'B3 + Library',
    subLabel: 'Blok 3',
    category: 'academic',
    activityArea: 'Class',
    polygon: rectPolygon(B3_FRAME.center, B3_FRAME.angle, 252, 100),
    labelAnchor: { x: 356, y: 430, rotation: 33 },
    entryNodeIds: ['n_b3_ne_west', 'n_b3_ne_east', 'n_b3_mainhall_link'],
    plannedDispenserSlots: 4,
    description:
      'Academic and library wing bridging Main Hall to the central pedestrian spine with two interior waiting gazebos.',
  },
  {
    id: 'B4',
    name: 'Blok 4 (B4)',
    shortLabel: 'B4',
    subLabel: 'Blok 4',
    category: 'academic',
    activityArea: 'Class',
    polygon: rectPolygon(B4_FRAME.center, B4_FRAME.angle, 136, 134),
    labelAnchor: { x: 520, y: 614, rotation: 0 },
    entryNodeIds: ['n_b4_east_entry', 'n_b4_nw_corner'],
    plannedDispenserSlots: 1,
    description:
      'Southwestern academic block south of the Mosque with two interior waiting gazebos and direct access to Blok 5.',
  },
  {
    id: 'B5',
    name: 'Blok 5 (B5)',
    shortLabel: 'B5',
    subLabel: 'Blok 5',
    category: 'academic',
    activityArea: 'Class',
    polygon: rectPolygon(B5_FRAME.center, B5_FRAME.angle, 156, 76),
    labelAnchor: { x: 682, y: 638, rotation: -56 },
    entryNodeIds: ['n_b5_west_entry', 'n_b5_ne_in'],
    plannedDispenserSlots: 1,
    description:
      'Southern academic block aligned along the lower spine, linked to Blok 4 and shortcut trails around the Mosque.',
  },
  {
    id: 'B6',
    name: 'Blok 6 (B6)',
    shortLabel: 'B6',
    subLabel: 'Blok 6',
    category: 'academic',
    activityArea: 'Class',
    polygon: [
      b6Pt(-126, -42),
      b6Pt(126, -42),
      b6Pt(126, 44),
      b6Pt(44, 44),
      b6Pt(44, 16),
      b6Pt(-40, 16),
      b6Pt(-40, 62),
      b6Pt(-126, 62),
    ],
    labelAnchor: { x: 850, y: 404, rotation: -56 },
    entryNodeIds: ['n_b6_nw_bridge', 'n_b6_sw_exit', 'n_b6_east_shortcut_start'],
    plannedDispenserSlots: 6,
    description:
      'Eastern academic block with three interior waiting gazebos and direct shortcut paths toward the residential zone.',
  },
  {
    id: 'MAIN_HALL',
    name: 'Main Hall',
    shortLabel: 'Main Hall',
    category: 'landmark',
    activityArea: 'Class',
    polygon: rectPolygon(MAIN_HALL_FRAME.center, MAIN_HALL_FRAME.angle, 148, 132),
    labelAnchor: { x: 224, y: 486, rotation: 0 },
    entryNodeIds: ['n_mainhall_entry'],
    plannedDispenserSlots: 0,
    description:
      'Primary campus assembly landmark on the western flank above the terraced amphitheater steps.',
  },
  {
    id: 'MOSQUE',
    name: 'Mosque',
    shortLabel: 'Mosque',
    category: 'landmark',
    activityArea: 'Mosque',
    polygon: [
      mosquePt(-62, -26),
      mosquePt(-24, -26),
      mosquePt(-24, -52),
      mosquePt(26, -52),
      mosquePt(26, -26),
      mosquePt(52, -26),
      mosquePt(52, 36),
      mosquePt(-62, 36),
    ],
    secondaryPolygons: [
      [
        mosquePt(-50, 36),
        mosquePt(14, 36),
        mosquePt(14, 84),
        mosquePt(-50, 84),
      ],
    ],
    labelAnchor: { x: 595, y: 460, rotation: -56 },
    entryNodeIds: ['n_mosque_east_entry', 'n_mosque_south_path'],
    plannedDispenserSlots: 0,
    description:
      'Central campus Mosque framed by the main diagonal footpath to the northeast and shortcut desire lines along its western and southern flanks.',
  },
  {
    id: 'MOSQUE_SHELTER',
    name: 'Mosque Shelter',
    shortLabel: 'Mosque Shelter',
    category: 'landmark',
    activityArea: 'Waiting Gazebo',
    polygon: rectPolygon(SHELTER_FRAME.center, SHELTER_FRAME.angle, 24, 34),
    labelAnchor: { x: 684, y: 406, rotation: 0 },
    entryNodeIds: ['n_spine_shelter'],
    plannedDispenserSlots: 0,
    description:
      'Standalone covered shelter positioned directly northeast of the Mosque along the main pedestrian corridor facing Blok 2.',
  },
  {
    id: 'CAFE',
    name: 'Cafe',
    shortLabel: 'Cafe',
    category: 'social',
    activityArea: 'Cafe',
    polygon: rectPolygon(CAFE_FRAME.center, CAFE_FRAME.angle, 64, 96),
    labelAnchor: { x: 1230, y: 468, rotation: 0 },
    entryNodeIds: ['n_cafe_west_corridor', 'n_cafe_north_junc', 'n_cafe_south_bend'],
    plannedDispenserSlots: 0,
    description:
      'Campus dining hub situated directly between Boys\' Residential College (north) and Girls\' Residential College (south).',
  },
  {
    id: 'BOYS_COLLEGE',
    name: "Boys' Residential College",
    shortLabel: "Boys' Residential College",
    category: 'residential',
    activityArea: 'Residential College',
    polygon: rectPolygon(
      BOYS_COLLEGE_FRAME.center,
      BOYS_COLLEGE_FRAME.angle,
      122,
      120,
    ),
    labelAnchor: { x: 1278, y: 344, rotation: 0 },
    entryNodeIds: ['n_boys_entry', 'n_cafe_north_junc'],
    plannedDispenserSlots: 15,
    description:
      'Upper/north residential college situated directly above the Cafe at the eastern terminal of the green shortcut corridor.',
  },
  {
    id: 'GIRLS_COLLEGE',
    name: "Girls' Residential College",
    shortLabel: "Girls' Residential College",
    category: 'residential',
    activityArea: 'Residential College',
    polygon: rectPolygon(
      GIRLS_COLLEGE_FRAME.center,
      GIRLS_COLLEGE_FRAME.angle,
      146,
      144,
    ),
    labelAnchor: { x: 1244, y: 664, rotation: 0 },
    entryNodeIds: ['n_girls_corner', 'n_girls_entry'],
    plannedDispenserSlots: 8,
    description:
      'Lower/south residential college positioned directly below the Cafe along the southern main footpath bend.',
  },
];

/**
 * Structured pedestrian graph nodes spanning all yellow main footpaths
 * and green shortcut footpaths. Ready for Phase 3 Dijkstra/A* routing.
 */
const RAW_NODES: GraphNode[] = [
  // --- Blok 1 (B1) interior & perimeter ---
  { id: 'n_b1_nw_spur', ...b1Pt(-142, -8), kind: 'corridor', zoneId: 'B1' },
  { id: 'n_b1_nw_in', ...b1Pt(-114, -30), kind: 'corridor', zoneId: 'B1' },
  { id: 'n_b1_mid_n', ...b1Pt(20, -30), kind: 'junction', zoneId: 'B1' },
  { id: 'n_b1_ne_pin', ...b1Pt(62, -30), kind: 'gazebo_anchor', zoneId: 'B1' },
  { id: 'n_b1_ne_in', ...b1Pt(122, -30), kind: 'corridor', zoneId: 'B1' },
  { id: 'n_b1_se_in', ...b1Pt(122, 32), kind: 'corridor', zoneId: 'B1' },
  { id: 'n_b1_south_pin', ...b1Pt(38, 32), kind: 'gazebo_anchor', zoneId: 'B1' },
  { id: 'n_b1_mid_s', ...b1Pt(20, 32), kind: 'junction', zoneId: 'B1' },
  { id: 'n_b1_west_pin', ...b1Pt(-66, 32), kind: 'gazebo_anchor', zoneId: 'B1' },
  { id: 'n_b1_sw_in', ...b1Pt(-114, 32), kind: 'corridor', zoneId: 'B1' },
  { id: 'n_b1_sw_outer', ...b1Pt(-144, 62), kind: 'corridor', zoneId: 'B1' },
  { id: 'n_b1_shortcut_junc', ...b1Pt(-48, 62), kind: 'junction', zoneId: 'B1' },
  { id: 'n_b1_se_outer', ...b1Pt(138, 62), kind: 'junction', zoneId: 'B1' },
  { id: 'n_b1_b2_bridge_w', ...b1Pt(146, -12), kind: 'entrance', zoneId: 'B1' },

  // --- Blok 2 (B2) interior loop & bridges ---
  { id: 'n_b2_nw_corner', ...b2Pt(62, -48), kind: 'corridor', zoneId: 'B2' },
  { id: 'n_b2_nw_mid', ...b2Pt(14, -48), kind: 'entrance', zoneId: 'B2' },
  { id: 'n_b2_sw_corner', ...b2Pt(-62, -48), kind: 'corridor', zoneId: 'B2' },
  { id: 'n_b2_sw_entry', ...b2Pt(-62, -4), kind: 'entrance', zoneId: 'B2' },
  { id: 'n_b2_s_corner', ...b2Pt(-62, 48), kind: 'corridor', zoneId: 'B2' },
  { id: 'n_b2_se_mid', ...b2Pt(10, 48), kind: 'entrance', zoneId: 'B2' },
  { id: 'n_b2_ne_corner', ...b2Pt(62, 48), kind: 'corridor', zoneId: 'B2' },
  { id: 'n_b2_center_hub', ...b2Pt(0, 0), kind: 'gazebo_anchor', zoneId: 'B2' },

  // --- Blok 3 + Library (B3) & Main Hall ---
  { id: 'n_b3_ne_west', ...b3Pt(-126, -58), kind: 'corridor', zoneId: 'B3' },
  { id: 'n_b3_ne_north_spur', ...b3Pt(-46, -58), kind: 'junction', zoneId: 'B3' },
  { id: 'n_b3_north_pin', ...b3Pt(-46, -16), kind: 'gazebo_anchor', zoneId: 'B3' },
  { id: 'n_b3_ne_shortcut_w', ...b3Pt(-16, -58), kind: 'junction', zoneId: 'B3' },
  { id: 'n_b3_ne_lib_spur', ...b3Pt(30, -58), kind: 'junction', zoneId: 'B3' },
  { id: 'n_b3_library_pin', ...b3Pt(30, 8), kind: 'gazebo_anchor', zoneId: 'B3' },
  { id: 'n_b3_ne_shortcut_e', ...b3Pt(48, -58), kind: 'junction', zoneId: 'B3' },
  { id: 'n_b3_ne_east', ...b3Pt(132, -58), kind: 'junction', zoneId: 'B3' },
  { id: 'n_b3_mainhall_link', ...b3Pt(-126, 48), kind: 'entrance', zoneId: 'B3' },
  { id: 'n_mainhall_entry', ...mainHallPt(-32, -66), kind: 'entrance', zoneId: 'MAIN_HALL' },

  // --- Central Main Yellow Spine & Mosque / Shelter ---
  { id: 'n_spine_b1_b2', x: 604, y: 368, kind: 'junction' },
  { id: 'n_spine_shelter', ...shelterPt(0, 0), kind: 'gazebo_anchor', zoneId: 'MOSQUE_SHELTER' },
  { id: 'n_mosque_east_entry', ...mosquePt(30, 24), kind: 'gazebo_anchor', zoneId: 'MOSQUE' },
  { id: 'n_spine_mosque_se', x: 732, y: 460, kind: 'junction' },
  { id: 'n_spine_mid', x: 758, y: 478, kind: 'junction' },
  { id: 'n_spine_b6_link', x: 794, y: 504, kind: 'junction' },
  { id: 'n_spine_b5_link', x: 822, y: 525, kind: 'junction' },
  { id: 'n_spine_shortcut_merge', x: 862, y: 556, kind: 'junction' },
  { id: 'n_spine_south_v', x: 966, y: 656, kind: 'junction' },
  { id: 'n_spine_east_turn', x: 1038, y: 574, kind: 'junction' },
  { id: 'n_spine_east_shortcut_join', x: 1086, y: 574, kind: 'junction' },

  // --- Blok 4 (B4) interior & links ---
  { id: 'n_b4_nw_corner', ...b4Pt(26, -44), kind: 'corridor', zoneId: 'B4' },
  { id: 'n_b4_nw_pin', ...b4Pt(-4, -44), kind: 'gazebo_anchor', zoneId: 'B4' },
  { id: 'n_b4_mid', ...b4Pt(26, 4), kind: 'junction', zoneId: 'B4' },
  { id: 'n_b4_se_corner', ...b4Pt(26, 46), kind: 'corridor', zoneId: 'B4' },
  { id: 'n_b4_se_pin', ...b4Pt(-24, 46), kind: 'gazebo_anchor', zoneId: 'B4' },
  { id: 'n_b4_east_entry', ...b4Pt(26, 68), kind: 'entrance', zoneId: 'B4' },
  { id: 'n_b4_b5_mid', x: 624, y: 617, kind: 'junction' },

  // --- Blok 5 (B5) interior loop & links ---
  { id: 'n_b5_west_entry', ...b5Pt(10, -38), kind: 'entrance', zoneId: 'B5' },
  { id: 'n_b5_nw_in', ...b5Pt(52, -18), kind: 'corridor', zoneId: 'B5' },
  { id: 'n_b5_ne_pin', ...b5Pt(52, 0), kind: 'gazebo_anchor', zoneId: 'B5' },
  { id: 'n_b5_ne_in', ...b5Pt(52, 18), kind: 'corridor', zoneId: 'B5' },
  { id: 'n_b5_se_in', ...b5Pt(-54, 18), kind: 'corridor', zoneId: 'B5' },
  { id: 'n_b5_sw_pin', ...b5Pt(-54, 0), kind: 'gazebo_anchor', zoneId: 'B5' },
  { id: 'n_b5_sw_in', ...b5Pt(-54, -18), kind: 'corridor', zoneId: 'B5' },

  // --- Blok 6 (B6) interior loop & bridges ---
  { id: 'n_b6_ne_w', ...b6Pt(102, -20), kind: 'corridor', zoneId: 'B6' },
  { id: 'n_b6_ne_pin', ...b6Pt(102, -3), kind: 'gazebo_anchor', zoneId: 'B6' },
  { id: 'n_b6_ne_e', ...b6Pt(102, 14), kind: 'corridor', zoneId: 'B6' },
  { id: 'n_b6_nw_bridge', ...b6Pt(24, -20), kind: 'entrance', zoneId: 'B6' },
  { id: 'n_b6_center_pin', ...b6Pt(8, -4), kind: 'gazebo_anchor', zoneId: 'B6' },
  { id: 'n_b6_east_shortcut_start', ...b6Pt(-6, 14), kind: 'entrance', zoneId: 'B6' },
  { id: 'n_b6_sw_w', ...b6Pt(-102, -20), kind: 'corridor', zoneId: 'B6' },
  { id: 'n_b6_sw_pin', ...b6Pt(-102, -3), kind: 'gazebo_anchor', zoneId: 'B6' },
  { id: 'n_b6_sw_e', ...b6Pt(-102, 14), kind: 'corridor', zoneId: 'B6' },
  { id: 'n_b6_sw_exit', ...b6Pt(-126, -4), kind: 'entrance', zoneId: 'B6' },

  // --- Green shortcut network junctions ---
  { id: 'n_sc_mosque_nw', x: 562, y: 378, kind: 'junction' },
  { id: 'n_sc_mosque_w_top', x: 538, y: 444, kind: 'junction' },
  { id: 'n_sc_mosque_sw', x: 502, y: 498, kind: 'junction' },
  { id: 'n_mosque_south_path', x: 634, y: 588, kind: 'junction' },
  { id: 'n_sc_b5_east', x: 736, y: 618, kind: 'junction' },
  { id: 'n_sc_east_hub', x: 984, y: 452, kind: 'junction' },
  { id: 'n_sc_east_split', x: 1034, y: 472, kind: 'junction' },

  // --- Right-side Cafe & Residential College corridor ---
  { id: 'n_boys_entry', ...boysPt(-56, 2), kind: 'entrance', zoneId: 'BOYS_COLLEGE' },
  { id: 'n_cafe_north_junc', x: 1218, y: 388, kind: 'gazebo_anchor', zoneId: 'BOYS_COLLEGE' },
  { id: 'n_cafe_west_corridor', ...cafePt(-32, 0), kind: 'entrance', zoneId: 'CAFE' },
  { id: 'n_cafe_south_bend', x: 1176, y: 574, kind: 'gazebo_anchor', zoneId: 'CAFE' },
  { id: 'n_girls_corner', x: 1184, y: 600, kind: 'gazebo_anchor', zoneId: 'GIRLS_COLLEGE' },
  { id: 'n_girls_entry', ...girlsPt(-62, -24), kind: 'entrance', zoneId: 'GIRLS_COLLEGE' },
];

const RAW_EDGES: GraphEdge[] = [
  // --- YELLOW MAIN FOOTPATHS ---
  // Blok 1 interior loop + divider + exterior SW corridor
  { id: 'e_b1_spur', from: 'n_b1_nw_spur', to: 'n_b1_nw_in', pathType: 'main' },
  { id: 'e_b1_n1', from: 'n_b1_nw_in', to: 'n_b1_mid_n', pathType: 'main' },
  { id: 'e_b1_n2', from: 'n_b1_mid_n', to: 'n_b1_ne_pin', pathType: 'main' },
  { id: 'e_b1_n3', from: 'n_b1_ne_pin', to: 'n_b1_ne_in', pathType: 'main' },
  { id: 'e_b1_e', from: 'n_b1_ne_in', to: 'n_b1_se_in', pathType: 'main' },
  { id: 'e_b1_s1', from: 'n_b1_se_in', to: 'n_b1_south_pin', pathType: 'main' },
  { id: 'e_b1_s2', from: 'n_b1_south_pin', to: 'n_b1_mid_s', pathType: 'main' },
  { id: 'e_b1_s3', from: 'n_b1_mid_s', to: 'n_b1_west_pin', pathType: 'main' },
  { id: 'e_b1_s4', from: 'n_b1_west_pin', to: 'n_b1_sw_in', pathType: 'main' },
  { id: 'e_b1_w', from: 'n_b1_sw_in', to: 'n_b1_nw_in', pathType: 'main' },
  { id: 'e_b1_divider', from: 'n_b1_mid_n', to: 'n_b1_mid_s', pathType: 'main' },
  { id: 'e_b1_outer1', from: 'n_b1_sw_outer', to: 'n_b1_shortcut_junc', pathType: 'main' },
  { id: 'e_b1_outer2', from: 'n_b1_shortcut_junc', to: 'n_b1_se_outer', pathType: 'main' },
  { id: 'e_b1_in_to_out', from: 'n_b1_se_in', to: 'n_b1_se_outer', pathType: 'main' },
  { id: 'e_b1_to_spine', from: 'n_b1_se_outer', to: 'n_spine_b1_b2', pathType: 'main' },

  // B1 <-> B2 bridge
  { id: 'e_b1_bridge_in', from: 'n_b1_ne_in', to: 'n_b1_b2_bridge_w', pathType: 'main' },
  { id: 'e_b1_b2_bridge', from: 'n_b1_b2_bridge_w', to: 'n_b2_nw_mid', pathType: 'main' },

  // Blok 2 interior loop & bridges
  { id: 'e_b2_nw1', from: 'n_b2_nw_corner', to: 'n_b2_nw_mid', pathType: 'main' },
  { id: 'e_b2_nw2', from: 'n_b2_nw_mid', to: 'n_b2_sw_corner', pathType: 'main' },
  { id: 'e_b2_sw1', from: 'n_b2_sw_corner', to: 'n_b2_sw_entry', pathType: 'main' },
  { id: 'e_b2_sw2', from: 'n_b2_sw_entry', to: 'n_b2_s_corner', pathType: 'main' },
  { id: 'e_b2_se1', from: 'n_b2_s_corner', to: 'n_b2_se_mid', pathType: 'main' },
  { id: 'e_b2_se2', from: 'n_b2_se_mid', to: 'n_b2_ne_corner', pathType: 'main' },
  { id: 'e_b2_ne', from: 'n_b2_ne_corner', to: 'n_b2_nw_corner', pathType: 'main' },
  { id: 'e_b2_hub_link', from: 'n_b2_sw_entry', to: 'n_b2_center_hub', pathType: 'main' },
  { id: 'e_b2_to_shelter', from: 'n_b2_sw_entry', to: 'n_spine_shelter', pathType: 'main' },
  { id: 'e_b2_b6_bridge', from: 'n_b2_se_mid', to: 'n_b6_nw_bridge', pathType: 'main' },

  // Blok 3 + Library & Main Hall
  { id: 'e_b3_ne1', from: 'n_b3_ne_west', to: 'n_b3_ne_north_spur', pathType: 'main' },
  { id: 'e_b3_ne2', from: 'n_b3_ne_north_spur', to: 'n_b3_ne_shortcut_w', pathType: 'main' },
  { id: 'e_b3_ne3', from: 'n_b3_ne_shortcut_w', to: 'n_b3_ne_lib_spur', pathType: 'main' },
  { id: 'e_b3_ne4', from: 'n_b3_ne_lib_spur', to: 'n_b3_ne_shortcut_e', pathType: 'main' },
  { id: 'e_b3_ne5', from: 'n_b3_ne_shortcut_e', to: 'n_b3_ne_east', pathType: 'main' },
  { id: 'e_b3_spur_north', from: 'n_b3_ne_north_spur', to: 'n_b3_north_pin', pathType: 'main' },
  { id: 'e_b3_spur_library', from: 'n_b3_ne_lib_spur', to: 'n_b3_library_pin', pathType: 'main' },
  { id: 'e_b3_west_edge', from: 'n_b3_ne_west', to: 'n_b3_mainhall_link', pathType: 'main' },
  { id: 'e_b3_mainhall', from: 'n_b3_mainhall_link', to: 'n_mainhall_entry', pathType: 'main' },

  // Central Main Spine (NW to SE, then east to Cafe/Residential corridor)
  { id: 'e_spine_1', from: 'n_spine_b1_b2', to: 'n_spine_shelter', pathType: 'main' },
  { id: 'e_mosque_link', from: 'n_spine_shelter', to: 'n_mosque_east_entry', pathType: 'main' },
  { id: 'e_spine_2a', from: 'n_spine_shelter', to: 'n_spine_mosque_se', pathType: 'main' },
  { id: 'e_spine_2b', from: 'n_spine_mosque_se', to: 'n_spine_mid', pathType: 'main' },
  { id: 'e_spine_3', from: 'n_spine_mid', to: 'n_spine_b6_link', pathType: 'main' },
  { id: 'e_spine_4', from: 'n_spine_b6_link', to: 'n_spine_b5_link', pathType: 'main' },
  { id: 'e_spine_5', from: 'n_spine_b5_link', to: 'n_spine_shortcut_merge', pathType: 'main' },
  { id: 'e_spine_6', from: 'n_spine_shortcut_merge', to: 'n_spine_south_v', pathType: 'main' },
  { id: 'e_spine_7', from: 'n_spine_south_v', to: 'n_spine_east_turn', pathType: 'main' },
  { id: 'e_spine_8', from: 'n_spine_east_turn', to: 'n_spine_east_shortcut_join', pathType: 'main' },
  { id: 'e_spine_9', from: 'n_spine_east_shortcut_join', to: 'n_cafe_south_bend', pathType: 'main' },

  // Right-side Cafe & Residential College vertical yellow corridor
  { id: 'e_res_1', from: 'n_boys_entry', to: 'n_cafe_north_junc', pathType: 'main' },
  { id: 'e_res_2', from: 'n_cafe_north_junc', to: 'n_cafe_west_corridor', pathType: 'main' },
  { id: 'e_res_3', from: 'n_cafe_west_corridor', to: 'n_cafe_south_bend', pathType: 'main' },
  { id: 'e_res_4', from: 'n_cafe_south_bend', to: 'n_girls_corner', pathType: 'main' },
  { id: 'e_res_5', from: 'n_girls_corner', to: 'n_girls_entry', pathType: 'main' },

  // Blok 4 interior & link to Blok 5
  { id: 'e_b4_1', from: 'n_b4_nw_pin', to: 'n_b4_nw_corner', pathType: 'main' },
  { id: 'e_b4_2', from: 'n_b4_nw_corner', to: 'n_b4_mid', pathType: 'main' },
  { id: 'e_b4_3', from: 'n_b4_mid', to: 'n_b4_se_corner', pathType: 'main' },
  { id: 'e_b4_4', from: 'n_b4_se_corner', to: 'n_b4_se_pin', pathType: 'main' },
  { id: 'e_b4_5', from: 'n_b4_se_corner', to: 'n_b4_east_entry', pathType: 'main' },
  { id: 'e_b4_b5_link_1', from: 'n_b4_east_entry', to: 'n_b4_b5_mid', pathType: 'main' },
  { id: 'e_b4_b5_link_2', from: 'n_b4_b5_mid', to: 'n_b5_west_entry', pathType: 'main' },

  // Blok 5 interior loop
  { id: 'e_b5_in_entry', from: 'n_b5_west_entry', to: 'n_b5_nw_in', pathType: 'main' },
  { id: 'e_b5_n', from: 'n_b5_nw_in', to: 'n_b5_ne_pin', pathType: 'main' },
  { id: 'e_b5_ne', from: 'n_b5_ne_pin', to: 'n_b5_ne_in', pathType: 'main' },
  { id: 'e_b5_e', from: 'n_b5_ne_in', to: 'n_b5_se_in', pathType: 'main' },
  { id: 'e_b5_s', from: 'n_b5_se_in', to: 'n_b5_sw_pin', pathType: 'main' },
  { id: 'e_b5_sw', from: 'n_b5_sw_pin', to: 'n_b5_sw_in', pathType: 'main' },
  { id: 'e_b5_w', from: 'n_b5_sw_in', to: 'n_b5_nw_in', pathType: 'main' },

  // Blok 6 interior loop & spine link
  { id: 'e_b6_n1', from: 'n_b6_ne_w', to: 'n_b6_ne_pin', pathType: 'main' },
  { id: 'e_b6_n2', from: 'n_b6_ne_pin', to: 'n_b6_ne_e', pathType: 'main' },
  { id: 'e_b6_nw1', from: 'n_b6_ne_w', to: 'n_b6_nw_bridge', pathType: 'main' },
  { id: 'e_b6_nw2', from: 'n_b6_nw_bridge', to: 'n_b6_sw_w', pathType: 'main' },
  { id: 'e_b6_e1', from: 'n_b6_ne_e', to: 'n_b6_east_shortcut_start', pathType: 'main' },
  { id: 'e_b6_e2', from: 'n_b6_east_shortcut_start', to: 'n_b6_sw_e', pathType: 'main' },
  { id: 'e_b6_center', from: 'n_b6_nw_bridge', to: 'n_b6_center_pin', pathType: 'main' },
  { id: 'e_b6_center2', from: 'n_b6_center_pin', to: 'n_b6_east_shortcut_start', pathType: 'main' },
  { id: 'e_b6_s1', from: 'n_b6_sw_w', to: 'n_b6_sw_pin', pathType: 'main' },
  { id: 'e_b6_s2', from: 'n_b6_sw_pin', to: 'n_b6_sw_e', pathType: 'main' },
  { id: 'e_b6_exit_1', from: 'n_b6_sw_pin', to: 'n_b6_sw_exit', pathType: 'main' },
  { id: 'e_b6_exit_2', from: 'n_b6_sw_exit', to: 'n_spine_b6_link', pathType: 'main' },

  // --- GREEN SHORTCUT FOOTPATHS (DESIRE LINES) ---
  // Courtyard shortcuts between B1 and B3
  {
    id: 'e_sc_b1_b3_west',
    from: 'n_b1_shortcut_junc',
    to: 'n_b3_ne_shortcut_w',
    pathType: 'shortcut',
    waypoints: [{ x: 428, y: 318 }],
  },
  {
    id: 'e_sc_b1_b3_east',
    from: 'n_b3_ne_shortcut_e',
    to: 'n_sc_mosque_nw',
    pathType: 'shortcut',
    waypoints: [{ x: 512, y: 356 }],
  },
  // Mosque north/west/south curving desire lines
  {
    id: 'e_sc_mosque_north',
    from: 'n_sc_mosque_nw',
    to: 'n_spine_shelter',
    pathType: 'shortcut',
    waypoints: [
      { x: 604, y: 368 },
      { x: 644, y: 394 },
    ],
  },
  {
    id: 'e_sc_mosque_west_entry',
    from: 'n_b3_ne_east',
    to: 'n_sc_mosque_w_top',
    pathType: 'shortcut',
  },
  {
    id: 'e_sc_mosque_west_flank',
    from: 'n_sc_mosque_w_top',
    to: 'n_sc_mosque_sw',
    pathType: 'shortcut',
  },
  {
    id: 'e_sc_mosque_south_flank',
    from: 'n_sc_mosque_sw',
    to: 'n_mosque_south_path',
    pathType: 'shortcut',
  },
  {
    id: 'e_sc_mosque_to_spine',
    from: 'n_mosque_south_path',
    to: 'n_spine_mosque_se',
    pathType: 'shortcut',
  },
  {
    id: 'e_sc_b4_b5_south',
    from: 'n_mosque_south_path',
    to: 'n_b4_b5_mid',
    pathType: 'shortcut',
  },
  {
    id: 'e_sc_b5_east_trail',
    from: 'n_sc_b5_east',
    to: 'n_spine_b5_link',
    pathType: 'shortcut',
    waypoints: [{ x: 778, y: 572 }],
  },
  {
    id: 'e_sc_b5_east_join',
    from: 'n_b5_ne_in',
    to: 'n_sc_b5_east',
    pathType: 'shortcut',
  },

  // East lawn shortcut network (Blok 6 -> Boys' Residential College / Cafe North & South)
  {
    id: 'e_sc_b6_to_hub',
    from: 'n_b6_east_shortcut_start',
    to: 'n_sc_east_hub',
    pathType: 'shortcut',
    waypoints: [{ x: 930, y: 428 }],
  },
  {
    id: 'e_sc_hub_to_boys_cafe',
    from: 'n_sc_east_hub',
    to: 'n_cafe_north_junc',
    pathType: 'shortcut',
    waypoints: [
      { x: 1038, y: 378 },
      { x: 1146, y: 372 },
    ],
  },
  {
    id: 'e_sc_hub_to_split',
    from: 'n_sc_east_hub',
    to: 'n_sc_east_split',
    pathType: 'shortcut',
  },
  {
    id: 'e_sc_split_to_south_path',
    from: 'n_sc_east_split',
    to: 'n_spine_east_shortcut_join',
    pathType: 'shortcut',
    waypoints: [
      { x: 1094, y: 496 },
      { x: 1094, y: 536 },
    ],
  },
  {
    id: 'e_sc_split_to_spine',
    from: 'n_sc_east_split',
    to: 'n_spine_shortcut_merge',
    pathType: 'shortcut',
    waypoints: [{ x: 954, y: 526 }],
  },
];

function computeEdgeLength(
  nodes: Record<string, GraphNode>,
  edge: GraphEdge,
): number {
  const fromNode = nodes[edge.from];
  const toNode = nodes[edge.to];
  if (!fromNode || !toNode) return 0;

  const points: Point2D[] = [
    { x: fromNode.x, y: fromNode.y },
    ...(edge.waypoints ?? []),
    { x: toNode.x, y: toNode.y },
  ];

  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    total += Math.hypot(dx, dy);
  }
  return Math.round(total * 10) / 10;
}

function buildCampusGraph(
  rawNodes: GraphNode[],
  rawEdges: GraphEdge[],
): CampusGraph {
  const nodes: Record<string, GraphNode> = {};
  const adjacency: Record<string, GraphAdjacencyEntry[]> = {};

  for (const node of rawNodes) {
    nodes[node.id] = node;
    adjacency[node.id] = [];
  }

  for (const edge of rawEdges) {
    const length = computeEdgeLength(nodes, edge);
    adjacency[edge.from]?.push({
      edgeId: edge.id,
      targetNodeId: edge.to,
      pathType: edge.pathType,
      length,
    });
    adjacency[edge.to]?.push({
      edgeId: edge.id,
      targetNodeId: edge.from,
      pathType: edge.pathType,
      length,
    });
  }

  return { nodes, edges: rawEdges, adjacency };
}

export const CAMPUS_GRAPH: CampusGraph = buildCampusGraph(RAW_NODES, RAW_EDGES);

/**
 * All 18 sketch-verified waiting gazebos & "Common Wait for Friend" pinpoints.
 * 14 inside buildings + 4 outside buildings.
 */
export const WAITING_SPOTS: WaitingSpot[] = [
  {
    index: 1,
    id: 'gazebo_B1_west',
    zone: 'Blok 1 (B1)',
    buildingId: 'B1',
    inBuilding: true,
    spotType: 'waiting_gazebo',
    label: 'B1 West Gazebo',
    position: b1Pt(-66, 32),
    nearestNodeId: 'n_b1_west_pin',
    locationDescription:
      'Inside Blok 1 along the lower-left (west) yellow interior footpath.',
  },
  {
    index: 2,
    id: 'gazebo_B1_south',
    zone: 'Blok 1 (B1)',
    buildingId: 'B1',
    inBuilding: true,
    spotType: 'waiting_gazebo',
    label: 'B1 South Gazebo',
    position: b1Pt(38, 32),
    nearestNodeId: 'n_b1_south_pin',
    locationDescription:
      'Inside Blok 1 along the lower-middle (south) yellow interior footpath.',
  },
  {
    index: 3,
    id: 'gazebo_B1_northeast',
    zone: 'Blok 1 (B1)',
    buildingId: 'B1',
    inBuilding: true,
    spotType: 'waiting_gazebo',
    label: 'B1 NE Gazebo',
    position: b1Pt(62, -30),
    nearestNodeId: 'n_b1_ne_pin',
    locationDescription:
      'Inside Blok 1 along the upper-right (northeast) yellow interior footpath.',
  },
  {
    index: 4,
    id: 'gazebo_B2_center_hub',
    zone: 'Blok 2 (B2)',
    buildingId: 'B2',
    inBuilding: true,
    spotType: 'waiting_gazebo_large',
    label: 'B2 Central Hub',
    position: b2Pt(0, 0),
    nearestNodeId: 'n_b2_center_hub',
    locationDescription:
      'Center of Blok 2 inside the yellow footpath loop (major central gathering hub).',
  },
  {
    index: 5,
    id: 'gazebo_B3_north',
    zone: 'Blok 3 + Library (B3)',
    buildingId: 'B3',
    inBuilding: true,
    spotType: 'waiting_gazebo',
    label: 'B3 Upper Gazebo',
    position: b3Pt(-46, -16),
    nearestNodeId: 'n_b3_north_pin',
    locationDescription:
      'Inside Blok 3 upper-left section along the interior walkway.',
  },
  {
    index: 6,
    id: 'gazebo_B3_library',
    zone: 'Blok 3 + Library (B3)',
    buildingId: 'B3',
    inBuilding: true,
    spotType: 'waiting_gazebo',
    label: 'B3 Library Gazebo',
    position: b3Pt(30, 8),
    nearestNodeId: 'n_b3_library_pin',
    locationDescription:
      'Inside Blok 3 + Library central area directly beside the Library wing.',
  },
  {
    index: 7,
    id: 'gazebo_B4_northwest',
    zone: 'Blok 4 (B4)',
    buildingId: 'B4',
    inBuilding: true,
    spotType: 'waiting_gazebo',
    label: 'B4 NW Gazebo',
    position: b4Pt(-4, -44),
    nearestNodeId: 'n_b4_nw_pin',
    locationDescription:
      'Inside Blok 4 along the upper-left (northwest) interior yellow footpath.',
  },
  {
    index: 8,
    id: 'gazebo_B4_southeast',
    zone: 'Blok 4 (B4)',
    buildingId: 'B4',
    inBuilding: true,
    spotType: 'waiting_gazebo',
    label: 'B4 SE Gazebo',
    position: b4Pt(-24, 46),
    nearestNodeId: 'n_b4_se_pin',
    locationDescription:
      'Inside Blok 4 along the lower-right (southeast) interior yellow footpath.',
  },
  {
    index: 9,
    id: 'gazebo_B5_northeast',
    zone: 'Blok 5 (B5)',
    buildingId: 'B5',
    inBuilding: true,
    spotType: 'waiting_gazebo',
    label: 'B5 NE Gazebo',
    position: b5Pt(52, 0),
    nearestNodeId: 'n_b5_ne_pin',
    locationDescription:
      'Inside Blok 5 at the upper-right (northeast) end of the interior yellow loop.',
  },
  {
    index: 10,
    id: 'gazebo_B5_southwest',
    zone: 'Blok 5 (B5)',
    buildingId: 'B5',
    inBuilding: true,
    spotType: 'waiting_gazebo',
    label: 'B5 SW Gazebo',
    position: b5Pt(-54, 0),
    nearestNodeId: 'n_b5_sw_pin',
    locationDescription:
      'Inside Blok 5 at the lower-left (southwest) end of the interior yellow loop.',
  },
  {
    index: 11,
    id: 'gazebo_B6_northeast',
    zone: 'Blok 6 (B6)',
    buildingId: 'B6',
    inBuilding: true,
    spotType: 'waiting_gazebo',
    label: 'B6 NE Gazebo',
    position: b6Pt(102, -3),
    nearestNodeId: 'n_b6_ne_pin',
    locationDescription:
      'Inside Blok 6 at the upper-right (northeast) tip of the interior yellow loop.',
  },
  {
    index: 12,
    id: 'gazebo_B6_center',
    zone: 'Blok 6 (B6)',
    buildingId: 'B6',
    inBuilding: true,
    spotType: 'waiting_gazebo',
    label: 'B6 Center Gazebo',
    position: b6Pt(8, -4),
    nearestNodeId: 'n_b6_center_pin',
    locationDescription:
      'Inside Blok 6 along the central corridor of the interior yellow loop.',
  },
  {
    index: 13,
    id: 'gazebo_B6_southwest',
    zone: 'Blok 6 (B6)',
    buildingId: 'B6',
    inBuilding: true,
    spotType: 'waiting_gazebo',
    label: 'B6 SW Gazebo',
    position: b6Pt(-102, -3),
    nearestNodeId: 'n_b6_sw_pin',
    locationDescription:
      'Inside Blok 6 at the lower-left (southwest) end of the interior yellow loop.',
  },
  {
    index: 14,
    id: 'gazebo_mosque_interior',
    zone: 'Mosque',
    buildingId: 'MOSQUE',
    inBuilding: true,
    spotType: 'waiting_gazebo',
    label: 'Mosque Interior Gazebo',
    position: mosquePt(30, 24),
    nearestNodeId: 'n_mosque_east_entry',
    locationDescription:
      'Inside the Mosque along its eastern edge near the main yellow footpath entrance.',
  },
  {
    index: 15,
    id: 'gazebo_mosque_shelter',
    zone: 'Mosque Shelter',
    buildingId: 'MOSQUE_SHELTER',
    inBuilding: false,
    spotType: 'waiting_gazebo',
    label: 'Mosque NE Shelter',
    position: shelterPt(0, 0),
    nearestNodeId: 'n_spine_shelter',
    locationDescription:
      'Standalone covered shelter directly northeast of the Mosque along the main yellow footpath facing Blok 2.',
  },
  {
    index: 16,
    id: 'wait_cafe_north_junction',
    zone: "Cafe / Boys' Residential College Junction",
    buildingId: null,
    inBuilding: false,
    spotType: 'common_wait_for_friend',
    label: 'Wait for Friend (Cafe North)',
    position: { x: 1218, y: 388 },
    nearestNodeId: 'n_cafe_north_junc',
    locationDescription:
      "North of the Cafe at the southwest corner of Boys' Residential College where the green shortcut meets the yellow main footpath.",
  },
  {
    index: 17,
    id: 'wait_cafe_south_bend',
    zone: 'Cafe / South Main Path Bend',
    buildingId: null,
    inBuilding: false,
    spotType: 'common_wait_for_friend',
    label: 'Wait for Friend (Path Bend)',
    position: { x: 1176, y: 574 },
    nearestNodeId: 'n_cafe_south_bend',
    locationDescription:
      "South of the Cafe at the bend along the yellow main footpath leading toward Girls' Residential College.",
  },
  {
    index: 18,
    id: 'wait_cafe_south_dorm',
    zone: "Cafe / Girls' Residential College Corner",
    buildingId: null,
    inBuilding: false,
    spotType: 'common_wait_for_friend',
    label: 'Wait for Friend (Girls College)',
    position: { x: 1184, y: 600 },
    nearestNodeId: 'n_girls_corner',
    locationDescription:
      "South of the Cafe at the northwest corner of Girls' Residential College directly below the main path bend.",
  },
];

/**
 * Subtle architectural context geometry derived from the hand-drawn sketch:
 * perimeter campus road loop, northwest roundabout, amphitheater terraces south of Main Hall,
 * and organic tree silhouette clusters.
 */
export const BACKGROUND_ROADS: string[] = [
  // Main perimeter loop road starting from roundabout, looping around north, east lawn, south, and west
  'M 262 182 C 330 98 445 78 585 138 C 720 194 872 178 1052 172 C 1152 170 1168 265 1138 398 C 1108 532 1118 672 1035 724 C 950 778 730 758 518 746 C 325 735 162 770 128 638 C 94 502 126 346 218 238',
  // Northwest entry road feeding into roundabout
  'M 12 42 C 74 96 146 154 206 192',
  // Upper-left secondary loop spur near roundabout
  'M 22 68 C 95 42 195 56 266 104 C 244 134 198 150 144 130',
  // Eastern exit road running north of Boys' Residential College
  'M 1052 172 C 1175 170 1292 146 1396 138',
  // Internal east academic-to-residential access lane
  'M 1142 365 L 1118 524 L 1094 524',
  // Subtle eastern access lane behind residential blocks
  'M 1344 404 L 1394 408 M 1368 406 L 1352 544 M 1292 536 L 1396 562',
  // Southern feeder spur extending to lower-right
  'M 950 752 C 1072 786 1196 814 1326 846',
  // Subtle internal campus service link between B1/B2 and northern road
  'M 684 186 L 566 362',
  // Subtle eastern lawn paths/roads beneath shortcuts
  'M 1030 326 L 1144 342 M 1030 326 L 876 544',
];

export const ROUNDABOUT_CENTER = { cx: 238, cy: 210, rOuter: 36, rInner: 18 };

export const AMPHITHEATER_TERRACES: string[] = [
  'M 218 584 Q 302 574 374 624',
  'M 196 614 Q 294 606 376 664',
  'M 186 648 Q 282 652 366 706',
  'M 192 684 Q 268 704 344 736',
];

export const TREE_CLUSTERS: TreeCluster[] = [
  // Northern treeline above campus loop road
  {
    id: 't_n1',
    cx: 356,
    cy: 78,
    blobs: [
      { dx: -12, dy: 2, r: 16 },
      { dx: 10, dy: -4, r: 19 },
      { dx: 26, dy: 6, r: 14 },
    ],
  },
  {
    id: 't_n2',
    cx: 545,
    cy: 84,
    blobs: [
      { dx: -24, dy: 4, r: 19 },
      { dx: 4, dy: -4, r: 22 },
      { dx: 30, dy: 8, r: 18 },
      { dx: 54, dy: 14, r: 17 },
    ],
  },
  {
    id: 't_n3',
    cx: 695,
    cy: 122,
    blobs: [
      { dx: -26, dy: -4, r: 21 },
      { dx: 4, dy: 2, r: 24 },
      { dx: 36, dy: 6, r: 22 },
      { dx: 70, dy: 12, r: 19 },
    ],
  },
  {
    id: 't_n4',
    cx: 862,
    cy: 132,
    blobs: [
      { dx: -28, dy: 2, r: 21 },
      { dx: 2, dy: -6, r: 22 },
      { dx: 34, dy: 0, r: 20 },
      { dx: 68, dy: -2, r: 22 },
    ],
  },
  {
    id: 't_n5',
    cx: 1044,
    cy: 122,
    blobs: [
      { dx: -32, dy: 4, r: 21 },
      { dx: 0, dy: -4, r: 22 },
      { dx: 36, dy: 0, r: 20 },
      { dx: 72, dy: -4, r: 19 },
    ],
  },
  {
    id: 't_n6',
    cx: 1236,
    cy: 112,
    blobs: [
      { dx: -36, dy: 6, r: 20 },
      { dx: 2, dy: 0, r: 22 },
      { dx: 44, dy: -4, r: 21 },
      { dx: 88, dy: -12, r: 19 },
    ],
  },

  // Interior courtyard pocket between B1 and B3
  {
    id: 't_c1',
    cx: 392,
    cy: 302,
    blobs: [
      { dx: -18, dy: -8, r: 13 },
      { dx: 6, dy: 14, r: 11 },
      { dx: 26, dy: 30, r: 10 },
    ],
  },
  {
    id: 't_c2',
    cx: 504,
    cy: 374,
    blobs: [
      { dx: -16, dy: -12, r: 10 },
      { dx: 8, dy: 2, r: 13 },
      { dx: -6, dy: 18, r: 11 },
    ],
  },

  // Pocket northeast of B2 / north of B6
  {
    id: 't_c3',
    cx: 936,
    cy: 234,
    blobs: [
      { dx: -44, dy: -10, r: 18 },
      { dx: -10, dy: 4, r: 20 },
      { dx: 26, dy: -2, r: 19 },
      { dx: 56, dy: 6, r: 17 },
    ],
  },

  // Western perimeter trees near roundabout and Main Hall
  {
    id: 't_w1',
    cx: 166,
    cy: 256,
    blobs: [
      { dx: 4, dy: -26, r: 14 },
      { dx: -8, dy: 30, r: 14 },
      { dx: -14, dy: 64, r: 12 },
    ],
  },
  {
    id: 't_w2',
    cx: 104,
    cy: 568,
    blobs: [
      { dx: -18, dy: -74, r: 18 },
      { dx: 8, dy: 0, r: 17 },
      { dx: 18, dy: 38, r: 16 },
      { dx: 22, dy: 76, r: 15 },
      { dx: 36, dy: 116, r: 14 },
    ],
  },

  // Southern hedgerow below B4 and B5
  {
    id: 't_s1',
    cx: 392,
    cy: 774,
    blobs: [
      { dx: -82, dy: 0, r: 15 },
      { dx: -46, dy: 4, r: 17 },
      { dx: -10, dy: 2, r: 19 },
      { dx: 28, dy: 0, r: 18 },
      { dx: 64, dy: 2, r: 17 },
    ],
  },
  {
    id: 't_s2',
    cx: 604,
    cy: 768,
    blobs: [
      { dx: -52, dy: 4, r: 18 },
      { dx: -14, dy: 0, r: 20 },
      { dx: 26, dy: 4, r: 18 },
      { dx: 66, dy: 2, r: 19 },
    ],
  },
  {
    id: 't_s3',
    cx: 842,
    cy: 778,
    blobs: [
      { dx: -64, dy: -4, r: 18 },
      { dx: -24, dy: 2, r: 19 },
      { dx: 16, dy: 0, r: 18 },
      { dx: 56, dy: 6, r: 20 },
      { dx: 114, dy: 16, r: 21 },
    ],
  },
];

export function polygonToSvgPoints(points: Point2D[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

export function edgeToSvgPath(
  graph: CampusGraph,
  edge: GraphEdge,
): string {
  const from = graph.nodes[edge.from];
  const to = graph.nodes[edge.to];
  if (!from || !to) return '';

  const pts: Point2D[] = [
    { x: from.x, y: from.y },
    ...(edge.waypoints ?? []),
    { x: to.x, y: to.y },
  ];

  if (pts.length === 2) {
    return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;
  }

  // Smooth quadratic polyline through waypoints for organic desire lines
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q ${pts[i].x} ${pts[i].y} ${midX} ${midY}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}
