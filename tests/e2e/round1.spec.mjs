import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const TARGET_URL = process.env.TARGET_URL || 'http://127.0.0.1:5178/';
const CHROME_PATH =
  process.env.CHROME_PATH ||
  '/Users/paulrock/Library/Caches/ms-playwright/chromium-1254/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';

const V2_KEY = 'solara-isle-igcse-v2';
const V1_KEY = 'solara-isle-igcse-v1';

async function setSliderValue(locator, value) {
  await locator.fill(String(value));
}

async function seedStartedEmpty(page) {
  await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
  await page.evaluate(
    ([v1, v2]) => {
      localStorage.clear();
      localStorage.removeItem(v1);
      localStorage.setItem(
        v2,
        JSON.stringify({
          schemaVersion: 2,
          events: {},
          evidenceByTopic: {},
          prefs: {
            started: { value: true, updatedAt: 10 },
            soundEnabled: { value: true, updatedAt: 10 },
            activeQuestId: { value: 'q1', updatedAt: 10 },
            showExtendedOnly: { value: false, updatedAt: 10 },
          },
        })
      );
    },
    [V1_KEY, V2_KEY]
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="hud-xp"]');
}

/**
 * Installs a controlled transaction interleave on `page`:
 * Captures the current localStorage snapshot BEFORE another tab writes, and forces
 * `page`'s Storage.prototype.getItem / key / length reads to return ONLY that frozen
 * pre-interleave snapshot while allowing setItem writes to land directly in real localStorage.
 * This deterministically reproduces the exact cross-tab read-modify-write overlap in real Chromium!
 */
async function freezeReadsForInterleave(page) {
  await page.evaluate(() => {
    const snap = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k !== null) snap[k] = localStorage.getItem(k);
    }
    const snapKeys = Object.keys(snap);
    window.__interleaveOrigGetItem = Storage.prototype.getItem;
    window.__interleaveOrigKey = Storage.prototype.key;
    window.__interleaveOrigLength = Object.getOwnPropertyDescriptor(Storage.prototype, 'length');

    Storage.prototype.getItem = function (k) {
      if (this === window.localStorage) {
        return Object.prototype.hasOwnProperty.call(snap, k) ? snap[k] : null;
      }
      return window.__interleaveOrigGetItem.call(this, k);
    };
    Storage.prototype.key = function (idx) {
      if (this === window.localStorage) {
        return snapKeys[idx] ?? null;
      }
      return window.__interleaveOrigKey.call(this, idx);
    };
    Object.defineProperty(Storage.prototype, 'length', {
      configurable: true,
      get() {
        if (this === window.localStorage) return snapKeys.length;
        return window.__interleaveOrigLength?.get?.call(this) ?? 0;
      },
    });
  });
}

async function unfreezeReads(page) {
  await page.evaluate(() => {
    if (window.__interleaveOrigGetItem) {
      Storage.prototype.getItem = window.__interleaveOrigGetItem;
      delete window.__interleaveOrigGetItem;
    }
    if (window.__interleaveOrigKey) {
      Storage.prototype.key = window.__interleaveOrigKey;
      delete window.__interleaveOrigKey;
    }
    if (window.__interleaveOrigLength) {
      Object.defineProperty(Storage.prototype, 'length', window.__interleaveOrigLength);
      delete window.__interleaveOrigLength;
    }
  });
}

async function completeB6InUI(page) {
  await page.getByRole('button', { name: /Open B6/i }).click();
  await page.getByRole('slider', { name: /LED Light Intensity/i }).waitFor();
  await setSliderValue(page.getByRole('slider', { name: /Dissolved CO/i }), 0.15);
  await setSliderValue(page.getByRole('slider', { name: /Greenhouse Temperature/i }), 28);
  await setSliderValue(page.getByRole('slider', { name: /LED Light Intensity/i }), 100);
  await page.waitForTimeout(300);
}

async function completeB3InUI(page) {
  await page.getByRole('button', { name: /Open B3/i }).click();
  await page.getByRole('slider', { name: /External Seawater Salt Concentration/i }).waitFor();
  await setSliderValue(page.getByRole('slider', { name: /External Seawater Salt Concentration/i }), 0);
  await page.waitForTimeout(300);
}

async function completeB8InUI(page) {
  await page.getByRole('button', { name: /Open B8/i }).click();
  await page.getByRole('slider', { name: /Fan Airflow Speed/i }).waitFor();
  await page.getByTestId('record-b8-reading').click();
  await setSliderValue(page.getByRole('slider', { name: /Fan Airflow Speed/i }), 3.0);
  await page.getByTestId('record-b8-reading').click();
  await page.waitForTimeout(300);
}

async function runSuite() {
  const results = {};
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
  });

  try {
    // =========================================================================
    // 1. B8 Transpiration Investigation (incl. duplicate/confounded rejection) + B6
    // =========================================================================
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      const pageErrors = [];
      page.on('pageerror', (e) => pageErrors.push(e.message));
      page.setDefaultTimeout(12000);

      await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: 'domcontentloaded' });

      await page.getByRole('button', { name: /Launch Solara Isle Expedition/i }).click();
      await page.getByRole('button', { name: /IGCSE Codex/i }).click();
      await page.getByLabel(/Search IGCSE syllabus topics/i).fill('Transport in Plants');
      await page.getByRole('button', { name: /Launch B8/i }).click();

      const airflowSlider = page.getByRole('slider', { name: /Fan Airflow Speed/i });
      const humiditySlider = page.getByRole('slider', { name: /Relative Humidity/i });
      await airflowSlider.waitFor();

      assert.equal(await page.getByLabel(/LED Light Intensity/i).count(), 0);
      assert.equal(await page.getByLabel(/Dissolved CO/i).count(), 0);

      const chartTitle = await page.getByTestId('live-chart-title').textContent();
      assert.match(chartTitle || '', /Water Uptake Rate \(mm³\/min\)/i);

      // Duplicate identical readings must be rejected (0 XP)
      await page.getByRole('button', { name: /Reset apparatus controls/i }).click();
      await page.getByTestId('record-b8-reading').click();
      await page.getByTestId('record-b8-reading').click();
      assert.equal((await page.getByTestId('hud-xp').textContent())?.trim(), '0 XP');

      // Confounded reading (changing BOTH airflow AND humidity) must be rejected (0 XP)
      await page.getByRole('button', { name: /Clear potometer readings/i }).click();
      await page.getByTestId('record-b8-reading').click();
      await setSliderValue(airflowSlider, 3.0);
      await setSliderValue(humiditySlider, 30);
      await page.getByTestId('record-b8-reading').click();
      await page.waitForTimeout(200);
      assert.equal((await page.getByTestId('hud-xp').textContent())?.trim(), '0 XP');
      assert.match((await page.getByTestId('lab-mission-banner').textContent()) || '', /more than one variable changed/i);

      // Valid fair-test baseline -> higher airflow (consistent controls)
      await page.getByRole('button', { name: /Reset apparatus controls/i }).click();
      await page.getByTestId('record-b8-reading').click();
      const baselineRateText = await page.getByTestId('lab-telemetry-metrics').textContent();
      const baseRate = parseFloat(baselineRateText.match(/(\d+\.\d+) mm³\/min/)[1]);

      await setSliderValue(airflowSlider, 3.0);
      await page.waitForTimeout(250);
      const windyRate = parseFloat(
        (await page.getByTestId('lab-telemetry-metrics').textContent()).match(/(\d+\.\d+) mm³\/min/)[1]
      );
      assert.ok(windyRate > baseRate, `Higher wind (${windyRate}) must exceed baseline (${baseRate})`);

      await page.getByTestId('record-b8-reading').click();
      await page.getByTestId('b8-evidence-record').waitFor();
      assert.equal((await page.getByTestId('hud-xp').textContent())?.trim(), '120 XP');

      // Cold reload preserves B8 and 120 XP
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await page.getByTestId('hud-xp').textContent())?.trim(), '120 XP');

      // Higher humidity lowers uptake from BioDome quest route & replay adds 0 XP
      await page.getByRole('button', { name: /Open B8/i }).click();
      await page.getByRole('slider', { name: /Relative Humidity/i }).waitFor();
      await page.getByRole('button', { name: /Clear potometer readings/i }).click();
      await setSliderValue(airflowSlider, 0.5);
      await setSliderValue(humiditySlider, 60);
      await page.getByTestId('record-b8-reading').click();
      await setSliderValue(humiditySlider, 85);
      await page.waitForTimeout(250);
      const humidRate = parseFloat(
        (await page.getByTestId('lab-telemetry-metrics').textContent()).match(/(\d+\.\d+) mm³\/min/)[1]
      );
      assert.ok(humidRate < baseRate, `Higher humidity (${humidRate}) must decrease uptake below baseline (${baseRate})`);
      await page.getByTestId('record-b8-reading').click();
      assert.equal((await page.getByTestId('hud-xp').textContent())?.trim(), '120 XP');
      await page.getByRole('button', { name: /Exit Lab/i }).click();

      // B6 exact calibration: 55 bubbles/min at 30% light, 73 bubbles/min at 100% light
      await page.getByRole('button', { name: /Open B6/i }).click();
      await page.getByRole('slider', { name: /LED Light Intensity/i }).waitFor();
      await setSliderValue(page.getByRole('slider', { name: /Dissolved CO/i }), 0.15);
      await setSliderValue(page.getByRole('slider', { name: /Greenhouse Temperature/i }), 28);
      await setSliderValue(page.getByRole('slider', { name: /LED Light Intensity/i }), 30);
      await page.waitForTimeout(250);
      assert.match((await page.getByTestId('lab-telemetry-metrics').textContent()) || '', /55 bubbles\/min/);
      await setSliderValue(page.getByRole('slider', { name: /LED Light Intensity/i }), 100);
      await page.waitForTimeout(250);
      assert.match((await page.getByTestId('lab-telemetry-metrics').textContent()) || '', /73 bubbles\/min/);
      assert.equal((await page.getByTestId('hud-xp').textContent())?.trim(), '240 XP');
      assert.equal(pageErrors.length, 0);

      results.b8AndB6 = {
        pass: true,
        baseRate,
        windyRate,
        humidRate,
        b6At30: '55 bubbles/min',
        b6At100: '73 bubbles/min',
        xpAfterB8AndB6: 240,
      };
      await ctx.close();
    }

    // =========================================================================
    // 2. Real Two-Tab Controlled Transaction Interleave, Retry & Open V1 Profile
    // =========================================================================
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const tabA = await ctx.newPage();
      const tabB = await ctx.newPage();
      tabA.setDefaultTimeout(12000);
      tabB.setDefaultTimeout(12000);

      // 2a. Forced UI Overlap Order 1: Tab A freezes stale read -> Tab B commits B3 -> Tab A commits B6 -> Cold Tab C has BOTH & 240 XP!
      await seedStartedEmpty(tabA);
      await tabB.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
      await tabB.waitForSelector('[data-testid="hud-xp"]');

      await freezeReadsForInterleave(tabA);
      await completeB3InUI(tabB);
      assert.equal((await tabB.getByTestId('hud-xp').textContent())?.trim(), '120 XP');
      await completeB6InUI(tabA);
      assert.equal((await tabA.getByTestId('hud-xp').textContent())?.trim(), '120 XP');
      await unfreezeReads(tabA);

      // Cold third tab C directly from disk with NO further write
      const tabC1 = await ctx.newPage();
      await tabC1.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
      await tabC1.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await tabC1.getByTestId('hud-xp').textContent())?.trim(), '240 XP');
      await tabC1.close();

      // 2b. Forced UI Overlap Order 2 (Reverse) WITH Verified B8 Evidence + B6 -> Cold Tab C retains B8 evidence + B6 + 240 XP!
      await seedStartedEmpty(tabA);
      await tabB.reload({ waitUntil: 'domcontentloaded' });
      await tabB.waitForSelector('[data-testid="hud-xp"]');

      await freezeReadsForInterleave(tabB);
      await completeB8InUI(tabA);
      await tabA.getByTestId('b8-evidence-record').waitFor();
      assert.equal((await tabA.getByTestId('hud-xp').textContent())?.trim(), '120 XP');
      await completeB6InUI(tabB);
      await unfreezeReads(tabB);

      const tabC2 = await ctx.newPage();
      await tabC2.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
      await tabC2.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await tabC2.getByTestId('hud-xp').textContent())?.trim(), '240 XP');
      await tabC2.getByRole('button', { name: /Open B8/i }).click();
      await tabC2.getByTestId('b8-evidence-record').waitFor();
      await tabC2.getByTestId('lab-verified-badge').waitFor();
      await tabC2.close();

      // 2c. Forced UI Overlap: Concurrent Sound Toggle in stale Tab B while Tab A commits B6 -> Cold Tab C retains B6, 120 XP, and muted sound
      await seedStartedEmpty(tabA);
      await tabB.reload({ waitUntil: 'domcontentloaded' });
      await tabB.waitForSelector('[data-testid="hud-xp"]');
      await freezeReadsForInterleave(tabB);
      await completeB6InUI(tabA);
      await tabB.getByRole('button', { name: /Mute audio/i }).click();
      await tabB.waitForTimeout(200);
      await unfreezeReads(tabB);

      const tabC3 = await ctx.newPage();
      await tabC3.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
      await tabC3.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await tabC3.getByTestId('hud-xp').textContent())?.trim(), '120 XP');
      assert.equal(await tabC3.getByRole('button', { name: /Unmute audio/i }).getAttribute('aria-pressed'), 'true');
      await tabC3.close();

      // 2d. Browser Storage Failures + Multiple Pending Ops + Honest Durable XP + Repeated Retry!
      await seedStartedEmpty(tabA);
      await tabA.evaluate(() => {
        window.__origSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function () {
          throw new DOMException('Simulated quota full', 'QuotaExceededError');
        };
      });
      await completeB6InUI(tabA);
      // Must NOT falsely show VERIFIED or 120 durable XP while storage write failed!
      await tabA.getByTestId('lab-pending-badge').waitFor();
      assert.equal((await tabA.getByTestId('hud-xp').textContent())?.trim(), '0 XP');
      await tabA.getByRole('button', { name: /Exit Lab/i }).click();

      await completeB3InUI(tabA);
      await tabA.getByTestId('lab-pending-badge').waitFor();
      assert.equal((await tabA.getByTestId('hud-xp').textContent())?.trim(), '0 XP');
      await tabA.getByRole('button', { name: /Exit Lab/i }).click();

      const errBanner = tabA.getByTestId('storage-error-banner');
      await errBanner.waitFor();
      assert.match((await errBanner.textContent()) || '', /2 pending progress updates/i);
      assert.match((await tabA.getByTestId('hud-pending-xp').textContent()) || '', /\+240 pending/i);

      // Repeated retry while STILL failing -> warning & 0 durable XP remain honest!
      await tabA.getByRole('button', { name: /Retry Save/i }).click();
      await tabA.waitForTimeout(200);
      assert.equal(await errBanner.count(), 1);
      assert.equal((await tabA.getByTestId('hud-xp').textContent())?.trim(), '0 XP');

      // Restore storage and Retry Save -> both flush durably to 240 XP & survive cold reload!
      await tabA.evaluate(() => {
        Storage.prototype.setItem = window.__origSetItem;
      });
      await tabA.getByRole('button', { name: /Retry Save/i }).click();
      await tabA.waitForTimeout(250);
      assert.equal(await errBanner.count(), 0);
      assert.equal((await tabA.getByTestId('hud-xp').textContent())?.trim(), '240 XP');

      const tabC4 = await ctx.newPage();
      await tabC4.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
      await tabC4.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await tabC4.getByTestId('hud-xp').textContent())?.trim(), '240 XP');
      await tabC4.close();

      // 2e. Open Valid v1 Profile Compatibility + Cold Reload Without Repair Action
      await tabA.evaluate(
        ([v1]) => {
          localStorage.clear();
          localStorage.setItem(
            v1,
            JSON.stringify({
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
            })
          );
        },
        [V1_KEY]
      );
      await tabA.reload({ waitUntil: 'domcontentloaded' });
      await tabA.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await tabA.getByTestId('hud-xp').textContent())?.trim(), '640 XP');

      // Mute sound, verify v1 key still intact, verify B8 still historical, then verify B8 genuinely (+0 duplicate XP)
      await tabA.getByRole('button', { name: /Mute audio/i }).click();
      await tabA.getByRole('button', { name: /Open B8/i }).click();
      await tabA.getByTestId('b8-historical-notice').waitFor();
      await tabA.getByTestId('record-b8-reading').click();
      await setSliderValue(tabA.getByRole('slider', { name: /Fan Airflow Speed/i }), 3.0);
      await tabA.getByTestId('record-b8-reading').click();
      await tabA.getByTestId('lab-verified-badge').waitFor();
      await tabA.getByTestId('b8-evidence-record').waitFor();

      const tabC5 = await ctx.newPage();
      await tabC5.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
      await tabC5.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await tabC5.getByTestId('hud-xp').textContent())?.trim(), '640 XP');
      assert.equal(await tabC5.getByRole('button', { name: /Unmute audio/i }).getAttribute('aria-pressed'), 'true');
      const v1StillPresent = await tabC5.evaluate((k) => Boolean(localStorage.getItem(k)), V1_KEY);
      assert.equal(v1StillPresent, true, 'Legacy v1 key must remain intact for open v1 compatibility');
      await tabC5.close();

      results.multiTabOverlapAndDurability = {
        pass: true,
        overlapB3B6ColdReloadXp: 240,
        overlapB8B6ColdReloadXp: 240,
        overlapSoundB6Preserved: true,
        failedWriteHonestDurableXp: 0,
        recoveredRetryXp: 240,
        openV1ColdReloadXp: 640,
      };
      await ctx.close();
    }

    // =========================================================================
    // 3. Keyboard-Only Journey (Title -> Codex -> B8 -> Slider -> Save -> Return Focus)
    // =========================================================================
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      page.setDefaultTimeout(12000);
      await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: 'domcontentloaded' });

      await page.waitForSelector('button:has-text("Launch Solara Isle Expedition")');
      await page.keyboard.press('Enter');
      await page.waitForSelector('[data-testid="hud-xp"]');

      await page.keyboard.press('c');
      await page.waitForSelector('#codex-search');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'codex-search');

      await page.keyboard.type('Transport in Plants');
      let landedOnB8 = false;
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab');
        const label = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || '');
        if (/Launch B8/i.test(label)) {
          landedOnB8 = true;
          break;
        }
      }
      assert.ok(landedOnB8);
      await page.keyboard.press('Enter');
      await page.getByRole('slider', { name: /Fan Airflow Speed/i }).waitFor();

      await page.getByTestId('record-b8-reading').focus();
      await page.keyboard.press('Enter');

      const af = page.getByRole('slider', { name: /Fan Airflow Speed/i });
      await af.focus();
      const valBefore = parseFloat(await af.inputValue());
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
      const valAfter = parseFloat(await af.inputValue());
      assert.ok(valAfter > valBefore);

      await page.getByTestId('record-b8-reading').focus();
      await page.keyboard.press('Enter');
      await page.getByTestId('b8-evidence-record').waitFor();
      assert.equal((await page.getByTestId('hud-xp').textContent())?.trim(), '120 XP');

      await page.keyboard.press('Escape');
      await page.waitForSelector('#codex-search');
      await page.waitForTimeout(150);
      const returnLabel = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || '');
      assert.match(returnLabel, /Launch B8/i);

      results.keyboardNavigation = { pass: true, sliderBefore: valBefore, sliderAfter: valAfter, returnFocus: returnLabel };
      await ctx.close();
    }

    // =========================================================================
    // 4. Mobile Touch 390 x 844 Verification
    // =========================================================================
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
      const page = await ctx.newPage();
      page.setDefaultTimeout(12000);
      await seedStartedEmpty(page);

      const navSnapshot = await page.locator('header nav button').evaluateAll((els) =>
        els.map((el) => ({
          text: (el.innerText || '').trim(),
          aria: el.getAttribute('aria-label'),
        }))
      );
      const codexBtn = navSnapshot.find((b) => /Codex/i.test(b.aria || ''));
      assert.ok(codexBtn && /Codex/i.test(codexBtn.text));

      await page.getByRole('button', { name: /IGCSE Codex/i }).tap();
      await page.getByLabel(/Search IGCSE syllabus topics/i).fill('Transport in Plants');
      await page.getByRole('button', { name: /Launch B8/i }).tap();
      await page.getByTestId('live-chart').waitFor();

      const recordBtn = page.getByTestId('record-b8-reading');
      await recordBtn.scrollIntoViewIfNeeded();
      await recordBtn.tap();
      const af = page.getByRole('slider', { name: /Fan Airflow Speed/i });
      await af.scrollIntoViewIfNeeded();
      await setSliderValue(af, 2.5);
      await recordBtn.scrollIntoViewIfNeeded();
      await recordBtn.tap();
      await page.getByTestId('b8-evidence-record').scrollIntoViewIfNeeded();
      assert.ok(await page.getByTestId('b8-evidence-record').isVisible());

      await page.getByRole('button', { name: /Exit Lab/i }).tap();
      await page.waitForSelector('#codex-search');

      results.mobile390x844 = { pass: true, navSnapshot };
      await ctx.close();
    }

    // =========================================================================
    // 5. Synergy Nexus + Unrelated 3D Lab (C7 Titration) Smoke Test
    // =========================================================================
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.setDefaultTimeout(12000);
      await seedStartedEmpty(page);

      await page.getByRole('button', { name: /3D Synergy Nexus/i }).click();
      await page.getByText(/Cross-Discipline Bridges/i).waitFor();
      await page.getByRole('button', { name: /Evaporative Cooling Powers Tree Tops/i }).click();
      await page.getByRole('button', { name: /^B\./i }).click();
      await page.getByRole('button', { name: /Forge Cross-Disciplinary Synergy Bridge/i }).click();
      await page.getByText(/Watch the 3D filament glow emerald/i).waitFor();
      await page.getByRole('button', { name: /Close Synergy Nexus/i }).click();

      await page.getByRole('button', { name: /IGCSE Codex/i }).click();
      await page.getByLabel(/Search IGCSE syllabus topics/i).fill('Titration');
      await page.getByRole('button', { name: /Launch C7/i }).click();
      await setSliderValue(page.getByRole('slider', { name: /Volume of NaOH/i }), 25.0);
      await page.getByTestId('lab-verified-badge').waitFor();
      assert.equal(errors.length, 0);

      results.smoke3DNexusAndC7 = { pass: true, pageErrors: errors.length };
      await ctx.close();
    }

    // =========================================================================
    // 6. WebGL Disabled Fallback Path (B6 & B8 equivalent investigation)
    // =========================================================================
    {
      const noGlBrowser = await chromium.launch({
        executablePath: CHROME_PATH,
        headless: true,
        args: ['--disable-webgl', '--disable-webgl2', '--disable-gpu'],
      });
      const ctx = await noGlBrowser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.setDefaultTimeout(12000);

      await page.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: 'domcontentloaded' });

      await page.getByRole('button', { name: /Launch Solara Isle Expedition/i }).click();
      await page.getByTestId('island-2d-fallback').waitFor();

      await page.getByRole('button', { name: /IGCSE Codex/i }).tap();
      await page.getByLabel(/Search IGCSE syllabus topics/i).fill('B8');
      await page.getByRole('button', { name: /Launch B8/i }).tap();
      await page.getByTestId('fallback-b8-potometer').waitFor();
      await page.getByTestId('record-b8-reading').scrollIntoViewIfNeeded();
      await page.getByTestId('record-b8-reading').tap();
      await setSliderValue(page.getByRole('slider', { name: /Fan Airflow Speed/i }), 3.0);
      await page.getByTestId('record-b8-reading').tap();
      await page.getByTestId('b8-evidence-record').waitFor();
      await page.getByRole('button', { name: /Exit Lab/i }).tap();

      await page.getByLabel(/Search IGCSE syllabus topics/i).fill('B6');
      await page.getByRole('button', { name: /Launch B6/i }).tap();
      await page.getByTestId('fallback-b6-photosynthesis').waitFor();
      await setSliderValue(page.getByRole('slider', { name: /Dissolved CO/i }), 0.15);
      await setSliderValue(page.getByRole('slider', { name: /Greenhouse Temperature/i }), 28);
      await setSliderValue(page.getByRole('slider', { name: /LED Light Intensity/i }), 100);
      await page.waitForTimeout(200);
      assert.match((await page.getByTestId('lab-telemetry-metrics').textContent()) || '', /73 bubbles\/min/);
      await page.getByRole('button', { name: /Exit Lab/i }).tap();
      await page.getByRole('button', { name: /Close IGCSE Codex/i }).tap();

      assert.equal((await page.getByTestId('hud-xp').textContent())?.trim(), '240 XP');
      assert.equal(errors.length, 0);

      results.noWebGLFallback = { pass: true, xpEarned: 240, pageErrors: errors.length };
      await noGlBrowser.close();
    }

    // =========================================================================
    // 7. Round 1.2 — Durable Intentional Reset Across Tabs, Reloads & Recovery
    // =========================================================================
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const errors = [];
      const readDiskSummary = async (page) =>
        page.evaluate(() => {
          const eventIds = [];
          const evidenceIds = [];
          let resetEpoch = 0;
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k) continue;
            if (k === 'solara-isle:v2:reset') {
              try {
                resetEpoch = JSON.parse(localStorage.getItem(k) || '{}').epoch || 0;
              } catch {}
            } else if (/^solara-isle:v2:(?:e\d+:)?ev:/.test(k)) {
              eventIds.push(k.replace(/^solara-isle:v2:(?:e\d+:)?ev:/, ''));
            } else if (/^solara-isle:v2:(?:e\d+:)?evidence:/.test(k)) {
              evidenceIds.push(k.replace(/^solara-isle:v2:(?:e\d+:)?evidence:/, ''));
            }
          }
          const xpText = document.querySelector('[data-testid="hud-xp"]')?.textContent?.trim() || '';
          return {
            xpText,
            resetEpoch,
            eventIds: eventIds.sort(),
            evidenceIds: evidenceIds.sort(),
          };
        });

      const tabA = await ctx.newPage();
      tabA.on('pageerror', (e) => errors.push(e.message));
      tabA.setDefaultTimeout(12000);

      await tabA.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
      await tabA.evaluate(() => localStorage.clear());
      await tabA.reload({ waitUntil: 'domcontentloaded' });

      // 7a. Complete B3 (0 salt), B6 (28°C, 0.15% CO2, 100% LED), B8 (0.5 -> 3.0 m/s) => 810 XP + q1
      await tabA.getByRole('button', { name: /Launch Solara Isle Expedition/i }).click();
      await tabA.waitForSelector('[data-testid="hud-xp"]');

      await completeB3InUI(tabA);
      await tabA.getByRole('button', { name: /Exit Lab/i }).click();
      await completeB6InUI(tabA);
      await tabA.getByRole('button', { name: /Exit Lab/i }).click();
      await completeB8InUI(tabA);
      await tabA.getByTestId('b8-evidence-record').waitFor();
      await tabA.getByRole('button', { name: /Exit Lab/i }).click();

      const beforeReset = await readDiskSummary(tabA);
      assert.equal(beforeReset.xpText, '810 XP');
      assert.deepEqual(beforeReset.eventIds, ['lab:B3', 'lab:B6', 'lab:B8', 'quest:q1']);
      assert.deepEqual(beforeReset.evidenceIds, ['B8']);

      // 7b. Open Tab B to the same 810 XP profile
      const tabB = await ctx.newPage();
      tabB.on('pageerror', (e) => errors.push(e.message));
      tabB.setDefaultTimeout(12000);
      await tabB.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
      await tabB.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await tabB.getByTestId('hud-xp').textContent())?.trim(), '810 XP');

      // 7c. Reset progress in Tab A and confirm -> 0 XP and no lab/evidence/quest keys on disk
      tabA.once('dialog', (d) => d.accept());
      await tabA.getByRole('button', { name: /Reset progress/i }).click();
      await tabA.waitForTimeout(300);
      const afterResetTabA = await readDiskSummary(tabA);
      assert.equal(afterResetTabA.xpText, '0 XP');
      assert.equal(afterResetTabA.resetEpoch, 1);
      assert.deepEqual(afterResetTabA.eventIds, []);
      assert.deepEqual(afterResetTabA.evidenceIds, []);

      // 7d. Keep Tab B open and use ONLY its sound toggle -> cold Tab C must remain 0 XP, no q1, no B8 evidence
      await tabB.getByRole('button', { name: /Mute audio|Unmute audio/i }).click();
      await tabB.waitForTimeout(300);

      const tabC = await ctx.newPage();
      tabC.on('pageerror', (e) => errors.push(e.message));
      tabC.setDefaultTimeout(12000);
      await tabC.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
      await tabC.waitForSelector('[data-testid="hud-xp"]');
      const coldAfterStaleSound = await readDiskSummary(tabC);
      assert.equal(coldAfterStaleSound.xpText, '0 XP');
      assert.equal(coldAfterStaleSound.resetEpoch, 1);
      assert.deepEqual(coldAfterStaleSound.eventIds, []);
      assert.deepEqual(coldAfterStaleSound.evidenceIds, []);
      assert.equal(await tabC.getByRole('button', { name: /Unmute audio/i }).getAttribute('aria-pressed'), 'true');

      // 7e. Reload Tab C and toggle preference again -> cleared profile stays clear
      await tabC.reload({ waitUntil: 'domcontentloaded' });
      await tabC.waitForSelector('[data-testid="hud-xp"]');
      await tabC.getByRole('button', { name: /Unmute audio/i }).click();
      await tabC.waitForTimeout(250);
      await tabC.reload({ waitUntil: 'domcontentloaded' });
      await tabC.waitForSelector('[data-testid="hud-xp"]');
      const afterSecondPrefReload = await readDiskSummary(tabC);
      assert.equal(afterSecondPrefReload.xpText, '0 XP');
      assert.deepEqual(afterSecondPrefReload.eventIds, []);
      assert.deepEqual(afterSecondPrefReload.evidenceIds, []);

      // 7f. Legitimate post-reset lab (B6) earns 120 XP once; repeat adds 0 XP; old B3/B8/q1 stay cleared
      await completeB6InUI(tabC);
      await tabC.getByRole('button', { name: /Exit Lab/i }).click();
      assert.equal((await tabC.getByTestId('hud-xp').textContent())?.trim(), '120 XP');
      await completeB6InUI(tabC);
      await tabC.getByRole('button', { name: /Exit Lab/i }).click();
      await tabC.reload({ waitUntil: 'domcontentloaded' });
      await tabC.waitForSelector('[data-testid="hud-xp"]');
      const afterPostResetB6 = await readDiskSummary(tabC);
      assert.equal(afterPostResetB6.xpText, '120 XP');
      assert.deepEqual(afterPostResetB6.eventIds, ['lab:B6']);
      assert.deepEqual(afterPostResetB6.evidenceIds, []);

      // 7g. Failed reset when storage is unavailable stays honest (120 XP retained + Retry Save), then clears durably on recovery
      await tabC.evaluate(() => {
        window.__origResetSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function () {
          throw new DOMException('Simulated quota full on reset', 'QuotaExceededError');
        };
      });
      tabC.once('dialog', (d) => d.accept());
      await tabC.getByRole('button', { name: /Reset progress/i }).click();
      await tabC.waitForTimeout(250);
      await tabC.getByTestId('storage-error-banner').waitFor();
      assert.equal((await tabC.getByTestId('hud-xp').textContent())?.trim(), '120 XP');

      await tabC.evaluate(() => {
        Storage.prototype.setItem = window.__origResetSetItem;
      });
      await tabC.getByRole('button', { name: /Retry Save/i }).click();
      await tabC.waitForTimeout(300);
      assert.equal(await tabC.getByTestId('storage-error-banner').count(), 0);
      await tabC.reload({ waitUntil: 'domcontentloaded' });
      await tabC.waitForSelector('[data-testid="hud-xp"]');
      const afterRecoveredReset = await readDiskSummary(tabC);
      assert.equal(afterRecoveredReset.xpText, '0 XP');
      assert.equal(afterRecoveredReset.resetEpoch, 2);
      assert.deepEqual(afterRecoveredReset.eventIds, []);
      assert.deepEqual(afterRecoveredReset.evidenceIds, []);

      assert.equal(errors.length, 0);
      results.durableResetAcrossTabs = {
        pass: true,
        beforeResetXp: beforeReset.xpText,
        afterResetXp: afterResetTabA.xpText,
        coldAfterStaleSoundXp: coldAfterStaleSound.xpText,
        coldAfterStaleSoundEvents: coldAfterStaleSound.eventIds,
        postResetB6Xp: afterPostResetB6.xpText,
        recoveredFailedResetXp: afterRecoveredReset.xpText,
        pageErrors: errors.length,
      };
      await ctx.close();
    }

    console.log(JSON.stringify({ target: TARGET_URL, allPassed: true, results }, null, 2));
  } finally {
    await browser.close();
  }
  process.exit(0);
}

runSuite().catch((err) => {
  console.error('E2E REGRESSION FAILED:', err);
  process.exit(1);
});
