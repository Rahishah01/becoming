import { Lock, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { VisionWorld } from '../types';
import {
  formatDateShort,
  getDaysUntilUnlock,
  getUnlockDateForYear,
  getYearLifecycle,
  getLatestOpenYear,
  getNextLockedYears,
} from '../utils/calendar';
import {
  buildContourPaths,
  getTerrainForYear,
  TERRAIN_META,
} from '../utils/mapGeometry';

interface WorldsViewProps {
  worlds: VisionWorld[];
  activeWorldId: string;
  isGuest?: boolean;
  onSignIn?: () => void;
  onOpenWorld: (worldId: string) => void;
  onCreateWorld: (prefillYear?: number) => void;
  onDeleteWorld: (worldId: string) => void;
}

export function WorldsView({
  worlds,
  activeWorldId,
  isGuest = false,
  onSignIn,
  onOpenWorld,
  onCreateWorld,
  onDeleteWorld,
}: WorldsViewProps) {
  const [lockedMessageYear, setLockedMessageYear] = useState<number | null>(null);
  const now = new Date();
  const existingYears = new Set(worlds.map((w) => w.year));
  const futureYears = getNextLockedYears(now).filter((year) => !existingYears.has(year));
  const sortedWorlds = [...worlds].sort((a, b) => a.year - b.year);

  const renderMiniTerrain = (year: number, color: string, dimmed = false) => {
    const terrain = getTerrainForYear(year);
    const paths = buildContourPaths(terrain, year);
    return (
      <svg
        viewBox="0 0 1200 720"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className={`w-full h-24 rounded-lg bg-night-deep/80 border border-ivory/6 ${
          dimmed ? 'opacity-45 grayscale' : 'opacity-90'
        }`}
      >
        <g fill="none" stroke={color} strokeWidth="6" strokeOpacity="0.26">
          {paths.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
        {!dimmed && (
          <g fill={color} opacity="0.85">
            <circle cx="150" cy="590" r="16" fill="#F4B860" />
            <circle cx="420" cy="460" r="14" />
            <circle cx="640" cy="340" r="16" />
            <circle cx="880" cy="240" r="14" />
            <circle cx="1060" cy="130" r="16" />
          </g>
        )}
      </svg>
    );
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-ivory/10">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-aqua">
            Annual Worlds
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-ivory tracking-tight">
            A world for every year
          </h1>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            Explore past worlds with every memory preserved. Future worlds stay sealed until January 1 of that year in your local timezone — each unveiling its own terrain.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onCreateWorld(getLatestOpenYear(now))}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-lime hover:opacity-92 text-night text-sm font-semibold transition-opacity whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New world</span>
        </button>
      </div>

      {/* Inline locked notice when user clicks a locked future world */}
      {lockedMessageYear !== null && (
        <div
          role="status"
          className="panel-enter rounded-xl bg-night-elevated border border-indigo/35 px-5 py-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 text-sm text-ivory">
            <Lock className="w-4 h-4 text-indigo shrink-0" aria-hidden="true" />
            <span>
              <strong>{lockedMessageYear}</strong> is locked and unlocks automatically on{' '}
              <strong>{formatDateShort(getUnlockDateForYear(lockedMessageYear))}</strong>{' '}
              ({getDaysUntilUnlock(lockedMessageYear, now)} day
              {getDaysUntilUnlock(lockedMessageYear, now) === 1 ? '' : 's'} left).
              You can keep exploring unlocked worlds in the meantime.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLockedMessageYear(null)}
            className="text-xs font-semibold text-muted hover:text-ivory"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* World Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {sortedWorlds.map((world) => {
          const lifecycle = getYearLifecycle(world.year, now);
          const isActive = world.id === activeWorldId;
          const achieved = world.nodes.filter((n) => n.achieved).length;
          const color =
            lifecycle === 'past'
              ? '#F4B860'
              : lifecycle === 'preview'
                ? '#6EE1CD'
                : '#C8F277';
          const statusLabel =
            lifecycle === 'past'
              ? 'Past archive'
              : lifecycle === 'preview'
                ? `Preview · Live Jan 1, ${world.year}`
                : 'Current world';

          return (
            <div
              key={world.id}
              className={`rounded-2xl bg-night-elevated border p-5 flex flex-col justify-between gap-5 transition-colors ${
                isActive ? 'border-aqua/65' : 'border-ivory/10 hover:border-ivory/25'
              }`}
            >
              <div className="space-y-4">
                {renderMiniTerrain(world.year, color, false)}

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className="font-display text-4xl font-semibold tabular-nums leading-none"
                      style={{ color }}
                    >
                      {world.year}
                    </span>
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
                      {isActive ? 'Open now' : statusLabel}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-ivory">
                    {world.ownerName}&rsquo;s World
                  </p>
                  <p className="text-xs text-muted">
                    {TERRAIN_META[world.terrain].name} · {achieved}/{world.nodes.length}{' '}
                    achieved
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-ivory/8">
                <button
                  type="button"
                  onClick={() => onOpenWorld(world.id)}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-aqua/16 text-aqua border border-aqua/35'
                      : 'bg-night-surface hover:bg-ivory hover:text-night text-ivory'
                  }`}
                >
                  {isActive ? 'Return to map' : 'Explore world'}
                </button>
                {worlds.length > 1 && (
                  <button
                    type="button"
                    onClick={() => { if (window.confirm(`Delete ${world.ownerName}’s ${world.year} world and its memories?`)) onDeleteWorld(world.id); }}
                    aria-label={`Delete ${world.year} world`}
                    className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-subtle hover:text-coral hover:bg-night-surface transition-colors"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {/* Strictly Locked Future Worlds */}
        {futureYears.map((year, idx) => {
          const daysLeft = getDaysUntilUnlock(year, now);
          const color = idx === 0 ? '#8277FF' : '#FF8668';
          const terrain = getTerrainForYear(year);

          return (
            <button
              key={year}
              type="button"
              onClick={() => setLockedMessageYear(year)}
              className="group rounded-2xl bg-night-elevated/60 border border-ivory/8 hover:border-indigo/35 p-5 flex flex-col justify-between gap-5 text-left transition-colors"
            >
              <div className="space-y-4 w-full">
                <div className="relative">
                  {renderMiniTerrain(year, color, true)}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="w-10 h-10 rounded-full bg-night/90 border border-ivory/18 inline-flex items-center justify-center text-ivory/85 group-hover:text-indigo transition-colors">
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className="font-display text-4xl font-semibold tabular-nums leading-none opacity-80"
                      style={{ color }}
                    >
                      {year}
                    </span>
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-subtle">
                      Locked
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-ivory/85">
                    {idx === 0 ? 'Next world' : 'Future world'}
                  </p>
                  <p className="text-xs text-muted">
                    {TERRAIN_META[terrain].name} · Unlocks Jan 1, {year}
                  </p>
                </div>
              </div>

              <div className="w-full pt-3 border-t border-ivory/8 flex items-center justify-between text-xs text-subtle tabular-nums">
                <span>Opens in {daysLeft} day{daysLeft === 1 ? '' : 's'}</span>
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Footer note */}
      <div className="pt-6 border-t border-ivory/10 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <p>
          {isGuest
            ? 'Exploring a live preview. Sign in with Google to save your own worlds across devices.'
            : 'Synced privately to your account across devices.'}
        </p>
        {isGuest && onSignIn && (
          <button
            type="button"
            onClick={onSignIn}
            className="text-aqua hover:text-ivory font-semibold transition-colors"
          >
            Sign in with Google →
          </button>
        )}
      </div>
    </section>
  );
}
