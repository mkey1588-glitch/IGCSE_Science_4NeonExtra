import {
  B8EvidenceRecord,
  DistrictId,
  PlayerProgress,
  SaveStatus,
  TopicEvidenceStatus,
} from '../types/curriculum';
import { QUESTS, QUEST_MAP } from '../data/quests';
import { SYNERGY_MAP } from '../data/synergies';
import { evaluateB8Evidence } from '../models/biodomeModels';

export const STORAGE_KEY_V1 = 'solara-isle-igcse-v1';
export const STORAGE_KEY_V2 = 'solara-isle-igcse-v2';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface RewardEvent {
  id: string;
  kind: 'lab' | 'mastery' | 'synergy' | 'quest' | 'district' | 'legacy-xp';
  targetId: string;
  xp: number;
  recordedAt: string;
  source: 'verified' | 'historical-v1';
  evidence?: B8EvidenceRecord;
}

export interface PreferenceField<T> {
  value: T;
  updatedAt: number;
}

export interface StoredProgressV2 {
  schemaVersion: 2;
  events: Record<string, RewardEvent>;
  evidenceByTopic: Record<string, B8EvidenceRecord>;
  prefs: {
    started: PreferenceField<boolean>;
    soundEnabled: PreferenceField<boolean>;
    activeQuestId: PreferenceField<string>;
    showExtendedOnly: PreferenceField<boolean>;
  };
  legacyMetadata?: {
    migratedFromV1At: string;
    legacyUnverifiedLabIds: string[];
    legacyCompletedQuestIds: string[];
  };
}

export type ProgressMutation =
  | { type: 'start-game'; at: number }
  | { type: 'set-sound'; enabled: boolean; at: number }
  | { type: 'set-active-quest'; questId: string; at: number }
  | { type: 'complete-lab'; topicId: string; evidence?: B8EvidenceRecord; at: number }
  | { type: 'master-topic'; topicId: string; at: number }
  | { type: 'forge-synergy'; synergyId: string; xpReward: number; at: number }
  | { type: 'visit-district'; districtId: DistrictId; awardXp: boolean; at: number };

interface LegacyProgressV1 {
  started?: boolean;
  xp?: number;
  completedLabTopicIds?: string[];
  masteredTopicIds?: string[];
  forgedSynergyIds?: string[];
  completedQuestIds?: string[];
  activeQuestId?: string;
  visitedDistrictIds?: DistrictId[];
  soundEnabled?: boolean;
  showExtendedOnly?: boolean;
}

export function createEmptyStoredV2(nowMs = 0): StoredProgressV2 {
  return {
    schemaVersion: 2,
    events: {},
    evidenceByTopic: {},
    prefs: {
      started: { value: false, updatedAt: nowMs },
      soundEnabled: { value: true, updatedAt: nowMs },
      activeQuestId: { value: 'q1', updatedAt: nowMs },
      showExtendedOnly: { value: false, updatedAt: nowMs },
    },
  };
}

function cloneV2(s: StoredProgressV2): StoredProgressV2 {
  return JSON.parse(JSON.stringify(s)) as StoredProgressV2;
}

function isValidB8Evidence(evidence?: B8EvidenceRecord): evidence is B8EvidenceRecord {
  if (!evidence || evidence.kind !== 'b8-potometer-v1') return false;
  const check = evaluateB8Evidence([evidence.baseline, evidence.comparison], evidence.verifiedAt);
  return check.valid;
}

/**
 * Migrate a legacy v1 snapshot into the v2 event-sourced ledger while:
 * - Preserving exact historical XP and quest state
 * - Treating legacy B8 (which lacked potometer evidence) as historical credit requiring fresh potometer verification
 */
export function migrateV1ToV2(v1: LegacyProgressV1, nowMs = Date.now()): StoredProgressV2 {
  const nowIso = new Date(nowMs).toISOString();
  const state = createEmptyStoredV2(nowMs);
  state.prefs.started = { value: Boolean(v1.started), updatedAt: nowMs };
  state.prefs.soundEnabled = {
    value: typeof v1.soundEnabled === 'boolean' ? v1.soundEnabled : true,
    updatedAt: nowMs,
  };
  state.prefs.activeQuestId = {
    value: typeof v1.activeQuestId === 'string' && v1.activeQuestId ? v1.activeQuestId : 'q1',
    updatedAt: nowMs,
  };
  state.prefs.showExtendedOnly = {
    value: Boolean(v1.showExtendedOnly),
    updatedAt: nowMs,
  };

  const legacyUnverifiedLabIds: string[] = [];
  const legacyCompletedQuestIds: string[] = [];

  for (const tid of Array.from(new Set(v1.completedLabTopicIds ?? []))) {
    const isLegacyB8 = tid === 'B8';
    if (isLegacyB8) {
      legacyUnverifiedLabIds.push('B8');
    }
    state.events[`lab:${tid}`] = {
      id: `lab:${tid}`,
      kind: 'lab',
      targetId: tid,
      xp: 120,
      recordedAt: nowIso,
      source: isLegacyB8 ? 'historical-v1' : 'verified',
    };
  }

  for (const tid of Array.from(new Set(v1.masteredTopicIds ?? []))) {
    state.events[`mastery:${tid}`] = {
      id: `mastery:${tid}`,
      kind: 'mastery',
      targetId: tid,
      xp: 100,
      recordedAt: nowIso,
      source: 'verified',
    };
  }

  for (const sid of Array.from(new Set(v1.forgedSynergyIds ?? []))) {
    const syn = SYNERGY_MAP[sid];
    state.events[`synergy:${sid}`] = {
      id: `synergy:${sid}`,
      kind: 'synergy',
      targetId: sid,
      xp: syn ? syn.xpReward : 120,
      recordedAt: nowIso,
      source: 'verified',
    };
  }

  for (const qid of Array.from(new Set(v1.completedQuestIds ?? []))) {
    const q = QUEST_MAP[qid];
    legacyCompletedQuestIds.push(qid);
    state.events[`quest:${qid}`] = {
      id: `quest:${qid}`,
      kind: 'quest',
      targetId: qid,
      xp: q ? q.xpReward : 400,
      recordedAt: nowIso,
      source: 'historical-v1',
    };
  }

  for (const did of Array.from(new Set(v1.visitedDistrictIds ?? []))) {
    if (did === 'biodome') continue;
    state.events[`district:${did}`] = {
      id: `district:${did}`,
      kind: 'district',
      targetId: did,
      xp: 30,
      recordedAt: nowIso,
      source: 'historical-v1',
    };
  }

  // Reconcile total XP exactly to legacy v1.xp so historical earned XP is preserved without loss or inflation
  if (typeof v1.xp === 'number' && Number.isFinite(v1.xp) && v1.xp >= 0) {
    const computedXp = Object.values(state.events).reduce((acc, e) => acc + e.xp, 0);
    const diff = v1.xp - computedXp;
    if (diff !== 0) {
      state.events['legacy-xp:v1'] = {
        id: 'legacy-xp:v1',
        kind: 'legacy-xp',
        targetId: 'v1',
        xp: diff,
        recordedAt: nowIso,
        source: 'historical-v1',
      };
    }
  }

  state.legacyMetadata = {
    migratedFromV1At: nowIso,
    legacyUnverifiedLabIds,
    legacyCompletedQuestIds,
  };

  return state;
}

/**
 * Commutative, associative, idempotent CRDT merge of two StoredProgressV2 snapshots.
 */
export function mergeStoredV2(a: StoredProgressV2, b: StoredProgressV2): StoredProgressV2 {
  const merged = createEmptyStoredV2(0);

  // 1. Merge evidenceByTopic (prefer latest verifiedAt)
  const allEvidenceTopics = new Set([
    ...Object.keys(a.evidenceByTopic),
    ...Object.keys(b.evidenceByTopic),
  ]);
  for (const tid of allEvidenceTopics) {
    const ea = a.evidenceByTopic[tid];
    const eb = b.evidenceByTopic[tid];
    if (ea && eb) {
      merged.evidenceByTopic[tid] = eb.verifiedAt >= ea.verifiedAt ? eb : ea;
    } else if (ea || eb) {
      merged.evidenceByTopic[tid] = (ea ?? eb)!;
    }
  }

  // 2. Merge reward events by deterministic idempotency key (never double-counts XP!)
  const allEventIds = new Set([...Object.keys(a.events), ...Object.keys(b.events)]);
  for (const id of allEventIds) {
    const ea = a.events[id];
    const eb = b.events[id];
    if (ea && eb) {
      // Upgrade historical-v1 -> verified if either side has verified evidence, preserving canonical single XP
      const preferB =
        (eb.source === 'verified' && ea.source !== 'verified') ||
        (eb.source === ea.source && Boolean(eb.evidence) && !ea.evidence) ||
        (eb.source === ea.source && eb.recordedAt >= ea.recordedAt);
      const chosen = preferB ? { ...eb } : { ...ea };
      chosen.evidence = eb.evidence ?? ea.evidence;
      if (chosen.kind === 'lab' && merged.evidenceByTopic[chosen.targetId]) {
        chosen.source = 'verified';
        chosen.evidence = merged.evidenceByTopic[chosen.targetId];
      }
      merged.events[id] = chosen;
    } else if (ea || eb) {
      const only = { ...(ea ?? eb)! };
      if (only.kind === 'lab' && merged.evidenceByTopic[only.targetId]) {
        only.source = 'verified';
        only.evidence = merged.evidenceByTopic[only.targetId];
      }
      merged.events[id] = only;
    }
  }

  // 3. Per-field LWW register merge for preferences
  const pickPref = <T,>(pa: PreferenceField<T>, pb: PreferenceField<T>): PreferenceField<T> =>
    pb.updatedAt >= pa.updatedAt ? { ...pb } : { ...pa };

  merged.prefs = {
    started:
      a.prefs.started.value || b.prefs.started.value
        ? {
            value:
              a.prefs.started.updatedAt === b.prefs.started.updatedAt
                ? true
                : pickPref(a.prefs.started, b.prefs.started).value,
            updatedAt: Math.max(a.prefs.started.updatedAt, b.prefs.started.updatedAt),
          }
        : pickPref(a.prefs.started, b.prefs.started),
    soundEnabled: pickPref(a.prefs.soundEnabled, b.prefs.soundEnabled),
    activeQuestId: pickPref(a.prefs.activeQuestId, b.prefs.activeQuestId),
    showExtendedOnly: pickPref(a.prefs.showExtendedOnly, b.prefs.showExtendedOnly),
  };

  // 4. Preserve legacy metadata while clearing any topic that now has verified evidence
  if (a.legacyMetadata || b.legacyMetadata) {
    const unverifiedSet = new Set([
      ...(a.legacyMetadata?.legacyUnverifiedLabIds ?? []),
      ...(b.legacyMetadata?.legacyUnverifiedLabIds ?? []),
    ]);
    for (const tid of Object.keys(merged.evidenceByTopic)) {
      unverifiedSet.delete(tid);
    }
    for (const ev of Object.values(merged.events)) {
      if (ev.kind === 'lab' && ev.source === 'verified') {
        unverifiedSet.delete(ev.targetId);
      }
    }
    const legacyQuests = Array.from(
      new Set([
        ...(a.legacyMetadata?.legacyCompletedQuestIds ?? []),
        ...(b.legacyMetadata?.legacyCompletedQuestIds ?? []),
      ])
    );
    merged.legacyMetadata = {
      migratedFromV1At:
        a.legacyMetadata?.migratedFromV1At ?? b.legacyMetadata?.migratedFromV1At ?? new Date().toISOString(),
      legacyUnverifiedLabIds: Array.from(unverifiedSet),
      legacyCompletedQuestIds: legacyQuests,
    };
  }

  return reconcileQuests(merged);
}

/**
 * Evaluate quest completions from verified stage evidence.
 * B8 requires verified potometer evidence (never auto-completes from unverifiable legacy v1 B8 credit).
 */
export function reconcileQuests(input: StoredProgressV2): StoredProgressV2 {
  const state = cloneV2(input);
  const nowIso = new Date().toISOString();

  for (const quest of QUESTS) {
    const qEventId = `quest:${quest.id}`;
    if (state.events[qEventId]) continue;

    const allStagesSatisfied = quest.stages.every((stage) => {
      if (stage.topicId === 'B8') {
        return Boolean(state.evidenceByTopic['B8']) && state.events['lab:B8']?.source === 'verified';
      }
      return Boolean(state.events[`lab:${stage.topicId}`] || state.events[`mastery:${stage.topicId}`]);
    });

    if (allStagesSatisfied) {
      state.events[qEventId] = {
        id: qEventId,
        kind: 'quest',
        targetId: quest.id,
        xp: quest.xpReward,
        recordedAt: nowIso,
        source: 'verified',
      };
    }
  }

  return state;
}

export interface MutationApplyResult {
  nextState: StoredProgressV2;
  addedEventIds: string[];
  xpAdded: number;
  verifiedLegacyUpgrade: boolean;
  rejectedReason?: string;
}

export function applyMutation(
  current: StoredProgressV2,
  mutation: ProgressMutation
): MutationApplyResult {
  const next = cloneV2(current);
  const nowIso = new Date(mutation.at).toISOString();
  const prevXp = computeTotalXp(current);
  const prevEventIds = new Set(Object.keys(current.events));
  let verifiedLegacyUpgrade = false;

  switch (mutation.type) {
    case 'start-game': {
      if (mutation.at >= next.prefs.started.updatedAt) {
        next.prefs.started = { value: true, updatedAt: mutation.at };
      }
      break;
    }

    case 'set-sound': {
      if (mutation.at >= next.prefs.soundEnabled.updatedAt) {
        next.prefs.soundEnabled = { value: mutation.enabled, updatedAt: mutation.at };
      }
      break;
    }

    case 'set-active-quest': {
      if (mutation.at >= next.prefs.activeQuestId.updatedAt) {
        next.prefs.activeQuestId = { value: mutation.questId, updatedAt: mutation.at };
      }
      break;
    }

    case 'complete-lab': {
      const { topicId, evidence } = mutation;
      if (topicId === 'B8') {
        if (!isValidB8Evidence(evidence)) {
          return {
            nextState: current,
            addedEventIds: [],
            xpAdded: 0,
            verifiedLegacyUpgrade: false,
            rejectedReason:
              'B8 completion requires a valid fair-test bubble potometer comparison with two readings and one changed factor.',
          };
        }
        next.evidenceByTopic['B8'] = evidence;
      }

      const eventId = `lab:${topicId}`;
      const existing = next.events[eventId];
      if (!existing) {
        next.events[eventId] = {
          id: eventId,
          kind: 'lab',
          targetId: topicId,
          xp: 120,
          recordedAt: nowIso,
          source: 'verified',
          evidence: topicId === 'B8' ? evidence : undefined,
        };
      } else if (existing.source === 'historical-v1' && topicId === 'B8' && evidence) {
        // Upgrade legacy unverified B8 to verified WITHOUT awarding duplicate XP!
        next.events[eventId] = {
          ...existing,
          source: 'verified',
          evidence,
          recordedAt: nowIso,
        };
        if (next.legacyMetadata) {
          next.legacyMetadata.legacyUnverifiedLabIds =
            next.legacyMetadata.legacyUnverifiedLabIds.filter((id) => id !== 'B8');
        }
        verifiedLegacyUpgrade = true;
      } else if (topicId === 'B8' && evidence) {
        // Refresh evidence record on replay with 0 additional XP
        next.events[eventId] = {
          ...existing,
          evidence,
        };
      }
      break;
    }

    case 'master-topic': {
      const eventId = `mastery:${mutation.topicId}`;
      if (!next.events[eventId]) {
        next.events[eventId] = {
          id: eventId,
          kind: 'mastery',
          targetId: mutation.topicId,
          xp: 100,
          recordedAt: nowIso,
          source: 'verified',
        };
      }
      break;
    }

    case 'forge-synergy': {
      const eventId = `synergy:${mutation.synergyId}`;
      if (!next.events[eventId]) {
        const canonicalXp = SYNERGY_MAP[mutation.synergyId]?.xpReward ?? mutation.xpReward;
        next.events[eventId] = {
          id: eventId,
          kind: 'synergy',
          targetId: mutation.synergyId,
          xp: canonicalXp,
          recordedAt: nowIso,
          source: 'verified',
        };
      }
      break;
    }

    case 'visit-district': {
      if (mutation.districtId !== 'biodome' && mutation.awardXp) {
        const eventId = `district:${mutation.districtId}`;
        if (!next.events[eventId]) {
          next.events[eventId] = {
            id: eventId,
            kind: 'district',
            targetId: mutation.districtId,
            xp: 30,
            recordedAt: nowIso,
            source: 'verified',
          };
        }
      }
      break;
    }
  }

  const reconciled = reconcileQuests(next);
  // Advance active quest automatically only if current active quest just became completed
  const activeQId = reconciled.prefs.activeQuestId.value;
  if (!prevEventIds.has(`quest:${activeQId}`) && reconciled.events[`quest:${activeQId}`]) {
    const nextOpen = QUESTS.find((q) => !reconciled.events[`quest:${q.id}`]);
    if (nextOpen) {
      reconciled.prefs.activeQuestId = { value: nextOpen.id, updatedAt: mutation.at };
    }
  }

  const addedEventIds = Object.keys(reconciled.events).filter((id) => !prevEventIds.has(id));
  const xpAdded = computeTotalXp(reconciled) - prevXp;

  return {
    nextState: reconciled,
    addedEventIds,
    xpAdded,
    verifiedLegacyUpgrade,
  };
}

export function computeTotalXp(state: StoredProgressV2): number {
  const total = Object.values(state.events).reduce((sum, e) => sum + e.xp, 0);
  return Math.max(0, total);
}

export function getTopicEvidenceStatus(
  state: StoredProgressV2,
  topicId: string
): TopicEvidenceStatus {
  const ev = state.events[`lab:${topicId}`];
  if (topicId === 'B8') {
    if (state.evidenceByTopic['B8'] && ev?.source === 'verified') return 'verified';
    if (ev?.source === 'historical-v1' || state.legacyMetadata?.legacyUnverifiedLabIds.includes('B8')) {
      return 'historical-v1';
    }
    return 'incomplete';
  }
  if (ev) return ev.source === 'historical-v1' ? 'historical-v1' : 'verified';
  return 'incomplete';
}

export function projectToPlayerProgress(state: StoredProgressV2): PlayerProgress {
  const completedLabTopicIds: string[] = [];
  const verifiedLabTopicIds: string[] = [];
  const historicalUnverifiedLabIds: string[] = [];
  const masteredTopicIds: string[] = [];
  const forgedSynergyIds: string[] = [];
  const completedQuestIds: string[] = [];
  const visitedDistrictSet = new Set<DistrictId>(['biodome']);

  for (const ev of Object.values(state.events)) {
    if (ev.kind === 'lab') {
      completedLabTopicIds.push(ev.targetId);
      const status = getTopicEvidenceStatus(state, ev.targetId);
      if (status === 'verified') {
        verifiedLabTopicIds.push(ev.targetId);
      } else if (status === 'historical-v1') {
        historicalUnverifiedLabIds.push(ev.targetId);
      }
    } else if (ev.kind === 'mastery') {
      masteredTopicIds.push(ev.targetId);
    } else if (ev.kind === 'synergy') {
      forgedSynergyIds.push(ev.targetId);
    } else if (ev.kind === 'quest') {
      completedQuestIds.push(ev.targetId);
    } else if (ev.kind === 'district') {
      visitedDistrictSet.add(ev.targetId as DistrictId);
    }
  }

  return {
    started: state.prefs.started.value,
    xp: computeTotalXp(state),
    completedLabTopicIds,
    verifiedLabTopicIds,
    historicalUnverifiedLabIds,
    evidenceByTopic: { ...state.evidenceByTopic },
    masteredTopicIds,
    forgedSynergyIds,
    completedQuestIds,
    legacyCompletedQuestIds: [...(state.legacyMetadata?.legacyCompletedQuestIds ?? [])],
    activeQuestId: state.prefs.activeQuestId.value,
    visitedDistrictIds: Array.from(visitedDistrictSet),
    soundEnabled: state.prefs.soundEnabled.value,
    showExtendedOnly: state.prefs.showExtendedOnly.value,
  };
}

export function readStoredV2FromStorage(storage: StorageLike | null): {
  state: StoredProgressV2;
  migratedFromV1: boolean;
  readError: string | null;
} {
  if (!storage) {
    return { state: createEmptyStoredV2(0), migratedFromV1: false, readError: null };
  }
  try {
    const rawV2 = storage.getItem(STORAGE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as StoredProgressV2;
      if (parsed && parsed.schemaVersion === 2 && parsed.events && parsed.prefs) {
        return { state: reconcileQuests(parsed), migratedFromV1: false, readError: null };
      }
    }
    const rawV1 = storage.getItem(STORAGE_KEY_V1);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1) as LegacyProgressV1;
      const migrated = migrateV1ToV2(parsedV1);
      return { state: migrated, migratedFromV1: true, readError: null };
    }
    return { state: createEmptyStoredV2(0), migratedFromV1: false, readError: null };
  } catch (err) {
    return {
      state: createEmptyStoredV2(0),
      migratedFromV1: false,
      readError: err instanceof Error ? err.message : 'Unable to read browser storage',
    };
  }
}

export interface CommitOutcome {
  ok: boolean;
  state: StoredProgressV2;
  addedEventIds: string[];
  xpAdded: number;
  verifiedLegacyUpgrade: boolean;
  flushedCount: number;
  saveStatus: SaveStatus;
  rejectedReason?: string;
}

/**
 * Durable multi-tab ProgressStoreController:
 * - Every commit reads the latest storage snapshot, CRDT-merges pending + new mutations, and writes back.
 * - Failed writes stay queued in pendingMutations with an explicit SaveStatus error and retrySave() recovery.
 */
export class ProgressStoreController {
  private storage: StorageLike | null;
  private persistedState: StoredProgressV2;
  private pendingMutations: ProgressMutation[] = [];
  private saveStatus: SaveStatus;

  constructor(storage: StorageLike | null) {
    this.storage = storage;
    const loaded = readStoredV2FromStorage(storage);
    this.persistedState = loaded.state;
    this.saveStatus = {
      state: loaded.readError ? 'error' : 'saved',
      pendingCount: 0,
      message: loaded.readError
        ? `Could not read saved progress (${loaded.readError}). Progress will stay in memory until storage is available.`
        : null,
      lastSavedAt: null,
    };

    // Persist migrated v1 -> v2 immediately if storage allows (silently preserve in-memory if blocked)
    if (loaded.migratedFromV1 && storage) {
      try {
        storage.setItem(STORAGE_KEY_V2, JSON.stringify(this.persistedState));
        this.saveStatus.lastSavedAt = new Date().toISOString();
      } catch {
        // Keep migrated state in memory; next mutation/retry will persist it
      }
    }
  }

  public getState(): StoredProgressV2 {
    return this.computeEffectiveState(this.persistedState);
  }

  public getSaveStatus(): SaveStatus {
    return { ...this.saveStatus };
  }

  public getPendingCount(): number {
    return this.pendingMutations.length;
  }

  private computeEffectiveState(base: StoredProgressV2): StoredProgressV2 {
    let acc = cloneV2(base);
    for (const mut of this.pendingMutations) {
      acc = applyMutation(acc, mut).nextState;
    }
    return acc;
  }

  public syncFromStorage(): StoredProgressV2 {
    const loaded = readStoredV2FromStorage(this.storage);
    if (!loaded.readError) {
      this.persistedState = mergeStoredV2(this.persistedState, loaded.state);
    }
    return this.getState();
  }

  public commit(mutation: ProgressMutation): CommitOutcome {
    // Pre-validate mutation against effective state (reject invalid B8 completions cleanly without queuing!)
    const beforeEffective = this.getState();
    const preview = applyMutation(beforeEffective, mutation);
    if (preview.rejectedReason) {
      return {
        ok: false,
        state: beforeEffective,
        addedEventIds: [],
        xpAdded: 0,
        verifiedLegacyUpgrade: false,
        flushedCount: 0,
        saveStatus: this.getSaveStatus(),
        rejectedReason: preview.rejectedReason,
      };
    }

    this.pendingMutations.push(mutation);
    const flushRes = this.flushPending();
    return {
      ok: flushRes.ok,
      state: flushRes.state,
      addedEventIds: preview.addedEventIds,
      xpAdded: preview.xpAdded,
      verifiedLegacyUpgrade: preview.verifiedLegacyUpgrade,
      flushedCount: flushRes.flushedCount,
      saveStatus: flushRes.saveStatus,
    };
  }

  public retrySave(): {
    ok: boolean;
    state: StoredProgressV2;
    flushedCount: number;
    saveStatus: SaveStatus;
  } {
    return this.flushPending();
  }

  private flushPending(): {
    ok: boolean;
    state: StoredProgressV2;
    flushedCount: number;
    saveStatus: SaveStatus;
  } {
    // Step 1: Read latest disk state from other tabs and merge with our last known persisted state
    const loaded = readStoredV2FromStorage(this.storage);
    const mergedBase = loaded.readError
      ? cloneV2(this.persistedState)
      : mergeStoredV2(this.persistedState, loaded.state);

    // Step 2: Replay all pending mutations deterministically on top of merged disk state
    const candidate = this.computeEffectiveState(mergedBase);
    const countToFlush = this.pendingMutations.length;

    if (!this.storage) {
      this.persistedState = candidate;
      this.pendingMutations = [];
      this.saveStatus = {
        state: 'saved',
        pendingCount: 0,
        message: null,
        lastSavedAt: new Date().toISOString(),
      };
      return { ok: true, state: candidate, flushedCount: countToFlush, saveStatus: this.getSaveStatus() };
    }

    try {
      this.storage.setItem(STORAGE_KEY_V2, JSON.stringify(candidate));
      this.persistedState = candidate;
      this.pendingMutations = [];
      this.saveStatus = {
        state: 'saved',
        pendingCount: 0,
        message: null,
        lastSavedAt: new Date().toISOString(),
      };
      return { ok: true, state: candidate, flushedCount: countToFlush, saveStatus: this.getSaveStatus() };
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Storage write failed';
      const pending = this.pendingMutations.length;
      this.saveStatus = {
        state: 'error',
        pendingCount: pending,
        message: `Could not save ${pending} pending progress update${pending === 1 ? '' : 's'} (${reason}). Your earned progress is kept safely in this tab — restore storage access and click Retry Save.`,
        lastSavedAt: this.saveStatus.lastSavedAt,
      };
      return {
        ok: false,
        state: candidate,
        flushedCount: 0,
        saveStatus: this.getSaveStatus(),
      };
    }
  }

  public reset(): StoredProgressV2 {
    this.pendingMutations = [];
    const fresh = createEmptyStoredV2(Date.now());
    fresh.prefs.started = { value: true, updatedAt: Date.now() };
    this.persistedState = fresh;

    if (this.storage) {
      try {
        this.storage.removeItem(STORAGE_KEY_V1);
        this.storage.setItem(STORAGE_KEY_V2, JSON.stringify(fresh));
        this.saveStatus = {
          state: 'saved',
          pendingCount: 0,
          message: null,
          lastSavedAt: new Date().toISOString(),
        };
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Storage reset failed';
        this.saveStatus = {
          state: 'error',
          pendingCount: 1,
          message: `Could not clear browser storage (${reason}). Click Retry Save after restoring storage.`,
          lastSavedAt: this.saveStatus.lastSavedAt,
        };
      }
    }
    return this.getState();
  }
}
