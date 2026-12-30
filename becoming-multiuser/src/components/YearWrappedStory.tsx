import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ACCENT_META } from '../data/seed';
import type { VisionWorld } from '../types';
import { TERRAIN_META } from '../utils/mapGeometry';

interface YearWrappedStoryProps {
  world: VisionWorld;
  isPreview: boolean;
  onClose: () => void;
  onExportPdf: () => void;
  onExportPng: () => void;
  isExporting: boolean;
}

const TOTAL_SLIDES = 6;

export function YearWrappedStory({
  world,
  isPreview,
  onClose,
  onExportPdf,
  onExportPng,
  isExporting,
}: YearWrappedStoryProps) {
  const [slide, setSlide] = useState(0);

  const achieved = world.nodes.filter((n) => n.achieved);
  const open = world.nodes.filter((n) => !n.achieved);
  const totalMs = world.nodes.reduce((s, n) => s + n.milestones.length, 0);
  const doneMs = world.nodes.reduce(
    (s, n) => s + n.milestones.filter((m) => m.completed).length,
    0
  );
  const photosWithImage = world.nodes.flatMap((n) =>
    n.photos
      .filter((p) => Boolean(p.imageDataUrl || p.previousInspirationDataUrl))
      .map((p) => ({
        nodeTitle: n.title,
        mapLabel: n.mapLabel,
        role: p.replacedWithAchievement ? 'Achieved' : p.role === 'inspiration' ? 'Inspiration' : 'Memory',
        src: p.imageDataUrl ?? p.previousInspirationDataUrl ?? '',
        caption: p.caption,
      }))
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setSlide((s) => Math.min(TOTAL_SLIDES - 1, s + 1));
      if (e.key === 'ArrowLeft') setSlide((s) => Math.max(0, s - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const bgGradients = [
    'from-[#101524] via-[#171E36] to-[#0A0E19]',
    'from-[#0D1A1C] via-[#101524] to-[#090E18]',
    'from-[#19152E] via-[#101524] to-[#0A0E19]',
    'from-[#24161A] via-[#101524] to-[#0A0E19]',
    'from-[#12192A] via-[#101524] to-[#0A0E19]',
    'from-[#141F17] via-[#101524] to-[#090D16]',
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${world.year} Year Wrapped story`}
      className={`fixed inset-0 z-50 bg-gradient-to-br ${bgGradients[slide]} text-ivory flex flex-col`}
    >
      {/* Top progress bars */}
      <div className="px-5 sm:px-8 pt-5 pb-3 flex flex-col gap-3 max-w-5xl w-full mx-auto">
        <div className="grid grid-cols-6 gap-2" aria-hidden="true">
          {Array.from({ length: TOTAL_SLIDES }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setSlide(i)}
              className="h-1 rounded-full overflow-hidden bg-ivory/16 focus:outline-none"
              aria-label={`Jump to slide ${i + 1}`}
            >
              <span
                className={`block h-full transition-all duration-300 ${
                  i <= slide ? 'w-full bg-aqua' : 'w-0'
                }`}
              />
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between text-xs text-muted">
          <span className="font-wordmark text-2xl text-ivory leading-none">
            becoming.
          </span>
          <span className="uppercase tracking-[0.16em] text-[11px] tabular-nums">
            {isPreview ? 'Preview · ' : ''}
            {world.year} Wrapped · {slide + 1} / {TOTAL_SLIDES}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close story"
            className="w-9 h-9 rounded-full bg-ivory/8 hover:bg-ivory/16 inline-flex items-center justify-center text-ivory transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Slide Stage */}
      <div className="flex-1 flex items-center justify-center px-5 sm:px-8 py-6 overflow-y-auto">
        <div className="panel-enter max-w-4xl w-full" key={slide}>
          {slide === 0 && (
            <div className="text-center space-y-6 py-8">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-aqua">
                {world.ownerName}&rsquo;s Village · {TERRAIN_META[world.terrain].name}
              </p>
              <h2 className="font-display text-5xl sm:text-7xl font-semibold tracking-tight leading-[1.02]">
                {world.wrapped ? `“${world.wrapped.eraTitle}”` : `${world.year}, in motion.`}
              </h2>
              <p className="text-base sm:text-lg text-muted max-w-xl mx-auto leading-relaxed">
                {world.wrapped?.openingLine ||
                  'Every destination you explored, every milestone you moved closer to, and every real memory captured along the way.'}
              </p>
              {world.wrapped?.themeWords?.length ? (
                <div className="flex items-center justify-center gap-4 text-xs uppercase tracking-[0.2em] text-lime">
                  {world.wrapped.themeWords.map((w) => (
                    <span key={w}>{w}</span>
                  ))}
                </div>
              ) : null}
              {isPreview && (
                <p className="text-xs uppercase tracking-[0.16em] text-amber">
                  Live preview · Official recap unlocks December 15, {world.year}
                </p>
              )}
            </div>
          )}

          {slide === 1 && (
            <div className="space-y-8 text-center">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-lime">
                  Destinations Lit
                </p>
                <h2 className="font-display text-4xl sm:text-6xl font-semibold tracking-tight">
                  {achieved.length}{' '}
                  <span className="text-muted font-normal">of {world.nodes.length} achieved</span>
                </h2>
              </div>

              {achieved.length > 0 ? (
                <div className="flex flex-wrap justify-center gap-3">
                  {achieved.map((node) => (
                    <div
                      key={node.id}
                      className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-lime/12 border border-lime/35 text-sm font-medium text-ivory"
                    >
                      <span className="w-5 h-5 rounded-full bg-lime text-night inline-flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                      </span>
                      <span>{node.title}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-base text-muted max-w-md mx-auto">
                  No destinations marked achieved yet — as you light up landmarks along your {world.year} village trail, they will shine right here.
                </p>
              )}
            </div>
          )}

          {slide === 2 && (
            <div className="space-y-8 text-center">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-indigo">
                  {world.wrapped ? world.wrapped.superlativeTitle : 'Steps Taken'}
                </p>
                <h2 className="font-display text-4xl sm:text-6xl font-semibold tracking-tight tabular-nums">
                  {doneMs} / {totalMs} milestones
                </h2>
                {world.wrapped?.superlativeBody && (
                  <p className="text-sm sm:text-base text-muted max-w-xl mx-auto pt-1 leading-relaxed">
                    {world.wrapped.superlativeBody}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto">
                <div className="p-6 rounded-2xl bg-night-elevated border border-ivory/10 space-y-1">
                  <p className="font-display text-4xl font-semibold text-aqua tabular-nums">
                    {world.nodes.length}
                  </p>
                  <p className="text-xs uppercase tracking-[0.14em] text-muted">
                    Destinations mapped
                  </p>
                </div>
                <div className="p-6 rounded-2xl bg-night-elevated border border-ivory/10 space-y-1">
                  <p className="font-display text-4xl font-semibold text-lime tabular-nums">
                    {doneMs}
                  </p>
                  <p className="text-xs uppercase tracking-[0.14em] text-muted">
                    Milestones checked
                  </p>
                </div>
                <div className="p-6 rounded-2xl bg-night-elevated border border-ivory/10 space-y-1">
                  <p className="font-display text-4xl font-semibold text-coral tabular-nums">
                    {photosWithImage.length}
                  </p>
                  <p className="text-xs uppercase tracking-[0.14em] text-muted">
                    Photos preserved
                  </p>
                </div>
              </div>
            </div>
          )}

          {slide === 3 && (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-coral">
                  Highlights &amp; Memories
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight">
                  Snapshots from {world.year}
                </h2>
              </div>

              {photosWithImage.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 max-h-[48vh] overflow-y-auto pr-1">
                  {photosWithImage.slice(0, 9).map((ph, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl overflow-hidden bg-night-elevated border border-ivory/10"
                    >
                      <img
                        src={ph.src}
                        alt={ph.caption || ph.nodeTitle}
                        className="w-full aspect-[4/3] object-cover"
                      />
                      <div className="p-2.5 space-y-0.5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-aqua">
                          {ph.role} · {ph.mapLabel}
                        </p>
                        {ph.caption && (
                          <p className="text-xs text-ivory/90 truncate">{ph.caption}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : world.wrapped?.highlightReel?.length ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl mx-auto">
                  {world.wrapped.highlightReel.slice(0, 4).map((hl, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-night-elevated border border-ivory/10 p-5 space-y-1.5 text-left"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-coral">
                        {hl.visionTitle}
                      </p>
                      <p className="font-display text-lg font-semibold text-ivory">
                        {hl.headline}
                      </p>
                      <p className="text-xs text-muted leading-relaxed">{hl.note}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-ivory/10 bg-night-elevated/50 py-14 text-center space-y-2">
                  <p className="text-base text-ivory/85">No photographs placed yet.</p>
                  <p className="text-xs text-muted">
                    Add inspiration or real memory photos inside any destination to build your gallery.
                  </p>
                </div>
              )}
            </div>
          )}

          {slide === 4 && (
            <div className="space-y-6 text-center">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-aqua">
                  Still Unfolding
                </p>
                <h2 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight">
                  {open.length} destination{open.length === 1 ? '' : 's'} still open
                </h2>
                <p className="text-sm text-muted max-w-lg mx-auto leading-relaxed">
                  {world.wrapped?.gentleNoteForNextYear ||
                    "Unfinished visions are never failures. Carry them into your next village, rewrite them, or gently release them whenever you're ready."}
                </p>
              </div>

              {open.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2.5 max-w-2xl mx-auto">
                  {open.map((node) => (
                    <span
                      key={node.id}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-night-elevated border border-ivory/10 text-xs sm:text-sm text-ivory/90"
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: ACCENT_META[node.accent].hex }}
                      />
                      {node.title}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {slide === 5 && (
            <div className="text-center space-y-7 py-6">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-lime">
                Keep This Village
              </p>
              <h2 className="font-display text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.04]">
                Onward to {world.year + 1}.
              </h2>
              <p className="text-sm sm:text-base text-muted max-w-xl mx-auto leading-relaxed">
                {world.wrapped?.letterToNextYear ||
                  `Your ${world.year} map stays saved forever in your Worlds archive. Download a shareable recap card or export the complete annual PDF anytime.`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onExportPng}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-lime text-night text-sm font-semibold hover:opacity-92 transition-opacity"
                >
                  <ImageIcon className="w-4 h-4" aria-hidden="true" />
                  <span>Save recap card (PNG)</span>
                </button>
                <button
                  type="button"
                  onClick={onExportPdf}
                  disabled={isExporting}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-ivory/20 hover:border-aqua text-ivory text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>{isExporting ? 'Exporting...' : 'Download full PDF'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Prev / Next Controls */}
      <div className="px-5 sm:px-8 pb-6 pt-3 max-w-5xl w-full mx-auto flex items-center justify-between">
        <button
          type="button"
          disabled={slide === 0}
          onClick={() => setSlide((s) => Math.max(0, s - 1))}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-ivory/15 hover:border-ivory/35 text-sm font-medium text-ivory disabled:opacity-30 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span>Previous</span>
        </button>

        {slide < TOTAL_SLIDES - 1 ? (
          <button
            type="button"
            onClick={() => setSlide((s) => Math.min(TOTAL_SLIDES - 1, s + 1))}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-aqua text-night text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-night-surface border border-ivory/20 text-ivory text-sm font-semibold hover:border-aqua transition-colors"
          >
            <span>Done</span>
          </button>
        )}
      </div>
    </div>
  );
}
