import * as THREE from 'three';
import { LabTelemetry } from '../../types/curriculum';
import { ILabSimulation } from './LabBase';

/**
 * 3D Atomic Structure, Ionic/Covalent/Giant Bonding, Stoichiometry, Periodic Table & Metals Corrosion Lab
 * Powers: C2, C3, C8, C9
 */
export class ChemAtomLab implements ILabSimulation {
  private group!: THREE.Group;
  private atomGroup!: THREE.Group;
  private electronMeshes: { mesh: THREE.Mesh; radius: number; speed: number; angle: number; tilt: number }[] = [];
  private latticeGroup!: THREE.Group;
  private fizzBubbles: THREE.Mesh[] = [];
  private alkaliChunk!: THREE.Mesh;
  private hullMat!: THREE.MeshStandardMaterial;

  build(scene: THREE.Scene, mode: string): void {
    this.group = new THREE.Group();
    scene.add(this.group);

    if (mode === 'c8-periodic' || mode === 'c9-metals') {
      // 3D Glass Water Trough / Harbor Seawater Corrosion Tank
      const trough = new THREE.Mesh(
        new THREE.BoxGeometry(6.4, 2.8, 3.8),
        new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.25, roughness: 0.08 })
      );
      trough.position.y = 1.6;
      const water = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 2.0, 3.6),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.45 })
      );
      water.position.y = 1.2;
      this.group.add(trough, water);

      // Alkali Metal Piece OR Steel Ferry Hull Plate
      this.hullMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.28 });
      this.alkaliChunk = new THREE.Mesh(
        mode === 'c9-metals' ? new THREE.BoxGeometry(3.8, 1.1, 1.4) : new THREE.DodecahedronGeometry(0.45, 0),
        this.hullMat
      );
      this.alkaliChunk.position.set(0, mode === 'c9-metals' ? 1.2 : 2.25, 0);
      this.group.add(this.alkaliChunk);

      // Sacrificial Anode Block on side of steel hull
      if (mode === 'c9-metals') {
        const anode = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.7, 1.5),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, metalness: 0.8 })
        );
        anode.position.set(2.35, 1.2, 0);
        this.group.add(anode);
      }

      for (let i = 0; i < 36; i++) {
        const b = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        b.position.set((Math.random() - 0.5) * 3, 1.0 + Math.random() * 2.5, (Math.random() - 0.5) * 1.5);
        this.group.add(b);
        this.fizzBubbles.push(b);
      }
      return;
    }

    // 3D Bohr Atom + Ionic NaCl Crystal Lattice Visualizer (C2 & C3)
    this.atomGroup = new THREE.Group();
    this.atomGroup.position.set(-2.2, 2.6, 0);
    const nucleus = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 20, 18),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.5 })
    );
    this.atomGroup.add(nucleus);

    // 3 Electron Shells (2, 8, 8)
    const radii = [1.25, 1.95, 2.65];
    const maxPerShell = [2, 8, 8];
    radii.forEach((r, sIdx) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.025, 8, 48),
        new THREE.MeshBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.6 })
      );
      ring.rotation.x = Math.PI / 2 + sIdx * 0.22;
      this.atomGroup.add(ring);

      for (let e = 0; e < maxPerShell[sIdx]; e++) {
        const em = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        this.atomGroup.add(em);
        this.electronMeshes.push({
          mesh: em,
          radius: r,
          speed: 2.2 - sIdx * 0.45,
          angle: (e / maxPerShell[sIdx]) * Math.PI * 2,
          tilt: sIdx * 0.22,
        });
      }
    });
    this.group.add(this.atomGroup);

    // 3D Ionic Lattice / Crystal Cube on right side
    this.latticeGroup = new THREE.Group();
    this.latticeGroup.position.set(2.5, 2.3, 0);
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const isCation = (x + y + z) % 2 === 0;
          const ion = new THREE.Mesh(
            new THREE.SphereGeometry(isCation ? 0.24 : 0.32, 12, 10),
            new THREE.MeshStandardMaterial({
              color: isCation ? 0xa855f7 : 0x10b981,
              roughness: 0.25,
              metalness: 0.3,
            })
          );
          ion.position.set(x * 0.72, y * 0.72, z * 0.72);
          this.latticeGroup.add(ion);
        }
      }
    }
    this.group.add(this.latticeGroup);
  }

  update(dt: number, elapsed: number, params: Record<string, number>, mode: string): LabTelemetry {
    if (mode === 'c8-periodic') {
      const metal = Math.round(params.alkaliMetal ?? 1); // 0=Li, 1=Na, 2=K
      const names = ['Lithium (Li)', 'Sodium (Na)', 'Potassium (K)'];
      const vigor = [1.0, 2.1, 3.6][metal];
      const flameCols = [0xf43f5e, 0xfbbf24, 0xc084fc];

      this.alkaliChunk.position.x = Math.sin(elapsed * vigor * 2.2) * 1.6;
      this.alkaliChunk.position.z = Math.cos(elapsed * vigor * 1.7) * 0.8;
      this.alkaliChunk.rotation.y += dt * vigor * 3;

      this.fizzBubbles.forEach((b, i) => {
        b.visible = i < Math.round(vigor * 10);
        (b.material as THREE.MeshBasicMaterial).color.setHex(i % 3 === 0 ? flameCols[metal] : 0xfef08a);
        b.position.y += dt * (0.9 + vigor * 0.75);
        if (b.position.y > 3.6) {
          b.position.set(
            this.alkaliChunk.position.x + (Math.random() - 0.5) * 0.8,
            2.1,
            this.alkaliChunk.position.z + (Math.random() - 0.5) * 0.8
          );
        }
      });

      const pts: [number, number][] = [
        [3, 28],
        [11, 62],
        [19, 98],
      ];
      const goalMet = metal === 2;
      return {
        metrics: [
          { label: 'Group I Metal', value: names[metal], accent: 'text-amber-400' },
          { label: 'Outer Shell', value: '1 Valence e⁻' },
          { label: 'Reaction Vigor', value: ['Steady Fizz', 'Melts into Ball', 'Lilac Flame!'][metal] },
          { label: 'Solution pH', value: '13.5 (Alkaline MOH)' },
        ],
        chartTitle: 'Group I Reactivity vs Atomic Number (Li → Na → K)',
        chartXLabel: 'Atomic #',
        chartYLabel: 'Reactivity',
        chartSeries: [{ label: 'Reactivity', color: '#c084fc', points: pts }],
        statusNote: 'Moving down Group I adds electron shells → weaker nuclear attraction on outer electron → lost far more easily!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Verified Potassium (K) ignites H₂ with a lilac flame as reactivity peaks down Group I!'
          : 'Test down Group I to Potassium (K) to observe peak alkali reactivity and lilac flame.',
      };
    }

    if (mode === 'c9-metals') {
      const anodeType = Math.round(params.anodeMetal ?? 0); // 0=None, 1=Copper (worse!), 2=Zinc (protected!), 3=Magnesium (protected!)
      const protectedHull = anodeType >= 2;
      const labels = ['No Anode (Bare Steel)', 'Copper (Less Reactive)', 'Zinc (Sacrificial Anode)', 'Magnesium (Sacrificial Anode)'];
      const rustRate = [82, 96, 4, 2][anodeType];

      this.hullMat.color.lerp(new THREE.Color(protectedHull ? 0x94a3b8 : 0xb45309), dt * 4);
      this.fizzBubbles.forEach((b, i) => {
        b.visible = protectedHull;
        (b.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
        b.position.x = 2.2 - ((elapsed * 1.8 + i * 0.12) % 3.6);
        b.position.y = 1.2 + Math.sin(elapsed * 4 + i) * 0.45;
      });

      const pts: [number, number][] = [
        [1, 96],
        [2, 82],
        [3, 4],
        [4, 2],
      ];
      const goalMet = anodeType === 2 || anodeType === 3;
      return {
        metrics: [
          { label: 'Attached Metal', value: labels[anodeType] },
          { label: 'Hull Rust Rate', value: `${rustRate}%`, accent: protectedHull ? 'text-emerald-400' : 'text-rose-400' },
          { label: 'Electron Flow', value: protectedHull ? 'Anode → Steel (Protected)' : 'Iron Oxidising (Fe→Fe²⁺)' },
          { label: 'Mechanism', value: protectedHull ? 'Sacrificial Protection' : 'Rapid Rusting' },
        ],
        chartTitle: 'Steel Hull Corrosion Rate (1=Cu 2=None 3=Zn 4=Mg)',
        chartXLabel: 'Metal Block',
        chartYLabel: 'Rust Rate (%)',
        chartSeries: [{ label: 'Corrosion', color: protectedHull ? '#10b981' : '#f43f5e', points: pts }],
        statusNote: protectedHull
          ? 'Zinc/Magnesium sits above iron in the reactivity series, so it preferentially loses electrons (oxidises) instead of the steel hull!'
          : 'Without a more reactive sacrificial metal, seawater + O₂ rapidly oxidise iron into flaky hydrated iron(III) oxide (rust).',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Sacrificial protection active—ferry hull corrosion halted (<5%)!'
          : 'Bolt a metal MORE reactive than iron (Zinc or Magnesium) to halt hull rusting.',
      };
    }

    // C2 Atomic Structure / Bonding & C3 Stoichiometry Moles
    const protons = Math.round(params.atomicNumber ?? 11); // 1..18
    const moles = params.moles ?? 0.25;
    this.electronMeshes.forEach((e, idx) => {
      e.mesh.visible = idx < protons;
      e.angle += dt * e.speed;
      const x = Math.cos(e.angle) * e.radius;
      const z = Math.sin(e.angle) * e.radius;
      const y = Math.sin(e.angle) * e.radius * Math.sin(e.tilt);
      e.mesh.position.set(x, y, z);
    });
    this.latticeGroup.rotation.y += dt * 0.65;
    this.latticeGroup.rotation.x = Math.sin(elapsed * 0.5) * 0.25;

    const shells = [Math.min(2, protons), Math.max(0, Math.min(8, protons - 2)), Math.max(0, protons - 10)].filter((n) => n > 0);
    const symbols = ['', 'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne', 'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar'];
    const sym = symbols[protons] ?? 'Na';
    const gasVol = (moles * 24).toFixed(1);
    const massCaCO3 = (moles * 100).toFixed(1);

    const pts: [number, number][] = [];
    for (let n = 0; n <= 1.0; n += 0.2) {
      pts.push([Number(n.toFixed(1)), Number((n * 24).toFixed(1))]);
    }

    const goalMet = mode === 'c3-moles' ? Math.abs(moles - 0.5) <= 0.06 : protons === 11 || protons === 6 || protons === 17;
    return {
      metrics: [
        { label: 'Element', value: `${sym} (Z = ${protons})`, accent: 'text-amber-400' },
        { label: 'Electron Config', value: shells.join(', '), accent: 'text-cyan-400' },
        { label: 'Gas Vol (n×24)', value: `${gasVol} dm³` },
        { label: 'CaCO₃ Mass (Mr 100)', value: `${massCaCO3} g` },
      ],
      chartTitle: 'Molar Gas Volume at r.t.p. (V = n × 24 dm³)',
      chartXLabel: 'Moles (n)',
      chartYLabel: 'Volume (dm³)',
      chartSeries: [{ label: 'Gas Volume', color: '#38bdf8', points: pts }],
      statusNote: `Config [${shells.join(',')}] has ${shells[shells.length - 1]} valence e⁻ — determining ionic vs covalent bonding!`,
      goalMet,
      goalProgressText: goalMet
        ? 'Goal met! Atomic shell & stoichiometric calibration verified!'
        : mode === 'c3-moles'
          ? 'Dial reactant amount to 0.50 mol (12.0 dm³ CO₂ at r.t.p.) to balance foundry stoichiometry.'
          : 'Inspect Carbon (6), Sodium (11), or Chlorine (17) to examine bonding electron shells.',
    };
  }
}
