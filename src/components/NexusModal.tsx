import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, FlaskConical, Link2, Network, Sparkles, X } from 'lucide-react';
import { NexusGraph3DEngine } from '../engine/NexusGraph3D';
import { DISCIPLINE_META, TOPIC_MAP } from '../data/curriculum';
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

  const [selectedTopicId, setSelectedTopicId] = useState<string>(focusedSynergyTopicId || 'B3');
  const [hoveredTopicId, setHoveredTopicId] = useState<string | null>(null);
  const [activeSynergyId, setActiveSynergyId] = useState<string | null>(null);
  const [choiceIdx, setChoiceIdx] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (focusedSynergyTopicId) setSelectedTopicId(focusedSynergyTopicId);
  }, [focusedSynergyTopicId]);

  useEffect(() => {
    if (viewMode !== 'nexus' || !hostRef.current) return;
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
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [viewMode]);

  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.syncState(
      progress.masteredTopicIds,
      progress.completedLabTopicIds,
      progress.forgedSynergyIds,
      selectedTopicId
    );
  }, [
    progress.masteredTopicIds,
    progress.completedLabTopicIds,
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
    <div className="fixed inset-0 z-40 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 pt-20">
      <div className="glass-panel w-full max-w-[1440px] h-[calc(100vh-96px)] rounded-3xl overflow-hidden flex flex-col lg:flex-row">
        {/* LEFT: Interactive 3D Concept Constellation */}
        <div className="flex-1 relative min-h-[320px] bg-slate-950 border-b lg:border-b-0 lg:border-r border-slate-800">
          <div ref={hostRef} className="absolute inset-0" />

          {/* Header Pill */}
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none">
            <div className="glass-card rounded-2xl px-4 py-2.5 pointer-events-auto">
              <div className="flex items-center gap-2 text-xs font-mono text-violet-300">
                <Network className="w-4 h-4" />
                3D CONCEPT SYNERGY NEXUS • {progress.forgedSynergyIds.length} / {SYNERGY_BRIDGES.length} FORGED
              </div>
              <div className="flex items-center gap-4 mt-1 text-[11px]">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Biology (0610)
                </span>
                <span className="flex items-center gap-1.5 text-amber-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Chemistry (0620)
                </span>
                <span className="flex items-center gap-1.5 text-cyan-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /> Physics (0625)
                </span>
              </div>
            </div>

            <button
              onClick={() => setViewMode('island')}
              className="pointer-events-auto p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
              aria-label="Close Synergy Nexus"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Hover Tooltip */}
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
        <div className="w-full lg:w-[460px] flex flex-col bg-slate-900/60 overflow-hidden">
          {selectedTopic && (
            <div className="p-5 border-b border-slate-800">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className={`px-2 py-0.5 rounded-md text-[11px] font-mono ${DISCIPLINE_META[selectedTopic.discipline].badgeClass}`}>
                  {selectedTopic.id} • {selectedTopic.syllabusCode}
                </span>
                <button
                  onClick={() => openLabForTopic(selectedTopic.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/35 text-emerald-200 text-xs font-semibold cursor-pointer"
                >
                  <FlaskConical className="w-3.5 h-3.5" /> Open 3D Lab
                </button>
              </div>
              <h2 className="text-lg font-bold text-white">{selectedTopic.title}</h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {selectedTopic.realLifeScenario.everydayExample}
              </p>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {activeSynergy ? (
              /* Interactive Synergy Forging Mini-Game */
              <div className="space-y-4">
                <button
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
                    <Link2 className="w-4 h-4" />
                    {activeSynergy.fromTopicId} ↔ {activeSynergy.toTopicId} • +{activeSynergy.xpReward} XP
                  </div>
                  <h3 className="text-base font-bold text-white">{activeSynergy.title}</h3>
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
                          disabled={submitted}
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
                    disabled={choiceIdx === null}
                    onClick={handleForgeSubmit}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Forge Cross-Disciplinary Synergy Bridge
                  </button>
                ) : (
                  <div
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
              /* List of Synergy Bridges connected to selected concept */
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Cross-Discipline Bridges
                  </h3>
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
                              <CheckCircle2 className="w-3.5 h-3.5" /> FORGED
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

                {/* Browse ALL 28 Synergy Bridges Quick Picker */}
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
