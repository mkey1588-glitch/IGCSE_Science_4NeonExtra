import { describe, expect, it } from 'vitest';
import {
  ProgressStoreController,
  STORAGE_KEY_V1,
  STORAGE_KEY_V2,
  StorageLike,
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
}

function makeValidB8Evidence() {
  const r1 = createB8PotometerReading(B8_DEFAULTS, 1, '2026-11-30T10:00:00.000Z');
  const r2 = createB8PotometerReading({ ...B8_DEFAULTS, airflow: 3.0 }, 2, '2026-11-30T10:01:00.000Z');
  const res = evaluateB8Evidence([r1, r2], '2026-11-30T10:01:00.000Z');
  if (!res.evidence) throw new Error('Expected valid B8 evidence');
  return res.evidence;
}

describe('Durable Event-Sourced Multi-Tab Progress Store', () => {
  it('requires genuine potometer evidence for B8, awards 120 XP once, and adds 0 XP on replay', () => {
    const storage = new MockStorage();
    const ctrl = new ProgressStoreController(storage);

    // Reject B8 without valid evidence
    const rejected = ctrl.commit({ type: 'complete-lab', topicId: 'B8', at: 1000 });
    expect(rejected.ok).toBe(false);
    expect(rejected.xpAdded).toBe(0);
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(0);
    expect(getTopicEvidenceStatus(ctrl.getState(), 'B8')).toBe('incomplete');

    // First valid B8 record awards exactly 120 XP
    const ev = makeValidB8Evidence();
    const first = ctrl.commit({ type: 'complete-lab', topicId: 'B8', evidence: ev, at: 2000 });
    expect(first.ok).toBe(true);
    expect(first.xpAdded).toBe(120);
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(120);
    expect(getTopicEvidenceStatus(ctrl.getState(), 'B8')).toBe('verified');

    // Replay adds 0 additional XP
    const replay = ctrl.commit({ type: 'complete-lab', topicId: 'B8', evidence: ev, at: 3000 });
    expect(replay.xpAdded).toBe(0);
    expect(projectToPlayerProgress(ctrl.getState()).xp).toBe(120);

    // Survives fresh reload
    const reloaded = new ProgressStoreController(storage);
    const proj = projectToPlayerProgress(reloaded.getState());
    expect(proj.xp).toBe(120);
    expect(proj.verifiedLabTopicIds).toContain('B8');
    expect(proj.evidenceByTopic['B8']?.variedFactor).toBe('airflow');
  });

  it('preserves B6 and exact XP when a stale second tab toggles audio', () => {
    const sharedStorage = new MockStorage();
    const tabA = new ProgressStoreController(sharedStorage);
    const tabB = new ProgressStoreController(sharedStorage);

    // Both start at identical 0 XP state; Tab A completes B6
    tabA.commit({ type: 'start-game', at: 100 });
    const resA = tabA.commit({ type: 'complete-lab', topicId: 'B6', at: 200 });
    expect(resA.xpAdded).toBe(120);

    // Stale Tab B (has not received storage event yet) toggles audio off
    tabB.commit({ type: 'set-sound', enabled: false, at: 300 });

    // Reload both tabs from shared storage
    const reloadA = projectToPlayerProgress(new ProgressStoreController(sharedStorage).getState());
    const reloadB = projectToPlayerProgress(new ProgressStoreController(sharedStorage).getState());

    expect(reloadA.xp).toBe(120);
    expect(reloadA.verifiedLabTopicIds).toContain('B6');
    expect(reloadA.soundEnabled).toBe(false);
    expect(reloadB).toEqual(reloadA);
  });

  it('preserves distinct completions across two tabs in BOTH commit orders and deduplicates identical rewards', () => {
    // Order 1: A commits B6, then B commits B3
    const storage1 = new MockStorage();
    const tabA1 = new ProgressStoreController(storage1);
    const tabB1 = new ProgressStoreController(storage1);
    tabA1.commit({ type: 'complete-lab', topicId: 'B6', at: 100 });
    tabB1.commit({ type: 'complete-lab', topicId: 'B3', at: 200 });
    const proj1 = projectToPlayerProgress(new ProgressStoreController(storage1).getState());
    expect(proj1.xp).toBe(240);
    expect(proj1.verifiedLabTopicIds.sort()).toEqual(['B3', 'B6']);

    // Order 2: B commits B3, then A commits B6
    const storage2 = new MockStorage();
    const tabA2 = new ProgressStoreController(storage2);
    const tabB2 = new ProgressStoreController(storage2);
    tabB2.commit({ type: 'complete-lab', topicId: 'B3', at: 100 });
    tabA2.commit({ type: 'complete-lab', topicId: 'B6', at: 200 });
    const proj2 = projectToPlayerProgress(new ProgressStoreController(storage2).getState());
    expect(proj2.xp).toBe(240);
    expect(proj2.verifiedLabTopicIds.sort()).toEqual(['B3', 'B6']);

    // Duplicate reward submitted by both tabs adds 0 extra XP
    const storage3 = new MockStorage();
    const tabA3 = new ProgressStoreController(storage3);
    const tabB3 = new ProgressStoreController(storage3);
    tabA3.commit({ type: 'complete-lab', topicId: 'B6', at: 100 });
    tabB3.commit({ type: 'complete-lab', topicId: 'B6', at: 200 });
    const proj3 = projectToPlayerProgress(new ProgressStoreController(storage3).getState());
    expect(proj3.xp).toBe(120);
    expect(proj3.verifiedLabTopicIds).toEqual(['B6']);
  });

  it('queues two failed writes, reports accurate warning, and recovers both with zero duplicates on retry', () => {
    const storage = new MockStorage();
    const ctrl = new ProgressStoreController(storage);

    // Block persistence for two writes
    storage.failWrites = true;
    const fail1 = ctrl.commit({ type: 'complete-lab', topicId: 'B6', at: 100 });
    expect(fail1.ok).toBe(false);
    expect(fail1.saveStatus.state).toBe('error');
    expect(fail1.saveStatus.pendingCount).toBe(1);

    const fail2 = ctrl.commit({ type: 'complete-lab', topicId: 'B3', at: 200 });
    expect(fail2.ok).toBe(false);
    expect(fail2.saveStatus.state).toBe('error');
    expect(fail2.saveStatus.pendingCount).toBe(2);
    expect(fail2.saveStatus.message).toMatch(/2 pending progress updates/i);
    expect(storage.getItem(STORAGE_KEY_V2)).toBeNull();

    // Restore persistence and retry
    storage.failWrites = false;
    const retried = ctrl.retrySave();
    expect(retried.ok).toBe(true);
    expect(retried.flushedCount).toBe(2);
    expect(retried.saveStatus.state).toBe('saved');
    expect(retried.saveStatus.pendingCount).toBe(0);
    expect(retried.saveStatus.message).toBeNull();

    // Verify clean reload has both topics and exact 240 XP with zero duplicates
    const reloaded = projectToPlayerProgress(new ProgressStoreController(storage).getState());
    expect(reloaded.xp).toBe(240);
    expect(reloaded.verifiedLabTopicIds.sort()).toEqual(['B3', 'B6']);
  });

  it('migrates legacy v1 fixtures retaining XP & quest state, flags legacy B8 as historical, and awards 0 duplicate XP upon genuine verification', () => {
    const storage = new MockStorage();
    storage.setItem(
      STORAGE_KEY_V1,
      JSON.stringify({
        started: true,
        xp: 640, // e.g., B3 (120) + B8 legacy (120) + q6 (400)
        completedLabTopicIds: ['B3', 'B8'],
        masteredTopicIds: [],
        forgedSynergyIds: [],
        completedQuestIds: ['q6'],
        activeQuestId: 'q1',
        visitedDistrictIds: ['biodome'],
        soundEnabled: true,
        showExtendedOnly: false,
      })
    );

    const ctrl = new ProgressStoreController(storage);
    const beforeVerify = projectToPlayerProgress(ctrl.getState());
    expect(beforeVerify.xp).toBe(640);
    expect(beforeVerify.completedQuestIds).toContain('q6');
    expect(getTopicEvidenceStatus(ctrl.getState(), 'B3')).toBe('verified');
    expect(getTopicEvidenceStatus(ctrl.getState(), 'B8')).toBe('historical-v1');

    // Completing B6 does NOT auto-complete q1 while B8 is only historical v1 credit!
    ctrl.commit({ type: 'complete-lab', topicId: 'B6', at: 500 });
    const afterB6 = projectToPlayerProgress(ctrl.getState());
    expect(afterB6.xp).toBe(760);
    expect(afterB6.completedQuestIds).not.toContain('q1');

    // Completing genuine B8 potometer verifies B8 (+0 duplicate B8 XP!) and resolves q1 (+450 XP quest reward!)
    const ev = makeValidB8Evidence();
    const verifyRes = ctrl.commit({ type: 'complete-lab', topicId: 'B8', evidence: ev, at: 600 });
    expect(verifyRes.ok).toBe(true);
    expect(verifyRes.verifiedLegacyUpgrade).toBe(true);
    // Only q1's 450 XP bonus was added — 0 duplicate XP for B8!
    expect(verifyRes.xpAdded).toBe(450);

    const reloaded = projectToPlayerProgress(new ProgressStoreController(storage).getState());
    expect(reloaded.xp).toBe(1210); // 640 legacy + 120 B6 + 0 duplicate B8 + 450 q1
    expect(reloaded.verifiedLabTopicIds).toContain('B8');
    expect(reloaded.historicalUnverifiedLabIds).not.toContain('B8');
    expect(reloaded.completedQuestIds).toContain('q1');
    expect(reloaded.completedQuestIds).toContain('q6');
  });
});
