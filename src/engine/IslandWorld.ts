import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DISTRICTS } from '../data/districts';
import { DistrictId } from '../types/curriculum';
import {
  createDistrictLabelSprite,
  createGlowSpriteTexture,
  createSolarPanelTexture,
} from './textures';

export interface IslandWorldCallbacks {
  onSelectDistrict: (id: DistrictId) => void;
  onProximityChange: (id: DistrictId | null) => void;
}

export function getTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  // Organic island shoreline radius (~42–48m, with harbor cove at +z)
  const coveDip = Math.exp(-Math.pow((x) / 14, 2) - Math.pow((z - 33) / 10, 2)) * 9;
  const shoreRadius =
    45 +
    Math.sin(angle * 3) * 3.5 +
    Math.cos(angle * 2 - 0.6) * 2.8 -
    coveDip;

  if (r > shoreRadius + 10) return -3.8;

  const t = Math.max(0, 1 - r / shoreRadius);
  let h = Math.pow(t, 0.72) * 4.4 - 0.6;

  // North cliff peak for Observatory & Lighthouse (0, -32)
  const cliffDist = Math.hypot(x - 0, z + 32);
  h += Math.exp(-(cliffDist * cliffDist) / 195) * 6.4;

  // Gentle rolling hill under Gridworks (+26, +14)
  const gridDist = Math.hypot(x - 26, z - 14);
  h += Math.exp(-(gridDist * gridDist) / 220) * 2.2;

  // Gentle terrace for Clinic (+22, -16) & BioDome (-24, -18)
  const clinicDist = Math.hypot(x - 22, z + 16);
  h += Math.exp(-(clinicDist * clinicDist) / 200) * 1.4;
  const bioDist = Math.hypot(x + 24, z + 18);
  h += Math.exp(-(bioDist * bioDist) / 220) * 1.1;

  // Flatten harbor bay edge smoothly
  const harborDist = Math.hypot(x - 0, z - 28);
  if (harborDist < 12) {
    const blend = Math.max(0, 1 - harborDist / 12);
    h = h * (1 - blend * 0.7) + 0.55 * (blend * 0.7);
  }

  // Smooth ocean drop outside shoreline
  if (r > shoreRadius - 4) {
    const drop = Math.min(1, (r - (shoreRadius - 4)) / 14);
    h = h * (1 - drop) + -3.8 * drop;
  }

  return h;
}

export class IslandWorldEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private callbacks: IslandWorldCallbacks;

  private rafId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;

  private oceanMesh!: THREE.Mesh;
  private oceanBaseY!: Float32Array;
  private clouds: THREE.Group[] = [];
  private windRotors: THREE.Group[] = [];
  private lighthouseBeam!: THREE.Group;
  private observatoryDome!: THREE.Group;
  private ferryBoat!: THREE.Group;
  private ecoBus!: THREE.Group;
  private centralSpireCrystal!: THREE.Mesh;
  private synergyArcs: { id: DistrictId; line: THREE.Line; pulse: THREE.Mesh; curve: THREE.QuadraticBezierCurve3 }[] = [];
  private beaconRings: Map<DistrictId, { ring: THREE.Mesh; pillar: THREE.Mesh }> = new Map();
  private hitMeshes: THREE.Object3D[] = [];

  // Avatar & movement
  private avatar!: THREE.Group;
  private avatarPos = new THREE.Vector3(0, 3.6, 8);
  private avatarHeading = 0;
  private keys = new Set<string>();
  private autoTarget: THREE.Vector3 | null = null;
  private cinematicMode = true;
  private lastProximity: DistrictId | null = null;

  // World state reactivity
  private sustainability = 0;
  private resolvedDistricts = new Set<DistrictId>();

  // Raycaster
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  constructor(container: HTMLElement, callbacks: IslandWorldCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x112a46, 0.0046);

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.5, 420);
    this.camera.position.set(42, 34, 58);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.45;
    this.controls.minPolarAngle = 0.2;
    this.controls.minDistance = 16;
    this.controls.maxDistance = 108;
    this.controls.target.set(0, 3, 0);

    this.setupLightingAndSky();
    this.buildOcean();
    this.buildTerrain();
    this.buildCentralSynergyPlaza();
    this.buildAllDistricts();
    this.buildTreesAndRocks();
    this.buildClouds();
    this.buildAvatar();

    this.bindEvents();
    this.animate();
  }

  public setCinematicMode(active: boolean) {
    this.cinematicMode = active;
    if (!active) {
      this.controls.autoRotate = false;
    }
  }

  public updateWorldProgress(sustainability: number, resolvedIds: DistrictId[]) {
    this.sustainability = sustainability;
    this.resolvedDistricts = new Set(resolvedIds);

    for (const d of DISTRICTS) {
      const b = this.beaconRings.get(d.id);
      if (!b) continue;
      const isResolved = this.resolvedDistricts.has(d.id);
      const col = new THREE.Color(isResolved ? '#34d399' : d.accentColor);
      (b.ring.material as THREE.MeshBasicMaterial).color.copy(col);
      (b.pillar.material as THREE.MeshBasicMaterial).color.copy(col);
      (b.pillar.material as THREE.MeshBasicMaterial).opacity = isResolved ? 0.34 : 0.16;
    }

    for (const arc of this.synergyArcs) {
      const active = this.resolvedDistricts.has(arc.id) || this.sustainability >= 50;
      (arc.line.material as THREE.LineBasicMaterial).opacity = active ? 0.85 : 0.18;
      arc.pulse.visible = active || this.sustainability > 10;
    }
  }

  public focusDistrict(id: DistrictId) {
    const d = DISTRICTS.find((x) => x.id === id);
    if (!d) return;
    const [dx, , dz] = d.position;
    const y = getTerrainHeight(dx, dz);

    // Move avatar toward edge of district plaza
    const approachAngle = Math.atan2(dz, dx);
    const tx = dx - Math.cos(approachAngle) * 7.5;
    const tz = dz - Math.sin(approachAngle) * 7.5;
    this.autoTarget = new THREE.Vector3(tx, getTerrainHeight(tx, tz), tz);

    // Gently pull camera toward district
    const camOffset = new THREE.Vector3(dx * 0.45 + 16, y + 18, dz * 0.45 + 22);
    this.camera.position.lerp(camOffset, 0.55);
    this.controls.target.set(dx, y + 2.5, dz);
  }

  private setupLightingAndSky() {
    // Gradient sunlit coastal sky dome
    const skyGeo = new THREE.SphereGeometry(230, 32, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x0a1e3f) },
        midColor: { value: new THREE.Color(0x1b5280) },
        bottomColor: { value: new THREE.Color(0x6dd5ed) },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        varying vec3 vPos;
        void main() {
          float h = normalize(vPos).y;
          vec3 col = mix(bottomColor, midColor, smoothstep(-0.08, 0.28, h));
          col = mix(col, topColor, smoothstep(0.25, 0.82, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Glowing golden sun
    const sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTexture('#fde68a'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sunSprite.position.set(85, 72, -95);
    sunSprite.scale.set(42, 42, 1);
    this.scene.add(sunSprite);

    // Key sunlight
    const sunLight = new THREE.DirectionalLight(0xfff5e0, 2.35);
    sunLight.position.set(55, 68, -50);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 200;
    const d = 62;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    this.scene.add(sunLight);

    // Hemisphere ambient sky/ocean bounce
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f766e, 0.95);
    this.scene.add(hemi);

    // Rim fill light for AAA crisp edges
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rim.position.set(-50, 24, 55);
    this.scene.add(rim);
  }

  private buildOcean() {
    const geo = new THREE.PlaneGeometry(360, 360, 72, 72);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    this.oceanBaseY = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      this.oceanBaseY[i] = pos.getY(i);
    }

    const mat = new THREE.MeshStandardMaterial({
      color: 0x0b6b8a,
      emissive: 0x042f4b,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.25,
      flatShading: true,
      transparent: true,
      opacity: 0.92,
    });
    this.oceanMesh = new THREE.Mesh(geo, mat);
    this.oceanMesh.position.y = -0.18;
    this.oceanMesh.receiveShadow = true;
    this.scene.add(this.oceanMesh);

    // Deep seabed below transparent ocean
    const seabed = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 360),
      new THREE.MeshBasicMaterial({ color: 0x05283d })
    );
    seabed.rotation.x = -Math.PI / 2;
    seabed.position.y = -4.2;
    this.scene.add(seabed);
  }

  private buildTerrain() {
    const geo = new THREE.PlaneGeometry(130, 130, 110, 110);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      // Check proximity to roads leading from center to districts
      let onRoad = false;
      for (const d of DISTRICTS) {
        const dx = d.position[0];
        const dz = d.position[2];
        const lenSq = dx * dx + dz * dz;
        const proj = Math.max(0, Math.min(1, (x * dx + z * dz) / lenSq));
        const px = proj * dx;
        const pz = proj * dz;
        if (Math.hypot(x - px, z - pz) < 1.9 && y > 0.5) {
          onRoad = true;
          break;
        }
      }

      if (y < -0.4) {
        col.setHex(0x164e63); // submerged shelf
      } else if (y < 0.72) {
        col.setHex(0xe7cf9b); // sunlit sandy beach
      } else if (onRoad) {
        col.setHex(0x94a3b8); // clean eco-stone walkway
      } else if (y > 5.8) {
        col.setHex(0x475569); // volcanic observatory cliff
      } else if (y > 4.2) {
        col.setHex(0x2d6a4f); // highland pine green
      } else {
        // lush island meadow with subtle organic noise
        const n = Math.sin(x * 0.23) * Math.cos(z * 0.21) * 0.04;
        col.setRGB(0.2 + n, 0.56 + n, 0.34 + n * 0.5);
      }

      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
    });
    const islandMesh = new THREE.Mesh(geo, mat);
    islandMesh.receiveShadow = true;
    islandMesh.castShadow = true;
    this.scene.add(islandMesh);
  }

  private buildCentralSynergyPlaza() {
    const y = getTerrainHeight(0, 0);
    const group = new THREE.Group();
    group.position.set(0, y, 0);

    // Circular stone plaza
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(6.8, 7.6, 0.5, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 })
    );
    pad.position.y = 0.2;
    pad.receiveShadow = true;
    group.add(pad);

    // Glowing ring inlay
    const inlay = new THREE.Mesh(
      new THREE.RingGeometry(4.4, 5.1, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    inlay.rotation.x = -Math.PI / 2;
    inlay.position.y = 0.47;
    group.add(inlay);

    // Floating holographic Synergy Crystal Spire
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.85, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x10b981,
        emissiveIntensity: 0.85,
        roughness: 0.15,
        metalness: 0.75,
      })
    );
    crystal.position.y = 4.2;
    crystal.castShadow = true;
    this.centralSpireCrystal = crystal;
    group.add(crystal);

    // Three orbital rings (Bio emerald, Chem amber, Phys cyan)
    const ringColors = [0x10b981, 0xf59e0b, 0x06b6d4];
    ringColors.forEach((c, idx) => {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(2.8 + idx * 0.45, 0.07, 12, 48),
        new THREE.MeshBasicMaterial({ color: c })
      );
      r.position.y = 4.2;
      r.rotation.set(idx * 0.9, idx * 1.1, 0.4);
      r.userData = { orbitIdx: idx };
      group.add(r);
    });

    this.scene.add(group);
  }

  private buildAllDistricts() {
    const solarTex = createSolarPanelTexture();

    for (const d of DISTRICTS) {
      const [dx, , dz] = d.position;
      const y = getTerrainHeight(dx, dz);
      const g = new THREE.Group();
      g.position.set(dx, y, dz);

      // Foundation terrace
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(8.2, 9.2, 0.8, 24),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.15 })
      );
      base.position.y = 0.25;
      base.receiveShadow = true;
      base.castShadow = true;
      g.add(base);

      // District-specific 3D architecture
      if (d.id === 'biodome') {
        this.addBioDomeArchitecture(g);
      } else if (d.id === 'clinic') {
        this.addClinicArchitecture(g);
      } else if (d.id === 'foundry') {
        this.addFoundryArchitecture(g);
      } else if (d.id === 'harbor') {
        this.addHarborArchitecture(g);
      } else if (d.id === 'gridworks') {
        this.addGridworksArchitecture(g, solarTex);
      } else if (d.id === 'observatory') {
        this.addObservatoryArchitecture(g);
      }

      // Interactive glowing ground beacon ring & vertical light pillar
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(7.9, 8.6, 36),
        new THREE.MeshBasicMaterial({
          color: d.accentColor,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.82,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.68;
      g.add(ring);

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.9, 18, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: d.accentColor,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      pillar.position.y = 9.5;
      g.add(pillar);
      this.beaconRings.set(d.id, { ring, pillar });

      // Floating readable district nameplate
      const label = createDistrictLabelSprite(
        d.name.split('&')[0].trim(),
        d.primaryDiscipline.toUpperCase() + ' • ' + d.secondaryDiscipline.toUpperCase(),
        d.accentColor
      );
      label.position.set(0, d.id === 'observatory' ? 16.5 : 12.2, 0);
      g.add(label);

      // Invisible generous raycast click sphere
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(8.8, 8.8, 14, 16),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.position.y = 6.5;
      hitMesh.userData = { districtId: d.id };
      g.add(hitMesh);
      this.hitMeshes.push(hitMesh);

      this.scene.add(g);

      // Synergy arc connecting Central Spire to this district
      const start = new THREE.Vector3(0, getTerrainHeight(0, 0) + 4.4, 0);
      const end = new THREE.Vector3(dx, y + 6.5, dz);
      const mid = start.clone().lerp(end, 0.5);
      mid.y += 9.5;
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const points = curve.getPoints(32);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
      const lineMat = new THREE.LineBasicMaterial({
        color: d.accentColor,
        transparent: true,
        opacity: 0.22,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      this.scene.add(line);

      const pulse = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 12, 12),
        new THREE.MeshBasicMaterial({ color: d.accentColor })
      );
      pulse.visible = false;
      this.scene.add(pulse);

      this.synergyArcs.push({ id: d.id, line, pulse, curve });
    }
  }

  private addBioDomeArchitecture(g: THREE.Group) {
    // Geodesic glass greenhouse
    const domeGeo = new THREE.IcosahedronGeometry(5.2, 2);
    const domeGlass = new THREE.Mesh(
      domeGeo,
      new THREE.MeshPhysicalMaterial({
        color: 0xa7f3d0,
        transparent: true,
        opacity: 0.42,
        roughness: 0.08,
        metalness: 0.1,
        transmission: 0.4,
      })
    );
    domeGlass.position.y = 2.6;
    g.add(domeGlass);

    const domeWire = new THREE.Mesh(
      domeGeo,
      new THREE.MeshBasicMaterial({ color: 0x10b981, wireframe: true, transparent: true, opacity: 0.55 })
    );
    domeWire.position.y = 2.6;
    domeWire.scale.setScalar(1.01);
    g.add(domeWire);

    // Interior lush botanical plants & pink/emerald grow light ring
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tree = new THREE.Mesh(
        new THREE.ConeGeometry(1.1, 2.7, 7),
        new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.7 })
      );
      tree.position.set(Math.cos(a) * 2.2, 2.0, Math.sin(a) * 2.2);
      g.add(tree);
    }
    const growLight = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.12, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    growLight.rotation.x = Math.PI / 2;
    growLight.position.y = 4.6;
    g.add(growLight);

    // Side hydroponic cistern tank
    const cistern = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 3.2, 16),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3, metalness: 0.4 })
    );
    cistern.position.set(6.0, 2.1, 2.2);
    cistern.castShadow = true;
    g.add(cistern);
  }

  private addClinicArchitecture(g: THREE.Group) {
    // Sleek coastal medical pavilion
    const main = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, 4.2, 6.2),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32, metalness: 0.1 })
    );
    main.position.y = 2.6;
    main.castShadow = true;
    main.receiveShadow = true;
    g.add(main);

    // Glass atrium band
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(8.55, 1.3, 6.35),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.65 })
    );
    glass.position.y = 3.0;
    g.add(glass);

    // Upper diagnostic dome wing
    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(2.5, 2.8, 2.2, 20),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
    );
    upper.position.set(-1.5, 5.6, 0);
    upper.castShadow = true;
    g.add(upper);

    // Glowing emerald-teal medical cross
    const crossMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.65, 0.35), crossMat);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.4, 0.35), crossMat);
    c1.position.set(2.0, 6.2, 0);
    c2.position.set(2.0, 6.2, 0);
    g.add(c1, c2);
  }

  private addFoundryArchitecture(g: THREE.Group) {
    // Warm artisan bakery + modern chemistry synthesis hall
    const hall = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 3.8, 5.6),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72, metalness: 0.15 })
    );
    hall.position.set(-1.0, 2.4, 0);
    hall.castShadow = true;
    g.add(hall);

    // Twin stainless Haber reactor towers
    for (let i = 0; i < 2; i++) {
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.25, 6.8, 18),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.78 })
      );
      tower.position.set(3.8, 3.9, i === 0 ? -1.8 : 1.8);
      tower.castShadow = true;
      g.add(tower);

      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(1.25, 0.14, 10, 24),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b })
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(3.8, 5.5, i === 0 ? -1.8 : 1.8);
      g.add(collar);
    }

    // Glowing copper dome oven
    const oven = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32, metalness: 0.65 })
    );
    oven.position.set(-2.0, 4.3, 0);
    g.add(oven);
  }

  private addHarborArchitecture(g: THREE.Group) {
    // Timber pier extending southward into the bay
    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.45, 12.5),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 })
    );
    pier.position.set(0, 0.5, 8.2);
    pier.receiveShadow = true;
    g.add(pier);

    // Twin hydrogen electrolysis spheres
    for (let i = -1; i <= 1; i += 2) {
      const tank = new THREE.Mesh(
        new THREE.SphereGeometry(1.9, 20, 16),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.55 })
      );
      tank.position.set(i * 3.1, 2.6, -1.6);
      tank.castShadow = true;
      g.add(tank);

      const band = new THREE.Mesh(
        new THREE.TorusGeometry(1.94, 0.1, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      band.rotation.x = Math.PI / 2;
      band.position.set(i * 3.1, 2.6, -1.6);
      g.add(band);
    }

    // Waterworks assay lab shack
    const lab = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 3.0, 3.6),
      new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.5 })
    );
    lab.position.set(0, 2.0, 1.8);
    lab.castShadow = true;
    g.add(lab);

    // Animated harbor electric-hydrogen ferry bobbing off the pier
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.0, 5.8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    );
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 1.1, 2.8),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.3 })
    );
    cabin.position.set(0, 1.0, -0.3);
    const zincStrip = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 0.22, 4.2),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    zincStrip.position.y = -0.35;
    boat.add(hull, cabin, zincStrip);
    boat.position.set(5.4, -0.5, 11.5);
    this.ferryBoat = boat;
    g.add(boat);
  }

  private addGridworksArchitecture(g: THREE.Group, solarTex: THREE.CanvasTexture) {
    // Substation control house
    const sub = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 3.2, 4.8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.45 })
    );
    sub.position.set(-2.2, 2.1, 1.0);
    sub.castShadow = true;
    g.add(sub);

    // Glowing cyan transformer coils
    for (let i = 0; i < 3; i++) {
      const coil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.65, 2.6, 14),
        new THREE.MeshStandardMaterial({
          color: 0x0891b2,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.55,
          roughness: 0.25,
          metalness: 0.7,
        })
      );
      coil.position.set(-3.8 + i * 1.6, 4.4, 1.0);
      g.add(coil);
    }

    // Angled solar panel arrays
    for (let r = 0; r < 2; r++) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 0.14, 2.2),
        new THREE.MeshStandardMaterial({ map: solarTex, roughness: 0.2, metalness: 0.5 })
      );
      panel.position.set(3.2, 1.8, -2.5 + r * 3.0);
      panel.rotation.x = 0.42;
      panel.castShadow = true;
      g.add(panel);
    }

    // Two tall spinning coastal wind turbines
    const turbineCoords: [number, number][] = [
      [4.2, 4.5],
      [-4.8, -4.6],
    ];
    for (const [tx, tz] of turbineCoords) {
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.48, 12.5, 12),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.3 })
      );
      mast.position.set(tx, 6.8, tz);
      mast.castShadow = true;
      g.add(mast);

      const rotor = new THREE.Group();
      rotor.position.set(tx, 12.8, tz + 0.45);
      const hub = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8 })
      );
      rotor.add(hub);

      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 4.2, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25 })
        );
        const pivot = new THREE.Group();
        pivot.rotation.z = (b * Math.PI * 2) / 3;
        blade.position.y = 2.1;
        pivot.add(blade);
        rotor.add(pivot);
      }
      g.add(rotor);
      this.windRotors.push(rotor);
    }

    // Animated miniature Eco-Bus driving a circular loop
    const bus = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.9, 2.3),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.3, metalness: 0.3 })
    );
    body.position.y = 0.6;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.25, 1.9),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    roof.position.y = 1.15;
    bus.add(body, roof);
    this.ecoBus = bus;
    g.add(bus);
  }

  private addObservatoryArchitecture(g: THREE.Group) {
    // Classic coastal lighthouse tower
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 2.3, 11.5, 20),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    tower.position.set(-2.6, 6.2, 0);
    tower.castShadow = true;
    g.add(tower);

    // Cobalt stripe
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(1.82, 2.02, 2.6, 20),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 })
    );
    stripe.position.set(-2.6, 6.8, 0);
    g.add(stripe);

    // Lantern room + sweeping light beam
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.3, 1.8, 16),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    lantern.position.set(-2.6, 12.6, 0);
    g.add(lantern);

    const beamGroup = new THREE.Group();
    beamGroup.position.set(-2.6, 12.6, 0);
    const coneGeo = new THREE.ConeGeometry(4.2, 26, 20, 1, true);
    coneGeo.rotateX(Math.PI / 2);
    coneGeo.translate(0, 0, 13);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    beamGroup.add(new THREE.Mesh(coneGeo, coneMat));
    const cone2 = new THREE.Mesh(coneGeo, coneMat);
    cone2.rotation.y = Math.PI;
    beamGroup.add(cone2);
    this.lighthouseBeam = beamGroup;
    g.add(beamGroup);

    // Astronomical Observatory Dome
    const obsBase = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.8, 3.2, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
    );
    obsBase.position.set(3.2, 2.1, 1.0);
    obsBase.castShadow = true;
    g.add(obsBase);

    const domeGroup = new THREE.Group();
    domeGroup.position.set(3.2, 3.7, 1.0);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.35, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.5 })
    );
    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.58, 3.8, 12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.7 })
    );
    scope.position.set(0, 2.2, 1.8);
    scope.rotation.x = Math.PI * 0.3;
    domeGroup.add(dome, scope);
    this.observatoryDome = domeGroup;
    g.add(domeGroup);
  }

  private buildTreesAndRocks() {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8, flatShading: true });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.75, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, flatShading: true });

    // Deterministic seeded placement around Solara Isle avoiding districts & center
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 85; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 10 + rand() * 32;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      const y = getTerrainHeight(x, z);
      if (y < 1.1 || y > 5.8) continue;

      let tooClose = false;
      for (const d of DISTRICTS) {
        if (Math.hypot(x - d.position[0], z - d.position[2]) < 11.2) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const tree = new THREE.Group();
      const s = 0.75 + rand() * 0.7;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.26 * s, 1.4 * s, 6), trunkMat);
      trunk.position.y = 0.7 * s;
      trunk.castShadow = true;

      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(1.15 * s, 2.8 * s, 7),
        i % 3 === 0 ? leafMat2 : leafMat1
      );
      crown.position.y = 2.4 * s;
      crown.castShadow = true;

      tree.add(trunk, crown);
      tree.position.set(x, y - 0.1, z);
      this.scene.add(tree);
    }

    // Coastal basalt rocks along shoreline
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + rand() * 0.2;
      const dist = 38 + rand() * 8;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      const y = getTerrainHeight(x, z);
      if (y < -1.5 || y > 2.5) continue;

      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.9 + rand() * 1.4, 0),
        rockMat
      );
      rock.position.set(x, y + 0.2, z);
      rock.scale.set(1.2, 0.7, 1.0);
      rock.rotation.set(rand(), rand(), rand());
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.scene.add(rock);
    }
  }

  private buildClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      transparent: true,
      opacity: 0.84,
    });
    for (let i = 0; i < 10; i++) {
      const c = new THREE.Group();
      for (let p = 0; p < 4; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(2.6 + (p % 2) * 1.2, 10, 10), cloudMat);
        puff.position.set((p - 1.5) * 2.4, Math.sin(p) * 0.6, (p % 2) * 0.9);
        puff.scale.set(1.3, 0.65, 1.0);
        c.add(puff);
      }
      c.position.set(-80 + i * 18, 30 + (i % 3) * 6, -55 + (i % 4) * 32);
      this.scene.add(c);
      this.clouds.push(c);
    }
  }

  private buildAvatar() {
    const g = new THREE.Group();

    // Eco-Researcher stylized explorer
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.45, 0.75, 8, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.2 })
    );
    torso.position.y = 1.2;
    torso.castShadow = true;
    g.add(torso);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.7 })
    );
    head.position.y = 2.15;
    head.castShadow = true;
    g.add(head);

    // Glowing cyan visor
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.24, 0.32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    visor.position.set(0, 2.18, 0.3);
    g.add(visor);

    // Science scanner backpack
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.7, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.45 })
    );
    pack.position.set(0, 1.35, -0.45);
    g.add(pack);

    // Ground selection aura ring
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.15, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.08;
    g.add(aura);

    this.avatarPos.y = getTerrainHeight(this.avatarPos.x, this.avatarPos.z);
    g.position.copy(this.avatarPos);
    this.avatar = g;
    this.scene.add(g);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
    this.keys.add(e.key.toLowerCase());
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) {
      this.autoTarget = null;
    }
    if (e.key.toLowerCase() === 'e' && this.lastProximity) {
      this.callbacks.onSelectDistrict(this.lastProximity);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (moved > 8 || this.cinematicMode) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length > 0) {
      const districtId = hits[0].object.userData.districtId as DistrictId;
      if (districtId) {
        this.focusDistrict(districtId);
        this.callbacks.onSelectDistrict(districtId);
      }
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.cinematicMode) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove);
  }

  private updateAvatar(dt: number) {
    if (this.cinematicMode) return;

    const moveSpeed = 16;
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    const dir = new THREE.Vector3();
    if (this.keys.has('w') || this.keys.has('arrowup')) dir.add(forward);
    if (this.keys.has('s') || this.keys.has('arrowdown')) dir.sub(forward);
    if (this.keys.has('d') || this.keys.has('arrowright')) dir.add(right);
    if (this.keys.has('a') || this.keys.has('arrowleft')) dir.sub(right);

    let moving = false;
    if (dir.lengthSq() > 0.001) {
      dir.normalize();
      const nextX = this.avatarPos.x + dir.x * moveSpeed * dt;
      const nextZ = this.avatarPos.z + dir.z * moveSpeed * dt;
      if (getTerrainHeight(nextX, nextZ) > 0.15) {
        this.avatarPos.x = nextX;
        this.avatarPos.z = nextZ;
        this.avatarHeading = Math.atan2(dir.x, dir.z);
        moving = true;
        // Gently follow player with orbit target
        this.controls.target.lerp(
          new THREE.Vector3(this.avatarPos.x, this.avatarPos.y + 2, this.avatarPos.z),
          0.08
        );
      }
    } else if (this.autoTarget) {
      const toTarget = this.autoTarget.clone().sub(this.avatarPos);
      toTarget.y = 0;
      const dist = toTarget.length();
      if (dist > 0.8) {
        toTarget.normalize();
        this.avatarPos.x += toTarget.x * 20 * dt;
        this.avatarPos.z += toTarget.z * 20 * dt;
        this.avatarHeading = Math.atan2(toTarget.x, toTarget.z);
        moving = true;
      } else {
        this.autoTarget = null;
      }
    }

    const groundY = getTerrainHeight(this.avatarPos.x, this.avatarPos.z);
    this.avatarPos.y = groundY;
    this.avatar.position.set(
      this.avatarPos.x,
      groundY + (moving ? Math.abs(Math.sin(this.elapsed * 12)) * 0.22 : Math.sin(this.elapsed * 3) * 0.06),
      this.avatarPos.z
    );
    this.avatar.rotation.y = this.avatarHeading;

    // Proximity check for districts
    let nearest: DistrictId | null = null;
    let bestDist = 13.5;
    for (const d of DISTRICTS) {
      const dist = Math.hypot(this.avatarPos.x - d.position[0], this.avatarPos.z - d.position[2]);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = d.id;
      }
    }
    if (nearest !== this.lastProximity) {
      this.lastProximity = nearest;
      this.callbacks.onProximityChange(nearest);
    }
  }

  private animate = () => {
    this.rafId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    // Cinematic camera sweep before start
    if (this.cinematicMode) {
      const a = this.elapsed * 0.14;
      this.camera.position.set(Math.cos(a) * 62, 30 + Math.sin(a * 0.8) * 5, Math.sin(a) * 62);
      this.camera.lookAt(0, 3, 0);
    } else {
      this.controls.update();
      this.updateAvatar(dt);
    }

    // Animated rolling ocean waves
    const pos = this.oceanMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const wave =
        Math.sin(x * 0.08 + this.elapsed * 1.35) * 0.32 +
        Math.cos(z * 0.09 + this.elapsed * 1.1) * 0.26;
      pos.setY(i, this.oceanBaseY[i] + wave);
    }
    pos.needsUpdate = true;

    // Spin wind turbines (faster as sustainability rises)
    const windSpeed = 1.6 + (this.sustainability / 100) * 2.4;
    for (const rotor of this.windRotors) {
      rotor.rotation.z -= dt * windSpeed;
    }

    // Rotate lighthouse beam & observatory dome
    if (this.lighthouseBeam) {
      this.lighthouseBeam.rotation.y = this.elapsed * 0.85;
    }
    if (this.observatoryDome) {
      this.observatoryDome.rotation.y = Math.sin(this.elapsed * 0.3) * 1.1;
    }

    // Gently bob harbor ferry
    if (this.ferryBoat) {
      this.ferryBoat.position.y = -0.35 + Math.sin(this.elapsed * 1.8) * 0.22;
      this.ferryBoat.rotation.z = Math.sin(this.elapsed * 1.5) * 0.05;
    }

    // Drive Eco-Bus along Gridworks test ring
    if (this.ecoBus) {
      const ba = this.elapsed * 0.85;
      this.ecoBus.position.set(Math.cos(ba) * 6.5, 0.5, Math.sin(ba) * 6.5);
      this.ecoBus.rotation.y = -ba;
    }

    // Rotate central Synergy Crystal Spire & pulse arcs
    if (this.centralSpireCrystal) {
      this.centralSpireCrystal.rotation.y = this.elapsed * 0.9;
      this.centralSpireCrystal.position.y = 4.2 + Math.sin(this.elapsed * 2.2) * 0.35;
    }
    this.synergyArcs.forEach((arc, i) => {
      if (arc.pulse.visible) {
        const t = (this.elapsed * 0.32 + i * 0.17) % 1;
        arc.pulse.position.copy(arc.curve.getPoint(t));
      }
    });

    // Pulse beacon rings gently
    this.beaconRings.forEach(({ ring }, idx) => {
      const s = 1 + Math.sin(this.elapsed * 2.4 + idx.length) * 0.035;
      ring.scale.set(s, s, 1);
    });

    // Drift clouds across sky
    for (const c of this.clouds) {
      c.position.x += dt * 0.9;
      if (c.position.x > 105) c.position.x = -105;
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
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
