import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, FlaskConical, Link2, Network, Sparkles, X } from 'lucide-react';
import { NexusGraph3DEngine } from '../engine/NexusGraph3D';
import { isWebGLAvailable } from '../engine/webglSupport';
import { ALL_TOPICS, DISCIPLINE_META, TOPIC_MAP } from '../data/curriculum';
import { SYNERGY_BRIDGES } from '../data/synergies';
import { useGame } from '../state/gameStore';
import { soundEngine } from '../audio/soundEngine';

export const NexusModal: React.FC = () => {
  const {
    viewMode,
    setViewMode,
    progress,
    focusedSynergyTopicId,
    openLabForTopic,
    forgeSynergy,
  } = useGame();

  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NexusGraph3DEngine | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const [webglReady, setWebglReady] = useState<boolean>(() => isWebGLAvailable());
  const [selectedTopicId, setSelectedTopicId] = useState<string>(focusedSynergyTopicId || 'B8');
  const [hoveredTopicId, setHoveredTopicId] = useState<string | null>(null);
  const [activeSynergyId, setActiveSynergyId] = useState<string | null>(null);
  const [choiceIdx, setChoiceIdx] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (focusedSynergyTopicId) setSelectedTopicId(focusedSynergyTopicId);
  }, [focusedSynergyTopicId]);

  useEffect(() => {
    if (viewMode !== 'nexus') return;
    requestAnimationFrame(() => closeBtnRef.current?.focus());

    if (!isWebGLAvailable() || !hostRef.current) {
      setWebglReady(false);
      return;
    }

    try {
      const engine = new NexusGraph3DEngine(hostRef.current, {
        onSelectTopic: (id) => {
          soundEngine.playClick();
          setSelectedTopicId(id);
          setActiveSynergyId(null);
          setSubmitted(false);
          setChoiceIdx(null);
        },
        onHoverTopic: (id) => setHoveredTopicId(id),
      });
      engineRef.current = engine;
      setWebglReady(true);
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglReady(false);
      engineRef.current = null;
    }
  }, [viewMode]);

  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.syncState(
      progress.masteredTopicIds,
      progress.verifiedLabTopicIds,
      progress.forgedSynergyIds,
      selectedTopicId
    );
  }, [
    progress.masteredTopicIds,
    progress.verifiedLabTopicIds,
    progress.forgedSynergyIds,
    selectedTopicId,
    viewMode,
  ]);

  const relatedSynergies = useMemo(() => {
    const direct = SYNERGY_BRIDGES.filter(
      (s) => s.fromTopicId === selectedTopicId || s.toTopicId === selectedTopicId
    );
    return direct.length > 0 ? direct : SYNERGY_BRIDGES.slice(0, 6);
  }, [selectedTopicId]);

  if (viewMode !== 'nexus') return null;

  const selectedTopic = TOPIC_MAP[selectedTopicId];
  const hoveredTopic = hoveredTopicId ? TOPIC_MAP[hoveredTopicId] : null;
  const activeSynergy = activeSynergyId
    ? SYNERGY_BRIDGES.find((s) => s.id === activeSynergyId) ?? null
    : null;

  const handleForgeSubmit = () => {
    if (!activeSynergy || choiceIdx === null) return;
    setSubmitted(true);
    if (choiceIdx === activeSynergy.correctIndex) {
      forgeSynergy(activeSynergy.id, activeSynergy.xpReward);
    } else {
      soundEngine.playError();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="nexus-modal-title"
      className="fixed inset-0 z-40 bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-0 sm:p-3 sm:pt-20"
    >
      <div className="glass-panel w-full max-w-[1440px] h-full sm:h-[calc(100vh-96px)] sm:rounded-3xl overflow-y-auto lg:overflow-hidden flex flex-col lg:flex-row">
        {/* LEFT: Interactive 3D Concept Constellation OR Accessible 2D Node Grid */}
        <div className="h-[280px] sm:h-[340px] lg:h-auto lg:flex-1 relative bg-slate-950 border-b lg:border-b-0 lg:border-r border-slate-800 shrink-0">
          {webglReady ? (
            <div ref={hostRef} className="absolute inset-0" />
          ) : (
            <div className="absolute inset-0 overflow-y-auto p-4 pt-24">
              <div className="flex flex-wrap gap-1.5">
                {ALL_TOPICS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedTopicId(t.id);
                      setActiveSynergyId(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-mono border cursor-pointer ${
                      selectedTopicId === t.id
                        ? 'bg-violet-500/30 border-violet-300 text-white'
                        : DISCIPLINE_META[t.discipline].badgeClass
                    }`}
                  >
                    {t.id} · {t.shortTitle}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Header Pill */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
            <div className="glass-card rounded-2xl px-3.5 py-2 pointer-events-auto">
              <h2 id="nexus-modal-title" className="flex items-center gap-2 text-xs font-mono text-violet-300">
                <Network className="w-4 h-4 shrink-0" aria-hidden="true" />
                3D SYNERGY NEXUS • {progress.forgedSynergyIds.length} / {SYNERGY_BRIDGES.length} FORGED
              </h2>
              <div className="flex items-center gap-3 mt-1 text-[10px] sm:text-[11px]">
                <span className="flex items-center gap-1 text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> Biology
                </span>
                <span className="flex items-center gap-1 text-amber-400">
                  <span className="w-2 h-2 rounded-full bg-amber-400" /> Chemistry
                </span>
                <span className="flex items-center gap-1 text-cyan-400">
                  <span className="w-2 h-2 rounded-full bg-cyan-400" /> Physics
                </span>
              </div>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={() => setViewMode('island')}
              aria-label="Close Synergy Nexus"
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs font-semibold cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Close</span>
            </button>
          </div>

          {hoveredTopic && (
            <div className="absolute bottom-4 left-4 glass-card rounded-2xl px-4 py-2.5 pointer-events-none max-w-sm">
              <div className="text-[10px] font-mono text-cyan-300">
                {hoveredTopic.id} • {hoveredTopic.syllabusCode}
              </div>
              <div className="text-sm font-bold text-white">{hoveredTopic.title}</div>
              <div className="text-xs text-slate-400 mt-0.5">Click sphere to inspect cross-science bridges</div>
            </div>
          )}
        </div>

        {/* RIGHT: Concept Inspector & Interactive Synergy Bridge Forge */}
        <div className="w-full lg:w-[460px] flex flex-col bg-slate-900/60 lg:overflow-hidden shrink-0">
          {selectedTopic && (
            <div className="p-4 sm:p-5 border-b border-slate-800">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className={`px-2 py-0.5 rounded-md text-[11px] font-mono ${DISCIPLINE_META[selectedTopic.discipline].badgeClass}`}>
                  {selectedTopic.id} • {selectedTopic.syllabusCode}
                </span>
                <button
                  type="button"
                  onClick={() => openLabForTopic(selectedTopic.id, 'nexus')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/35 text-emerald-200 text-xs font-semibold cursor-pointer"
                >
                  <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" /> Open {selectedTopic.id} Lab
                </button>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white">{selectedTopic.title}</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {selectedTopic.realLifeScenario.everydayExample}
              </p>
            </div>
          )}

          <div className="lg:flex-1 lg:overflow-y-auto p-4 sm:p-5 space-y-4">
            {activeSynergy ? (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSynergyId(null);
                    setSubmitted(false);
                    setChoiceIdx(null);
                  }}
                  className="text-xs font-mono text-cyan-300 hover:underline cursor-pointer"
                >
                  ← Back to Synergy Bridges
                </button>

                <div className="glass-card rounded-2xl p-4 space-y-2 border border-violet-400/30">
                  <div className="flex items-center gap-2 text-[11px] font-mono text-violet-300">
                    <Link2 className="w-4 h-4" aria-hidden="true" />
                    {activeSynergy.fromTopicId} ↔ {activeSynergy.toTopicId} • +{activeSynergy.xpReward} XP
                  </div>
                  <h4 className="text-base font-bold text-white">{activeSynergy.title}</h4>
                  <p className="text-xs text-slate-300 italic leading-relaxed">
                    “{activeSynergy.realWorldLink}”
                  </p>
                </div>

                <div className="glass-card rounded-2xl p-4">
                  <p className="text-xs font-semibold text-white leading-relaxed mb-3">
                    {activeSynergy.question}
                  </p>
                  <div className="space-y-2">
                    {activeSynergy.options.map((opt, idx) => {
                      const chosen = choiceIdx === idx;
                      const correct = idx === activeSynergy.correctIndex;
                      let cls = 'bg-slate-950/75 border-slate-800 text-slate-200 hover:border-slate-600';
                      if (submitted) {
                        if (correct) cls = 'bg-emerald-500/20 border-emerald-400 text-emerald-100';
                        else if (chosen) cls = 'bg-rose-500/20 border-rose-400 text-rose-100';
                      } else if (chosen) {
                        cls = 'bg-violet-500/25 border-violet-400 text-white';
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={submitted}
                          aria-pressed={chosen}
                          onClick={() => {
                            soundEngine.playClick();
                            setChoiceIdx(idx);
                          }}
                          className={`w-full text-left p-3 rounded-xl border text-xs leading-relaxed cursor-pointer transition-all ${cls}`}
                        >
                          <span className="font-mono font-bold mr-2">{String.fromCharCode(65 + idx)}.</span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {!submitted ? (
                  <button
                    type="button"
                    disabled={choiceIdx === null}
                    onClick={handleForgeSubmit}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Forge Cross-Disciplinary Synergy Bridge
                  </button>
                ) : (
                  <div
                    role="status"
                    className={`rounded-2xl p-4 border text-xs leading-relaxed ${
                      choiceIdx === activeSynergy.correctIndex
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                        : 'bg-rose-500/15 border-rose-400/40 text-rose-100'
                    }`}
                  >
                    <div className="font-bold mb-1">
                      {choiceIdx === activeSynergy.correctIndex
                        ? 'Synergy Bridge Forged! Watch the 3D filament glow emerald.'
                        : 'Not quite — inspect the scientific interconnection:'}
                    </div>
                    <p>{activeSynergy.explanation}</p>
                    {choiceIdx !== activeSynergy.correctIndex && (
                      <button
                        type="button"
                        onClick={() => {
                          setSubmitted(false);
                          setChoiceIdx(null);
                        }}
                        className="mt-3 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                      >
                        Retry Synthesis
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-mono uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> Cross-Discipline Bridges
                  </h4>
                  <span className="text-[11px] font-mono text-slate-400">
                    Click any link to forge
                  </span>
                </div>

                <div className="space-y-2.5">
                  {relatedSynergies.map((syn) => {
                    const forged = progress.forgedSynergyIds.includes(syn.id);
                    const fromT = TOPIC_MAP[syn.fromTopicId];
                    const toT = TOPIC_MAP[syn.toTopicId];
                    return (
                      <button
                        key={syn.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setActiveSynergyId(syn.id);
                          setSubmitted(false);
                          setChoiceIdx(null);
                        }}
                        className={`w-full text-left rounded-2xl p-3.5 border transition-all cursor-pointer ${
                          forged
                            ? 'bg-emerald-500/12 border-emerald-400/35'
                            : 'bg-slate-950/75 border-slate-800 hover:border-violet-400/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5 text-[10px] font-mono">
                            <span className={DISCIPLINE_META[fromT.discipline].textClass}>{syn.fromTopicId}</span>
                            <span className="text-slate-500">↔</span>
                            <span className={DISCIPLINE_META[toT.discipline].textClass}>{syn.toTopicId}</span>
                          </div>
                          {forged ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> FORGED
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono text-violet-300">+{syn.xpReward} XP</span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-white">{syn.title}</div>
                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{syn.realWorldLink}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-slate-800">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                    ALL {SYNERGY_BRIDGES.length} SYNERGY BRIDGES
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SYNERGY_BRIDGES.map((syn) => {
                      const forged = progress.forgedSynergyIds.includes(syn.id);
                      return (
                        <button
                          key={syn.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setSelectedTopicId(syn.fromTopicId);
                            setActiveSynergyId(syn.id);
                          }}
                          className={`px-2 py-1 rounded-lg text-[10px] font-mono border cursor-pointer transition-all ${
                            forged
                              ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                              : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-violet-400/50'
                          }`}
                        >
                          {syn.fromTopicId}↔{syn.toTopicId}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
