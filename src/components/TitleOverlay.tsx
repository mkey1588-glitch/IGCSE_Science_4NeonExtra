import React from 'react';
import { Atom, Compass, FlaskConical, Leaf, Network, Sparkles, Zap } from 'lucide-react';
import { useGame } from '../state/gameStore';
import { ALL_TOPICS } from '../data/curriculum';
import { QUESTS } from '../data/quests';
import { SYNERGY_BRIDGES } from '../data/synergies';

export const TitleOverlay: React.FC = () => {
  const { startGame, progress } = useGame();
  const hasProgress = progress.xp > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/65 p-6">
      <div className="glass-panel max-w-3xl w-full rounded-3xl p-8 md:p-10 text-center relative overflow-hidden">
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-48 bg-cyan-500/20 blur-3xl pointer-events-none" />

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-xs font-mono uppercase tracking-widest mb-5">
          <Sparkles className="w-3.5 h-3.5" />
          Cambridge IGCSE Triple Science • 0610 · 0620 · 0625 (Core &amp; Extended)
        </div>

        <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-white mb-3">
          SOLARA{' '}
          <span className="bg-gradient-to-r from-emerald-400 via-cyan-300 to-amber-300 bg-clip-text text-transparent">
            ISLE
          </span>
        </h1>
        <p className="text-base md:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed mb-7">
          An interactive 3D eco-island odyssey where everyday crises unite{' '}
          <span className="text-emerald-400 font-semibold">Biology</span>,{' '}
          <span className="text-amber-400 font-semibold">Chemistry</span>, and{' '}
          <span className="text-cyan-400 font-semibold">Physics</span>. Explore 6 real-world districts, run hands-on 3D virtual experiments, and forge cross-disciplinary Concept Synergies.
        </p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8 text-left">
          <div className="glass-card rounded-2xl p-3.5">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono mb-1">
              <Leaf className="w-4 h-4" /> FULL SYLLABUS
            </div>
            <div className="text-xl font-bold text-white">{ALL_TOPICS.length} Units</div>
            <div className="text-xs text-slate-400">100% Core &amp; Extended</div>
          </div>
          <div className="glass-card rounded-2xl p-3.5">
            <div className="flex items-center gap-2 text-amber-400 text-xs font-mono mb-1">
              <FlaskConical className="w-4 h-4" /> 3D LABS
            </div>
            <div className="text-xl font-bold text-white">12 Engines</div>
            <div className="text-xs text-slate-400">Live animated apparatus</div>
          </div>
          <div className="glass-card rounded-2xl p-3.5">
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-mono mb-1">
              <Compass className="w-4 h-4" /> REAL LIFE
            </div>
            <div className="text-xl font-bold text-white">{QUESTS.length} Quests</div>
            <div className="text-xs text-slate-400">Everyday crisis scenarios</div>
          </div>
          <div className="glass-card rounded-2xl p-3.5">
            <div className="flex items-center gap-2 text-violet-400 text-xs font-mono mb-1">
              <Network className="w-4 h-4" /> SYNERGY WEB
            </div>
            <div className="text-xl font-bold text-white">{SYNERGY_BRIDGES.length} Links</div>
            <div className="text-xs text-slate-400">Bio ↔ Chem ↔ Phys</div>
          </div>
        </div>

        <button
          onClick={startGame}
          className="group inline-flex items-center justify-center gap-3 px-9 py-4 rounded-2xl bg-gradient-to-r from-emerald-500 via-cyan-500 to-sky-500 hover:brightness-110 text-slate-950 font-bold text-lg shadow-xl shadow-cyan-500/25 transition-all cursor-pointer active:scale-[0.98]"
        >
          <Atom className="w-5 h-5 group-hover:rotate-90 transition-transform duration-500" />
          {hasProgress ? `Resume Expedition (${progress.xp} XP)` : 'Launch Solara Isle Expedition'}
          <Zap className="w-4 h-4" />
        </button>

        <p className="text-xs text-slate-400 mt-5 font-mono">
          Controls: WASD / Arrow Keys to explore • Drag to orbit 3D island • Click any glowing district beacon
        </p>
      </div>
    </div>
  );
};
