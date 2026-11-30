import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Compass, FlaskConical, Navigation, Sparkles } from 'lucide-react';
import { IslandWorldEngine } from '../engine/IslandWorld';
import { DISTRICTS, DISTRICT_MAP } from '../data/districts';
import { QUEST_MAP } from '../data/quests';
import { useGame } from '../state/gameStore';
import { DistrictId } from '../types/curriculum';
import { soundEngine } from '../audio/soundEngine';

export const IslandViewport: React.FC = () => {
  const {
    progress,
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
  } = useGame();

  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<IslandWorldEngine | null>(null);
  const [nearbyDistrictId, setNearbyDistrictId] = useState<DistrictId | null>(null);

  // Mount persistent 3D Solara Isle world once
  useEffect(() => {
    if (!hostRef.current) return;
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

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [setSelectedDistrictId, visitDistrict]);

  // Switch between Title cinematic orbit and interactive play
  useEffect(() => {
    engineRef.current?.setCinematicMode(!progress.started);
  }, [progress.started]);

  // Sync live world visual upgrades (turbines, beacons, Synergy arcs)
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

  const activeQuest = QUEST_MAP[progress.activeQuestId];
  const nextStage = activeQuest?.stages.find(
    (s) =>
      !progress.completedLabTopicIds.includes(s.topicId) &&
      !progress.masteredTopicIds.includes(s.topicId)
  ) ?? activeQuest?.stages[0];

  const nearbyDistrict = nearbyDistrictId ? DISTRICT_MAP[nearbyDistrictId] : null;

  return (
    <div className="fixed inset-0 bg-slate-950">
      {/* Live 3D WebGL Canvas */}
      <div ref={hostRef} className="w-full h-full" />

      {/* In-World HUD Overlays (only visible while playing on Solara Isle) */}
      {progress.started && viewMode === 'island' && (
        <>
          {/* Bottom-Left: Active Real-Life Crisis Quest Card */}
          {activeQuest && nextStage && (
            <div className="fixed bottom-4 left-4 z-20 w-[340px] max-w-[calc(100vw-32px)] glass-panel rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" /> ACTIVE CRISIS QUEST
                </span>
                <button
                  onClick={() => setViewMode('quests')}
                  className="text-[10px] font-mono text-slate-400 hover:text-white cursor-pointer"
                >
                  All 12 →
                </button>
              </div>
              <div className="text-sm font-bold text-white leading-snug">{activeQuest.title}</div>
              <p className="text-[11px] text-slate-300 mt-1 line-clamp-2">{nextStage.narrative}</p>

              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => openLabForTopic(nextStage.topicId)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 text-slate-950 text-xs font-bold cursor-pointer shadow-lg shadow-cyan-500/20"
                >
                  <FlaskConical className="w-3.5 h-3.5" /> {nextStage.actionLabel} ({nextStage.topicId})
                </button>
                <button
                  onClick={() => warpToDistrict(activeQuest.districtId)}
                  className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                  title="Travel to Quest District"
                >
                  <Navigation className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Bottom-Center: Proximity Interactive Prompt */}
          {nearbyDistrict && (
            <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-20 pointer-events-auto">
              <button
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
                    onClick={() => warpToDistrict(d.id)}
                    className="group flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-slate-800/80 text-xs font-medium text-slate-200 transition-all cursor-pointer"
                    title={d.name}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: resolved ? '#34d399' : d.accentColor }}
                    />
                    <span className="hidden xl:inline">{d.name.split(' ')[0]}</span>
                    <span className="xl:hidden">{d.id.slice(0, 3).toUpperCase()}</span>
                    {resolved && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Achievement / XP Toast Stack */}
      <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="glass-panel rounded-2xl px-4 py-2.5 flex items-center gap-3 border border-emerald-400/40 shadow-2xl"
          >
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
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
