import {
  B8EvidenceRecord,
  DistrictId,
  PlayerProgress,
  SaveStatus,
  TopicEvidenceStatus,
} from '../types/curriculum';
import { ALL_TOPICS } from '../data/curriculum';
import { DISTRICTS } from '../data/districts';
import { QUESTS, QUEST_MAP } from '../data/quests';
import { SYNERGY_BRIDGES, SYNERGY_MAP } from '../data/synergies';
import { evaluateB8Evidence } from '../models/biodomeModels';

export const STORAGE_KEY_V1 = 'solara-isle-igcse-v1';
export const STORAGE_KEY_V2 = 'solara-isle-igcse-v2';

// Per-record disjoint key prefixes (eliminates cross-tab monolithic read-modify-write clobbering)
export const KEY_PREFIX = 'solara-isle:v2:';
export const EVENT_KEY_PREFIX = `${KEY_PREFIX}ev:`;
export const EVIDENCE_KEY_PREFIX = `${KEY_PREFIX}evidence:`;
export const PREF_KEY_PREFIX = `${KEY_PREFIX}pref:`;
export const LEGACY_META_KEY = `${KEY_PREFIX}legacy`;
export const RESET_META_KEY = `${KEY_PREFIX}reset`;

export interface ResetBoundary {
  epoch: number;
  resetAt: number;
  token: string;
}

const EMPTY_RESET_BOUNDARY: ResetBoundary = { epoch: 0, resetAt: 0, token: '' };
let resetTokenSeq = 0;

function makeResetToken(at: number): string {
  resetTokenSeq += 1;
  return `${at}-${resetTokenSeq}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeResetBoundary(b?: Partial<ResetBoundary> | null): ResetBoundary {
  if (
    b &&
    typeof b.epoch === 'number' &&
    Number.isInteger(b.epoch) &&
    b.epoch >= 0 &&
    typeof b.resetAt === 'number' &&
    Number.isFinite(b.resetAt)
  ) {
    return {
      epoch: b.epoch,
      resetAt: b.resetAt,
      token: typeof b.token === 'string' ? b.token : '',
    };
  }
  return { ...EMPTY_RESET_BOUNDARY };
}

function compareResetBoundary(a?: Partial<ResetBoundary> | null, b?: Partial<ResetBoundary> | null): number {
  const ra = normalizeResetBoundary(a);
  const rb = normalizeResetBoundary(b);
  if (ra.epoch !== rb.epoch) return ra.epoch - rb.epoch;
  if (ra.resetAt !== rb.resetAt) return ra.resetAt - rb.resetAt;
  if (ra.token === rb.token) return 0;
  return ra.token > rb.token ? 1 : -1;
}

export function eventPrefixForEpoch(epoch: number): string {
  return epoch <= 0 ? EVENT_KEY_PREFIX : `${KEY_PREFIX}e${epoch}:ev:`;
}

export function evidencePrefixForEpoch(epoch: number): string {
  return epoch <= 0 ? EVIDENCE_KEY_PREFIX : `${KEY_PREFIX}e${epoch}:evidence:`;
}

export function eventKeyForEpoch(eventId: string, epoch: number): string {
  return `${eventPrefixForEpoch(epoch)}${eventId}`;
}

export function evidenceKeyForEpoch(topicId: string, epoch: number): string {
  return `${evidencePrefixForEpoch(epoch)}${topicId}`;
}

// Epoch timestamp reserved for migrated v1 baseline preferences so any explicit v2 preference change wins
const V1_BASELINE_PREF_TS = 1;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  readonly length?: number;
  key?(index: number): string | null;
}

export interface RewardEvent {
  id: string;
  kind: 'lab' | 'mastery' | 'synergy' | 'quest' | 'district' | 'legacy-xp';
  targetId: string;
  xp: number;
  recordedAt: string;
  source: 'verified' | 'historical-v1';
  evidence?: B8EvidenceRecord;
  epoch?: number;
}

export interface PreferenceField<T> {
  value: T;
  updatedAt: number;
}

export interface StoredProgressV2 {
  schemaVersion: 2;
  resetBoundary?: ResetBoundary;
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
  | { type: 'visit-district'; districtId: DistrictId; awardXp: boolean; at: number }
  | { type: 'reset'; at: number; token?: string };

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

const PREF_RECORD_KEYS: readonly string[] = [
  `${PREF_KEY_PREFIX}started`,
  `${PREF_KEY_PREFIX}soundEnabled`,
  `${PREF_KEY_PREFIX}activeQuestId`,
  `${PREF_KEY_PREFIX}showExtendedOnly`,
];

function canonicalProgressKeysForEpoch(epoch: number): string[] {
  const evPrefix = eventPrefixForEpoch(epoch);
  const evidencePrefix = evidencePrefixForEpoch(epoch);
  const keys: string[] = [`${evidencePrefix}B8`];
  if (epoch === 0) {
    keys.push(LEGACY_META_KEY, `${evPrefix}legacy-xp:v1`);
  }
  for (const t of ALL_TOPICS) {
    keys.push(`${evPrefix}lab:${t.id}`);
    keys.push(`${evPrefix}mastery:${t.id}`);
  }
  for (const s of SYNERGY_BRIDGES) {
    keys.push(`${evPrefix}synergy:${s.id}`);
  }
  for (const q of QUESTS) {
    keys.push(`${evPrefix}quest:${q.id}`);
  }
  for (const d of DISTRICTS) {
    if (d.id !== 'biodome') {
      keys.push(`${evPrefix}district:${d.id}`);
    }
  }
  return keys;
}

function listPerRecordKeys(storage: StorageLike, activeEpoch = 0): string[] {
  // Prefer native key enumeration when supported (browser localStorage: O(saved items))
  if (typeof storage.length === 'number' && typeof storage.key === 'function') {
    const found: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(KEY_PREFIX)) {
        found.push(k);
      }
    }
    return found;
  }
  // Minimal 3-method StorageLike fallback: scan finite canonical curriculum key manifest for active epoch
  return [RESET_META_KEY, ...PREF_RECORD_KEYS, ...canonicalProgressKeysForEpoch(activeEpoch)];
}

export function createEmptyStoredV2(nowMs = 0, resetBoundary?: ResetBoundary): StoredProgressV2 {
  const boundary = normalizeResetBoundary(resetBoundary);
  return {
    schemaVersion: 2,
    resetBoundary: boundary,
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
 * - Keeping baseline preference timestamps at V1_BASELINE_PREF_TS (1) so v2 pref changes always win
 * - Treating legacy B8 (which lacked potometer evidence) as historical credit requiring genuine verification
 */
export function migrateV1ToV2(v1: LegacyProgressV1, nowMs = Date.now()): StoredProgressV2 {
  const nowIso = new Date(nowMs).toISOString();
  const state = createEmptyStoredV2(0);
  state.prefs.started = { value: Boolean(v1.started), updatedAt: V1_BASELINE_PREF_TS };
  state.prefs.soundEnabled = {
    value: typeof v1.soundEnabled === 'boolean' ? v1.soundEnabled : true,
    updatedAt: V1_BASELINE_PREF_TS,
  };
  state.prefs.activeQuestId = {
    value: typeof v1.activeQuestId === 'string' && v1.activeQuestId ? v1.activeQuestId : 'q1',
    updatedAt: V1_BASELINE_PREF_TS,
  };
  state.prefs.showExtendedOnly = {
    value: Boolean(v1.showExtendedOnly),
    updatedAt: V1_BASELINE_PREF_TS,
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
 * A strictly newer resetBoundary epoch dominates stale pre-reset snapshots completely.
 */
export function mergeStoredV2(a: StoredProgressV2, b: StoredProgressV2): StoredProgressV2 {
  const resetA = normalizeResetBoundary(a.resetBoundary);
  const resetB = normalizeResetBoundary(b.resetBoundary);
  const cmp = compareResetBoundary(resetA, resetB);
  if (cmp > 0) {
    const winner = cloneV2(a);
    winner.resetBoundary = resetA;
    return reconcileQuests(winner);
  }
  if (cmp < 0) {
    const winner = cloneV2(b);
    winner.resetBoundary = resetB;
    return reconcileQuests(winner);
  }

  const activeEpoch = resetA.epoch;
  const merged = createEmptyStoredV2(resetA.resetAt, resetA);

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
    const rawA = a.events[id];
    const rawB = b.events[id];
    const ea = rawA && (rawA.epoch ?? 0) >= activeEpoch ? rawA : undefined;
    const eb = rawB && (rawB.epoch ?? 0) >= activeEpoch ? rawB : undefined;
    if (ea && eb) {
      const preferB =
        (eb.source === 'verified' && ea.source !== 'verified') ||
        (eb.source === ea.source && Boolean(eb.evidence) && !ea.evidence) ||
        (eb.source === ea.source && eb.recordedAt >= ea.recordedAt);
      const chosen = preferB ? { ...eb } : { ...ea };
      chosen.epoch = activeEpoch;
      chosen.evidence = eb.evidence ?? ea.evidence;
      if (chosen.kind === 'lab' && merged.evidenceByTopic[chosen.targetId]) {
        chosen.source = 'verified';
        chosen.evidence = merged.evidenceByTopic[chosen.targetId];
      }
      merged.events[id] = chosen;
    } else if (ea || eb) {
      const only = { ...(ea ?? eb)!, epoch: activeEpoch };
      if (only.kind === 'lab' && merged.evidenceByTopic[only.targetId]) {
        only.source = 'verified';
        only.evidence = merged.evidenceByTopic[only.targetId];
      }
      merged.events[id] = only;
    }
  }

  // Ensure valid evidenceByTopic['B8'] always produces/upgrades verified lab:B8 even if a race delayed lab:B8
  if (merged.evidenceByTopic['B8'] && isValidB8Evidence(merged.evidenceByTopic['B8'])) {
    const ev = merged.events['lab:B8'];
    merged.events['lab:B8'] = {
      id: 'lab:B8',
      kind: 'lab',
      targetId: 'B8',
      xp: ev ? ev.xp : 120,
      recordedAt: ev?.recordedAt ?? merged.evidenceByTopic['B8'].verifiedAt,
      source: 'verified',
      evidence: merged.evidenceByTopic['B8'],
      epoch: activeEpoch,
    };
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

  // 4. Preserve legacy metadata ONLY before any intentional reset (epoch 0)
  if (activeEpoch === 0 && (a.legacyMetadata || b.legacyMetadata)) {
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
        a.legacyMetadata?.migratedFromV1At ??
        b.legacyMetadata?.migratedFromV1At ??
        new Date().toISOString(),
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
  const activeEpoch = normalizeResetBoundary(state.resetBoundary).epoch;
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
        epoch: activeEpoch,
      };
    }
  }

  return state;
}

export interface MutationApplyResult {
  nextState: StoredProgressV2;
  addedEventIds: string[];
  updatedEventIds: string[];
  updatedEvidenceTopicIds: string[];
  updatedPrefs: Array<keyof StoredProgressV2['prefs']>;
  xpAdded: number;
  verifiedLegacyUpgrade: boolean;
  rejectedReason?: string;
}

export function applyMutation(
  current: StoredProgressV2,
  mutation: ProgressMutation
): MutationApplyResult {
  const currentBoundary = normalizeResetBoundary(current.resetBoundary);
  if (mutation.type === 'reset') {
    const nextResetAt = Math.max(
      mutation.at,
      currentBoundary.epoch > 0 ? currentBoundary.resetAt + 1 : 0
    );
    const nextBoundary: ResetBoundary = {
      epoch: currentBoundary.epoch + 1,
      resetAt: nextResetAt,
      token: mutation.token ?? makeResetToken(nextResetAt),
    };
    const fresh = createEmptyStoredV2(nextResetAt, nextBoundary);
    fresh.prefs.started = { value: true, updatedAt: nextResetAt };
    return {
      nextState: fresh,
      addedEventIds: [],
      updatedEventIds: [],
      updatedEvidenceTopicIds: [],
      updatedPrefs: ['started'],
      xpAdded: 0,
      verifiedLegacyUpgrade: false,
    };
  }

  const next = cloneV2(current);
  next.resetBoundary = currentBoundary;
  const activeEpoch = currentBoundary.epoch;
  const nowIso = new Date(mutation.at).toISOString();
  const prevXp = computeTotalXp(current);
  const prevEventIds = new Set(Object.keys(current.events));
  const updatedEventIds = new Set<string>();
  const updatedEvidenceTopicIds = new Set<string>();
  const updatedPrefs = new Set<keyof StoredProgressV2['prefs']>();
  let verifiedLegacyUpgrade = false;

  switch (mutation.type) {
    case 'start-game': {
      if (mutation.at >= next.prefs.started.updatedAt) {
        next.prefs.started = { value: true, updatedAt: mutation.at };
        updatedPrefs.add('started');
      }
      break;
    }

    case 'set-sound': {
      if (mutation.at >= next.prefs.soundEnabled.updatedAt) {
        next.prefs.soundEnabled = { value: mutation.enabled, updatedAt: mutation.at };
        updatedPrefs.add('soundEnabled');
      }
      break;
    }

    case 'set-active-quest': {
      if (mutation.at >= next.prefs.activeQuestId.updatedAt) {
        next.prefs.activeQuestId = { value: mutation.questId, updatedAt: mutation.at };
        updatedPrefs.add('activeQuestId');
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
            updatedEventIds: [],
            updatedEvidenceTopicIds: [],
            updatedPrefs: [],
            xpAdded: 0,
            verifiedLegacyUpgrade: false,
            rejectedReason:
              'B8 completion requires a valid fair-test bubble potometer comparison with two readings and one changed factor.',
          };
        }
        next.evidenceByTopic['B8'] = evidence;
        updatedEvidenceTopicIds.add('B8');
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
          epoch: activeEpoch,
        };
        updatedEventIds.add(eventId);
      } else if (existing.source === 'historical-v1' && topicId === 'B8' && evidence) {
        // Upgrade legacy unverified B8 to verified WITHOUT awarding duplicate XP!
        next.events[eventId] = {
          ...existing,
          source: 'verified',
          evidence,
          recordedAt: nowIso,
          epoch: activeEpoch,
        };
        if (next.legacyMetadata) {
          next.legacyMetadata.legacyUnverifiedLabIds =
            next.legacyMetadata.legacyUnverifiedLabIds.filter((id) => id !== 'B8');
        }
        updatedEventIds.add(eventId);
        verifiedLegacyUpgrade = true;
      } else if (topicId === 'B8' && evidence) {
        next.events[eventId] = {
          ...existing,
          evidence,
          epoch: activeEpoch,
        };
        updatedEventIds.add(eventId);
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
          epoch: activeEpoch,
        };
        updatedEventIds.add(eventId);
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
          epoch: activeEpoch,
        };
        updatedEventIds.add(eventId);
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
            epoch: activeEpoch,
          };
          updatedEventIds.add(eventId);
        }
      }
      break;
    }
  }

  const reconciled = reconcileQuests(next);
  const addedEventIds = Object.keys(reconciled.events).filter((id) => !prevEventIds.has(id));
  for (const id of addedEventIds) {
    updatedEventIds.add(id);
  }

  // Advance active quest automatically only if current active quest just became completed
  const activeQId = reconciled.prefs.activeQuestId.value;
  if (!prevEventIds.has(`quest:${activeQId}`) && reconciled.events[`quest:${activeQId}`]) {
    const nextOpen = QUESTS.find((q) => !reconciled.events[`quest:${q.id}`]);
    if (nextOpen) {
      reconciled.prefs.activeQuestId = { value: nextOpen.id, updatedAt: mutation.at };
      updatedPrefs.add('activeQuestId');
    }
  }

  const xpAdded = computeTotalXp(reconciled) - prevXp;

  return {
    nextState: reconciled,
    addedEventIds,
    updatedEventIds: Array.from(updatedEventIds),
    updatedEvidenceTopicIds: Array.from(updatedEvidenceTopicIds),
    updatedPrefs: Array.from(updatedPrefs),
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

function readResetBoundary(storage: StorageLike | null): ResetBoundary {
  if (!storage) return { ...EMPTY_RESET_BOUNDARY };
  try {
    const raw = storage.getItem(RESET_META_KEY);
    if (!raw) return { ...EMPTY_RESET_BOUNDARY };
    return normalizeResetBoundary(JSON.parse(raw) as Partial<ResetBoundary>);
  } catch {
    return { ...EMPTY_RESET_BOUNDARY };
  }
}

function stripEvidenceEpoch(rec: B8EvidenceRecord & { epoch?: number }): B8EvidenceRecord {
  const { epoch: _epoch, ...clean } = rec;
  void _epoch;
  return clean;
}

function readPerRecordLayer(
  storage: StorageLike,
  resetBoundary: ResetBoundary
): StoredProgressV2 {
  const activeEpoch = resetBoundary.epoch;
  const layer = createEmptyStoredV2(resetBoundary.resetAt, resetBoundary);
  const evPrefix = eventPrefixForEpoch(activeEpoch);
  const evidencePrefix = evidencePrefixForEpoch(activeEpoch);
  const keys = listPerRecordKeys(storage, activeEpoch);

  for (const key of keys) {
    if (key === RESET_META_KEY) continue;
    const raw = storage.getItem(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      if (key.startsWith(evPrefix)) {
        const ev = parsed as RewardEvent;
        const evEpoch = typeof ev?.epoch === 'number' ? ev.epoch : 0;
        if (ev && typeof ev.id === 'string' && typeof ev.xp === 'number' && evEpoch === activeEpoch) {
          layer.events[ev.id] = { ...ev, epoch: activeEpoch };
        }
      } else if (key.startsWith(evidencePrefix)) {
        const topicId = key.slice(evidencePrefix.length);
        const rec = parsed as B8EvidenceRecord & { epoch?: number };
        const recEpoch = typeof rec?.epoch === 'number' ? rec.epoch : 0;
        if (topicId === 'B8' && recEpoch === activeEpoch && isValidB8Evidence(rec)) {
          layer.evidenceByTopic[topicId] = stripEvidenceEpoch(rec);
        }
      } else if (key.startsWith(PREF_KEY_PREFIX)) {
        const prefKey = key.slice(PREF_KEY_PREFIX.length) as keyof StoredProgressV2['prefs'];
        if (
          parsed &&
          typeof parsed.updatedAt === 'number' &&
          parsed.updatedAt >= resetBoundary.resetAt &&
          prefKey in layer.prefs
        ) {
          (layer.prefs as Record<string, PreferenceField<unknown>>)[prefKey] = parsed;
        }
      } else if (activeEpoch === 0 && key === LEGACY_META_KEY && parsed && typeof parsed === 'object') {
        layer.legacyMetadata = parsed;
      }
    } catch {
      // Ignore single malformed record without discarding valid records
    }
  }
  return layer;
}

/**
 * Cold-read durable state by CRDT-merging:
 * 0) Durable reset boundary (`solara-isle:v2:reset`) — establishes the active epoch;
 * 1) Before any intentional reset (epoch 0): any legacy v1 profile and Round-1 monolithic v2 blob;
 * 2) Disjoint per-key v2 event, evidence, and preference records for the active epoch.
 */
export function readStoredV2FromStorage(storage: StorageLike | null): {
  state: StoredProgressV2;
  migratedFromV1: boolean;
  readError: string | null;
} {
  if (!storage) {
    return {
      state: createEmptyStoredV2(0),
      migratedFromV1: false,
      readError: 'Browser storage is unavailable',
    };
  }
  try {
    const rawReset = storage.getItem(RESET_META_KEY);
    let resetBoundary: ResetBoundary = { ...EMPTY_RESET_BOUNDARY };
    if (rawReset) {
      try {
        resetBoundary = normalizeResetBoundary(JSON.parse(rawReset) as Partial<ResetBoundary>);
      } catch {
        resetBoundary = { ...EMPTY_RESET_BOUNDARY };
      }
    }

    let acc = createEmptyStoredV2(resetBoundary.resetAt, resetBoundary);
    let migratedFromV1 = false;

    // Legacy v1 and Round-1 monolithic v2 blobs are ONLY readable before any confirmed reset (epoch 0)
    if (resetBoundary.epoch === 0) {
      const rawV1 = storage.getItem(STORAGE_KEY_V1);
      if (rawV1) {
        try {
          const parsedV1 = JSON.parse(rawV1) as LegacyProgressV1;
          acc = mergeStoredV2(acc, migrateV1ToV2(parsedV1));
          migratedFromV1 = true;
        } catch {
          // Ignore malformed legacy v1 blob
        }
      }

      const rawV2Blob = storage.getItem(STORAGE_KEY_V2);
      if (rawV2Blob) {
        try {
          const parsedV2 = JSON.parse(rawV2Blob) as StoredProgressV2;
          if (parsedV2 && parsedV2.schemaVersion === 2 && parsedV2.events && parsedV2.prefs) {
            acc = mergeStoredV2(acc, parsedV2);
          }
        } catch {
          // Ignore malformed legacy v2 blob
        }
      }
    }

    const perRecord = readPerRecordLayer(storage, resetBoundary);
    acc = mergeStoredV2(acc, perRecord);

    return { state: acc, migratedFromV1, readError: null };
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

interface QueuedMutation {
  mutation: ProgressMutation;
  queuedEpoch: number;
}

/**
 * Durable multi-tab ProgressStoreController:
 * - Persists each reward event, evidence record, and preference under disjoint epoch-scoped keys
 *   (eliminating cross-tab monolithic read-modify-write clobbering and preventing stale tabs,
 *   preference writes, legacy v1 snapshots, or late pending retries from crossing a reset boundary).
 * - Reward acknowledgment and getState() strictly reflect DURABLE persisted state.
 * - Failed storage writes (including failed resets) remain queued with an explicit retry status until
 *   storage succeeds.
 */
export class ProgressStoreController {
  private storage: StorageLike | null;
  private persistedState: StoredProgressV2;
  private pendingMutations: QueuedMutation[] = [];
  private saveStatus: SaveStatus;

  constructor(storage: StorageLike | null) {
    this.storage = storage;
    const loaded = readStoredV2FromStorage(storage);
    this.persistedState = loaded.state;
    this.saveStatus = {
      state: loaded.readError ? 'error' : 'saved',
      pendingCount: 0,
      pendingXp: 0,
      pendingTopicIds: [],
      message: loaded.readError
        ? `Could not read saved progress (${loaded.readError}). Progress will stay queued until storage is available.`
        : null,
      lastSavedAt: null,
    };
  }

  /**
   * Returns strictly DURABLE persisted state (never prematurely acknowledging unpersisted failed writes).
   */
  public getState(): StoredProgressV2 {
    return cloneV2(this.persistedState);
  }

  public getSaveStatus(): SaveStatus {
    return {
      ...this.saveStatus,
      pendingTopicIds: [...this.saveStatus.pendingTopicIds],
    };
  }

  public getPendingCount(): number {
    return this.pendingMutations.length;
  }

  private hasPendingReset(): boolean {
    return this.pendingMutations.some((q) => q.mutation.type === 'reset');
  }

  private pruneStalePendingForEpoch(activeEpoch: number): number {
    const before = this.pendingMutations.length;
    this.pendingMutations = this.pendingMutations.filter(
      (q) => q.mutation.type === 'reset' || q.queuedEpoch >= activeEpoch
    );
    return before - this.pendingMutations.length;
  }

  private computePendingPreview(): { pendingXp: number; pendingTopicIds: string[] } {
    let preview = cloneV2(this.persistedState);
    const topicIds = new Set<string>();
    for (const item of this.pendingMutations) {
      if (item.mutation.type === 'complete-lab') {
        topicIds.add(item.mutation.topicId);
      }
      preview = applyMutation(preview, item.mutation).nextState;
    }
    const pendingXp = Math.max(0, computeTotalXp(preview) - computeTotalXp(this.persistedState));
    return { pendingXp, pendingTopicIds: Array.from(topicIds) };
  }

  public syncFromStorage(): StoredProgressV2 {
    const loaded = readStoredV2FromStorage(this.storage);
    if (!loaded.readError) {
      this.persistedState = mergeStoredV2(this.persistedState, loaded.state);
      const activeEpoch = normalizeResetBoundary(this.persistedState.resetBoundary).epoch;
      const pruned = this.pruneStalePendingForEpoch(activeEpoch);
      if (pruned > 0) {
        if (this.pendingMutations.length === 0) {
          this.saveStatus = {
            state: 'saved',
            pendingCount: 0,
            pendingXp: 0,
            pendingTopicIds: [],
            message: null,
            lastSavedAt: this.saveStatus.lastSavedAt,
          };
        } else {
          const { pendingXp, pendingTopicIds } = this.computePendingPreview();
          this.saveStatus = {
            ...this.saveStatus,
            pendingCount: this.pendingMutations.length,
            pendingXp,
            pendingTopicIds,
          };
        }
      }
    }
    return this.getState();
  }

  public commit(mutation: ProgressMutation): CommitOutcome {
    if (mutation.type === 'reset') {
      return this.reset(mutation.at);
    }

    // If disk advanced to a newer reset boundary (another tab confirmed a reset), sync before accepting a new user action
    if (this.storage && !this.hasPendingReset()) {
      const diskReset = readResetBoundary(this.storage);
      if (compareResetBoundary(diskReset, this.persistedState.resetBoundary) > 0) {
        this.syncFromStorage();
      }
    }

    // Validate against effective state (durable + already queued) before queuing
    let effective = cloneV2(this.persistedState);
    for (const item of this.pendingMutations) {
      effective = applyMutation(effective, item.mutation).nextState;
    }
    const check = applyMutation(effective, mutation);
    if (check.rejectedReason) {
      return {
        ok: false,
        state: this.getState(),
        addedEventIds: [],
        xpAdded: 0,
        verifiedLegacyUpgrade: false,
        flushedCount: 0,
        saveStatus: this.getSaveStatus(),
        rejectedReason: check.rejectedReason,
      };
    }

    const queuedEpoch = normalizeResetBoundary(effective.resetBoundary).epoch;
    this.pendingMutations.push({ mutation, queuedEpoch });
    return this.flushPending();
  }

  public retrySave(): CommitOutcome {
    return this.flushPending();
  }

  private writeDeltaRecords(res: MutationApplyResult): void {
    if (!this.storage) {
      throw new Error('Browser storage is unavailable');
    }

    const activeEpoch = normalizeResetBoundary(res.nextState.resetBoundary).epoch;

    // 1. Write evidence keys FIRST so verified lab events never exist without their evidence on disk
    for (const tid of res.updatedEvidenceTopicIds) {
      const rec = res.nextState.evidenceByTopic[tid];
      if (rec) {
        this.storage.setItem(
          evidenceKeyForEpoch(tid, activeEpoch),
          JSON.stringify({ ...rec, epoch: activeEpoch })
        );
      }
    }

    // 2. Write each touched reward event under its own disjoint epoch-scoped key
    for (const evId of res.updatedEventIds) {
      const ev = res.nextState.events[evId];
      if (ev) {
        this.storage.setItem(
          eventKeyForEpoch(evId, activeEpoch),
          JSON.stringify({ ...ev, epoch: activeEpoch })
        );
      }
    }

    // 3. Write each touched preference under its own isolated key (physically separated from scoring!)
    for (const prefKey of res.updatedPrefs) {
      const prefVal = res.nextState.prefs[prefKey];
      this.storage.setItem(`${PREF_KEY_PREFIX}${prefKey}`, JSON.stringify(prefVal));
    }
  }

  private writeResetRecords(prevMaxEpoch: number, nextState: StoredProgressV2): void {
    if (!this.storage) {
      throw new Error('Browser storage is unavailable');
    }

    const boundary = normalizeResetBoundary(nextState.resetBoundary);

    // 1. Persist the durable reset boundary FIRST — if storage fails here, existing data stays untouched
    //    and once written, older epochs / legacy v1 / monolithic v2 are permanently ignored on cold reads.
    this.storage.setItem(RESET_META_KEY, JSON.stringify(boundary));

    // 2. Clear legacy blobs, preferences, and prior-epoch event/evidence keys (preserving RESET_META_KEY)
    this.storage.removeItem(STORAGE_KEY_V1);
    this.storage.removeItem(STORAGE_KEY_V2);
    this.storage.removeItem(LEGACY_META_KEY);

    if (typeof this.storage.length === 'number' && typeof this.storage.key === 'function') {
      const keysToClear = listPerRecordKeys(this.storage, prevMaxEpoch);
      for (const k of keysToClear) {
        if (k !== RESET_META_KEY) {
          this.storage.removeItem(k);
        }
      }
    } else {
      for (const k of PREF_RECORD_KEYS) {
        this.storage.removeItem(k);
      }
      for (let ep = 0; ep <= prevMaxEpoch; ep++) {
        for (const k of canonicalProgressKeysForEpoch(ep)) {
          this.storage.removeItem(k);
        }
      }
    }

    // 3. Record started=true at the reset boundary timestamp so fresh sessions stay on the island
    this.storage.setItem(`${PREF_KEY_PREFIX}started`, JSON.stringify(nextState.prefs.started));
  }

  private flushPending(): CommitOutcome {
    const loadedBefore = readStoredV2FromStorage(this.storage);
    let working = loadedBefore.readError
      ? cloneV2(this.persistedState)
      : mergeStoredV2(this.persistedState, loadedBefore.state);

    let flushedCount = 0;
    let droppedStaleCount = 0;
    let totalDurableXpAdded = 0;
    const allAddedEventIds: string[] = [];
    let anyLegacyUpgrade = false;
    let hadScoringFlush = false;
    let hadResetFlush = false;

    while (this.pendingMutations.length > 0) {
      const item = this.pendingMutations[0];
      const currentEpoch = normalizeResetBoundary(working.resetBoundary).epoch;

      // Discard pre-reset queued mutations that were created before a durable reset boundary
      if (item.mutation.type !== 'reset' && item.queuedEpoch < currentEpoch) {
        this.pendingMutations.shift();
        droppedStaleCount++;
        continue;
      }

      const applied = applyMutation(working, item.mutation);

      try {
        if (item.mutation.type === 'reset') {
          this.writeResetRecords(currentEpoch, applied.nextState);
          hadResetFlush = true;
        } else {
          // Persist ONLY this mutation's disjoint epoch-scoped per-record keys!
          this.writeDeltaRecords(applied);
          if (item.mutation.type === 'complete-lab' || item.mutation.type === 'master-topic') {
            hadScoringFlush = true;
          }
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Storage write failed';
        // Keep durable state honest with whatever disk already had (e.g., if another tab reset before this failed retry)
        if (!loadedBefore.readError) {
          this.persistedState = cloneV2(working);
        }
        const { pendingXp, pendingTopicIds } = this.computePendingPreview();
        const remaining = this.pendingMutations.length;
        const resetPending = item.mutation.type === 'reset';
        this.saveStatus = {
          state: 'error',
          pendingCount: remaining,
          pendingXp,
          pendingTopicIds,
          message: resetPending
            ? `Could not reset browser storage (${reason}). Restore storage access and click Retry Save.`
            : `Could not save ${remaining} pending progress update${remaining === 1 ? '' : 's'}${pendingXp > 0 ? ` (${pendingXp} XP unsaved)` : ''} (${reason}). Restore storage access and click Retry Save.`,
          lastSavedAt: this.saveStatus.lastSavedAt,
        };
        return {
          ok: false,
          state: this.getState(),
          addedEventIds: allAddedEventIds,
          xpAdded: totalDurableXpAdded,
          verifiedLegacyUpgrade: anyLegacyUpgrade,
          flushedCount,
          saveStatus: this.getSaveStatus(),
        };
      }

      // Write succeeded durably!
      this.pendingMutations.shift();
      flushedCount++;
      totalDurableXpAdded += applied.xpAdded;
      allAddedEventIds.push(...applied.addedEventIds);
      if (applied.verifiedLegacyUpgrade) anyLegacyUpgrade = true;
      working = applied.nextState;
      this.persistedState = cloneV2(working);
    }

    if (droppedStaleCount > 0 && flushedCount === 0) {
      this.persistedState = cloneV2(working);
    }

    // Post-write read-merge so our in-memory durable state incorporates concurrently written sibling keys
    if (this.storage && flushedCount > 0) {
      const postRead = readStoredV2FromStorage(this.storage);
      if (!postRead.readError) {
        const prevEventIds = new Set(Object.keys(postRead.state.events));
        const mergedAfter = mergeStoredV2(this.persistedState, postRead.state);
        const mergedEpoch = normalizeResetBoundary(mergedAfter.resetBoundary).epoch;
        const postReadEpoch = normalizeResetBoundary(postRead.state.resetBoundary).epoch;

        // ONLY persist newly combined quest completions when this flush actually wrote a scoring mutation
        // in the SAME epoch — preference writes or resets must NEVER write quest events!
        if (hadScoringFlush && !hadResetFlush && mergedEpoch === postReadEpoch) {
          const newlyUnlockedQuests = Object.keys(mergedAfter.events).filter(
            (id) => id.startsWith('quest:') && !prevEventIds.has(id)
          );
          for (const qid of newlyUnlockedQuests) {
            try {
              this.storage.setItem(
                eventKeyForEpoch(qid, mergedEpoch),
                JSON.stringify({ ...mergedAfter.events[qid], epoch: mergedEpoch })
              );
              allAddedEventIds.push(qid);
            } catch {
              // Reconciled deterministically on cold read anyway
            }
          }
        }
        this.persistedState = mergedAfter;
      }
    }

    this.saveStatus = {
      state: 'saved',
      pendingCount: 0,
      pendingXp: 0,
      pendingTopicIds: [],
      message: null,
      lastSavedAt: new Date().toISOString(),
    };

    return {
      ok: true,
      state: this.getState(),
      addedEventIds: allAddedEventIds,
      xpAdded: totalDurableXpAdded,
      verifiedLegacyUpgrade: anyLegacyUpgrade,
      flushedCount,
      saveStatus: this.getSaveStatus(),
    };
  }

  public reset(at = Date.now()): CommitOutcome {
    // Discard any unpersisted pre-reset pending writes so they can never replay after an intentional reset
    this.pendingMutations = [
      {
        mutation: { type: 'reset', at, token: makeResetToken(at) },
        queuedEpoch: normalizeResetBoundary(this.persistedState.resetBoundary).epoch,
      },
    ];
    return this.flushPending();
  }
}
