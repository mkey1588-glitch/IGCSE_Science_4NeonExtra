import React, { useEffect, useRef } from 'react';
import { CheckCircle2, Clock, Compass, FlaskConical, MapPin, Network, X } from 'lucide-react';
import { QUESTS } from '../data/quests';
import { DISTRICT_MAP } from '../data/districts';
import { DISCIPLINE_META, TOPIC_MAP } from '../data/curriculum';
import { useGame } from '../state/gameStore';

export const QuestsModal: React.FC = () => {
  const {
    viewMode,
    setViewMode,
    progress,
    getTopicStatus,
    setActiveQuest,
    openLabForTopic,
    warpToDistrict,
    openNexusForTopic,
    lastClosedLabTopicId,
  } = useGame();

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const stageBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (viewMode !== 'quests') return;
    requestAnimationFrame(() => {
      if (lastClosedLabTopicId && stageBtnRefs.current[lastClosedLabTopicId]) {
        stageBtnRefs.current[lastClosedLabTopicId]?.focus();
      } else {
        closeBtnRef.current?.focus();
      }
    });
  }, [viewMode, lastClosedLabTopicId]);

  if (viewMode !== 'quests') return null;

  const isStageDone = (topicId: string) => {
    if (topicId === 'B8') return getTopicStatus('B8') === 'verified';
    return (
      getTopicStatus(topicId) === 'verified' ||
      progress.masteredTopicIds.includes(topicId)
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quests-modal-title"
      className="fixed inset-0 z-40 bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-0 sm:p-3 sm:pt-20"
    >
      <div className="glass-panel w-full max-w-6xl h-full sm:h-[calc(100vh-96px)] sm:rounded-3xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono uppercase tracking-wider text-cyan-300 flex items-center gap-2">
              <Compass className="w-4 h-4" aria-hidden="true" /> REAL-LIFE CRISIS QUEST JOURNAL
            </div>
            <h2 id="quests-modal-title" className="text-lg sm:text-2xl font-bold text-white mt-0.5">
              12 Interconnected Solara Isle Missions ({progress.completedQuestIds.length}/12 Resolved)
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => setViewMode('island')}
            aria-label="Close Quest Journal"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>

        {/* Quest Cards Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {QUESTS.map((q) => {
            const district = DISTRICT_MAP[q.districtId];
            const isCompleted = progress.completedQuestIds.includes(q.id);
            const isTracking = progress.activeQuestId === q.id;
            const doneStages = q.stages.filter((s) => isStageDone(s.topicId)).length;

            return (
              <div
                key={q.id}
                data-testid={`quest-card-${q.id}`}
                className={`rounded-3xl p-4 sm:p-5 border flex flex-col justify-between transition-all ${
                  isCompleted
                    ? 'bg-emerald-950/25 border-emerald-500/35'
                    : isTracking
                      ? 'bg-cyan-950/25 border-cyan-400/45'
                      : 'bg-slate-900/65 border-slate-800'
                }`}
              >
                <div>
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

                  <h3 className="text-base sm:text-lg font-bold text-white">{q.title}</h3>
                  <div className="text-xs text-cyan-300 mt-0.5">
                    Everyday Reference: <span className="text-slate-300">{q.everydayHook}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">{q.briefing}</p>

                  <div className="mt-3 rounded-2xl p-3 bg-violet-500/10 border border-violet-400/25 text-[11px] text-violet-200 leading-relaxed">
                    <span className="font-mono text-[10px] text-violet-300 uppercase tracking-wider block mb-0.5">
                      ⚡ Science Interconnection
                    </span>
                    {q.interconnectionInsight}
                  </div>

                  <div className="mt-3 space-y-1.5">
                    {q.stages.map((st) => {
                      const t = TOPIC_MAP[st.topicId];
                      const done = isStageDone(st.topicId);
                      const isHist = st.topicId === 'B8' && getTopicStatus('B8') === 'historical-v1';
                      return (
                        <div
                          key={st.id}
                          data-testid={`quest-stage-${st.topicId}`}
                          className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 bg-slate-950/65 border border-slate-800/90"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {done ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-label="Verified" />
                            ) : isHist ? (
                              <Clock className="w-4 h-4 text-amber-300 shrink-0" aria-label="Historical credit awaiting potometer verification" />
                            ) : (
                              <span className="w-4 h-4 rounded-full border border-slate-600 shrink-0" />
                            )}
                            <span className={`text-[10px] font-mono ${DISCIPLINE_META[t.discipline].textClass}`}>
                              {st.topicId}
                            </span>
                            <span className="text-xs text-slate-200 truncate">{st.title}</span>
                          </div>
                          <button
                            ref={(el) => {
                              stageBtnRefs.current[st.topicId] = el;
                            }}
                            type="button"
                            onClick={() => openLabForTopic(st.topicId, 'quests')}
                            aria-label={`Launch ${st.topicId} ${st.title}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/30 text-cyan-200 text-[11px] font-semibold cursor-pointer shrink-0"
                          >
                            <FlaskConical className="w-3 h-3" aria-hidden="true" />
                            {isHist ? 'Verify' : 'Lab'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <div className="text-[11px] font-mono text-slate-400">
                    {doneStages}/{q.stages.length} Stages Verified • {district.name.split('&')[0]}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openNexusForTopic(q.stages[0].topicId)}
                      className="p-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/30 text-violet-300 cursor-pointer"
                      aria-label={`View ${q.title} synergies`}
                    >
                      <Network className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveQuest(q.id);
                        warpToDistrict(q.districtId);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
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
