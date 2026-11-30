import * as THREE from 'three';
import { LabTelemetry } from '../../types/curriculum';
import { ILabSimulation } from './LabBase';

/**
 * 3D Human Physiology Simulator: Heart Double Circulation, Lungs Boyle Ventilation,
 * Aerobic/Anaerobic Respiration, Digestion Bile Emulsification, Nephron & Homeostasis
 * Powers: B7, B9, B11, B12, B13, B14
 */
export class BioPhysioLab implements ILabSimulation {
  private group!: THREE.Group;
  private leftHeart!: THREE.Mesh;
  private rightHeart!: THREE.Mesh;
  private bloodCells: { mesh: THREE.Mesh; angle: number; systemic: boolean }[] = [];
  private leftLung!: THREE.Mesh;
  private rightLung!: THREE.Mesh;
  private diaphragm!: THREE.Mesh;
  private fatDroplets: THREE.Mesh[] = [];

  build(scene: THREE.Scene, mode: string): void {
    this.group = new THREE.Group();
    scene.add(this.group);

    if (mode === 'b11-lungs') {
      // 3D Trachea, Dual Expanding Lungs & Flattening Diaphragm (Boyle's Law!)
      const trachea = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.34, 2.2, 16),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
      );
      trachea.position.y = 4.1;
      this.group.add(trachea);

      const lungMat = new THREE.MeshStandardMaterial({
        color: 0xfb7185,
        emissive: 0x881337,
        emissiveIntensity: 0.25,
        roughness: 0.35,
      });
      this.leftLung = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 18), lungMat);
      this.leftLung.scale.set(0.9, 1.45, 0.85);
      this.leftLung.position.set(-1.35, 2.55, 0);

      this.rightLung = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 18), lungMat);
      this.rightLung.scale.set(0.9, 1.45, 0.85);
      this.rightLung.position.set(1.35, 2.55, 0);

      this.diaphragm = new THREE.Mesh(
        new THREE.CylinderGeometry(2.8, 2.9, 0.28, 28),
        new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4 })
      );
      this.diaphragm.position.y = 0.7;
      this.group.add(this.leftLung, this.rightLung, this.diaphragm);
      return;
    }

    if (mode === 'b7-digestion') {
      // 3D Bile Emulsification Chamber: large lipid blobs shattering into tiny micro-droplets!
      const chamber = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 2.6, 3.6, 28, 1, true),
        new THREE.MeshPhysicalMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.24, roughness: 0.1 })
      );
      chamber.position.y = 2.0;
      this.group.add(chamber);

      for (let i = 0; i < 28; i++) {
        const drop = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 14, 12),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.3 })
        );
        const a = (i / 28) * Math.PI * 2;
        const r = 0.4 + (i % 4) * 0.45;
        drop.position.set(Math.cos(a) * r, 0.9 + (i % 5) * 0.55, Math.sin(a) * r);
        drop.userData = { base: drop.position.clone() };
        this.group.add(drop);
        this.fatDroplets.push(drop);
      }
      return;
    }

    // Default: 3D Double-Circulation Beating Heart & Systemic/Pulmonary Loops (B9, B12, B13, B14)
    // Left ventricle (thick oxygenated crimson wall) + Right ventricle (thinner pulmonary sapphire wall)
    this.leftHeart = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 24, 20),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x9f1239, emissiveIntensity: 0.4, roughness: 0.25 })
    );
    this.leftHeart.scale.set(0.95, 1.25, 0.95);
    this.leftHeart.position.set(0.75, 2.3, 0);

    this.rightHeart = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 24, 20),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1e40af, emissiveIntensity: 0.35, roughness: 0.3 })
    );
    this.rightHeart.scale.set(0.9, 1.15, 0.9);
    this.rightHeart.position.set(-0.75, 2.3, 0);
    this.group.add(this.leftHeart, this.rightHeart);

    // Systemic (large high-pressure) & Pulmonary (smaller gentle-pressure) vessel rings
    const sysLoop = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.14, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0xef4444, transparent: true, opacity: 0.38 })
    );
    sysLoop.position.set(1.6, 2.3, 0);
    const pulLoop = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.12, 12, 48),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.38 })
    );
    pulLoop.position.set(-1.5, 2.3, 0);
    this.group.add(sysLoop, pulLoop);

    for (let i = 0; i < 24; i++) {
      const systemic = i < 14;
      const cell = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 10),
        new THREE.MeshBasicMaterial({ color: systemic ? 0xfb7185 : 0x60a5fa })
      );
      this.group.add(cell);
      this.bloodCells.push({ mesh: cell, angle: (i / 14) * Math.PI * 2, systemic });
    }
  }

  update(dt: number, elapsed: number, params: Record<string, number>, mode: string): LabTelemetry {
    if (mode === 'b11-lungs') {
      const rate = params.breathRate ?? 14; // breaths/min
      const depth = params.diaphragmPull ?? 55; // %
      const phase = Math.sin(elapsed * (rate / 10)); // +1 inhale, -1 exhale
      const scale = 1 + phase * (depth / 260);
      this.leftLung.scale.set(0.9 * scale, 1.45 * scale, 0.85 * scale);
      this.rightLung.scale.set(0.9 * scale, 1.45 * scale, 0.85 * scale);
      this.diaphragm.position.y = 0.85 - phase * (depth / 170);

      const tidalVol = Math.round(350 + depth * 12); // mL
      const alveolarP = (101.3 - phase * (depth * 0.035)).toFixed(2);
      const minuteVent = ((tidalVol * rate) / 1000).toFixed(1);

      const pts: [number, number][] = [];
      for (let t = 0; t <= 10; t += 0.5) {
        pts.push([t, Number((101.3 - Math.sin(t * (rate / 10)) * (depth * 0.035)).toFixed(2))]);
      }
      const goalMet = Number(minuteVent) >= 18;
      return {
        metrics: [
          { label: 'Alveolar Pressure', value: `${alveolarP} kPa`, accent: 'text-cyan-400' },
          { label: 'Tidal Volume', value: `${tidalVol} mL` },
          { label: 'Breathing Rate', value: `${rate.toFixed(0)} /min` },
          { label: 'Minute Ventilation', value: `${minuteVent} L/min`, accent: goalMet ? 'text-emerald-400' : 'text-amber-400' },
        ],
        chartTitle: 'Alveolar Pressure Wave (Boyle’s Law, kPa)',
        chartXLabel: 'Time (s)',
        chartYLabel: 'Pressure (kPa)',
        chartSeries: [{ label: 'Alveolar P', color: '#38bdf8', points: pts }],
        statusNote: 'As diaphragm contracts downward, thoracic volume expands and pressure drops below 101.3 kPa—air flows in!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Exercise ventilation ≥18 L/min clears CO₂ and feeds oxygen demand.'
          : 'Raise breathing rate & diaphragm pull to achieve ≥18 L/min exercise ventilation.',
      };
    }

    if (mode === 'b7-digestion') {
      const bile = params.bileLevel ?? 20;
      const ph = params.duodenumPh ?? 3.0;
      const scale = THREE.MathUtils.clamp(1.15 - bile * 0.0085, 0.28, 1.15);
      const spread = 1 + (bile / 100) * 0.85;
      this.fatDroplets.forEach((d, i) => {
        const base = d.userData.base as THREE.Vector3;
        d.scale.setScalar(scale);
        d.position.set(
          base.x * spread + Math.sin(elapsed * 1.8 + i) * 0.12,
          base.y + Math.cos(elapsed * 1.5 + i) * 0.1,
          base.z * spread
        );
      });
      const phOpt = Math.exp(-Math.pow((ph - 8.0) / 1.8, 2));
      const areaFactor = 1 + bile * 0.04;
      const digestRate = Math.min(100, Math.round(phOpt * areaFactor * 24));

      const pts: [number, number][] = [];
      for (let b = 0; b <= 100; b += 10) {
        pts.push([b, Math.min(100, Math.round(phOpt * (1 + b * 0.04) * 24))]);
      }
      const goalMet = digestRate >= 85;
      return {
        metrics: [
          { label: 'Bile Emulsification', value: `${bile.toFixed(0)}%` },
          { label: 'Duodenum pH', value: ph.toFixed(1), accent: ph >= 7.5 && ph <= 8.5 ? 'text-emerald-400' : 'text-rose-400' },
          { label: 'Surface Area Boost', value: `${areaFactor.toFixed(1)}×` },
          { label: 'Lipase Rate', value: `${digestRate}%`, accent: goalMet ? 'text-emerald-400' : 'text-amber-400' },
        ],
        chartTitle: 'Fat Digestion Rate vs Bile Emulsification',
        chartXLabel: 'Bile (%)',
        chartYLabel: 'Rate (%)',
        chartSeries: [{ label: 'Lipase Rate', color: '#f59e0b', points: pts }],
        statusNote: 'Alkaline bile neutralises stomach HCl to pH ~8.0 AND breaks lipid globs into micro-droplets for lipase!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Alkaline pH 8.0 + fine lipid emulsion hit ≥85% digestion efficiency.'
          : 'Neutralise duodenum to pH ~8.0 and raise bile ≥75% for ≥85% lipase rate.',
      };
    }

    // Heart / Respiration / Kidney / Homeostasis modes (B9, B12, B13, B14)
    const intensity = params.exercise ?? 55; // 0..100
    const oxygenSupply = params.oxygen ?? 70; // 0..100
    const bpm = Math.round(62 + intensity * 1.15);
    const beatFreq = bpm / 60;
    const pulse = 1 + Math.pow(Math.max(0, Math.sin(elapsed * Math.PI * 2 * beatFreq)), 4) * 0.18;

    this.leftHeart.scale.set(0.95 * pulse, 1.25 * pulse, 0.95 * pulse);
    this.rightHeart.scale.set(0.9 * pulse, 1.15 * pulse, 0.9 * pulse);

    this.bloodCells.forEach((c) => {
      c.angle += dt * (1.2 + (bpm / 80) * 1.4) * (c.systemic ? 1 : -1.15);
      const r = c.systemic ? 3.4 : 2.1;
      const cx = c.systemic ? 1.6 : -1.5;
      c.mesh.position.set(cx + Math.cos(c.angle) * r, 2.3 + Math.sin(c.angle) * r, 0);
    });

    const lacticDebt = Math.max(0, Math.round(intensity - oxygenSupply * 0.92));
    const coreTemp = (36.8 + Math.max(0, (intensity - oxygenSupply * 0.5) * 0.045)).toFixed(1);
    const pts: [number, number][] = [];
    for (let x = 0; x <= 100; x += 10) {
      pts.push([x, Math.round(62 + x * 1.15)]);
    }

    const goalMet =
      mode === 'b12-respiration'
        ? lacticDebt <= 5 && oxygenSupply >= 80
        : mode === 'b14-homeostasis' || mode === 'b13-kidney'
          ? Number(coreTemp) <= 37.5 && oxygenSupply >= 75
          : bpm >= 120 && oxygenSupply >= 75;

    return {
      metrics: [
        { label: 'Heart Rate', value: `${bpm} BPM`, accent: 'text-rose-400' },
        { label: 'Left Ventricle P', value: `${Math.round(115 + intensity * 0.55)} mmHg` },
        { label: 'Lactic Acid Debt', value: `${lacticDebt} mmol`, accent: lacticDebt <= 5 ? 'text-emerald-400' : 'text-amber-400' },
        { label: 'Core Temp', value: `${coreTemp} °C`, accent: Number(coreTemp) <= 37.6 ? 'text-emerald-400' : 'text-rose-400' },
      ],
      chartTitle: 'Cardiac Heart Rate (BPM) vs Metabolic Demand',
      chartXLabel: 'Demand (%)',
      chartYLabel: 'BPM',
      chartSeries: [{ label: 'Heart Rate', color: '#f43f5e', points: pts }],
      statusNote:
        lacticDebt > 10
          ? 'Oxygen demand exceeds supply: muscles resort to anaerobic respiration, accumulating lactic acid!'
          : 'Aerobic oxidation in mitochondria matched by strong double circulation and stable homeostasis.',
      goalMet,
      goalProgressText: goalMet
        ? 'Goal met! Cardiovascular & homeostatic recovery stabilized!'
        : 'Boost oxygen/hydration supply ≥80% and balance demand to clear lactic debt & stabilize core temp.',
    };
  }
}
