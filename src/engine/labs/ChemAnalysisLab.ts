import * as THREE from 'three';
import { LabTelemetry } from '../../types/curriculum';
import { ILabSimulation } from './LabBase';

/**
 * 3D Chemistry Electrolysis Cell, Acid-Base Burette Titration, Water Purification & Bunsen Flame Tests
 * Powers: C4, C7, C10, C12
 */
export class ChemAnalysisLab implements ILabSimulation {
  private group!: THREE.Group;
  private flaskLiquid!: THREE.Mesh;
  private dropMesh!: THREE.Mesh;
  private flameOuter!: THREE.Mesh;
  private flameInner!: THREE.Mesh;
  private ions: { mesh: THREE.Mesh; charge: number }[] = [];
  private bubbles: THREE.Mesh[] = [];
  private cathodeMesh!: THREE.Mesh;

  build(scene: THREE.Scene, mode: string): void {
    this.group = new THREE.Group();
    scene.add(this.group);

    if (mode === 'c4-electrolysis') {
      // 3D DC Electrolysis Beaker with Graphite/Copper Cathode & Anode + Migrating Ions
      const beaker = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 3.6, 3.4),
        new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.24, roughness: 0.08 })
      );
      beaker.position.y = 2.0;
      const electrolyte = new THREE.Mesh(
        new THREE.BoxGeometry(5.4, 2.7, 3.2),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, transparent: true, opacity: 0.42 })
      );
      electrolyte.position.y = 1.55;
      this.group.add(beaker, electrolyte);

      // Negative Cathode (left, blue collar) & Positive Anode (right, red collar)
      this.cathodeMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 3.8, 16),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
      );
      this.cathodeMesh.position.set(-1.6, 2.4, 0);
      const anode = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 3.8, 16),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
      );
      anode.position.set(1.6, 2.4, 0);
      const negCap = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 16), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      negCap.position.set(-1.6, 4.3, 0);
      const posCap = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 16), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
      posCap.position.set(1.6, 4.3, 0);
      this.group.add(this.cathodeMesh, anode, negCap, posCap);

      // Migrating Cations (+) -> left Cathode, Anions (-) -> right Anode
      for (let i = 0; i < 24; i++) {
        const charge = i % 2 === 0 ? 1 : -1;
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 10, 10),
          new THREE.MeshBasicMaterial({ color: charge > 0 ? 0xfbbf24 : 0x34d399 })
        );
        m.position.set((Math.random() - 0.5) * 3.0, 0.6 + Math.random() * 2.0, (Math.random() - 0.5) * 1.8);
        this.group.add(m);
        this.ions.push({ mesh: m, charge });
      }
      // Rising gas bubbles at both electrodes
      for (let i = 0; i < 24; i++) {
        const b = new THREE.Mesh(
          new THREE.SphereGeometry(0.09, 8, 8),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xe0f2fe : 0xa3e635 })
        );
        b.position.set(i % 2 === 0 ? -1.6 : 1.6, 0.8 + Math.random() * 2.2, (Math.random() - 0.5) * 0.4);
        this.group.add(b);
        this.bubbles.push(b);
      }
      return;
    }

    if (mode === 'c12-analysis') {
      // 3D Bunsen Burner Flame Test + Wire Loop
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.3, 0.35, 24),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.3 })
      );
      base.position.y = 0.2;
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.32, 2.2, 16),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 })
      );
      barrel.position.y = 1.4;
      this.group.add(base, barrel);

      this.flameOuter = new THREE.Mesh(
        new THREE.ConeGeometry(0.68, 2.6, 20),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 })
      );
      this.flameOuter.position.y = 3.7;
      this.flameInner = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 1.4, 16),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
      );
      this.flameInner.position.y = 3.2;
      this.group.add(this.flameOuter, this.flameInner);

      // Nichrome wire dipping sample into flame
      const wire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 3.2, 8),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9 })
      );
      wire.rotation.z = Math.PI / 2.4;
      wire.position.set(1.5, 2.8, 0);
      this.group.add(wire);
      return;
    }

    // Default: 3D Precision Burette & Conical Flask Acid-Base Titration (C7 & C10)
    // Retort stand
    const standBase = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.22, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5 })
    );
    standBase.position.y = 0.12;
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 6.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 })
    );
    rod.position.set(-1.3, 3.2, 0);
    this.group.add(standBase, rod);

    // Conical Flask + Indicator Liquid
    const flask = new THREE.Mesh(
      new THREE.ConeGeometry(1.45, 2.2, 28, 1, true),
      new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.3, roughness: 0.05 })
    );
    flask.position.set(0.2, 1.35, 0);
    this.flaskLiquid = new THREE.Mesh(
      new THREE.ConeGeometry(1.3, 1.15, 24),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0x991b1b,
        emissiveIntensity: 0.4,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.flaskLiquid.position.set(0.2, 0.82, 0);
    this.group.add(flask, this.flaskLiquid);

    // Tall graduated Burette above flask
    const burette = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 3.2, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.45 })
    );
    burette.position.set(0.2, 4.4, 0);
    this.dropMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    this.dropMesh.position.set(0.2, 2.6, 0);
    this.group.add(burette, this.dropMesh);
  }

  update(dt: number, elapsed: number, params: Record<string, number>, mode: string): LabTelemetry {
    if (mode === 'c4-electrolysis') {
      const voltage = params.voltage ?? 6.0; // V
      const electrolyteIdx = Math.round(params.electrolyte ?? 0); // 0=Brine NaCl(aq), 1=CuSO4(aq)
      const flowSpeed = voltage * 0.25;

      // Copper-plate the cathode orange if CuSO4(aq)!
      const cathMat = this.cathodeMesh.material as THREE.MeshStandardMaterial;
      cathMat.color.lerp(new THREE.Color(electrolyteIdx === 1 && voltage >= 3 ? 0xd97706 : 0x334155), dt * 3);

      this.ions.forEach((ion) => {
        ion.mesh.position.x -= ion.charge * dt * flowSpeed;
        if (ion.charge > 0 && ion.mesh.position.x < -1.4) ion.mesh.position.x = 1.4;
        if (ion.charge < 0 && ion.mesh.position.x > 1.4) ion.mesh.position.x = -1.4;
      });
      this.bubbles.forEach((b, i) => {
        const isCathode = i % 2 === 0;
        b.visible = voltage >= 2 && !(electrolyteIdx === 1 && isCathode); // Cu plates solid instead of gas!
        b.position.y += dt * (0.6 + flowSpeed * 0.9);
        if (b.position.y > 2.95) b.position.y = 0.7;
      });

      const current = (voltage * 0.45).toFixed(1);
      const h2Rate = electrolyteIdx === 0 ? Math.round(voltage * 5.2) : 0;
      const pts: [number, number][] = [];
      for (let v = 0; v <= 12; v += 2) {
        pts.push([v, Number((v * 0.45).toFixed(1))]);
      }

      const goalMet = voltage >= 6 && electrolyteIdx === 0;
      return {
        metrics: [
          { label: 'DC Supply', value: `${voltage.toFixed(1)} V (${current} A)` },
          { label: 'Cathode (−) Product', value: electrolyteIdx === 0 ? 'H₂ Gas (2H⁺+2e⁻→H₂)' : 'Copper Metal Plating', accent: 'text-cyan-400' },
          { label: 'Anode (+) Product', value: electrolyteIdx === 0 ? 'Cl₂ Gas (2Cl⁻→Cl₂+2e⁻)' : 'O₂ Gas (OH⁻ oxidised)', accent: 'text-amber-400' },
          { label: 'H₂ Fuel Yield', value: `${h2Rate} cm³/min`, accent: goalMet ? 'text-emerald-400' : 'text-slate-300' },
        ],
        chartTitle: 'Electrolysis Current (A) vs DC Voltage (V)',
        chartXLabel: 'Voltage (V)',
        chartYLabel: 'Current (A)',
        chartSeries: [{ label: 'Current', color: '#fbbf24', points: pts }],
        statusNote: 'Cations (+) migrate to negative Cathode (reduction = gain e⁻); Anions (−) migrate to positive Anode (oxidation = loss e⁻).',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Brine electrolysis at ≥6 V collecting clean H₂ gas at the cathode!'
          : 'Select Brine NaCl(aq) and raise DC voltage ≥6.0 V to collect H₂ fuel at the cathode.',
      };
    }

    if (mode === 'c12-analysis') {
      const ionIdx = Math.round(params.cation ?? 4); // 0=Li, 1=Na, 2=K, 3=Ca, 4=Cu
      const flameColors = [0xdc2626, 0xfacc15, 0xc084fc, 0xf97316, 0x10b981];
      const names = ['Li⁺ (Crimson Red)', 'Na⁺ (Bright Yellow)', 'K⁺ (Lilac)', 'Ca²⁺ (Orange-Red)', 'Cu²⁺ (Blue-Green)'];
      const ppt = ['No ppt', 'No ppt', 'No ppt', 'White ppt (insol)', 'Light Blue ppt'];

      const fMat = this.flameOuter.material as THREE.MeshBasicMaterial;
      fMat.color.lerp(new THREE.Color(flameColors[ionIdx]), dt * 6);
      this.flameOuter.scale.set(
        1 + Math.sin(elapsed * 18) * 0.06,
        1 + Math.cos(elapsed * 22) * 0.08,
        1 + Math.sin(elapsed * 15) * 0.06
      );

      const wavelengths = [670, 589, 405, 622, 510];
      const pts: [number, number][] = [
        [1, 670],
        [2, 589],
        [3, 405],
        [4, 622],
        [5, 510],
      ];
      const goalMet = ionIdx === 4;
      return {
        metrics: [
          { label: 'Flame Emission', value: names[ionIdx], accent: 'text-emerald-400' },
          { label: 'Dominant λ', value: `${wavelengths[ionIdx]} nm` },
          { label: '+ NaOH(aq) Test', value: ppt[ionIdx], accent: 'text-cyan-400' },
          { label: 'Chromatography Rf', value: '0.68 (d_spot / d_front)' },
        ],
        chartTitle: 'Flame Test Emission Wavelengths (nm) by Cation',
        chartXLabel: 'Ion (1=Li..5=Cu)',
        chartYLabel: 'λ (nm)',
        chartSeries: [{ label: 'Emission λ', color: '#10b981', points: pts }],
        statusNote: 'Thermal energy excites metal electrons; jumping back down emits unique element-specific photons!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Identified harbor pollutant Cu²⁺ by its blue-green flame and light-blue NaOH precipitate!'
          : 'Test unknown cations until you match the harbor sample’s blue-green flame & blue NaOH precipitate (Cu²⁺).',
      };
    }

    // C7 Burette Titration & C10 Water Neutralisation
    const volNaOH = params.naohVolume ?? 10.0; // 0..50 cm³, equivalence at 25.0 cm³
    // Authentic S-shaped strong acid / strong base titration pH curve
    const diff = volNaOH - 25.0;
    const pH = Number((7.0 + (6.0 * Math.atan(diff * 1.15)) / (Math.PI / 2)).toFixed(2));

    // Universal indicator color smoothly shifts Red -> Orange -> Emerald Green (pH 7.0!) -> Blue -> Violet
    const indColor =
      pH < 4 ? 0xef4444 : pH < 6.4 ? 0xf59e0b : pH <= 7.6 ? 0x10b981 : pH < 10 ? 0x3b82f6 : 0x8b5cf6;
    const lMat = this.flaskLiquid.material as THREE.MeshStandardMaterial;
    lMat.color.lerp(new THREE.Color(indColor), dt * 6);
    lMat.emissive.lerp(new THREE.Color(indColor), dt * 4);

    // Animate falling burette droplet
    this.dropMesh.position.y = 2.75 - ((elapsed * 2.2) % 1.8);

    const pts: [number, number][] = [];
    for (let v = 0; v <= 50; v += 2.5) {
      pts.push([v, Number((7.0 + (6.0 * Math.atan((v - 25.0) * 1.15)) / (Math.PI / 2)).toFixed(1))]);
    }

    const goalMet = Math.abs(pH - 7.0) <= 0.7;
    return {
      metrics: [
        { label: 'NaOH Added', value: `${volNaOH.toFixed(1)} cm³` },
        { label: 'Flask pH', value: pH.toFixed(2), accent: goalMet ? 'text-emerald-400' : pH < 7 ? 'text-rose-400' : 'text-violet-400' },
        { label: 'Indicator', value: pH < 6.4 ? 'Acidic (Red/Orange)' : pH <= 7.6 ? 'NEUTRAL (Green!)' : 'Alkaline (Blue/Violet)' },
        { label: 'Ionic Equation', value: 'H⁺ + OH⁻ → H₂O' },
      ],
      chartTitle: 'Titration S-Curve: pH vs Volume of NaOH (cm³)',
      chartXLabel: 'NaOH (cm³)',
      chartYLabel: 'pH',
      chartSeries: [{ label: 'pH Curve', color: '#10b981', points: pts }],
      statusNote: 'Notice the steep vertical jump right around 25.0 cm³—a single drop swings pH from 3 to 11 at equivalence!',
      goalMet,
      goalProgressText: goalMet
        ? 'Goal met! Exact pH 7.0 neutralisation equivalence point achieved!'
        : 'Titrate NaOH carefully near 25.0 cm³ until universal indicator turns neutral emerald green (pH 6.3–7.7).',
    };
  }
}
