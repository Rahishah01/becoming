import { ArrowLeft, ArrowRight, Check, Loader2, Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  ACCENT_META,
  ACCENT_ORDER,
  createWorldFromTemplates,
  SUGGESTED_VISION_THEMES,
  type VisionTemplate,
} from '../data/seed';
import type { VisionWorld } from '../types';
import { getLatestOpenYear, getOpenYearOptions, getYearLifecycle } from '../utils/calendar';
import { getTerrainForYear, TERRAIN_META } from '../utils/mapGeometry';
import { JugnuCanvas } from './JugnuCanvas';

interface OnboardingViewProps {
  defaultName: string;
  email: string;
  saving: boolean;
  onComplete: (world: VisionWorld) => void;
  onSignOut: () => void;
  onImport?: () => void;
  error?: string | null;
}

export function OnboardingView({
  defaultName,
  email,
  saving,
  onComplete,
  onSignOut,
  onImport,
  error,
}: OnboardingViewProps) {
  const cursorRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });

  const [step, setStep] = useState<1 | 2>(1);
  const [ownerName, setOwnerName] = useState(defaultName);
  const [year, setYear] = useState(getLatestOpenYear());
  const [selectedTitles, setSelectedTitles] = useState<VisionTemplate[]>(
    SUGGESTED_VISION_THEMES.slice(0, 5)
  );
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');

  const yearOptions = getOpenYearOptions(year);
  const terrain = getTerrainForYear(year);

  const toggleSuggested = (tpl: VisionTemplate) => {
    setSelectedTitles((prev) => {
      const exists = prev.some(
        (item) => item.title.toLowerCase() === tpl.title.toLowerCase()
      );
      if (exists) {
        return prev.filter(
          (item) => item.title.toLowerCase() !== tpl.title.toLowerCase()
        );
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

  const handleFinish = (startBlank = false) => {
    const world = createWorldFromTemplates(
      ownerName.trim() || defaultName || 'Explorer',
      year,
      startBlank ? [] : selectedTitles,
      { tagline: 'Your future is a world to explore.', isDemo: false }
    );
    onComplete(world);
  };

  return (
    <div
      className="relative min-h-screen bg-night text-ivory flex items-center justify-center p-4 sm:p-6 overflow-hidden"
      onPointerMove={(e) => {
        cursorRef.current = { x: e.clientX, y: e.clientY, active: true };
      }}
      onPointerLeave={() => {
        cursorRef.current.active = false;
      }}
    >
      <JugnuCanvas
        cursorRef={cursorRef}
        count={24}
        opacityScale={0.78}
        repelRadius={115}
        className="pointer-events-none fixed inset-0 w-full h-full z-0"
      />

      <div className="panel-enter relative z-10 w-full max-w-2xl rounded-2xl bg-night-deep/92 backdrop-blur-md border border-ivory/14 shadow-2xl overflow-hidden">
        <div className="px-6 sm:px-8 pt-6 pb-5 border-b border-ivory/8 flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3">
              <span className="font-wordmark text-2xl text-ivory leading-none">
                becoming.
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-aqua tabular-nums">
                Welcome · Step {step} / 2
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-semibold text-ivory tracking-tight">
              {step === 1 ? 'Create your first world' : 'Pick your visions'}
            </h1>
            <p className="text-xs text-muted">
              Signed in as {email}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="text-xs font-medium text-muted hover:text-ivory transition-colors whitespace-nowrap"
          >
            Sign out
          </button>
        </div>

        <div className="px-6 sm:px-8 py-6 space-y-6">
          {error && <p role="alert" className="text-sm text-coral">{error}</p>}
          {step === 1 && onImport && <button type="button" disabled={saving} onClick={onImport} className="text-sm text-aqua hover:text-ivory disabled:opacity-50">Import a saved world from this browser</button>}
          {step === 1 ? (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="onboard-name"
                  className="text-xs font-semibold uppercase tracking-[0.14em] text-muted"
                >
                  What should we call your world?
                </label>
                <input
                  id="onboard-name"
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  maxLength={100}
                  placeholder="Your name"
                  className="w-full bg-night-elevated border border-ivory/15 rounded-xl px-4 py-3 text-base text-ivory placeholder:text-subtle focus:outline-none focus:border-aqua"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                  Starting year
                </p>
                <div className="grid grid-cols-3 gap-3">
                  {yearOptions.map((y) => {
                    const selected = year === y;
                    return (
                      <button
                        key={y}
                        type="button"
                        onClick={() => setYear(y)}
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
              </div>

              <div className="rounded-xl bg-night-elevated/70 border border-ivory/8 p-4 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-aqua">
                  Terrain preview · {TERRAIN_META[terrain].name}
                </p>
                <p className="text-xs text-muted">{TERRAIN_META[terrain].subtitle}</p>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-3">
                <p className="text-xs text-muted">
                  Choose themes to seed your personal village map, or add your own custom visions. You can edit, rename, or remove anything anytime.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                  {SUGGESTED_VISION_THEMES.map((tpl) => {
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
                            {tpl.mapLabel}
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
                    maxLength={160}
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
                  maxLength={2000}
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
          {step === 1 ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleFinish(true)}
              className="text-xs sm:text-sm font-medium text-muted hover:text-ivory transition-colors"
            >
              Start blank instead
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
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
              <span>Next: Visions</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleFinish(false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-lime text-night text-sm font-semibold hover:opacity-92 transition-opacity disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="w-4 h-4 stroke-[2.7]" aria-hidden="true" />
              )}
              <span>{saving ? 'Creating...' : `Create ${year} map`}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
