import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { ACCENT_META } from '../data/seed';
import type { CarryDecision, VisionWorld, WrappedStoryData } from '../types';
import {
  formatDateShort,
  getRecapUnlockDate,
  isRecapOfficiallyUnlocked,
} from '../utils/calendar';
import { YearWrappedStory } from './YearWrappedStory';

interface RecapViewProps {
  world: VisionWorld;
  onSetCarryDecision: (nodeId: string, decision: CarryDecision) => void;
  onSaveWrapped: (wrapped: WrappedStoryData) => void;
  onExportPdf: () => void;
  onExportPng: () => void;
  isExporting: boolean;
  onOpenNode: (nodeId: string) => void;
}

const DECISIONS: Array<{ id: CarryDecision; label: string }> = [
  { id: 'carry', label: 'Carry forward' },
  { id: 'rewrite', label: 'Rewrite' },
  { id: 'release', label: 'Release' },
];

export function RecapView({
  world,
  onSetCarryDecision,
  onSaveWrapped,
  onExportPdf,
  onExportPng,
  isExporting,
  onOpenNode,
}: RecapViewProps) {
  const [storyOpen, setStoryOpen] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [wrappedError, setWrappedError] = useState<string | null>(null);

  const unlocked = isRecapOfficiallyUnlocked(world.year);
  const unlockDate = getRecapUnlockDate(world.year);

  const achieved = world.nodes.filter((n) => n.achieved);
  const unfinished = world.nodes.filter((n) => !n.achieved);
  const totalMs = world.nodes.reduce((s, n) => s + n.milestones.length, 0);
  const doneMs = world.nodes.reduce(
    (s, n) => s + n.milestones.filter((m) => m.completed).length,
    0
  );
  const totalPhotos = world.nodes.reduce(
    (s, n) => s + n.photos.filter((p) => Boolean(p.imageDataUrl) && (p.role === 'memory' || p.replacedWithAchievement)).length,
    0
  );

  const safeIdx = Math.min(slideIdx, Math.max(0, world.nodes.length - 1));
  const current = world.nodes[safeIdx];
  const inspPhoto =
    current?.photos.find((p) => p.role === 'inspiration' || p.previousInspirationDataUrl) ??
    current?.photos[0];
  const memPhoto =
    current?.photos.find((p) => p.role === 'memory' || p.replacedWithAchievement) ??
    current?.photos[1];

  const handleGenerateAiRecap = async () => {
    if (!window.confirm("Generate an AI recap? Your name, vision descriptions, milestone labels and photo captions will be sent to Gemini. Your photographs are not sent to Gemini.")) return;
    setGenerating(true);
    setWrappedError(null);
    try {
      const response = await fetch('/api/wrapped', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerName: world.ownerName,
          year: world.year,
          motto: world.tagline,
          pages: world.nodes.map((node) => {
            const insp = node.photos.find(
              (p) => p.role === 'inspiration' || p.previousInspirationDataUrl
            );
            const mem = node.photos.find(
              (p) => p.role === 'memory' || p.replacedWithAchievement
            );
            const doneCount = node.milestones.filter((m) => m.completed).length;
            const status = node.achieved
              ? 'realized'
              : doneCount > 0
                ? 'in_progress'
                : 'not_started';
            const milestoneSummary = node.milestones
              .map((m) => `${m.completed ? '[done]' : '[open]'} ${m.label}`)
              .join('; ');
            return {
              title: node.title,
              statement: node.description,
              reflection: milestoneSummary,
              status,
              dreamCaption: insp?.caption ?? '',
              memoryCaption: mem?.caption ?? '',
              hasDreamPhoto: Boolean(
                insp?.imageDataUrl || insp?.previousInspirationDataUrl
              ),
              hasMemoryPhoto: Boolean(mem?.imageDataUrl),
              replacedDream: Boolean(
                node.photos.some((p) => p.replacedWithAchievement)
              ),
            };
          }),
        }),
      });

      const payload = (await response.json()) as {
        wrapped?: Omit<WrappedStoryData, 'generatedAt'>;
        generatedAt?: number;
        error?: string;
      };

      if (!response.ok || !payload.wrapped) {
        throw new Error(payload.error || 'Could not compose your recap story right now.');
      }

      onSaveWrapped({
        ...payload.wrapped,
        generatedAt: payload.generatedAt ?? Date.now(),
      });
      setStoryOpen(true);
    } catch (err) {
      setWrappedError(
        err instanceof Error
          ? err.message
          : 'Could not compose your recap story right now.'
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-ivory/10">
        <div className="space-y-2.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em]">
            <Calendar className="w-3.5 h-3.5 text-aqua" aria-hidden="true" />
            <span className={unlocked ? 'text-lime' : 'text-amber'}>
              {unlocked
                ? `Official Year Wrapped · ${world.year}`
                : `Preview · Official recap opens ${formatDateShort(unlockDate)}`}
            </span>
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-semibold text-ivory tracking-tight leading-[1.02]">
            Your year in motion.
          </h1>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            A living recap of {world.ownerName}&rsquo;s {world.year} village — photo comparisons, milestone counts, an AI-written story reel, and gentle choices for what carries forward.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onExportPng}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-ivory/15 hover:border-aqua text-sm font-medium text-ivory transition-colors whitespace-nowrap"
          >
            <ImageIcon className="w-4 h-4 text-aqua" aria-hidden="true" />
            <span>Save card</span>
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            disabled={isExporting}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-ivory/15 hover:border-aqua text-sm font-medium text-ivory transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-aqua" aria-hidden="true" />
            <span>{isExporting ? 'Exporting...' : 'Download PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => setStoryOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-lime text-night text-sm font-semibold hover:opacity-92 transition-opacity whitespace-nowrap"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Play story</span>
          </button>
        </div>
      </div>

      {/* AI Story Recap Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#1B2342] via-night-elevated to-[#11242E] border border-indigo/35 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>AI Story Recap</span>
          </div>
          {world.wrapped ? (
            <>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ivory leading-tight">
                &ldquo;{world.wrapped.eraTitle}&rdquo;
              </h2>
              <p className="text-sm sm:text-base text-ivory/82 leading-relaxed">
                {world.wrapped.openingLine}
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1 text-[11px] uppercase tracking-[0.14em] text-aqua">
                {world.wrapped.themeWords.map((word) => (
                  <span key={word}>{word}</span>
                ))}
              </div>
            </>
          ) : (
            <>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ivory">
                Turn your village journey into a story.
              </h2>
              <p className="text-sm text-muted leading-relaxed">
                Generate a poetic year-in-review story from your destinations, milestones, and captions. Optional AI uses Gemini; the regular story works without AI.
              </p>
            </>
          )}
          {wrappedError && (
            <p role="alert" className="text-xs sm:text-sm text-coral pt-1">
              {wrappedError}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {world.wrapped ? (
            <>
              <button
                type="button"
                onClick={() => setStoryOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-aqua text-night text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>Open AI story</span>
              </button>
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerateAiRecap()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-ivory/20 hover:border-aqua text-sm font-medium text-ivory disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {generating ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{generating ? 'Composing...' : 'Regenerate'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleGenerateAiRecap()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo text-night text-sm font-semibold hover:opacity-92 disabled:opacity-55 transition-opacity whitespace-nowrap"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{generating ? 'Writing story...' : 'Generate AI Recap'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Saved Recap History (shown when multiple recaps are stored) */}
      {world.recapHistory && world.recapHistory.length > 1 && (
        <div className="rounded-2xl bg-night-elevated/70 border border-ivory/8 p-4 sm:p-5 space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            Saved Recap History ({world.recapHistory.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {world.recapHistory.slice(0, 6).map((entry) => (
              <span
                key={entry.id}
                className="text-xs text-ivory/85 bg-night-deep border border-ivory/10 rounded-lg px-3 py-1.5"
              >
                &ldquo;{entry.eraTitle}&rdquo; &middot;{' '}
                <span className="text-subtle">
                  {new Date(entry.generatedAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Real Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        {[
          {
            label: 'Destinations achieved',
            value: `${achieved.length} / ${world.nodes.length}`,
            color: 'text-lime',
          },
          {
            label: 'Milestones completed',
            value: `${doneMs} / ${totalMs}`,
            color: 'text-aqua',
          },
          {
            label: 'Open visions',
            value: String(unfinished.length),
            color: 'text-coral',
          },
          {
            label: 'Memory photos',
            value: String(totalPhotos),
            color: 'text-indigo',
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl bg-night-elevated border border-ivory/8 p-5 space-y-1"
          >
            <p className={`font-display text-3xl sm:text-4xl font-semibold ${item.color}`}>
              {item.value}
            </p>
            <p className="text-xs text-muted">{item.label}</p>
          </div>
        ))}
      </div>

      {/* Interactive Photo Comparison Browser */}
      {current && (
        <div className="rounded-2xl bg-night-elevated border border-ivory/10 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-aqua tabular-nums">
                {String(safeIdx + 1).padStart(2, '0')} /{' '}
                {String(world.nodes.length).padStart(2, '0')} ·{' '}
                {current.achieved ? 'Achieved' : 'Open'}
              </p>
              <button
                type="button"
                onClick={() => onOpenNode(current.id)}
                className="font-display text-2xl sm:text-3xl font-semibold text-ivory hover:text-aqua transition-colors text-left"
              >
                {current.title}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeIdx === 0}
                onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                aria-label="Previous destination"
                className="w-9 h-9 rounded-lg border border-ivory/15 hover:border-aqua inline-flex items-center justify-center text-ivory disabled:opacity-30 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={safeIdx >= world.nodes.length - 1}
                onClick={() =>
                  setSlideIdx((i) => Math.min(world.nodes.length - 1, i + 1))
                }
                aria-label="Next destination"
                className="w-9 h-9 rounded-lg border border-ivory/15 hover:border-aqua inline-flex items-center justify-center text-ivory disabled:opacity-30 transition-colors"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-xl overflow-hidden bg-night-deep border border-ivory/8">
              <div className="aspect-[16/11] w-full flex items-center justify-center overflow-hidden">
                {inspPhoto?.previousInspirationDataUrl || inspPhoto?.imageDataUrl ? (
                  <img
                    src={
                      inspPhoto.previousInspirationDataUrl ??
                      inspPhoto.imageDataUrl ??
                      ''
                    }
                    alt={inspPhoto.caption || 'Inspiration'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <p className="text-xs text-subtle px-6 text-center">
                    No inspiration photo added yet
                  </p>
                )}
              </div>
              <div className="p-3.5 border-t border-ivory/8 space-y-0.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo">
                  Original Inspiration
                </p>
                <p className="text-xs text-muted truncate">
                  {inspPhoto?.caption || current.description || '—'}
                </p>
              </div>
            </div>

            <div className="rounded-xl overflow-hidden bg-night-deep border border-ivory/8">
              <div className="aspect-[16/11] w-full flex items-center justify-center overflow-hidden">
                {memPhoto?.imageDataUrl ? (
                  <img
                    src={memPhoto.imageDataUrl}
                    alt={memPhoto.caption || 'Real memory'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <p className="text-xs text-subtle px-6 text-center">
                    Space waiting for a real memory photo
                  </p>
                )}
              </div>
              <div className="p-3.5 border-t border-ivory/8 space-y-0.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-lime">
                  {memPhoto?.replacedWithAchievement ? 'Achieved Moment' : 'Real Memory'}
                </p>
                <p className="text-xs text-muted truncate">
                  {memPhoto?.caption || 'No real memory uploaded yet.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Carry forward, rewrite or release */}
      {unfinished.length > 0 && (
        <div className="space-y-5">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-aqua">
              Year-End Choices
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold text-ivory">
              Carry forward, rewrite, or release
            </h2>
            <p className="text-sm text-muted max-w-2xl">
              Nothing is ever auto-copied or treated as a failure. Choose which open destinations you&rsquo;ll bring with you when your {world.year + 1} village unlocks on January 1, {world.year + 1}.
            </p>
          </div>

          <div className="divide-y divide-ivory/8 border-t border-b border-ivory/10">
            {unfinished.map((node) => {
              const chosen = node.carryDecision;
              const meta = ACCENT_META[node.accent];
              const done = node.milestones.filter((m) => m.completed).length;

              return (
                <div
                  key={node.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="mt-2 w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: meta.hex }}
                    />
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-display text-lg font-semibold text-ivory">
                        {node.title}
                      </p>
                      <p className="text-xs text-muted tabular-nums">
                        {done} / {node.milestones.length} milestones completed
                      </p>
                    </div>
                  </div>

                  <div
                    role="group"
                    aria-label={`Carry-forward choice for ${node.title}`}
                    className="inline-flex items-center p-1 rounded-xl bg-night-elevated border border-ivory/10 shrink-0"
                  >
                    {DECISIONS.map((dec) => {
                      const active = chosen === dec.id;
                      return (
                        <button
                          key={dec.id}
                          type="button"
                          onClick={() => onSetCarryDecision(node.id, dec.id)}
                          aria-pressed={active}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-aqua text-night font-semibold'
                              : 'text-muted hover:text-ivory'
                          }`}
                        >
                          {dec.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {storyOpen && (
        <YearWrappedStory
          world={world}
          isPreview={!unlocked}
          onClose={() => setStoryOpen(false)}
          onExportPdf={onExportPdf}
          onExportPng={onExportPng}
          isExporting={isExporting}
        />
      )}
    </section>
  );
}
