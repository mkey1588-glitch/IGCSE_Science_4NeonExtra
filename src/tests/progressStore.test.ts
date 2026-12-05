import { describe, expect, it } from 'vitest';
import {
  ProgressStoreController,
  STORAGE_KEY_V1,
  STORAGE_KEY_V2,
  StorageLike,
  createEmptyStoredV2,
  getTopicEvidenceStatus,
  projectToPlayerProgress,
} from '../state/progressStore';
import {
  B8_DEFAULTS,
  createB8PotometerReading,
  evaluateB8Evidence,
} from '../models/biodomeModels';

class MockStorage implements StorageLike {
  private map = new Map<string, string>();
  public failWrites = false;

  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    if (this.failWrites) {
      throw new Error('QuotaExceededError: simulated storage write block');
    }
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  keys(): string[] {
    return Array.from(this.map.keys());
  }
}

/**
 * Wraps a shared StorageLike to deterministically inject an interleaved transaction
 * on the FIRST getItem() call during a commit — capturing the old disk read, executing
 * the competing controller's commit before returning the old value, then returning the
 * stale old read to the paused caller.
 */
class InterleavingStorage implements StorageLike {
  private base: StorageLike;
  private onFirstRead: (() => void) | null = null;
  private armed = false;

  constructor(base: StorageLike) {
    this.base = base;
  }

  armOnce(interleaveFn: () => void) {
    this.onFirstRead = interleaveFn;
    this.armed = true;
  }

  getItem(key: string): string | null {
    const oldVal = this.base.getItem(key);
    if (this.armed && this.onFirstRead) {
      this.armed = false;
      const fn = this.onFirstRead;
      this.onFirstRead = null;
      fn();
    }
    return oldVal;
  }

  setItem(key: string, value: string): void {
    this.base.setItem(key, value);
  }

  removeItem(key: string): void {
    this.base.removeItem(key);
  }
}

function seedInitialV2(storage: StorageLike) {
  const init = createEmptyStoredV2(100);
  init.prefs.started = { value: true, updatedAt: 100 };
  storage.setItem(STORAGE_KEY_V2, JSON.stringify(init));
}

function makeValidB8Evidence(airflow = 3.0) {
  const r1 = createB8PotometerReading(B8_DEFAULTS, 1, '2026-12-01T10:00:00.000Z');
  const r2 = createB8PotometerReading({ ...B8_DEFAULTS, airflow }, 2, '2026-12-01T10:01:00.000Z');
  const res = evaluateB8Evidence([r1, r2], '2026-12-01T10:01:00.000Z');
  if (!res.evidence) throw new Error('Expected valid B8 evidence');
  return res.evidence;
}

describe('Durable Event-Sourced Multi-Tab Progress Store', () => {
  it('requires genuine potometer evidence for B8, awards 120 XP once, and adds 0 XP on replay', () => {
    const storage = new MockStorage();
    const ctrl = new ProgressStoreController(storage);

    const rejected = ctrl.commit({ type: 'complete-lab', topicId: 'B8', at: 1000 });
    expect(rejected.ok).toBe(false);
    expect(rejected.xpAdded).toBe(0);
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(0);
    expect(getTopicEvidenceStatus(ctrl.getState(), 'B8')).toBe('incomplete');

    const ev = makeValidB8Evidence();
    const first = ctrl.commit({ type: 'complete-lab', topicId: 'B8', evidence: ev, at: 2000 });
    expect(first.ok).toBe(true);
    expect(first.xpAdded).toBe(120);
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(120);
    expect(getTopicEvidenceStatus(ctrl.getState(), 'B8')).toBe('verified');

    const replay = ctrl.commit({ type: 'complete-lab', topicId: 'B8', evidence: ev, at: 3000 });
    expect(replay.xpAdded).toBe(0);
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(120);

    const reloaded = new ProgressStoreController(storage);
    const proj = projectToPlayerProgress(reloaded.getState());
    expect(proj.xp).toBe(120);
    expect(proj.verifiedLabTopicIds).toContain('B8');
    expect(proj.evidenceByTopic['B8']?.variedFactor).toBe('airflow');
  });

  it('preserves BOTH distinct labs (B6 & B3) and 240 XP under forced read-modify-write overlap with tie timestamp (Order A->B)', () => {
    const shared = new MockStorage();
    seedInitialV2(shared);

    const storageA = new InterleavingStorage(shared);
    const ctrlA = new ProgressStoreController(storageA);
    const ctrlB = new ProgressStoreController(shared);

    const resBHolder: { value: ReturnType<ProgressStoreController['commit']> | null } = { value: null };
    storageA.armOnce(() => {
      // Before A receives its old disk read, B commits distinct B3 at the EXACT same timestamp
      resBHolder.value = ctrlB.commit({ type: 'complete-lab', topicId: 'B3', at: 5000 });
    });

    const resA = ctrlA.commit({ type: 'complete-lab', topicId: 'B6', at: 5000 });
    expect(resA.ok).toBe(true);
    expect(resA.xpAdded).toBe(120);
    expect(resBHolder.value?.ok).toBe(true);
    expect(resBHolder.value?.xpAdded).toBe(120);

    // Open third controller directly from disk with NO further write (cold reload)
    const ctrlC = new ProgressStoreController(shared);
    const projC = projectToPlayerProgress(ctrlC.getState());
    expect(projC.verifiedLabTopicIds.sort()).toEqual(['B3', 'B6']);
    expect(projC.xp).toBe(240);
  });

  it('preserves BOTH distinct labs (B3 & B6) and 240 XP under forced overlap in REVERSE order (Order B->A)', () => {
    const shared = new MockStorage();
    seedInitialV2(shared);

    const storageB = new InterleavingStorage(shared);
    const ctrlA = new ProgressStoreController(shared);
    const ctrlB = new ProgressStoreController(storageB);

    const resAHolder: { value: ReturnType<ProgressStoreController['commit']> | null } = { value: null };
    storageB.armOnce(() => {
      resAHolder.value = ctrlA.commit({ type: 'complete-lab', topicId: 'B6', at: 5000 });
    });

    const resB = ctrlB.commit({ type: 'complete-lab', topicId: 'B3', at: 5000 });
    expect(resAHolder.value?.ok).toBe(true);
    expect(resAHolder.value?.xpAdded).toBe(120);
    expect(resB.ok).toBe(true);
    expect(resB.xpAdded).toBe(120);

    const ctrlC = new ProgressStoreController(shared);
    const projC = projectToPlayerProgress(ctrlC.getState());
    expect(projC.verifiedLabTopicIds.sort()).toEqual(['B3', 'B6']);
    expect(projC.xp).toBe(240);
  });

  it('preserves verified B8 evidence + another lab (B6) in BOTH overlap orders with tie timestamps', () => {
    const ev = makeValidB8Evidence(3.0);

    // Order 1: A starts B8, B commits B6 while A's read is paused
    {
      const shared = new MockStorage();
      seedInitialV2(shared);
      const storageA = new InterleavingStorage(shared);
      const ctrlA = new ProgressStoreController(storageA);
      const ctrlB = new ProgressStoreController(shared);

      storageA.armOnce(() => {
        const rb = ctrlB.commit({ type: 'complete-lab', topicId: 'B6', at: 6000 });
        expect(rb.ok).toBe(true);
        expect(rb.xpAdded).toBe(120);
      });
      const ra = ctrlA.commit({ type: 'complete-lab', topicId: 'B8', evidence: ev, at: 6000 });
      expect(ra.ok).toBe(true);
      expect(ra.xpAdded).toBe(120);

      const ctrlC = new ProgressStoreController(shared);
      const projC = projectToPlayerProgress(ctrlC.getState());
      expect(projC.verifiedLabTopicIds.sort()).toEqual(['B6', 'B8']);
      expect(projC.xp).toBe(240);
      expect(getTopicEvidenceStatus(ctrlC.getState(), 'B8')).toBe('verified');
      expect(projC.evidenceByTopic['B8']?.deltaRateMm3PerMin).toBe(ev.deltaRateMm3PerMin);
    }

    // Order 2: A starts B6, B commits verified B8 while A's read is paused
    {
      const shared = new MockStorage();
      seedInitialV2(shared);
      const storageA = new InterleavingStorage(shared);
      const ctrlA = new ProgressStoreController(storageA);
      const ctrlB = new ProgressStoreController(shared);

      storageA.armOnce(() => {
        const rb = ctrlB.commit({ type: 'complete-lab', topicId: 'B8', evidence: ev, at: 6000 });
        expect(rb.ok).toBe(true);
        expect(rb.xpAdded).toBe(120);
      });
      const ra = ctrlA.commit({ type: 'complete-lab', topicId: 'B6', at: 6000 });
      expect(ra.ok).toBe(true);
      expect(ra.xpAdded).toBe(120);

      const ctrlC = new ProgressStoreController(shared);
      const projC = projectToPlayerProgress(ctrlC.getState());
      expect(projC.verifiedLabTopicIds.sort()).toEqual(['B6', 'B8']);
      expect(projC.xp).toBe(240);
      expect(getTopicEvidenceStatus(ctrlC.getState(), 'B8')).toBe('verified');
      expect(projC.evidenceByTopic['B8']?.variedFactor).toBe('airflow');
    }
  });

  it('deduplicates concurrent identical reward completions under forced overlap to exact 120 XP', () => {
    const shared = new MockStorage();
    seedInitialV2(shared);
    const storageA = new InterleavingStorage(shared);
    const ctrlA = new ProgressStoreController(storageA);
    const ctrlB = new ProgressStoreController(shared);

    storageA.armOnce(() => {
      ctrlB.commit({ type: 'complete-lab', topicId: 'B6', at: 7000 });
    });
    ctrlA.commit({ type: 'complete-lab', topicId: 'B6', at: 7000 });

    const ctrlC = new ProgressStoreController(shared);
    const projC = projectToPlayerProgress(ctrlC.getState());
    expect(projC.verifiedLabTopicIds).toEqual(['B6']);
    expect(projC.xp).toBe(120);
  });

  it('isolates preference changes (soundEnabled) from scoring under forced overlap in both orders', () => {
    // Order 1: A commits B6, stale B toggles sound during overlap at tie timestamp
    {
      const shared = new MockStorage();
      seedInitialV2(shared);
      const storageA = new InterleavingStorage(shared);
      const ctrlA = new ProgressStoreController(storageA);
      const ctrlB = new ProgressStoreController(shared);

      storageA.armOnce(() => {
        ctrlB.commit({ type: 'set-sound', enabled: false, at: 8000 });
      });
      ctrlA.commit({ type: 'complete-lab', topicId: 'B6', at: 8000 });

      const ctrlC = new ProgressStoreController(shared);
      const projC = projectToPlayerProgress(ctrlC.getState());
      expect(projC.verifiedLabTopicIds).toEqual(['B6']);
      expect(projC.xp).toBe(120);
      expect(projC.soundEnabled).toBe(false);
    }

    // Order 2: B starts sound toggle, A commits B6 during overlap at tie timestamp
    {
      const shared = new MockStorage();
      seedInitialV2(shared);
      const storageB = new InterleavingStorage(shared);
      const ctrlA = new ProgressStoreController(shared);
      const ctrlB = new ProgressStoreController(storageB);

      storageB.armOnce(() => {
        ctrlA.commit({ type: 'complete-lab', topicId: 'B6', at: 8000 });
      });
      ctrlB.commit({ type: 'set-sound', enabled: false, at: 8000 });

      const ctrlC = new ProgressStoreController(shared);
      const projC = projectToPlayerProgress(ctrlC.getState());
      expect(projC.verifiedLabTopicIds).toEqual(['B6']);
      expect(projC.xp).toBe(120);
      expect(projC.soundEnabled).toBe(false);
    }
  });

  it('aligns reward acknowledgment with durable state on storage failures, handles repeated retry, and flushes cleanly without duplicates', () => {
    const storage = new MockStorage();
    const ctrl = new ProgressStoreController(storage);

    // Block persistence for two pending writes
    storage.failWrites = true;
    const fail1 = ctrl.commit({ type: 'complete-lab', topicId: 'B6', at: 100 });
    expect(fail1.ok).toBe(false);
    expect(fail1.xpAdded).toBe(0); // Durable XP added is 0 until persisted!
    expect(fail1.saveStatus.state).toBe('error');
    expect(fail1.saveStatus.pendingCount).toBe(1);
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(0);

    const fail2 = ctrl.commit({ type: 'complete-lab', topicId: 'B3', at: 200 });
    expect(fail2.ok).toBe(false);
    expect(fail2.xpAdded).toBe(0);
    expect(fail2.saveStatus.state).toBe('error');
    expect(fail2.saveStatus.pendingCount).toBe(2);
    expect(fail2.saveStatus.message).toMatch(/2 pending progress updates/i);
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(0);

    // Repeated retry while storage is STILL unavailable -> keeps both pending, stays honest
    const failedRetry = ctrl.retrySave();
    expect(failedRetry.ok).toBe(false);
    expect(failedRetry.saveStatus.state).toBe('error');
    expect(failedRetry.saveStatus.pendingCount).toBe(2);
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(0);

    // Restore persistence and retry -> both flush durably with exact 240 XP and zero duplicates
    storage.failWrites = false;
    const retried = ctrl.retrySave();
    expect(retried.ok).toBe(true);
    expect(retried.flushedCount).toBe(2);
    expect(retried.saveStatus.state).toBe('saved');
    expect(retried.saveStatus.pendingCount).toBe(0);
    expect(retried.saveStatus.message).toBeNull();
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(240);

    // Second idempotent retry adds 0
    const repeatRetry = ctrl.retrySave();
    expect(repeatRetry.ok).toBe(true);
    expect(repeatRetry.flushedCount).toBe(0);

    // Cold reload without any repair action sees both topics and exact 240 XP
    const reloaded = projectToPlayerProgress(new ProgressStoreController(storage).getState());
    expect(reloaded.xp).toBe(240);
    expect(reloaded.verifiedLabTopicIds.sort()).toEqual(['B3', 'B6']);

    // Unavailable (null) storage never fakes durable XP and exposes explicit retry state
    const unavailableCtrl = new ProgressStoreController(null);
    expect(unavailableCtrl.getSaveStatus().state).toBe('error');
    const unavailCommit = unavailableCtrl.commit({ type: 'complete-lab', topicId: 'B6', at: 900 });
    expect(unavailCommit.ok).toBe(false);
    expect(unavailCommit.xpAdded).toBe(0);
    expect(unavailCommit.saveStatus.state).toBe('error');
    expect(unavailCommit.saveStatus.pendingCount).toBe(1);
    expect(unavailCommit.saveStatus.pendingXp).toBe(120);
    expect(projectToPlayerProgress(unavailableCtrl.getState()).xp).toBe(0);
  });

  it('maintains compatibility with an open valid v1 profile, keeps legacy B8 historical until verified, and awards B8 at most once on cold reload', () => {
    const storage = new MockStorage();
    const v1Fixture = {
      started: true,
      xp: 640, // B3 (120) + legacy B8 (120) + q6 (400)
      completedLabTopicIds: ['B3', 'B8'],
      masteredTopicIds: [],
      forgedSynergyIds: [],
      completedQuestIds: ['q6'],
      activeQuestId: 'q1',
      visitedDistrictIds: ['biodome'],
      soundEnabled: true,
      showExtendedOnly: false,
    };
    storage.setItem(STORAGE_KEY_V1, JSON.stringify(v1Fixture));

    const ctrl = new ProgressStoreController(storage);
    const beforeVerify = projectToPlayerProgress(ctrl.getState());
    expect(beforeVerify.xp).toBe(640);
    expect(beforeVerify.completedQuestIds).toContain('q6');
    expect(getTopicEvidenceStatus(ctrl.getState(), 'B3')).toBe('verified');
    expect(getTopicEvidenceStatus(ctrl.getState(), 'B8')).toBe('historical-v1');

    // v1 key remains intact & valid for an open legacy profile, and muting audio persists cleanly across cold reload
    expect(storage.getItem(STORAGE_KEY_V1)).not.toBeNull();
    ctrl.commit({ type: 'set-sound', enabled: false, at: 400 });

    // Completing B6 does NOT auto-complete q1 while B8 is still historical-v1
    const b6Res = ctrl.commit({ type: 'complete-lab', topicId: 'B6', at: 500 });
    expect(b6Res.ok).toBe(true);
    expect(b6Res.xpAdded).toBe(120);
    const afterB6Cold = new ProgressStoreController(storage);
    expect(projectToPlayerProgress(afterB6Cold.getState()).xp).toBe(760);
    expect(projectToPlayerProgress(afterB6Cold.getState()).soundEnabled).toBe(false);
    expect(projectToPlayerProgress(afterB6Cold.getState()).completedQuestIds).not.toContain('q1');
    expect(getTopicEvidenceStatus(afterB6Cold.getState(), 'B8')).toBe('historical-v1');

    // Genuine B8 potometer verification adds evidence, awards 0 duplicate B8 XP, and resolves q1 (+450 XP)
    const ev = makeValidB8Evidence();
    const verifyRes = afterB6Cold.commit({
      type: 'complete-lab',
      topicId: 'B8',
      evidence: ev,
      at: 600,
    });
    expect(verifyRes.ok).toBe(true);
    expect(verifyRes.verifiedLegacyUpgrade).toBe(true);
    expect(verifyRes.xpAdded).toBe(450); // Only q1 quest reward; 0 duplicate B8 lab reward!

    // Cold reload with NO repair action retains exact 1210 XP, verified B8 evidence, q1 + q6, and muted audio
    const coldReload = new ProgressStoreController(storage);
    const proj = projectToPlayerProgress(coldReload.getState());
    expect(proj.xp).toBe(1210);
    expect(proj.verifiedLabTopicIds).toContain('B8');
    expect(proj.historicalUnverifiedLabIds).not.toContain('B8');
    expect(proj.evidenceByTopic['B8']?.variedFactor).toBe('airflow');
    expect(proj.completedQuestIds).toContain('q1');
    expect(proj.completedQuestIds).toContain('q6');
    expect(proj.soundEnabled).toBe(false);
  });

  // =========================================================================
  // Round 1.2 — Durable Intentional Reset Across Tabs, Pending Retries & Legacy
  // =========================================================================

  it('keeps an intentional reset durable when a stale tab toggles sound (live and frozen reads) and across reload + further preference changes', () => {
    const shared = new MockStorage();
    const ctrlA = new ProgressStoreController(shared);
    ctrlA.commit({ type: 'start-game', at: 100 });
    ctrlA.commit({ type: 'complete-lab', topicId: 'B3', at: 200 });
    ctrlA.commit({ type: 'complete-lab', topicId: 'B6', at: 300 });
    ctrlA.commit({ type: 'complete-lab', topicId: 'B8', evidence: makeValidB8Evidence(), at: 400 });

    const before = projectToPlayerProgress(ctrlA.getState());
    expect(before.xp).toBe(810);
    expect(before.completedQuestIds).toEqual(['q1']);
    expect(before.verifiedLabTopicIds.sort()).toEqual(['B3', 'B6', 'B8']);
    expect(before.evidenceByTopic['B8']?.variedFactor).toBe('airflow');

    // Open stale tab B (live) and stale tab B2 (with frozen pre-reset reads)
    const ctrlB = new ProgressStoreController(shared);
    const frozenB2Snap = new Map<string, string>();
    for (const k of [
      'solara-isle:v2:ev:lab:B3',
      'solara-isle:v2:ev:lab:B6',
      'solara-isle:v2:ev:lab:B8',
      'solara-isle:v2:ev:quest:q1',
      'solara-isle:v2:evidence:B8',
      'solara-isle:v2:pref:started',
      'solara-isle:v2:pref:activeQuestId',
    ]) {
      const v = shared.getItem(k);
      if (v !== null) frozenB2Snap.set(k, v);
    }
    const frozenB2Storage: StorageLike = {
      getItem: (k) => frozenB2Snap.get(k) ?? null,
      setItem: (k, v) => shared.setItem(k, v),
      removeItem: (k) => shared.removeItem(k),
    };
    const ctrlB2 = new ProgressStoreController(frozenB2Storage);
    expect(projectToPlayerProgress(ctrlB.getState()).xp).toBe(810);

    // Tab A performs intentional reset
    const resetRes = ctrlA.reset(1000);
    expect(projectToPlayerProgress(ctrlA.getState()).xp).toBe(0);
    expect(Object.keys(ctrlA.getState().events)).toEqual([]);
    expect(ctrlA.getState().evidenceByTopic['B8']).toBeUndefined();
    expect(resetRes).toBeDefined();

    // Stale Tab B toggles ONLY sound (without having received StorageEvent first)
    const soundRes = ctrlB.commit({ type: 'set-sound', enabled: false, at: 1100 });
    expect(soundRes.ok).toBe(true);
    expect(projectToPlayerProgress(ctrlB.getState()).xp).toBe(0);

    // Cold third tab C reads directly from disk: must remain 0 XP, no q1, no labs, no B8 evidence, muted sound
    const coldC1 = new ProgressStoreController(shared);
    const projC1 = projectToPlayerProgress(coldC1.getState());
    expect(projC1.xp).toBe(0);
    expect(projC1.completedQuestIds).toEqual([]);
    expect(projC1.completedLabTopicIds).toEqual([]);
    expect(projC1.verifiedLabTopicIds).toEqual([]);
    expect(projC1.evidenceByTopic['B8']).toBeUndefined();
    expect(projC1.soundEnabled).toBe(false);
    expect(projC1.activeQuestId).toBe('q1');

    // Even if a second stale tab B2 executes a pref toggle with pre-reset cached state + frozen read, cold reload stays clear
    ctrlB2.commit({ type: 'set-sound', enabled: true, at: 1200 });
    const coldC2 = new ProgressStoreController(shared);
    const projC2 = projectToPlayerProgress(coldC2.getState());
    expect(projC2.xp).toBe(0);
    expect(projC2.completedQuestIds).toEqual([]);
    expect(projC2.completedLabTopicIds).toEqual([]);
    expect(projC2.evidenceByTopic['B8']).toBeUndefined();
    expect(projC2.soundEnabled).toBe(true);
  });

  it('drops pre-reset pending retries in both orderings around a legitimate post-reset lab and awards post-reset credit once', () => {
    // Ordering 1: Reset -> late retry of pre-reset pending B3 -> legitimate post-reset B6 + duplicate B6 attempt
    {
      const shared = new MockStorage();
      const ctrlA = new ProgressStoreController(shared);
      ctrlA.commit({ type: 'complete-lab', topicId: 'B6', at: 100 });
      ctrlA.commit({ type: 'complete-lab', topicId: 'B8', evidence: makeValidB8Evidence(), at: 200 });

      // Tab B fails to save B3 BEFORE reset
      let failB = true;
      const failWrapperB: StorageLike = {
        getItem: (k) => shared.getItem(k),
        setItem: (k, v) => {
          if (failB) throw new Error('QuotaExceededError');
          shared.setItem(k, v);
        },
        removeItem: (k) => {
          if (failB) throw new Error('QuotaExceededError');
          shared.removeItem(k);
        },
      };
      const ctrlB = new ProgressStoreController(failWrapperB);
      const pendingPreReset = ctrlB.commit({ type: 'complete-lab', topicId: 'B3', at: 300 });
      expect(pendingPreReset.ok).toBe(false);
      expect(pendingPreReset.saveStatus.pendingCount).toBe(1);

      // Tab A resets durably
      ctrlA.reset(1000);
      expect(projectToPlayerProgress(new ProgressStoreController(shared).getState()).xp).toBe(0);

      // Storage recovers in Tab B and stale pre-reset B3 is retried late -> MUST be discarded!
      failB = false;
      const lateRetry = ctrlB.retrySave();
      expect(lateRetry.ok).toBe(true);
      expect(projectToPlayerProgress(ctrlB.getState()).xp).toBe(0);
      expect(projectToPlayerProgress(new ProgressStoreController(shared).getState()).xp).toBe(0);

      // Legitimate post-reset lab B6 earns 120 XP once
      const postB6 = ctrlA.commit({ type: 'complete-lab', topicId: 'B6', at: 1100 });
      expect(postB6.ok).toBe(true);
      expect(postB6.xpAdded).toBe(120);

      // Duplicate same-reward B6 attempt adds 0 XP (from both A and B)
      const dupA = ctrlA.commit({ type: 'complete-lab', topicId: 'B6', at: 1150 });
      expect(dupA.ok).toBe(true);
      expect(dupA.xpAdded).toBe(0);
      const dupB = ctrlB.commit({ type: 'complete-lab', topicId: 'B6', at: 1150 });
      expect(dupB.ok).toBe(true);
      expect(dupB.xpAdded).toBe(0);

      const cold = projectToPlayerProgress(new ProgressStoreController(shared).getState());
      expect(cold.xp).toBe(120);
      expect(cold.verifiedLabTopicIds).toEqual(['B6']);
      expect(cold.completedQuestIds).toEqual([]);
      expect(cold.evidenceByTopic['B8']).toBeUndefined();
    }

    // Ordering 2: Reset -> legitimate post-reset B6 -> late retry of pre-reset pending B3 + frozen stale B6/B8 write
    {
      const shared = new MockStorage();
      const ctrlA = new ProgressStoreController(shared);
      ctrlA.commit({ type: 'complete-lab', topicId: 'B3', at: 100 });
      ctrlA.commit({ type: 'complete-lab', topicId: 'B6', at: 200 });
      ctrlA.commit({ type: 'complete-lab', topicId: 'B8', evidence: makeValidB8Evidence(), at: 300 });
      expect(projectToPlayerProgress(ctrlA.getState()).xp).toBe(810);

      let failB = true;
      const failWrapperB: StorageLike = {
        getItem: (k) => shared.getItem(k),
        setItem: (k, v) => {
          if (failB) throw new Error('QuotaExceededError');
          shared.setItem(k, v);
        },
        removeItem: (k) => {
          if (failB) throw new Error('QuotaExceededError');
          shared.removeItem(k);
        },
      };
      const ctrlB = new ProgressStoreController(failWrapperB);
      expect(ctrlB.commit({ type: 'complete-lab', topicId: 'C7', at: 400 }).ok).toBe(false);

      // Also keep a frozen-read stale controller C from pre-reset epoch 0
      const frozenSnap = new Map<string, string>();
      const snapshotKeys = [
        'solara-isle:v2:ev:lab:B3',
        'solara-isle:v2:ev:lab:B6',
        'solara-isle:v2:ev:lab:B8',
        'solara-isle:v2:ev:quest:q1',
        'solara-isle:v2:evidence:B8',
      ];
      for (const k of snapshotKeys) {
        const v = shared.getItem(k);
        if (v !== null) frozenSnap.set(k, v);
      }
      const frozenStorage: StorageLike = {
        getItem: (k) => frozenSnap.get(k) ?? null,
        setItem: (k, v) => shared.setItem(k, v),
        removeItem: (k) => shared.removeItem(k),
      };
      const ctrlFrozen = new ProgressStoreController(frozenStorage);

      // Tab A resets durably, THEN earns legitimate post-reset B6 (120 XP)
      ctrlA.reset(1000);
      const postB6 = ctrlA.commit({ type: 'complete-lab', topicId: 'B6', at: 1100 });
      expect(postB6.ok).toBe(true);
      expect(postB6.xpAdded).toBe(120);

      // Now Tab B recovers and retries stale pre-reset C7, AND frozen Tab C writes stale pre-reset C1
      failB = false;
      const lateRetry = ctrlB.retrySave();
      expect(lateRetry.ok).toBe(true);
      ctrlFrozen.commit({ type: 'complete-lab', topicId: 'C1', at: 1200 });

      // Cold reload MUST retain ONLY legitimate post-reset B6 (120 XP) — never resurrect B3/B8/q1/C7/C1 and never clobber post-reset B6!
      const cold = projectToPlayerProgress(new ProgressStoreController(shared).getState());
      expect(cold.xp).toBe(120);
      expect(cold.verifiedLabTopicIds).toEqual(['B6']);
      expect(cold.completedLabTopicIds).toEqual(['B6']);
      expect(cold.completedQuestIds).toEqual([]);
      expect(cold.evidenceByTopic['B8']).toBeUndefined();
    }
  });

  it('keeps legacy v1 readable without reset, blocks legacy v1 resurrection after a confirmed reset, and lets post-reset B8 earn 120 XP once', () => {
    const shared = new MockStorage();
    const v1Fixture = {
      started: true,
      xp: 640,
      completedLabTopicIds: ['B3', 'B8'],
      masteredTopicIds: [],
      forgedSynergyIds: [],
      completedQuestIds: ['q6'],
      activeQuestId: 'q1',
      visitedDistrictIds: ['biodome'],
      soundEnabled: true,
      showExtendedOnly: false,
    };
    shared.setItem(STORAGE_KEY_V1, JSON.stringify(v1Fixture));

    // Without reset: legacy v1 is readable with 640 XP and historical B8
    const beforeReset = new ProgressStoreController(shared);
    expect(projectToPlayerProgress(beforeReset.getState()).xp).toBe(640);
    expect(getTopicEvidenceStatus(beforeReset.getState(), 'B8')).toBe('historical-v1');

    // Confirmed reset clears legacy v1 durably
    beforeReset.reset(1000);
    expect(projectToPlayerProgress(beforeReset.getState()).xp).toBe(0);
    expect(getTopicEvidenceStatus(beforeReset.getState(), 'B8')).toBe('incomplete');
    expect(shared.getItem(STORAGE_KEY_V1)).toBeNull();

    // Even if an open legacy v1 tab writes the old v1 snapshot back to storage, reset boundary keeps profile clear!
    shared.setItem(STORAGE_KEY_V1, JSON.stringify(v1Fixture));
    const coldAfterStaleV1 = new ProgressStoreController(shared);
    const projCleared = projectToPlayerProgress(coldAfterStaleV1.getState());
    expect(projCleared.xp).toBe(0);
    expect(projCleared.completedLabTopicIds).toEqual([]);
    expect(projCleared.completedQuestIds).toEqual([]);
    expect(getTopicEvidenceStatus(coldAfterStaleV1.getState(), 'B8')).toBe('incomplete');

    // Legitimate post-reset B8 now earns 120 XP once with genuine potometer evidence
    const postB8 = coldAfterStaleV1.commit({
      type: 'complete-lab',
      topicId: 'B8',
      evidence: makeValidB8Evidence(),
      at: 1200,
    });
    expect(postB8.ok).toBe(true);
    expect(postB8.xpAdded).toBe(120);
    expect(postB8.verifiedLegacyUpgrade).toBe(false);

    // Repeating B8 post-reset awards 0 further XP
    const dupB8 = coldAfterStaleV1.commit({
      type: 'complete-lab',
      topicId: 'B8',
      evidence: makeValidB8Evidence(),
      at: 1300,
    });
    expect(dupB8.xpAdded).toBe(0);

    const coldFinal = new ProgressStoreController(shared);
    const projFinal = projectToPlayerProgress(coldFinal.getState());
    expect(projFinal.xp).toBe(120);
    expect(projFinal.verifiedLabTopicIds).toEqual(['B8']);
    expect(projFinal.historicalUnverifiedLabIds).toEqual([]);
    expect(projFinal.completedQuestIds).toEqual([]);
    expect(projFinal.evidenceByTopic['B8']?.variedFactor).toBe('airflow');
  });

  it('handles reset after a failed operation and recovers honestly from a failed reset on retry', () => {
    const storage = new MockStorage();
    const ctrl = new ProgressStoreController(storage);
    expect(ctrl.commit({ type: 'complete-lab', topicId: 'B6', at: 100 }).ok).toBe(true);
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(120);

    // Fail a lab write (B3 queued), then restore storage and reset -> pre-reset pending B3 is discarded & reset saves cleanly
    storage.failWrites = true;
    const failedB3 = ctrl.commit({ type: 'complete-lab', topicId: 'B3', at: 200 });
    expect(failedB3.ok).toBe(false);
    expect(ctrl.getPendingCount()).toBe(1);

    // Attempt reset while storage is STILL failing -> must NOT falsely claim saved, must queue reset & drop old pending B3
    ctrl.reset(300);
    expect(ctrl.getSaveStatus().state).toBe('error');
    expect(ctrl.getSaveStatus().pendingCount).toBe(1);
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(120); // Durable state still reflects disk (B6) until reset persists

    // Repeated retry while still failing stays honest
    const stillFailing = ctrl.retrySave();
    expect(stillFailing.ok).toBe(false);
    expect(stillFailing.saveStatus.state).toBe('error');
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(120);

    // Restore persistence and click Retry Save -> queued reset persists durably, B3 never replays, cold reload is 0 XP
    storage.failWrites = false;
    const recovered = ctrl.retrySave();
    expect(recovered.ok).toBe(true);
    expect(recovered.saveStatus.state).toBe('saved');
    expect(recovered.saveStatus.pendingCount).toBe(0);
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(0);

    // Cold reload is cleanly 0 XP after recovered reset
    const cold = projectToPlayerProgress(new ProgressStoreController(storage).getState());
    expect(cold.xp).toBe(0);
    expect(cold.completedLabTopicIds).toEqual([]);
    expect(cold.completedQuestIds).toEqual([]);

    // Also verify reset immediately AFTER a failed operation once storage recovers:
    // pre-reset pending lab is discarded cleanly and reset persists with 0 pending items
    expect(ctrl.commit({ type: 'complete-lab', topicId: 'B6', at: 400 }).ok).toBe(true);
    storage.failWrites = true;
    expect(ctrl.commit({ type: 'complete-lab', topicId: 'B3', at: 500 }).ok).toBe(false);
    expect(ctrl.getPendingCount()).toBe(1);
    storage.failWrites = false;
    const healthyReset = ctrl.reset(600);
    expect(healthyReset.ok).toBe(true);
    expect(healthyReset.saveStatus.state).toBe('saved');
    expect(healthyReset.saveStatus.pendingCount).toBe(0);
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(0);
    const cold2 = projectToPlayerProgress(new ProgressStoreController(storage).getState());
    expect(cold2.xp).toBe(0);
    expect(cold2.completedLabTopicIds).toEqual([]);
    expect(cold2.completedQuestIds).toEqual([]);
  });
});
