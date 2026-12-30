import { ArrowLeft, ArrowRight, Check, Plus, X } from 'lucide-react';
import { useState } from 'react';
import {
  ACCENT_META,
  ACCENT_ORDER,
  createWorldFromTemplates,
  SUGGESTED_VISION_THEMES,
  type VisionTemplate,
} from '../data/seed';
import type { VisionWorld } from '../types';
import { getLatestOpenYear, getOpenYearOptions, getYearLifecycle, isYearLocked } from '../utils/calendar';
import { getTerrainForYear, TERRAIN_META } from '../utils/mapGeometry';

interface NewWorldModalProps {
  defaultYear?: number;
  carrySourceWorld?: VisionWorld | null;
  worlds: VisionWorld[];
  onCancel: () => void;
  onCreate: (world: VisionWorld) => void;
}

export function NewWorldModal({
  defaultYear = getLatestOpenYear(),
  carrySourceWorld,
  worlds,
  onCancel,
  onCreate,
}: NewWorldModalProps) {
  const safeDefaultYear = isYearLocked(defaultYear) ? getLatestOpenYear() : defaultYear;

  // Prefer the world the explorer just left. Otherwise, match its owner in the
  // previous year rather than copying another person's worlds.
  const sourceForYear = (target: number) => {
    if (carrySourceWorld?.year === target - 1) return carrySourceWorld;
    if (!carrySourceWorld) return null;
    return worlds
      .filter((w) => w.year === target - 1 && w.ownerName.trim().toLowerCase() === carrySourceWorld.ownerName.trim().toLowerCase())
      .sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;
  };
  const templatesForSource = (source: VisionWorld | null): VisionTemplate[] =>
    source ? source.nodes
      .filter((n) => !n.achieved && (n.carryDecision === 'carry' || n.carryDecision === 'rewrite'))
      .map((n) => ({
        title: n.title,
        mapLabel: n.mapLabel,
        description: n.carryDecision === 'rewrite' ? '' : n.description,
        accent: n.accent,
        milestones: n.carryDecision === 'rewrite' ? [] : n.milestones.filter((m) => !m.completed).map((m) => m.label),
      })) : [];

  const initialSource = sourceForYear(safeDefaultYear);
  const [step, setStep] = useState<1 | 2>(1);
  const [ownerName, setOwnerName] = useState(initialSource?.ownerName ?? '');
  const [year, setYear] = useState(safeDefaultYear);
  const [selectedTitles, setSelectedTitles] = useState<VisionTemplate[]>(() =>
    initialSource ? templatesForSource(initialSource) : SUGGESTED_VISION_THEMES.slice(0, 5)
  );
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [error, setError] = useState('');

  const yearOptions = getOpenYearOptions(safeDefaultYear);
  const terrain = getTerrainForYear(year);
  const source = sourceForYear(year);
  const sourceMatchesOwner = Boolean(source && source.ownerName.trim().toLowerCase() === ownerName.trim().toLowerCase());
  const carriedTemplates = sourceMatchesOwner ? templatesForSource(source) : [];
  const suggestedTemplates = [...carriedTemplates, ...SUGGESTED_VISION_THEMES]
    .filter((tpl, idx, all) => all.findIndex((other) => other.title.toLowerCase() === tpl.title.toLowerCase()) === idx);
  const allTemplates = [...suggestedTemplates, ...selectedTitles]
    .filter((tpl, idx, all) => all.findIndex((other) => other.title.toLowerCase() === tpl.title.toLowerCase()) === idx);
  const selectYear = (target: number) => {
    if (isYearLocked(target)) return;
    const nextSource = sourceForYear(target);
    setYear(target);
    if (nextSource) setOwnerName(nextSource.ownerName);
    setSelectedTitles(nextSource ? templatesForSource(nextSource) : SUGGESTED_VISION_THEMES.slice(0, 5));
    setError('');
  };
  const changeOwner = (name: string) => {
    setOwnerName(name);
    // Never transfer private material to a differently named world unintentionally.
    if (source && name.trim().toLowerCase() !== source.ownerName.trim().toLowerCase()) {
      setSelectedTitles(SUGGESTED_VISION_THEMES.slice(0, 5));
    } else if (source) {
      setSelectedTitles(templatesForSource(source));
    }
  };

  const toggleSuggested = (tpl: VisionTemplate) => {
    setSelectedTitles((prev) => {
      const exists = prev.some((item) => item.title.toLowerCase() === tpl.title.toLowerCase());
      if (exists) {
        return prev.filter((item) => item.title.toLowerCase() !== tpl.title.toLowerCase());
      }
      return [...prev, tpl];
    });
  };

  const addCustom = () => {
    const clean = customTitle.trim();
    if (!clean) return;
    if (selectedTitles.some((i) => i.title.toLowerCase() === clean.toLowerCase())) return;
    const nextAccent = ACCENT_ORDER[selectedTitles.length % ACCENT_ORDER.length];
    setSelectedTitles((prev) => [
      ...prev,
      {
        title: clean,
        mapLabel: clean.split(/\s+/).slice(0, 2).join(' '),
        description: customDesc.trim(),
        accent: nextAccent,
        milestones: [],
      },
    ]);
    setCustomTitle('');
    setCustomDesc('');
  };

  const handleBuild = (startBlank = false) => {
    if (isYearLocked(year)) { setError('This world is not unlocked yet.'); return; }
    const world = createWorldFromTemplates(
      ownerName.trim() || 'Explorer',
      year,
      startBlank ? [] : selectedTitles,
      { tagline: 'Your future is a world to explore.' }
    );
    onCreate(world);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create a new world"
      className="fixed inset-0 z-50 bg-night-deep/88 backdrop-blur-sm overflow-y-auto flex items-start sm:items-center justify-center p-4 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="panel-enter w-full max-w-2xl rounded-2xl bg-night border border-ivory/14 shadow-2xl overflow-hidden my-auto">
        <div className="px-6 sm:px-8 pt-6 pb-5 border-b border-ivory/8 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-aqua tabular-nums">
              Create your world · Step {step} / 2
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold text-ivory tracking-tight">
              {step === 1 ? 'Chart your territory' : 'Choose your destinations'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-muted hover:text-ivory hover:bg-night-elevated transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 sm:px-8 py-6 space-y-6">
          {step === 1 ? (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="world-owner"
                  className="text-xs font-semibold uppercase tracking-[0.14em] text-muted"
                >
                  Your name
                </label>
                <input
                  id="world-owner"
                  type="text"
                  value={ownerName}
                  onChange={(e) => changeOwner(e.target.value)}
                  placeholder="Your name"
                  className="w-full bg-night-elevated border border-ivory/15 rounded-xl px-4 py-3 text-base text-ivory placeholder:text-subtle focus:outline-none focus:border-aqua"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                  Target year
                </p>
                <div className="grid grid-cols-3 gap-3">
                  {yearOptions.map((y) => {
                    const selected = year === y;
                    return (
                      <button
                        key={y}
                        type="button"
                        onClick={() => selectYear(y)}
                        className={`p-3.5 rounded-xl border text-left transition-colors ${
                          selected
                            ? 'bg-night-surface border-aqua text-ivory'
                            : 'bg-night-elevated border-ivory/10 text-muted hover:text-ivory'
                        }`}
                      >
                        <p className="font-display text-2xl font-semibold tabular-nums">
                          {y}
                        </p>
                        <p className="text-[11px] text-subtle mt-0.5">
                          {getYearLifecycle(y) === 'preview' ? 'Preview ready' : getYearLifecycle(y) === 'active' ? 'Current year' : 'Past archive'}
                        </p>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-subtle pt-1">
                  Future worlds unlock on January 1 of their year in your local timezone.
                </p>
              </div>

              <div className="rounded-xl bg-night-elevated/70 border border-ivory/8 p-4 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-aqua">
                  Terrain preview · {TERRAIN_META[terrain].name}
                </p>
                <p className="text-xs text-muted">
                  {TERRAIN_META[terrain].subtitle}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-3">
                <p className="text-xs text-muted">
                  Select suggested visions or add your own destinations. Edit any vision after the map is generated.
                </p>

                {sourceMatchesOwner && (
                  <p className="text-xs text-aqua leading-relaxed" role="status">
                    {carriedTemplates.length ? `${carriedTemplates.length} chosen vision${carriedTemplates.length === 1 ? '' : 's'} from ${source?.year} are selected. Completed steps and photos stay in the original world. Rewrite visions start fresh.` : `No visions selected to carry from ${source?.year}. Choose new ones below or create a blank world.`}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                  {allTemplates.map((tpl) => {
                    const selected = selectedTitles.some(
                      (i) => i.title.toLowerCase() === tpl.title.toLowerCase()
                    );
                    const meta = ACCENT_META[tpl.accent];
                    return (
                      <button
                        key={tpl.title}
                        type="button"
                        onClick={() => toggleSuggested(tpl)}
                        aria-pressed={selected}
                        className={`p-3 rounded-xl border text-left transition-colors flex items-start justify-between gap-2.5 ${
                          selected
                            ? 'bg-night-surface border-aqua/65 text-ivory'
                            : 'bg-night-elevated border-ivory/8 text-ivory/80 hover:border-ivory/22'
                        }`}
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: meta.hex }}
                            />
                            <p className="text-sm font-semibold truncate">{tpl.title}</p>
                          </div>
                          <p className="text-[11px] text-muted line-clamp-1 pl-4">
                            {sourceMatchesOwner && carriedTemplates.some(c => c.title === tpl.title) ? 'From previous world' : tpl.mapLabel}
                          </p>
                        </div>
                        {selected && (
                          <Check className="w-4 h-4 text-lime shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addCustom();
                }}
                className="space-y-2 pt-2 border-t border-ivory/8"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                  Add custom destination
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="Vision title..."
                    aria-label="Custom vision title"
                    className="flex-1 bg-night-elevated border border-ivory/15 rounded-lg px-3 py-2 text-sm text-ivory placeholder:text-subtle focus:outline-none focus:border-aqua"
                  />
                  <button
                    type="submit"
                    disabled={!customTitle.trim()}
                    className="px-3.5 py-2 rounded-lg bg-night-surface hover:bg-aqua hover:text-night disabled:opacity-40 text-sm font-semibold text-ivory transition-colors inline-flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={customDesc}
                  onChange={(e) => setCustomDesc(e.target.value)}
                  placeholder="Optional short description..."
                  aria-label="Custom vision description"
                  className="w-full bg-night-elevated border border-ivory/10 rounded-lg px-3 py-1.5 text-xs text-ivory placeholder:text-subtle focus:outline-none focus:border-aqua"
                />
              </form>

              <p className="text-xs text-aqua tabular-nums">
                {selectedTitles.length} destination{selectedTitles.length === 1 ? '' : 's'} ready for your {year} map
              </p>
            </>
          )}
        </div>

        <div className="px-6 sm:px-8 py-4 border-t border-ivory/10 bg-night-deep/60 flex flex-wrap items-center justify-between gap-3">
          {error && <p role="alert" className="text-xs text-coral w-full">{error}</p>}
          {step === 1 ? (
            <button
              type="button"
              onClick={() => handleBuild(true)}
              className="text-xs sm:text-sm font-medium text-muted hover:text-ivory transition-colors"
            >
              Start blank instead
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ivory transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back</span>
            </button>
          )}

          {step === 1 ? (
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-lime text-night text-sm font-semibold hover:opacity-92 transition-opacity"
            >
              <span>Next: Destinations</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleBuild(false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-lime text-night text-sm font-semibold hover:opacity-92 transition-opacity"
            >
              <Check className="w-4 h-4 stroke-[2.7]" aria-hidden="true" />
              <span>Generate {year} map</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
