import * as THREE from 'three';
import { LabTelemetry } from '../../types/curriculum';
import { ILabSimulation } from './LabBase';

/**
 * 3D Physics Electricity, Ohm's Law Circuits, Electromagnets & Step-Up Grid Transformers Lab
 * Powers: P4a, P4b, P4c
 */
export class PhysElectricLab implements ILabSimulation {
  private group!: THREE.Group;
  private bulbGlass!: THREE.Mesh;
  private electrons: { mesh: THREE.Mesh; t: number }[] = [];
  private coreMesh!: THREE.Mesh;
  private cableMesh!: THREE.Mesh;
  private liftedIron!: THREE.Mesh;
  private fieldRings: THREE.Mesh[] = [];

  build(scene: THREE.Scene, mode: string): void {
    this.group = new THREE.Group();
    scene.add(this.group);

    if (mode === 'p4a-mag-static') {
      // 3D Copper Solenoid Electromagnet with Glowing Magnetic Field Loops & Iron Load
      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.65, 3.6, 20),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.3 })
      );
      core.position.y = 3.2;
      this.group.add(core);

      for (let i = 0; i < 9; i++) {
        const turn = new THREE.Mesh(
          new THREE.TorusGeometry(0.75, 0.09, 10, 24),
          new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.2 })
        );
        turn.rotation.x = Math.PI / 2;
        turn.position.y = 1.8 + i * 0.34;
        this.group.add(turn);
      }

      for (let r = 0; r < 3; r++) {
        const f = new THREE.Mesh(
          new THREE.TorusGeometry(1.7 + r * 0.65, 0.04, 8, 36),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
        );
        f.position.y = 3.2;
        f.rotation.y = (r * Math.PI) / 3;
        this.group.add(f);
        this.fieldRings.push(f);
      }

      this.liftedIron = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.7, 1.4),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.35 })
      );
      this.liftedIron.position.y = 0.4;
      this.group.add(this.liftedIron);
      return;
    }

    if (mode === 'p4c-transformers') {
      // 3D Laminated Soft-Iron Core Transformer + Primary/Secondary Copper Coils + Transmission Cable
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
      const top = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.6, 0.8), frameMat);
      top.position.y = 3.7;
      const bot = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.6, 0.8), frameMat);
      bot.position.y = 1.1;
      const left = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.0, 0.8), frameMat);
      left.position.set(-1.9, 2.4, 0);
      const right = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.0, 0.8), frameMat);
      right.position.set(1.9, 2.4, 0);
      this.coreMesh = top;
      this.group.add(top, bot, left, right);

      // Primary (left amber) & Secondary (right cyan) windings
      for (let i = 0; i < 6; i++) {
        const pCoil = new THREE.Mesh(
          new THREE.TorusGeometry(0.62, 0.08, 8, 24),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8 })
        );
        pCoil.rotation.x = Math.PI / 2;
        pCoil.position.set(-1.9, 1.65 + i * 0.3, 0);
        this.group.add(pCoil);
      }
      for (let i = 0; i < 12; i++) {
        const sCoil = new THREE.Mesh(
          new THREE.TorusGeometry(0.62, 0.06, 8, 24),
          new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0284c7, emissiveIntensity: 0.4, metalness: 0.8 })
        );
        sCoil.rotation.x = Math.PI / 2;
        sCoil.position.set(1.9, 1.55 + i * 0.16, 0);
        this.group.add(sCoil);
      }

      // High-Voltage Transmission Line glow indicator (turns hot red if current I is too high!)
      this.cableMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 5.2, 12),
        new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.8 })
      );
      this.cableMesh.rotation.z = Math.PI / 2;
      this.cableMesh.position.set(0, 4.7, 0);
      this.group.add(this.cableMesh);
      return;
    }

    // Default: 3D Ohm's Law Electronics Circuit Loop + Glowing Filament Bulb + Drifting Electrons (P4b)
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.08, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75 })
    );
    loop.rotation.x = Math.PI / 2;
    loop.position.y = 1.2;
    this.group.add(loop);

    // DC Battery Cell (left)
    const battery = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 1.6, 18),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.5, roughness: 0.3 })
    );
    battery.position.set(-2.6, 1.5, 0);
    this.group.add(battery);

    // Glowing Filament Lamp (right)
    this.bulbGlass = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 22, 18),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.8,
        roughness: 0.15,
      })
    );
    this.bulbGlass.position.set(2.6, 2.0, 0);
    this.group.add(this.bulbGlass);

    for (let i = 0; i < 20; i++) {
      const e = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      this.group.add(e);
      this.electrons.push({ mesh: e, t: i / 20 });
    }
  }

  update(dt: number, elapsed: number, params: Record<string, number>, mode: string): LabTelemetry {
    if (mode === 'p4a-mag-static') {
      const current = params.current ?? 2.0; // A
      const turns = params.turns ?? 100;
      const strength = (current * turns) / 100; // arbitrary Tesla index
      const liftedY = Math.min(1.35, 0.4 + Math.max(0, strength - 2.0) * 0.25);
      this.liftedIron.position.y = THREE.MathUtils.lerp(this.liftedIron.position.y, liftedY, dt * 5);
      this.fieldRings.forEach((f, idx) => {
        f.visible = current > 0.2;
        f.rotation.y += dt * (0.5 + strength * 0.3);
        (f.material as THREE.MeshBasicMaterial).opacity = Math.min(0.85, 0.15 + strength * 0.12 + idx * 0.05);
      });

      const pts: [number, number][] = [];
      for (let c = 0; c <= 6; c += 1) {
        pts.push([c, Number(((c * turns) / 100).toFixed(1))]);
      }
      const goalMet = strength >= 6.0;
      return {
        metrics: [
          { label: 'Coil Current I', value: `${current.toFixed(1)} A` },
          { label: 'Solenoid Turns', value: `${turns.toFixed(0)} turns` },
          { label: 'B-Field Index', value: `${strength.toFixed(1)} mT`, accent: goalMet ? 'text-emerald-400' : 'text-cyan-400' },
          { label: 'Core Material', value: 'Soft Iron (Temporary)' },
        ],
        chartTitle: 'Electromagnet Field Strength vs Solenoid Current (A)',
        chartXLabel: 'Current (A)',
        chartYLabel: 'Field (mT)',
        chartSeries: [{ label: 'B-Field', color: '#38bdf8', points: pts }],
        statusNote: 'Soft iron intensifies magnetic flux while current flows and drops the iron load cleanly when switched off!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Solenoid magnetic field ≥6.0 mT engaged the substation relay!'
          : 'Increase current and coil turns until magnetic field reaches ≥6.0 mT to lift the iron relay.',
      };
    }

    if (mode === 'p4c-transformers') {
      const vp = 250; // V AC input
      const pPower = 10000; // 10 kW wind turbine power
      const ratio = params.turnsRatio ?? 4; // Ns / Np (1..20)
      const vs = vp * ratio;
      const is = pPower / vs; // Current in grid cable!
      const rCable = 2.0; // Ohms
      const lossW = is * is * rCable;
      const eff = Math.max(0, ((pPower - lossW) / pPower) * 100);

      // Transmission cable cools from glowing orange-red to cool emerald-cyan as voltage steps UP!
      const heatNorm = THREE.MathUtils.clamp(lossW / 3000, 0, 1);
      const cMat = this.cableMesh.material as THREE.MeshStandardMaterial;
      cMat.color.setRGB(0.1 + heatNorm * 0.9, 0.85 - heatNorm * 0.55, 0.85 - heatNorm * 0.75);
      cMat.emissive.copy(cMat.color);
      cMat.emissiveIntensity = 0.4 + heatNorm * 1.1 + Math.sin(elapsed * 8) * 0.1;

      const pts: [number, number][] = [];
      for (let r = 1; r <= 20; r += 2) {
        const curr = pPower / (vp * r);
        pts.push([r, Math.round(Math.min(10000, curr * curr * rCable))]);
      }

      const goalMet = eff >= 97;
      return {
        metrics: [
          { label: 'Step-Up Vs', value: `${vs.toFixed(0)} V AC`, accent: 'text-cyan-400' },
          { label: 'Line Current Is', value: `${is.toFixed(1)} A` },
          { label: 'Cable Heat I²R', value: `${lossW.toFixed(0)} W`, accent: lossW < 300 ? 'text-emerald-400' : 'text-rose-400' },
          { label: 'Grid Efficiency', value: `${eff.toFixed(1)}%`, accent: goalMet ? 'text-emerald-400' : 'text-amber-400' },
        ],
        chartTitle: 'Transmission Cable Heat Loss (P = I²R, W) vs Step-Up Ratio',
        chartXLabel: 'Ratio Ns/Np',
        chartYLabel: 'Loss (W)',
        chartSeries: [{ label: 'I²R Loss', color: '#f97316', points: pts }],
        statusNote: 'Stepping voltage up 10× cuts line current 10× and slashes wasted I²R cable heat by 100× (AC required for changing flux)!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! High-voltage step-up slashed cable I²R loss for ≥97% grid efficiency!'
          : 'Increase secondary turns ratio Ns/Np until grid transmission efficiency exceeds 97%.',
      };
    }

    // P4b Ohm's Law Circuits (V = IR, P = IV)
    const voltage = params.voltage ?? 12;
    const resistance = params.resistance ?? 6;
    const current = voltage / resistance;
    const power = voltage * current;

    // Speed of drifting electrons scales with current I!
    this.electrons.forEach((e) => {
      e.t = (e.t + dt * Math.min(1.6, current * 0.12)) % 1;
      const a = e.t * Math.PI * 2;
      e.mesh.position.set(Math.cos(a) * 2.6, 1.2, Math.sin(a) * 2.6);
    });

    const bMat = this.bulbGlass.material as THREE.MeshStandardMaterial;
    bMat.emissiveIntensity = Math.min(2.2, 0.15 + power * 0.04);

    const pts: [number, number][] = [];
    for (let v = 0; v <= 24; v += 4) {
      pts.push([v, Number((v / resistance).toFixed(2))]);
    }
    const safeFuse = current <= 3.0;
    const goalMet = safeFuse && power >= 20 && power <= 36;
    return {
      metrics: [
        { label: 'Voltage V', value: `${voltage.toFixed(1)} V` },
        { label: 'Resistance R', value: `${resistance.toFixed(1)} Ω` },
        { label: 'Current I = V/R', value: `${current.toFixed(2)} A`, accent: safeFuse ? 'text-cyan-400' : 'text-rose-400' },
        { label: 'Power P = IV', value: `${power.toFixed(1)} W`, accent: goalMet ? 'text-emerald-400' : 'text-amber-400' },
      ],
      chartTitle: 'Ohmic I–V Characteristic (Gradient = 1/R)',
      chartXLabel: 'Voltage (V)',
      chartYLabel: 'Current (A)',
      chartSeries: [{ label: 'Current (A)', color: '#06b6d4', points: pts }],
      statusNote: safeFuse
        ? 'Ohmic resistor exhibits linear I ∝ V proportionality while keeping current safely under the 3 A fuse rating!'
        : 'OVERLOAD! Current exceeded the 3.0 A fuse limit—raise resistance or lower voltage to protect the circuit!',
      goalMet,
      goalProgressText: goalMet
        ? 'Goal met! Beacon circuit delivers 20–36 W safely under the 3.0 A fuse limit!'
        : 'Tune V and R to deliver 20–36 W power while keeping current ≤3.0 A.',
    };
  }
}
