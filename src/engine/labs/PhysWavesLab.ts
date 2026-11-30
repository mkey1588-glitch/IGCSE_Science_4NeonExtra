import * as THREE from 'three';
import { LabTelemetry } from '../../types/curriculum';
import { ILabSimulation } from './LabBase';

/**
 * 3D Physics Waves: Ripple Tank Diffraction, Laser Optics Snell's Law & TIR, Ultrasound Sonar & EM Spectrum
 * Powers: P3a, P3b, P3c
 */
export class PhysWavesLab implements ILabSimulation {
  private group!: THREE.Group;
  private rippleMesh!: THREE.Mesh;
  private barrierLeft!: THREE.Mesh;
  private barrierRight!: THREE.Mesh;
  private incidentRay!: THREE.Mesh;
  private refractedRay!: THREE.Mesh;
  private reflectedRay!: THREE.Mesh;
  private sonarRing!: THREE.Mesh;

  private orientBeam(beam: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) {
    const dir = to.clone().sub(from);
    const len = dir.length();
    beam.position.copy(from).addScaledVector(dir, 0.5);
    beam.scale.set(1, Math.max(0.001, len), 1);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  }

  build(scene: THREE.Scene, mode: string): void {
    this.group = new THREE.Group();
    scene.add(this.group);

    if (mode === 'p3a-ripple') {
      // 3D Animated Water Ripple Tank Mesh + Adjustable Diffraction Breakwater Slit
      const geo = new THREE.PlaneGeometry(9.6, 6.4, 56, 40);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.35,
        roughness: 0.16,
        metalness: 0.35,
        flatShading: true,
      });
      this.rippleMesh = new THREE.Mesh(geo, mat);
      this.rippleMesh.position.y = 1.2;
      this.group.add(this.rippleMesh);

      const wallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6 });
      this.barrierLeft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.0, 2.5), wallMat);
      this.barrierLeft.position.set(0, 1.45, -2.0);
      this.barrierRight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.0, 2.5), wallMat);
      this.barrierRight.position.set(0, 1.45, 2.0);
      this.group.add(this.barrierLeft, this.barrierRight);
      return;
    }

    if (mode === 'p3c-sound-em') {
      // 3D Harbor Boat + Seabed Ultrasound Sonar Echo Simulator
      const water = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 3.2, 4.0),
        new THREE.MeshStandardMaterial({ color: 0x0369a1, transparent: true, opacity: 0.36 })
      );
      water.position.y = 1.8;
      const seabed = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 0.3, 4.0),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
      );
      seabed.position.y = 0.18;
      const boat = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, 0.65, 1.1),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
      );
      boat.position.set(0, 3.55, 0);
      this.sonarRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.6, 0.08, 10, 32),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      this.sonarRing.rotation.x = Math.PI / 2;
      this.sonarRing.position.set(0, 2.5, 0);
      this.group.add(water, seabed, boat, this.sonarRing);
      return;
    }

    // Default: 3D Laser Snell's Law & Total Internal Reflection Glass Prism Bench (P3b)
    // Optically dense glass block (bottom half y < 2.2) meeting air (top half y > 2.2)
    const glassBlock = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 2.0, 3.0),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.36,
        roughness: 0.05,
        metalness: 0.1,
      })
    );
    glassBlock.position.y = 1.2;
    this.group.add(glassBlock);

    // Dotted Normal line at glass-air boundary
    const normal = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0, 4.6, 0)]),
      new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.55 })
    );
    this.group.add(normal);

    const makeRay = (color: number) =>
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 1, 10),
        new THREE.MeshBasicMaterial({ color })
      );
    this.incidentRay = makeRay(0xf43f5e);
    this.refractedRay = makeRay(0x38bdf8);
    this.reflectedRay = makeRay(0x10b981);
    this.group.add(this.incidentRay, this.refractedRay, this.reflectedRay);
  }

  update(_dt: number, elapsed: number, params: Record<string, number>, mode: string): LabTelemetry {
    if (mode === 'p3a-ripple') {
      const freq = params.frequency ?? 2.0; // Hz
      const gapWidth = params.gapWidth ?? 1.4; // m
      const waveSpeed = 3.0; // m/s
      const wavelength = waveSpeed / freq;

      this.barrierLeft.position.z = -(1.25 + gapWidth * 0.5);
      this.barrierRight.position.z = 1.25 + gapWidth * 0.5;

      const pos = this.rippleMesh.geometry.attributes.position as THREE.BufferAttribute;
      const k = (Math.PI * 2) / Math.max(0.5, wavelength);
      const omega = freq * 2.5;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        let h = 0;
        if (x < 0) {
          h = Math.sin(k * x - elapsed * omega) * 0.28;
        } else {
          // Circular diffracted wavefront emerging through gap!
          const dist = Math.hypot(x, z);
          const diffSpread = Math.min(1.0, wavelength / Math.max(0.4, gapWidth));
          const atten = Math.exp(-Math.pow(z / (0.8 + diffSpread * 3.0), 2));
          h = Math.sin(k * dist - elapsed * omega) * 0.28 * atten;
        }
        pos.setY(i, h);
      }
      pos.needsUpdate = true;

      const pts: [number, number][] = [];
      for (let f = 0.5; f <= 4.0; f += 0.5) {
        pts.push([f, Number((waveSpeed / f).toFixed(2))]);
      }
      const ratio = wavelength / gapWidth;
      const goalMet = ratio >= 0.8 && ratio <= 1.35;
      return {
        metrics: [
          { label: 'Frequency f', value: `${freq.toFixed(1)} Hz` },
          { label: 'Wavelength λ = v/f', value: `${wavelength.toFixed(2)} m`, accent: 'text-cyan-400' },
          { label: 'Breakwater Gap', value: `${gapWidth.toFixed(2)} m` },
          { label: 'Diffraction', value: goalMet ? 'MAXIMUM (λ ≈ gap!)' : ratio < 0.8 ? 'Weak (gap too wide)' : 'Strong Spread', accent: goalMet ? 'text-emerald-400' : 'text-amber-400' },
        ],
        chartTitle: 'Inverse Wave Equation: Wavelength λ (m) vs Frequency (Hz)',
        chartXLabel: 'Frequency (Hz)',
        chartYLabel: 'Wavelength (m)',
        chartSeries: [{ label: 'λ = v/f', color: '#38bdf8', points: pts }],
        statusNote: 'Maximum diffraction bending occurs when the breakwater gap width approximately equals the wavelength λ!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Matched wavelength λ ≈ gap width for maximum diffraction!'
          : 'Match wavelength λ (= 3.0 / f) closely to the breakwater gap width (0.8 ≤ λ/gap ≤ 1.35).',
      };
    }

    if (mode === 'p3c-sound-em') {
      const depthM = params.seabedDepth ?? 60; // m
      const freqKHz = params.ultrasoundFreq ?? 40; // kHz
      const vWater = 1500; // m/s
      const echoTime = (2 * depthM) / vWater;

      // Ping ring travels down to seabed and echoes back up!
      const pingCycle = (elapsed * 1.1) % 2;
      const yPos = pingCycle < 1 ? 3.2 - pingCycle * 2.8 : 0.4 + (pingCycle - 1) * 2.8;
      this.sonarRing.position.y = yPos;
      const scale = 0.5 + (3.2 - yPos) * 0.45;
      this.sonarRing.scale.setScalar(scale);

      const pts: [number, number][] = [];
      for (let t = 0; t <= 10; t += 0.5) {
        pts.push([t, Number((Math.sin(t * (freqKHz / 15)) * 10).toFixed(1))]);
      }

      const isUltrasound = freqKHz > 20;
      const goalMet = isUltrasound && Math.abs(depthM - 60) <= 8;
      return {
        metrics: [
          { label: 'Pulse Freq', value: `${freqKHz.toFixed(0)} kHz`, accent: isUltrasound ? 'text-emerald-400' : 'text-amber-400' },
          { label: 'Classification', value: isUltrasound ? 'ULTRASOUND (>20 kHz)' : 'Audible Sound' },
          { label: 'Echo Round-Trip t', value: `${(echoTime * 1000).toFixed(1)} ms` },
          { label: 'Depth d = vt / 2', value: `${depthM.toFixed(0)} m`, accent: 'text-cyan-400' },
        ],
        chartTitle: 'Oscilloscope Acoustic Waveform (Frequency → Pitch)',
        chartXLabel: 'Time (ms)',
        chartYLabel: 'Displacement',
        chartSeries: [{ label: 'Sound Wave', color: '#38bdf8', points: pts }],
        statusNote: 'Ultrasound (>20,000 Hz) reflects cleanly off seabed & organs; divide round-trip distance vt by 2!',
        goalMet,
        goalProgressText: goalMet
          ? 'Goal met! Calibrated >20 kHz ultrasound sonar verifying 60 m harbor depth!'
          : 'Set frequency above 20 kHz (ultrasound) and map the ~60 m harbor channel depth.',
      };
    }

    // P3b Laser Snell's Law & Total Internal Reflection (Glass n -> Air 1.0)
    const angleDeg = params.incidentAngle ?? 30; // degrees inside glass
    const nGlass = params.refractiveIndex ?? 1.5;
    const critRad = Math.asin(1 / nGlass);
    const critDeg = (critRad * 180) / Math.PI;
    const incRad = (angleDeg * Math.PI) / 180;
    const sinR = nGlass * Math.sin(incRad);
    const isTIR = sinR >= 1.0;

    const hit = new THREE.Vector3(0, 2.2, 0);
    const incStart = new THREE.Vector3(-Math.sin(incRad) * 3.2, 2.2 - Math.cos(incRad) * 2.2, 0);
    this.orientBeam(this.incidentRay, incStart, hit);

    // Reflected ray stays inside glass (i = r)
    const refEnd = new THREE.Vector3(Math.sin(incRad) * 3.2, 2.2 - Math.cos(incRad) * 2.2, 0);
    this.orientBeam(this.reflectedRay, hit, refEnd);
    this.reflectedRay.visible = true;

    if (!isTIR) {
      const rRad = Math.asin(sinR);
      const outEnd = new THREE.Vector3(Math.sin(rRad) * 3.4, 2.2 + Math.cos(rRad) * 2.6, 0);
      this.orientBeam(this.refractedRay, hit, outEnd);
      this.refractedRay.visible = true;
    } else {
      this.refractedRay.visible = false;
    }

    const pts: [number, number][] = [];
    for (let i = 5; i <= 60; i += 5) {
      const sr = nGlass * Math.sin((i * Math.PI) / 180);
      pts.push([i, sr >= 1 ? 90 : Number(((Math.asin(sr) * 180) / Math.PI).toFixed(1))]);
    }

    const goalMet = isTIR;
    return {
      metrics: [
        { label: 'Incident Angle i', value: `${angleDeg.toFixed(1)}°` },
        { label: 'Critical Angle c', value: `${critDeg.toFixed(1)}° (sin c = 1/n)`, accent: 'text-amber-400' },
        { label: 'Refracted Angle r', value: isTIR ? 'NONE (100% Reflected!)' : `${((Math.asin(sinR) * 180) / Math.PI).toFixed(1)}°` },
        { label: 'Optical Mode', value: isTIR ? 'TOTAL INTERNAL REFLECTION' : 'Refracting into Air', accent: isTIR ? 'text-emerald-400' : 'text-cyan-400' },
      ],
      chartTitle: 'Snell’s Law: Refracted Angle r (°) vs Incident Angle i (°)',
      chartXLabel: 'Angle i (°)',
      chartYLabel: 'Angle r (°)',
      chartSeries: [{ label: 'Angle r', color: isTIR ? '#10b981' : '#38bdf8', points: pts }],
      statusNote: isTIR
        ? 'Angle i exceeded critical angle c inside optically denser glass → 100% Total Internal Reflection locks light inside optical fibres!'
        : 'Light speeds up entering air and bends away from the normal. Increase angle i past critical angle c to trigger TIR!',
      goalMet,
      goalProgressText: goalMet
        ? 'Goal met! Achieved Total Internal Reflection (i > c) for Solara’s fiber-optic lighthouse!'
        : `Increase incident angle i past the critical angle (${critDeg.toFixed(1)}°) to trigger Total Internal Reflection.`,
    };
  }
}
