import * as THREE from 'three';
import { LabTelemetry } from '../../types/curriculum';
import { ILabSimulation } from './LabBase';

/**
 * 3D DNA Double Helix, Genetics Punnett Breeding, Reproduction & Natural Selection Simulator
 * Powers: B16, B17, B18
 */
export class BioGeneticsLab implements ILabSimulation {
  private group!: THREE.Group;
  private helixGroup!: THREE.Group;
  private offspringMeshes: THREE.Mesh[] = [];

  build(scene: THREE.Scene, mode: string): void {
    this.group = new THREE.Group();
    scene.add(this.group);

    // 3D Rotating DNA Double Helix with Complementary Base-Pair Rungs (A-T, C-G)
    this.helixGroup = new THREE.Group();
    this.helixGroup.position.set(-2.3, 0.5, 0);
    const basePairs = 16;
    const matBackbone = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.4, roughness: 0.3 });
    const pairColors: [number, number][] = [
      [0x10b981, 0xf59e0b], // A - T
      [0xec4899, 0x06b6d4], // C - G
    ];

    for (let i = 0; i < basePairs; i++) {
      const y = i * 0.28;
      const a = i * 0.48;
      const r = 0.95;

      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), matBackbone);
      s1.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), matBackbone);
      s2.position.set(Math.cos(a + Math.PI) * r, y, Math.sin(a + Math.PI) * r);
      this.helixGroup.add(s1, s2);

      const [c1, c2] = pairColors[i % 2];
      const rung1 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, r, 8),
        new THREE.MeshBasicMaterial({ color: c1 })
      );
      rung1.position.set(Math.cos(a) * r * 0.5, y, Math.sin(a) * r * 0.5);
      rung1.rotation.z = Math.PI / 2;
      rung1.rotation.y = -a;

      const rung2 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, r, 8),
        new THREE.MeshBasicMaterial({ color: c2 })
      );
      rung2.position.set(Math.cos(a + Math.PI) * r * 0.5, y, Math.sin(a + Math.PI) * r * 0.5);
      rung2.rotation.z = Math.PI / 2;
      rung2.rotation.y = -a;
      this.helixGroup.add(rung1, rung2);
    }
    this.group.add(this.helixGroup);

    // 4×4 3D Population Grid (representing Punnett F2 phenotypes OR evolving cliff beetles!)
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.25, 4.8),
      new THREE.MeshStandardMaterial({
        color: mode === 'b18-selection' ? 0x1e293b : 0x14532d,
        roughness: 0.85,
      })
    );
    pad.position.set(2.1, 0.2, 0);
    this.group.add(pad);

    for (let i = 0; i < 16; i++) {
      const row = Math.floor(i / 4);
      const col = i % 4;
      const org = new THREE.Mesh(
        mode === 'b18-selection'
          ? new THREE.SphereGeometry(0.32, 14, 12)
          : new THREE.ConeGeometry(0.32, 1.1, 7),
        new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.45 })
      );
      org.position.set(0.6 + col * 1.0, mode === 'b18-selection' ? 0.55 : 0.9, -1.5 + row * 1.0);
      if (mode === 'b18-selection') org.scale.set(1.2, 0.65, 0.9);
      this.group.add(org);
      this.offspringMeshes.push(org);
    }
  }

  update(dt: number, elapsed: number, params: Record<string, number>, mode: string): LabTelemetry {
    this.helixGroup.rotation.y += dt * 0.9;

    if (mode === 'b18-selection') {
      const generation = Math.round(params.generation ?? 1); // 1..20
      const predation = params.predation ?? 60; // %
      // Logistic allele frequency rise of dark camouflaged allele on volcanic rock
      const k = 0.08 + (predation / 100) * 0.28;
      const darkFreq = 1 / (1 + 9 * Math.exp(-k * generation));
      const darkCount = Math.round(darkFreq * 16);

      this.offspringMeshes.forEach((m, idx) => {
        const isDark = idx < darkCount;
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.color.lerp(new THREE.Color(isDark ? 0x1e293b : 0xfde68a), dt * 5);
        m.position.y = 0.55 + Math.abs(Math.sin(elapsed * 2.5 + idx)) * 0.08;
      });

      const pts: [number, number][] = [];
      for (let g = 0; g <= 20; g += 2) {
        const f = 1 / (1 + 9 * Math.exp(-k * g));
        pts.push([g, Math.round(f * 100)]);
      }

      const goalMet = darkFreq >= 0.82;
      return {
        metrics: [
          { label: 'Generation', value: `Gen ${generation}` },
          { label: 'Predation Pressure', value: `${predation.toFixed(0)}%` },
          { label: 'Dark Allele Freq', value: `${Math.round(darkFreq * 100)}%`, accent: goalMet ? 'text-emerald-400' : 'text-amber-400' },
          { label: 'Dark Morphs', value: `${darkCount} / 16` },
        ],
        chartTitle: 'Advantageous Dark-Allele Frequency (%) Over Generations',
        chartXLabel: 'Generation',
        chartYLabel: 'Dark Allele (%)',
        chartSeries: [{ label: 'Dark Allele', color: '#10b981', points: pts }],
        statusNote: 'Camouflaged dark beetles evade bird predators, survive to reproduce, and pass dark alleles to offspring.',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Natural selection shifted dark allele frequency above 82%.'
          : 'Advance generations under bird predation until dark camouflaged allele exceeds 82%.',
      };
    }

    // Punnett Monohybrid Cross (B17 & B16)
    // parent1/parent2: 0 = aa (recessive), 1 = Aa (heterozygous), 2 = AA (homozygous dominant)
    const p1 = Math.round(params.parent1 ?? 1);
    const p2 = Math.round(params.parent2 ?? 1);
    const alleles = (p: number) => (p === 0 ? ['a', 'a'] : p === 1 ? ['A', 'a'] : ['A', 'A']);
    const g1 = alleles(p1);
    const g2 = alleles(p2);

    let dominantCount = 0;
    const combos: string[] = [];
    for (const a1 of g1) {
      for (const a2 of g2) {
        const geno = a1 === 'A' || a2 === 'A' ? (a1 === 'A' && a2 === 'A' ? 'AA' : 'Aa') : 'aa';
        combos.push(geno);
        if (geno !== 'aa') dominantCount++;
      }
    }
    const domRatio = dominantCount / 4;
    const tallOffspring = Math.round(domRatio * 16);

    this.offspringMeshes.forEach((m, idx) => {
      const isTall = idx < tallOffspring;
      const targetY = isTall ? 1.35 : 0.65;
      m.scale.lerp(new THREE.Vector3(1, targetY, 1), dt * 5);
      m.position.y = 0.35 + targetY * 0.55;
      (m.material as THREE.MeshStandardMaterial).color.setHex(isTall ? 0x10b981 : 0xf59e0b);
    });

    const pLabels = ['aa (Dwarf)', 'Aa (Heterozygous Tall)', 'AA (Homozygous Tall)'];
    const pts: [number, number][] = [
      [1, combos.filter((c) => c === 'AA').length * 25],
      [2, combos.filter((c) => c === 'Aa').length * 25],
      [3, combos.filter((c) => c === 'aa').length * 25],
    ];

    const goalMet = p1 === 1 && p2 === 1;
    return {
      metrics: [
        { label: 'Parent 1', value: pLabels[p1] },
        { label: 'Parent 2', value: pLabels[p2] },
        { label: 'Dominant Phenotype', value: `${Math.round(domRatio * 100)}%`, accent: 'text-emerald-400' },
        { label: 'Recessive Phenotype', value: `${Math.round((1 - domRatio) * 100)}%`, accent: 'text-amber-400' },
      ],
      chartTitle: 'Offspring Genotypes (1=AA, 2=Aa, 3=aa %)',
      chartXLabel: 'Genotype',
      chartYLabel: 'Percent (%)',
      chartSeries: [{ label: 'Punnett %', color: '#10b981', points: pts }],
      statusNote: `Cross ${pLabels[p1]} × ${pLabels[p2]} yields ${combos.join(', ')} (${dominantCount}:${4 - dominantCount} phenotype ratio).`,
      goalMet,
      goalProgressText: goalMet
        ? 'Goal met! Classic heterozygous Aa × Aa cross confirmed 3:1 (75% : 25%) Mendelian ratio!'
        : 'Cross two heterozygous parents (Aa × Aa) to verify the classic 3:1 F2 Punnett ratio.',
    };
  }
}
