import React from 'react';
import { CheckCircle2, Compass, FlaskConical, MapPin, Network, Sparkles, X } from 'lucide-react';
import { QUESTS } from '../data/quests';
import { DISTRICT_MAP } from '../data/districts';
import { DISCIPLINE_META, TOPIC_MAP } from '../data/curriculum';
import { useGame } from '../state/gameStore';

export const QuestsModal: React.FC = () => {
  const {
    viewMode,
    setViewMode,
    progress,
    setActiveQuest,
    openLabForTopic,
    warpToDistrict,
    openNexusForTopic,
  } = useGame();

  if (viewMode !== 'quests') return null;

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 pt-20">
      <div className="glass-panel w-full max-w-6xl h-[calc(100vh-96px)] rounded-3xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="text-xs font-mono uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <Compass className="w-4 h-4" /> REAL-LIFE CRISIS QUEST JOURNAL
            </div>
            <h2 className="text-2xl font-bold text-white mt-0.5">
              12 Interconnected Solara Isle Missions ({progress.completedQuestIds.length}/12 Resolved)
            </h2>
          </div>
          <button
            onClick={() => setViewMode('island')}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quest Cards Grid */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {QUESTS.map((q) => {
            const district = DISTRICT_MAP[q.districtId];
            const isCompleted = progress.completedQuestIds.includes(q.id);
            const isTracking = progress.activeQuestId === q.id;
            const doneStages = q.stages.filter(
              (s) =>
                progress.completedLabTopicIds.includes(s.topicId) ||
                progress.masteredTopicIds.includes(s.topicId)
            ).length;

            return (
              <div
                key={q.id}
                className={`rounded-3xl p-5 border flex flex-col justify-between transition-all ${
                  isCompleted
                    ? 'bg-emerald-950/25 border-emerald-500/35'
                    : isTracking
                      ? 'bg-cyan-950/25 border-cyan-400/45'
                      : 'bg-slate-900/65 border-slate-800'
                }`}
              >
                <div>
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">
                        QUEST #{q.order}
                      </span>
                      {q.disciplines.map((d) => (
                        <span key={d} className={`text-[10px] font-mono px-2 py-0.5 rounded-md ${DISCIPLINE_META[d].badgeClass}`}>
                          {DISCIPLINE_META[d].label}
                        </span>
                      ))}
                    </div>
                    <span className="text-xs font-mono text-amber-300">+{q.xpReward} XP</span>
                  </div>

                  <h3 className="text-lg font-bold text-white">{q.title}</h3>
                  <div className="text-xs text-cyan-300 mt-0.5">
                    Everyday Reference: <span className="text-slate-300">{q.everydayHook}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">{q.briefing}</p>

                  {/* Concept Interconnection Callout */}
                  <div className="mt-3 rounded-2xl p-3 bg-violet-500/10 border border-violet-400/25 text-[11px] text-violet-200 leading-relaxed">
                    <span className="font-mono text-[10px] text-violet-300 uppercase tracking-wider block mb-0.5">
                      ⚡ Science Interconnection
                    </span>
                    {q.interconnectionInsight}
                  </div>

                  {/* Stages */}
                  <div className="mt-3 space-y-1.5">
                    {q.stages.map((st) => {
                      const t = TOPIC_MAP[st.topicId];
                      const done =
                        progress.completedLabTopicIds.includes(st.topicId) ||
                        progress.masteredTopicIds.includes(st.topicId);
                      return (
                        <div
                          key={st.id}
                          className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 bg-slate-950/65 border border-slate-800/90"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {done ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : (
                              <span className="w-4 h-4 rounded-full border border-slate-600 shrink-0" />
                            )}
                            <span className={`text-[10px] font-mono ${DISCIPLINE_META[t.discipline].textClass}`}>
                              {st.topicId}
                            </span>
                            <span className="text-xs text-slate-200 truncate">{st.title}</span>
                          </div>
                          <button
                            onClick={() => openLabForTopic(st.topicId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/30 text-cyan-200 text-[11px] font-semibold cursor-pointer shrink-0"
                          >
                            <FlaskConical className="w-3 h-3" /> 3D Lab
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <div className="text-[11px] font-mono text-slate-400">
                    {doneStages}/{q.stages.length} Labs Complete • {district.name.split('&')[0]}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openNexusForTopic(q.stages[0].topicId)}
                      className="p-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/30 text-violet-300 cursor-pointer"
                      title="View Quest Synergies"
                    >
                      <Network className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setActiveQuest(q.id);
                        warpToDistrict(q.districtId);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                      {isCompleted ? 'Revisit District' : 'Travel & Track'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
