import {
  Check,
  Expand,
  History,
  ImagePlus,
  Plus,
  Replace,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { type DragEvent, useRef, useState } from 'react';
import {
  ACCENT_META,
  ACCENT_ORDER,
  createMilestone,
  createPhotoSlot,
  MIN_PHOTOS_PER_NODE,
} from '../data/seed';
import type { VisionNode, VisionPhoto } from '../types';
import { formatRelativeDate } from '../utils/calendar';
import { compressUploadedImage } from '../utils/image';

interface DestinationDetailModalProps {
  node: VisionNode;
  worldYear: number;
  onClose: () => void;
  onUpdateNode: (nodeId: string, updater: (node: VisionNode) => VisionNode) => void;
  onToggleAchieved: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onUploadPhoto?: (
    nodeId: string,
    slotId: string,
    dataUrl: string
  ) => Promise<{ url: string; storagePath: string }>;
  onDeletePhotoFile?: (storagePath: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function DestinationDetailModal({
  node,
  worldYear,
  onClose,
  onUpdateNode,
  onToggleAchieved,
  onDeleteNode,
  onUploadPhoto,
  onDeletePhotoFile,
  onNotify,
}: DestinationDetailModalProps) {
  const [newMilestone, setNewMilestone] = useState('');
  const [editingDetails, setEditingDetails] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    src: string;
    caption: string;
    meta: string;
  } | null>(null);
  const [dragSlotId, setDragSlotId] = useState<string | null>(null);
  const [uploadingSlotId, setUploadingSlotId] = useState<string | null>(null);

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const replaceAchieveRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const meta = ACCENT_META[node.accent];
  const doneMs = node.milestones.filter((m) => m.completed).length;

  const handleToggleMilestone = (msId: string) => {
    onUpdateNode(node.id, (prev) => ({
      ...prev,
      updatedAt: Date.now(),
      milestones: prev.milestones.map((m) =>
        m.id === msId
          ? {
              ...m,
              completed: !m.completed,
              completedAt: !m.completed ? Date.now() : null,
            }
          : m
      ),
    }));
  };

  const handleAddMilestone = () => {
    if (node.milestones.length >= 50) { onNotify("A destination supports up to 50 milestones."); return; }
    const clean = newMilestone.trim();
    if (!clean) return;
    onUpdateNode(node.id, (prev) => ({
      ...prev,
      updatedAt: Date.now(),
      milestones: [...prev.milestones, createMilestone(clean, false)],
    }));
    setNewMilestone('');
  };

  const handleDeleteMilestone = (msId: string) => {
    onUpdateNode(node.id, (prev) => ({
      ...prev,
      updatedAt: Date.now(),
      milestones: prev.milestones.filter((m) => m.id !== msId),
    }));
  };

  const handleRenameMilestone = (msId: string, label: string) => {
    onUpdateNode(node.id, (prev) => ({
      ...prev,
      updatedAt: Date.now(),
      milestones: prev.milestones.map((m) => (m.id === msId ? { ...m, label } : m)),
    }));
  };

  const handleUploadFile = async (
    slot: VisionPhoto,
    file: File,
    asAchievementReplace = false
  ) => {
    setUploadingSlotId(slot.id);
    try {
      const compressedDataUrl = await compressUploadedImage(file);
      let finalUrl = compressedDataUrl;
      let nextStoragePath: string | null = null;

      if (onUploadPhoto) {
        const uploaded = await onUploadPhoto(node.id, slot.id, compressedDataUrl);
        finalUrl = uploaded.url;
        nextStoragePath = uploaded.storagePath;
      }

      const todayLabel = new Date().toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

      const oldPathToRemove =
        !asAchievementReplace && slot.storagePath && slot.storagePath !== nextStoragePath
          ? slot.storagePath
          : null;

      onUpdateNode(node.id, (prev) => ({
        ...prev,
        updatedAt: Date.now(),
        photos: prev.photos.map((p) => {
          if (p.id !== slot.id) return p;
          if (asAchievementReplace && p.role === 'inspiration' && p.imageDataUrl) {
            return {
              ...p,
              previousInspirationDataUrl: p.previousInspirationDataUrl ?? p.imageDataUrl,
              previousStoragePath: p.previousStoragePath ?? p.storagePath ?? null,
              imageDataUrl: finalUrl,
              storagePath: nextStoragePath,
              replacedWithAchievement: true,
              dateLabel: p.dateLabel || todayLabel,
              updatedAt: Date.now(),
            };
          }
          return {
            ...p,
            imageDataUrl: finalUrl,
            storagePath: nextStoragePath,
            dateLabel: p.dateLabel || (p.role === 'memory' ? todayLabel : String(worldYear)),
            updatedAt: Date.now(),
          };
        }),
      }));

      if (oldPathToRemove && onDeletePhotoFile) {
        void onDeletePhotoFile(oldPathToRemove);
      }

      onNotify(
        asAchievementReplace
          ? 'Achievement photo placed. Original inspiration saved.'
          : 'Photograph saved to this destination.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not load image.');
    } finally {
      setUploadingSlotId(null);
    }
  };

  const handleDropOnSlot = (e: DragEvent<HTMLDivElement>, slot: VisionPhoto) => {
    e.preventDefault();
    setDragSlotId(null);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleUploadFile(slot, file, false);
    }
  };

  const handleAddExtraPhoto = () => {
    if (node.photos.length >= 40) { onNotify("A destination supports up to 40 photo spaces."); return; }
    onUpdateNode(node.id, (prev) => ({
      ...prev,
      updatedAt: Date.now(),
      photos: [...prev.photos, createPhotoSlot('memory')],
    }));
  };

  const handleDeletePhotoSlot = (slotId: string) => {
    const target = node.photos.find((p) => p.id === slotId);
    onUpdateNode(node.id, (prev) => {
      if (prev.photos.length <= MIN_PHOTOS_PER_NODE) {
        return {
          ...prev,
          updatedAt: Date.now(),
          photos: prev.photos.map((p) =>
            p.id === slotId
              ? {
                  ...p,
                  imageDataUrl: null,
                  storagePath: null,
                  previousInspirationDataUrl: null,
                  previousStoragePath: null,
                  replacedWithAchievement: false,
                  updatedAt: Date.now(),
                }
              : p
          ),
        };
      }
      return {
        ...prev,
        updatedAt: Date.now(),
        photos: prev.photos.filter((p) => p.id !== slotId),
      };
    });
    if (onDeletePhotoFile && target) {
      if (target.storagePath) void onDeletePhotoFile(target.storagePath);
      if (target.previousStoragePath) void onDeletePhotoFile(target.previousStoragePath);
    }
  };

  const handleRestoreInspiration = (slotId: string) => {
    const target = node.photos.find((p) => p.id === slotId);
    onUpdateNode(node.id, (prev) => ({
      ...prev,
      updatedAt: Date.now(),
      photos: prev.photos.map((p) => {
        if (p.id !== slotId || !p.previousInspirationDataUrl) return p;
        return {
          ...p,
          imageDataUrl: p.previousInspirationDataUrl,
          storagePath: p.previousStoragePath ?? null,
          previousInspirationDataUrl: null,
          previousStoragePath: null,
          replacedWithAchievement: false,
          updatedAt: Date.now(),
        };
      }),
    }));
    if (onDeletePhotoFile && target?.storagePath && target.storagePath !== target.previousStoragePath) {
      void onDeletePhotoFile(target.storagePath);
    }
    onNotify('Restored original inspiration photo.');
  };

  const handleUpdatePhotoMeta = (
    slotId: string,
    patch: Partial<Pick<VisionPhoto, 'caption' | 'dateLabel'>>
  ) => {
    onUpdateNode(node.id, (prev) => ({
      ...prev,
      updatedAt: Date.now(),
      photos: prev.photos.map((p) =>
        p.id === slotId ? { ...p, ...patch, updatedAt: Date.now() } : p
      ),
    }));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${node.title} destination details`}
      className="fixed inset-0 z-50 bg-night-deep/82 backdrop-blur-sm overflow-y-auto flex items-start sm:items-center justify-center p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="panel-enter relative w-full max-w-4xl rounded-2xl bg-night border border-ivory/14 shadow-2xl overflow-hidden my-auto">
        {/* Accent hairline across top */}
        <div
          className="h-1 w-full"
          style={{ backgroundColor: node.achieved ? '#C8F277' : meta.hex }}
          aria-hidden="true"
        />

        {/* Header */}
        <div className="px-6 sm:px-8 pt-6 pb-5 border-b border-ivory/8 flex items-start justify-between gap-4">
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.16em]">
              <span className={node.achieved ? 'text-lime' : 'text-aqua'}>
                {node.achieved ? 'Achieved destination' : 'Destination detail'}
              </span>
              <span className="text-subtle tabular-nums">
                {doneMs} / {node.milestones.length} milestones
              </span>
              {node.achieved && node.achievedAt && (
                <span className="text-muted font-normal tracking-normal normal-case">
                  Reached {formatRelativeDate(node.achievedAt)}
                </span>
              )}
            </div>

            {editingDetails ? (
              <div className="space-y-3 pt-1 max-w-2xl">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={node.title}
                    onChange={(e) =>
                      onUpdateNode(node.id, (prev) => ({
                        ...prev,
                        title: e.target.value,
                        updatedAt: Date.now(),
                      }))
                    }
                    placeholder="Vision title"
                    aria-label="Vision title"
                    className="sm:col-span-2 bg-night-elevated border border-ivory/18 rounded-lg px-3.5 py-2 text-lg font-display font-semibold text-ivory focus:outline-none focus:border-aqua"
                  />
                  <input
                    type="text"
                    value={node.mapLabel}
                    maxLength={18}
                    onChange={(e) =>
                      onUpdateNode(node.id, (prev) => ({
                        ...prev,
                        mapLabel: e.target.value,
                        updatedAt: Date.now(),
                      }))
                    }
                    placeholder="Short map label"
                    aria-label="Map label"
                    className="bg-night-elevated border border-ivory/18 rounded-lg px-3.5 py-2 text-sm text-ivory focus:outline-none focus:border-aqua"
                  />
                </div>
                <textarea
                  rows={2}
                  value={node.description}
                  onChange={(e) =>
                    onUpdateNode(node.id, (prev) => ({
                      ...prev,
                      description: e.target.value,
                      updatedAt: Date.now(),
                    }))
                  }
                  placeholder="Describe what achieving this destination looks like..."
                  aria-label="Vision description"
                  className="w-full bg-night-elevated border border-ivory/18 rounded-lg px-3.5 py-2 text-sm text-ivory/90 resize-none focus:outline-none focus:border-aqua"
                />
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="text-[11px] uppercase tracking-[0.14em] text-muted mr-1">
                    Marker color
                  </span>
                  {ACCENT_ORDER.map((accentKey) => {
                    const m = ACCENT_META[accentKey];
                    const active = node.accent === accentKey;
                    return (
                      <button
                        key={accentKey}
                        type="button"
                        onClick={() =>
                          onUpdateNode(node.id, (prev) => ({
                            ...prev,
                            accent: accentKey,
                            updatedAt: Date.now(),
                          }))
                        }
                        aria-label={`Set color to ${m.label}`}
                        className={`w-6 h-6 rounded-full transition-transform ${
                          active ? 'scale-110 ring-2 ring-ivory ring-offset-2 ring-offset-night' : 'opacity-70 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: m.hex }}
                      />
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                <h2 className="font-display text-2xl sm:text-4xl font-semibold text-ivory tracking-tight leading-tight">
                  {node.title || 'Untitled destination'}
                </h2>
                <p className="text-sm sm:text-base text-muted leading-relaxed max-w-2xl">
                  {node.description || 'No description yet — select Edit vision to add your intention.'}
                </p>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close destination detail"
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-muted hover:text-ivory hover:bg-night-elevated transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body: Milestones + Photo Memories */}
        <div className="px-6 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-7">
          {/* Left column: Milestones checklist */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold uppercase tracking-[0.14em] text-ivory">
                Milestones
              </h3>
              {node.milestones.length > 0 && (
                <span className="text-xs text-muted tabular-nums">
                  {Math.round((doneMs / node.milestones.length) * 100)}%
                </span>
              )}
            </div>

            {node.milestones.length > 0 && (
              <div className="h-1.5 w-full rounded-full bg-night-surface overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${(doneMs / node.milestones.length) * 100}%`,
                    backgroundColor: node.achieved ? '#C8F277' : meta.hex,
                  }}
                />
              </div>
            )}

            <ul className="space-y-2">
              {node.milestones.map((ms) => (
                <li
                  key={ms.id}
                  className="group flex items-start gap-3 p-2.5 rounded-xl bg-night-elevated/70 hover:bg-night-surface/80 border border-ivory/6 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleMilestone(ms.id)}
                    aria-pressed={ms.completed}
                    aria-label={`Mark milestone "${ms.label}" as ${ms.completed ? 'incomplete' : 'complete'}`}
                    className={`mt-0.5 w-5 h-5 rounded-md shrink-0 inline-flex items-center justify-center transition-colors ${
                      ms.completed
                        ? 'bg-lime text-night border border-lime'
                        : 'border border-subtle hover:border-aqua bg-night-deep'
                    }`}
                  >
                    {ms.completed && <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />}
                  </button>

                  {editingDetails ? (
                    <input
                      type="text"
                      value={ms.label}
                      onChange={(e) => handleRenameMilestone(ms.id, e.target.value)}
                      className="flex-1 bg-transparent text-sm text-ivory focus:outline-none border-b border-ivory/15 focus:border-aqua pb-0.5"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleToggleMilestone(ms.id)}
                      className={`flex-1 text-left text-sm leading-snug transition-colors ${
                        ms.completed ? 'text-ivory line-through decoration-lime/60' : 'text-ivory/90'
                      }`}
                    >
                      {ms.label}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteMilestone(ms.id)}
                    aria-label={`Remove milestone ${ms.label}`}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-subtle hover:text-coral transition-all p-0.5 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
              {node.milestones.length === 0 && (
                <li className="text-xs text-subtle py-2">
                  No milestones added yet. Break this destination into small steps below.
                </li>
              )}
            </ul>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddMilestone();
              }}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="text"
                value={newMilestone}
                onChange={(e) => setNewMilestone(e.target.value)}
                placeholder="Add a milestone..."
                aria-label="New milestone label"
                className="flex-1 bg-night-elevated border border-ivory/12 rounded-lg px-3 py-2 text-sm text-ivory placeholder:text-subtle focus:outline-none focus:border-aqua"
              />
              <button
                type="submit"
                disabled={!newMilestone.trim()}
                aria-label="Add milestone"
                className="h-9 px-3 rounded-lg bg-night-surface hover:bg-aqua hover:text-night text-ivory disabled:opacity-40 transition-colors inline-flex items-center gap-1 text-xs font-semibold shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </form>
          </div>

          {/* Right column: Photo Spaces (Inspiration + Real Memory + Unlimited Extras) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold uppercase tracking-[0.14em] text-ivory">
                Photographs &amp; Memories
              </h3>
              <button
                type="button"
                onClick={handleAddExtraPhoto}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-aqua hover:text-ivory transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add more photos</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {node.photos.map((slot, idx) => {
                const isInsp = slot.role === 'inspiration';
                const ringColor = isInsp ? '#8277FF' : '#FF8668';
                const roleLabel = slot.replacedWithAchievement
                  ? 'Achieved memory'
                  : isInsp
                    ? 'Inspiration'
                    : idx > 1
                      ? `Memory ${idx}`
                      : 'Real memory';
                const isDraggingOver = dragSlotId === slot.id;
                const isUploading = uploadingSlotId === slot.id;

                return (
                  <div
                    key={slot.id}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragSlotId(slot.id);
                    }}
                    onDragLeave={() => setDragSlotId(null)}
                    onDrop={(e) => handleDropOnSlot(e, slot)}
                    className={`rounded-xl bg-night-elevated border transition-colors overflow-hidden flex flex-col ${
                      isDraggingOver ? 'border-aqua bg-night-surface' : 'border-ivory/10'
                    }`}
                  >
                    {/* Hidden inputs */}
                    <input
                      ref={(el) => {
                        fileInputRefs.current[slot.id] = el;
                      }}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadFile(slot, file, false);
                        e.target.value = '';
                      }}
                    />
                    {isInsp && (
                      <input
                        ref={(el) => {
                          replaceAchieveRefs.current[slot.id] = el;
                        }}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleUploadFile(slot, file, true);
                          e.target.value = '';
                        }}
                      />
                    )}

                    {/* Image surface */}
                    <div className="relative aspect-[4/3] w-full bg-night-deep overflow-hidden group">
                      {slot.imageDataUrl ? (
                        <>
                          <img
                            src={slot.imageDataUrl}
                            alt={slot.caption || roleLabel}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-night-deep/0 group-hover:bg-night-deep/55 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxPhoto({
                                  src: slot.imageDataUrl ?? '',
                                  caption: slot.caption || node.title,
                                  meta: `${roleLabel}${slot.dateLabel ? ` · ${slot.dateLabel}` : ''}`,
                                })
                              }
                              aria-label="View full screen"
                              className="w-8 h-8 rounded-lg bg-night/90 text-ivory hover:text-aqua inline-flex items-center justify-center"
                            >
                              <Expand className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => fileInputRefs.current[slot.id]?.click()}
                              aria-label="Replace photo"
                              className="w-8 h-8 rounded-lg bg-night/90 text-ivory hover:text-aqua inline-flex items-center justify-center"
                            >
                              <Upload className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePhotoSlot(slot.id)}
                              aria-label={
                                node.photos.length > MIN_PHOTOS_PER_NODE
                                  ? 'Remove photo slot'
                                  : 'Clear photo'
                              }
                              className="w-8 h-8 rounded-lg bg-night/90 text-ivory hover:text-coral inline-flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => fileInputRefs.current[slot.id]?.click()}
                          className="w-full h-full flex flex-col items-center justify-center gap-2.5 p-4 text-center hover:bg-night-surface/60 transition-colors"
                        >
                          <span
                            className="w-11 h-11 rounded-full flex items-center justify-center border-2"
                            style={{ borderColor: ringColor }}
                          >
                            <ImagePlus
                              className="w-4 h-4"
                              style={{ color: ringColor }}
                              aria-hidden="true"
                            />
                          </span>
                          <div className="space-y-0.5">
                            <p className="text-sm font-semibold text-ivory">{roleLabel}</p>
                            <p className="text-[11px] text-muted">
                              {isUploading ? 'Loading...' : 'Add or drop photo'}
                            </p>
                          </div>
                        </button>
                      )}
                    </div>

                    {/* Caption & actions */}
                    <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.14em]">
                          <span
                            style={{
                              color: slot.replacedWithAchievement ? '#C8F277' : ringColor,
                            }}
                          >
                            {roleLabel}
                          </span>
                          {node.photos.length > MIN_PHOTOS_PER_NODE && !slot.imageDataUrl && (
                            <button
                              type="button"
                              onClick={() => handleDeletePhotoSlot(slot.id)}
                              className="text-subtle hover:text-coral"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={slot.caption}
                          onChange={(e) =>
                            handleUpdatePhotoMeta(slot.id, { caption: e.target.value })
                          }
                          placeholder="Add caption..."
                          aria-label={`${roleLabel} caption`}
                          className="w-full bg-transparent text-xs text-ivory placeholder:text-subtle focus:outline-none border-b border-transparent focus:border-ivory/25 pb-0.5"
                        />
                        <input
                          type="text"
                          value={slot.dateLabel}
                          onChange={(e) =>
                            handleUpdatePhotoMeta(slot.id, { dateLabel: e.target.value })
                          }
                          placeholder="Date (optional)"
                          aria-label={`${roleLabel} date`}
                          className="w-full bg-transparent text-[11px] text-muted placeholder:text-subtle/70 focus:outline-none"
                        />
                      </div>

                      {/* Replace inspiration with achievement while preserving original */}
                      {isInsp && slot.imageDataUrl && !slot.replacedWithAchievement && (
                        <button
                          type="button"
                          onClick={() => replaceAchieveRefs.current[slot.id]?.click()}
                          className="inline-flex items-center justify-center gap-1.5 w-full py-1.5 rounded-lg bg-lime/12 hover:bg-lime/22 border border-lime/35 text-[11px] font-semibold text-lime transition-colors"
                        >
                          <Replace className="w-3 h-3" aria-hidden="true" />
                          <span>Replace when achieved</span>
                        </button>
                      )}

                      {slot.previousInspirationDataUrl && (
                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-ivory/8 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxPhoto({
                                src: slot.previousInspirationDataUrl ?? '',
                                caption: `Original inspiration for ${node.title}`,
                                meta: 'Saved original inspiration',
                              })
                            }
                            className="inline-flex items-center gap-1 text-indigo hover:text-ivory transition-colors"
                          >
                            <History className="w-3 h-3" aria-hidden="true" />
                            <span>View original</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRestoreInspiration(slot.id)}
                            className="text-muted hover:text-ivory transition-colors"
                          >
                            Restore
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-6 sm:px-8 py-4 border-t border-ivory/10 bg-night-deep/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setEditingDetails((v) => !v)}
              className="text-sm font-medium text-muted hover:text-ivory transition-colors"
            >
              {editingDetails ? 'Done editing' : 'Edit vision'}
            </button>

            {confirmDelete ? (
              <div className="inline-flex items-center gap-2 text-xs">
                <span className="text-coral">Delete this destination?</span>
                <button
                  type="button"
                  onClick={() => { if (window.confirm("Delete this destination and its photos?")) onDeleteNode(node.id); }}
                  className="px-2.5 py-1 rounded-md bg-coral text-night font-semibold"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-muted hover:text-ivory"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="text-sm text-subtle hover:text-coral transition-colors"
              >
                Delete
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onToggleAchieved(node.id)}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
              node.achieved
                ? 'bg-night-surface text-lime border border-lime/45 hover:bg-night-elevated'
                : 'bg-lime text-night hover:opacity-92 shadow-[0_0_24px_rgba(200,242,119,0.25)]'
            }`}
          >
            <Check className="w-4 h-4 stroke-[2.7]" aria-hidden="true" />
            <span>{node.achieved ? 'Achieved · Reopen' : 'Mark vision achieved'}</span>
          </button>
        </div>
      </div>

      {/* Fullscreen lightbox */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo preview"
          className="fixed inset-0 z-[60] bg-night-deep/95 p-5 sm:p-10 flex flex-col items-center justify-center gap-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxPhoto(null)}
            aria-label="Close photo preview"
            className="absolute top-5 right-5 w-10 h-10 rounded-full bg-night-elevated border border-ivory/15 text-ivory hover:text-aqua inline-flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <img
            src={lightboxPhoto.src}
            alt={lightboxPhoto.caption}
            className="max-h-[78vh] max-w-[92vw] rounded-xl object-contain border border-ivory/12"
            onClick={(e) => e.stopPropagation()}
          />
          <div className="text-center space-y-1 max-w-xl" onClick={(e) => e.stopPropagation()}>
            <p className="text-base font-medium text-ivory">{lightboxPhoto.caption}</p>
            <p className="text-xs text-muted uppercase tracking-[0.14em]">{lightboxPhoto.meta}</p>
          </div>
        </div>
      )}
    </div>
  );
}
