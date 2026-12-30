import type {
  Milestone,
  NodeAccent,
  PhotoRole,
  VisionNode,
  VisionPhoto,
  VisionWorld,
  WorldStore,
} from '../types';
import {
  computeAutoEdges,
  computeNodePositions,
  getTerrainForYear,
} from '../utils/mapGeometry';

export const MIN_PHOTOS_PER_NODE = 2;

export const ACCENT_ORDER: NodeAccent[] = [
  'amber',
  'coral',
  'aqua',
  'indigo',
  'lime',
];

export interface AccentMeta {
  id: NodeAccent;
  label: string;
  hex: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  ringClass: string;
  glowRgba: string;
  onFillText: string;
}

export const ACCENT_META: Record<NodeAccent, AccentMeta> = {
  indigo: {
    id: 'indigo',
    label: 'Indigo',
    hex: '#8277FF',
    bgClass: 'bg-indigo',
    textClass: 'text-indigo',
    borderClass: 'border-indigo/40',
    ringClass: 'ring-indigo/50',
    glowRgba: 'rgba(130, 119, 255, 0.36)',
    onFillText: '#101524',
  },
  coral: {
    id: 'coral',
    label: 'Coral',
    hex: '#FF8668',
    bgClass: 'bg-coral',
    textClass: 'text-coral',
    borderClass: 'border-coral/40',
    ringClass: 'ring-coral/50',
    glowRgba: 'rgba(255, 134, 104, 0.36)',
    onFillText: '#101524',
  },
  lime: {
    id: 'lime',
    label: 'Lime',
    hex: '#C8F277',
    bgClass: 'bg-lime',
    textClass: 'text-lime',
    borderClass: 'border-lime/45',
    ringClass: 'ring-lime/55',
    glowRgba: 'rgba(200, 242, 119, 0.38)',
    onFillText: '#101524',
  },
  aqua: {
    id: 'aqua',
    label: 'Aqua',
    hex: '#6EE1CD',
    bgClass: 'bg-aqua',
    textClass: 'text-aqua',
    borderClass: 'border-aqua/40',
    ringClass: 'ring-aqua/50',
    glowRgba: 'rgba(110, 225, 205, 0.34)',
    onFillText: '#101524',
  },
  amber: {
    id: 'amber',
    label: 'Amber',
    hex: '#F4B860',
    bgClass: 'bg-amber',
    textClass: 'text-amber',
    borderClass: 'border-amber/40',
    ringClass: 'ring-amber/50',
    glowRgba: 'rgba(244, 184, 96, 0.35)',
    onFillText: '#101524',
  },
};

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createMilestone(label: string, completed = false): Milestone {
  return {
    id: createId('ms'),
    label,
    completed,
    completedAt: completed ? Date.now() : null,
  };
}

export function createPhotoSlot(
  role: PhotoRole,
  options?: Partial<Pick<VisionPhoto, 'caption' | 'dateLabel' | 'imageDataUrl'>>
): VisionPhoto {
  return {
    id: createId('photo'),
    role,
    imageDataUrl: options?.imageDataUrl ?? null,
    previousInspirationDataUrl: null,
    caption: options?.caption ?? '',
    dateLabel: options?.dateLabel ?? '',
    replacedWithAchievement: false,
    updatedAt: Date.now(),
  };
}

export function createVisionNode(
  title: string,
  options?: {
    mapLabel?: string;
    description?: string;
    accent?: NodeAccent;
    milestones?: string[];
    x?: number;
    y?: number;
  }
): VisionNode {
  const now = Date.now();
  const shortLabel =
    options?.mapLabel?.trim() ||
    title.trim().split(/\s+/).slice(0, 2).join(' ') ||
    'Destination';
  return {
    id: createId('node'),
    title: title.trim() || 'New destination',
    mapLabel: shortLabel,
    description: options?.description ?? '',
    accent: options?.accent ?? 'aqua',
    achieved: false,
    achievedAt: null,
    milestones: (options?.milestones ?? []).map((m) => createMilestone(m, false)),
    photos: [
      createPhotoSlot('inspiration'),
      createPhotoSlot('memory'),
    ],
    x: options?.x ?? 500,
    y: options?.y ?? 320,
    createdAt: now,
    updatedAt: now,
  };
}

export interface VisionTemplate {
  title: string;
  mapLabel: string;
  description: string;
  accent: NodeAccent;
  milestones: string[];
}

/**
 * Exact 10 visions from Page 4 of the Becoming Product Brief.
 * Demo starts with ZERO achievements recorded.
 */
export function createWorldFromTemplates(
  ownerName: string,
  year: number,
  templates: VisionTemplate[],
  options?: { tagline?: string; isDemo?: boolean }
): VisionWorld {
  const now = Date.now();
  const terrain = getTerrainForYear(year);
  const positions = computeNodePositions(templates.length, terrain, year);
  const nodes = templates.map((tpl, idx) =>
    createVisionNode(tpl.title, {
      mapLabel: tpl.mapLabel,
      description: tpl.description,
      accent: tpl.accent,
      milestones: tpl.milestones,
      x: positions[idx]?.[0] ?? 500,
      y: positions[idx]?.[1] ?? 320,
    })
  );

  return {
    id: `world_${year}_${createId('w')}`,
    ownerName: ownerName.trim() || 'Explorer',
    year,
    tagline: options?.tagline ?? 'Your future is a world to explore.',
    terrain,
    nodes,
    edges: computeAutoEdges(nodes, terrain),
    isDemo: options?.isDemo ?? false,
    createdAt: now,
    updatedAt: now,
  };
}

export const GUEST_PREVIEW_TEMPLATES: VisionTemplate[] = [
  {
    title: 'Creative milestone',
    mapLabel: 'Craft',
    description: 'Finish a personal project you have been dreaming about and share it with others.',
    accent: 'amber',
    milestones: ['Sketch the core idea', 'Share a first draft', 'Complete the final piece'],
  },
  {
    title: 'Career growth',
    mapLabel: 'Career',
    description: 'Step into work that stretches your strengths and feels genuinely rewarding.',
    accent: 'coral',
    milestones: ['Update portfolio & story', 'Have 3 meaningful conversations', 'Reach next role milestone'],
  },
  {
    title: 'Lifelong learning',
    mapLabel: 'Learning',
    description: 'Dive deep into a new skill, course, or field out of pure curiosity.',
    accent: 'aqua',
    milestones: ['Choose a focus topic', 'Build a small practice habit', 'Finish one hands-on project'],
  },
  {
    title: 'New places',
    mapLabel: 'Travel',
    description: 'Plan a memorable trip somewhere new and soak in unfamiliar scenery.',
    accent: 'aqua',
    milestones: ['Pick a destination', 'Book the dates', 'Capture one favorite photo'],
  },
  {
    title: 'Close connections',
    mapLabel: 'Connection',
    description: 'Invest intentional time in the people who make life feel grounded and warm.',
    accent: 'coral',
    milestones: ['Plan regular catch-ups', 'Celebrate a shared moment'],
  },
  {
    title: 'Daily wellbeing',
    mapLabel: 'Wellness',
    description: 'Build gentle movement, rest, and home-cooked routines that sustain your energy.',
    accent: 'lime',
    milestones: ['Find a movement rhythm', 'Cook more meals at home', 'Protect restful evenings'],
  },
  {
    title: 'Financial clarity',
    mapLabel: 'Finances',
    description: 'Grow savings habits, learn the basics of investing, and spend with intention.',
    accent: 'amber',
    milestones: ['Review monthly priorities', 'Automate steady savings', 'Start a joy & travel fund'],
  },
  {
    title: 'Self-expression',
    mapLabel: 'Confidence',
    description: 'Show up with curiosity, style, and openness to trying something unfamiliar.',
    accent: 'indigo',
    milestones: ['Dress with intention', 'Say yes to a new experience'],
  },
  {
    title: 'Community',
    mapLabel: 'Community',
    description: 'Contribute to a group, club, or shared project that aligns with your values.',
    accent: 'indigo',
    milestones: ['Attend a first gathering', 'Volunteer for a shared goal'],
  },
  {
    title: 'Inner calm',
    mapLabel: 'Peace',
    description: 'Protect your focus, release what drains you, and move through the year with ease.',
    accent: 'aqua',
    milestones: ['Unplug one evening a week', 'Pause before saying yes'],
  },
];

export const SUGGESTED_VISION_THEMES = GUEST_PREVIEW_TEMPLATES;

export function createGuestPreviewWorld(): VisionWorld {
  const world = createWorldFromTemplates('Explorer', 2027, GUEST_PREVIEW_TEMPLATES, {
    tagline: 'Your future is a world to explore.',
    isDemo: true,
  });
  const demoImages: Record<string, string> = {
  Craft: 'craft.jpg',
  Career: 'career.jpg',
  Learning: 'learning.jpg',
  Travel: 'travel.jpg',
  Connection: 'connection.jpg',
  Wellness: 'wellness.jpg',
  Finances: 'finances.jpg',
  Confidence: 'confidence.jpg',
  Community: 'community.jpg',
  Peace: 'peace.jpg',
};

world.nodes.forEach((node) => {
  const filename = demoImages[node.mapLabel];
  const photo = node.photos.find(
    (p) => p.role === 'inspiration'
  );

  if (filename && photo) {
    photo.imageDataUrl = `/demo-images/${filename}`;
  }
});
  // Light up two sample nodes so visitors immediately feel the interactive village experience
  if (world.nodes[5]) {
    world.nodes[5] = {
      ...world.nodes[5],
      achieved: true,
      achievedAt: Date.now() - 86400000 * 6,
      milestones: world.nodes[5].milestones.map((m) => ({ ...m, completed: true })),
    };
  }
  if (world.nodes[9]) {
    world.nodes[9] = {
      ...world.nodes[9],
      milestones: world.nodes[9].milestones.map((m, i) => ({
        ...m,
        completed: i === 0,
      })),
    };
  }
  return world;
}

export function createSeedStore(): WorldStore {
  const demo = createGuestPreviewWorld();
  return {
    worlds: [demo],
    activeWorldId: demo.id,
    schemaVersion: 3,
  };
}

/**
 * Re-computes clean node coordinates & constellation edges for a world
 * (used when adding/removing destinations if user asks to auto-arrange).
 */
export function relayoutWorld(world: VisionWorld): VisionWorld {
  const positions = computeNodePositions(world.nodes.length, world.terrain, world.year);
  const nodes = world.nodes.map((node, idx) => ({
    ...node,
    x: positions[idx]?.[0] ?? node.x,
    y: positions[idx]?.[1] ?? node.y,
  }));
  return {
    ...world,
    nodes,
    edges: computeAutoEdges(nodes, world.terrain),
    updatedAt: Date.now(),
  };
}
