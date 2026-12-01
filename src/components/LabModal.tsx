import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Droplets,
  FlaskConical,
  Lightbulb,
  Network,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import { DISCIPLINE_META, TOPIC_MAP } from '../data/curriculum';
import { useGame } from '../state/gameStore';
import { LabViewportEngine } from '../engine/labs/LabBase';
import {
  createLabSimulation,
  evaluateLabTelemetryNoWebGL,
  getLabPresetSpec,
} from '../engine/labs/labRegistry';
import { isWebGLAvailable } from '../engine/webglSupport';
import {
  computeB8WaterUptake,
  createB8PotometerReading,
  evaluateB6Photosynthesis,
} from '../models/biodomeModels';
import { B8PotometerReading, LabTelemetry } from '../types/curriculum';
import { LiveChart } from './LiveChart';
import { soundEngine } from '../audio/soundEngine';

type LabTab = 'experiment' | 'reallife' | 'syllabus' | 'mastery';

/**
 * Accessible 2D Apparatus View rendered automatically when WebGL cannot initialise.
 * Driven by the exact same pure models as the 3D WebGL scene.
 */
const NonWebGLApparatusView: React.FC<{
  preset: string;
  params: Record<string, number>;
  readings: B8PotometerReading[];
  apparatusSummary: string;
}> = ({ preset, params, readings, apparatusSummary }) => {
  if (preset === 'b8-transpiration') {
    const calc = computeB8WaterUptake(params);
    const meniscusPct = Math.min(95, Math.max(8, (calc.bubbleTravel5MinMm / 160) * 100));
    return (
      <div
        className="w-full h-full p-4 flex flex-col justify-between bg-slate-950 text-slate-100"
        data-testid="fallback-b8-potometer"
      >
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-emerald-300">
          <span>2D BUBBLE POTOMETER VIEW (NO-WEBGL MODE)</span>
          <span>1.0 mm² Capillary Bore</span>
        </div>

        <svg
          viewBox="0 0 520 155"
          role="img"
          aria-label={`Bubble potometer schematic: leafy shoot uptake rate ${calc.uptakeRateMm3PerMin.toFixed(1)} cubic millimetres per minute, meniscus shift ${calc.bubbleTravel5MinMm.toFixed(1)} millimetres in 5 minutes at ${calc.airflowMs.toFixed(1)} metres per second airflow and ${calc.humidityPct}% relative humidity.`}
          className="w-full max-h-40 my-2"
        >
          {/* Sealed leafy shoot on left */}
          <rect x="44" y="62" width="22" height="58" rx="4" fill="#0369a1" stroke="#38bdf8" strokeWidth="2" />
          <rect x="40" y="54" width="30" height="10" rx="2" fill="#475569" />
          <line x1="55" y1="54" x2="55" y2="16" stroke="#22c55e" strokeWidth="4" />
          <ellipse cx="38" cy="30" rx="16" ry="7" fill="#10b981" transform="rotate(-22 38 30)" />
          <ellipse cx="72" cy="28" rx="16" ry="7" fill="#22c55e" transform="rotate(20 72 28)" />
          <ellipse cx="55" cy="14" rx="14" ry="6" fill="#34d399" />

          {/* Horizontal capillary tube + ruler */}
          <rect x="66" y="96" width="350" height="16" rx="3" fill="#0c4a6e" stroke="#7dd3fc" strokeWidth="2" />
          {[0, 25, 50, 75, 100].map((mark, idx) => {
            const x = 400 - idx * 78;
            return (
              <g key={mark}>
                <line x1={x} y1="112" x2={x} y2="122" stroke="#94a3b8" strokeWidth="1.5" />
                <text x={x} y="135" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontFamily="JetBrains Mono">
                  {mark} mm
                </text>
              </g>
            );
          })}

          {/* Air bubble meniscus shifted leftward proportionally to uptake */}
          <rect
            x={Math.max(82, 400 - meniscusPct * 3.1)}
            y="99"
            width="18"
            height="10"
            rx="5"
            fill="#facc15"
            stroke="#fff"
            strokeWidth="1.5"
          />

          {/* Right beaker */}
          <rect x="416" y="76" width="54" height="50" rx="4" fill="#0284c7" fillOpacity="0.45" stroke="#38bdf8" strokeWidth="2" />
          <text x="443" y="142" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono">
            Water Reservoir
          </text>

          {/* Airflow & Humidity callouts */}
          <text x="150" y="34" fill="#38bdf8" fontSize="12" fontFamily="JetBrains Mono">
            Airflow: {calc.airflowMs.toFixed(1)} m/s
          </text>
          <text x="150" y="54" fill="#93c5fd" fontSize="12" fontFamily="JetBrains Mono">
            Humidity: {calc.humidityPct}% RH · Temp: {calc.temperatureC} °C
          </text>
          <text x="150" y="74" fill="#34d399" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono">
            Uptake: {calc.uptakeRateMm3PerMin.toFixed(1)} mm³/min ({calc.bubbleTravel5MinMm.toFixed(1)} mm / 5 min)
          </text>
        </svg>

        <div className="text-[11px] text-slate-300 flex items-center justify-between gap-2">
          <span>Recorded readings: {readings.length}</span>
          <span className="text-emerald-300 font-mono">
            Measured water uptake estimates transpiration (~98–99%)
          </span>
        </div>
      </div>
    );
  }

  if (preset === 'b6-photosynthesis') {
    const b6 = evaluateB6Photosynthesis(params);
    return (
      <div
        className="w-full h-full p-4 flex flex-col justify-between bg-slate-950 text-slate-100"
        data-testid="fallback-b6-photosynthesis"
      >
        <div className="flex items-center justify-between text-[11px] font-mono text-emerald-300">
          <span>2D ELODEA PHOTOSYNTHESIS BENCH (NO-WEBGL MODE)</span>
          <span>Limiting: {b6.limitingFactor}</span>
        </div>
        <div className="my-3 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
            <div className="text-[10px] font-mono text-slate-400">LED LIGHT</div>
            <div className="text-lg font-bold text-amber-300">{b6.lightIntensity}%</div>
          </div>
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
            <div className="text-[10px] font-mono text-slate-400">O₂ OUTPUT</div>
            <div className="text-lg font-bold text-emerald-400">{b6.bubblesPerMin} /min</div>
          </div>
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
            <div className="text-[10px] font-mono text-slate-400">CO₂ / TEMP</div>
            <div className="text-sm font-bold text-cyan-300">
              {b6.co2Level.toFixed(2)}% · {b6.temperature}°C
            </div>
          </div>
        </div>
        <p className="text-xs text-slate-300">{apparatusSummary}</p>
      </div>
    );
  }

  return (
    <div
      className="w-full h-full p-4 flex flex-col justify-center gap-2 bg-slate-950 text-slate-200"
      data-testid="fallback-generic-lab"
    >
      <div className="text-xs font-mono text-cyan-300 uppercase tracking-wider">
        Text &amp; Chart Scientific Lab Mode (WebGL Unavailable)
      </div>
      <p className="text-xs text-slate-300 leading-relaxed">{apparatusSummary}</p>
      <p className="text-[11px] text-slate-400">
        All physical equations, live telemetry readouts, graphs, and completion evidence remain fully active.
      </p>
    </div>
  );
};

export const LabModal: React.FC = () => {
  const {
    activeLabTopicId,
    closeLab,
    progress,
    saveStatus,
    retrySave,
    getTopicStatus,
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
  const [b8Readings, setB8Readings] = useState<B8PotometerReading[]>([]);
  const [telemetry, setTelemetry] = useState<LabTelemetry | null>(null);
  const [webglActive, setWebglActive] = useState<boolean>(() => isWebGLAvailable());
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LabViewportEngine | null>(null);
  const exitBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastSubmittedEvidenceKeyRef = useRef<string | null>(null);

  // Reset controls, restore saved B8 readings (if already verified), and focus Exit button on topic open
  useEffect(() => {
    if (!presetSpec || !topic) return;
    const defaults: Record<string, number> = {};
    presetSpec.controls.forEach((c) => {
      defaults[c.id] = c.defaultValue;
    });
    setParams(defaults);
    setSelectedChoice(null);
    setQuizSubmitted(false);
    setTab('experiment');
    setActionMessage(null);
    lastSubmittedEvidenceKeyRef.current = null;

    if (topic.id === 'B8') {
      const existingEvidence = progress.evidenceByTopic['B8'];
      if (existingEvidence) {
        setB8Readings([existingEvidence.baseline, existingEvidence.comparison]);
        lastSubmittedEvidenceKeyRef.current = `${existingEvidence.baseline.id}:${existingEvidence.comparison.id}`;
      } else {
        setB8Readings([]);
      }
    } else {
      setB8Readings([]);
    }

    // Move keyboard focus predictably into dialog header on open
    requestAnimationFrame(() => {
      exitBtnRef.current?.focus();
    });
  }, [presetSpec, topic?.id]);

  // Mount 3D WebGL Lab Viewport Engine OR cleanly fall back when WebGL is unavailable
  useEffect(() => {
    if (!topic || !presetSpec) return;
    const defaults: Record<string, number> = {};
    presetSpec.controls.forEach((c) => {
      defaults[c.id] = c.defaultValue;
    });

    if (!isWebGLAvailable() || !canvasHostRef.current) {
      setWebglActive(false);
      return;
    }

    try {
      const sim = createLabSimulation(topic.labEngine);
      const engine = new LabViewportEngine(
        canvasHostRef.current,
        sim,
        topic.labPreset,
        topic.discipline,
        defaults,
        (t) => setTelemetry(t),
        { b8Readings }
      );
      engineRef.current = engine;
      setWebglActive(true);
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglActive(false);
      engineRef.current = null;
    }
  }, [topic?.id, presetSpec]);

  // Push slider updates live into 3D simulation OR compute directly in No-WebGL mode
  useEffect(() => {
    if (!topic) return;
    if (engineRef.current) {
      engineRef.current.setParams(params);
      engineRef.current.setContext({ b8Readings });
    }
    if (!webglActive || !engineRef.current) {
      const computed = evaluateLabTelemetryNoWebGL(
        topic.labEngine,
        topic.labPreset,
        params,
        { b8Readings }
      );
      setTelemetry(computed);
    }
  }, [params, b8Readings, topic, webglActive]);

  // Auto-record experiment completion ONLY on valid evidence!
  useEffect(() => {
    if (!topic || !telemetry?.goalMet) return;

    if (topic.id === 'B8') {
      const ev = telemetry.evidenceRecord;
      if (!ev) return;
      const key = `${ev.baseline.id}:${ev.comparison.id}`;
      if (lastSubmittedEvidenceKeyRef.current === key) return;
      lastSubmittedEvidenceKeyRef.current = key;

      const res = completeLabExperiment('B8', ev);
      if (res.ok) {
        if (res.xpAdded > 0) {
          setActionMessage(`Verified B8 potometer evidence saved (+${res.xpAdded} XP).`);
        } else if (res.verifiedLegacyUpgrade) {
          setActionMessage('Verified genuine B8 potometer evidence saved (historical XP retained, +0 XP).');
        } else {
          setActionMessage('Updated B8 potometer evidence saved (+0 additional XP — already awarded).');
        }
      } else if (res.queuedForRetry) {
        setActionMessage('B8 potometer evidence could not be saved yet — queued for Retry Save.');
      }
      return;
    }

    // All non-B8 topics
    const key = `done:${topic.id}`;
    if (lastSubmittedEvidenceKeyRef.current === key) return;
    lastSubmittedEvidenceKeyRef.current = key;
    if (!progress.completedLabTopicIds.includes(topic.id)) {
      const res = completeLabExperiment(topic.id);
      if (res.ok && res.xpAdded > 0) {
        setActionMessage(`Experiment ${topic.id} verified and saved (+${res.xpAdded} XP).`);
      } else if (res.queuedForRetry) {
        setActionMessage(`Experiment ${topic.id} completed but not yet saved — click Retry Save once storage is available.`);
      }
    }
  }, [telemetry?.goalMet, telemetry?.evidenceRecord, topic, progress.completedLabTopicIds, completeLabExperiment]);

  if (!topic || !presetSpec) return null;

  const meta = DISCIPLINE_META[topic.discipline];
  const topicStatus = getTopicStatus(topic.id);
  const labVerified = topicStatus === 'verified';
  const labSavePending = saveStatus.pendingTopicIds.includes(topic.id);
  const isHistoricalB8 = topic.id === 'B8' && topicStatus === 'historical-v1';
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
    if (topic.id === 'B8') {
      setB8Readings([]);
      lastSubmittedEvidenceKeyRef.current = null;
      setActionMessage('Potometer meniscus & readings reset to baseline defaults.');
    }
  };

  const handleRecordB8Reading = () => {
    soundEngine.playSuccess();
    const nextReading = createB8PotometerReading(params, b8Readings.length + 1);
    setB8Readings((prev) => [...prev.slice(-5), nextReading]);
    setActionMessage(
      `Recorded ${nextReading.label}: ${nextReading.uptakeRateMm3PerMin.toFixed(1)} mm³/min (${nextReading.bubbleTravel5MinMm.toFixed(1)} mm in 5 min) at ${nextReading.airflowMs.toFixed(1)} m/s, ${nextReading.humidityPct}% RH.`
    );
  };

  const handleClearB8Readings = () => {
    soundEngine.playClick();
    setB8Readings([]);
    lastSubmittedEvidenceKeyRef.current = null;
    setActionMessage('Cleared current session potometer readings.');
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lab-modal-title"
      className="fixed inset-0 z-40 bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-0 sm:p-3 sm:pt-20"
    >
      <div className="glass-panel w-full max-w-[1440px] h-full sm:h-[calc(100vh-96px)] sm:rounded-3xl overflow-y-auto lg:overflow-hidden flex flex-col lg:flex-row">
        {/* LEFT: Apparatus Viewport, Live Metrics & Quantitative SVG Graph */}
        <div className="lg:flex-1 flex flex-col lg:min-h-0 border-b lg:border-b-0 lg:border-r border-slate-800/80 relative bg-slate-950">
          {/* Sticky Top Lab Header */}
          <div className="sticky top-0 z-20 p-3 sm:p-4 border-b border-slate-800/70 flex items-center justify-between gap-2 sm:gap-3 bg-slate-950/95 backdrop-blur">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                ref={exitBtnRef}
                type="button"
                onClick={closeLab}
                aria-label="Exit Lab"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Exit</span>
              </button>
              <span className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold shrink-0 ${meta.badgeClass}`}>
                {topic.id}
              </span>
              <div className="min-w-0">
                <h2 id="lab-modal-title" className="text-sm sm:text-base md:text-lg font-bold text-white truncate">
                  {presetSpec.title}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                  {topic.syllabusCode} · {topic.title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {labVerified && (
                <span
                  data-testid="lab-verified-badge"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] sm:text-xs font-mono"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> VERIFIED
                </span>
              )}
              {labSavePending && !labVerified && (
                <span
                  data-testid="lab-pending-badge"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] sm:text-xs font-mono"
                >
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" /> SAVE PENDING
                </span>
              )}
              {isHistoricalB8 && !labSavePending && (
                <span
                  data-testid="lab-historical-badge"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] sm:text-xs font-mono"
                >
                  HISTORICAL (v1)
                </span>
              )}
              <button
                type="button"
                onClick={closeLab}
                className="hidden sm:inline-flex p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                aria-label="Close Lab Dialog"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Inline Storage Error Banner inside Lab Dialog */}
          {saveStatus.state === 'error' && (
            <div
              role="alert"
              className="mx-3 mt-3 rounded-xl px-3 py-2 bg-rose-950/90 border border-rose-400/50 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-100"
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                {saveStatus.message}
              </span>
              <button
                type="button"
                onClick={retrySave}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" /> Retry Save
              </button>
            </div>
          )}

          {/* 3D WebGL Canvas OR Accessible Non-WebGL Schematic */}
          <div className="relative h-[220px] sm:h-[270px] lg:h-auto lg:flex-1 lg:min-h-[240px] overflow-hidden shrink-0">
            {webglActive ? (
              <>
                <div ref={canvasHostRef} className="absolute inset-0" />
                <div className="absolute top-3 left-3 pointer-events-none px-3 py-1 rounded-full bg-slate-950/75 border border-slate-700/60 text-[10px] font-mono text-slate-300">
                  3D INTERACTIVE BENCH • Drag to orbit · Scroll to zoom
                </div>
              </>
            ) : (
              <NonWebGLApparatusView
                preset={topic.labPreset}
                params={params}
                readings={b8Readings}
                apparatusSummary={presetSpec.apparatus}
              />
            )}
          </div>

          {/* Readable Numerical Telemetry Strip (never overlaps 3D/2D apparatus on narrow screens) */}
          {telemetry && (
            <div
              className="p-2.5 sm:p-3 bg-slate-950 border-t border-slate-800/70 grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0"
              data-testid="lab-telemetry-metrics"
            >
              {telemetry.metrics.map((m) => (
                <div
                  key={m.label}
                  className="bg-slate-900/90 border border-slate-800 rounded-xl px-2.5 py-2"
                >
                  <div className="text-[10px] font-mono uppercase text-slate-400 leading-tight">
                    {m.label}
                  </div>
                  <div
                    className={`text-xs font-bold font-mono leading-snug mt-0.5 break-words ${m.accent ?? 'text-white'}`}
                  >
                    {m.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Live Quantitative Graph Plot */}
          <div className="shrink-0 p-2.5 sm:p-3 bg-slate-950/95 border-t border-slate-800/70 relative z-10">
            {telemetry ? (
              <LiveChart
                title={telemetry.chartTitle}
                xLabel={telemetry.chartXLabel}
                yLabel={telemetry.chartYLabel}
                series={telemetry.chartSeries}
                highlightPoints={telemetry.chartHighlightPoints}
              />
            ) : (
              <div className="h-36 rounded-2xl border border-slate-800/70 bg-slate-900/40 flex items-center justify-center text-xs font-mono text-slate-500">
                Initializing live telemetry plotter…
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Apparatus Controls, Comparative Evidence Recorder, Real-Life Context, Objectives & Exam Check */}
        <div className="w-full lg:w-[450px] xl:w-[490px] flex flex-col bg-slate-900/60 lg:overflow-hidden shrink-0">
          {/* Tab Switcher */}
          <div role="tablist" aria-label="Lab sections" className="p-2.5 sm:p-3 border-b border-slate-800 flex items-center gap-1.5">
            {(
              [
                { id: 'experiment', label: 'Controls', icon: <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" /> },
                { id: 'reallife', label: 'Real Life', icon: <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" /> },
                { id: 'syllabus', label: 'Objectives', icon: <BookOpen className="w-3.5 h-3.5" aria-hidden="true" /> },
                { id: 'mastery', label: 'Exam Check', icon: <Award className="w-3.5 h-3.5" aria-hidden="true" /> },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => {
                  soundEngine.playClick();
                  setTab(item.id);
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  tab === item.id
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {/* Tab Body */}
          <div className="lg:flex-1 lg:overflow-y-auto p-4 sm:p-5 space-y-4">
            {tab === 'experiment' && (
              <>
                {/* Historical v1 credit explanation for B8 */}
                {isHistoricalB8 && (
                  <div
                    className="rounded-2xl p-3.5 bg-amber-500/12 border border-amber-400/35 text-xs text-amber-100 leading-relaxed"
                    data-testid="b8-historical-notice"
                  >
                    <div className="font-mono text-[10px] uppercase tracking-wider text-amber-300 mb-1">
                      HISTORICAL V1 CREDIT PRESERVED
                    </div>
                    Your earlier v1 XP (+120 XP) is kept intact. Complete a genuine two-reading bubble potometer comparison below to record verified B8 evidence (awards +0 additional XP).
                  </div>
                )}

                {/* Experiment Mission Banner */}
                <div
                  className={`rounded-2xl p-3.5 sm:p-4 border ${
                    telemetry?.goalMet || labVerified
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                      : 'bg-cyan-500/10 border-cyan-400/30 text-slate-200'
                  }`}
                  data-testid="lab-mission-banner"
                >
                  <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider mb-1">
                    <Target className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                    {telemetry?.goalMet ? 'EXPERIMENT MISSION ACCOMPLISHED!' : 'HANDS-ON LAB MISSION'}
                  </div>
                  <p className="text-xs leading-relaxed">
                    {telemetry?.goalProgressText ?? presetSpec.apparatus}
                  </p>
                </div>

                {/* Live polite status banner for actions / saves */}
                {actionMessage && (
                  <div
                    role="status"
                    aria-live="polite"
                    data-testid="lab-action-feedback"
                    className="rounded-xl px-3 py-2 bg-slate-950/85 border border-cyan-500/30 text-xs text-cyan-200"
                  >
                    {actionMessage}
                  </div>
                )}

                {/* Tactile Controls with programmatically associated labels */}
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300">
                      Apparatus Controls
                    </h3>
                    <button
                      type="button"
                      onClick={handleResetParams}
                      aria-label="Reset apparatus controls"
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-300 hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" /> Reset
                    </button>
                  </div>

                  {presetSpec.controls.map((ctrl) => {
                    const val = params[ctrl.id] ?? ctrl.defaultValue;
                    const inputId = `lab-ctrl-${topic.id}-${ctrl.id}`;
                    const formattedVal = val.toFixed(ctrl.step < 1 ? (ctrl.step < 0.1 ? 2 : 1) : 0);

                    if (ctrl.kind === 'select' && ctrl.choices) {
                      return (
                        <fieldset key={ctrl.id} className="glass-card rounded-2xl p-3.5">
                          <legend className="text-xs font-semibold text-slate-200 mb-2">
                            {ctrl.label}
                          </legend>
                          <div className="grid grid-cols-1 gap-1.5">
                            {ctrl.choices.map((ch) => {
                              const active = Math.round(val) === ch.value;
                              return (
                                <button
                                  key={ch.value}
                                  type="button"
                                  aria-pressed={active}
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
                        </fieldset>
                      );
                    }

                    return (
                      <div key={ctrl.id} className="glass-card rounded-2xl p-3.5">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <label htmlFor={inputId} className="text-xs font-semibold text-slate-200">
                            {ctrl.label}
                          </label>
                          <span className="text-xs font-mono font-bold text-cyan-300">
                            {formattedVal} {ctrl.unit}
                          </span>
                        </div>
                        <input
                          id={inputId}
                          type="range"
                          min={ctrl.min}
                          max={ctrl.max}
                          step={ctrl.step}
                          value={val}
                          aria-valuetext={`${formattedVal} ${ctrl.unit}`.trim()}
                          onChange={(e) => handleParamChange(ctrl.id, parseFloat(e.target.value))}
                          className="lab-slider w-full"
                        />
                        <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-1">
                          <span>
                            {ctrl.min} {ctrl.unit}
                          </span>
                          <span>
                            {ctrl.max} {ctrl.unit}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* B8 Comparative Bubble Potometer Evidence Logger */}
                {topic.id === 'B8' && (
                  <div className="glass-card rounded-2xl p-4 space-y-3 border border-emerald-500/30">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-300">
                        <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                        Potometer Measurements
                      </div>
                      {b8Readings.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearB8Readings}
                          aria-label="Clear potometer readings"
                          className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" /> Clear
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleRecordB8Reading}
                      data-testid="record-b8-reading"
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 text-slate-950 font-bold text-xs cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Droplets className="w-4 h-4" aria-hidden="true" />
                      {b8Readings.length === 0
                        ? 'Record Baseline Reading'
                        : `Record Comparison Reading (#${b8Readings.length + 1})`}
                    </button>

                    {b8Readings.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[11px] font-mono" data-testid="b8-readings-table">
                          <thead>
                            <tr className="text-slate-400 border-b border-slate-800">
                              <th className="py-1.5 pr-2">Trial</th>
                              <th className="py-1.5 pr-2">
                                <span className="inline-flex items-center gap-1">
                                  <Wind className="w-3 h-3" aria-hidden="true" /> m/s
                                </span>
                              </th>
                              <th className="py-1.5 pr-2">RH%</th>
                              <th className="py-1.5 pr-2">°C / cm²</th>
                              <th className="py-1.5 text-emerald-300">Rate (mm³/min)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {b8Readings.map((r) => (
                              <tr key={r.id} className="border-b border-slate-800/60 text-slate-200">
                                <td className="py-1.5 pr-2 font-semibold">{r.label}</td>
                                <td className="py-1.5 pr-2">{r.airflowMs.toFixed(1)}</td>
                                <td className="py-1.5 pr-2">{r.humidityPct}%</td>
                                <td className="py-1.5 pr-2">
                                  {r.temperatureC}° / {r.leafAreaCm2}
                                </td>
                                <td className="py-1.5 text-emerald-300 font-bold">
                                  {r.uptakeRateMm3PerMin.toFixed(1)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Explicit Verified Evidence Summary */}
                    {progress.evidenceByTopic['B8'] && (
                      <div
                        data-testid="b8-evidence-record"
                        className="rounded-xl p-3 bg-emerald-500/12 border border-emerald-400/35 text-[11px] text-emerald-100 space-y-1"
                      >
                        <div className="font-mono text-[10px] uppercase text-emerald-300">
                          EXPLICIT B8 COMPLETION RECORD
                        </div>
                        <div>
                          Factor tested:{' '}
                          <span className="font-semibold text-white">
                            {progress.evidenceByTopic['B8'].variedFactor}
                          </span>{' '}
                          · Uptake {progress.evidenceByTopic['B8'].direction} by{' '}
                          <span className="font-mono font-bold text-emerald-300">
                            {progress.evidenceByTopic['B8'].deltaRateMm3PerMin > 0 ? '+' : ''}
                            {progress.evidenceByTopic['B8'].deltaRateMm3PerMin.toFixed(1)} mm³/min
                          </span>
                        </div>
                        <div className="text-slate-300">
                          Controlled: {progress.evidenceByTopic['B8'].controlledSummary}
                        </div>
                      </div>
                    )}
                  </div>
                )}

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
                {labVerified && !topicMastered && (
                  <button
                    type="button"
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

                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-violet-300 mb-2 flex items-center gap-1.5">
                    <Network className="w-3.5 h-3.5" aria-hidden="true" /> INTERCONNECTED CONCEPTS
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {topic.connectedTopicIds.map((cid) => {
                      const ct = TOPIC_MAP[cid];
                      if (!ct) return null;
                      const cm = DISCIPLINE_META[ct.discipline];
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => openLabForTopic(cid)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer hover:brightness-125 transition-all ${cm.badgeClass}`}
                        >
                          {ct.id}: {ct.shortTitle}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => openNexusForTopic(topic.id)}
                    className="mt-3 w-full py-2.5 rounded-xl bg-violet-500/20 hover:bg-violet-500/35 border border-violet-400/40 text-violet-200 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Network className="w-4 h-4" aria-hidden="true" /> Explore in 3D Synergy Nexus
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
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> MASTERED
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
                          type="button"
                          disabled={quizSubmitted}
                          aria-pressed={chosen}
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
                    type="button"
                    disabled={selectedChoice === null}
                    onClick={handleQuizSubmit}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    Submit IGCSE Answer
                  </button>
                ) : (
                  <div
                    role="status"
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
                        type="button"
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
