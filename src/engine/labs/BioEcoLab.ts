import * as THREE from 'three';
import { LabTelemetry } from '../../types/curriculum';
import { ILabSimulation } from './LabBase';

/**
 * 3D Biology Photosynthesis, Transpiration, Trophic Ecosystems & Eutrophication Simulator
 * Powers: B6, B8, B19, B20
 */
export class BioEcoLab implements ILabSimulation {
  private group!: THREE.Group;
  private lamp!: THREE.Group;
  private lightBeam!: THREE.Mesh;
  private bubbles: THREE.Mesh[] = [];
  private waterMesh!: THREE.Mesh;
  private fishList: THREE.Group[] = [];
  private algaeMat!: THREE.MeshStandardMaterial;

  build(scene: THREE.Scene, mode: string): void {
    this.group = new THREE.Group();
    scene.add(this.group);

    if (mode === 'b20-eutrophication' || mode === 'b19-ecosystems') {
      // 3D Solara Lagoon Tank with Algae Surface Layer, Aquatic Plants & Swimming Fish
      const tank = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 3.6, 4.4),
        new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.22, roughness: 0.08 })
      );
      tank.position.y = 2.0;
      this.group.add(tank);

      const water = new THREE.Mesh(
        new THREE.BoxGeometry(7.0, 2.9, 4.2),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, transparent: true, opacity: 0.55, roughness: 0.2 })
      );
      water.position.y = 1.65;
      this.waterMesh = water;
      this.group.add(water);

      // Surface algal bloom carpet
      this.algaeMat = new THREE.MeshStandardMaterial({
        color: 0x4d7c0f,
        transparent: true,
        opacity: 0.7,
        roughness: 0.85,
      });
      const algae = new THREE.Mesh(new THREE.PlaneGeometry(6.95, 4.15), this.algaeMat);
      algae.rotation.x = -Math.PI / 2;
      algae.position.y = 3.12;
      this.group.add(algae);

      // Underwater seagrass & swimming fish
      for (let i = 0; i < 6; i++) {
        const fish = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 12, 10),
          new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x9a3412, emissiveIntensity: 0.3 })
        );
        body.scale.set(1.5, 0.8, 0.6);
        const tail = new THREE.Mesh(
          new THREE.ConeGeometry(0.2, 0.35, 4),
          new THREE.MeshStandardMaterial({ color: 0xfb923c })
        );
        tail.rotation.z = Math.PI / 2;
        tail.position.x = -0.45;
        fish.add(body, tail);
        fish.position.set(-2.5 + i * 1.0, 1.0 + (i % 3) * 0.55, (i % 2 === 0 ? -0.9 : 0.9));
        this.group.add(fish);
        this.fishList.push(fish);
      }
      return;
    }

    // Photosynthesis Elodea Beaker + Movable LED Lamp + O2 Gas Collection Funnel (B6 & B8)
    const beaker = new THREE.Mesh(
      new THREE.CylinderGeometry(2.0, 2.0, 4.0, 28, 1, true),
      new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.28, roughness: 0.08 })
    );
    beaker.position.set(-0.6, 2.2, 0);
    const liquid = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 1.9, 3.2, 24),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.36, roughness: 0.2 })
    );
    liquid.position.set(-0.6, 1.8, 0);
    this.group.add(beaker, liquid);

    // Aquatic Elodea / Tomato Shoot sprigs
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 1.8, 6),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x065f46, emissiveIntensity: 0.35 })
      );
      leaf.position.set(-0.6 + Math.cos(a) * 0.65, 1.25, Math.sin(a) * 0.65);
      leaf.rotation.z = Math.cos(a) * 0.25;
      this.group.add(leaf);
    }

    // Movable Grow-LED Lamp
    this.lamp = new THREE.Group();
    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.16, 3.6, 12),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7 })
    );
    stand.position.y = 1.8;
    const head = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 0.9, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 })
    );
    head.rotation.z = Math.PI / 2;
    head.position.set(-0.35, 3.0, 0);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    bulb.position.set(-0.7, 3.0, 0);
    this.lightBeam = new THREE.Mesh(
      new THREE.ConeGeometry(1.6, 4.6, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.lightBeam.rotation.z = -Math.PI / 2;
    this.lightBeam.position.set(-3.0, 3.0, 0);
    this.lamp.add(stand, head, bulb, this.lightBeam);
    this.lamp.position.set(3.8, 0, 0);
    this.group.add(this.lamp);

    // Rising 3D Oxygen Bubbles / Transpiration Droplets
    for (let i = 0; i < 36; i++) {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
      );
      b.position.set(-0.6 + (Math.random() - 0.5) * 1.1, 0.8 + Math.random() * 2.8, (Math.random() - 0.5) * 1.1);
      this.group.add(b);
      this.bubbles.push(b);
    }
  }

  update(dt: number, elapsed: number, params: Record<string, number>, mode: string): LabTelemetry {
    if (mode === 'b20-eutrophication' || mode === 'b19-ecosystems') {
      const nitrate = params.nitrateRunoff ?? 75; // mg/L
      const dissolvedO2 = Math.max(0.8, 10.5 - nitrate * 0.095);
      const algaeOpacity = THREE.MathUtils.clamp(nitrate / 100, 0.05, 0.92);

      this.algaeMat.opacity = THREE.MathUtils.lerp(this.algaeMat.opacity, algaeOpacity, dt * 4);
      const wMat = this.waterMesh.material as THREE.MeshStandardMaterial;
      wMat.color.lerp(new THREE.Color(nitrate > 50 ? 0x365314 : 0x0284c7), dt * 3);

      // Healthy fish swim briskly; hypoxic lagoon slows & tilts fish
      const health = THREE.MathUtils.clamp((dissolvedO2 - 2) / 6, 0.1, 1);
      this.fishList.forEach((f, i) => {
        f.position.x = Math.sin(elapsed * (0.4 + health * 1.3) + i * 1.2) * 2.5;
        f.rotation.y = Math.cos(elapsed * (0.4 + health * 1.3) + i * 1.2) > 0 ? 0 : Math.PI;
        f.rotation.z = (1 - health) * 0.9;
      });

      const pts: [number, number][] = [];
      for (let n = 0; n <= 100; n += 10) {
        pts.push([n, Number(Math.max(0.8, 10.5 - n * 0.095).toFixed(1))]);
      }

      const goalMet = nitrate <= 20;
      return {
        metrics: [
          { label: 'Nitrate Runoff', value: `${nitrate.toFixed(0)} mg/L`, accent: nitrate <= 20 ? 'text-emerald-400' : 'text-rose-400' },
          { label: 'Dissolved O₂', value: `${dissolvedO2.toFixed(1)} mg/L`, accent: dissolvedO2 >= 8 ? 'text-cyan-400' : 'text-rose-400' },
          { label: 'Algal Cover', value: `${Math.round(algaeOpacity * 100)}%` },
          { label: 'Fish Survival', value: `${Math.round(health * 100)}%` },
        ],
        chartTitle: 'Dissolved O₂ (mg/L) vs Nitrate Runoff',
        chartXLabel: 'Nitrate (mg/L)',
        chartYLabel: 'O₂ (mg/L)',
        chartSeries: [{ label: 'Dissolved O₂', color: '#06b6d4', points: pts }],
        statusNote:
          nitrate > 45
            ? 'Algal bloom blocks underwater light → dead plants fuel aerobic decomposer bacteria → O₂ crashes!'
            : 'Balanced nutrient cycle keeps lagoon transparent with >8 mg/L oxygen for thriving marine food webs.',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Eutrophication reversed and lagoon dissolved O₂ exceeds 8.5 mg/L.'
          : 'Reduce farm nitrate leaching to ≤20 mg/L so decomposer respiration drops and O₂ recovers.',
      };
    }

    // Photosynthesis (B6) & Transpiration (B8)
    const light = params.lightIntensity ?? 45; // 0..100
    const co2 = params.co2Level ?? 0.04; // 0.01..0.20%
    const temp = params.temperature ?? 25;

    // Move lamp physically closer as light intensity rises!
    const lampX = 5.4 - (light / 100) * 3.1;
    this.lamp.position.x = THREE.MathUtils.lerp(this.lamp.position.x, lampX, dt * 5);
    (this.lightBeam.material as THREE.MeshBasicMaterial).opacity = 0.06 + (light / 100) * 0.24;

    // Blackman's limiting factor kinetics
    const lightRate = (light / (light + 22)) * 100;
    const co2Rate = (co2 / (co2 + 0.045)) * 100;
    const tempRate = temp <= 35 ? Math.exp(-Math.pow((temp - 28) / 16, 2)) * 100 : Math.max(0, 100 - (temp - 35) * 6);
    const bubblesPerMin = Math.round(Math.min(lightRate, co2Rate, tempRate) * 0.95);

    const limiting =
      lightRate <= co2Rate && lightRate <= tempRate
        ? 'Light Intensity'
        : co2Rate <= tempRate
          ? 'CO₂ Concentration'
          : 'Temperature (Enzymes)';

    // Animate O2 bubbles rising proportionally to rate
    this.bubbles.forEach((b, i) => {
      const active = i < Math.max(3, Math.round((bubblesPerMin / 80) * this.bubbles.length));
      b.visible = active;
      if (active) {
        b.position.y += dt * (0.45 + bubblesPerMin * 0.032);
        if (b.position.y > 3.5) b.position.y = 0.7;
        b.position.x = -0.6 + Math.sin(elapsed * 3 + i) * 0.55;
      }
    });

    const pts: [number, number][] = [];
    for (let l = 0; l <= 100; l += 10) {
      const lr = (l / (l + 22)) * 100;
      pts.push([l, Math.round(Math.min(lr, co2Rate, tempRate) * 0.95)]);
    }

    const goalMet = bubblesPerMin >= 62;
    return {
      metrics: [
        { label: 'O₂ Bubble Rate', value: `${bubblesPerMin} /min`, accent: goalMet ? 'text-emerald-400' : 'text-amber-400' },
        { label: 'Limiting Factor', value: limiting, accent: 'text-cyan-400' },
        { label: 'CO₂ Supply', value: `${co2.toFixed(2)}%` },
        { label: 'Dome Temp', value: `${temp.toFixed(0)} °C` },
      ],
      chartTitle: 'Photosynthesis Rate vs Light Intensity',
      chartXLabel: 'Light (%)',
      chartYLabel: 'O₂ /min',
      chartSeries: [{ label: 'O₂ Output', color: '#10b981', points: pts }],
      statusNote: `Current plateau is capped by ${limiting}. Raising a non-limiting factor won’t lift the curve!`,
      goalMet,
      goalProgressText: goalMet
        ? 'Goal met! All three limiting factors balanced to exceed 62 O₂ bubbles/min!'
        : 'Eliminate bottlenecks across Light, CO₂, and Temp (~26–30 °C) to exceed 62 bubbles/min.',
    };
  }
}
