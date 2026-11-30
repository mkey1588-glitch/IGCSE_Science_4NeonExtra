import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Discipline, LabRuntimeContext, LabTelemetry } from '../../types/curriculum';
import { createLabGridTexture } from '../textures';

export interface ILabSimulation {
  build(scene: THREE.Scene, mode: string): void;
  update(
    dt: number,
    elapsed: number,
    params: Record<string, number>,
    mode: string,
    context?: LabRuntimeContext
  ): LabTelemetry;
}

export class LabViewportEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private sim: ILabSimulation;
  private mode: string;
  private params: Record<string, number>;
  private runtimeContext: LabRuntimeContext;
  private onTelemetry: (t: LabTelemetry) => void;

  private rafId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private lastTelemetryPush = -1;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    sim: ILabSimulation,
    mode: string,
    discipline: Discipline,
    initialParams: Record<string, number>,
    onTelemetry: (t: LabTelemetry) => void,
    initialContext: LabRuntimeContext = {}
  ) {
    this.container = container;
    this.sim = sim;
    this.mode = mode;
    this.params = { ...initialParams };
    this.runtimeContext = { ...initialContext };
    this.onTelemetry = onTelemetry;

    const w = container.clientWidth || 720;
    const h = container.clientHeight || 480;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050b18);
    this.scene.fog = new THREE.FogExp2(0x050b18, 0.022);

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 140);
    this.camera.position.set(0, 5.2, 11.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 24;
    this.controls.target.set(0, 1.5, 0);

    this.setupStudio(discipline);
    this.sim.build(this.scene, this.mode);

    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
    this.animate();
  }

  private setupStudio(discipline: Discipline) {
    const accentHex =
      discipline === 'biology' ? 0x10b981 : discipline === 'chemistry' ? 0xf59e0b : 0x06b6d4;

    // Holographic lab bench floor
    const gridTex = createLabGridTexture();
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(14, 14, 0.3, 48),
      new THREE.MeshStandardMaterial({
        map: gridTex,
        roughness: 0.55,
        metalness: 0.3,
      })
    );
    floor.position.y = -0.15;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Accent bench ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(6.8, 7.05, 64),
      new THREE.MeshBasicMaterial({ color: accentHex, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    this.scene.add(ring);

    // Three-point AAA studio lighting
    this.scene.add(new THREE.HemisphereLight(0xcbd5e1, 0x0f172a, 0.95));

    const key = new THREE.DirectionalLight(0xffffff, 1.9);
    key.position.set(7, 12, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    this.scene.add(key);

    const rim = new THREE.PointLight(accentHex, 2.0, 26);
    rim.position.set(-7, 5, -6);
    this.scene.add(rim);

    const fill = new THREE.PointLight(0x38bdf8, 1.1, 24);
    fill.position.set(7, 3, -5);
    this.scene.add(fill);
  }

  public setParams(next: Record<string, number>) {
    this.params = { ...next };
    this.lastTelemetryPush = -1; // push immediately on next frame
  }

  public setContext(next: LabRuntimeContext) {
    this.runtimeContext = { ...next };
    this.lastTelemetryPush = -1; // push immediately on next frame
  }

  private onResize = () => {
    const w = this.container.clientWidth || 720;
    const h = this.container.clientHeight || 480;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private animate = () => {
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;
    this.controls.update();

    const telemetry = this.sim.update(
      dt,
      this.elapsed,
      this.params,
      this.mode,
      this.runtimeContext
    );
    if (this.lastTelemetryPush < 0 || this.elapsed - this.lastTelemetryPush > 0.09) {
      this.lastTelemetryPush = this.elapsed;
      this.onTelemetry(telemetry);
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
