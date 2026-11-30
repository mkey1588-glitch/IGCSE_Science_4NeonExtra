import * as THREE from 'three';
import { LabRuntimeContext, LabTelemetry } from '../../types/curriculum';
import { ILabSimulation } from './LabBase';
import {
  evaluateB6Photosynthesis,
  evaluateB8Potometer,
} from '../../models/biodomeModels';

/**
 * 3D Biology BioDome Simulators:
 * - B6: Elodea Photosynthesis Beaker + Movable LED Lamp + O2 Bubbles
 * - B8: Leafy Shoot Bubble Potometer + Graduated Capillary Meniscus + Fan Airflow + Humidity Mist
 * - B19/B20: Solara Lagoon Trophic Ecosystems & Eutrophication Tank
 */
export class BioEcoLab implements ILabSimulation {
  private group!: THREE.Group;
  private lamp!: THREE.Group;
  private lightBeam!: THREE.Mesh;
  private bubbles: THREE.Mesh[] = [];
  private waterMesh!: THREE.Mesh;
  private fishList: THREE.Group[] = [];
  private algaeMat!: THREE.MeshStandardMaterial;

  // B8 Bubble Potometer 3D apparatus
  private potometerBubble!: THREE.Mesh;
  private bubbleProgress = 0;
  private fanBlades!: THREE.Group;
  private mistParticles: THREE.Mesh[] = [];
  private xylemDrops: THREE.Mesh[] = [];
  private shootLeaves: THREE.Mesh[] = [];

  build(scene: THREE.Scene, mode: string): void {
    this.group = new THREE.Group();
    scene.add(this.group);

    if (mode === 'b8-transpiration') {
      this.buildPotometerScene();
      return;
    }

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
        fish.position.set(-2.5 + i * 1.0, 1.0 + (i % 3) * 0.55, i % 2 === 0 ? -0.9 : 0.9);
        this.group.add(fish);
        this.fishList.push(fish);
      }
      return;
    }

    // B6 Photosynthesis Elodea Beaker + Movable LED Lamp + O2 Gas Collection Funnel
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

  private buildPotometerScene(): void {
    // Bench base plate
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 0.24, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.35 })
    );
    bench.position.y = 0.12;
    this.group.add(bench);

    // Left vertical glass stem chamber + rubber bung seal
    const stemTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 2.0, 18, 1, true),
      new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.36, roughness: 0.08 })
    );
    stemTube.position.set(-2.6, 1.5, 0);
    const stemWater = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 1.75, 16),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, transparent: true, opacity: 0.52 })
    );
    stemWater.position.set(-2.6, 1.4, 0);
    const bung = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.38, 0.35, 18),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
    );
    bung.position.set(-2.6, 2.55, 0);
    this.group.add(stemTube, stemWater, bung);

    // Leafy tomato shoot rising out of sealed rubber bung
    const mainStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.12, 2.3, 10),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 })
    );
    mainStem.position.set(-2.6, 3.5, 0);
    this.group.add(mainStem);

    const leafAngles = [0.3, 1.4, 2.4, 3.6, 4.8, 5.7];
    leafAngles.forEach((a, idx) => {
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 14, 10),
        new THREE.MeshStandardMaterial({
          color: idx % 2 === 0 ? 0x10b981 : 0x22c55e,
          emissive: 0x065f46,
          emissiveIntensity: 0.25,
          roughness: 0.5,
        })
      );
      leaf.scale.set(1.45, 0.22, 0.75);
      leaf.position.set(-2.6 + Math.cos(a) * 0.72, 3.15 + (idx % 3) * 0.52, Math.sin(a) * 0.72);
      leaf.rotation.y = -a;
      leaf.rotation.z = 0.24;
      this.group.add(leaf);
      this.shootLeaves.push(leaf);
    });

    // Horizontal graduated glass capillary tube (x = -2.4 to +2.4, length 4.8)
    const capillary = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 5.0, 18, 1, true),
      new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.38, roughness: 0.06 })
    );
    capillary.rotation.z = Math.PI / 2;
    capillary.position.set(-0.1, 0.95, 0);
    const capWater = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 4.9, 16),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.48 })
    );
    capWater.rotation.z = Math.PI / 2;
    capWater.position.set(-0.1, 0.95, 0);
    this.group.add(capillary, capWater);

    // Millimetre ruler backing & crisp tick marks behind capillary tube
    const ruler = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.42, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
    );
    ruler.position.set(-0.1, 0.95, -0.32);
    this.group.add(ruler);
    for (let t = 0; t <= 10; t++) {
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, t % 5 === 0 ? 0.32 : 0.18, 0.04),
        new THREE.MeshBasicMaterial({ color: t % 5 === 0 ? 0x38bdf8 : 0x94a3b8 })
      );
      tick.position.set(-2.3 + t * 0.44, 0.95, -0.26);
      this.group.add(tick);
    }

    // Glowing Air Bubble Meniscus gliding right-to-left (towards shoot as water is taken up!)
    this.potometerBubble = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.13, 0.22, 8, 12),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.1,
      })
    );
    this.potometerBubble.rotation.z = Math.PI / 2;
    this.potometerBubble.position.set(2.0, 0.95, 0);
    this.group.add(this.potometerBubble);

    // Top syringe reservoir tap (for resetting the meniscus bubble)
    const tapPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.8, 10),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6 })
    );
    tapPipe.position.set(0.0, 1.45, 0);
    const reservoir = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 1.1, 18),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 })
    );
    reservoir.position.set(0.0, 2.25, 0);
    this.group.add(tapPipe, reservoir);

    // Right-hand water beaker dipping capillary end
    const rightBeaker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 1.7, 22, 1, true),
      new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.32 })
    );
    rightBeaker.position.set(2.6, 1.05, 0);
    const rightWater = new THREE.Mesh(
      new THREE.CylinderGeometry(0.78, 0.78, 1.25, 20),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.5 })
    );
    rightWater.position.set(2.6, 0.82, 0);
    this.group.add(rightBeaker, rightWater);

    // Animated Desk Airflow Fan blowing across the leafy shoot
    const fanStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.25, 2.8, 12),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 })
    );
    fanStand.position.set(1.9, 1.5, -1.0);
    const fanShroud = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.08, 10, 28),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.6 })
    );
    fanShroud.position.set(1.9, 3.4, -1.0);
    fanShroud.rotation.y = Math.PI / 2.3;
    this.group.add(fanStand, fanShroud);

    this.fanBlades = new THREE.Group();
    this.fanBlades.position.set(1.9, 3.4, -1.0);
    this.fanBlades.rotation.y = Math.PI / 2.3;
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.82, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4 })
      );
      const piv = new THREE.Group();
      piv.rotation.z = (i * Math.PI) / 2;
      blade.position.y = 0.42;
      piv.add(blade);
      this.fanBlades.add(piv);
    }
    this.group.add(this.fanBlades);

    // Xylem water uptake particles moving up stem
    for (let i = 0; i < 10; i++) {
      const drop = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
      );
      drop.position.set(-2.6, 1.0 + i * 0.28, 0.14);
      this.group.add(drop);
      this.xylemDrops.push(drop);
    }

    // Translucent water-vapour humidity mist particles around shoot
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.4 })
      );
      m.position.set(
        -2.6 + (Math.random() - 0.5) * 2.4,
        2.6 + Math.random() * 2.2,
        (Math.random() - 0.5) * 2.0
      );
      this.group.add(m);
      this.mistParticles.push(m);
    }
  }

  update(
    dt: number,
    elapsed: number,
    params: Record<string, number>,
    mode: string,
    context?: LabRuntimeContext
  ): LabTelemetry {
    if (mode === 'b8-transpiration') {
      const evalRes = evaluateB8Potometer(params, context?.b8Readings ?? []);
      const { calc, telemetry } = evalRes;

      // Move air bubble meniscus from right (+2.0) to left (-2.1) at speed strictly proportional to uptake rate!
      const speedUnitsPerSec = 0.08 + calc.uptakeRateMm3PerMin * 0.042;
      this.bubbleProgress = (this.bubbleProgress + dt * speedUnitsPerSec) % 4.1;
      if (this.potometerBubble) {
        this.potometerBubble.position.x = 2.0 - this.bubbleProgress;
      }

      // Spin fan blades proportionally to airflow m/s
      if (this.fanBlades) {
        this.fanBlades.rotation.x += dt * (0.4 + calc.airflowMs * 5.2);
      }

      // Scale shoot leaves gently with leaf surface area & flutter with airflow
      const leafScale = 0.65 + (calc.leafAreaCm2 / 100) * 0.55;
      this.shootLeaves.forEach((leaf, idx) => {
        leaf.scale.set(1.45 * leafScale, 0.22, 0.75 * leafScale);
        leaf.rotation.z = 0.24 + Math.sin(elapsed * (2 + calc.airflowMs * 3.5) + idx) * (0.03 + calc.airflowMs * 0.045);
      });

      // Xylem droplets move upward proportionally to water uptake rate
      this.xylemDrops.forEach((d) => {
        d.position.y += dt * (0.3 + calc.uptakeRateMm3PerMin * 0.055);
        if (d.position.y > 4.2) d.position.y = 1.0;
      });

      // Mist visibility scales visibly with relative humidity (%)
      const activeMist = Math.round(((calc.humidityPct - 15) / 80) * this.mistParticles.length);
      this.mistParticles.forEach((m, i) => {
        m.visible = i < activeMist;
        if (m.visible) {
          m.position.x -= dt * (0.15 + calc.airflowMs * 0.5);
          if (m.position.x < -4.2) m.position.x = -1.2;
          m.position.y += Math.sin(elapsed * 2 + i) * 0.004;
        }
      });

      return telemetry;
    }

    if (mode === 'b20-eutrophication' || mode === 'b19-ecosystems') {
      const nitrate = params.nitrateRunoff ?? 75;
      const dissolvedO2 = Math.max(0.8, 10.5 - nitrate * 0.095);
      const algaeOpacity = THREE.MathUtils.clamp(nitrate / 100, 0.05, 0.92);

      this.algaeMat.opacity = THREE.MathUtils.lerp(this.algaeMat.opacity, algaeOpacity, dt * 4);
      const wMat = this.waterMesh.material as THREE.MeshStandardMaterial;
      wMat.color.lerp(new THREE.Color(nitrate > 50 ? 0x365314 : 0x0284c7), dt * 3);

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

    // B6 Photosynthesis — driven by shared pure model
    const b6 = evaluateB6Photosynthesis(params);
    const lampX = 5.4 - (b6.lightIntensity / 100) * 3.1;
    this.lamp.position.x = THREE.MathUtils.lerp(this.lamp.position.x, lampX, dt * 5);
    (this.lightBeam.material as THREE.MeshBasicMaterial).opacity = 0.06 + (b6.lightIntensity / 100) * 0.24;

    this.bubbles.forEach((b, i) => {
      const active = i < Math.max(3, Math.round((b6.bubblesPerMin / 80) * this.bubbles.length));
      b.visible = active;
      if (active) {
        b.position.y += dt * (0.45 + b6.bubblesPerMin * 0.032);
        if (b.position.y > 3.5) b.position.y = 0.7;
        b.position.x = -0.6 + Math.sin(elapsed * 3 + i) * 0.55;
      }
    });

    return b6.telemetry;
  }
}
