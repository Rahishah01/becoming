export type NodeAccent = 'indigo' | 'coral' | 'lime' | 'aqua' | 'amber';

export type PhotoRole = 'inspiration' | 'memory';

export type CarryDecision = 'carry' | 'rewrite' | 'release';

export type AppView = 'map' | 'wrapped' | 'worlds';

export type TerrainStyle = 'diamond' | 'archipelago' | 'ridge' | 'orbit';

export interface Milestone {
  id: string;
  label: string;
  completed: boolean;
  completedAt?: number | null;
}

export interface VisionPhoto {
  id: string;
  role: PhotoRole;
  imageDataUrl: string | null;
  /** Firebase Storage path corresponding to imageDataUrl when stored in the cloud. */
  storagePath?: string | null;
  /** Original inspiration image preserved separately when replaced with a real achievement photo. */
  previousInspirationDataUrl?: string | null;
  /** Firebase Storage path corresponding to previousInspirationDataUrl when stored in the cloud. */
  previousStoragePath?: string | null;
  caption: string;
  dateLabel: string;
  replacedWithAchievement?: boolean;
  updatedAt: number;
}

export interface VisionNode {
  id: string;
  title: string;
  /** Short crisp label displayed beneath the marker on the constellation map. */
  mapLabel: string;
  description: string;
  reflection?: string;
  accent: NodeAccent;
  achieved: boolean;
  achievedAt?: number | null;
  milestones: Milestone[];
  /** Always contains at least 2 slots (inspiration + real memory); unlimited extra photos allowed. */
  photos: VisionPhoto[];
  /** Map coordinates (1200 x 720 SVG coordinate space). */
  x: number;
  y: number;
  order?: number;
  carryDecision?: CarryDecision;
  createdAt: number;
  updatedAt: number;
}

export interface WrappedHighlight {
  visionTitle: string;
  headline: string;
  note: string;
}

export interface WrappedStoryData {
  eraTitle: string;
  openingLine: string;
  themeWords: string[];
  superlativeTitle: string;
  superlativeBody: string;
  highlightReel: WrappedHighlight[];
  gentleNoteForNextYear: string;
  letterToNextYear: string;
  generatedAt: number;
}

export interface RecapHistoryEntry extends WrappedStoryData {
  id: string;
  worldId: string;
  year: number;
}

export interface VisionWorld {
  id: string;
  ownerName: string;
  year: number;
  tagline: string;
  terrain: TerrainStyle;
  nodes: VisionNode[];
  /** Optional custom constellation route edges as [sourceId, targetId] pairs. */
  edges?: Array<[string, string]>;
  wrapped?: WrappedStoryData;
  recapHistory?: RecapHistoryEntry[];
  isDemo?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface WorldStore {
  worlds: VisionWorld[];
  activeWorldId: string;
  schemaVersion: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  onboardingCompleted: boolean;
  activeWorldId: string | null;
}

export type YearLifecycleStatus = 'past' | 'active' | 'preview' | 'locked';
