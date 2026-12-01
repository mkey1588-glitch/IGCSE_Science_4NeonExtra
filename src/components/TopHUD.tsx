import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  Compass,
  FlaskConical,
  Map as MapIcon,
  Network,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useGame } from '../state/gameStore';
import { getScientistRank } from '../data/curriculum';
import { GameViewMode } from '../types/curriculum';

export const TopHUD: React.FC = () => {
  const {
    progress,
    saveStatus,
    retrySave,
    lastSaveAnnouncement,
    viewMode,
    setViewMode,
    islandSustainability,
    toggleSound,
    resetProgress,
    openLabForTopic,
  } = useGame();

  const rank = getScientistRank(progress.xp);

  const navItems: {
    id: GameViewMode;
    label: string;
    shortLabel: string;
    ariaLabel: string;
    icon: React.ReactNode;
    badge?: string;
  }[] = [
    {
      id: 'island',
      label: 'Solara Isle',
      shortLabel: 'Island',
      ariaLabel: 'Solara Isle Map',
      icon: <MapIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'quests',
      label: 'Quests',
      shortLabel: 'Quests',
      ariaLabel: `Quests (${progress.completedQuestIds.length} of 12 completed)`,
      icon: <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />,
      badge: `${progress.completedQuestIds.length}/12`,
    },
    {
      id: 'nexus',
      label: '3D Synergy Nexus',
      shortLabel: 'Nexus',
      ariaLabel: `3D Synergy Nexus (${progress.forgedSynergyIds.length} of 28 forged)`,
      icon: <Network className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />,
      badge: `${progress.forgedSynergyIds.length}/28`,
    },
    {
      id: 'codex',
      label: 'IGCSE Codex',
      shortLabel: 'Codex',
      ariaLabel: `IGCSE Codex (${progress.verifiedLabTopicIds.length} of 48 verified)`,
      icon: <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />,
      badge: `${progress.verifiedLabTopicIds.length}/48`,
    },
  ];

  return (
    <header className="fixed top-2 sm:top-3 left-2 sm:left-3 right-2 sm:right-3 z-30 pointer-events-none flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Brand & Sustainability Index */}
        <div className="glass-panel pointer-events-auto rounded-2xl px-3 sm:px-4 py-1.5 sm:py-2 flex items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-cyan-500/20">
              SI
            </div>
            <div>
              <div className="text-xs sm:text-sm font-bold tracking-wide text-white leading-none">
                SOLARA ISLE
              </div>
              <div className="text-[9px] sm:text-[10px] font-mono text-cyan-300 mt-0.5">
                IGCSE SCIENCE
              </div>
            </div>
          </div>

          <div className="hidden md:block h-7 w-px bg-slate-700/70" />

          <div className="hidden md:flex items-center gap-2.5">
            <div>
              <div className="flex items-center justify-between gap-3 text-[10px] font-mono text-slate-400">
                <span>ISLAND HEALTH</span>
                <span className="text-emerald-400 font-semibold">{islandSustainability}%</span>
              </div>
              <div className="w-28 h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 via-emerald-400 to-cyan-400 transition-all duration-700"
                  style={{ width: `${Math.max(4, islandSustainability)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Scientist Rank, XP & Audio — compact on mobile */}
        <div className="glass-panel pointer-events-auto rounded-2xl px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex items-center gap-2 sm:gap-3 sm:order-3">
          <div className="text-right">
            <div className="hidden sm:flex items-center justify-end gap-1.5 text-xs font-semibold text-white">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              <span>{rank.title}</span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 sm:mt-0.5">
              <div className="hidden sm:block w-20 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-cyan-400 transition-all duration-500"
                  style={{ width: `${Math.round(rank.progress * 100)}%` }}
                />
              </div>
              <span
                className="text-[11px] sm:text-[10px] font-mono text-amber-300 font-semibold"
                data-testid="hud-xp"
              >
                {progress.xp} XP
              </span>
              {saveStatus.pendingXp > 0 && (
                <span
                  data-testid="hud-pending-xp"
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200"
                >
                  +{saveStatus.pendingXp} pending
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={toggleSound}
            aria-label={progress.soundEnabled ? 'Mute audio' : 'Unmute audio'}
            aria-pressed={!progress.soundEnabled}
            title={progress.soundEnabled ? 'Mute Audio' : 'Enable Audio'}
            className="p-2 rounded-xl bg-slate-800/70 hover:bg-slate-700/80 text-slate-200 transition-colors cursor-pointer"
          >
            {progress.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (window.confirm('Reset all Solara Isle XP, labs, and quest progress?')) {
                resetProgress();
              }
            }}
            aria-label="Reset progress"
            title="Reset Save Progress"
            className="p-2 rounded-xl bg-slate-800/70 hover:bg-rose-900/60 text-slate-400 hover:text-rose-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Primary Navigation — always shows visible labels + stable aria-labels even at 390px */}
        <nav
          aria-label="Primary game navigation"
          className="glass-panel pointer-events-auto rounded-2xl p-1 sm:p-1.5 flex items-center justify-between sm:justify-start gap-0.5 sm:gap-1 w-full sm:w-auto overflow-x-auto sm:order-2"
        >
          {navItems.map((item) => {
            const active = viewMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setViewMode(item.id)}
                aria-label={item.ariaLabel}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 rounded-xl text-[10.5px] sm:text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                  active
                    ? 'bg-gradient-to-r from-cyan-500/25 to-emerald-500/25 text-white border border-cyan-400/40 shadow-inner'
                    : 'text-slate-200 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                {item.icon}
                <span className="md:hidden">{item.shortLabel}</span>
                <span className="hidden md:inline">{item.label}</span>
                {item.badge && (
                  <span className="hidden sm:inline text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-slate-900/80 text-slate-300">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => openLabForTopic('B8', viewMode)}
            aria-label="Open 3D Lab Bench"
            className={`flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 rounded-xl text-[10.5px] sm:text-xs font-semibold transition-all cursor-pointer shrink-0 ${
              viewMode === 'lab'
                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                : 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 border border-emerald-500/30'
            }`}
            title="Jump straight into a 3D Virtual Experiment"
          >
            <FlaskConical className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span>Lab</span>
          </button>
        </nav>
      </div>

      {/* Explicit Storage Failure Warning & Retry Recovery Banner */}
      {saveStatus.state === 'error' && (
        <div
          role="alert"
          data-testid="storage-error-banner"
          className="pointer-events-auto glass-panel rounded-2xl px-4 py-2.5 border border-rose-400/60 bg-rose-950/90 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-100"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
            <span className="leading-snug">{saveStatus.message}</span>
          </div>
          <button
            type="button"
            onClick={retrySave}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry Save ({saveStatus.pendingCount})
          </button>
        </div>
      )}

      {/* Polite live region for keyboard / screen-reader save feedback */}
      <div className="sr-only" aria-live="polite" data-testid="save-announcement">
        {lastSaveAnnouncement}
      </div>
    </header>
  );
};
