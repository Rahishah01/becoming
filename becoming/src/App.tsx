import { Loader2, Lock } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DestinationDetailModal } from './components/DestinationDetailModal';
import { JugnuCanvas } from './components/JugnuCanvas';
import { NewWorldModal } from './components/NewWorldModal';
import { OnboardingView } from './components/OnboardingView';
import { RecapView } from './components/RecapView';
import { TopBar } from './components/TopBar';
import { WorldMapView } from './components/WorldMapView';
import { WorldsView } from './components/WorldsView';
import { useAuth } from './context/AuthContext';
import {
  ACCENT_ORDER,
  createGuestPreviewWorld,
  createVisionNode,
  createWorldFromTemplates,
  relayoutWorld,
} from './data/seed';
import { readExistingWorldStore } from './utils/storage';
import {
  createWorldNode,
  deleteUserPhoto,
  deleteWorldCascade,
  deleteWorldNode,
  ensureUserProfile,
  loadUserWorlds,
  saveNewWorld,
  saveWorldRecap,
  updateUserProfile,
  updateWorldEdgesAndMeta,
  updateWorldNode,
  uploadUserPhoto,
} from './services/userData';
import type {
  AppView,
  CarryDecision,
  UserProfile,
  VisionNode,
  VisionWorld,
  WrappedStoryData,
} from './types';
import { getLatestOpenYear, getYearLifecycle, isYearLocked } from './utils/calendar';
import { computeAutoEdges, computeNodePositions } from './utils/mapGeometry';
import { exportRecapCardPng, exportWorldToPdf } from './utils/pdfExport';

interface PendingNodeSave {
  uid: string;
  worldId: string;
  node: VisionNode;
  order: number;
  timer: number;
}

export function App() {
  const { user, authReady } = useAuth();
  if (!authReady) return <div className="min-h-screen flex items-center justify-center bg-night text-ivory" role="status">Opening your world…</div>;
  // Remount all account-specific UI whenever the authenticated identity changes.
  return <AccountApp key={user?.uid ?? 'guest'} />;
}

function AccountApp() {
  const {
    user,
    authReady,
    signingIn,
    authError,
    signInWithGoogle,
    signOutUser,
    clearAuthError,
  } = useAuth();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [worlds, setWorlds] = useState<VisionWorld[]>([]);
  const [activeWorldId, setActiveWorldId] = useState<string>('');
  const [loadingData, setLoadingData] = useState(Boolean(user));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [savingOnboarding, setSavingOnboarding] = useState(false);

  // Neutral interactive preview shown directly on the homepage before signing in
  const [guestWorld, setGuestWorld] = useState<VisionWorld>(() => createGuestPreviewWorld());

  const [activeView, setActiveView] = useState<AppView>('map');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [celebratingNodeId, setCelebratingNodeId] = useState<string | null>(null);
  const [newWorldModal, setNewWorldModal] = useState<{
    open: boolean;
    defaultYear: number;
  }>({ open: false, defaultYear: getLatestOpenYear() });
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const celebrateTimerRef = useRef<number | null>(null);
  const cloudQueueRef = useRef<Promise<void>>(Promise.resolve());
  const cloudErrorRef = useRef(false);
  const uploadsRef = useRef(0);
  const queueCloudWrite = useCallback((work: () => Promise<unknown>) => {
    const next = cloudQueueRef.current.then(async () => { await work(); });
    cloudQueueRef.current = next.catch(() => { cloudErrorRef.current = true; });
    return next;
  }, []);
  const pendingNodeSavesRef = useRef<Map<string, PendingNodeSave>>(new Map());
  const ambientCursorRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      ambientCursorRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const onLeave = () => {
      ambientCursorRef.current.active = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Surface Google Sign-In errors via toast since there is no blocking sign-in screen
  useEffect(() => {
    if (authError) {
      notify(authError);
      clearAuthError();
    }
  }, [authError, notify, clearAuthError]);

  const flushPendingNodeSaves = useCallback(async () => {
    const entries = Array.from(pendingNodeSavesRef.current.values());
    pendingNodeSavesRef.current.clear();
    for (const entry of entries) {
      window.clearTimeout(entry.timer);
      try { await queueCloudWrite(() => updateWorldNode(entry.uid, entry.worldId, entry.node, entry.order)); }
      catch { pendingNodeSavesRef.current.set(`${entry.worldId}__${entry.node.id}`, entry); }
    }
    await cloudQueueRef.current;
    if (pendingNodeSavesRef.current.size || cloudErrorRef.current) {
      notify('Some changes may not have saved. Check your connection before leaving.');
      return false;
    }
    return true;
  }, [queueCloudWrite, notify]);

  const scheduleNodeSave = useCallback(
    (uid: string, worldId: string, node: VisionNode, order: number, immediate = false) => {
      const key = `${worldId}__${node.id}`;
      const existing = pendingNodeSavesRef.current.get(key);
      if (existing) window.clearTimeout(existing.timer);
      const save = () => {
        const entry = pendingNodeSavesRef.current.get(key);
        if (!entry) return;
        pendingNodeSavesRef.current.delete(key);
        void queueCloudWrite(() => updateWorldNode(uid, worldId, entry.node, entry.order)).catch(() => {
          if (!pendingNodeSavesRef.current.has(key)) pendingNodeSavesRef.current.set(key, entry);
          notify('Could not save changes to the cloud. Please check your connection.');
        });
      };
      const timer = window.setTimeout(save, immediate ? 0 : 600);
      pendingNodeSavesRef.current.set(key, { uid, worldId, node, order, timer });
    },
    [notify, queueCloudWrite]
  );

  // Flush queued edits when tab closes/hides so cross-device state stays fresh
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingNodeSaves();
      }
    };
    window.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('visibilitychange', onVisibility);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (celebrateTimerRef.current) window.clearTimeout(celebrateTimerRef.current);
      for (const entry of pendingNodeSavesRef.current.values()) window.clearTimeout(entry.timer);
      pendingNodeSavesRef.current.clear();
    };
  }, [flushPendingNodeSaves]);

  // Load authenticated user's profile and private Firestore worlds
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setProfile(null);
      setWorlds([]);
      setActiveWorldId('');
      setSelectedNodeId(null);
      setActiveView('map');
      setGuestWorld(createGuestPreviewWorld());
      return;
    }

    let active = true;
    setLoadingData(true);

    void (async () => {
      try {
        const userProfile = await ensureUserProfile(user);
        const userWorlds = await loadUserWorlds(user.uid);

        if (!active) return;
        setProfile(userProfile);
        setWorlds(userWorlds);
        const preferred =
          userProfile.activeWorldId &&
          userWorlds.some((w) => w.id === userProfile.activeWorldId)
            ? userProfile.activeWorldId
            : (userWorlds[0]?.id ?? '');
        setActiveWorldId(preferred);
        setActiveView('map');
      } catch (err) {
        if (!active) return;
        console.error('Failed to load user account data:', err);
        setLoadError('Could not load your saved worlds. Please check your Firebase configuration and rules, or try again.');
      } finally {
        if (active) setLoadingData(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authReady, user, notify]);

  const isGuest = !user;
  const activeWorld = user
    ? (worlds.find((w) => w.id === activeWorldId) ?? worlds[0] ?? null)
    : guestWorld;

  const activeWorldRef = useRef(activeWorld);
  activeWorldRef.current = activeWorld;
  
  const selectedNode =
    activeWorld && selectedNodeId
      ? (activeWorld.nodes.find((n) => n.id === selectedNodeId) ?? null)
      : null;

  const updateWorldLocal = useCallback(
    (worldId: string, updater: (world: VisionWorld) => VisionWorld) => {
      if (!user) {
        setGuestWorld((prev) => (prev.id === worldId ? updater(prev) : prev));
      } else {
        setWorlds((prev) => prev.map((w) => (w.id === worldId ? updater(w) : w)));
      }
    },
    [user]
  );

  const handleUpdateNode = useCallback(
    (nodeId: string, updater: (node: VisionNode) => VisionNode) => {
      const currentWorld = activeWorldRef.current;
      if (!activeWorld || !currentWorld || currentWorld.id !== activeWorld.id) return;
      const orderIdx = currentWorld.nodes.findIndex((n) => n.id === nodeId);
      if (orderIdx < 0) return;
      const nextNode = updater(currentWorld.nodes[orderIdx]);
      activeWorldRef.current = { ...currentWorld, nodes: currentWorld.nodes.map(n => n.id === nodeId ? nextNode : n) };

      updateWorldLocal(activeWorld.id, (world) => ({
        ...world,
        updatedAt: Date.now(),
        nodes: world.nodes.map((n) => (n.id === nodeId ? nextNode : n)),
      }));

      if (user) {
        scheduleNodeSave(user.uid, activeWorld.id, nextNode, orderIdx, false);
      }
    },
    [activeWorld, user, updateWorldLocal, scheduleNodeSave]
  );

  const handleToggleAchieved = useCallback(
    (nodeId: string) => {
      if (!activeWorld) return;
      const orderIdx = activeWorld.nodes.findIndex((n) => n.id === nodeId);
      if (orderIdx < 0) return;
      const target = activeWorld.nodes[orderIdx];
      const becameAchieved = !target.achieved;
      const nextNode: VisionNode = {
        ...target,
        achieved: becameAchieved,
        achievedAt: becameAchieved ? Date.now() : null,
        updatedAt: Date.now(),
      };

      updateWorldLocal(activeWorld.id, (world) => ({
        ...world,
        updatedAt: Date.now(),
        nodes: world.nodes.map((n) => (n.id === nodeId ? nextNode : n)),
      }));

      if (user) {
        scheduleNodeSave(user.uid, activeWorld.id, nextNode, orderIdx, true);
      }

      if (becameAchieved) {
        setCelebratingNodeId(nodeId);
        if (celebrateTimerRef.current) window.clearTimeout(celebrateTimerRef.current);
        celebrateTimerRef.current = window.setTimeout(
          () => setCelebratingNodeId(null),
          1100
        );
        notify(
          user
            ? 'Destination lit up on your map.'
            : 'Destination lit up! Sign in to save your own world.'
        );
      } else {
        notify('Destination reopened.');
      }
    },
    [activeWorld, user, updateWorldLocal, scheduleNodeSave, notify]
  );

  const handleAddNode = useCallback(() => {
    if (!activeWorld) return;
    const nextIndex = activeWorld.nodes.length;
    if (nextIndex >= 100) { notify("A world supports up to 100 destinations."); return; }
    const existing = activeWorld.nodes;
    const minSpacing = 128;

    const isClear = (cx: number, cy: number) =>
      Math.hypot(cx - 118, cy - 598) > 135 &&
      Math.hypot(cx - 1082, cy - 122) > 135 &&
      existing.every((n) => Math.hypot(n.x - cx, n.y - cy) >= minSpacing);

    const candidateSlots: Array<[number, number]> = [
      [375, 228],
      [178, 286],
      [818, 520],
      [1024, 472],
      [638, 588],
      [1028, 272],
      [498, 148],
      [758, 118],
      [285, 168],
      [190, 488],
      [458, 608],
      [898, 604],
    ];

    let pos = candidateSlots.find(([cx, cy]) => isClear(cx, cy));
    if (!pos) {
      for (let step = 0; step < 36; step++) {
        const angle = step * 0.85 + nextIndex * 0.7;
        const radiusX = 430 + step * 18;
        const radiusY = 235 + step * 12;
        const cx = Math.round(600 + Math.cos(angle) * radiusX);
        const cy = Math.round(360 + Math.sin(angle) * radiusY);
        if (isClear(cx, cy)) {
          pos = [cx, cy];
          break;
        }
      }
    }
    if (!pos) {
      const positions = computeNodePositions(
        nextIndex + 1,
        activeWorld.terrain,
        activeWorld.year
      );
      pos = positions[nextIndex] ?? [600, 360];
    }

    const accent = ACCENT_ORDER[nextIndex % ACCENT_ORDER.length];
    const newNode = createVisionNode('New destination', {
      mapLabel: 'New goal',
      description: '',
      accent,
      milestones: [],
      x: pos[0],
      y: pos[1],
    });
    const nextNodes = [...activeWorld.nodes, newNode];
    const nextEdges = computeAutoEdges(nextNodes, activeWorld.terrain);
    const updatedWorld: VisionWorld = {
      ...activeWorld,
      nodes: nextNodes,
      edges: nextEdges,
      updatedAt: Date.now(),
    };

    updateWorldLocal(activeWorld.id, () => updatedWorld);
    setSelectedNodeId(newNode.id);
    notify(
      user
        ? 'Added a new destination to your map.'
        : 'Added to preview. Sign in to save permanently.'
    );

    if (user) {
      void queueCloudWrite(async () => { await createWorldNode(user.uid, activeWorld.id, newNode, nextIndex); await updateWorldEdgesAndMeta(user.uid, updatedWorld); })
        .catch(() => notify('Could not save new destination to the cloud.'));
    }
  }, [activeWorld, user, updateWorldLocal, notify]);

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      if (!activeWorld) return;
      const target = activeWorld.nodes.find((n) => n.id === nodeId);
      if (!target) return;

      const nextNodes = activeWorld.nodes.filter((n) => n.id !== nodeId);
      const nextEdges = computeAutoEdges(nextNodes, activeWorld.terrain);
      const updatedWorld: VisionWorld = {
        ...activeWorld,
        nodes: nextNodes,
        edges: nextEdges,
        updatedAt: Date.now(),
      };

      const pendingKey = `${activeWorld.id}__${nodeId}`;
      const pending = pendingNodeSavesRef.current.get(pendingKey);
      if (pending) {
        window.clearTimeout(pending.timer);
        pendingNodeSavesRef.current.delete(pendingKey);
      }

      updateWorldLocal(activeWorld.id, () => updatedWorld);
      setSelectedNodeId(null);
      notify('Removed destination from your map.');

      if (user) {
        void queueCloudWrite(async () => { await deleteWorldNode(user.uid, activeWorld.id, target); await updateWorldEdgesAndMeta(user.uid, updatedWorld); })
          .catch(() => notify('Could not delete destination from the cloud.'));
      }
    },
    [activeWorld, user, updateWorldLocal, notify]
  );

  const handleRelayout = useCallback(() => {
    if (!activeWorld) return;
    const relaid = relayoutWorld(activeWorld);
    updateWorldLocal(activeWorld.id, () => relaid);
    notify('Re-arranged constellation layout.');

    if (user) {
      void queueCloudWrite(() => updateWorldEdgesAndMeta(user.uid, relaid)).catch(() => notify("Could not save layout."));
      relaid.nodes.forEach((n, idx) =>
        scheduleNodeSave(user.uid, relaid.id, n, idx, true)
      );
    }
  }, [activeWorld, user, updateWorldLocal, scheduleNodeSave, notify]);

  const handleSetCarryDecision = useCallback(
    (nodeId: string, decision: CarryDecision) => {
      if (!activeWorld) return;
      const orderIdx = activeWorld.nodes.findIndex((n) => n.id === nodeId);
      if (orderIdx < 0) return;
      const nextNode: VisionNode = {
        ...activeWorld.nodes[orderIdx],
        carryDecision: decision,
        updatedAt: Date.now(),
      };
      updateWorldLocal(activeWorld.id, (world) => ({
        ...world,
        updatedAt: Date.now(),
        nodes: world.nodes.map((n) => (n.id === nodeId ? nextNode : n)),
      }));
      if (user) {
        scheduleNodeSave(user.uid, activeWorld.id, nextNode, orderIdx, true);
      }
    },
    [activeWorld, user, updateWorldLocal, scheduleNodeSave]
  );

  const handleSaveWrapped = useCallback(
    (wrapped: WrappedStoryData) => {
      if (!activeWorld) return;
      updateWorldLocal(activeWorld.id, (world) => ({
        ...world,
        wrapped,
        updatedAt: Date.now(),
      }));
      notify(
        user
          ? `Saved your ${activeWorld.year} AI story recap.`
          : `Generated preview recap for ${activeWorld.year}. Sign in to save.`
      );

      if (user) {
        void queueCloudWrite(async () => { const entry = await saveWorldRecap(user.uid, activeWorld.id, activeWorld.year, wrapped);
            updateWorldLocal(activeWorld.id, (world) => ({
              ...world,
              recapHistory: [entry, ...(world.recapHistory ?? [])],
            }));
          })
          .catch(() => notify('Could not save recap history to the cloud.'));
      }
    },
    [activeWorld, user, updateWorldLocal, notify]
  );

  const handleUploadPhoto = useCallback(
    async (nodeId: string, slotId: string, dataUrl: string) => {
      if (!user || !activeWorld) {
        throw new Error('Sign in required to upload personal photos.');
      }
      uploadsRef.current += 1;
      try {
        await cloudQueueRef.current;
        return await uploadUserPhoto(user.uid, activeWorld.id, nodeId, slotId, dataUrl);
      } catch (err) {
        console.error('Firebase Storage upload error:', err);
        throw new Error(
          'Could not save photo. Check your Firebase configuration and connection.'
        );
      } finally { uploadsRef.current -= 1; }
    },
    [user, activeWorld]
  );

  const handleDeletePhotoFile = useCallback(async (storagePath: string) => {
    if (await flushPendingNodeSaves()) await deleteUserPhoto(storagePath);
  }, [flushPendingNodeSaves]);

  const handleOpenNextYear = useCallback(
    (nextYear: number) => {
      if (isYearLocked(nextYear)) {
        notify(`${nextYear} is locked until January 1, ${nextYear}.`);
        return;
      }
      if (!user) {
        notify('Sign in with Google to create and save your own annual worlds.');
        return;
      }
      const existing = worlds.find((w) => w.year === nextYear);
      if (existing) {
        setActiveWorldId(existing.id);
        setSelectedNodeId(null);
        setActiveView('map');
        void queueCloudWrite(() => updateUserProfile(user.uid, { activeWorldId: existing.id })).catch(() => notify("Could not save active world."));
        notify(`Entered your ${nextYear} village.`);
      } else {
        setNewWorldModal({ open: true, defaultYear: nextYear });
      }
    },
    [worlds, user, notify]
  );

  const handleOpenWorld = useCallback(
    (worldId: string) => {
      const list = user ? worlds : [guestWorld];
      const target = list.find((w) => w.id === worldId);
      if (!target) return;
      if (isYearLocked(target.year)) {
        notify(`${target.year} is locked until January 1, ${target.year}.`);
        return;
      }
      if (user) {
        setActiveWorldId(worldId);
        void queueCloudWrite(() => updateUserProfile(user.uid, { activeWorldId: worldId })).catch(() => notify("Could not save active world."));
      }
      setSelectedNodeId(null);
      setActiveView('map');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [user, worlds, guestWorld, notify]
  );

  const handleCreateWorld = useCallback(
    async (world: VisionWorld) => {
      if (!user) {
        notify('Sign in with Google to create and save your own vision world.');
        void signInWithGoogle();
        return;
      }
      if (savingOnboarding || isYearLocked(world.year)) { notify('This year is not yet available.'); return; }
      if (worlds.some(w => w.year === world.year)) { notify('You already have a world for this year.'); return; }
      setSavingOnboarding(true);
      setOnboardingError(null);
      try {
        await saveNewWorld(user.uid, world);
        await updateUserProfile(user.uid, {
          displayName: world.ownerName || profile?.displayName || 'Explorer',
          onboardingCompleted: true,
          activeWorldId: world.id,
        });
        setWorlds((prev) => [...prev, world]);
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: world.ownerName || prev.displayName,
                onboardingCompleted: true,
                activeWorldId: world.id,
              }
            : prev
        );
        setActiveWorldId(world.id);
        setNewWorldModal({ open: false, defaultYear: getLatestOpenYear() });
        setSelectedNodeId(null);
        setActiveView('map');
        notify(`Created ${world.ownerName}'s ${world.year} world.`);
      } catch {
        setOnboardingError('Could not save your new world. Check Firestore setup and try again.');
        notify('Could not save your new world. Please try again.');
      } finally {
        setSavingOnboarding(false);
      }
    },
    [user, profile, notify, signInWithGoogle, savingOnboarding, worlds]
  );

  const handleImportLocal = useCallback(async () => {
    if (!user || savingOnboarding || worlds.length) return;
    setOnboardingError(null);
    const local = await readExistingWorldStore();
    const oldWorld = local?.worlds.find(w => w.id === local.activeWorldId);
    if (!oldWorld) { setOnboardingError('No previously saved world was found in this browser.'); return; }
    if (isYearLocked(oldWorld.year)) { setOnboardingError('That world is not unlocked.'); return; }
    if (!window.confirm(`Import ${oldWorld.ownerName}'s ${oldWorld.year} world, including photos, to your signed-in account? Only continue if this is your own data.`)) return;
    setSavingOnboarding(true);
    let created = false;
    const world: VisionWorld = { ...oldWorld, isDemo: false, id: `world_${oldWorld.year}_import_${crypto.randomUUID().replaceAll('-', '')}` };
    try {
      await saveNewWorld(user.uid, world);
      created = true;
      for (const [i, node] of world.nodes.entries()) {
        const photos = await Promise.all(node.photos.map(async p => {
          const image = p.imageDataUrl?.startsWith('data:image/') ? await uploadUserPhoto(user.uid, world.id, node.id, p.id, p.imageDataUrl) : null;
          const prev = p.previousInspirationDataUrl?.startsWith('data:image/') ? await uploadUserPhoto(user.uid, world.id, node.id, p.id + '_prior', p.previousInspirationDataUrl) : null;
          return { ...p, imageDataUrl: image?.url ?? null, storagePath: image?.storagePath ?? null, previousInspirationDataUrl: prev?.url ?? null, previousStoragePath: prev?.storagePath ?? null };
        }));
        world.nodes[i] = { ...node, photos };
        await updateWorldNode(user.uid, world.id, world.nodes[i], i);
      }
      await updateUserProfile(user.uid, { displayName: world.ownerName, onboardingCompleted: true, activeWorldId: world.id });
      setWorlds([world]);
      setProfile(prev => prev ? { ...prev, displayName: world.ownerName, onboardingCompleted: true, activeWorldId: world.id } : prev);
      setActiveWorldId(world.id);
      notify('Imported your saved world. The original local copy remains untouched.');
    } catch {
      if (created) await deleteWorldCascade(user.uid, world).catch(() => {});
      setOnboardingError('Import failed. Your original browser data is still untouched.');
    } finally { setSavingOnboarding(false); }
  }, [user, worlds, savingOnboarding, notify]);

  const handleDeleteWorld = useCallback(
    (worldId: string) => {
      if (!user || worlds.length <= 1) return;
      const target = worlds.find((w) => w.id === worldId);
      if (!target) return;

      for (const [key, pending] of pendingNodeSavesRef.current) {
        if (pending.worldId === worldId) { window.clearTimeout(pending.timer); pendingNodeSavesRef.current.delete(key); }
      }
      const remaining = worlds.filter((w) => w.id !== worldId);
      const nextActive = activeWorldId === worldId ? remaining[0].id : activeWorldId;
      setWorlds(remaining);
      setActiveWorldId(nextActive);
      setSelectedNodeId(null);
      notify('Deleted world.');

      void queueCloudWrite(async () => { await deleteWorldCascade(user.uid, target); await updateUserProfile(user.uid, { activeWorldId: nextActive }); })
        .catch(() => notify('Could not delete world from cloud storage.'));
    },
    [user, worlds, activeWorldId, notify]
  );

  const handleSignOut = useCallback(async () => {
    if (savingOnboarding || uploadsRef.current) { notify('Please wait for your world to finish saving.'); return; }
    const saved = await flushPendingNodeSaves();
    if (!saved && !window.confirm('Some changes may not have saved. Sign out anyway?')) return;
    setSelectedNodeId(null);
    await signOutUser();
  }, [flushPendingNodeSaves, signOutUser, notify, savingOnboarding]);

  const handleExportPdf = useCallback(async () => {
    if (!activeWorld || isExporting) return;
    setIsExporting(true);
    try {
      const fileName = await exportWorldToPdf(activeWorld);
      notify(`Saved ${fileName}.`);
    } catch {
      notify('Could not export PDF. Please try again.');
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, activeWorld, notify]);

  const handleExportPng = useCallback(async () => {
    if (!activeWorld) return;
    try {
      const fileName = await exportRecapCardPng(activeWorld);
      notify(`Saved ${fileName}.`);
    } catch {
      notify('Could not generate recap card.');
    }
  }, [activeWorld, notify]);

  // 1. Brief loader only while fetching a signed-in user's private cloud worlds
  if (user && loadingData) {
    return (
      <div className="min-h-screen bg-night text-ivory flex flex-col items-center justify-center gap-4">
        <p className="font-wordmark text-4xl text-ivory">becoming.</p>
        <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-muted">
          <Loader2 className="w-4 h-4 animate-spin text-aqua" aria-hidden="true" />
          <span>Loading your worlds...</span>
        </div>
      </div>
    );
  }

  // 2. First-time onboarding for new authenticated users
  if (user && profile && worlds.length === 0) {
    return (
      <OnboardingView
        defaultName={profile.displayName}
        email={profile.email}
        saving={savingOnboarding}
        error={onboardingError}
        onComplete={(world) => void handleCreateWorld(world)}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  if (!activeWorld || loadError) {
    return <div className="min-h-screen bg-night text-ivory flex flex-col items-center justify-center gap-4 p-6">
      <p role="alert">{loadError || 'No world could be loaded.'}</p>
      <button className="text-aqua" onClick={() => window.location.reload()}>Try again</button>
      <button className="text-muted" onClick={() => void handleSignOut()}>Sign out</button>
    </div>;
  }

  const isPreviewYear = getYearLifecycle(activeWorld.year) === 'preview';
  const topBarUser = user
    ? {
        displayName: profile?.displayName || user.displayName || 'Explorer',
        email: profile?.email || user.email || '',
        photoURL: profile?.photoURL || user.photoURL || null,
      }
    : null;

  return (
    <div className="relative min-h-screen flex flex-col bg-night text-ivory">
      {/* Matching glowing jugnus floating gently across Year Wrapped & Worlds pages */}
      {activeView !== 'map' && (
        <JugnuCanvas
          cursorRef={ambientCursorRef}
          count={26}
          opacityScale={0.85}
          repelRadius={115}
          className="pointer-events-none fixed inset-0 w-full h-full z-10"
        />
      )}

      <TopBar
        activeView={activeView}
        activeYear={activeWorld.year}
        isPreviewYear={isPreviewYear}
        user={topBarUser}
        signingIn={signingIn}
        onNavigate={(v) => {
          setActiveView(v);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onExportPdf={() => void handleExportPdf()}
        isExporting={isExporting}
        onCreateWorld={() => user ? setNewWorldModal({ open: true, defaultYear: getLatestOpenYear() }) : void signInWithGoogle()}
        onSignIn={() => void signInWithGoogle()}
        onSignOut={() => void handleSignOut()}
      />

      <main className="relative z-20 flex-1">
        {!user && <div className="relative z-20 py-2 px-4 text-xs text-center text-muted bg-night-deep/70 border-b border-ivory/8">
          You're exploring a temporary sample world. <button className="text-aqua font-semibold" onClick={() => void signInWithGoogle()}>Sign in with Google</button> to save your own visions.
        </div>}
        {activeView === 'map' && (
          <WorldMapView
            world={activeWorld}
            selectedNodeId={selectedNodeId}
            celebratingNodeId={celebratingNodeId}
            onSelectNode={(id) => setSelectedNodeId(id)}
            onAddNode={handleAddNode}
            onRelayout={handleRelayout}
            onOpenWorlds={() => setActiveView('worlds')}
            onOpenWrapped={() => setActiveView('wrapped')}
            onOpenNextYear={handleOpenNextYear}
            onNotify={notify}
          />
        )}

        {activeView === 'wrapped' &&
          (user ? (
            <RecapView
              world={activeWorld}
              onSetCarryDecision={handleSetCarryDecision}
              onSaveWrapped={handleSaveWrapped}
              onExportPdf={() => void handleExportPdf()}
              onExportPng={() => void handleExportPng()}
              isExporting={isExporting}
              onOpenNode={(id) => {
                setActiveView('map');
                setSelectedNodeId(id);
              }}
            />
          ) : (
            <section className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-6">
              <div className="panel-enter max-w-md w-full rounded-2xl bg-night-deep/90 backdrop-blur-md border border-ivory/14 p-8 sm:p-10 text-center space-y-5 shadow-2xl">
                <div className="w-12 h-12 mx-auto rounded-full bg-indigo/15 border border-indigo/40 inline-flex items-center justify-center text-indigo">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-aqua">
                    Members Only
                  </p>
                  <h1 className="font-display text-3xl font-semibold text-ivory tracking-tight">
                    Sign in to see Year Wrapped
                  </h1>
                  <p className="text-sm text-muted leading-relaxed">
                    Your personal story recap, photo comparisons, and saved recap history are private to your account.
                  </p>
                </div>
                <div className="flex flex-col gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void signInWithGoogle()}
                    className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-ivory hover:bg-ivory/92 text-night text-sm font-semibold transition-opacity disabled:opacity-60"
                  >
                    {signingIn && (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('map')}
                    className="w-full py-2 text-xs font-medium text-muted hover:text-ivory transition-colors"
                  >
                    Back to explore map
                  </button>
                </div>
              </div>
            </section>
          ))}

        {activeView === 'worlds' && (
          <WorldsView
            worlds={user ? worlds : [guestWorld]}
            activeWorldId={activeWorld.id}
            isGuest={isGuest}
            onSignIn={() => void signInWithGoogle()}
            onOpenWorld={handleOpenWorld}
            onCreateWorld={(y) => {
              if (!user) {
                notify('Sign in with Google to create and save your own vision world.');
                void signInWithGoogle();
                return;
              }
              setNewWorldModal({ open: true, defaultYear: y ?? getLatestOpenYear() });
            }}
            onDeleteWorld={handleDeleteWorld}
          />
        )}
      </main>

      {selectedNode && (
        <DestinationDetailModal
          node={selectedNode}
          worldYear={activeWorld.year}
          onClose={() => setSelectedNodeId(null)}
          onUpdateNode={handleUpdateNode}
          onToggleAchieved={handleToggleAchieved}
          onDeleteNode={handleDeleteNode}
          onUploadPhoto={user ? handleUploadPhoto : undefined}
          onDeletePhotoFile={user ? handleDeletePhotoFile : undefined}
          onNotify={notify}
        />
      )}

      {newWorldModal.open && (
        <NewWorldModal
          defaultYear={newWorldModal.defaultYear}
          carrySourceWorld={activeWorld}
          worlds={worlds}
          onCancel={() => setNewWorldModal({ open: false, defaultYear: getLatestOpenYear() })}
          onCreate={(world) => void handleCreateWorld(world)}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-night-elevated text-ivory border border-aqua/40 text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-2xl whitespace-nowrap max-w-[92vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
