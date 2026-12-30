import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  deleteObject,
  getBlob,
  ref,
  uploadBytes,
} from 'firebase/storage';
import { createId } from '../data/seed';
import {
  db,
  handleFirestoreError,
  OperationType,
  storage,
  useStorageBucket,
} from '../lib/firebase';
import type {
  Milestone,
  RecapHistoryEntry,
  UserProfile,
  VisionNode,
  VisionPhoto,
  VisionWorld,
  WrappedStoryData,
} from '../types';
import { blobToDataUrl, dataUrlToBlob, fitCloudPhoto } from '../utils/image';

const SCHEMA_VERSION = 3;

const sanitizeId = (raw: string, fallbackPrefix: string): string => {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  return cleaned.length > 0 ? cleaned : createId(fallbackPrefix);
};

const clampStr = (value: string | undefined | null, maxLen: number): string => {
  if (!value) return '';
  return value.length > maxLen ? value.slice(0, maxLen) : value;
};

const encodeEdges = (edges?: Array<[string, string]>): string[] => {
  if (!Array.isArray(edges)) return [];
  return edges
    .filter((pair) => Array.isArray(pair) && pair.length === 2 && pair[0] && pair[1])
    .slice(0, 150)
    .map(([a, b]) => `${a}__${b}`.slice(0, 260));
};

const decodeEdges = (raw: unknown): Array<[string, string]> => {
  if (!Array.isArray(raw)) return [];
  const pairs: Array<[string, string]> = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const idx = item.indexOf('__');
      if (idx > 0 && idx < item.length - 2) {
        pairs.push([item.slice(0, idx), item.slice(idx + 2)]);
      }
    }
  }
  return pairs;
};

const sanitizeMilestones = (milestones: Milestone[]): Milestone[] =>
  (Array.isArray(milestones) ? milestones : []).slice(0, 50).map((m) => ({
    id: sanitizeId(m.id, 'ms'),
    label: clampStr(m.label, 240),
    completed: Boolean(m.completed),
    completedAt: typeof m.completedAt === 'number' ? m.completedAt : null,
  }));

/**
 * Ensures only safe cloud URLs (never large base64 data URIs) are persisted in Firestore.
 */
const sanitizePhotos = (photos: VisionPhoto[]): VisionPhoto[] =>
  (Array.isArray(photos) ? photos : []).slice(0, 40).map((p) => {
    return {
      id: sanitizeId(p.id, 'photo'),
      role: p.role === 'inspiration' ? 'inspiration' : 'memory',
      imageDataUrl: null,
      storagePath: p.storagePath ? clampStr(p.storagePath, 500) : null,
      previousInspirationDataUrl: null,
      previousStoragePath: p.previousStoragePath
        ? clampStr(p.previousStoragePath, 500)
        : null,
      caption: clampStr(p.caption, 300),
      dateLabel: clampStr(p.dateLabel, 80),
      replacedWithAchievement: Boolean(p.replacedWithAchievement),
      updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now(),
    };
  });

const sanitizeWrapped = (w: WrappedStoryData): WrappedStoryData => ({
  eraTitle: clampStr(w.eraTitle, 200),
  openingLine: clampStr(w.openingLine, 1000),
  themeWords: (Array.isArray(w.themeWords) ? w.themeWords : [])
    .slice(0, 10)
    .map((word) => clampStr(String(word), 60)),
  superlativeTitle: clampStr(w.superlativeTitle, 200),
  superlativeBody: clampStr(w.superlativeBody, 1000),
  highlightReel: (Array.isArray(w.highlightReel) ? w.highlightReel : [])
    .slice(0, 12)
    .map((h) => ({
      visionTitle: clampStr(h.visionTitle, 160),
      headline: clampStr(h.headline, 200),
      note: clampStr(h.note, 600),
    })),
  gentleNoteForNextYear: clampStr(w.gentleNoteForNextYear, 1500),
  letterToNextYear: clampStr(w.letterToNextYear, 3000),
  generatedAt: typeof w.generatedAt === 'number' ? w.generatedAt : Date.now(),
});

const buildNodePayload = (
  uid: string,
  worldId: string,
  node: VisionNode,
  order: number,
  includeCreatedAt: boolean
) => {
  const base: Record<string, unknown> = {
    id: sanitizeId(node.id, 'node'),
    ownerId: uid,
    worldId,
    title: clampStr(node.title, 160),
    mapLabel: clampStr(node.mapLabel || node.title, 32),
    description: clampStr(node.description, 2000),
    reflection: clampStr(node.reflection ?? '', 4000),
    accent: node.accent,
    achieved: Boolean(node.achieved),
    achievedAt: typeof node.achievedAt === 'number' ? node.achievedAt : null,
    milestones: sanitizeMilestones(node.milestones),
    photos: sanitizePhotos(node.photos),
    x: Math.max(-2000, Math.min(4000, Number(node.x) || 500)),
    y: Math.max(-2000, Math.min(4000, Number(node.y) || 320)),
    order,
    carryDecision: node.carryDecision ?? null,
    updatedAt: serverTimestamp(),
  };
  if (includeCreatedAt) {
    base.createdAt = serverTimestamp();
  }
  return base;
};

const toMillis = (val: unknown, fallback = Date.now()): number => {
  if (typeof val === 'number') return val;
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return fallback;
};

// ---------------- User Profile ----------------

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const profileRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      const data = snap.data();
      const nextDisplayName = clampStr(
        (data.displayName as string) || user.displayName || user.email?.split('@')[0] || 'Explorer',
        100
      );
      const nextPhoto = user.photoURL ? clampStr(user.photoURL, 1000) : ((data.photoURL as string | null) ?? null);
      const profile: UserProfile = {
        uid: user.uid,
        displayName: nextDisplayName,
        email: clampStr((data.email as string) || user.email || '', 200),
        photoURL: nextPhoto,
        onboardingCompleted: Boolean(data.onboardingCompleted),
        activeWorldId: (data.activeWorldId as string | null) ?? null,
      };
      // Sync avatar URL or email only if changed
      if (data.photoURL !== nextPhoto && nextPhoto) {
        await updateDoc(profileRef, {
          photoURL: nextPhoto,
          updatedAt: serverTimestamp(),
        });
      }
      return profile;
    }

    const displayName = clampStr(
      user.displayName || user.email?.split('@')[0] || 'Explorer',
      100
    );
    const email = clampStr(user.email || '', 200);
    const photoURL = user.photoURL ? clampStr(user.photoURL, 1000) : null;

    await setDoc(profileRef, {
      uid: user.uid,
      displayName,
      email,
      photoURL,
      onboardingCompleted: false,
      activeWorldId: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      displayName,
      email,
      photoURL,
      onboardingCompleted: false,
      activeWorldId: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  patch: Partial<Pick<UserProfile, 'displayName' | 'onboardingCompleted' | 'activeWorldId'>>
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (typeof patch.displayName === 'string') {
    payload.displayName = clampStr(patch.displayName.trim() || 'Explorer', 100);
  }
  if (typeof patch.onboardingCompleted === 'boolean') {
    payload.onboardingCompleted = patch.onboardingCompleted;
  }
  if (patch.activeWorldId !== undefined) {
    payload.activeWorldId = patch.activeWorldId ? clampStr(patch.activeWorldId, 128) : null;
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------- Worlds, Nodes & Recap History ----------------

export async function loadUserWorlds(uid: string): Promise<VisionWorld[]> {
  const worldsPath = `users/${uid}/worlds`;
  let worldDocs;
  try {
    const worldsQuery = query(
      collection(db, 'users', uid, 'worlds'),
      where('ownerId', '==', uid)
    );
    worldDocs = await getDocs(worldsQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, worldsPath);
  }

  const worlds: VisionWorld[] = [];

  for (const wDoc of worldDocs.docs) {
    const data = wDoc.data();
    const worldId = wDoc.id;

    const nodesPath = `users/${uid}/worlds/${worldId}/nodes`;
    let nodeDocs;
    try {
      const nodesQuery = query(
        collection(db, 'users', uid, 'worlds', worldId, 'nodes'),
        where('ownerId', '==', uid)
      );
      nodeDocs = await getDocs(nodesQuery);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, nodesPath);
    }

    const nodes: VisionNode[] = nodeDocs.docs
      .map((nDoc) => {
        const nd = nDoc.data();
        return {
          id: nDoc.id,
          title: (nd.title as string) || 'Untitled destination',
          mapLabel: (nd.mapLabel as string) || 'Destination',
          description: (nd.description as string) || '',
          reflection: (nd.reflection as string) || '',
          accent: (nd.accent as VisionNode['accent']) || 'aqua',
          achieved: Boolean(nd.achieved),
          achievedAt: typeof nd.achievedAt === 'number' ? nd.achievedAt : null,
          milestones: Array.isArray(nd.milestones) ? (nd.milestones as Milestone[]) : [],
          photos: Array.isArray(nd.photos) ? (nd.photos as VisionPhoto[]) : [],
          x: typeof nd.x === 'number' ? nd.x : 500,
          y: typeof nd.y === 'number' ? nd.y : 320,
          order: typeof nd.order === 'number' ? nd.order : 0,
          carryDecision: (nd.carryDecision as VisionNode['carryDecision']) ?? undefined,
          createdAt: toMillis(nd.createdAt),
          updatedAt: toMillis(nd.updatedAt),
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt - b.createdAt);

    await Promise.all(nodes.map(async (node) => {
      node.photos = await Promise.all(node.photos.map(async (photo) => ({
        ...photo,
        imageDataUrl: photo.storagePath ? await readPrivatePhoto(uid, photo.storagePath) : null,
        previousInspirationDataUrl: photo.previousStoragePath ? await readPrivatePhoto(uid, photo.previousStoragePath) : null,
      })));
    }));
    const recapsPath = `users/${uid}/worlds/${worldId}/recaps`;
    let recapHistory: RecapHistoryEntry[] = [];
    try {
      const recapsQuery = query(
        collection(db, 'users', uid, 'worlds', worldId, 'recaps'),
        where('ownerId', '==', uid)
      );
      const recapDocs = await getDocs(recapsQuery);
      recapHistory = recapDocs.docs
        .map((rDoc) => {
          const rd = rDoc.data();
          return {
            id: rDoc.id,
            worldId,
            year: Number(rd.year) || Number(data.year) || 2027,
            eraTitle: (rd.eraTitle as string) || '',
            openingLine: (rd.openingLine as string) || '',
            themeWords: Array.isArray(rd.themeWords) ? (rd.themeWords as string[]) : [],
            superlativeTitle: (rd.superlativeTitle as string) || '',
            superlativeBody: (rd.superlativeBody as string) || '',
            highlightReel: Array.isArray(rd.highlightReel)
              ? (rd.highlightReel as RecapHistoryEntry['highlightReel'])
              : [],
            gentleNoteForNextYear: (rd.gentleNoteForNextYear as string) || '',
            letterToNextYear: (rd.letterToNextYear as string) || '',
            generatedAt: typeof rd.generatedAt === 'number' ? rd.generatedAt : toMillis(rd.createdAt),
          };
        })
        .sort((a, b) => b.generatedAt - a.generatedAt);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, recapsPath);
    }

    worlds.push({
      id: worldId,
      ownerName: (data.ownerName as string) || 'Explorer',
      year: Number(data.year) || 2027,
      tagline: (data.tagline as string) || 'Your future is a world to explore.',
      terrain: (data.terrain as VisionWorld['terrain']) || 'diamond',
      nodes,
      edges: decodeEdges(data.edges),
      wrapped: data.wrapped ? (data.wrapped as WrappedStoryData) : undefined,
      recapHistory,
      isDemo: Boolean(data.isDemo),
      createdAt: toMillis(data.createdAt),
      updatedAt: toMillis(data.updatedAt),
    });
  }

  return worlds.sort((a, b) => a.year - b.year || a.createdAt - b.createdAt);
}

/**
 * Persists a newly created world doc first, then writes its initial nodes in a batch
 * so parentWorldExists()/parentWorldOwnedBy() checks pass on every node create.
 */
export async function saveNewWorld(uid: string, world: VisionWorld): Promise<void> {
  const worldId = sanitizeId(world.id, 'world');
  const worldPath = `users/${uid}/worlds/${worldId}`;
  const worldRef = doc(db, 'users', uid, 'worlds', worldId);

  try {
    const batch = writeBatch(db);
    batch.set(worldRef, {
      id: worldId,
      ownerId: uid,
      ownerName: clampStr(world.ownerName || 'Explorer', 100),
      year: Math.max(2000, Math.min(2100, Math.round(world.year))),
      tagline: clampStr(world.tagline || 'Your future is a world to explore.', 300),
      terrain: world.terrain,
      edges: encodeEdges(world.edges),
      isDemo: Boolean(world.isDemo),
      schemaVersion: SCHEMA_VERSION,
      ...(world.wrapped ? { wrapped: sanitizeWrapped(world.wrapped) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (world.nodes.length > 100) throw new Error('A world supports at most 100 destinations.');
    world.nodes.forEach((node, idx) => {
      const nodeId = sanitizeId(node.id, 'node');
      batch.set(doc(db, 'users', uid, 'worlds', worldId, 'nodes', nodeId),
        buildNodePayload(uid, worldId, { ...node, id: nodeId }, idx, true));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, worldPath);
  }
}


export async function updateWorldEdgesAndMeta(
  uid: string,
  world: VisionWorld
): Promise<void> {
  const path = `users/${uid}/worlds/${world.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'worlds', world.id), {
      ownerName: clampStr(world.ownerName || 'Explorer', 100),
      tagline: clampStr(world.tagline || '', 300),
      terrain: world.terrain,
      edges: encodeEdges(world.edges),
      schemaVersion: SCHEMA_VERSION,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createWorldNode(
  uid: string,
  worldId: string,
  node: VisionNode,
  order: number
): Promise<void> {
  const path = `users/${uid}/worlds/${worldId}/nodes/${node.id}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'worlds', worldId, 'nodes', node.id),
      buildNodePayload(uid, worldId, node, order, true)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWorldNode(
  uid: string,
  worldId: string,
  node: VisionNode,
  order = 0
): Promise<void> {
  const path = `users/${uid}/worlds/${worldId}/nodes/${node.id}`;
  try {
    const payload = buildNodePayload(uid, worldId, node, order, false);
    delete payload.id;
    delete payload.ownerId;
    delete payload.worldId;
    await updateDoc(doc(db, 'users', uid, 'worlds', worldId, 'nodes', node.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWorldNode(
  uid: string,
  worldId: string,
  node: VisionNode
): Promise<void> {
  const path = `users/${uid}/worlds/${worldId}/nodes/${node.id}`;
  try {
    const photoDocs = await getDocs(collection(db, 'users', uid, 'worlds', worldId, 'nodes', node.id, 'photos'));
    for (const image of photoDocs.docs) await deleteDoc(image.ref);
    await deleteDoc(doc(db, 'users', uid, 'worlds', worldId, 'nodes', node.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  // Best-effort cleanup of uploaded Storage files for this node
  for (const photo of node.photos) {
    if (photo.storagePath) await deleteUserPhoto(photo.storagePath);
    if (photo.previousStoragePath) await deleteUserPhoto(photo.previousStoragePath);
  }
}

export async function saveWorldRecap(
  uid: string,
  worldId: string,
  year: number,
  wrapped: WrappedStoryData
): Promise<RecapHistoryEntry> {
  const clean = sanitizeWrapped(wrapped);
  const worldPath = `users/${uid}/worlds/${worldId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'worlds', worldId), {
      wrapped: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, worldPath);
  }

  const recapId = createId('recap');
  const recapPath = `users/${uid}/worlds/${worldId}/recaps/${recapId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'worlds', worldId, 'recaps', recapId), {
      id: recapId,
      ownerId: uid,
      worldId,
      year: Math.max(2000, Math.min(2100, Math.round(year))),
      ...clean,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, recapPath);
  }

  return { id: recapId, worldId, year, ...clean };
}

export async function deleteWorldCascade(
  uid: string,
  world: VisionWorld
): Promise<void> {
  // Delete nodes & storage photos
  for (const node of world.nodes) {
    await deleteWorldNode(uid, world.id, node);
  }

  // Delete recap history documents
  const recapsPath = `users/${uid}/worlds/${world.id}/recaps`;
  try {
    const recapsSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'worlds', world.id, 'recaps'),
        where('ownerId', '==', uid)
      )
    );
    const batch = writeBatch(db);
    recapsSnap.docs.forEach((d) => batch.delete(d.ref));
    if (!recapsSnap.empty) await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, recapsPath);
  }

  const worldPath = `users/${uid}/worlds/${world.id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'worlds', world.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, worldPath);
  }
}

// ---------------- Firebase Storage Photos ----------------

/** Save a bounded JPEG in Firestore by default, or use the optional Storage bucket. */
export async function uploadUserPhoto(
  uid: string, worldId: string, nodeId: string, slotId: string, dataUrl: string
): Promise<{ url: string; storagePath: string }> {
  const safeWorld = sanitizeId(worldId, 'world');
  const safeNode = sanitizeId(nodeId, 'node');
  const safeSlot = sanitizeId(slotId, 'slot');
  const photoId = `${safeSlot.slice(0, 80)}_${createId('img')}`;
  const image = await fitCloudPhoto(dataUrl);
  if (useStorageBucket) {
    const path = `users/${uid}/worlds/${safeWorld}/nodes/${safeNode}/${photoId}.jpg`;
    const blob = await dataUrlToBlob(image);
    await uploadBytes(ref(storage, path), blob, { contentType: 'image/jpeg' });
    return { url: image, storagePath: path };
  }
  const path = `users/${uid}/worlds/${safeWorld}/nodes/${safeNode}/photos/${photoId}`;
  await setDoc(doc(db, path), { ownerId: uid, image, createdAt: serverTimestamp() });
  return { url: image, storagePath: 'firestore:' + path };
}
async function readPrivatePhoto(uid: string, storagePath: string): Promise<string | null> {
  const path = storagePath.replace(/^firestore:/, '');
  if (!path.startsWith(`users/${uid}/worlds/`)) return null;
  try {
    if (storagePath.startsWith('firestore:')) {
      const snap = await getDoc(doc(db, path));
      return snap.exists() && typeof snap.data().image === 'string' ? snap.data().image : null;
    }
    return await blobToDataUrl(await getBlob(ref(storage, path), 2 * 1024 * 1024));
  } catch (error) {
    console.warn('A private photo could not be loaded.');
    return null;
  }
}
export async function deleteUserPhoto(storagePath: string): Promise<void> {
  const path = storagePath.replace(/^firestore:/, '');
  try {
    if (storagePath.startsWith('firestore:')) await deleteDoc(doc(db, path));
    else await deleteObject(ref(storage, path));
  } catch (error) {
    console.warn('Private photo cleanup could not complete.');
  }
}
