import {
  Download,
  Globe,
  Lock,
  LogIn,
  LogOut,
  Map as MapIcon,
  Plus,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AppView } from '../types';

interface TopBarUser {
  displayName: string;
  email: string;
  photoURL: string | null;
}

interface TopBarProps {
  activeView: AppView;
  activeYear: number;
  isPreviewYear: boolean;
  user: TopBarUser | null;
  signingIn?: boolean;
  onNavigate: (view: AppView) => void;
  onExportPdf: () => void;
  isExporting: boolean;
  onCreateWorld: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof MapIcon }> = [
  { id: 'map', label: 'Explore map', icon: MapIcon },
  { id: 'wrapped', label: 'Year Wrapped', icon: Sparkles },
  { id: 'worlds', label: 'Worlds', icon: Globe },
];

export function TopBar({
  activeView,
  activeYear,
  isPreviewYear,
  user,
  signingIn = false,
  onNavigate,
  onExportPdf,
  isExporting,
  onCreateWorld,
  onSignIn,
  onSignOut,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const initial = (user?.displayName || user?.email || 'E').charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 bg-night-deep/90 backdrop-blur-md border-b border-ivory/8">
      <div className="max-w-[1440px] mx-auto min-h-16 px-3 sm:px-6 lg:px-8 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 gap-y-1 py-2 sm:py-0">
        {/* Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('map')}
          className="inline-flex items-baseline gap-2.5 text-ivory hover:text-aqua transition-colors whitespace-nowrap shrink-0"
        >
          <span className="font-wordmark text-3xl sm:text-[2.05rem] leading-none tracking-tight">
            becoming.
          </span>
          <span className="hidden sm:inline text-[11px] font-medium uppercase tracking-[0.16em] text-muted tabular-nums">
            {activeYear}
            {!user || isPreviewYear ? ' · Preview' : ''}
          </span>
        </button>

        {/* Primary nav */}
        <nav aria-label="Primary navigation" className="order-3 sm:order-none w-full sm:w-auto flex items-center justify-center gap-1 sm:gap-2">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-ivory bg-night-surface/90'
                    : 'text-muted hover:text-ivory hover:bg-night-elevated/70'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${active ? 'text-aqua' : ''}`}
                  aria-hidden="true"
                />
                <span className="hidden md:inline">{label}</span>
                <span className="md:hidden">
                  {id === 'map' ? 'Map' : id === 'wrapped' ? 'Wrapped' : 'Worlds'}
                </span>

                {id === 'wrapped' && !user && (
                  <Lock className="w-3 h-3 text-subtle" aria-hidden="true" />
                )}
                {active && (
                  <span
                    className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full bg-aqua"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Export + Sign In / Profile menu */}
        <div className="flex items-center gap-2 shrink-0 order-2 sm:order-none">
          <button
            type="button"
            onClick={onExportPdf}
            disabled={isExporting}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-ivory/15 hover:border-aqua/60 bg-night-elevated/60 hover:bg-night-surface text-xs sm:text-sm font-medium text-ivory transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-aqua" aria-hidden="true" />
            <span className="hidden sm:inline">
              {isExporting ? 'Exporting...' : 'Export PDF'}
            </span>
          </button>

          {user ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Account menu"
                className="w-9 h-9 rounded-full border border-ivory/18 hover:border-aqua/65 bg-night-elevated overflow-hidden inline-flex items-center justify-center text-xs font-semibold text-ivory transition-colors"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : user.displayName ? (
                  <span>{initial}</span>
                ) : (
                  <UserIcon className="w-4 h-4 text-aqua" aria-hidden="true" />
                )}
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="panel-enter absolute right-0 mt-2 w-64 rounded-2xl bg-night-deep/96 backdrop-blur-md border border-ivory/14 shadow-2xl overflow-hidden z-50"
                >
                  <div className="px-4 py-3.5 border-b border-ivory/8 space-y-0.5">
                    <p className="text-sm font-semibold text-ivory truncate">
                      {user.displayName}
                    </p>
                    <p className="text-xs text-muted truncate">{user.email}</p>
                  </div>

                  <div className="p-2 space-y-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onCreateWorld();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm text-ivory/90 hover:bg-night-surface transition-colors text-left"
                    >
                      <Plus className="w-4 h-4 text-lime" aria-hidden="true" />
                      <span>New world</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm text-coral hover:bg-coral/10 transition-colors text-left"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-lime hover:opacity-92 text-night text-xs sm:text-sm font-semibold transition-opacity whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{signingIn ? 'Signing in...' : 'Sign in'}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
