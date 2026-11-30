import React from 'react';
import { CheckCircle2, Clock, Compass, FlaskConical, Network, Sparkles, UserCheck, X } from 'lucide-react';
import { DISTRICT_MAP } from '../data/districts';
import { DISCIPLINE_META, getTopicsByDistrict } from '../data/curriculum';
import { QUESTS } from '../data/quests';
import { useGame } from '../state/gameStore';

export const DistrictDrawer: React.FC = () => {
  const {
    selectedDistrictId,
    setSelectedDistrictId,
    progress,
    getTopicStatus,
    isDistrictResolved,
    openLabForTopic,
    openNexusForTopic,
    setActiveQuest,
  } = useGame();

  if (!selectedDistrictId) return null;
  const district = DISTRICT_MAP[selectedDistrictId];
  if (!district) return null;

  const topics = getTopicsByDistrict(selectedDistrictId);
  const localQuests = QUESTS.filter((q) => q.districtId === selectedDistrictId);
  const resolved = isDistrictResolved(selectedDistrictId);

  return (
    <aside
      role="dialog"
      aria-label={`${district.name} details`}
      className="fixed top-24 sm:top-20 right-2 left-2 sm:left-auto sm:right-3 bottom-24 sm:w-[380px] z-20 glass-panel rounded-3xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="p-5 border-b border-slate-800/80 relative">
        <button
          type="button"
          onClick={() => setSelectedDistrictId(null)}
          className="absolute top-4 right-4 p-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 cursor-pointer"
          aria-label="Close district panel"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2 mb-2">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: district.accentColor }}
          />
          <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
            {district.primaryDiscipline} &amp; {district.secondaryDiscipline} District
          </span>
        </div>

        <h2 className="text-xl font-bold text-white pr-8">{district.name}</h2>
        <p className="text-xs text-slate-400 mt-1">{district.subtitle}</p>

        {/* Crisis / Resolved Status Banner */}
        <div
          className={`mt-3 rounded-xl p-3 text-xs border ${
            resolved
              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
              : 'bg-amber-500/12 border-amber-400/30 text-amber-200'
          }`}
        >
          <div className="font-mono text-[10px] uppercase tracking-wider mb-0.5 flex items-center gap-1.5">
            {resolved ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> DISTRICT STABILIZED
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" /> ACTIVE REAL-LIFE SCENARIO
              </>
            )}
          </div>
          {resolved ? district.resolvedHeadline : district.crisisHeadline}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* NPC Guide & Real-World Anchor */}
        <div className="glass-card rounded-2xl p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
            <UserCheck className="w-4 h-4" aria-hidden="true" />
            {district.npcName} — <span className="text-slate-400 font-normal">{district.npcRole}</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{district.description}</p>
          <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800/80">
            <span className="text-slate-200 font-semibold">Everyday Reference:</span> {district.realWorldAnchor}
          </div>
        </div>

        {/* Local Quests */}
        <div>
          <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" /> District Quests ({localQuests.length})
          </h3>
          <div className="space-y-2">
            {localQuests.map((q) => {
              const done = progress.completedQuestIds.includes(q.id);
              const isActive = progress.activeQuestId === q.id;
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl p-3 border transition-all ${
                    isActive
                      ? 'bg-cyan-500/12 border-cyan-400/40'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-bold text-white">{q.title}</div>
                    {done ? (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                        DONE
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveQuest(q.id)}
                        className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 cursor-pointer shrink-0"
                      >
                        {isActive ? 'TRACKING' : 'TRACK'}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">{q.everydayHook}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Lab Experiments in this District */}
        <div>
          <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
            <FlaskConical className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> Virtual Lab Experiments ({topics.length} Units)
          </h3>
          <div className="space-y-2">
            {topics.map((t) => {
              const meta = DISCIPLINE_META[t.discipline];
              const status = getTopicStatus(t.id);
              const mastered = progress.masteredTopicIds.includes(t.id);
              return (
                <div
                  key={t.id}
                  className="rounded-2xl p-3 bg-slate-900/70 border border-slate-800 hover:border-slate-600 transition-all"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${meta.badgeClass}`}>
                        {t.id}
                      </span>
                      <span className="text-xs font-semibold text-white">{t.shortTitle}</span>
                    </div>
                    {status === 'verified' && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-label="Verified" />
                    )}
                    {status === 'historical-v1' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-300">
                        <Clock className="w-3 h-3" aria-hidden="true" /> v1 Credit
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 line-clamp-2 mb-2.5">
                    {t.realLifeScenario.everydayExample}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openLabForTopic(t.id, 'island')}
                      aria-label={`Launch ${t.id} ${t.shortTitle} Experiment`}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 hover:from-emerald-500/35 hover:to-cyan-500/35 border border-cyan-400/30 text-cyan-200 text-xs font-semibold cursor-pointer transition-all"
                    >
                      <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                      {status === 'verified'
                        ? `Re-Run ${t.id} Lab`
                        : status === 'historical-v1'
                          ? `Verify ${t.id} Lab`
                          : `Launch ${t.id} Lab`}
                    </button>
                    <button
                      type="button"
                      onClick={() => openNexusForTopic(t.id)}
                      className="p-1.5 rounded-xl bg-violet-500/15 hover:bg-violet-500/30 border border-violet-400/30 text-violet-300 cursor-pointer"
                      aria-label={`Inspect ${t.id} interconnections in Synergy Nexus`}
                    >
                      <Network className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  {mastered && (
                    <div className="text-[10px] font-mono text-emerald-400 mt-1.5">
                      ★ Syllabus Mastery Verified ({t.syllabusCode})
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
