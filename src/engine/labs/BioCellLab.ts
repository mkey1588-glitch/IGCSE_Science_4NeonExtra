import * as THREE from 'three';
import { LabTelemetry } from '../../types/curriculum';
import { ILabSimulation } from './LabBase';

/**
 * 3D Biology Cell, Osmosis, Enzyme, Food-Test, Immunity & Fermenter Simulator
 * Powers: B1, B2, B3, B4, B5, B10, B15, B21
 */
export class BioCellLab implements ILabSimulation {
  private group!: THREE.Group;
  private vacuole!: THREE.Mesh;
  private membrane!: THREE.Mesh;
  private enzymeLobe1!: THREE.Mesh;
  private enzymeLobe2!: THREE.Mesh;
  private substrate!: THREE.Mesh;
  private waterParticles: THREE.Mesh[] = [];
  private reagentLiquids: THREE.Mesh[] = [];
  private impeller!: THREE.Group;
  private microbeSpheres: THREE.Mesh[] = [];

  build(scene: THREE.Scene, mode: string): void {
    this.group = new THREE.Group();
    scene.add(this.group);

    if (mode === 'b5-enzymes') {
      // 3D Lock-and-Key Enzyme Active Site + Substrate + Temperature Heat Plate
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(3.8, 4.1, 0.35, 32),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 })
      );
      plate.position.y = 0.2;
      this.group.add(plate);

      // Two-lobed globular enzyme forming a crisp U-shaped active site cleft
      const enzMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x065f46,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.2,
      });
      this.enzymeLobe1 = new THREE.Mesh(new THREE.SphereGeometry(1.45, 24, 20), enzMat);
      this.enzymeLobe1.position.set(-1.1, 2.2, 0);
      this.enzymeLobe1.scale.set(1.0, 1.2, 0.9);
      this.enzymeLobe2 = new THREE.Mesh(new THREE.SphereGeometry(1.45, 24, 20), enzMat);
      this.enzymeLobe2.position.set(1.1, 2.2, 0);
      this.enzymeLobe2.scale.set(1.0, 1.2, 0.9);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 1.3), enzMat);
      bridge.position.set(0, 1.35, 0);
      this.group.add(this.enzymeLobe1, this.enzymeLobe2, bridge);

      // Complementary substrate docking wedge
      this.substrate = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.85, 0),
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xd97706,
          emissiveIntensity: 0.4,
          roughness: 0.25,
        })
      );
      this.substrate.position.set(0, 4.1, 0);
      this.group.add(this.substrate);

      // Floating product particles
      for (let i = 0; i < 24; i++) {
        const p = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 10, 10),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0xfbbf24 })
        );
        p.position.set((Math.random() - 0.5) * 6, 1 + Math.random() * 3.5, (Math.random() - 0.5) * 4);
        this.group.add(p);
        this.waterParticles.push(p);
      }
      return;
    }

    if (mode === 'b4-molecules') {
      // 4 glowing 3D Biochemical Food-Test Reagent Tubes in an acrylic rack
      const rack = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 0.35, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5 })
      );
      rack.position.y = 0.2;
      this.group.add(rack);

      const xPos = [-2.4, -0.8, 0.8, 2.4];
      xPos.forEach((x) => {
        const tube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 3.6, 20, 1, true),
          new THREE.MeshPhysicalMaterial({
            color: 0xe2e8f0,
            transparent: true,
            opacity: 0.32,
            roughness: 0.05,
          })
        );
        tube.position.set(x, 2.2, 0);
        this.group.add(tube);

        const liq = new THREE.Mesh(
          new THREE.CylinderGeometry(0.41, 0.41, 2.1, 20),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, emissive: 0x0c4a6e, emissiveIntensity: 0.35 })
        );
        liq.position.set(x, 1.45, 0);
        this.group.add(liq);
        this.reagentLiquids.push(liq);
      });
      return;
    }

    if (mode === 'b21-biotech') {
      // 3D Industrial Glass Bioreactor / Fermenter with cooling jacket, spinning impeller & rising CO2/O2 bubbles
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(2.1, 2.1, 4.6, 28, 1, true),
        new THREE.MeshPhysicalMaterial({ color: 0xa7f3d0, transparent: true, opacity: 0.28, roughness: 0.1 })
      );
      tank.position.y = 2.6;
      const broth = new THREE.Mesh(
        new THREE.CylinderGeometry(1.98, 1.98, 3.4, 24),
        new THREE.MeshStandardMaterial({ color: 0xd97706, transparent: true, opacity: 0.58, roughness: 0.25 })
      );
      broth.position.y = 2.0;
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(2.25, 2.25, 0.35, 28),
        new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.25 })
      );
      cap.position.y = 4.95;
      this.group.add(tank, broth, cap);

      // Spinning paddle shaft
      this.impeller = new THREE.Group();
      this.impeller.position.y = 2.4;
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 4.6, 12),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
      );
      this.impeller.add(shaft);
      for (let level = -1; level <= 1; level += 2) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 0.32, 0.12),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.6 })
        );
        blade.position.y = level * 0.85;
        this.impeller.add(blade);
      }
      this.group.add(this.impeller);

      for (let i = 0; i < 32; i++) {
        const b = new THREE.Mesh(
          new THREE.SphereGeometry(0.12, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 1.6;
        b.position.set(Math.cos(a) * r, 0.6 + Math.random() * 3.0, Math.sin(a) * r);
        this.group.add(b);
        this.waterParticles.push(b);
      }
      return;
    }

    if (mode === 'b10-immunity' || mode === 'b15-antibiotics') {
      // 3D Pathogen spheres + Y-shaped Antibodies / Antibiotic Capsules
      for (let i = 0; i < 18; i++) {
        const isResistant = i < 4;
        const m = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.45, 1),
          new THREE.MeshStandardMaterial({
            color: isResistant ? 0xf43f5e : 0x10b981,
            emissive: isResistant ? 0x881337 : 0x065f46,
            emissiveIntensity: 0.45,
            roughness: 0.3,
          })
        );
        m.position.set(
          (Math.random() - 0.5) * 6.5,
          1.2 + Math.random() * 3.2,
          (Math.random() - 0.5) * 4.5
        );
        m.userData = { resistant: isResistant, basePos: m.position.clone() };
        this.group.add(m);
        this.microbeSpheres.push(m);
      }
      return;
    }

    // Default & flagship: 3D Plant / Animal / Bacterial Cell & Osmosis Cutaway Simulator (B1, B2, B3)
    // Rigid cellulose cell wall
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 3.3, 3.4),
      new THREE.MeshPhysicalMaterial({
        color: 0x059669,
        transparent: true,
        opacity: 0.28,
        roughness: 0.2,
      })
    );
    wall.position.y = 2.1;
    this.group.add(wall);

    const wallEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(4.85, 3.35, 3.45)),
      new THREE.LineBasicMaterial({ color: 0x34d399 })
    );
    wallEdges.position.y = 2.1;
    this.group.add(wallEdges);

    // Flexible partially permeable plasma membrane (shrinks during plasmolysis!)
    this.membrane = new THREE.Mesh(
      new THREE.BoxGeometry(4.45, 2.95, 3.05),
      new THREE.MeshStandardMaterial({
        color: 0xa7f3d0,
        transparent: true,
        opacity: 0.32,
        roughness: 0.25,
      })
    );
    this.membrane.position.y = 2.1;
    this.group.add(this.membrane);

    // Central Sap Vacuole (expands when turgid, collapses in salty seawater!)
    this.vacuole = new THREE.Mesh(
      new THREE.SphereGeometry(1.25, 24, 20),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.4,
        roughness: 0.15,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.vacuole.scale.set(1.3, 0.9, 0.9);
    this.vacuole.position.set(-0.2, 2.1, 0);
    this.group.add(this.vacuole);

    // Nucleus + Chloroplasts + Mitochondria
    const nucleus = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 18, 16),
      new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x6b21a8, emissiveIntensity: 0.4 })
    );
    nucleus.position.set(1.4, 2.7, 0.5);
    this.group.add(nucleus);

    for (let i = 0; i < 6; i++) {
      const chloro = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.2, 0.45, 6, 10),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.35 })
      );
      const a = (i / 6) * Math.PI * 2;
      chloro.position.set(Math.cos(a) * 1.7, 1.3 + (i % 2) * 1.5, Math.sin(a) * 1.1);
      chloro.rotation.z = Math.PI / 3;
      this.group.add(chloro);
    }

    // Animated H2O molecules crossing the cell membrane
    for (let i = 0; i < 40; i++) {
      const w = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
      );
      w.position.set((Math.random() - 0.5) * 9, 0.6 + Math.random() * 3.2, (Math.random() - 0.5) * 5);
      this.group.add(w);
      this.waterParticles.push(w);
    }
  }

  update(dt: number, elapsed: number, params: Record<string, number>, mode: string): LabTelemetry {
    if (mode === 'b5-enzymes') {
      const temp = params.temperature ?? 37;
      const pH = params.ph ?? 7.0;
      const denatured = temp > 46 || pH < 3 || pH > 11;
      const tempFactor =
        temp <= 40 ? Math.exp(-Math.pow((temp - 38) / 16, 2)) : Math.max(0, 1 - (temp - 40) / 14);
      const phFactor = Math.exp(-Math.pow((pH - 7.2) / 2.2, 2));
      const rate = Math.max(0, Math.round(tempFactor * phFactor * 100));

      // Physically distort active site lobes when denatured!
      const spread = denatured ? 1.85 : 1.05;
      const twist = denatured ? 0.65 : 0;
      this.enzymeLobe1.position.x = THREE.MathUtils.lerp(this.enzymeLobe1.position.x, -spread, dt * 4);
      this.enzymeLobe2.position.x = THREE.MathUtils.lerp(this.enzymeLobe2.position.x, spread, dt * 4);
      this.enzymeLobe1.rotation.z = THREE.MathUtils.lerp(this.enzymeLobe1.rotation.z, twist, dt * 4);
      this.enzymeLobe2.rotation.z = THREE.MathUtils.lerp(this.enzymeLobe2.rotation.z, -twist, dt * 4);

      const enzMat = this.enzymeLobe1.material as THREE.MeshStandardMaterial;
      enzMat.color.setHex(denatured ? 0xef4444 : 0x10b981);

      // Animate substrate docking into complementary active site
      const dockCycle = Math.sin(elapsed * (1.2 + rate * 0.04));
      this.substrate.position.y = denatured ? 4.2 + dockCycle * 0.25 : 2.75 + Math.abs(dockCycle) * 1.4;
      this.substrate.rotation.y += dt * (0.8 + temp * 0.04);

      this.waterParticles.forEach((p, i) => {
        const speed = 0.4 + temp * 0.035;
        p.position.x = Math.sin(elapsed * speed + i) * 3.2;
        p.position.y = 1.2 + ((i * 0.37 + elapsed * speed * 0.4) % 3.4);
      });

      const pts: [number, number][] = [];
      for (let t = 5; t <= 65; t += 3) {
        const tf = t <= 40 ? Math.exp(-Math.pow((t - 38) / 16, 2)) : Math.max(0, 1 - (t - 40) / 14);
        pts.push([t, Math.round(tf * phFactor * 100)]);
      }

      const goalMet = rate >= 85 && !denatured;
      return {
        metrics: [
          { label: 'Core Temp', value: `${temp.toFixed(0)} °C`, accent: denatured ? 'text-rose-400' : 'text-emerald-400' },
          { label: 'Blood pH', value: pH.toFixed(1), accent: 'text-cyan-400' },
          { label: 'Catalysis Rate', value: `${rate}%`, accent: rate > 80 ? 'text-emerald-400' : 'text-amber-400' },
          { label: 'Active Site', value: denatured ? 'DENATURED' : 'Complementary', accent: denatured ? 'text-rose-400' : 'text-emerald-400' },
        ],
        chartTitle: 'Enzyme Activity vs Temperature (°C)',
        chartXLabel: 'Temp (°C)',
        chartYLabel: 'Rate (%)',
        chartSeries: [{ label: 'Reaction Rate', color: denatured ? '#f43f5e' : '#10b981', points: pts }],
        statusNote: denatured
          ? 'High thermal vibration broke 3D intramolecular bonds—the active site permanently changed shape!'
          : 'Complementary enzyme-substrate complexes forming rapidly at physiological optimum.',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Optimum 37 °C & neutral pH achieved with ≥85% catalysis rate.'
          : 'Tune temperature (~37 °C) and pH (~7.0–7.4) to exceed 85% enzyme rate without denaturing.',
      };
    }

    if (mode === 'b4-molecules') {
      const heat = params.waterBathTemp ?? 25;
      const sample = Math.round(params.sampleType ?? 1);
      // 4 tubes: Iodine (starch), Benedict's (reducing sugar), Biuret (protein), Ethanol (lipid)
      const hasStarch = sample === 0 || sample === 2;
      const hasSugar = sample === 1 || sample === 2;
      const hasProtein = sample === 1 || sample === 3;
      const hasLipid = sample === 3;
      const benedictPositive = hasSugar && heat >= 75;

      const colors = [
        hasStarch ? 0x1e1b4b : 0xb45309, // Iodine: blue-black vs amber
        benedictPositive ? 0xdc2626 : 0x0284c7, // Benedict's: brick-red (if heated!) vs blue
        hasProtein ? 0x9333ea : 0x2563eb, // Biuret: lilac vs blue
        hasLipid ? 0xf8fafc : 0x38bdf8, // Emulsion: cloudy white vs clear
      ];
      this.reagentLiquids.forEach((liq, idx) => {
        const m = liq.material as THREE.MeshStandardMaterial;
        m.color.lerp(new THREE.Color(colors[idx]), dt * 5);
        liq.position.y = 1.45 + Math.sin(elapsed * 2 + idx) * 0.03;
      });

      const pts: [number, number][] = [
        [1, hasStarch ? 100 : 10],
        [2, benedictPositive ? 100 : hasSugar ? 30 : 10],
        [3, hasProtein ? 100 : 10],
        [4, hasLipid ? 100 : 10],
      ];
      const goalMet = heat >= 80 && sample === 2;
      return {
        metrics: [
          { label: 'Water Bath', value: `${heat.toFixed(0)} °C`, accent: heat >= 80 ? 'text-amber-400' : 'text-cyan-400' },
          { label: 'Iodine', value: hasStarch ? 'Blue-Black (+)' : 'Orange-Brown (−)' },
          { label: 'Benedict’s', value: benedictPositive ? 'Brick-Red (+)' : heat < 75 && hasSugar ? 'Needs Heat ≥80°C!' : 'Blue (−)' },
          { label: 'Biuret', value: hasProtein ? 'Lilac/Purple (+)' : 'Blue (−)' },
        ],
        chartTitle: 'Reagent Assay Signal (1=Iodine 2=Ben 3=Biuret 4=Lipid)',
        chartXLabel: 'Tube #',
        chartYLabel: 'Positive (%)',
        chartSeries: [{ label: 'Assay', color: '#f59e0b', points: pts }],
        statusNote: 'Benedict’s test requires an 80 °C water bath to form a brick-red Cu₂O precipitate with reducing sugars.',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Heated sourdough sample (#2) confirmed positive for both starch and reducing sugars!'
          : 'Select Sourdough Blend (#2) and heat water bath to ≥80 °C to confirm both starch & reducing sugars.',
      };
    }

    if (mode === 'b21-biotech') {
      const temp = params.fermentTemp ?? 35;
      const oxygen = params.aeration ?? 60;
      const speed = 1.5 + oxygen * 0.05;
      this.impeller.rotation.y += dt * speed;
      const yieldScore = Math.round(
        Math.exp(-Math.pow((temp - 35) / 11, 2)) * (0.4 + 0.6 * (oxygen / 100)) * 100
      );
      this.waterParticles.forEach((b, i) => {
        b.position.y += dt * (0.8 + yieldScore * 0.025);
        if (b.position.y > 3.7) b.position.y = 0.55;
        b.position.x += Math.sin(elapsed * 3 + i) * 0.005;
      });
      const pts: [number, number][] = [];
      for (let t = 15; t <= 55; t += 4) {
        pts.push([t, Math.round(Math.exp(-Math.pow((t - 35) / 11, 2)) * (0.4 + 0.6 * (oxygen / 100)) * 100)]);
      }
      const goalMet = yieldScore >= 88;
      return {
        metrics: [
          { label: 'Jacket Temp', value: `${temp.toFixed(0)} °C` },
          { label: 'Air Sparger', value: `${oxygen.toFixed(0)}%` },
          { label: 'Insulin/Yeast Yield', value: `${yieldScore}%`, accent: yieldScore >= 88 ? 'text-emerald-400' : 'text-amber-400' },
          { label: 'Sterility', value: 'Steam-Locked' },
        ],
        chartTitle: 'Fermenter Product Yield vs Temp (°C)',
        chartXLabel: 'Temp (°C)',
        chartYLabel: 'Yield (%)',
        chartSeries: [{ label: 'Yield', color: '#10b981', points: pts }],
        statusNote: 'Water-cooled jacket prevents metabolic heat from denaturing recombinant bacterial enzymes.',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Bioreactor running at peak sterile yield (≥88%).'
          : 'Dial cooling jacket near 35 °C and aeration ≥80% to hit ≥88% yield.',
      };
    }

    if (mode === 'b10-immunity' || mode === 'b15-antibiotics') {
      const dose = params.coverage ?? 50;
      const targetViral = mode === 'b15-antibiotics' && (params.pathogenType ?? 0) >= 0.5;
      let activeCount = 0;
      this.microbeSpheres.forEach((m, i) => {
        const resistant = Boolean(m.userData.resistant);
        const killed = !targetViral && (dose >= 90 ? true : !resistant && i / 18 < dose / 100);
        const targetScale = killed ? 0.05 : 1.0;
        m.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), dt * 4);
        m.position.y = (m.userData.basePos as THREE.Vector3).y + Math.sin(elapsed * 2 + i) * 0.25;
        if (!killed) activeCount++;
      });
      const pts: [number, number][] = [
        [0, 100],
        [2, targetViral ? 100 : Math.max(15, 100 - dose * 0.6)],
        [5, targetViral ? 100 : dose < 80 ? 55 : Math.max(2, 100 - dose)],
        [10, targetViral ? 100 : dose < 80 ? 78 : Math.max(0, 100 - dose * 1.05)],
      ];
      const goalMet = !targetViral && dose >= 90;
      return {
        metrics: [
          { label: mode === 'b10-immunity' ? 'Vaccination' : 'Course Completion', value: `${dose.toFixed(0)}%` },
          { label: 'Active Pathogens', value: `${activeCount} / 18`, accent: activeCount <= 2 ? 'text-emerald-400' : 'text-rose-400' },
          { label: 'Pathogen Class', value: targetViral ? 'VIRUS (Immune to Antibiotic!)' : 'Bacterium' },
          { label: 'Resistance Risk', value: dose >= 90 && !targetViral ? 'Suppressed' : 'High' },
        ],
        chartTitle: 'Pathogen Load Over Days',
        chartXLabel: 'Day',
        chartYLabel: 'Load (%)',
        chartSeries: [{ label: 'Pathogens', color: goalMet ? '#10b981' : '#f43f5e', points: pts }],
        statusNote: targetViral
          ? 'Antibiotics CANNOT kill viruses because viruses lack cell walls and metabolism!'
          : 'Stopping early leaves mutated resistant bacteria to rebound; full dosing / high herd immunity clears infection.',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Pathogens cleared and resistant strain prevented.'
          : 'Target bacterial infection and reach ≥90% vaccination / full antibiotic course completion.',
      };
    }

    // Default: 3D Cell Structure, Magnification & Osmosis (B1, B2, B3)
    const saltConc = params.externalSalt ?? 3.5; // % NaCl (0 = pure water turgid, 0.9 = isotonic, >2 = plasmolysed)
    const mag = params.magnification ?? 400;

    // Turgor scale: pure water => swollen 1.08, high salt => shrunken 0.42
    const turgor = THREE.MathUtils.clamp(1.06 - saltConc * 0.14, 0.42, 1.08);
    this.vacuole.scale.lerp(new THREE.Vector3(1.3 * turgor, 0.9 * turgor, 0.9 * turgor), dt * 4);
    const memScale = THREE.MathUtils.clamp(0.66 + turgor * 0.34, 0.72, 1.02);
    this.membrane.scale.lerp(new THREE.Vector3(memScale, memScale, memScale), dt * 4);

    // Animate water molecules moving IN (low salt) or OUT (high salt)
    const netInward = saltConc < 0.9 ? 1 : saltConc > 1.1 ? -1 : 0;
    this.waterParticles.forEach((p, i) => {
      const radial = new THREE.Vector3(p.position.x, p.position.y - 2.1, p.position.z);
      const len = radial.length() || 1;
      if (netInward !== 0) {
        p.position.addScaledVector(radial.normalize(), -netInward * dt * 1.4);
        if (netInward > 0 && len < 0.7) {
          p.position.set(Math.cos(i) * 4.5, 2.1 + Math.sin(i * 2) * 1.4, Math.sin(i) * 3.5);
        } else if (netInward < 0 && len > 5.0) {
          p.position.set((Math.random() - 0.5) * 1.6, 2.1 + (Math.random() - 0.5), (Math.random() - 0.5) * 1.2);
        }
      } else {
        p.position.x += Math.sin(elapsed * 2 + i) * 0.01;
      }
    });

    const stateLabel =
      saltConc < 0.7 ? 'TURGID (Healthy!)' : saltConc <= 1.2 ? 'FLACCID (Isotonic)' : 'PLASMOLYSED (Wilting!)';
    const actualUm = (45000 / mag).toFixed(1);
    const pts: [number, number][] = [];
    for (let s = 0; s <= 5; s += 0.5) {
      pts.push([s, Math.round(THREE.MathUtils.clamp(108 - s * 14, 42, 108))]);
    }

    const goalMet = mode === 'b2-cells' ? mag >= 600 : saltConc <= 0.4;
    return {
      metrics: [
        { label: 'External Salt', value: `${saltConc.toFixed(1)}% NaCl` },
        { label: 'Cell State', value: stateLabel, accent: saltConc < 0.7 ? 'text-emerald-400' : 'text-rose-400' },
        { label: 'Vacuole Volume', value: `${Math.round(turgor * 100)}%` },
        { label: 'Actual Size (I/M)', value: `${actualUm} μm @ ×${mag.toFixed(0)}` },
      ],
      chartTitle: 'Plant Cell Mass / Turgor vs External Salt (%)',
      chartXLabel: 'Salt (%)',
      chartYLabel: 'Turgor (%)',
      chartSeries: [{ label: 'Cell Turgor', color: '#10b981', points: pts }],
      statusNote:
        saltConc > 1.2
          ? 'External water potential is lower than cell sap—water exits by osmosis, detaching membrane from cell wall.'
          : 'High external water potential drives net osmosis INTO the vacuole; rigid cellulose wall prevents bursting!',
      goalMet,
      goalProgressText: goalMet
        ? 'Goal met! Tomato plant cells restored to full turgor / microscopy calibrated!'
        : mode === 'b2-cells'
          ? 'Increase microscope magnification to ≥×600 to resolve cell ultrastructure.'
          : 'Flush salt concentration down to ≤0.4% NaCl to reverse plasmolysis and restore turgor.',
    };
  }
}
