import {
  B8EvidenceRecord,
  B8FactorKey,
  B8PotometerReading,
  LabTelemetry,
} from '../types/curriculum';

export const B6_DEFAULTS = {
  lightIntensity: 30,
  co2Level: 0.03,
  temperature: 18,
} as const;

export const B8_DEFAULTS = {
  airflow: 0.5, // m/s
  humidity: 60, // % RH
  temperature: 22, // °C
  leafArea: 100, // cm²
} as const;

export const B8_CAPILLARY_AREA_MM2 = 1.0; // 1.0 mm² bore => 1 mm linear travel = 1.0 mm³ water uptake
export const B8_OBSERVATION_MINUTES = 5;

const round1 = (n: number) => Math.round(n * 10) / 10;

export interface B6Evaluation {
  lightIntensity: number;
  co2Level: number;
  temperature: number;
  bubblesPerMin: number;
  limitingFactor: string;
  goalMet: boolean;
  telemetry: LabTelemetry;
}

/**
 * Pure Cambridge IGCSE 0610 §6 Photosynthesis Limiting-Factor Model.
 * Calibrated: at 28 °C and 0.15% CO2 => 55 bubbles/min at 30% light, 73 bubbles/min at 100% light.
 */
export function evaluateB6Photosynthesis(params: Record<string, number>): B6Evaluation {
  const light = params.lightIntensity ?? B6_DEFAULTS.lightIntensity;
  const co2 = params.co2Level ?? B6_DEFAULTS.co2Level;
  const temp = params.temperature ?? B6_DEFAULTS.temperature;

  const lightRate = (light / (light + 22)) * 100;
  const co2Rate = (co2 / (co2 + 0.045)) * 100;
  const tempRate =
    temp <= 35
      ? Math.exp(-Math.pow((temp - 28) / 16, 2)) * 100
      : Math.max(0, 100 - (temp - 35) * 6);
  const bubblesPerMin = Math.round(Math.min(lightRate, co2Rate, tempRate) * 0.95);

  const limitingFactor =
    lightRate <= co2Rate && lightRate <= tempRate
      ? 'Light Intensity'
      : co2Rate <= tempRate
        ? 'CO₂ Concentration'
        : 'Temperature (Enzymes)';

  const pts: [number, number][] = [];
  for (let l = 0; l <= 100; l += 10) {
    const lr = (l / (l + 22)) * 100;
    pts.push([l, Math.round(Math.min(lr, co2Rate, tempRate) * 0.95)]);
  }

  const goalMet = bubblesPerMin >= 62;
  const telemetry: LabTelemetry = {
    metrics: [
      {
        label: 'O₂ Bubble Rate',
        value: `${bubblesPerMin} bubbles/min`,
        accent: goalMet ? 'text-emerald-400' : 'text-amber-400',
      },
      { label: 'Limiting Factor', value: limitingFactor, accent: 'text-cyan-400' },
      { label: 'CO₂ Supply', value: `${co2.toFixed(2)}%` },
      { label: 'Dome Temp', value: `${temp.toFixed(0)} °C` },
    ],
    chartTitle: 'Photosynthesis Rate (bubbles/min) vs Light Intensity (%)',
    chartXLabel: 'Light (%)',
    chartYLabel: 'bubbles/min',
    chartSeries: [{ label: 'O₂ Output', color: '#10b981', points: pts }],
    chartHighlightPoints: [
      {
        x: light,
        y: bubblesPerMin,
        label: `${light}% → ${bubblesPerMin}/min`,
        color: '#34d399',
      },
    ],
    statusNote: `Current plateau is capped by ${limitingFactor}. Raising a non-limiting factor will not lift the rate curve.`,
    goalMet,
    goalProgressText: goalMet
      ? 'Goal met! Balanced Light, CO₂, and Temperature to exceed 62 O₂ bubbles/min.'
      : 'Eliminate bottlenecks across Light, CO₂, and Temperature (~26–30 °C) to exceed 62 bubbles/min.',
  };

  return {
    lightIntensity: light,
    co2Level: co2,
    temperature: temp,
    bubblesPerMin,
    limitingFactor,
    goalMet,
    telemetry,
  };
}

export interface B8RateCalculation {
  airflowMs: number;
  humidityPct: number;
  temperatureC: number;
  leafAreaCm2: number;
  uptakeRateMm3PerMin: number;
  bubbleTravel5MinMm: number;
}

/**
 * Pure Cambridge IGCSE 0610 §8 Bubble Potometer Water Uptake Model.
 * Strictly ignores any photosynthesis inputs (lightIntensity / co2Level).
 * Higher airflow -> higher uptake (removes humid boundary layer).
 * Higher relative humidity -> lower uptake (shallower water-vapour diffusion gradient).
 * Higher temperature -> higher uptake (faster evaporation from mesophyll cell surfaces).
 */
export function computeB8WaterUptake(params: Record<string, number>): B8RateCalculation {
  const airflowMs = round1(
    Math.min(4.0, Math.max(0.0, params.airflow ?? B8_DEFAULTS.airflow))
  );
  const humidityPct = Math.round(
    Math.min(90, Math.max(20, params.humidity ?? B8_DEFAULTS.humidity))
  );
  const temperatureC = Math.round(
    Math.min(35, Math.max(15, params.temperature ?? B8_DEFAULTS.temperature))
  );
  const leafAreaCm2 = Math.round(
    Math.min(150, Math.max(50, params.leafArea ?? B8_DEFAULTS.leafArea))
  );

  // Vapor pressure deficit (decreases linearly as RH increases toward 100%)
  const humidityFactor = (100 - humidityPct) / 40; // 60% RH => 1.00, 90% RH => 0.25, 20% RH => 2.00
  // Boundary layer thinning with fan speed (strictly increasing with airflow)
  const airflowFactor = 0.65 + 0.55 * Math.sqrt(airflowMs + 0.16);
  // Evaporative kinetic energy increase with temperature
  const tempFactor = 0.6 + 0.025 * (temperatureC - 10);
  // Stomatal surface area scaling
  const areaFactor = leafAreaCm2 / 100;

  const rawRate = 12.0 * humidityFactor * airflowFactor * tempFactor * areaFactor;
  const uptakeRateMm3PerMin = round1(rawRate);
  const bubbleTravel5MinMm = round1(
    (uptakeRateMm3PerMin * B8_OBSERVATION_MINUTES) / B8_CAPILLARY_AREA_MM2
  );

  return {
    airflowMs,
    humidityPct,
    temperatureC,
    leafAreaCm2,
    uptakeRateMm3PerMin,
    bubbleTravel5MinMm,
  };
}

export function createB8PotometerReading(
  params: Record<string, number>,
  readingNumber: number,
  nowIso = new Date().toISOString()
): B8PotometerReading {
  const calc = computeB8WaterUptake(params);
  return {
    id: `b8-r-${readingNumber}-${nowIso}`,
    label: readingNumber === 1 ? 'Baseline' : `Trial ${readingNumber}`,
    airflowMs: calc.airflowMs,
    humidityPct: calc.humidityPct,
    temperatureC: calc.temperatureC,
    leafAreaCm2: calc.leafAreaCm2,
    uptakeRateMm3PerMin: calc.uptakeRateMm3PerMin,
    bubbleTravel5MinMm: calc.bubbleTravel5MinMm,
    recordedAt: nowIso,
  };
}

export interface B8EvidenceEvaluation {
  valid: boolean;
  evidence: B8EvidenceRecord | null;
  reason: string;
}

const FACTOR_META: Record<
  B8FactorKey,
  {
    field: keyof Pick<
      B8PotometerReading,
      'airflowMs' | 'humidityPct' | 'temperatureC' | 'leafAreaCm2'
    >;
    label: string;
    unit: string;
    minDelta: number;
    expectedSign: 1 | -1; // +1 if higher factor increases uptake, -1 if higher factor decreases uptake
  }
> = {
  airflow: {
    field: 'airflowMs',
    label: 'Fan Airflow Speed',
    unit: 'm/s',
    minDelta: 0.5,
    expectedSign: 1,
  },
  humidity: {
    field: 'humidityPct',
    label: 'Relative Humidity',
    unit: '%',
    minDelta: 10,
    expectedSign: -1,
  },
  temperature: {
    field: 'temperatureC',
    label: 'BioDome Temperature',
    unit: '°C',
    minDelta: 3,
    expectedSign: 1,
  },
  leafArea: {
    field: 'leafAreaCm2',
    label: 'Shoot Leaf Area',
    unit: 'cm²',
    minDelta: 20,
    expectedSign: 1,
  },
};

const ALL_FACTORS: B8FactorKey[] = ['airflow', 'humidity', 'temperature', 'leafArea'];

/**
 * Validates that recorded B8 potometer readings contain at least one scientifically valid
 * fair-test pair: exactly one deliberate independent variable change while all other controls
 * remain identical, producing the scientifically expected change in water uptake rate.
 */
export function evaluateB8Evidence(
  readings: B8PotometerReading[],
  nowIso = new Date().toISOString()
): B8EvidenceEvaluation {
  if (readings.length === 0) {
    return {
      valid: false,
      evidence: null,
      reason:
        'Step 1: Record a Baseline potometer reading, then change exactly one factor (e.g., Fan Airflow or Relative Humidity) while keeping all other variables constant and record a Comparison reading.',
    };
  }

  if (readings.length === 1) {
    return {
      valid: false,
      evidence: null,
      reason:
        'Baseline recorded! Now change ONE factor (raise Fan Airflow by ≥0.5 m/s or change Relative Humidity by ≥10%) while keeping all other controls unchanged, then record your second reading.',
    };
  }

  let sawMultipleChanged = false;
  let sawTinyDelta = false;
  let sawIdentical = false;

  // Evaluate newest valid pair first so deliberate comparison is captured cleanly
  for (let j = readings.length - 1; j >= 1; j--) {
    for (let i = j - 1; i >= 0; i--) {
      const base = readings[i];
      const comp = readings[j];
      const changed: B8FactorKey[] = [];

      for (const key of ALL_FACTORS) {
        const f = FACTOR_META[key].field;
        if (Math.abs(comp[f] - base[f]) > 1e-6) {
          changed.push(key);
        }
      }

      if (changed.length === 0) {
        sawIdentical = true;
        continue;
      }
      if (changed.length > 1) {
        sawMultipleChanged = true;
        continue;
      }

      const variedKey = changed[0];
      const meta = FACTOR_META[variedKey];
      const deltaVar = comp[meta.field] - base[meta.field];
      if (Math.abs(deltaVar) < meta.minDelta - 1e-6) {
        sawTinyDelta = true;
        continue;
      }

      // Recompute canonical rates from stored inputs to guarantee untampered scientific validity
      const expectedBase = computeB8WaterUptake({
        airflow: base.airflowMs,
        humidity: base.humidityPct,
        temperature: base.temperatureC,
        leafArea: base.leafAreaCm2,
      });
      const expectedComp = computeB8WaterUptake({
        airflow: comp.airflowMs,
        humidity: comp.humidityPct,
        temperature: comp.temperatureC,
        leafArea: comp.leafAreaCm2,
      });
      if (
        Math.abs(expectedBase.uptakeRateMm3PerMin - base.uptakeRateMm3PerMin) > 0.2 ||
        Math.abs(expectedComp.uptakeRateMm3PerMin - comp.uptakeRateMm3PerMin) > 0.2
      ) {
        continue;
      }

      const deltaRate = round1(comp.uptakeRateMm3PerMin - base.uptakeRateMm3PerMin);
      const expectedDirection = Math.sign(deltaVar) * meta.expectedSign;
      if (Math.sign(deltaRate) !== expectedDirection || Math.abs(deltaRate) < 0.4) {
        continue;
      }

      const controlledParts = ALL_FACTORS.filter((k) => k !== variedKey).map((k) => {
        const m = FACTOR_META[k];
        return `${m.label}: ${base[m.field]} ${m.unit}`;
      });

      const evidence: B8EvidenceRecord = {
        kind: 'b8-potometer-v1',
        variedFactor: variedKey,
        baseline: base,
        comparison: comp,
        deltaRateMm3PerMin: deltaRate,
        direction: deltaRate > 0 ? 'increased' : 'decreased',
        controlledSummary: controlledParts.join(' · '),
        verifiedAt: nowIso,
      };

      const signStr = deltaRate > 0 ? `+${deltaRate.toFixed(1)}` : deltaRate.toFixed(1);
      return {
        valid: true,
        evidence,
        reason: `Verified fair-test comparison! Changing ${meta.label} (${base[meta.field]} → ${comp[meta.field]} ${meta.unit}) while holding ${controlledParts.join(', ')} constant changed water uptake from ${base.uptakeRateMm3PerMin.toFixed(1)} to ${comp.uptakeRateMm3PerMin.toFixed(1)} mm³/min (${signStr} mm³/min).`,
      };
    }
  }

  if (sawMultipleChanged) {
    return {
      valid: false,
      evidence: null,
      reason:
        'Not a fair test yet: more than one variable changed between your readings. Reset or hold 3 variables identical and change ONLY ONE factor (such as Airflow or Relative Humidity) for your comparison reading.',
    };
  }
  if (sawTinyDelta) {
    return {
      valid: false,
      evidence: null,
      reason:
        'Change was too small to resolve cleanly. Vary Airflow by ≥0.5 m/s or Relative Humidity by ≥10% while keeping other controls constant.',
    };
  }
  if (sawIdentical) {
    return {
      valid: false,
      evidence: null,
      reason:
        'Both readings used identical settings. Adjust ONE factor (such as Fan Airflow or Relative Humidity) while holding other controls steady, then record a comparison reading.',
    };
  }
  return {
    valid: false,
    evidence: null,
    reason:
      'Insufficient fair-test evidence: record two comparable potometer readings with one deliberate factor change and consistent controls.',
  };
}

export interface B8Evaluation {
  calc: B8RateCalculation;
  evidenceEval: B8EvidenceEvaluation;
  chartFactor: B8FactorKey;
  telemetry: LabTelemetry;
}

/**
 * Full B8 Bubble Potometer evaluation combining live uptake physics, synchronized chart curve,
 * explicit unit readout, transpiration-estimation explanation, and fair-test completion evidence.
 */
export function evaluateB8Potometer(
  params: Record<string, number>,
  readings: B8PotometerReading[] = []
): B8Evaluation {
  const calc = computeB8WaterUptake(params);
  const evidenceEval = evaluateB8Evidence(readings);

  // Choose the most informative X-axis for the live graph so chart & investigation always agree:
  // If an evidence factor or non-default humidity/temp/leafArea was varied while airflow is at baseline, plot that factor!
  let chartFactor: B8FactorKey = 'airflow';
  if (evidenceEval.evidence) {
    chartFactor = evidenceEval.evidence.variedFactor;
  } else if (readings.length >= 1) {
    const base = readings[readings.length - 1];
    if (Math.abs(calc.humidityPct - base.humidityPct) >= 5 && Math.abs(calc.airflowMs - base.airflowMs) < 0.01) {
      chartFactor = 'humidity';
    } else if (Math.abs(calc.temperatureC - base.temperatureC) >= 1 && Math.abs(calc.airflowMs - base.airflowMs) < 0.01) {
      chartFactor = 'temperature';
    } else if (Math.abs(calc.leafAreaCm2 - base.leafAreaCm2) >= 10 && Math.abs(calc.airflowMs - base.airflowMs) < 0.01) {
      chartFactor = 'leafArea';
    }
  } else if (
    calc.humidityPct !== B8_DEFAULTS.humidity &&
    calc.airflowMs === B8_DEFAULTS.airflow
  ) {
    chartFactor = 'humidity';
  }

  const pts: [number, number][] = [];
  let chartTitle = '';
  let chartXLabel = '';
  let currentX = calc.airflowMs;

  if (chartFactor === 'humidity') {
    chartTitle = `Water Uptake Rate (mm³/min) vs Relative Humidity (%) @ ${calc.airflowMs.toFixed(1)} m/s, ${calc.temperatureC} °C`;
    chartXLabel = 'Relative Humidity (%)';
    currentX = calc.humidityPct;
    for (let rh = 20; rh <= 90; rh += 10) {
      pts.push([rh, computeB8WaterUptake({ ...params, humidity: rh }).uptakeRateMm3PerMin]);
    }
  } else if (chartFactor === 'temperature') {
    chartTitle = `Water Uptake Rate (mm³/min) vs Temperature (°C) @ ${calc.airflowMs.toFixed(1)} m/s, ${calc.humidityPct}% RH`;
    chartXLabel = 'Temperature (°C)';
    currentX = calc.temperatureC;
    for (let t = 15; t <= 35; t += 2.5) {
      pts.push([t, computeB8WaterUptake({ ...params, temperature: t }).uptakeRateMm3PerMin]);
    }
  } else if (chartFactor === 'leafArea') {
    chartTitle = `Water Uptake Rate (mm³/min) vs Leaf Area (cm²) @ ${calc.airflowMs.toFixed(1)} m/s, ${calc.humidityPct}% RH`;
    chartXLabel = 'Leaf Area (cm²)';
    currentX = calc.leafAreaCm2;
    for (let a = 50; a <= 150; a += 20) {
      pts.push([a, computeB8WaterUptake({ ...params, leafArea: a }).uptakeRateMm3PerMin]);
    }
  } else {
    chartTitle = `Water Uptake Rate (mm³/min) vs Fan Airflow (m/s) @ ${calc.humidityPct}% RH, ${calc.temperatureC} °C`;
    chartXLabel = 'Airflow (m/s)';
    currentX = calc.airflowMs;
    for (let v = 0; v <= 4.01; v += 0.5) {
      const rv = round1(v);
      pts.push([rv, computeB8WaterUptake({ ...params, airflow: rv }).uptakeRateMm3PerMin]);
    }
  }

  const field = FACTOR_META[chartFactor].field;
  const highlights: { x: number; y: number; label: string; color: string }[] = [];
  let matchesRecorded = false;
  readings.forEach((r, idx) => {
    const rx = r[field];
    const ry = r.uptakeRateMm3PerMin;
    const isNow = Math.abs(rx - currentX) < 1e-6 && Math.abs(ry - calc.uptakeRateMm3PerMin) < 0.05;
    if (isNow) matchesRecorded = true;
    highlights.push({
      x: rx,
      y: ry,
      label: isNow ? `R${idx + 1} (${ry.toFixed(1)})` : `R${idx + 1}`,
      color: idx === 0 ? '#f59e0b' : '#10b981',
    });
  });
  if (!matchesRecorded) {
    highlights.push({
      x: currentX,
      y: calc.uptakeRateMm3PerMin,
      label: `Now: ${calc.uptakeRateMm3PerMin.toFixed(1)}`,
      color: '#38bdf8',
    });
  }

  const telemetry: LabTelemetry = {
    metrics: [
      {
        label: 'Water Uptake Rate',
        value: `${calc.uptakeRateMm3PerMin.toFixed(1)} mm³/min`,
        accent: 'text-emerald-400',
      },
      {
        label: 'Meniscus Shift (5 min)',
        value: `${calc.bubbleTravel5MinMm.toFixed(1)} mm`,
        accent: 'text-cyan-400',
      },
      {
        label: 'Airflow / Humidity',
        value: `${calc.airflowMs.toFixed(1)} m/s · ${calc.humidityPct}% RH`,
      },
      {
        label: 'Fair-Test Evidence',
        value: evidenceEval.valid
          ? 'VERIFIED (2+ Readings)'
          : `${readings.length}/2 Readings`,
        accent: evidenceEval.valid ? 'text-emerald-400' : 'text-amber-400',
      },
    ],
    chartTitle,
    chartXLabel,
    chartYLabel: 'mm³/min',
    chartSeries: [
      {
        label: 'Water Uptake (mm³/min)',
        color: '#10b981',
        points: pts,
      },
    ],
    chartHighlightPoints: highlights,
    statusNote:
      'A bubble potometer directly measures water uptake (mm³/min; 1.0 mm² bore ⇒ 1 mm travel = 1 mm³). Because ~98–99% of absorbed water evaporates through leaf stomata (with ~1–2% used in photosynthesis and turgor), water uptake closely estimates the rate of transpiration.',
    goalMet: evidenceEval.valid,
    goalProgressText: evidenceEval.reason,
    evidenceRecord: evidenceEval.evidence,
  };

  return {
    calc,
    evidenceEval,
    chartFactor,
    telemetry,
  };
}
