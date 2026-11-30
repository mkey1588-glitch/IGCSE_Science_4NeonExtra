import * as THREE from 'three';
import { LabTelemetry } from '../../types/curriculum';
import { ILabSimulation } from './LabBase';

/**
 * 3D Chemistry Kinetic States, Chemical Energetics & Collision Theory Rate Lab
 * Powers: C1, C5, C6
 */
export class ChemKineticsLab implements ILabSimulation {
  private group!: THREE.Group;
  private particles: { mesh: THREE.Mesh; vel: THREE.Vector3; gridPos: THREE.Vector3 }[] = [];
  private syringePlunger!: THREE.Mesh;
  private calorimeterLiquid!: THREE.Mesh;
  private catalystMesh!: THREE.Mesh;

  build(scene: THREE.Scene, mode: string): void {
    this.group = new THREE.Group();
    scene.add(this.group);

    if (mode === 'c5-energetics') {
      // 3D Insulated Calorimeter Beaker + Glowing Thermal Chamber + Thermometer
      const beaker = new THREE.Mesh(
        new THREE.CylinderGeometry(2.1, 2.1, 3.8, 28, 1, true),
        new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.3, roughness: 0.08 })
      );
      beaker.position.y = 2.0;
      this.calorimeterLiquid = new THREE.Mesh(
        new THREE.CylinderGeometry(1.98, 1.98, 2.4, 24),
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xc2410c,
          emissiveIntensity: 0.55,
          roughness: 0.2,
          transparent: true,
          opacity: 0.78,
        })
      );
      this.calorimeterLiquid.position.y = 1.3;
      this.group.add(beaker, this.calorimeterLiquid);

      // 3D Glass Thermometer
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 4.4, 12),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.65 })
      );
      stem.position.set(0.8, 3.0, 0);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      bulb.position.set(0.8, 0.9, 0);
      this.group.add(stem, bulb);
      return;
    }

    // 3D Transparent Reaction / Kinetic Particle Box (C1 States & C6 Collision Rates)
    const boxEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(4.4, 3.8, 3.8)),
      new THREE.LineBasicMaterial({ color: 0xf59e0b })
    );
    boxEdges.position.set(mode === 'c6-rates' ? -1.4 : 0, 2.1, 0);
    this.group.add(boxEdges);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(4.36, 3.76, 3.76),
      new THREE.MeshPhysicalMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.12, roughness: 0.1 })
    );
    glass.position.copy(boxEdges.position);
    this.group.add(glass);

    // Optional iron/MnO2 catalyst plate inside reaction vessel
    this.catalystMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 0.16, 20),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 })
    );
    this.catalystMesh.position.set(boxEdges.position.x, 0.35, 0);
    this.catalystMesh.visible = mode === 'c6-rates';
    this.group.add(this.catalystMesh);

    // 36 Animated Colliding Particles (arranged neatly on a 3×4×3 crystal lattice when solid!)
    let idx = 0;
    for (let ix = 0; ix < 3; ix++) {
      for (let iy = 0; iy < 4; iy++) {
        for (let iz = 0; iz < 3; iz++) {
          const isReactantB = mode === 'c6-rates' && idx % 2 === 1;
          const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.22, 12, 10),
            new THREE.MeshStandardMaterial({
              color: isReactantB ? 0x38bdf8 : 0xf59e0b,
              emissive: isReactantB ? 0x0369a1 : 0xb45309,
              emissiveIntensity: 0.4,
              roughness: 0.25,
            })
          );
          const gx = boxEdges.position.x + (ix - 1) * 0.85;
          const gy = 0.7 + iy * 0.72;
          const gz = (iz - 1) * 0.85;
          mesh.position.set(gx, gy, gz);
          this.group.add(mesh);
          this.particles.push({
            mesh,
            gridPos: new THREE.Vector3(gx, gy, gz),
            vel: new THREE.Vector3(
              (Math.random() - 0.5) * 3,
              (Math.random() - 0.5) * 3,
              (Math.random() - 0.5) * 3
            ),
          });
          idx++;
        }
      }
    }

    if (mode === 'c6-rates') {
      // 3D Gas Syringe attached to reaction vessel measuring CO2 gas volume!
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 3.8, 20, 1, true),
        new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.32 })
      );
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(3.2, 2.2, 0);
      this.syringePlunger = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.48, 2.8, 16),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.4 })
      );
      this.syringePlunger.rotation.z = Math.PI / 2;
      this.syringePlunger.position.set(3.4, 2.2, 0);
      this.group.add(barrel, this.syringePlunger);
    }
  }

  update(dt: number, elapsed: number, params: Record<string, number>, mode: string): LabTelemetry {
    if (mode === 'c5-energetics') {
      const broken = params.bondsBroken ?? 678; // kJ/mol
      const formed = params.bondsFormed ?? 862; // kJ/mol
      const deltaH = broken - formed; // Negative = Exothermic!
      const isExo = deltaH < 0;
      const mat = this.calorimeterLiquid.material as THREE.MeshStandardMaterial;
      mat.color.lerp(new THREE.Color(isExo ? 0xf97316 : 0x06b6d4), dt * 4);
      mat.emissive.lerp(new THREE.Color(isExo ? 0xc2410c : 0x0e7490), dt * 4);

      const finalTemp = (22 - deltaH * 0.09).toFixed(1);
      const pts: [number, number][] = [
        [0, 50],
        [2, 50],
        [4.5, 50 + Math.min(45, broken * 0.05)],
        [7, 50 + deltaH * 0.08],
        [10, 50 + deltaH * 0.08],
      ];

      const goalMet = deltaH <= -150;
      return {
        metrics: [
          { label: 'Bonds Broken (+)', value: `+${broken.toFixed(0)} kJ` },
          { label: 'Bonds Formed (−)', value: `−${formed.toFixed(0)} kJ` },
          { label: 'Enthalpy ΔH', value: `${deltaH > 0 ? '+' : ''}${deltaH.toFixed(0)} kJ/mol`, accent: isExo ? 'text-amber-400' : 'text-cyan-400' },
          { label: 'Reaction Type', value: isExo ? `EXOTHERMIC (${finalTemp}°C)` : `ENDOTHERMIC (${finalTemp}°C)` },
        ],
        chartTitle: 'Reaction Pathway Energy Diagram (Reactants → Ea → Products)',
        chartXLabel: 'Progress',
        chartYLabel: 'Energy (rel)',
        chartSeries: [{ label: 'Enthalpy', color: isExo ? '#f97316' : '#06b6d4', points: pts }],
        statusNote: isExo
          ? 'More energy is released forming new bonds than absorbed breaking old ones (ΔH < 0) — heats surroundings!'
          : 'More energy is absorbed breaking bonds than released forming products (ΔH > 0) — cools surroundings!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Calibrated a strongly exothermic self-heating pack (ΔH ≤ −150 kJ/mol)!'
          : 'Adjust bond energies so ΔH = Broken − Formed is ≤ −150 kJ/mol (exothermic).',
      };
    }

    if (mode === 'c6-rates') {
      const temp = params.temperature ?? 30;
      const conc = params.concentration ?? 1.0;
      const catalyst = Math.round(params.catalyst ?? 0); // 0 or 1
      this.catalystMesh.visible = catalyst === 1;

      const rateFactor = (0.3 + conc * 0.7) * Math.pow(1.045, temp - 20) * (catalyst ? 1.75 : 1.0);
      const speed = 0.7 + rateFactor * 1.1;

      // Bounce particles inside reaction chamber
      const cx = -1.4;
      for (const p of this.particles) {
        p.mesh.position.addScaledVector(p.vel, dt * speed);
        if (Math.abs(p.mesh.position.x - cx) > 1.85) p.vel.x *= -1;
        if (p.mesh.position.y < 0.5 || p.mesh.position.y > 3.7) p.vel.y *= -1;
        if (Math.abs(p.mesh.position.z) > 1.55) p.vel.z *= -1;
      }

      // Slide gas syringe plunger smoothly with rate!
      const vol = Math.min(100, Math.round(rateFactor * 26));
      if (this.syringePlunger) {
        this.syringePlunger.position.x = THREE.MathUtils.lerp(
          this.syringePlunger.position.x,
          2.6 + (vol / 100) * 2.1,
          dt * 4
        );
      }

      const pts: [number, number][] = [];
      for (let t = 0; t <= 60; t += 6) {
        pts.push([t, Math.round(95 * (1 - Math.exp(-0.025 * rateFactor * t)))]);
      }

      const goalMet = catalyst === 1 && vol >= 80;
      return {
        metrics: [
          { label: 'Temperature', value: `${temp.toFixed(0)} °C` },
          { label: 'Concentration', value: `${conc.toFixed(1)} mol/dm³` },
          { label: 'Catalyst', value: catalyst ? 'ACTIVE (Lower Ea)' : 'None', accent: catalyst ? 'text-emerald-400' : 'text-slate-400' },
          { label: 'Initial CO₂ Rate', value: `${vol} cm³/min`, accent: goalMet ? 'text-emerald-400' : 'text-amber-400' },
        ],
        chartTitle: 'Gas Syringe CO₂ Volume (cm³) vs Time (s)',
        chartXLabel: 'Time (s)',
        chartYLabel: 'Volume (cm³)',
        chartSeries: [{ label: 'CO₂ Collected', color: '#f59e0b', points: pts }],
        statusNote:
          catalyst
            ? 'Catalyst provides an alternative reaction pathway with lower activation energy Ea—more collisions succeed!'
            : 'Raise temperature/concentration or add a catalyst to increase successful collision frequency per second.',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Catalyst engaged and collision rate ≥80 cm³/min achieved!'
          : 'Enable catalyst and tune temp/concentration so initial gas rate reaches ≥80 cm³/min.',
      };
    }

    // Default: C1 States of Matter & Heating Curve (-20 °C Solid -> 0 °C Melt -> Liquid -> 100 °C Boil -> Gas)
    const temp = params.temperature ?? -10;
    const state =
      temp < 0 ? 'SOLID (Vibrating Lattice)' : temp < 100 ? 'LIQUID (Sliding Particles)' : 'GAS (Rapid Random Motion)';

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (temp < 0) {
        // Vibrate tightly around crystal lattice sites
        const amp = 0.04 + ((temp + 30) / 30) * 0.05;
        p.mesh.position.set(
          p.gridPos.x + Math.sin(elapsed * 22 + i) * amp,
          p.gridPos.y + Math.cos(elapsed * 20 + i) * amp,
          p.gridPos.z + Math.sin(elapsed * 18 + i * 2) * amp
        );
      } else if (temp < 100) {
        // Flow within bottom half of container
        const sp = 0.6 + (temp / 100) * 1.1;
        p.mesh.position.addScaledVector(p.vel, dt * sp);
        if (Math.abs(p.mesh.position.x) > 1.85) p.vel.x *= -1;
        if (p.mesh.position.y < 0.45) { p.mesh.position.y = 0.45; p.vel.y = Math.abs(p.vel.y); }
        if (p.mesh.position.y > 2.2) { p.mesh.position.y = 2.2; p.vel.y = -Math.abs(p.vel.y); }
        if (Math.abs(p.mesh.position.z) > 1.55) p.vel.z *= -1;
      } else {
        // Rapid high-energy gas filling entire chamber
        const sp = 2.1 + ((temp - 100) / 60) * 1.8;
        p.mesh.position.addScaledVector(p.vel, dt * sp);
        if (Math.abs(p.mesh.position.x) > 1.85) p.vel.x *= -1;
        if (p.mesh.position.y < 0.45 || p.mesh.position.y > 3.7) p.vel.y *= -1;
        if (Math.abs(p.mesh.position.z) > 1.55) p.vel.z *= -1;
      }
    }

    // Authentic IGCSE Heating Curve with flat melting (0 °C) and boiling (100 °C) plateaus!
    const heatingPts: [number, number][] = [
      [0, -25],
      [1.5, 0],
      [3.5, 0],
      [6, 100],
      [8.5, 100],
      [10, 140],
    ];
    const goalMet = temp >= 105;
    return {
      metrics: [
        { label: 'Temperature', value: `${temp.toFixed(0)} °C`, accent: 'text-amber-400' },
        { label: 'State of Matter', value: state, accent: temp >= 100 ? 'text-cyan-400' : 'text-emerald-400' },
        { label: 'Kinetic Energy', value: `${Math.round(temp + 273)} K` },
        { label: 'Diffusion (NH₃ vs HCl)', value: 'NH₃ 1.46× faster' },
      ],
      chartTitle: 'Heating Curve of Water (Flat Phase Plateaus at 0°C & 100°C)',
      chartXLabel: 'Heat Energy',
      chartYLabel: 'Temp (°C)',
      chartSeries: [{ label: 'Temp (°C)', color: '#f59e0b', points: heatingPts }],
      statusNote:
        'During melting (0 °C) and boiling (100 °C), added thermal energy breaks intermolecular attractions so temperature stays flat!',
      goalMet,
      goalProgressText: goalMet
        ? 'Goal met! Particles vaporized past 100 °C into rapid random gas motion!'
        : 'Heat the solid crystal lattice past both melting (0 °C) and boiling (100 °C) to ≥105 °C.',
    };
  }
}
