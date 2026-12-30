import {
  Check,
  Image as ImageIcon,
  List,
  Lock,
  Map as MapIcon,
  Plus,
  X,
} from 'lucide-react';
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ACCENT_META } from '../data/seed';
import type { VisionNode, VisionWorld } from '../types';
import {
  formatDateShort,
  getDaysUntilUnlock,
  getUnlockDateForYear,
  getYearLifecycle,
  isYearLocked,
} from '../utils/calendar';
import {
  buildStarfield,
  computeAutoEdges,
  END_ANCHOR_INDEX,
  MAP_H,
  MAP_W,
  START_ANCHOR_INDEX,
  TERRAIN_META,
  VILLAGE_END,
  VILLAGE_START,
} from '../utils/mapGeometry';
import { JugnuCanvas } from './JugnuCanvas';
import { VillageScenery } from './VillageScenery';

interface WorldMapViewProps {
  world: VisionWorld;
  selectedNodeId: string | null;
  celebratingNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onAddNode: () => void;
  onRelayout: () => void;
  onOpenWorlds: () => void;
  onOpenWrapped: () => void;
  onOpenNextYear: (nextYear: number) => void;
  onNotify: (msg: string) => void;
}

export function WorldMapView({
  world,
  selectedNodeId,
  celebratingNodeId,
  onSelectNode,
  onAddNode,
  onOpenWorlds,
  onOpenNextYear,
  onNotify,
}: WorldMapViewProps) {
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [portalNoticeOpen, setPortalNoticeOpen] = useState(false);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({
    w: MAP_W,
    h: MAP_H,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const cursorRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });

  useEffect(() => {
    setPortalNoticeOpen(false);
  }, [world.id]);

  useEffect(() => {
    if (viewMode !== 'map') return;
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ w: rect.width, h: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode]);

  const lifecycle = getYearLifecycle(world.year);
  const nextYear = world.year + 1;
  const nextYearLocked = isYearLocked(nextYear);
  const daysToNextYear = getDaysUntilUnlock(nextYear);

  const achievedCount = world.nodes.filter((n) => n.achieved).length;
  const totalMilestones = world.nodes.reduce((sum, n) => sum + n.milestones.length, 0);
  const doneMilestones = world.nodes.reduce(
    (sum, n) => sum + n.milestones.filter((m) => m.completed).length,
    0
  );

  const stars = useMemo(() => buildStarfield(world.year, 52), [world.year]);

  const edges = useMemo(() => {
    if (world.edges && world.edges.length > 0) {
      const validIds = new Set(world.nodes.map((n) => n.id));
      const filtered = world.edges.filter(([a, b]) => validIds.has(a) && validIds.has(b));
      if (filtered.length > 0) return filtered;
    }
    return computeAutoEdges(world.nodes, world.terrain);
  }, [world.edges, world.nodes, world.terrain]);

  const nodeMap = useMemo(() => {
    const map = new Map<string, VisionNode>();
    world.nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [world.nodes]);

  // Identify nodes closest to Start Hut and End Portal for faint connecting route
  const startNode =
    world.nodes[START_ANCHOR_INDEX] ??
    [...world.nodes].sort(
      (a, b) =>
        Math.hypot(a.x - VILLAGE_START.x, a.y - VILLAGE_START.y) -
        Math.hypot(b.x - VILLAGE_START.x, b.y - VILLAGE_START.y)
    )[0];

  const endNode =
    world.nodes[END_ANCHOR_INDEX] ??
    [...world.nodes].sort(
      (a, b) =>
        Math.hypot(a.x - VILLAGE_END.x, a.y - VILLAGE_END.y) -
        Math.hypot(b.x - VILLAGE_END.x, b.y - VILLAGE_END.y)
    )[0];

  const updateCursorFromEvent = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    cursorRef.current = {
      x: clientX - rect.left,
      y: clientY - rect.top,
      active: true,
    };
  };

  // Dynamically fit the village + any added visions and match container aspect ratio
  // so there are never empty bands on either side of the map.
  const viewBox = useMemo(() => {
    const padX = 95;
    const padTop = 76;
    const padBottom = 86;

    let minX = Math.min(35, VILLAGE_START.x - padX, VILLAGE_END.x - padX);
    let maxX = Math.max(MAP_W - 35, VILLAGE_START.x + padX, VILLAGE_END.x + padX);
    let minY = Math.min(20, VILLAGE_START.y - padTop, VILLAGE_END.y - padTop);
    let maxY = Math.max(MAP_H - 20, VILLAGE_START.y + padBottom, VILLAGE_END.y + padBottom);

    for (const node of world.nodes) {
      if (node.x - padX < minX) minX = node.x - padX;
      if (node.x + padX > maxX) maxX = node.x + padX;
      if (node.y - padTop < minY) minY = node.y - padTop;
      if (node.y + padBottom > maxY) maxY = node.y + padBottom;
    }

    const contentW = maxX - minX;
    const contentH = maxY - minY;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    const stageRatio = stageSize.w / Math.max(1, stageSize.h);
    const contentRatio = contentW / Math.max(1, contentH);

    let vbW = contentW;
    let vbH = contentH;
    if (stageRatio > contentRatio) {
      vbW = contentH * stageRatio;
    } else {
      vbH = contentW / stageRatio;
    }

    return `${Math.round(cx - vbW / 2)} ${Math.round(cy - vbH / 2)} ${Math.round(vbW)} ${Math.round(vbH)}`;
  }, [world.nodes, stageSize.w, stageSize.h]);

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    updateCursorFromEvent(e.clientX, e.clientY);
  };

  const handlePointerLeave = () => {
    cursorRef.current.active = false;
  };

  const handlePortalClick = () => {
    if (nextYearLocked) {
      setPortalNoticeOpen(true);
    } else {
      onOpenNextYear(nextYear);
    }
  };

  return (
    <section
      className={`relative flex flex-col bg-night ${
        viewMode === 'map'
          ? 'h-[calc(100vh-4rem)] overflow-hidden'
          : 'min-h-[calc(100vh-4rem)]'
      }`}
    >
      {/* Compact single-row world header */}
      <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-baseline gap-3 min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ivory leading-none tabular-nums">
            {world.year}
          </h1>
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-aqua truncate">
            {world.ownerName}&rsquo;s Village
          </span>
          {lifecycle === 'preview' && (
            <span className="hidden md:inline text-[11px] font-medium uppercase tracking-[0.14em] text-amber whitespace-nowrap">
              · Preview
            </span>
          )}
          <span className="hidden lg:inline text-xs text-muted truncate">
            · {TERRAIN_META[world.terrain].name}
          </span>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="hidden sm:flex items-center gap-3 text-xs tabular-nums">
            <span className="font-semibold text-aqua">
              {achievedCount}/{world.nodes.length} achieved
            </span>
            <span className="text-muted">
              {doneMilestones}/{totalMilestones} steps
            </span>
          </div>

          <div
            role="group"
            aria-label="View mode"
            className="inline-flex items-center p-1 rounded-lg bg-night-elevated border border-ivory/10"
          >
            <button
              type="button"
              onClick={() => setViewMode('map')}
              aria-pressed={viewMode === 'map'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'map'
                  ? 'bg-night-surface text-ivory'
                  : 'text-muted hover:text-ivory'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Village</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-night-surface text-ivory'
                  : 'text-muted hover:text-ivory'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>List</span>
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Enchanted Village Map — fills viewport edge-to-edge, auto-expands with added visions */}
      {viewMode === 'map' ? (
        <div className="w-full flex-1 min-h-0 flex flex-col">
          <div
            ref={stageRef}
            className="relative flex-1 min-h-0 w-full border-t border-ivory/10 world-canvas overflow-hidden select-none"
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
          >
            {/* Interactive SVG Village Map */}
            <svg
              viewBox={viewBox}
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label={`${world.ownerName}'s ${world.year} enchanted village vision map with start hut, ${world.nodes.length} destinations, and ${nextYear} portal`}
              className="relative z-10 w-full h-full block"
            >
              <defs>
                <filter id="node-glow" x="-80%" y="-80%" width="260%" height="260%">
                  <feGaussianBlur stdDeviation="7" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="lime-glow" x="-90%" y="-90%" width="280%" height="280%">
                  <feGaussianBlur stdDeviation="9" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <g>
                {/* Twilight canopy starlight */}
                <g>
                  {stars.map((s, idx) => (
                    <circle
                      key={`st-${idx}`}
                      cx={s.cx}
                      cy={s.cy}
                      r={s.r}
                      fill="#F8F7F3"
                      opacity={s.opacity}
                    />
                  ))}
                </g>

                {/* Enchanted Village Scenery, Start Hut & Next-Year Portal */}
                <VillageScenery
                  year={world.year}
                  nextYear={nextYear}
                  nextYearLocked={nextYearLocked}
                  onStartClick={() =>
                    onNotify(`Start Hut — Your ${world.year} journey begins right here.`)
                  }
                  onPortalClick={handlePortalClick}
                />

                {/* Route from Start Hut to first destination & last destination to Portal */}
                {startNode && (
                  <line
                    x1={VILLAGE_START.x + 36}
                    y1={VILLAGE_START.y - 10}
                    x2={startNode.x}
                    y2={startNode.y}
                    stroke="#F4B860"
                    strokeOpacity="0.45"
                    strokeWidth="1.6"
                    className="route-flow"
                  />
                )}
                {endNode && (
                  <line
                    x1={endNode.x}
                    y1={endNode.y}
                    x2={VILLAGE_END.x - 36}
                    y2={VILLAGE_END.y + 8}
                    stroke={nextYearLocked ? '#8277FF' : '#C8F277'}
                    strokeOpacity="0.48"
                    strokeWidth="1.6"
                    className="route-flow"
                  />
                )}

                {/* Constellation / Trail connecting edges */}
                <g>
                  {edges.map(([aId, bId], i) => {
                    const a = nodeMap.get(aId);
                    const b = nodeMap.get(bId);
                    if (!a || !b) return null;
                    const bothAchieved = a.achieved && b.achieved;
                    const active =
                      hoveredNodeId === aId ||
                      hoveredNodeId === bId ||
                      selectedNodeId === aId ||
                      selectedNodeId === bId;
                    const strokeColor = bothAchieved
                      ? '#C8F277'
                      : active
                        ? '#6EE1CD'
                        : '#98A2BC';
                    return (
                      <line
                        key={`e-${i}`}
                        x1={a.x}
                        y1={a.y}
                        x2={b.x}
                        y2={b.y}
                        stroke={strokeColor}
                        strokeOpacity={bothAchieved ? 0.68 : active ? 0.72 : 0.28}
                        strokeWidth={bothAchieved || active ? 2 : 1.3}
                        className={bothAchieved ? '' : 'route-flow'}
                        style={{
                          strokeDasharray: bothAchieved ? 'none' : '5 7',
                        }}
                      />
                    );
                  })}
                </g>

                {/* Village Destination Markers */}
                {world.nodes.map((node) => {
                  const meta = ACCENT_META[node.accent];
                  const isHovered = hoveredNodeId === node.id;
                  const isSelected = selectedNodeId === node.id;
                  const isCelebrating = celebratingNodeId === node.id;

                  const totalMs = node.milestones.length;
                  const doneMs = node.milestones.filter((m) => m.completed).length;
                  const ratio = node.achieved ? 1 : totalMs > 0 ? doneMs / totalMs : 0;

                  const ringRadius = 21;
                  const circumference = 2 * Math.PI * ringRadius;
                  const dashOffset = circumference * (1 - ratio);

                  const photoCount = node.photos.filter(
                    (p) => Boolean(p.imageDataUrl || p.previousInspirationDataUrl)
                  ).length;
                  const activeColor = node.achieved ? '#C8F277' : meta.hex;

                  return (
                    <g
                      key={node.id}
                      data-node-interactive="true"
                      transform={`translate(${node.x}, ${node.y})`}
                      role="button"
                      tabIndex={0}
                      aria-label={`${node.title} — ${
                        node.achieved
                          ? 'Achieved'
                          : `${doneMs} of ${totalMs} milestones completed`
                      }`}
                      className="cursor-pointer focus:outline-none"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectNode(node.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectNode(node.id);
                        }
                      }}
                      onMouseEnter={() => setHoveredNodeId(node.id)}
                      onMouseLeave={() => setHoveredNodeId(null)}
                      onFocus={() => setHoveredNodeId(node.id)}
                      onBlur={() => setHoveredNodeId(null)}
                    >
                      <circle r="38" fill="transparent" />

                      {isCelebrating && (
                        <circle
                          r="24"
                          fill="none"
                          stroke="#C8F277"
                          strokeWidth="3"
                          className="node-celebrate"
                        />
                      )}

                      <circle
                        r={isHovered || isSelected ? 33 : node.achieved ? 29 : 24}
                        fill={activeColor}
                        opacity={
                          isHovered || isSelected
                            ? 0.25
                            : node.achieved
                              ? 0.24
                              : ratio > 0
                                ? 0.16
                                : 0.1
                        }
                        className={node.achieved ? 'node-beacon' : ''}
                        style={{ transition: 'r 220ms ease, opacity 220ms ease' }}
                      />

                      {isSelected && (
                        <circle
                          r="28"
                          fill="none"
                          stroke="#F8F7F3"
                          strokeOpacity="0.58"
                          strokeWidth="1.2"
                          strokeDasharray="3 4"
                        />
                      )}

                      <circle
                        r={isHovered ? 22 : 20}
                        fill={node.achieved ? '#C8F277' : '#101524'}
                        stroke={node.achieved ? '#C8F277' : meta.hex}
                        strokeOpacity={node.achieved ? 1 : ratio > 0 ? 0.42 : 0.9}
                        strokeWidth={node.achieved ? 2 : 2.3}
                        filter={
                          node.achieved
                            ? 'url(#lime-glow)'
                            : isHovered
                              ? 'url(#node-glow)'
                              : undefined
                        }
                        style={{ transition: 'all 220ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                      />

                      {!node.achieved && ratio > 0 && (
                        <circle
                          r={ringRadius}
                          fill="none"
                          stroke={meta.hex}
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeDasharray={circumference}
                          strokeDashoffset={dashOffset}
                          transform="rotate(-90)"
                        />
                      )}

                      {node.achieved ? (
                        <path
                          d="M -6.5 0.5 L -2 5 L 7 -5"
                          fill="none"
                          stroke="#101524"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      ) : (
                        <circle r={isHovered ? 5.8 : 4.6} fill={meta.hex} />
                      )}

                      <text
                        y="39"
                        textAnchor="middle"
                        fill={isHovered || isSelected ? '#F8F7F3' : '#EEF1F8'}
                        fontSize="13.5"
                        fontWeight="600"
                        fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
                        style={{
                          textShadow: '0 2px 12px rgba(8, 12, 22, 0.98)',
                          pointerEvents: 'none',
                        }}
                      >
                        {node.mapLabel}
                      </text>

                      <text
                        y="55"
                        textAnchor="middle"
                        fill={node.achieved ? '#C8F277' : '#A7B1C9'}
                        fontSize="10.5"
                        fontWeight="500"
                        fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
                        style={{
                          textShadow: '0 2px 8px rgba(8, 12, 22, 0.98)',
                          pointerEvents: 'none',
                        }}
                      >
                        {node.achieved
                          ? 'Achieved'
                          : totalMs > 0
                            ? `${doneMs}/${totalMs} steps${photoCount > 0 ? ` · ${photoCount} photo${photoCount === 1 ? '' : 's'}` : ''}`
                            : photoCount > 0
                              ? `${photoCount} photo${photoCount === 1 ? '' : 's'}`
                              : 'Open'}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Live cursor-repelling glowing Jugnus (fireflies) overlay */}
            <JugnuCanvas cursorRef={cursorRef} repelRadius={120} count={68} />

            {/* Locked 2028 Portal notice modal card */}
            {portalNoticeOpen && (
              <div
                data-node-interactive="true"
                role="dialog"
                aria-modal="false"
                aria-label={`${nextYear} world locked`}
                className="panel-enter absolute top-5 right-5 z-30 max-w-sm rounded-2xl bg-night-deep/94 backdrop-blur-md border border-indigo/45 p-5 shadow-2xl space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-indigo">
                    <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <h2 className="font-display text-lg font-semibold text-ivory">
                      {nextYear} Gate is Sealed
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPortalNoticeOpen(false)}
                    aria-label="Close portal notice"
                    className="text-muted hover:text-ivory p-0.5"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-muted leading-relaxed">
                  Your next village unlocks automatically on{' '}
                  <strong className="text-ivory">
                    {formatDateShort(getUnlockDateForYear(nextYear))}
                  </strong>{' '}
                  ({daysToNextYear} day{daysToNextYear === 1 ? '' : 's'} remaining in your local timezone). Until then, keep lighting up {world.year} or revisit past worlds.
                </p>
                <button
                  type="button"
                  onClick={onOpenWorlds}
                  className="text-xs font-semibold text-aqua hover:text-ivory transition-colors"
                >
                  Open Worlds timeline →
                </button>
              </div>
            )}

            {/* Quiet legend bottom-left inside toolbar space (above hut edge safe zone) */}
            <div className="pointer-events-none hidden md:flex absolute top-4 left-5 z-30 items-center gap-4 text-[11px] uppercase tracking-[0.14em] text-ivory/75">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-lime" />
                Achieved
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-aqua" />
                Open
              </span>
              <span className="text-muted">Move cursor to part the jugnus</span>
            </div>

            {/* Bottom-right floating action */}
            <div
              data-node-interactive="true"
              className="absolute bottom-4 right-5 z-30 flex items-center"
            >
              <button
                type="button"
                onClick={onAddNode}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-lime hover:opacity-90 text-night text-xs sm:text-sm font-semibold shadow-lg transition-opacity whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add vision</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Accessible List View */
        <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-14 space-y-5 flex-1">
          <div className="flex items-center justify-between gap-4 pb-2 border-b border-ivory/10">
            <p className="text-sm text-muted">
              {world.nodes.length} destinations in {world.year}
            </p>
            <button
              type="button"
              onClick={onAddNode}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-lime hover:opacity-90 text-night text-xs sm:text-sm font-semibold transition-opacity whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add vision</span>
            </button>
          </div>

          <ul className="divide-y divide-ivory/8">
            {world.nodes.map((node) => {
              const meta = ACCENT_META[node.accent];
              const doneMs = node.milestones.filter((m) => m.completed).length;
              const photoCount = node.photos.filter(
                (p) => Boolean(p.imageDataUrl || p.previousInspirationDataUrl)
              ).length;

              return (
                <li key={node.id}>
                  <button
                    type="button"
                    onClick={() => onSelectNode(node.id)}
                    className="w-full py-4 px-2 sm:px-3 -mx-2 sm:-mx-3 rounded-xl hover:bg-night-elevated/80 transition-colors text-left flex items-start sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <span
                        className={`mt-0.5 w-9 h-9 rounded-full shrink-0 inline-flex items-center justify-center ${
                          node.achieved ? 'bg-lime text-night' : 'bg-night-deep border-2'
                        }`}
                        style={!node.achieved ? { borderColor: meta.hex } : undefined}
                      >
                        {node.achieved ? (
                          <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                        ) : (
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: meta.hex }}
                          />
                        )}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <h2 className="font-display text-lg font-semibold text-ivory">
                            {node.title}
                          </h2>
                          <span className="text-xs text-subtle">{node.mapLabel}</span>
                        </div>
                        {node.description && (
                          <p className="text-sm text-muted line-clamp-2 max-w-2xl">
                            {node.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 text-xs tabular-nums">
                      <span className="hidden sm:inline-flex items-center gap-1.5 text-muted">
                        <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        {photoCount}
                      </span>
                      <span
                        className={`font-semibold whitespace-nowrap ${
                          node.achieved ? 'text-lime' : meta.textClass
                        }`}
                      >
                        {node.achieved
                          ? 'Achieved'
                          : `${doneMs} / ${node.milestones.length} steps`}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
