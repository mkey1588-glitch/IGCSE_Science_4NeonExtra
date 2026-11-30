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
      localStorage.removeItem(v1);
      localStorage.removeItem(v2);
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

async function runSuite() {
  const results = {};
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
  });

  try {
    // =========================================================================
    // 1. B8 Transpiration Investigation + B6 Photosynthesis + Quest Route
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

      // Check B8 controls & chart & zero-credit before fair-test evidence
      const airflowSlider = page.getByLabel(/Fan Airflow Speed/i);
      const humiditySlider = page.getByLabel(/Relative Humidity/i);
      const tempSlider = page.getByLabel(/BioDome Temperature/i);
      const areaSlider = page.getByLabel(/Shoot Leaf Surface Area/i);
      await airflowSlider.waitFor();

      assert.equal(await page.getByLabel(/LED Light Intensity/i).count(), 0, 'B8 must not expose LED Light Intensity');
      assert.equal(await page.getByLabel(/Dissolved CO/i).count(), 0, 'B8 must not expose Dissolved CO2');

      const chartTitle = await page.getByTestId('live-chart-title').textContent();
      assert.match(chartTitle || '', /Water Uptake Rate \(mm³\/min\)/i);

      // Reset & single reading -> still incomplete, 0 XP
      await page.getByRole('button', { name: /Reset apparatus controls/i }).click();
      await page.getByTestId('record-b8-reading').click();
      const xpAfterOne = await page.getByTestId('hud-xp').textContent();
      assert.equal(xpAfterOne?.trim(), '0 XP', 'Single B8 reading must award 0 XP');

      const baselineRateText = await page.getByTestId('lab-telemetry-metrics').textContent();
      const baseMatch = baselineRateText?.match(/(\d+\.\d+) mm³\/min/);
      assert.ok(baseMatch, 'Baseline uptake rate with mm³/min units must be displayed');
      const baseRate = parseFloat(baseMatch[1]);

      // Increase Fan Airflow while keeping humidity, temp, and leaf area constant
      await setSliderValue(airflowSlider, 3.0);
      await page.waitForTimeout(250);
      const windyText = await page.getByTestId('lab-telemetry-metrics').textContent();
      const windyMatch = windyText?.match(/(\d+\.\d+) mm³\/min/);
      assert.ok(windyMatch);
      const windyRate = parseFloat(windyMatch[1]);
      assert.ok(windyRate > baseRate, `Higher wind (${windyRate}) must exceed baseline (${baseRate})`);

      // Record comparison reading -> awards exact 120 XP and creates explicit completion record
      await page.getByTestId('record-b8-reading').click();
      await page.getByTestId('b8-evidence-record').waitFor();
      await page.waitForTimeout(250);
      const xpAfterValid = await page.getByTestId('hud-xp').textContent();
      assert.equal(xpAfterValid?.trim(), '120 XP', 'First valid B8 record must award exactly 120 XP');

      // Reload page -> B8 evidence and 120 XP survive refresh
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await page.getByTestId('hud-xp').textContent())?.trim(), '120 XP');

      // Re-open B8 from the BioDome Quest route, verify higher humidity decreases uptake & replay adds 0 XP
      await page.getByRole('button', { name: /Open B8/i }).click();
      await page.getByLabel(/Relative Humidity/i).waitFor();
      await page.getByRole('button', { name: /Clear potometer readings/i }).click();
      await setSliderValue(airflowSlider, 0.5);
      await setSliderValue(humiditySlider, 60);
      await page.getByTestId('record-b8-reading').click();
      await setSliderValue(humiditySlider, 85);
      await page.waitForTimeout(250);
      const humidText = await page.getByTestId('lab-telemetry-metrics').textContent();
      const humidMatch = humidText?.match(/(\d+\.\d+) mm³\/min/);
      assert.ok(humidMatch);
      const humidRate = parseFloat(humidMatch[1]);
      assert.ok(humidRate < baseRate, `Higher humidity (${humidRate}) must decrease uptake below baseline (${baseRate})`);
      await page.getByTestId('record-b8-reading').click();
      await page.waitForTimeout(250);
      assert.equal((await page.getByTestId('hud-xp').textContent())?.trim(), '120 XP', 'Repeat B8 must add 0 XP');
      await page.getByRole('button', { name: /Exit Lab/i }).click();

      // Re-run B6 and verify exact 55 & 73 bubbles/min calibration + single 120 XP reward (total 240 XP)
      await page.getByRole('button', { name: /Open B6/i }).click();
      await page.getByLabel(/LED Light Intensity/i).waitFor();
      await setSliderValue(page.getByLabel(/Dissolved CO/i), 0.15);
      await setSliderValue(page.getByLabel(/Greenhouse Temperature/i), 28);
      await setSliderValue(page.getByLabel(/LED Light Intensity/i), 30);
      await page.waitForTimeout(250);
      const b6At30 = await page.getByTestId('lab-telemetry-metrics').textContent();
      assert.match(b6At30 || '', /55 bubbles\/min/);
      await setSliderValue(page.getByLabel(/LED Light Intensity/i), 100);
      await page.waitForTimeout(250);
      const b6At100 = await page.getByTestId('lab-telemetry-metrics').textContent();
      assert.match(b6At100 || '', /73 bubbles\/min/);
      assert.equal((await page.getByTestId('hud-xp').textContent())?.trim(), '240 XP');
      assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join('; ')}`);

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
    // 2. Multi-Tab Same-Origin Persistence, Storage Failure Retry & V1 Migration
    // =========================================================================
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const tabA = await ctx.newPage();
      const tabB = await ctx.newPage();
      tabA.setDefaultTimeout(12000);
      tabB.setDefaultTimeout(12000);

      // 2a. B6 in Tab A + Audio mute in stale Tab B -> B6 and 120 XP preserved!
      await seedStartedEmpty(tabA);
      await tabB.goto(TARGET_URL, { waitUntil: 'domcontentloaded' });
      await tabB.waitForSelector('[data-testid="hud-xp"]');

      await tabA.getByRole('button', { name: /Open B6/i }).click();
      await tabA.getByLabel(/LED Light Intensity/i).waitFor();
      await setSliderValue(tabA.getByLabel(/Dissolved CO/i), 0.15);
      await setSliderValue(tabA.getByLabel(/Greenhouse Temperature/i), 28);
      await setSliderValue(tabA.getByLabel(/LED Light Intensity/i), 100);
      await tabA.waitForTimeout(300);

      await tabB.getByRole('button', { name: /Mute audio/i }).click();
      await tabB.waitForTimeout(200);
      await tabA.reload({ waitUntil: 'domcontentloaded' });
      await tabB.reload({ waitUntil: 'domcontentloaded' });
      await tabA.waitForSelector('[data-testid="hud-xp"]');
      await tabB.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await tabA.getByTestId('hud-xp').textContent())?.trim(), '120 XP');
      assert.equal((await tabB.getByTestId('hud-xp').textContent())?.trim(), '120 XP');
      const soundPressedB = await tabB.getByRole('button', { name: /Unmute audio/i }).getAttribute('aria-pressed');
      assert.equal(soundPressedB, 'true');

      // 2b. Distinct results in Tab A (B6) & Tab B (B3) — Order A then B
      await seedStartedEmpty(tabA);
      await tabB.reload({ waitUntil: 'domcontentloaded' });
      await tabB.waitForSelector('[data-testid="hud-xp"]');
      await tabA.getByRole('button', { name: /Open B6/i }).click();
      await tabA.getByLabel(/LED Light Intensity/i).waitFor();
      await setSliderValue(tabA.getByLabel(/Dissolved CO/i), 0.15);
      await setSliderValue(tabA.getByLabel(/Greenhouse Temperature/i), 28);
      await setSliderValue(tabA.getByLabel(/LED Light Intensity/i), 100);
      await tabA.waitForTimeout(300);

      await tabB.getByRole('button', { name: /Open B3/i }).click();
      await tabB.getByLabel(/External Seawater Salt Concentration/i).waitFor();
      await setSliderValue(tabB.getByLabel(/External Seawater Salt Concentration/i), 0);
      await tabB.waitForTimeout(300);
      await tabA.reload({ waitUntil: 'domcontentloaded' });
      await tabA.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await tabA.getByTestId('hud-xp').textContent())?.trim(), '240 XP');

      // 2c. Distinct results — Reverse order B then A + Duplicate B6 adds 0
      await seedStartedEmpty(tabA);
      await tabB.reload({ waitUntil: 'domcontentloaded' });
      await tabB.waitForSelector('[data-testid="hud-xp"]');
      await tabB.getByRole('button', { name: /Open B3/i }).click();
      await tabB.getByLabel(/External Seawater Salt Concentration/i).waitFor();
      await setSliderValue(tabB.getByLabel(/External Seawater Salt Concentration/i), 0);
      await tabB.waitForTimeout(300);

      await tabA.getByRole('button', { name: /Open B6/i }).click();
      await tabA.getByLabel(/LED Light Intensity/i).waitFor();
      await setSliderValue(tabA.getByLabel(/Dissolved CO/i), 0.15);
      await setSliderValue(tabA.getByLabel(/Greenhouse Temperature/i), 28);
      await setSliderValue(tabA.getByLabel(/LED Light Intensity/i), 100);
      await tabA.waitForTimeout(300);
      // Duplicate B6 in Tab B
      await tabB.getByRole('button', { name: /Exit Lab/i }).click();
      await tabB.getByRole('button', { name: /Open B6/i }).click();
      await tabB.getByLabel(/LED Light Intensity/i).waitFor();
      await setSliderValue(tabB.getByLabel(/Dissolved CO/i), 0.15);
      await setSliderValue(tabB.getByLabel(/Greenhouse Temperature/i), 28);
      await setSliderValue(tabB.getByLabel(/LED Light Intensity/i), 100);
      await tabB.waitForTimeout(300);
      await tabA.reload({ waitUntil: 'domcontentloaded' });
      await tabA.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await tabA.getByTestId('hud-xp').textContent())?.trim(), '240 XP');

      // 2d. Two forced storage failures + restore + Retry Save -> both survive, warning clears
      await seedStartedEmpty(tabA);
      await tabA.evaluate(() => {
        window.__origSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function () {
          throw new DOMException('Simulated quota full', 'QuotaExceededError');
        };
      });
      await tabA.getByRole('button', { name: /Open B6/i }).click();
      await tabA.getByLabel(/LED Light Intensity/i).waitFor();
      await setSliderValue(tabA.getByLabel(/Dissolved CO/i), 0.15);
      await setSliderValue(tabA.getByLabel(/Greenhouse Temperature/i), 28);
      await setSliderValue(tabA.getByLabel(/LED Light Intensity/i), 100);
      await tabA.waitForTimeout(250);
      await tabA.getByRole('button', { name: /Exit Lab/i }).click();
      await tabA.getByRole('button', { name: /Open B3/i }).click();
      await tabA.getByLabel(/External Seawater Salt Concentration/i).waitFor();
      await setSliderValue(tabA.getByLabel(/External Seawater Salt Concentration/i), 0);
      await tabA.waitForTimeout(250);
      await tabA.getByRole('button', { name: /Exit Lab/i }).click();

      const errBanner = tabA.getByTestId('storage-error-banner');
      await errBanner.waitFor();
      assert.match((await errBanner.textContent()) || '', /2 pending progress updates/i);

      await tabA.evaluate(() => {
        Storage.prototype.setItem = window.__origSetItem;
      });
      await tabA.getByRole('button', { name: /Retry Save/i }).click();
      await tabA.waitForTimeout(250);
      assert.equal(await errBanner.count(), 0, 'Error banner must clear after successful retry');

      await tabA.reload({ waitUntil: 'domcontentloaded' });
      await tabA.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await tabA.getByTestId('hud-xp').textContent())?.trim(), '240 XP');

      // 2e. Historical v1 fixture verification (preserves XP + quest, marks B8 historical, +0 XP on real verification)
      await tabA.evaluate(
        ([v1, v2]) => {
          localStorage.removeItem(v2);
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
        [V1_KEY, V2_KEY]
      );
      await tabA.reload({ waitUntil: 'domcontentloaded' });
      await tabA.waitForSelector('[data-testid="hud-xp"]');
      assert.equal((await tabA.getByTestId('hud-xp').textContent())?.trim(), '640 XP');
      await tabA.getByRole('button', { name: /Open B8/i }).click();
      await tabA.getByTestId('b8-historical-notice').waitFor();
      await tabA.getByTestId('record-b8-reading').click();
      await setSliderValue(tabA.getByLabel(/Fan Airflow Speed/i), 3.0);
      await tabA.getByTestId('record-b8-reading').click();
      await tabA.getByTestId('lab-verified-badge').waitFor();
      await tabA.reload({ waitUntil: 'domcontentloaded' });
      await tabA.waitForSelector('[data-testid="hud-xp"]');
      // Still exactly 640 XP (B6 isn't done yet, and B8 gave +0 duplicate XP)
      assert.equal((await tabA.getByTestId('hud-xp').textContent())?.trim(), '640 XP');

      results.multiTabAndPersistence = { pass: true };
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

      // Title CTA auto-focused -> press Enter
      await page.waitForSelector('button:has-text("Launch Solara Isle Expedition")');
      await page.keyboard.press('Enter');
      await page.waitForSelector('[data-testid="hud-xp"]');

      // Open Codex by keyboard shortcut 'c'
      await page.keyboard.press('c');
      await page.waitForSelector('#codex-search');
      const focusedId = await page.evaluate(() => document.activeElement?.id);
      assert.equal(focusedId, 'codex-search', 'Codex search must receive predictable initial focus');

      await page.keyboard.type('Transport in Plants');
      // Tab until focused on Launch B8 button
      let landedOnB8 = false;
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab');
        const label = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || '');
        if (/Launch B8/i.test(label)) {
          landedOnB8 = true;
          break;
        }
      }
      assert.ok(landedOnB8, 'Must reach Launch B8 Experiment button via Tab');
      await page.keyboard.press('Enter');
      await page.getByLabel(/Fan Airflow Speed/i).waitFor();

      // Record baseline via keyboard focus
      await page.getByTestId('record-b8-reading').focus();
      await page.keyboard.press('Enter');

      // Adjust Fan Airflow slider with real ArrowRight keyboard keys!
      const af = page.getByLabel(/Fan Airflow Speed/i);
      await af.focus();
      const valBefore = parseFloat(await af.inputValue());
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
      const valAfter = parseFloat(await af.inputValue());
      assert.ok(valAfter > valBefore, `ArrowRight must adjust slider (${valBefore} -> ${valAfter})`);

      // Record comparison via keyboard
      await page.getByTestId('record-b8-reading').focus();
      await page.keyboard.press('Enter');
      await page.getByTestId('b8-evidence-record').waitFor();
      assert.equal((await page.getByTestId('hud-xp').textContent())?.trim(), '120 XP');

      // Press Escape to return to Codex and verify focus returns predictably to Launch B8 button!
      await page.keyboard.press('Escape');
      await page.waitForSelector('#codex-search');
      await page.waitForTimeout(150);
      const returnLabel = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || '');
      assert.match(returnLabel, /Launch B8/i, `Focus should return to Launch B8 button (got: "${returnLabel}")`);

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

      // Verify nav buttons have visible named labels at 390px (never counter-only!)
      const navSnapshot = await page.locator('header nav button').evaluateAll((els) =>
        els.map((el) => ({
          text: (el.innerText || '').trim(),
          aria: el.getAttribute('aria-label'),
        }))
      );
      const codexBtn = navSnapshot.find((b) => /Codex/i.test(b.aria || ''));
      assert.ok(codexBtn && /Codex/i.test(codexBtn.text), `Codex button must expose visible name at 390px: ${JSON.stringify(navSnapshot)}`);

      // Tap named Codex control, search B8, tap Launch B8
      await page.getByRole('button', { name: /IGCSE Codex/i }).tap();
      await page.getByLabel(/Search IGCSE syllabus topics/i).fill('Transport in Plants');
      await page.getByRole('button', { name: /Launch B8/i }).tap();
      await page.getByTestId('live-chart').waitFor();

      // Scroll to Record Baseline, adjust airflow, record comparison, verify record & Exit
      const recordBtn = page.getByTestId('record-b8-reading');
      await recordBtn.scrollIntoViewIfNeeded();
      await recordBtn.tap();
      const af = page.getByLabel(/Fan Airflow Speed/i);
      await af.scrollIntoViewIfNeeded();
      await setSliderValue(af, 2.5);
      await recordBtn.scrollIntoViewIfNeeded();
      await recordBtn.tap();
      await page.getByTestId('b8-evidence-record').scrollIntoViewIfNeeded();
      assert.ok(await page.getByTestId('b8-evidence-record').isVisible());

      const exitBtn = page.getByRole('button', { name: /Exit Lab/i });
      await exitBtn.tap();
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

      // Synergy Nexus smoke test
      await page.getByRole('button', { name: /3D Synergy Nexus/i }).click();
      await page.getByText(/Cross-Discipline Bridges/i).waitFor();
      await page.getByRole('button', { name: /Evaporative Cooling Powers Tree Tops/i }).click();
      await page.getByRole('button', { name: /^B\./i }).click();
      await page.getByRole('button', { name: /Forge Cross-Disciplinary Synergy Bridge/i }).click();
      await page.getByText(/Watch the 3D filament glow emerald/i).waitFor();
      await page.getByRole('button', { name: /Close Synergy Nexus/i }).click();

      // Unrelated 3D Lab (C7 Titration) smoke test
      await page.getByRole('button', { name: /IGCSE Codex/i }).click();
      await page.getByLabel(/Search IGCSE syllabus topics/i).fill('Titration');
      await page.getByRole('button', { name: /Launch C7/i }).click();
      await setSliderValue(page.getByRole('slider', { name: /Volume of NaOH/i }), 25.0);
      await page.getByTestId('lab-verified-badge').waitFor();
      assert.equal(errors.length, 0, `3D smoke errors: ${errors.join('; ')}`);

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

      // Complete B8 in No-WebGL mode!
      await page.getByRole('button', { name: /IGCSE Codex/i }).tap();
      await page.getByLabel(/Search IGCSE syllabus topics/i).fill('B8');
      await page.getByRole('button', { name: /Launch B8/i }).tap();
      await page.getByTestId('fallback-b8-potometer').waitFor();
      await page.getByTestId('record-b8-reading').scrollIntoViewIfNeeded();
      await page.getByTestId('record-b8-reading').tap();
      await setSliderValue(page.getByLabel(/Fan Airflow Speed/i), 3.0);
      await page.getByTestId('record-b8-reading').tap();
      await page.getByTestId('b8-evidence-record').waitFor();
      await page.getByRole('button', { name: /Exit Lab/i }).tap();

      // Also verify B6 in No-WebGL mode!
      await page.getByLabel(/Search IGCSE syllabus topics/i).fill('B6');
      await page.getByRole('button', { name: /Launch B6/i }).tap();
      await page.getByTestId('fallback-b6-photosynthesis').waitFor();
      await setSliderValue(page.getByLabel(/Dissolved CO/i), 0.15);
      await setSliderValue(page.getByLabel(/Greenhouse Temperature/i), 28);
      await setSliderValue(page.getByLabel(/LED Light Intensity/i), 100);
      await page.waitForTimeout(200);
      assert.match((await page.getByTestId('lab-telemetry-metrics').textContent()) || '', /73 bubbles\/min/);
      await page.getByRole('button', { name: /Exit Lab/i }).tap();
      await page.getByRole('button', { name: /Close IGCSE Codex/i }).tap();

      assert.equal((await page.getByTestId('hud-xp').textContent())?.trim(), '240 XP');
      assert.equal(errors.length, 0, `No-WebGL errors: ${errors.join('; ')}`);

      results.noWebGLFallback = { pass: true, xpEarned: 240, pageErrors: errors.length };
      await noGlBrowser.close();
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
