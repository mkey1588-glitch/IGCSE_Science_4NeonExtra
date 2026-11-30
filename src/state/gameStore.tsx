import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  B8EvidenceRecord,
  DistrictId,
  GameViewMode,
  PlayerProgress,
  SaveStatus,
  TopicEvidenceStatus,
} from '../types/curriculum';
import { ALL_TOPICS } from '../data/curriculum';
import { QUESTS, QUEST_MAP } from '../data/quests';
import { SYNERGY_BRIDGES } from '../data/synergies';
import { soundEngine } from '../audio/soundEngine';
import {
  ProgressStoreController,
  STORAGE_KEY_V1,
  STORAGE_KEY_V2,
  StoredProgressV2,
  getTopicEvidenceStatus,
  projectToPlayerProgress,
} from './progressStore';

export interface ToastNotification {
  id: number;
  title: string;
  subtitle: string;
  accent: 'emerald' | 'amber' | 'cyan' | 'violet';
}

interface GameContextValue {
  progress: PlayerProgress;
  saveStatus: SaveStatus;
  retrySave: () => boolean;
  getTopicStatus: (topicId: string) => TopicEvidenceStatus;
  viewMode: GameViewMode;
  setViewMode: (mode: GameViewMode) => void;
  activeLabTopicId: string | null;
  openLabForTopic: (topicId: string, returnView?: GameViewMode) => void;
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
  completeLabExperiment: (topicId: string, evidence?: B8EvidenceRecord) => {
    ok: boolean;
    xpAdded: number;
    verifiedLegacyUpgrade: boolean;
    rejectedReason?: string;
  };
  masterTopic: (topicId: string) => void;
  forgeSynergy: (synergyId: string, xpReward: number) => void;
  visitDistrict: (districtId: DistrictId) => void;
  toggleSound: () => void;
  resetProgress: () => void;
  islandSustainability: number;
  isDistrictResolved: (districtId: DistrictId) => boolean;
  toasts: ToastNotification[];
  lastSaveAnnouncement: string;
  lastClosedLabTopicId: string | null;
}

const GameContext = createContext<GameContextValue | null>(null);

function getBrowserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const controllerRef = useRef<ProgressStoreController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new ProgressStoreController(getBrowserStorage());
  }

  const [storedV2, setStoredV2] = useState<StoredProgressV2>(() => controllerRef.current!.getState());
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(() => controllerRef.current!.getSaveStatus());
  const [viewMode, setViewModeState] = useState<GameViewMode>('island');
  const [activeLabTopicId, setActiveLabTopicId] = useState<string | null>(null);
  const [labReturnView, setLabReturnView] = useState<GameViewMode>('island');
  const [lastClosedLabTopicId, setLastClosedLabTopicId] = useState<string | null>(null);
  const [selectedDistrictId, setSelectedDistrictId] = useState<DistrictId | null>(null);
  const [warpTargetDistrictId, setWarpTargetDistrictId] = useState<DistrictId | null>(null);
  const [focusedSynergyTopicId, setFocusedSynergyTopicId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [lastSaveAnnouncement, setLastSaveAnnouncement] = useState<string>('');

  const progress = useMemo(() => projectToPlayerProgress(storedV2), [storedV2]);

  useEffect(() => {
    soundEngine.setEnabled(progress.soundEnabled);
  }, [progress.soundEnabled]);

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

  // Sync live updates across same-origin tabs via StorageEvent
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY_V2 || e.key === STORAGE_KEY_V1 || e.key === null) {
        const synced = controllerRef.current!.syncFromStorage();
        setStoredV2(synced);
        setSaveStatus(controllerRef.current!.getSaveStatus());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const announceNewlyCompletedQuests = useCallback(
    (addedEventIds: string[]) => {
      for (const id of addedEventIds) {
        if (id.startsWith('quest:')) {
          const qid = id.slice('quest:'.length);
          const q = QUEST_MAP[qid];
          if (q) {
            soundEngine.playSynergyForge();
            pushToast(
              `Crisis Resolved: ${q.title}`,
              `+${q.xpReward} XP • Solara Isle Sustainability Rising!`,
              'emerald'
            );
          }
        }
      }
    },
    [pushToast]
  );

  const retrySave = useCallback(() => {
    const res = controllerRef.current!.retrySave();
    setStoredV2(res.state);
    setSaveStatus(res.saveStatus);
    if (res.ok) {
      soundEngine.playSuccess();
      const msg =
        res.flushedCount > 0
          ? `Saved ${res.flushedCount} pending update${res.flushedCount === 1 ? '' : 's'} to browser storage.`
          : 'Progress saved to browser storage.';
      setLastSaveAnnouncement(msg);
      pushToast('Progress Saved', msg, 'emerald');
    } else {
      soundEngine.playError();
      setLastSaveAnnouncement(res.saveStatus.message ?? 'Save retry failed.');
    }
    return res.ok;
  }, [pushToast]);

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
    const res = controllerRef.current!.commit({ type: 'start-game', at: Date.now() });
    setStoredV2(res.state);
    setSaveStatus(res.saveStatus);
    pushToast(
      'Welcome to Solara Isle',
      'Explore districts with WASD or click beacons to run 3D IGCSE experiments!',
      'cyan'
    );
  }, [pushToast]);

  const openLabForTopic = useCallback(
    (topicId: string, returnView?: GameViewMode) => {
      soundEngine.playWarp();
      setLabReturnView(returnView ?? (viewMode === 'lab' ? labReturnView : viewMode));
      setActiveLabTopicId(topicId);
      setViewModeState('lab');
    },
    [viewMode, labReturnView]
  );

  const closeLab = useCallback(() => {
    soundEngine.playClick();
    setLastClosedLabTopicId(activeLabTopicId);
    setActiveLabTopicId(null);
    setViewModeState(labReturnView);
  }, [activeLabTopicId, labReturnView]);

  const warpToDistrict = useCallback((id: DistrictId) => {
    soundEngine.playWarp();
    setViewModeState('island');
    setActiveLabTopicId(null);
    setWarpTargetDistrictId(id);
    setSelectedDistrictId(id);
    const res = controllerRef.current!.commit({
      type: 'visit-district',
      districtId: id,
      awardXp: false,
      at: Date.now(),
    });
    setStoredV2(res.state);
    setSaveStatus(res.saveStatus);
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
    const res = controllerRef.current!.commit({
      type: 'set-active-quest',
      questId,
      at: Date.now(),
    });
    setStoredV2(res.state);
    setSaveStatus(res.saveStatus);
  }, []);

  const completeLabExperiment = useCallback(
    (topicId: string, evidence?: B8EvidenceRecord) => {
      const res = controllerRef.current!.commit({
        type: 'complete-lab',
        topicId,
        evidence,
        at: Date.now(),
      });
      setStoredV2(res.state);
      setSaveStatus(res.saveStatus);

      if (res.rejectedReason) {
        return {
          ok: false,
          xpAdded: 0,
          verifiedLegacyUpgrade: false,
          rejectedReason: res.rejectedReason,
        };
      }

      if (res.xpAdded > 0) {
        soundEngine.playSuccess();
        const savedText = res.ok
          ? `+${res.xpAdded} XP saved • Verified ${topicId} evidence logged.`
          : `+${res.xpAdded} XP earned (save pending retry).`;
        setLastSaveAnnouncement(savedText);
        pushToast(`Experiment Verified (${topicId})`, savedText, 'emerald');
      } else if (res.verifiedLegacyUpgrade) {
        soundEngine.playSuccess();
        const msg = res.ok
          ? `Verified genuine ${topicId} evidence (historical XP retained, +0 XP).`
          : `Verified genuine ${topicId} evidence (save pending retry, +0 XP).`;
        setLastSaveAnnouncement(msg);
        pushToast(`Evidence Verified (${topicId})`, msg, 'cyan');
      } else if (!res.ok) {
        setLastSaveAnnouncement(res.saveStatus.message ?? 'Save pending retry.');
      }

      announceNewlyCompletedQuests(res.addedEventIds);
      return {
        ok: true,
        xpAdded: res.xpAdded,
        verifiedLegacyUpgrade: res.verifiedLegacyUpgrade,
      };
    },
    [pushToast, announceNewlyCompletedQuests]
  );

  const masterTopic = useCallback(
    (topicId: string) => {
      const res = controllerRef.current!.commit({
        type: 'master-topic',
        topicId,
        at: Date.now(),
      });
      setStoredV2(res.state);
      setSaveStatus(res.saveStatus);
      if (res.xpAdded > 0) {
        soundEngine.playSuccess();
        const msg = res.ok
          ? `+100 XP saved • IGCSE Objective ${topicId} mastered.`
          : '+100 XP earned (save pending retry).';
        setLastSaveAnnouncement(msg);
        pushToast(`IGCSE Objective Mastered (${topicId})`, msg, 'cyan');
      }
      announceNewlyCompletedQuests(res.addedEventIds);
    },
    [pushToast, announceNewlyCompletedQuests]
  );

  const forgeSynergy = useCallback(
    (synergyId: string, xpReward: number) => {
      const res = controllerRef.current!.commit({
        type: 'forge-synergy',
        synergyId,
        xpReward,
        at: Date.now(),
      });
      setStoredV2(res.state);
      setSaveStatus(res.saveStatus);
      if (res.xpAdded > 0) {
        soundEngine.playSynergyForge();
        const msg = res.ok
          ? `+${res.xpAdded} XP saved • Cross-disciplinary Synergy Bridge forged.`
          : `+${res.xpAdded} XP earned (save pending retry).`;
        setLastSaveAnnouncement(msg);
        pushToast('Synergy Bridge Forged!', msg, 'violet');
      }
    },
    [pushToast]
  );

  const visitDistrict = useCallback((districtId: DistrictId) => {
    const res = controllerRef.current!.commit({
      type: 'visit-district',
      districtId,
      awardXp: true,
      at: Date.now(),
    });
    setStoredV2(res.state);
    setSaveStatus(res.saveStatus);
  }, []);

  const toggleSound = useCallback(() => {
    const nextSound = !progress.soundEnabled;
    soundEngine.setEnabled(nextSound);
    if (nextSound) soundEngine.startAmbient();
    const res = controllerRef.current!.commit({
      type: 'set-sound',
      enabled: nextSound,
      at: Date.now(),
    });
    setStoredV2(res.state);
    setSaveStatus(res.saveStatus);
    if (res.ok) {
      setLastSaveAnnouncement(nextSound ? 'Audio enabled and saved.' : 'Audio muted and saved.');
    }
  }, [progress.soundEnabled]);

  const resetProgress = useCallback(() => {
    const fresh = controllerRef.current!.reset();
    setStoredV2(fresh);
    setSaveStatus(controllerRef.current!.getSaveStatus());
    setLastSaveAnnouncement('Progress reset.');
    pushToast('Progress Reset', 'Starting a fresh Solara Isle Odyssey.', 'amber');
  }, [pushToast]);

  const getTopicStatus = useCallback(
    (topicId: string) => getTopicEvidenceStatus(storedV2, topicId),
    [storedV2]
  );

  const islandSustainability = useMemo(() => {
    const labRatio = progress.verifiedLabTopicIds.length / ALL_TOPICS.length;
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
    saveStatus,
    retrySave,
    getTopicStatus,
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
    lastSaveAnnouncement,
    lastClosedLabTopicId,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
