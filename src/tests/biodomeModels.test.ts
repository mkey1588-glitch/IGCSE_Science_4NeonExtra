import { describe, expect, it } from 'vitest';
import {
  B6_DEFAULTS,
  B8_DEFAULTS,
  computeB8WaterUptake,
  createB8PotometerReading,
  evaluateB6Photosynthesis,
  evaluateB8Evidence,
  evaluateB8Potometer,
} from '../models/biodomeModels';
import { getLabPresetSpec } from '../engine/labs/labRegistry';

describe('BioDome B8 Bubble Potometer & B6 Photosynthesis Models', () => {
  it('routes B8 to genuine potometer controls without photosynthesis inputs', () => {
    const spec = getLabPresetSpec('b8-transpiration');
    const ids = spec.controls.map((c) => c.id);
    expect(ids).toEqual(['airflow', 'humidity', 'temperature', 'leafArea']);
    expect(ids).not.toContain('lightIntensity');
    expect(ids).not.toContain('co2Level');
    expect(spec.title).toMatch(/Potometer/i);
  });

  it('increases B8 water uptake with higher airflow and decreases it with higher relative humidity under consistent controls', () => {
    const baseline = computeB8WaterUptake(B8_DEFAULTS);
    const windy = computeB8WaterUptake({ ...B8_DEFAULTS, airflow: 3.0 });
    const humid = computeB8WaterUptake({ ...B8_DEFAULTS, humidity: 85 });

    expect(windy.uptakeRateMm3PerMin).toBeGreaterThan(baseline.uptakeRateMm3PerMin);
    expect(humid.uptakeRateMm3PerMin).toBeLessThan(baseline.uptakeRateMm3PerMin);
    expect(windy.bubbleTravel5MinMm).toBeCloseTo(windy.uptakeRateMm3PerMin * 5, 1);
    expect(humid.bubbleTravel5MinMm).toBeCloseTo(humid.uptakeRateMm3PerMin * 5, 1);
  });

  it('keeps B8 readout and live chart points mathematically aligned and explains transpiration estimation', () => {
    const params = { airflow: 2.5, humidity: 60, temperature: 22, leafArea: 100 };
    const result = evaluateB8Potometer(params, []);

    expect(result.telemetry.metrics[0].value).toBe(`${result.calc.uptakeRateMm3PerMin.toFixed(1)} mm³/min`);
    expect(result.telemetry.chartYLabel).toBe('mm³/min');
    expect(result.telemetry.statusNote).toMatch(/water uptake/i);
    expect(result.telemetry.statusNote).toMatch(/estimates.*transpiration/i);

    const matchingPoint = result.telemetry.chartSeries[0].points.find(([x]) => x === 2.5);
    expect(matchingPoint).toBeDefined();
    expect(matchingPoint![1]).toBe(result.calc.uptakeRateMm3PerMin);
  });

  it('rejects insufficient or confounded B8 evidence and ignores legacy photosynthesis inputs', () => {
    // Manipulating old photosynthesis inputs with zero recorded potometer readings cannot satisfy B8
    const legacyAttempt = evaluateB8Potometer(
      { lightIntensity: 100, co2Level: 0.15, temperature: 28 },
      []
    );
    expect(legacyAttempt.telemetry.goalMet).toBe(false);
    expect(legacyAttempt.telemetry.evidenceRecord).toBeNull();

    // Only one reading -> incomplete
    const r1 = createB8PotometerReading(B8_DEFAULTS, 1);
    expect(evaluateB8Evidence([r1]).valid).toBe(false);

    // Two identical readings -> incomplete
    const r1Dup = createB8PotometerReading(B8_DEFAULTS, 2);
    expect(evaluateB8Evidence([r1, r1Dup]).valid).toBe(false);

    // Changing TWO factors at once (confounded, not a fair test) -> incomplete
    const rConfounded = createB8PotometerReading(
      { ...B8_DEFAULTS, airflow: 3.0, humidity: 30 },
      2
    );
    const confoundedEval = evaluateB8Evidence([r1, rConfounded]);
    expect(confoundedEval.valid).toBe(false);
    expect(confoundedEval.reason).toMatch(/more than one variable changed/i);
  });

  it('accepts valid fair-test B8 pairs for airflow increase or humidity increase with explicit evidence', () => {
    const base = createB8PotometerReading(B8_DEFAULTS, 1);
    const higherWind = createB8PotometerReading({ ...B8_DEFAULTS, airflow: 3.0 }, 2);
    const windEval = evaluateB8Evidence([base, higherWind]);

    expect(windEval.valid).toBe(true);
    expect(windEval.evidence?.variedFactor).toBe('airflow');
    expect(windEval.evidence?.direction).toBe('increased');
    expect(windEval.evidence?.deltaRateMm3PerMin).toBeGreaterThan(0);

    const higherHumidity = createB8PotometerReading({ ...B8_DEFAULTS, humidity: 85 }, 2);
    const humEval = evaluateB8Evidence([base, higherHumidity]);
    expect(humEval.valid).toBe(true);
    expect(humEval.evidence?.variedFactor).toBe('humidity');
    expect(humEval.evidence?.direction).toBe('decreased');
    expect(humEval.evidence?.deltaRateMm3PerMin).toBeLessThan(0);
  });

  it('preserves B6 Photosynthesis limiting-factor calibration (55 and 73 bubbles/min at 28 °C, 0.15% CO2)', () => {
    const spec = getLabPresetSpec('b6-photosynthesis');
    expect(spec.controls.map((c) => c.id)).toEqual(['lightIntensity', 'co2Level', 'temperature']);

    const at30 = evaluateB6Photosynthesis({
      ...B6_DEFAULTS,
      temperature: 28,
      co2Level: 0.15,
      lightIntensity: 30,
    });
    const at100 = evaluateB6Photosynthesis({
      ...B6_DEFAULTS,
      temperature: 28,
      co2Level: 0.15,
      lightIntensity: 100,
    });

    expect(at30.bubblesPerMin).toBe(55);
    expect(at30.limitingFactor).toBe('Light Intensity');
    expect(at30.goalMet).toBe(false);

    expect(at100.bubblesPerMin).toBe(73);
    expect(at100.limitingFactor).toBe('CO₂ Concentration');
    expect(at100.goalMet).toBe(true);

    const chartPt30 = at30.telemetry.chartSeries[0].points.find(([x]) => x === 30);
    const chartPt100 = at100.telemetry.chartSeries[0].points.find(([x]) => x === 100);
    expect(chartPt30?.[1]).toBe(55);
    expect(chartPt100?.[1]).toBe(73);
  });
});
