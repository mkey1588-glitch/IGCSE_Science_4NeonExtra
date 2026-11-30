import React from 'react';
import {
  BookOpen,
  Compass,
  FlaskConical,
  Map as MapIcon,
  Network,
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
    viewMode,
    setViewMode,
    islandSustainability,
    toggleSound,
    resetProgress,
    openLabForTopic,
  } = useGame();

  const rank = getScientistRank(progress.xp);

  const navItems: { id: GameViewMode; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'island', label: 'Solara Isle', icon: <MapIcon className="w-4 h-4" /> },
    {
      id: 'quests',
      label: 'Quests',
      icon: <Compass className="w-4 h-4" />,
      badge: `${progress.completedQuestIds.length}/12`,
    },
    {
      id: 'nexus',
      label: '3D Synergy Nexus',
      icon: <Network className="w-4 h-4" />,
      badge: `${progress.forgedSynergyIds.length}/28`,
    },
    {
      id: 'codex',
      label: 'IGCSE Codex',
      icon: <BookOpen className="w-4 h-4" />,
      badge: `${progress.completedLabTopicIds.length}/48`,
    },
  ];

  return (
    <header className="fixed top-3 left-3 right-3 z-30 pointer-events-none flex flex-wrap items-center justify-between gap-2">
      {/* Brand & Sustainability Index */}
      <div className="glass-panel pointer-events-auto rounded-2xl px-4 py-2 flex items-center gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center text-slate-950 font-bold text-sm shadow-lg shadow-cyan-500/20">
            SI
          </div>
          <div>
            <div className="text-sm font-bold tracking-wide text-white leading-none">SOLARA ISLE</div>
            <div className="text-[10px] font-mono text-cyan-300 mt-0.5">IGCSE TRIPLE SCIENCE</div>
          </div>
        </div>

        <div className="hidden sm:block h-7 w-px bg-slate-700/70" />

        <div className="hidden sm:flex items-center gap-2.5">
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

      {/* Primary Navigation */}
      <nav className="glass-panel pointer-events-auto rounded-2xl p-1.5 flex items-center gap-1">
        {navItems.map((item) => {
          const active = viewMode === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setViewMode(item.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-cyan-500/25 to-emerald-500/25 text-white border border-cyan-400/40 shadow-inner'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              {item.icon}
              <span className="hidden md:inline">{item.label}</span>
              {item.badge && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-slate-900/80 text-slate-300">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        <button
          onClick={() => openLabForTopic('B3')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            viewMode === 'lab'
              ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
              : 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 border border-emerald-500/30'
          }`}
          title="Jump straight into a 3D Virtual Experiment"
        >
          <FlaskConical className="w-4 h-4" />
          <span className="hidden lg:inline">3D Lab</span>
        </button>
      </nav>

      {/* Scientist Rank & Audio */}
      <div className="glass-panel pointer-events-auto rounded-2xl px-3.5 py-2 flex items-center gap-3">
        <div className="text-right">
          <div className="flex items-center justify-end gap-1.5 text-xs font-semibold text-white">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>{rank.title}</span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <div className="w-20 h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-cyan-400 transition-all duration-500"
                style={{ width: `${Math.round(rank.progress * 100)}%` }}
              />
            </div>
            <span className="text-[10px] font-mono text-amber-300">{progress.xp} XP</span>
          </div>
        </div>

        <button
          onClick={toggleSound}
          className="p-2 rounded-xl bg-slate-800/70 hover:bg-slate-700/80 text-slate-200 transition-colors cursor-pointer"
          title={progress.soundEnabled ? 'Mute Audio' : 'Enable Audio'}
        >
          {progress.soundEnabled ? <Volume2 className="w-4 h-4 text-cyan-300" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
        </button>

        <button
          onClick={() => {
            if (window.confirm('Reset all Solara Isle XP, labs, and quest progress?')) {
              resetProgress();
            }
          }}
          className="p-2 rounded-xl bg-slate-800/70 hover:bg-rose-900/60 text-slate-400 hover:text-rose-200 transition-colors cursor-pointer"
          title="Reset Save Progress"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
