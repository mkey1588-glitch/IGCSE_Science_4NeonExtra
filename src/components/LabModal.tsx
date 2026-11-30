import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  Lightbulb,
  Network,
  RotateCcw,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { DISCIPLINE_META, TOPIC_MAP } from '../data/curriculum';
import { useGame } from '../state/gameStore';
import { LabViewportEngine } from '../engine/labs/LabBase';
import { createLabSimulation, getLabPresetSpec } from '../engine/labs/labRegistry';
import { LabTelemetry } from '../types/curriculum';
import { LiveChart } from './LiveChart';
import { soundEngine } from '../audio/soundEngine';

type LabTab = 'experiment' | 'reallife' | 'syllabus' | 'mastery';

export const LabModal: React.FC = () => {
  const {
    activeLabTopicId,
    closeLab,
    progress,
    completeLabExperiment,
    masterTopic,
    openLabForTopic,
    openNexusForTopic,
  } = useGame();

  const topic = activeLabTopicId ? TOPIC_MAP[activeLabTopicId] : null;
  const presetSpec = useMemo(
    () => (topic ? getLabPresetSpec(topic.labPreset) : null),
    [topic]
  );

  const [tab, setTab] = useState<LabTab>('experiment');
  const [params, setParams] = useState<Record<string, number>>({});
  const [telemetry, setTelemetry] = useState<LabTelemetry | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LabViewportEngine | null>(null);
  const goalLoggedRef = useRef(false);

  // Reset controls & quiz whenever topic changes
  useEffect(() => {
    if (!presetSpec) return;
    const defaults: Record<string, number> = {};
    presetSpec.controls.forEach((c) => {
      defaults[c.id] = c.defaultValue;
    });
    setParams(defaults);
    setSelectedChoice(null);
    setQuizSubmitted(false);
    setTab('experiment');
    goalLoggedRef.current = false;
  }, [presetSpec, activeLabTopicId]);

  // Mount & cleanly dispose 3D Lab Viewport Engine
  useEffect(() => {
    if (!topic || !presetSpec || !canvasHostRef.current) return;
    const defaults: Record<string, number> = {};
    presetSpec.controls.forEach((c) => {
      defaults[c.id] = c.defaultValue;
    });

    const sim = createLabSimulation(topic.labEngine);
    const engine = new LabViewportEngine(
      canvasHostRef.current,
      sim,
      topic.labPreset,
      topic.discipline,
      defaults,
      (t) => setTelemetry(t)
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [topic, presetSpec]);

  // Push slider updates live into 3D simulation
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setParams(params);
    }
  }, [params]);

  // Auto-record experiment completion the moment live physics/chem/bio goal is achieved!
  useEffect(() => {
    if (!topic || !telemetry?.goalMet || goalLoggedRef.current) return;
    goalLoggedRef.current = true;
    if (!progress.completedLabTopicIds.includes(topic.id)) {
      completeLabExperiment(topic.id);
    }
  }, [telemetry?.goalMet, topic, progress.completedLabTopicIds, completeLabExperiment]);

  if (!topic || !presetSpec) return null;

  const meta = DISCIPLINE_META[topic.discipline];
  const labCompleted = progress.completedLabTopicIds.includes(topic.id);
  const topicMastered = progress.masteredTopicIds.includes(topic.id);

  const handleParamChange = (id: string, value: number) => {
    soundEngine.playBubble();
    setParams((prev) => ({ ...prev, [id]: value }));
  };

  const handleResetParams = () => {
    soundEngine.playClick();
    const defaults: Record<string, number> = {};
    presetSpec.controls.forEach((c) => {
      defaults[c.id] = c.defaultValue;
    });
    setParams(defaults);
  };

  const handleQuizSubmit = () => {
    if (selectedChoice === null) return;
    setQuizSubmitted(true);
    if (selectedChoice === topic.masteryQuestion.correctIndex) {
      masterTopic(topic.id);
    } else {
      soundEngine.playError();
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 pt-20">
      <div className="glass-panel w-full max-w-[1440px] h-[calc(100vh-96px)] rounded-3xl overflow-hidden flex flex-col lg:flex-row">
        {/* LEFT: Live 3D Interactive Apparatus & Telemetry Plot */}
        <div className="flex-1 flex flex-col min-h-[340px] lg:min-h-0 border-b lg:border-b-0 lg:border-r border-slate-800/80 relative bg-slate-950">
          {/* Top Lab Header overlay */}
          <div className="p-4 border-b border-slate-800/70 flex items-center justify-between gap-3 bg-slate-950/80">
            <div className="flex items-center gap-3 min-w-0">
              <span className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold ${meta.badgeClass}`}>
                {topic.id} • {topic.syllabusCode}
              </span>
              <div className="min-w-0">
                <h2 className="text-base md:text-lg font-bold text-white truncate">{presetSpec.title}</h2>
                <p className="text-xs text-slate-400 truncate">{topic.title}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {labCompleted && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-mono">
                  <CheckCircle2 className="w-3.5 h-3.5" /> LAB VERIFIED
                </span>
              )}
              <button
                onClick={closeLab}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                aria-label="Exit 3D Lab"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 3D WebGL Canvas */}
          <div className="relative flex-1 min-h-0 overflow-hidden">
            <div ref={canvasHostRef} className="absolute inset-0" />
            <div className="absolute top-3 left-3 pointer-events-none px-3 py-1 rounded-full bg-slate-950/75 border border-slate-700/60 text-[10px] font-mono text-slate-300">
              3D INTERACTIVE BENCH • Drag to orbit · Scroll to zoom
            </div>

            {/* Live Metrics HUD Strip */}
            {telemetry && (
              <div className="absolute bottom-3 left-3 right-3 grid grid-cols-2 sm:grid-cols-4 gap-2 pointer-events-none">
                {telemetry.metrics.map((m) => (
                  <div key={m.label} className="bg-slate-950/85 backdrop-blur-md border border-slate-700/60 rounded-xl px-2.5 py-2">
                    <div className="text-[10px] font-mono uppercase text-slate-400 leading-tight">{m.label}</div>
                    <div className={`text-xs font-bold font-mono leading-snug mt-0.5 break-words ${m.accent ?? 'text-white'}`}>
                      {m.value}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Quantitative Graph Plot (fixed non-shrinking slot so 3D canvas never occludes it) */}
          <div className="shrink-0 h-[176px] p-3 bg-slate-950/95 border-t border-slate-800/70 relative z-10">
            {telemetry ? (
              <LiveChart
                title={telemetry.chartTitle}
                xLabel={telemetry.chartXLabel}
                yLabel={telemetry.chartYLabel}
                series={telemetry.chartSeries}
              />
            ) : (
              <div className="h-full rounded-2xl border border-slate-800/70 bg-slate-900/40 flex items-center justify-center text-xs font-mono text-slate-500">
                Initializing live telemetry plotter…
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Controls, Real-Life Context, Syllabus Objectives & Exam Mastery */}
        <div className="w-full lg:w-[440px] xl:w-[480px] flex flex-col bg-slate-900/50 overflow-hidden">
          {/* Tab Switcher */}
          <div className="p-3 border-b border-slate-800 flex items-center gap-1.5">
            {(
              [
                { id: 'experiment', label: 'Controls', icon: <FlaskConical className="w-3.5 h-3.5" /> },
                { id: 'reallife', label: 'Real Life', icon: <Lightbulb className="w-3.5 h-3.5" /> },
                { id: 'syllabus', label: 'Objectives', icon: <BookOpen className="w-3.5 h-3.5" /> },
                { id: 'mastery', label: 'Exam Check', icon: <Award className="w-3.5 h-3.5" /> },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  soundEngine.playClick();
                  setTab(item.id);
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  tab === item.id
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {/* Tab Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {tab === 'experiment' && (
              <>
                {/* Experiment Mission Banner */}
                <div
                  className={`rounded-2xl p-4 border ${
                    telemetry?.goalMet || labCompleted
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                      : 'bg-cyan-500/10 border-cyan-400/30 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider mb-1">
                    <Target className="w-4 h-4 text-cyan-300" />
                    {telemetry?.goalMet ? 'EXPERIMENT MISSION ACCOMPLISHED!' : 'HANDS-ON LAB MISSION'}
                  </div>
                  <p className="text-xs leading-relaxed">
                    {telemetry?.goalProgressText ?? presetSpec.apparatus}
                  </p>
                </div>

                {/* Tactile Controls */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-slate-400">
                      Apparatus Controls
                    </h3>
                    <button
                      onClick={handleResetParams}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  </div>

                  {presetSpec.controls.map((ctrl) => {
                    const val = params[ctrl.id] ?? ctrl.defaultValue;
                    return (
                      <div key={ctrl.id} className="glass-card rounded-2xl p-3.5">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <label className="text-xs font-semibold text-slate-200">{ctrl.label}</label>
                          {ctrl.kind !== 'select' && (
                            <span className="text-xs font-mono font-bold text-cyan-300">
                              {val.toFixed(ctrl.step < 1 ? (ctrl.step < 0.1 ? 2 : 1) : 0)} {ctrl.unit}
                            </span>
                          )}
                        </div>

                        {ctrl.kind === 'select' && ctrl.choices ? (
                          <div className="grid grid-cols-1 gap-1.5">
                            {ctrl.choices.map((ch) => {
                              const active = Math.round(val) === ch.value;
                              return (
                                <button
                                  key={ch.value}
                                  onClick={() => handleParamChange(ctrl.id, ch.value)}
                                  className={`text-left px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                                    active
                                      ? 'bg-cyan-500/20 border-cyan-400/50 text-white'
                                      : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600'
                                  }`}
                                >
                                  {ch.label}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <>
                            <input
                              type="range"
                              min={ctrl.min}
                              max={ctrl.max}
                              step={ctrl.step}
                              value={val}
                              onChange={(e) => handleParamChange(ctrl.id, parseFloat(e.target.value))}
                              className="lab-slider w-full"
                            />
                            <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                              <span>
                                {ctrl.min} {ctrl.unit}
                              </span>
                              <span>
                                {ctrl.max} {ctrl.unit}
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Live Scientific Observation */}
                {telemetry && (
                  <div className="rounded-2xl p-4 bg-slate-950/75 border border-slate-800">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-amber-400 mb-1">
                      LIVE SCIENTIFIC OBSERVATION
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{telemetry.statusNote}</p>
                  </div>
                )}

                {/* Quick next step CTA */}
                {labCompleted && !topicMastered && (
                  <button
                    onClick={() => setTab('mastery')}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs cursor-pointer hover:brightness-110"
                  >
                    Proceed to IGCSE Exam Mastery Check (+100 XP) →
                  </button>
                )}
              </>
            )}

            {tab === 'reallife' && (
              <div className="space-y-4">
                <div className="glass-card rounded-2xl p-4 space-y-2.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                    REAL-LIFE REFERENCE SCENARIO
                  </div>
                  <h3 className="text-sm font-bold text-white">{topic.realLifeScenario.setting}</h3>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    <span className="font-semibold text-cyan-300">Everyday Example:</span>{' '}
                    {topic.realLifeScenario.everydayExample}
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    <span className="font-semibold text-amber-300">Why It Matters:</span>{' '}
                    {topic.realLifeScenario.whyItMatters}
                  </p>
                </div>

                <div className="glass-card rounded-2xl p-4 space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-400">
                    KEY EQUATIONS &amp; DEFINITIONS
                  </div>
                  <ul className="space-y-1.5">
                    {topic.keyFormulas.map((eq, i) => (
                      <li
                        key={i}
                        className="text-xs font-mono bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2 text-cyan-200"
                      >
                        {eq}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl p-4 bg-amber-500/10 border border-amber-400/30">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300 mb-1">
                    CAMBRIDGE EXAMINER TIP
                  </div>
                  <p className="text-xs text-amber-100/90 leading-relaxed">{topic.examTip}</p>
                </div>
              </div>
            )}

            {tab === 'syllabus' && (
              <div className="space-y-4">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                    REQUIRED LEARNING OBJECTIVES ({topic.syllabusCode})
                  </div>
                  <div className="space-y-2">
                    {topic.objectives.map((obj) => (
                      <div key={obj.code} className="glass-card rounded-xl p-3">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-mono text-slate-400">{obj.code}</span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                              obj.tier === 'Extended'
                                ? 'bg-violet-500/20 text-violet-300 border border-violet-400/30'
                                : 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                            }`}
                          >
                            {obj.tier}
                          </span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">{obj.statement}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Interconnected Concepts */}
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-violet-300 mb-2 flex items-center gap-1.5">
                    <Network className="w-3.5 h-3.5" /> INTERCONNECTED CONCEPTS
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {topic.connectedTopicIds.map((cid) => {
                      const ct = TOPIC_MAP[cid];
                      if (!ct) return null;
                      const cm = DISCIPLINE_META[ct.discipline];
                      return (
                        <button
                          key={cid}
                          onClick={() => openLabForTopic(cid)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer hover:brightness-125 transition-all ${cm.badgeClass}`}
                        >
                          {ct.id}: {ct.shortTitle}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    onClick={() => openNexusForTopic(topic.id)}
                    className="mt-3 w-full py-2.5 rounded-xl bg-violet-500/20 hover:bg-violet-500/35 border border-violet-400/40 text-violet-200 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Network className="w-4 h-4" /> Explore in 3D Synergy Nexus
                  </button>
                </div>
              </div>
            )}

            {tab === 'mastery' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider text-cyan-300">
                    IGCSE {topic.masteryQuestion.tier} Challenge
                  </span>
                  {topicMastered && (
                    <span className="inline-flex items-center gap-1 text-xs font-mono text-emerald-400">
                      <Sparkles className="w-3.5 h-3.5" /> MASTERED
                    </span>
                  )}
                </div>

                <div className="glass-card rounded-2xl p-4">
                  <p className="text-sm font-medium text-white leading-relaxed mb-4">
                    {topic.masteryQuestion.prompt}
                  </p>
                  <div className="space-y-2">
                    {topic.masteryQuestion.options.map((opt, idx) => {
                      const chosen = selectedChoice === idx;
                      const isCorrect = idx === topic.masteryQuestion.correctIndex;
                      let cls = 'bg-slate-950/70 border-slate-800 text-slate-200 hover:border-slate-600';
                      if (quizSubmitted) {
                        if (isCorrect) cls = 'bg-emerald-500/20 border-emerald-400 text-emerald-100';
                        else if (chosen) cls = 'bg-rose-500/20 border-rose-400 text-rose-100';
                      } else if (chosen) {
                        cls = 'bg-cyan-500/20 border-cyan-400 text-white';
                      }
                      return (
                        <button
                          key={idx}
                          disabled={quizSubmitted}
                          onClick={() => {
                            soundEngine.playClick();
                            setSelectedChoice(idx);
                          }}
                          className={`w-full text-left p-3 rounded-xl border text-xs leading-relaxed transition-all cursor-pointer ${cls}`}
                        >
                          <span className="font-mono font-bold mr-2">{String.fromCharCode(65 + idx)}.</span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {!quizSubmitted ? (
                  <button
                    disabled={selectedChoice === null}
                    onClick={handleQuizSubmit}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Submit IGCSE Answer
                  </button>
                ) : (
                  <div
                    className={`rounded-2xl p-4 border text-xs leading-relaxed ${
                      selectedChoice === topic.masteryQuestion.correctIndex
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                        : 'bg-rose-500/15 border-rose-400/40 text-rose-100'
                    }`}
                  >
                    <div className="font-bold mb-1">
                      {selectedChoice === topic.masteryQuestion.correctIndex
                        ? 'Correct! Syllabus Objective Mastered (+100 XP)'
                        : 'Not quite — review the examiner explanation:'}
                    </div>
                    <p>{topic.masteryQuestion.explanation}</p>
                    {selectedChoice !== topic.masteryQuestion.correctIndex && (
                      <button
                        onClick={() => {
                          setQuizSubmitted(false);
                          setSelectedChoice(null);
                        }}
                        className="mt-3 px-3 py-1.5 rounded-lg bg-slate-900/80 text-white font-semibold cursor-pointer"
                      >
                        Try Again
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
