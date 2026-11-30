import * as THREE from 'three';
import { LabTelemetry } from '../../types/curriculum';
import { ILabSimulation } from './LabBase';

/**
 * 3D Organic Chemistry Cracking, Bromine Water Test, Addition Polymerisation & Haber Equilibrium Lab
 * Powers: C11 (plus equilibrium mode)
 */
export class ChemOrganicLab implements ILabSimulation {
  private group!: THREE.Group;
  private chainGroup!: THREE.Group;
  private carbonSpheres: THREE.Mesh[] = [];
  private bromineTubeLiquid!: THREE.Mesh;

  build(scene: THREE.Scene, _mode: string): void {
    this.group = new THREE.Group();
    scene.add(this.group);

    // 3D Hydrocarbon / Polymer Backbone Visualizer
    this.chainGroup = new THREE.Group();
    this.chainGroup.position.set(-1.1, 2.5, 0);

    for (let i = 0; i < 10; i++) {
      const c = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 16, 14),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.3 })
      );
      c.position.set((i - 4.5) * 0.72, (i % 2 === 0 ? 0.25 : -0.25), 0);
      // Attached hydrogen atoms
      for (let h = -1; h <= 1; h += 2) {
        const hyd = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
        );
        hyd.position.set(0, h * 0.48, h * 0.2);
        c.add(hyd);
      }
      this.chainGroup.add(c);
      this.carbonSpheres.push(c);
    }
    this.group.add(this.chainGroup);

    // Bromine Water Test Tube on right side!
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 3.6, 20, 1, true),
      new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.3 })
    );
    tube.position.set(3.8, 2.0, 0);
    this.bromineTubeLiquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 2.2, 20),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.35, transparent: true, opacity: 0.8 })
    );
    this.bromineTubeLiquid.position.set(3.8, 1.35, 0);
    this.group.add(tube, this.bromineTubeLiquid);
  }

  update(dt: number, elapsed: number, params: Record<string, number>, _mode: string): LabTelemetry {
    const modeIdx = Math.round(params.process ?? 0); // 0=Long Alkane C10H22, 1=Cracking -> C8H18 + Ethene C2H4, 2=Polymerisation Poly(ethene)
    const temp = params.crackerTemp ?? 300;

    const cracked = modeIdx >= 1 && temp >= 550;
    const polymerised = modeIdx === 2;

    this.chainGroup.rotation.y = Math.sin(elapsed * 0.7) * 0.45;
    this.carbonSpheres.forEach((c, idx) => {
      let tx = (idx - 4.5) * 0.72;
      let ty = idx % 2 === 0 ? 0.25 : -0.25;
      if (cracked && !polymerised && idx >= 8) {
        // Split off unsaturated Ethene (C2H4) fragment with glowing emerald double bond!
        tx += 1.25;
        ty += 0.65;
        (c.material as THREE.MeshStandardMaterial).emissive.setHex(0x10b981);
      } else if (polymerised) {
        // Linked repeating poly(ethene) zigzag chain glowing cyan!
        tx = (idx - 4.5) * 0.68;
        ty = Math.sin(elapsed * 2 + idx * 0.7) * 0.25 + (idx % 2 === 0 ? 0.28 : -0.28);
        (c.material as THREE.MeshStandardMaterial).emissive.setHex(0x06b6d4);
      } else {
        (c.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
      }
      c.position.x = THREE.MathUtils.lerp(c.position.x, tx, dt * 4);
      c.position.y = THREE.MathUtils.lerp(c.position.y, ty, dt * 4);
    });

    // Bromine water decolourises from orange to crystal colourless ONLY when unsaturated alkene (C=C) is present!
    const hasAlkene = cracked && !polymerised;
    const bMat = this.bromineTubeLiquid.material as THREE.MeshStandardMaterial;
    bMat.color.lerp(new THREE.Color(hasAlkene ? 0xe0f2fe : 0xf97316), dt * 5);
    bMat.emissive.lerp(new THREE.Color(hasAlkene ? 0x0c4a6e : 0xc2410c), dt * 5);

    const pts: [number, number][] = [
      [1, 10],
      [2, 32],
      [3, 56],
      [4, 88],
      [5, 95],
    ];
    const goalMet = hasAlkene;
    return {
      metrics: [
        { label: 'Stage', value: ['Decane Alkane', 'Cracked: Octane + Ethene', 'Poly(ethene) Chain'][modeIdx] },
        { label: 'Catalyst Temp', value: `${temp.toFixed(0)} °C`, accent: temp >= 550 ? 'text-amber-400' : 'text-slate-300' },
        { label: 'Bonding', value: hasAlkene ? 'C=C Double Bond (Unsaturated)' : 'C–C Single Bonds (Saturated)' },
        { label: 'Bromine Water', value: hasAlkene ? 'DECOLOURISED!' : 'Stays Orange-Brown', accent: hasAlkene ? 'text-emerald-400' : 'text-amber-400' },
      ],
      chartTitle: 'Alkene Cracking Yield (%) vs Reactor Temperature',
      chartXLabel: 'Temp Step',
      chartYLabel: 'Yield (%)',
      chartSeries: [{ label: 'Alkene Yield', color: '#f59e0b', points: pts }],
      statusNote:
        hasAlkene
          ? 'Hot alumina catalyst (≥550 °C) cracked decane into octane + ethene; ethene’s C=C bond breaks to add Br₂ (colourless)!'
          : 'Alkanes and finished poly(ethene) are saturated (only C–C single bonds), so bromine water remains orange.',
      goalMet,
      goalProgressText: goalMet
        ? 'Goal met! Catalytic cracking produced ethene and decolourised bromine water!'
        : 'Select Cracking mode and heat the alumina catalyst to ≥550 °C to produce alkene & decolourise Br₂ water.',
    };
  }
}
