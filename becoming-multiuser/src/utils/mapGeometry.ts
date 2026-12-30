import type { TerrainStyle, VisionNode } from '../types';

export const MAP_W = 1200;
export const MAP_H = 720;

export const VILLAGE_START = { x: 118, y: 598 } as const;
export const VILLAGE_END = { x: 1082, y: 122 } as const;

const TERRAIN_BY_YEAR: TerrainStyle[] = ['diamond', 'ridge', 'archipelago', 'orbit'];

export function getTerrainForYear(year: number): TerrainStyle {
  if (year === 2027) return 'diamond';
  if (year === 2026) return 'archipelago';
  if (year === 2028) return 'ridge';
  if (year === 2029) return 'orbit';
  return TERRAIN_BY_YEAR[Math.abs(year) % TERRAIN_BY_YEAR.length];
}

export const TERRAIN_META: Record<
  TerrainStyle,
  { name: string; subtitle: string }
> = {
  diamond: {
    name: 'Firefly Creek Village',
    subtitle: 'Winding river bends, glowing mushroom groves, and twin timber bridges',
  },
  archipelago: {
    name: 'Willow Lantern Hollow',
    subtitle: 'Quiet stepping stones linking mossy stream islands',
  },
  ridge: {
    name: 'Treetop Bridge Hamlet',
    subtitle: 'Elevated canopy paths rising across misty cedar ridges',
  },
  orbit: {
    name: 'Moonwell Sanctuary',
    subtitle: 'Circular garden lanterns encircling a still twilight spring',
  },
};

/**
 * Generates deterministic atmospheric contour lines unique to each terrain / year.
 */
export function buildContourPaths(terrain: TerrainStyle, year: number): string[] {
  const shift = ((year % 7) - 3) * 10;

  if (terrain === 'diamond') {
    return Array.from({ length: 6 }, (_, i) => {
      const y = 140 + i * 92;
      return `M -20 ${y + shift * 0.3} C 260 ${y - 42}, 480 ${y + 38}, 740 ${y - 24} C 940 ${y - 54}, 1090 ${y + 20}, 1220 ${y - 12}`;
    });
  }

  if (terrain === 'archipelago') {
    return [
      'M 80 540 Q 320 420, 560 470 T 1060 320 T 1240 260',
      'M -20 460 Q 260 320, 520 380 T 1000 220 T 1230 160',
      'M 180 620 Q 460 510, 740 540 T 1140 420',
      'M 40 260 Q 320 170, 580 220 T 1100 100',
    ];
  }

  if (terrain === 'ridge') {
    return Array.from({ length: 6 }, (_, i) => {
      const y = 140 + i * 86;
      return `M -30 ${y + 34} L 200 ${y - 46} L 420 ${y + 20} L 640 ${y - 60} L 860 ${y + 18} L 1060 ${y - 36} L 1230 ${y + 22}`;
    });
  }

  // orbit
  return [140, 225, 310, 405, 500].map(
    (r, i) =>
      `M ${600 - r} 360 a ${r} ${r * (0.56 + (i % 2) * 0.04)} 0 1 0 ${r * 2} 0 a ${r} ${r * (0.56 + (i % 2) * 0.04)} 0 1 0 -${r * 2} 0`
  );
}

export interface StarPoint {
  cx: number;
  cy: number;
  r: number;
  opacity: number;
}

export function buildStarfield(year: number, count = 48): StarPoint[] {
  let seed = year * 9301 + 49297;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  return Array.from({ length: count }, () => ({
    cx: Math.round(rand() * MAP_W),
    cy: Math.round(rand() * MAP_H),
    r: Number((0.7 + rand() * 1.4).toFixed(2)),
    opacity: Number((0.12 + rand() * 0.3).toFixed(2)),
  }));
}

/**
 * Coordinates for the 10-landmark enchanted village trail:
 * Flows organically from the bottom-left Start Hut (118, 598)
 * across bridges, mushroom groves, and the river dock
 * up to the upper-right Next-Year Portal (1082, 122).
 *
 * Order matches RAHI_2027_TEMPLATES indices:
 * 0: Graduation, 1: Career, 2: Learning, 3: Travel, 4: Family,
 * 5: Wellness, 6: Finances, 7: Confidence, 8: Leadership, 9: Peace
 */
const VILLAGE_PRESET_10: Array<[number, number]> = [
  [926, 178], // 0: Graduation (summit overlook near 2028 portal)
  [892, 338], // 1: Career (watermill ridge)
  [736, 224], // 2: Learning (glowing mushroom library grove)
  [728, 412], // 3: Travel (arched stone bridge & rowboat crossing)
  [568, 488], // 4: Family (central hearth clearing)
  [382, 484], // 5: Wellness (mossy stream meadow)
  [446, 326], // 6: Finances (wooden dock overlooking the river)
  [258, 396], // 7: Confidence (lantern terrace)
  [584, 246], // 8: Leadership (canopy rope-bridge overlook)
  [262, 548], // 9: Peace (quiet path just beyond the Start Hut)
];

/**
 * Trail edges connecting Start Hut -> Landmarks -> 2028 Portal smoothly.
 */
const VILLAGE_EDGES_10: Array<[number, number]> = [
  [9, 5], // Peace -> Wellness
  [9, 7], // Peace -> Confidence
  [7, 6], // Confidence -> Finances
  [5, 4], // Wellness -> Family
  [6, 8], // Finances -> Leadership
  [6, 4], // Finances -> Family
  [4, 3], // Family -> Travel
  [8, 2], // Leadership -> Learning
  [3, 1], // Travel -> Career
  [2, 0], // Learning -> Graduation
  [1, 0], // Career -> Graduation
];

export const START_ANCHOR_INDEX = 9; // Peace sits right next to the Start Hut
export const END_ANCHOR_INDEX = 0; // Graduation leads right to the 2028 Portal

/**
 * Computes well-spaced village coordinates for any number of destinations
 * stretching along a scenic diagonal from bottom-left hut to upper-right portal.
 */
export function computeNodePositions(
  count: number,
  terrain: TerrainStyle,
  year: number
): Array<[number, number]> {
  if (count <= 0) return [];
  if (terrain === 'diamond' && count === 10) {
    return VILLAGE_PRESET_10;
  }

  const positions: Array<[number, number]> = [];
  for (let i = 0; i < count; i++) {
    // Spread cleanly between bottom-left (240, 540) and upper-right (940, 175)
    const t = count === 1 ? 0.5 : i / (count - 1);
    const baseX = 240 + t * 700;
    const baseY = 545 - t * 365;
    const waveOffset =
      terrain === 'ridge'
        ? (i % 2 === 0 ? -56 : 56)
        : Math.sin(t * Math.PI * 2.6 + (year % 5)) * 78;
    const jitterX = Math.cos(t * Math.PI * 2.2 + year) * 32;

    positions.push([
      Math.round(Math.max(210, Math.min(975, baseX + jitterX))),
      Math.round(Math.max(150, Math.min(585, baseY + waveOffset))),
    ]);
  }
  return positions;
}

export function computeAutoEdges(
  nodes: VisionNode[],
  terrain: TerrainStyle
): Array<[string, string]> {
  if (nodes.length < 2) return [];

  if (terrain === 'diamond' && nodes.length === 10) {
    return VILLAGE_EDGES_10.map(([a, b]) => [nodes[a].id, nodes[b].id]);
  }

  const edges = new Set<string>();
  const pairs: Array<[string, string]> = [];
  const add = (a: string, b: string) => {
    const key = a < b ? `${a}__${b}` : `${b}__${a}`;
    if (a === b || edges.has(key)) return;
    edges.add(key);
    pairs.push([a, b]);
  };

  for (let i = 0; i < nodes.length - 1; i++) {
    add(nodes[i].id, nodes[i + 1].id);
  }

  for (let i = 0; i < nodes.length; i++) {
    const src = nodes[i];
    const nearest = nodes
      .map((dst, idx) => ({ dst, idx, dist: Math.hypot(dst.x - src.x, dst.y - src.y) }))
      .filter((item) => item.idx !== i && Math.abs(item.idx - i) > 1)
      .sort((a, b) => a.dist - b.dist)[0];
    if (nearest && nearest.dist < 290) {
      add(src.id, nearest.dst.id);
    }
  }
  return pairs;
}
