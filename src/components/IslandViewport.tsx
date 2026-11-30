import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Compass, FlaskConical, MapPin, Navigation, Sparkles } from 'lucide-react';
import { IslandWorldEngine } from '../engine/IslandWorld';
import { isWebGLAvailable } from '../engine/webglSupport';
import { DISTRICTS, DISTRICT_MAP } from '../data/districts';
import { QUEST_MAP } from '../data/quests';
import { useGame } from '../state/gameStore';
import { DistrictId } from '../types/curriculum';
import { soundEngine } from '../audio/soundEngine';

export const IslandViewport: React.FC = () => {
  const {
    progress,
    getTopicStatus,
    viewMode,
    setSelectedDistrictId,
    warpTargetDistrictId,
    clearWarpTarget,
    warpToDistrict,
    visitDistrict,
    openLabForTopic,
    setViewMode,
    islandSustainability,
    isDistrictResolved,
    toasts,
    lastClosedLabTopicId,
  } = useGame();

  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<IslandWorldEngine | null>(null);
  const activeStageBtnRef = useRef<HTMLButtonElement | null>(null);
  const [nearbyDistrictId, setNearbyDistrictId] = useState<DistrictId | null>(null);
  const [webglReady, setWebglReady] = useState<boolean>(() => isWebGLAvailable());

  // Mount persistent 3D Solara Isle world once, falling back cleanly if WebGL is unavailable
  useEffect(() => {
    if (!hostRef.current) return;
    if (!isWebGLAvailable()) {
      setWebglReady(false);
      return;
    }

    try {
      const engine = new IslandWorldEngine(hostRef.current, {
        onSelectDistrict: (id) => {
          soundEngine.playClick();
          visitDistrict(id);
          setSelectedDistrictId(id);
        },
        onProximityChange: (id) => {
          setNearbyDistrictId(id);
        },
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
  }, [setSelectedDistrictId, visitDistrict]);

  // Switch between Title cinematic orbit and interactive play
  useEffect(() => {
    engineRef.current?.setCinematicMode(!progress.started);
  }, [progress.started]);

  // Sync live world visual upgrades
  useEffect(() => {
    const resolved = DISTRICTS.filter((d) => isDistrictResolved(d.id)).map((d) => d.id);
    engineRef.current?.updateWorldProgress(islandSustainability, resolved);
  }, [islandSustainability, isDistrictResolved]);

  // Handle district camera/avatar warp commands
  useEffect(() => {
    if (warpTargetDistrictId && engineRef.current) {
      engineRef.current.focusDistrict(warpTargetDistrictId);
      clearWarpTarget();
    }
  }, [warpTargetDistrictId, clearWarpTarget]);

  // Restore focus predictably when returning from a Lab directly to Island view
  useEffect(() => {
    if (viewMode === 'island' && progress.started && lastClosedLabTopicId) {
      requestAnimationFrame(() => {
        activeStageBtnRef.current?.focus();
      });
    }
  }, [viewMode, progress.started, lastClosedLabTopicId]);

  const activeQuest = QUEST_MAP[progress.activeQuestId];
  const isStageSatisfied = (topicId: string) => {
    if (topicId === 'B8') return getTopicStatus('B8') === 'verified';
    return (
      getTopicStatus(topicId) === 'verified' ||
      progress.masteredTopicIds.includes(topicId)
    );
  };

  const nextStage =
    activeQuest?.stages.find((s) => !isStageSatisfied(s.topicId)) ?? activeQuest?.stages[0];

  const nearbyDistrict = nearbyDistrictId ? DISTRICT_MAP[nearbyDistrictId] : null;

  return (
    <div className="fixed inset-0 bg-slate-950">
      {/* Live 3D WebGL Canvas OR Accessible 2D Coastal Eco-Map Fallback */}
      {webglReady ? (
        <div ref={hostRef} className="w-full h-full" />
      ) : (
        <div
          data-testid="island-2d-fallback"
          className="w-full h-full overflow-y-auto pt-32 sm:pt-24 pb-44 px-4 sm:px-8 bg-gradient-to-b from-slate-950 via-slate-900 to-cyan-950/60"
        >
          <div className="max-w-5xl mx-auto space-y-4">
            <div className="glass-card rounded-2xl p-4 border border-cyan-500/30">
              <div className="text-xs font-mono uppercase tracking-wider text-cyan-300">
                SOLARA ISLE — ACCESSIBLE 2D EXPEDITION MAP (WEBGL DISABLED)
              </div>
              <p className="text-xs text-slate-300 mt-1">
                WebGL 3D rendering is unavailable on this device. All 6 districts, 12 real-life crisis quests, interactive scientific experiments (including B6 Photosynthesis and B8 Bubble Potometer), live charts, and progress tracking remain fully playable.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {DISTRICTS.map((d) => {
                const resolved = isDistrictResolved(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      visitDistrict(d.id);
                      setSelectedDistrictId(d.id);
                    }}
                    className="text-left glass-card rounded-2xl p-4 border border-slate-800 hover:border-cyan-400/50 transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-300">
                        <MapPin className="w-3.5 h-3.5" style={{ color: d.accentColor }} aria-hidden="true" />
                        {d.primaryDiscipline.toUpperCase()}
                      </span>
                      {resolved && (
                        <span className="text-[10px] font-mono text-emerald-400">STABILIZED</span>
                      )}
                    </div>
                    <div className="text-sm font-bold text-white">{d.name}</div>
                    <div className="text-xs text-slate-400 mt-1">
                      {resolved ? d.resolvedHeadline : d.crisisHeadline}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* In-World HUD Overlays (only visible while playing on Solara Isle) */}
      {progress.started && viewMode === 'island' && (
        <>
          {/* Bottom-Left: Active Real-Life Crisis Quest Card */}
          {activeQuest && nextStage && (
            <section
              aria-label="Active Crisis Quest"
              className="fixed bottom-3 left-3 right-3 sm:right-auto sm:bottom-4 sm:left-4 z-20 sm:w-[355px] glass-panel rounded-2xl p-3.5 sm:p-4"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" /> ACTIVE CRISIS QUEST
                </span>
                <button
                  type="button"
                  onClick={() => setViewMode('quests')}
                  className="text-[11px] font-mono text-slate-300 hover:text-white cursor-pointer"
                >
                  All 12 →
                </button>
              </div>
              <div className="text-sm font-bold text-white leading-snug">{activeQuest.title}</div>
              <p className="text-[11px] text-slate-300 mt-1 line-clamp-2">{nextStage.narrative}</p>

              {/* Quick stage pills for active quest (enables 1-click access to B3, B6, or B8 right from the BioDome quest card) */}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {activeQuest.stages.map((st) => {
                  const done = isStageSatisfied(st.topicId);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => openLabForTopic(st.topicId, 'island')}
                      aria-label={`Open ${st.topicId} ${st.title}`}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-mono border cursor-pointer transition-all ${
                        done
                          ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                          : st.topicId === nextStage.topicId
                            ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                            : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {done ? '✓ ' : ''}
                      {st.topicId}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  ref={activeStageBtnRef}
                  type="button"
                  onClick={() => openLabForTopic(nextStage.topicId, 'island')}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 text-slate-950 text-xs font-bold cursor-pointer shadow-lg shadow-cyan-500/20"
                >
                  <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {nextStage.actionLabel} ({nextStage.topicId})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => warpToDistrict(activeQuest.districtId)}
                  aria-label="Inspect quest district"
                  className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                  title="Travel to Quest District"
                >
                  <Navigation className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </section>
          )}

          {/* Bottom-Center: Proximity Interactive Prompt */}
          {nearbyDistrict && webglReady && (
            <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-20 pointer-events-auto">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedDistrictId(nearbyDistrict.id);
                }}
                className="glass-panel rounded-full px-5 py-2.5 flex items-center gap-2.5 border border-cyan-400/50 hover:scale-105 transition-transform cursor-pointer animate-pulse-ring"
              >
                <span className="px-2 py-0.5 rounded-md bg-cyan-400 text-slate-950 font-mono text-xs font-bold">
                  E
                </span>
                <span className="text-xs font-semibold text-white">
                  Inspect {nearbyDistrict.name}
                </span>
              </button>
            </div>
          )}

          {/* Bottom-Right: 6-District Quick-Travel Dock */}
          <div className="fixed bottom-4 right-4 z-20 hidden md:flex flex-col items-end gap-2">
            <div className="text-[10px] font-mono text-slate-300/80 bg-slate-950/60 px-2.5 py-1 rounded-full backdrop-blur">
              WASD Walk · Drag Orbit · Click Beacon or Quick-Travel
            </div>
            <div className="glass-panel rounded-2xl p-1.5 flex items-center gap-1">
              {DISTRICTS.map((d) => {
                const resolved = isDistrictResolved(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => warpToDistrict(d.id)}
                    aria-label={`Travel to ${d.name}`}
                    className="group flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-slate-800/80 text-xs font-medium text-slate-200 transition-all cursor-pointer"
                    title={d.name}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: resolved ? '#34d399' : d.accentColor }}
                    />
                    <span className="hidden xl:inline">{d.name.split(' ')[0]}</span>
                    <span className="xl:hidden">{d.id.slice(0, 3).toUpperCase()}</span>
                    {resolved && <CheckCircle2 className="w-3 h-3 text-emerald-400" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Achievement / XP Toast Stack */}
      <div className="fixed top-24 sm:top-20 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="glass-panel rounded-2xl px-4 py-2.5 flex items-center gap-3 border border-emerald-400/40 shadow-2xl"
          >
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-xs font-bold text-white">{t.title}</div>
              <div className="text-[11px] text-slate-300">{t.subtitle}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
