import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { DistrictId, GameViewMode, PlayerProgress } from '../types/curriculum';
import { ALL_TOPICS } from '../data/curriculum';
import { QUESTS } from '../data/quests';
import { SYNERGY_BRIDGES } from '../data/synergies';
import { soundEngine } from '../audio/soundEngine';

const STORAGE_KEY = 'solara-isle-igcse-v1';

const DEFAULT_PROGRESS: PlayerProgress = {
  started: false,
  xp: 0,
  completedLabTopicIds: [],
  masteredTopicIds: [],
  forgedSynergyIds: [],
  completedQuestIds: [],
  activeQuestId: 'q1',
  visitedDistrictIds: ['biodome'],
  soundEnabled: true,
  showExtendedOnly: false,
};

export interface ToastNotification {
  id: number;
  title: string;
  subtitle: string;
  accent: 'emerald' | 'amber' | 'cyan' | 'violet';
}

interface GameContextValue {
  progress: PlayerProgress;
  viewMode: GameViewMode;
  setViewMode: (mode: GameViewMode) => void;
  activeLabTopicId: string | null;
  openLabForTopic: (topicId: string) => void;
  closeLab: () => void;
  selectedDistrictId: DistrictId | null;
  setSelectedDistrictId: (id: DistrictId | null) => void;
  warpTargetDistrictId: DistrictId | null;
  warpToDistrict: (id: DistrictId) => void;
  clearWarpTarget: () => void;
  focusedSynergyTopicId: string | null;
  openNexusForTopic: (topicId?: string) => void;
  startGame: () => void;
  setActiveQuest: (questId: string) => void;
  completeLabExperiment: (topicId: string) => void;
  masterTopic: (topicId: string) => void;
  forgeSynergy: (synergyId: string, xpReward: number) => void;
  visitDistrict: (districtId: DistrictId) => void;
  toggleSound: () => void;
  resetProgress: () => void;
  islandSustainability: number; // 0..100
  isDistrictResolved: (districtId: DistrictId) => boolean;
  toasts: ToastNotification[];
}

const GameContext = createContext<GameContextValue | null>(null);

function loadSavedProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return { ...DEFAULT_PROGRESS, ...parsed };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [progress, setProgress] = useState<PlayerProgress>(loadSavedProgress);
  const [viewMode, setViewModeState] = useState<GameViewMode>('island');
  const [activeLabTopicId, setActiveLabTopicId] = useState<string | null>(null);
  const [selectedDistrictId, setSelectedDistrictId] = useState<DistrictId | null>(null);
  const [warpTargetDistrictId, setWarpTargetDistrictId] = useState<DistrictId | null>(null);
  const [focusedSynergyTopicId, setFocusedSynergyTopicId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  const pushToast = useCallback(
    (title: string, subtitle: string, accent: ToastNotification['accent'] = 'cyan') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-2), { id, title, subtitle, accent }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage quota
    }
    soundEngine.setEnabled(progress.soundEnabled);
  }, [progress]);

  // Auto-evaluate completed quests whenever labs/masteries update
  useEffect(() => {
    const newlyCompleted: string[] = [];
    for (const quest of QUESTS) {
      if (progress.completedQuestIds.includes(quest.id)) continue;
      const allStagesDone = quest.stages.every(
        (s) =>
          progress.completedLabTopicIds.includes(s.topicId) ||
          progress.masteredTopicIds.includes(s.topicId)
      );
      if (allStagesDone) {
        newlyCompleted.push(quest.id);
      }
    }
    if (newlyCompleted.length > 0) {
      const bonusXp = newlyCompleted.reduce((acc, qid) => {
        const q = QUESTS.find((x) => x.id === qid);
        return acc + (q ? q.xpReward : 0);
      }, 0);
      setProgress((prev) => {
        const completedQuestIds = Array.from(new Set([...prev.completedQuestIds, ...newlyCompleted]));
        const nextOpen = QUESTS.find((q) => !completedQuestIds.includes(q.id));
        return {
          ...prev,
          xp: prev.xp + bonusXp,
          completedQuestIds,
          activeQuestId: nextOpen ? nextOpen.id : prev.activeQuestId,
        };
      });
      const firstQ = QUESTS.find((x) => x.id === newlyCompleted[0]);
      soundEngine.playSynergyForge();
      if (firstQ) {
        pushToast(
          `Crisis Resolved: ${firstQ.title}`,
          `+${firstQ.xpReward} XP • Solara Isle Sustainability Rising!`,
          'emerald'
        );
      }
    }
  }, [progress.completedLabTopicIds, progress.masteredTopicIds, progress.completedQuestIds, pushToast]);

  const setViewMode = useCallback((mode: GameViewMode) => {
    soundEngine.playClick();
    setViewModeState(mode);
    if (mode !== 'lab') {
      setActiveLabTopicId(null);
    }
  }, []);

  const startGame = useCallback(() => {
    soundEngine.startAmbient();
    soundEngine.playSuccess();
    setProgress((prev) => ({ ...prev, started: true }));
    pushToast(
      'Welcome to Solara Isle',
      'Explore districts with WASD or click beacons to run 3D IGCSE experiments!',
      'cyan'
    );
  }, [pushToast]);

  const openLabForTopic = useCallback((topicId: string) => {
    soundEngine.playWarp();
    setActiveLabTopicId(topicId);
    setViewModeState('lab');
  }, []);

  const closeLab = useCallback(() => {
    soundEngine.playClick();
    setActiveLabTopicId(null);
    setViewModeState('island');
  }, []);

  const warpToDistrict = useCallback((id: DistrictId) => {
    soundEngine.playWarp();
    setViewModeState('island');
    setActiveLabTopicId(null);
    setWarpTargetDistrictId(id);
    setSelectedDistrictId(id);
    setProgress((prev) => ({
      ...prev,
      visitedDistrictIds: prev.visitedDistrictIds.includes(id)
        ? prev.visitedDistrictIds
        : [...prev.visitedDistrictIds, id],
    }));
  }, []);

  const clearWarpTarget = useCallback(() => {
    setWarpTargetDistrictId(null);
  }, []);

  const openNexusForTopic = useCallback((topicId?: string) => {
    soundEngine.playClick();
    setFocusedSynergyTopicId(topicId ?? null);
    setViewModeState('nexus');
  }, []);

  const setActiveQuest = useCallback((questId: string) => {
    soundEngine.playClick();
    setProgress((prev) => ({ ...prev, activeQuestId: questId }));
  }, []);

  const completeLabExperiment = useCallback(
    (topicId: string) => {
      setProgress((prev) => {
        if (prev.completedLabTopicIds.includes(topicId)) return prev;
        return {
          ...prev,
          xp: prev.xp + 120,
          completedLabTopicIds: [...prev.completedLabTopicIds, topicId],
        };
      });
      soundEngine.playSuccess();
      pushToast(`3D Experiment Complete (${topicId})`, '+120 XP • Concept telemetry logged!', 'emerald');
    },
    [pushToast]
  );

  const masterTopic = useCallback(
    (topicId: string) => {
      setProgress((prev) => {
        if (prev.masteredTopicIds.includes(topicId)) return prev;
        return {
          ...prev,
          xp: prev.xp + 100,
          masteredTopicIds: [...prev.masteredTopicIds, topicId],
        };
      });
      soundEngine.playSuccess();
      pushToast(`IGCSE Objective Mastered (${topicId})`, '+100 XP • Ready to forge Synergy Bridges!', 'cyan');
    },
    [pushToast]
  );

  const forgeSynergy = useCallback(
    (synergyId: string, xpReward: number) => {
      setProgress((prev) => {
        if (prev.forgedSynergyIds.includes(synergyId)) return prev;
        return {
          ...prev,
          xp: prev.xp + xpReward,
          forgedSynergyIds: [...prev.forgedSynergyIds, synergyId],
        };
      });
      soundEngine.playSynergyForge();
      pushToast('Synergy Bridge Forged!', `+${xpReward} XP • Cross-disciplinary link activated`, 'violet');
    },
    [pushToast]
  );

  const visitDistrict = useCallback((districtId: DistrictId) => {
    setProgress((prev) => {
      if (prev.visitedDistrictIds.includes(districtId)) return prev;
      return {
        ...prev,
        xp: prev.xp + 30,
        visitedDistrictIds: [...prev.visitedDistrictIds, districtId],
      };
    });
  }, []);

  const toggleSound = useCallback(() => {
    setProgress((prev) => {
      const next = !prev.soundEnabled;
      soundEngine.setEnabled(next);
      if (next) soundEngine.startAmbient();
      return { ...prev, soundEnabled: next };
    });
  }, []);

  const resetProgress = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setProgress({ ...DEFAULT_PROGRESS, started: true });
    pushToast('Progress Reset', 'Starting a fresh Solara Isle Odyssey.', 'amber');
  }, [pushToast]);

  const islandSustainability = useMemo(() => {
    const labRatio = progress.completedLabTopicIds.length / ALL_TOPICS.length;
    const masteryRatio = progress.masteredTopicIds.length / ALL_TOPICS.length;
    const synergyRatio = progress.forgedSynergyIds.length / SYNERGY_BRIDGES.length;
    const score = Math.round((labRatio * 0.45 + masteryRatio * 0.35 + synergyRatio * 0.2) * 100);
    return Math.min(100, Math.max(0, score));
  }, [progress]);

  const isDistrictResolved = useCallback(
    (districtId: DistrictId) => {
      const districtQuests = QUESTS.filter((q) => q.districtId === districtId);
      if (districtQuests.length === 0) return false;
      return districtQuests.some((q) => progress.completedQuestIds.includes(q.id));
    },
    [progress.completedQuestIds]
  );

  const value: GameContextValue = {
    progress,
    viewMode,
    setViewMode,
    activeLabTopicId,
    openLabForTopic,
    closeLab,
    selectedDistrictId,
    setSelectedDistrictId,
    warpTargetDistrictId,
    warpToDistrict,
    clearWarpTarget,
    focusedSynergyTopicId,
    openNexusForTopic,
    startGame,
    setActiveQuest,
    completeLabExperiment,
    masterTopic,
    forgeSynergy,
    visitDistrict,
    toggleSound,
    resetProgress,
    islandSustainability,
    isDistrictResolved,
    toasts,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
