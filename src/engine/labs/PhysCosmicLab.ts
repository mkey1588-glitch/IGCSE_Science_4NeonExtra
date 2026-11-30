import * as THREE from 'three';
import { LabTelemetry } from '../../types/curriculum';
import { ILabSimulation } from './LabBase';

/**
 * 3D Nuclear Physics (Rutherford, Alpha/Beta/Gamma Shielding & Half-Life) +
 * Space Physics (3D Solar System Orrery, Axial Seasons, Stellar Evolution & Redshift)
 * Powers: P5a, P5b, P6a, P6b
 */
export class PhysCosmicLab implements ILabSimulation {
  private group!: THREE.Group;
  private shieldMesh!: THREE.Mesh;
  private rays: { mesh: THREE.Mesh; type: 'alpha' | 'beta' | 'gamma'; x: number }[] = [];
  private sunMesh!: THREE.Mesh;
  private earthPivot!: THREE.Group;
  private earthMesh!: THREE.Mesh;
  private cometMesh!: THREE.Mesh;
  private starMesh!: THREE.Mesh;
  private nebulaRing!: THREE.Mesh;

  build(scene: THREE.Scene, mode: string): void {
    this.group = new THREE.Group();
    scene.add(this.group);

    if (mode === 'p6a-solarsystem' || mode === 'p6b-universe') {
      // Glowing Sun / Evolving Star at center
      this.sunMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.35, 28, 24),
        new THREE.MeshBasicMaterial({ color: 0xfde047 })
      );
      this.sunMesh.position.y = 2.4;
      this.starMesh = this.sunMesh;
      this.group.add(this.sunMesh);

      // Planetary nebula / accretion ring
      this.nebulaRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.14, 12, 48),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
      );
      this.nebulaRing.rotation.x = Math.PI / 2.3;
      this.nebulaRing.position.y = 2.4;
      this.group.add(this.nebulaRing);

      // Orbit path ring + Earth with visible 23.5° tilted axis rod!
      const orbitRing = new THREE.Mesh(
        new THREE.TorusGeometry(3.8, 0.03, 8, 64),
        new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.5 })
      );
      orbitRing.rotation.x = Math.PI / 2;
      orbitRing.position.y = 2.4;
      this.group.add(orbitRing);

      this.earthPivot = new THREE.Group();
      this.earthPivot.position.y = 2.4;
      this.earthMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 20, 18),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x065f46, emissiveIntensity: 0.35 })
      );
      const axisRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 1.5, 8),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e })
      );
      this.earthMesh.add(axisRod);
      this.earthMesh.position.set(3.8, 0, 0);
      this.earthPivot.add(this.earthMesh);
      this.group.add(this.earthPivot);

      // Elliptical Comet speeding near Sun!
      this.cometMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
      );
      this.group.add(this.cometMesh);
      return;
    }

    // Default: 3D Nuclear Radiation Shielding Vault (P5a & P5b)
    // Lead isotope emitter casing on left
    const source = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.5, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.3 })
    );
    source.position.set(-4.2, 2.2, 0);
    const hazard = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.08, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    hazard.rotation.y = Math.PI / 2;
    hazard.position.set(-3.44, 2.2, 0);
    this.group.add(source, hazard);

    // Interchangeable Absorber Barrier (None / Paper / Aluminium / Thick Lead)
    this.shieldMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 3.2, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.3, roughness: 0.5 })
    );
    this.shieldMesh.position.set(0.2, 2.2, 0);
    this.group.add(this.shieldMesh);

    // Geiger-Müller Tube Detector on right
    const gmTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 1.8, 18),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x0284c7, emissiveIntensity: 0.4, metalness: 0.7 })
    );
    gmTube.rotation.z = Math.PI / 2;
    gmTube.position.set(4.0, 2.2, 0);
    this.group.add(gmTube);

    // Three distinct ionising particle streams: Alpha (heavy red), Beta (fast cyan), Gamma (gold photons)
    const specs: { type: 'alpha' | 'beta' | 'gamma'; color: number; size: number; y: number }[] = [
      { type: 'alpha', color: 0xf43f5e, size: 0.22, y: 2.8 },
      { type: 'beta', color: 0x38bdf8, size: 0.13, y: 2.2 },
      { type: 'gamma', color: 0xfacc15, size: 0.1, y: 1.6 },
    ];
    for (const sp of specs) {
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(sp.size, 10, 10),
          new THREE.MeshBasicMaterial({ color: sp.color })
        );
        const startX = -3.3 + i * 1.1;
        m.position.set(startX, sp.y, 0);
        this.group.add(m);
        this.rays.push({ mesh: m, type: sp.type, x: startX });
      }
    }
  }

  update(dt: number, elapsed: number, params: Record<string, number>, mode: string): LabTelemetry {
    if (mode === 'p6a-solarsystem') {
      const tiltDeg = params.axialTilt ?? 23.5;
      const orbitR = params.orbitRadius ?? 1.5; // 10^8 km
      const periodDays = 365 * Math.pow(orbitR / 1.5, 1.5);
      const orbitalSpeedKmS = (2 * Math.PI * orbitR * 1e8) / (periodDays * 86400);

      this.earthPivot.rotation.y = elapsed * (1.2 / Math.sqrt(orbitR));
      this.earthMesh.rotation.z = (tiltDeg * Math.PI) / 180;
      this.earthMesh.rotation.y += dt * 2.5;

      // Elliptical comet accelerates dramatically near perihelion!
      const ca = elapsed * 1.3;
      this.cometMesh.position.set(Math.cos(ca) * 5.0 - 2.2, 2.4, Math.sin(ca) * 2.3);

      const pts: [number, number][] = [];
      for (let r = 0.6; r <= 3.0; r += 0.4) {
        const pD = 365 * Math.pow(r / 1.5, 1.5);
        pts.push([Number(r.toFixed(1)), Number(((2 * Math.PI * r * 1e8) / (pD * 86400)).toFixed(1))]);
      }

      const goalMet = Math.abs(tiltDeg - 23.5) <= 2.5;
      return {
        metrics: [
          { label: 'Earth Axial Tilt', value: `${tiltDeg.toFixed(1)}°`, accent: goalMet ? 'text-emerald-400' : 'text-amber-400' },
          { label: 'Orbital Speed v', value: `${orbitalSpeedKmS.toFixed(1)} km/s`, accent: 'text-cyan-400' },
          { label: 'Orbital Period T', value: `${periodDays.toFixed(0)} days` },
          { label: 'Seasons Driver', value: tiltDeg > 5 ? 'Hemisphere Sunlight Angle' : 'None (No Tilt!)' },
        ],
        chartTitle: 'Orbital Speed v = 2πr/T (km/s) vs Distance from Sun (10⁸ km)',
        chartXLabel: 'Radius (10⁸ km)',
        chartYLabel: 'Speed (km/s)',
        chartSeries: [{ label: 'Orbital v', color: '#38bdf8', points: pts }],
        statusNote: 'Earth’s 23.5° axial tilt creates opposite northern/southern seasons—never distance from the Sun!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Locked Earth’s 23.5° axial tilt & verified orbital speed v = 2πr/T!'
          : 'Calibrate Earth’s axial tilt to 23.5° (±2.5°) to model authentic seasonal sunlight angles.',
      };
    }

    if (mode === 'p6b-universe') {
      const stage = Math.round(params.starStage ?? 1); // 0=Protostar, 1=Main Sequence, 2=Red Supergiant, 3=Supernova/Nebula
      const galaxyDistMpc = params.galaxyDist ?? 120; // Mpc
      const recessionKmS = Math.round(galaxyDistMpc * 70); // Hubble v = H0 * d

      const scales = [0.7, 1.15, 2.0, 0.45];
      const colors = [0xfb923c, 0xfde047, 0xef4444, 0x38bdf8];
      const names = ['Protostar (Collapsing)', 'Main Sequence (H→He Fusion)', 'Red Supergiant', 'Supernova → Neutron Star'];

      this.starMesh.scale.lerp(new THREE.Vector3().setScalar(scales[stage]), dt * 4);
      (this.starMesh.material as THREE.MeshBasicMaterial).color.lerp(new THREE.Color(colors[stage]), dt * 4);
      this.nebulaRing.scale.lerp(new THREE.Vector3().setScalar(stage === 3 ? 2.1 : 1.0), dt * 3);
      this.nebulaRing.rotation.z += dt * 0.8;
      this.earthPivot.visible = false;
      this.cometMesh.visible = false;

      const pts: [number, number][] = [];
      for (let d = 0; d <= 200; d += 25) {
        pts.push([d, d * 70]);
      }
      const goalMet = stage === 3 && galaxyDistMpc >= 100;
      return {
        metrics: [
          { label: 'Stellar Stage', value: names[stage], accent: 'text-amber-400' },
          { label: 'Galaxy Distance', value: `${galaxyDistMpc.toFixed(0)} Mpc` },
          { label: 'Recession Speed v', value: `${recessionKmS} km/s`, accent: 'text-rose-400' },
          { label: 'Universe Age 1/H₀', value: '13.8 Billion Years', accent: 'text-cyan-400' },
        ],
        chartTitle: 'Hubble’s Law: Galaxy Recession Speed (km/s) vs Distance (Mpc)',
        chartXLabel: 'Distance (Mpc)',
        chartYLabel: 'Speed (km/s)',
        chartSeries: [{ label: 'v = H₀ d', color: '#f43f5e', points: pts }],
        statusNote: 'Redshift + uniform CMBR prove the Big Bang; massive supernovae forge elements heavier than iron!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Witnessed heavy-element supernova & verified Hubble redshift!'
          : 'Advance star to Supernova stage and inspect a distant galaxy (≥100 Mpc) to measure redshift.',
      };
    }

    // P5a & P5b Nuclear Radiation Shielding & Half-Life
    const barrier = Math.round(params.barrier ?? 0); // 0=Air, 1=Paper, 2=Aluminium 5mm, 3=Thick Lead
    const elapsedHalfLives = params.halfLives ?? 1.0; // 0..4
    const barrierNames = ['None (Air)', 'Paper Sheet', '5 mm Aluminium', 'Thick Lead Wall'];
    const barrierCols = [0x334155, 0xf8fafc, 0x94a3b8, 0x1e293b];
    const barrierThick = [0.05, 0.12, 0.35, 0.95];

    this.shieldMesh.visible = barrier > 0;
    this.shieldMesh.scale.x = barrierThick[barrier] / 0.35;
    (this.shieldMesh.material as THREE.MeshStandardMaterial).color.setHex(barrierCols[barrier]);

    // Penetration physics: Alpha stopped by paper (1+); Beta stopped by Al (2+); Gamma reduced by Lead (3)
    this.rays.forEach((r) => {
      const speed = r.type === 'alpha' ? 2.2 : r.type === 'beta' ? 4.4 : 6.2;
      r.x += dt * speed;
      const blocked =
        (r.type === 'alpha' && barrier >= 1) ||
        (r.type === 'beta' && barrier >= 2) ||
        (r.type === 'gamma' && barrier >= 3 && Math.sin(r.mesh.id) > -0.35);

      if (blocked && r.x > -0.1) {
        r.x = -3.3;
      } else if (r.x > 3.6) {
        r.x = -3.3;
      }
      r.mesh.position.x = r.x;
    });

    const bgCount = 20;
    const correctedCount = Math.round(200 * Math.pow(0.5, elapsedHalfLives));
    const transmitted = barrier === 0 ? 1.0 : barrier === 1 ? 0.65 : barrier === 2 ? 0.32 : 0.06;
    const geigerReading = Math.round(bgCount + correctedCount * transmitted);

    const pts: [number, number][] = [];
    for (let hl = 0; hl <= 4; hl += 0.5) {
      pts.push([hl, Math.round(bgCount + 200 * Math.pow(0.5, hl))]);
    }

    const goalMet = barrier === 3 && elapsedHalfLives >= 3;
    return {
      metrics: [
        { label: 'Absorber Barrier', value: barrierNames[barrier], accent: 'text-cyan-400' },
        { label: 'Elapsed Half-Lives', value: `${elapsedHalfLives.toFixed(1)} t½` },
        { label: 'Geiger Rate (+20 bg)', value: `${geigerReading} cpm`, accent: geigerReading <= 35 ? 'text-emerald-400' : 'text-rose-400' },
        { label: 'Penetration', value: barrier === 0 ? 'α + β + γ Pass' : barrier === 1 ? 'α Stopped!' : barrier === 2 ? 'α & β Stopped!' : 'γ Heavily Shielded!' },
      ],
      chartTitle: 'Exponential Half-Life Decay Curve (Includes 20 cpm Background)',
      chartXLabel: 'Half-Lives (t½)',
      chartYLabel: 'Count/min',
      chartSeries: [{ label: 'Geiger cpm', color: '#facc15', points: pts }],
      statusNote: 'Always subtract 20 cpm background count BEFORE halving! Thick lead + decay time keeps clinic staff safe.',
      goalMet,
      goalProgressText: goalMet
        ? 'Goal met! Thick lead shielding + 3 half-lives dropped count to safe background levels!'
        : 'Insert Thick Lead shield and advance ≥3 half-lives to bring Geiger reading near background.',
    };
  }
}
