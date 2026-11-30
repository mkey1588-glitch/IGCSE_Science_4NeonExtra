import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ALL_TOPICS, DISCIPLINE_META } from '../data/curriculum';
import { SYNERGY_BRIDGES } from '../data/synergies';
import { createGlowSpriteTexture } from './textures';

export interface NexusGraphCallbacks {
  onSelectTopic: (topicId: string) => void;
  onHoverTopic: (topicId: string | null) => void;
}

export class NexusGraph3DEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private callbacks: NexusGraphCallbacks;

  private rafId = 0;
  private elapsed = 0;
  private clock = new THREE.Clock();

  private nodePositions = new Map<string, THREE.Vector3>();
  private nodeMeshes = new Map<string, THREE.Mesh>();
  private nodePickList: THREE.Object3D[] = [];
  private synergyVisuals: {
    id: string;
    line: THREE.Line;
    pulse: THREE.Mesh;
    from: THREE.Vector3;
    to: THREE.Vector3;
  }[] = [];

  private selectedRing!: THREE.Mesh;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDown = { x: 0, y: 0 };

  constructor(container: HTMLElement, callbacks: NexusGraphCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 600;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030712);

    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 200);
    this.camera.position.set(0, 14, 34);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.55;
    this.controls.minDistance = 14;
    this.controls.maxDistance = 58;

    this.scene.add(new THREE.AmbientLight(0x94a3b8, 0.9));
    const pLight = new THREE.PointLight(0xffffff, 2.2, 80);
    pLight.position.set(12, 18, 16);
    this.scene.add(pLight);

    this.buildStarfield();
    this.buildGraph();
    this.bindEvents();
    this.animate();
  }

  private buildStarfield() {
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 110;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 80;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0x64748b, size: 0.25, transparent: true, opacity: 0.7 })
    );
    this.scene.add(pts);
  }

  private buildGraph() {
    // Arrange the 3 disciplines into 3 harmonious 3D spherical constellations
    const clusterCenters: Record<string, THREE.Vector3> = {
      biology: new THREE.Vector3(-10.5, 2.0, -5.5),
      chemistry: new THREE.Vector3(10.5, 2.0, -5.5),
      physics: new THREE.Vector3(0, -1.5, 10.5),
    };

    const byDiscipline: Record<string, typeof ALL_TOPICS> = {
      biology: [],
      chemistry: [],
      physics: [],
    };
    ALL_TOPICS.forEach((t) => byDiscipline[t.discipline].push(t));

    for (const disc of ['biology', 'chemistry', 'physics'] as const) {
      const list = byDiscipline[disc];
      const center = clusterCenters[disc];
      const colorHex = DISCIPLINE_META[disc].color;
      const glowTex = createGlowSpriteTexture(colorHex);

      list.forEach((topic, idx) => {
        // Golden spiral sphere layout within each discipline cluster
        const phi = Math.acos(1 - (2 * (idx + 0.5)) / list.length);
        const theta = Math.PI * (1 + Math.sqrt(5)) * idx;
        const rad = disc === 'biology' ? 6.6 : 5.6;
        const pos = new THREE.Vector3(
          center.x + rad * Math.sin(phi) * Math.cos(theta),
          center.y + rad * Math.cos(phi) * 0.85,
          center.z + rad * Math.sin(phi) * Math.sin(theta)
        );
        this.nodePositions.set(topic.id, pos);

        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.58, 18, 16),
          new THREE.MeshStandardMaterial({
            color: colorHex,
            emissive: colorHex,
            emissiveIntensity: 0.32,
            roughness: 0.25,
            metalness: 0.35,
          })
        );
        mesh.position.copy(pos);
        mesh.userData = { topicId: topic.id };
        this.scene.add(mesh);
        this.nodeMeshes.set(topic.id, mesh);
        this.nodePickList.push(mesh);

        // Soft halo sprite
        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowTex,
            transparent: true,
            opacity: 0.4,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        glow.scale.set(2.4, 2.4, 1);
        mesh.add(glow);

        // Crisp floating code badge
        const badge = this.createNodeBadge(topic.id, colorHex);
        badge.position.set(0, 1.05, 0);
        mesh.add(badge);
      });
    }

    // Subtle intra-curriculum connections
    const drawn = new Set<string>();
    for (const t of ALL_TOPICS) {
      const from = this.nodePositions.get(t.id);
      if (!from) continue;
      for (const cid of t.connectedTopicIds) {
        const key = [t.id, cid].sort().join('-');
        if (drawn.has(key)) continue;
        drawn.add(key);
        const to = this.nodePositions.get(cid);
        if (!to) continue;
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([from, to]),
          new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.22 })
        );
        this.scene.add(line);
      }
    }

    // Prominent cross-disciplinary Synergy Bridge beams
    for (const syn of SYNERGY_BRIDGES) {
      const from = this.nodePositions.get(syn.fromTopicId);
      const to = this.nodePositions.get(syn.toTopicId);
      if (!from || !to) continue;

      const mid = from.clone().lerp(to, 0.5);
      mid.y += 1.6;
      const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(20));
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.38 })
      );
      this.scene.add(line);

      const pulse = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xe879f9 })
      );
      this.scene.add(pulse);
      this.synergyVisuals.push({ id: syn.id, line, pulse, from, to });
    }

    // Selection indicator ring
    this.selectedRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.08, 12, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    this.selectedRing.visible = false;
    this.scene.add(this.selectedRing);
  }

  private createNodeBadge(text: string, borderHex: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
    ctx.beginPath();
    ctx.roundRect(14, 12, 100, 40, 10);
    ctx.fill();
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(text, 64, 40);

    const tex = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
    );
    sprite.scale.set(2.0, 1.0, 1);
    return sprite;
  }

  public syncState(
    masteredIds: string[],
    completedLabIds: string[],
    forgedSynergyIds: string[],
    selectedTopicId: string | null
  ) {
    const mastered = new Set(masteredIds);
    const labs = new Set(completedLabIds);
    const forged = new Set(forgedSynergyIds);

    this.nodeMeshes.forEach((mesh, id) => {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mastered.has(id)) {
        mat.emissiveIntensity = 1.25;
        mesh.scale.setScalar(1.3);
      } else if (labs.has(id)) {
        mat.emissiveIntensity = 0.78;
        mesh.scale.setScalar(1.12);
      } else {
        mat.emissiveIntensity = 0.25;
        mesh.scale.setScalar(0.92);
      }
    });

    for (const s of this.synergyVisuals) {
      const isForged = forged.has(s.id);
      const lmat = s.line.material as THREE.LineBasicMaterial;
      lmat.color.setHex(isForged ? 0x34d399 : 0x8b5cf6);
      lmat.opacity = isForged ? 0.92 : 0.26;
      (s.pulse.material as THREE.MeshBasicMaterial).color.setHex(isForged ? 0x34d399 : 0xc084fc);
      s.pulse.scale.setScalar(isForged ? 1.35 : 0.75);
    }

    if (selectedTopicId && this.nodePositions.has(selectedTopicId)) {
      const p = this.nodePositions.get(selectedTopicId)!;
      this.selectedRing.position.copy(p);
      this.selectedRing.visible = true;
      this.controls.target.lerp(p, 0.35);
    } else {
      this.selectedRing.visible = false;
    }
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDown = { x: e.clientX, y: e.clientY };
    this.controls.autoRotate = false;
  };

  private onPointerUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - this.pointerDown.x, e.clientY - this.pointerDown.y) > 8) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.nodePickList, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.topicId as string;
      if (id) this.callbacks.onSelectTopic(id);
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.nodePickList, false);
    const id = hits.length > 0 ? (hits[0].object.userData.topicId as string) : null;
    this.renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
    this.callbacks.onHoverTopic(id);
  };

  private onResize = () => {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove);
  }

  private animate = () => {
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;
    this.controls.update();

    if (this.selectedRing.visible) {
      this.selectedRing.rotation.x += dt * 1.4;
      this.selectedRing.rotation.y += dt * 1.9;
    }

    this.synergyVisuals.forEach((s, i) => {
      const t = (this.elapsed * 0.42 + i * 0.13) % 1;
      const mid = s.from.clone().lerp(s.to, 0.5);
      mid.y += 1.6;
      const p1 = s.from.clone().lerp(mid, t);
      const p2 = mid.clone().lerp(s.to, t);
      s.pulse.position.copy(p1.lerp(p2, t));
    });

    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove);
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
