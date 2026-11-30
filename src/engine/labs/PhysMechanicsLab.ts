import * as THREE from 'three';
import { LabTelemetry } from '../../types/curriculum';
import { ILabSimulation } from './LabBase';

/**
 * 3D Physics Mechanics, Forces/Hooke/Impulse, Energy, Boyle's Gas Piston & Thermal Calorimeter Lab
 * Powers: P1a, P1b, P1c, P2a, P2b
 */
export class PhysMechanicsLab implements ILabSimulation {
  private group!: THREE.Group;
  private bus!: THREE.Group;
  private pistonHead!: THREE.Mesh;
  private gasParticles: { mesh: THREE.Mesh; vel: THREE.Vector3 }[] = [];
  private springCoils: THREE.Mesh[] = [];
  private massBlock!: THREE.Mesh;
  private blackCyl!: THREE.Mesh;
  private silverCyl!: THREE.Mesh;

  build(scene: THREE.Scene, mode: string): void {
    this.group = new THREE.Group();
    scene.add(this.group);

    if (mode === 'p2a-gas') {
      // 3D Boyle's Law Transparent Gas Cylinder & Movable Piston + Bouncing Molecules
      const cylinder = new THREE.Mesh(
        new THREE.CylinderGeometry(1.75, 1.75, 4.6, 28, 1, true),
        new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.22, roughness: 0.08 })
      );
      cylinder.position.y = 2.4;
      this.pistonHead = new THREE.Mesh(
        new THREE.CylinderGeometry(1.7, 1.7, 0.35, 28),
        new THREE.MeshStandardMaterial({ color: 0x06b6d4, metalness: 0.75, roughness: 0.25 })
      );
      this.pistonHead.position.y = 4.0;
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 2.2, 12),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85 })
      );
      rod.position.y = 1.2;
      this.pistonHead.add(rod);
      this.group.add(cylinder, this.pistonHead);

      for (let i = 0; i < 32; i++) {
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        m.position.set((Math.random() - 0.5) * 2.2, 0.6 + Math.random() * 2.6, (Math.random() - 0.5) * 2.2);
        this.group.add(m);
        this.gasParticles.push({
          mesh: m,
          vel: new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4),
        });
      }
      return;
    }

    if (mode === 'p2b-thermal') {
      // 3D Thermal Radiation & Specific Heat Capacity Comparison: Matte-Black vs Shiny-Silver Cylinders
      this.blackCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.1, 3.0, 24),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.96, metalness: 0.05, emissive: 0x7c2d12, emissiveIntensity: 0.3 })
      );
      this.blackCyl.position.set(-2.1, 1.65, 0);
      this.silverCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.1, 3.0, 24),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.08, metalness: 0.95 })
      );
      this.silverCyl.position.set(2.1, 1.65, 0);
      this.group.add(this.blackCyl, this.silverCyl);
      return;
    }

    if (mode === 'p1b-forces') {
      // 3D Hooke's Law Vertical Helical Spring Rig + Hanging Mass
      const crossbar = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.25, 0.4),
        new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7 })
      );
      crossbar.position.y = 5.2;
      this.group.add(crossbar);

      for (let i = 0; i < 10; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.45, 0.07, 10, 24),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.75, roughness: 0.2 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 4.9 - i * 0.22;
        this.group.add(ring);
        this.springCoils.push(ring);
      }

      this.massBlock = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 1.0, 1.2),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.4 })
      );
      this.massBlock.position.y = 2.0;
      this.group.add(this.massBlock);
      return;
    }

    // Default: 3D Solara Eco-Bus Kinematics / Energy Braking Test Track (P1a & P1c)
    const track = new THREE.Mesh(
      new THREE.BoxGeometry(11.0, 0.22, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
    );
    track.position.y = 0.12;
    this.group.add(track);

    // Distance marker stripes every 10 m
    for (let i = -4; i <= 4; i++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.04, 2.8),
        new THREE.MeshBasicMaterial({ color: i === 4 ? 0xf43f5e : 0x38bdf8 })
      );
      stripe.position.set(i * 1.2, 0.25, 0);
      this.group.add(stripe);
    }

    // Sleek 3D Eco-Bus
    this.bus = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.0, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.25, metalness: 0.35 })
    );
    body.position.y = 0.75;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.38, 1.24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    cabin.position.y = 0.95;
    this.bus.add(body, cabin);
    this.bus.position.set(-4.0, 0.22, 0);
    this.group.add(this.bus);
  }

  update(dt: number, elapsed: number, params: Record<string, number>, mode: string): LabTelemetry {
    if (mode === 'p2a-gas') {
      const volume = params.volume ?? 45; // cm³ (15..60)
      const tempC = params.temperature ?? 25;
      const kelvin = tempC + 273;
      // Boyle + Kelvin ideal scaling: p = (4500 / V) * (T / 298)
      const pressure = (4500 / volume) * (kelvin / 298);
      const pistonY = 1.1 + ((volume - 10) / 50) * 3.1;
      this.pistonHead.position.y = THREE.MathUtils.lerp(this.pistonHead.position.y, pistonY, dt * 6);

      const speed = 0.7 + (kelvin / 298) * 1.3;
      for (const p of this.gasParticles) {
        p.mesh.position.addScaledVector(p.vel, dt * speed);
        const r = Math.hypot(p.mesh.position.x, p.mesh.position.z);
        if (r > 1.48) {
          p.vel.x *= -1;
          p.vel.z *= -1;
          p.mesh.position.x *= 0.95;
          p.mesh.position.z *= 0.95;
        }
        if (p.mesh.position.y < 0.35) {
          p.mesh.position.y = 0.35;
          p.vel.y = Math.abs(p.vel.y);
        }
        if (p.mesh.position.y > pistonY - 0.3) {
          p.mesh.position.y = pistonY - 0.3;
          p.vel.y = -Math.abs(p.vel.y);
        }
      }

      const pts: [number, number][] = [];
      for (let v = 15; v <= 60; v += 5) {
        pts.push([v, Math.round((4500 / v) * (kelvin / 298))]);
      }
      const goalMet = Math.abs(pressure - 300) <= 30;
      return {
        metrics: [
          { label: 'Gas Volume V', value: `${volume.toFixed(0)} cm³` },
          { label: 'Gas Pressure p', value: `${pressure.toFixed(0)} kPa`, accent: goalMet ? 'text-emerald-400' : 'text-cyan-400' },
          { label: 'p × V Constant', value: `${Math.round(pressure * volume)}` },
          { label: 'Absolute Temp', value: `${kelvin.toFixed(0)} K` },
        ],
        chartTitle: 'Boyle’s Law Hyperbola: Pressure (kPa) vs Volume (cm³)',
        chartXLabel: 'Volume (cm³)',
        chartYLabel: 'Pressure (kPa)',
        chartSeries: [{ label: 'Pressure', color: '#06b6d4', points: pts }],
        statusNote: 'Halving container volume doubles particle-wall collision frequency per second → doubles gas pressure (p₁V₁ = p₂V₂)!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Compressed cylinder cleanly to ~300 kPa verifying Boyle’s Law!'
          : 'Compress gas volume near 15 cm³ (at 25 °C) to hit 300 kPa (±30 kPa).',
      };
    }

    if (mode === 'p2b-thermal') {
      const powerW = params.heaterPower ?? 1200; // W
      const massKg = params.waterMass ?? 1.0; // kg
      const timeS = params.heatTime ?? 120; // s
      const energyJ = powerW * timeS;
      const deltaT = energyJ / (massKg * 4200);
      const finalT = Math.min(100, 20 + deltaT);

      const glow = THREE.MathUtils.clamp((finalT - 20) / 80, 0, 1);
      (this.blackCyl.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.15 + glow * 1.1;
      this.blackCyl.rotation.y += dt * 0.4;
      this.silverCyl.rotation.y -= dt * 0.4;

      const pts: [number, number][] = [];
      for (let t = 0; t <= 180; t += 20) {
        pts.push([t, Math.min(100, Number((20 + (powerW * t) / (massKg * 4200)).toFixed(1)))]);
      }
      const goalMet = finalT >= 75 && finalT <= 96;
      return {
        metrics: [
          { label: 'Energy E = Pt', value: `${(energyJ / 1000).toFixed(1)} kJ` },
          { label: 'ΔT = E / (mc)', value: `+${deltaT.toFixed(1)} °C`, accent: 'text-amber-400' },
          { label: 'Water Temp', value: `${finalT.toFixed(1)} °C`, accent: goalMet ? 'text-emerald-400' : 'text-cyan-400' },
          { label: 'Best IR Emitter', value: 'Matte Black Cylinder' },
        ],
        chartTitle: 'Calorimeter Water Temp (°C) vs Heating Time (s)',
        chartXLabel: 'Time (s)',
        chartYLabel: 'Temp (°C)',
        chartSeries: [{ label: 'Water Temp', color: '#f97316', points: pts }],
        statusNote: 'Water’s huge specific heat capacity (4200 J/kg°C) stores vast heat; matte-black surfaces emit/absorb IR fastest!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Precision calorimeter brought water to 75–96 °C using E = mcΔT!'
          : 'Tune heater power, water mass, and heating time so water reaches 75–96 °C without boiling dry.',
      };
    }

    if (mode === 'p1b-forces') {
      const loadN = params.force ?? 12; // N
      const springK = params.springK ?? 40; // N/m
      const impactTime = params.crumpleTime ?? 0.2; // s
      const extM = loadN / springK;
      const clampedExt = Math.min(0.65, extM);

      this.springCoils.forEach((coil, idx) => {
        const spacing = 0.18 + clampedExt * 0.34;
        coil.position.y = 4.95 - idx * spacing + Math.sin(elapsed * 5) * 0.02;
      });
      this.massBlock.position.y = 4.95 - 10 * (0.18 + clampedExt * 0.34) - 0.45;

      // Crumple zone impulse calculation for 1200 kg bus at 10 m/s (Δp = 12,000 kg·m/s)
      const impactForceKN = 12 / impactTime;
      const pts: [number, number][] = [];
      for (let f = 0; f <= 30; f += 5) {
        pts.push([f, Number(((f / springK) * 100).toFixed(1))]);
      }

      const goalMet = impactForceKN <= 30;
      return {
        metrics: [
          { label: 'Spring Ext x = F/k', value: `${(extM * 100).toFixed(1)} cm` },
          { label: 'Crumple Time Δt', value: `${impactTime.toFixed(2)} s` },
          { label: 'Crash Force Δp/Δt', value: `${impactForceKN.toFixed(1)} kN`, accent: goalMet ? 'text-emerald-400' : 'text-rose-400' },
          { label: 'Hooke’s Law', value: 'Linear (F = kx)' },
        ],
        chartTitle: 'Hooke’s Law Extension (cm) vs Force (N)',
        chartXLabel: 'Force (N)',
        chartYLabel: 'Extension (cm)',
        chartSeries: [{ label: 'Extension', color: '#06b6d4', points: pts }],
        statusNote: 'Doubling collision crumple time Δt cuts impact force F = Δp/Δt in HALF for the exact same momentum change!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Crumple-zone time Δt ≥ 0.40 s slashed passenger impact force below 30 kN!'
          : 'Extend crumple-zone impact duration Δt to ≥0.40 s so crash force drops ≤30 kN.',
      };
    }

    // P1a Kinematics Braking Track & P1c Kinetic/Potential Energy
    const speed = params.initialSpeed ?? 22; // m/s
    const brakeDecel = params.deceleration ?? 4.0; // m/s²
    const mass = 1200; // kg
    const stopTime = speed / brakeDecel;
    const stopDist = 0.5 * speed * stopTime; // Area under v-t triangle!
    const ekKJ = (0.5 * mass * speed * speed) / 1000;

    // Loop smooth braking animation along 3D test track
    const cycleT = elapsed % (stopTime + 1.5);
    const tClamped = Math.min(cycleT, stopTime);
    const distNow = speed * tClamped - 0.5 * brakeDecel * tClamped * tClamped;
    const normX = Math.min(1, distNow / 75);
    this.bus.position.x = -4.5 + normX * 8.8;

    const pts: [number, number][] = [];
    for (let t = 0; t <= Math.ceil(stopTime); t += Math.max(0.5, stopTime / 8)) {
      pts.push([Number(t.toFixed(1)), Math.max(0, Number((speed - brakeDecel * t).toFixed(1)))]);
    }
    pts.push([Number(stopTime.toFixed(1)), 0]);

    const goalMet = mode === 'p1c-energy' ? ekKJ <= 200 : stopDist <= 38;
    return {
      metrics: [
        { label: 'Initial Speed u', value: `${speed.toFixed(0)} m/s` },
        { label: 'Braking Time', value: `${stopTime.toFixed(1)} s` },
        { label: 'Braking Dist (Area)', value: `${stopDist.toFixed(1)} m`, accent: stopDist <= 38 ? 'text-emerald-400' : 'text-rose-400' },
        { label: 'Kinetic Ek = ½mv²', value: `${ekKJ.toFixed(0)} kJ`, accent: 'text-cyan-400' },
      ],
      chartTitle: 'Eco-Bus Speed–Time Graph (Area Under Line = Braking Distance)',
      chartXLabel: 'Time (s)',
      chartYLabel: 'Speed (m/s)',
      chartSeries: [{ label: 'Speed (m/s)', color: '#10b981', points: pts }],
      statusNote: 'Notice Ek = ½mv²: doubling speed quadruples kinetic energy AND quadruples braking distance!',
      goalMet,
      goalProgressText: goalMet
        ? 'Goal met! Safe braking distance ≤38 m certified on Solara’s wet cliff road!'
        : 'Tune cruise speed and braking deceleration so stopping distance (area under v–t curve) is ≤38 m.',
    };
  }
}
