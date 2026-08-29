import * as THREE from 'three';
import {
  LANE_X,
  OBSTACLE_DEFS,
  ROAD_WIDTH,
  SEG_LEN,
  type ObstacleKind,
} from '@/data/officeRunner';

const SKIN = 0xffd6b0;

function makeToonGradient(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(4, 1);
    const tones = [96, 150, 210, 255];
    for (let i = 0; i < 4; i++) {
      const v = tones[i];
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

function makeAsphaltTexture(): THREE.CanvasTexture {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#4b5568';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.08})`;
      ctx.fillRect(
        Math.random() * s,
        Math.random() * s,
        1 + Math.random() * 2,
        1 + Math.random() * 2
      );
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1, SEG_LEN / 6);
  return tex;
}

function makeFacadeTexture(base: string, window: string): THREE.CanvasTexture {
  const w = 64;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const cols = 4;
    const rows = 7;
    const ww = 8;
    const hh = 10;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = Math.random() > 0.28;
        ctx.fillStyle = lit ? window : '#1e293b';
        const x = 6 + c * 14;
        const y = 8 + r * 16;
        ctx.fillRect(x, y, ww, hh);
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, 0, 4, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

function makeLabelTexture(text: string, bg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const x = 10;
    const y = 10;
    const rw = 236;
    const rh = 44;
    const r = 14;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + rw, y, x + rw, y + rh, r);
    ctx.arcTo(x + rw, y + rh, x, y + rh, r);
    ctx.arcTo(x, y + rh, x, y, r);
    ctx.arcTo(x, y, x + rw, y, r);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px "PingFang SC","Noto Sans SC",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface PersonLimbs {
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  body: THREE.Group;
}

export class RunnerAssets {
  readonly box = new THREE.BoxGeometry(1, 1, 1);
  readonly sphere = new THREE.SphereGeometry(0.5, 12, 10);
  readonly cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  readonly cone = new THREE.ConeGeometry(0.5, 1, 10);
  readonly circle = new THREE.CircleGeometry(0.5, 14);
  readonly toonGradient = makeToonGradient();
  readonly asphalt = makeAsphaltTexture();
  readonly facades: THREE.CanvasTexture[] = [
    makeFacadeTexture('#ffb4a2', '#fff3bf'),
    makeFacadeTexture('#90dbf4', '#fffbeb'),
    makeFacadeTexture('#b8e0d2', '#fef9c3'),
    makeFacadeTexture('#f4a261', '#fff7ed'),
    makeFacadeTexture('#c4b5fd', '#fce7f3'),
    makeFacadeTexture('#83c5be', '#ecfeff'),
  ];
  readonly facadeMats: THREE.MeshToonMaterial[];
  readonly roadMat: THREE.MeshToonMaterial;
  private mats = new Map<number, THREE.MeshToonMaterial>();
  private labels = new Map<string, THREE.SpriteMaterial>();

  constructor() {
    this.facadeMats = this.facades.map(
      (map) =>
        new THREE.MeshToonMaterial({
          map,
          gradientMap: this.toonGradient,
        })
    );
    this.roadMat = new THREE.MeshToonMaterial({
      color: 0x64748b,
      map: this.asphalt,
      gradientMap: this.toonGradient,
    });
  }

  mat(color: number): THREE.MeshToonMaterial {
    let m = this.mats.get(color);
    if (!m) {
      m = new THREE.MeshToonMaterial({
        color,
        gradientMap: this.toonGradient,
      });
      this.mats.set(color, m);
    }
    return m;
  }

  basic(color: number, opacity = 1): THREE.MeshBasicMaterial {
    return new THREE.MeshBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
    });
  }

  labelMat(text: string, bg: string): THREE.SpriteMaterial {
    const key = `${text}|${bg}`;
    let mat = this.labels.get(key);
    if (!mat) {
      mat = new THREE.SpriteMaterial({
        map: makeLabelTexture(text, bg),
        transparent: true,
        depthTest: false,
      });
      this.labels.set(key, mat);
    }
    return mat;
  }

  facadeMat(): THREE.MeshToonMaterial {
    const i = Math.floor(Math.random() * this.facadeMats.length);
    return this.facadeMats[i] ?? this.facadeMats[0];
  }
}

function addBox(
  parent: THREE.Object3D,
  assets: RunnerAssets,
  color: number,
  w: number,
  h: number,
  d: number,
  x: number,
  yBottom: number,
  z: number
): THREE.Mesh {
  const mesh = new THREE.Mesh(assets.box, assets.mat(color));
  mesh.scale.set(w, h, d);
  mesh.position.set(x, yBottom + h / 2, z);
  parent.add(mesh);
  return mesh;
}

function addSphere(
  parent: THREE.Object3D,
  assets: RunnerAssets,
  color: number,
  r: number,
  x: number,
  y: number,
  z: number
): THREE.Mesh {
  const mesh = new THREE.Mesh(assets.sphere, assets.mat(color));
  mesh.scale.setScalar(r * 2);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function addCyl(
  parent: THREE.Object3D,
  assets: RunnerAssets,
  color: number,
  r: number,
  h: number,
  x: number,
  yBottom: number,
  z: number
): THREE.Mesh {
  const mesh = new THREE.Mesh(assets.cyl, assets.mat(color));
  mesh.scale.set(r * 2, h, r * 2);
  mesh.position.set(x, yBottom + h / 2, z);
  parent.add(mesh);
  return mesh;
}

function addLabel(
  parent: THREE.Object3D,
  assets: RunnerAssets,
  text: string,
  bg: string,
  y = 2.15
): THREE.Sprite {
  const sprite = new THREE.Sprite(assets.labelMat(text, bg));
  sprite.scale.set(1.55, 0.38, 1);
  sprite.position.set(0, y, 0);
  parent.add(sprite);
  return sprite;
}

function addBlobShadow(parent: THREE.Object3D, assets: RunnerAssets, s = 1.1) {
  const shadow = new THREE.Mesh(assets.circle, assets.basic(0x000000, 0.22));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  shadow.scale.set(s, s, 1);
  parent.add(shadow);
}

interface PersonStyle {
  skin?: number;
  hair: number;
  shirt: number;
  pants: number;
  scale?: number;
  hunch?: number;
}

export function createQPerson(
  assets: RunnerAssets,
  style: PersonStyle
): THREE.Group {
  const root = new THREE.Group();
  const scale = style.scale ?? 1;
  const skin = style.skin ?? SKIN;
  const body = new THREE.Group();
  body.position.y = 0;
  if (style.hunch) body.rotation.x = style.hunch;
  root.add(body);

  addCyl(body, assets, style.pants, 0.2, 0.22, 0, 0.42, 0);
  addBox(body, assets, style.shirt, 0.42, 0.48, 0.28, 0, 0.62, 0);
  addSphere(body, assets, skin, 0.28, 0, 1.38, 0.02);
  addSphere(body, assets, style.hair, 0.29, 0, 1.48, -0.02);
  addSphere(body, assets, 0x1f2937, 0.045, -0.1, 1.4, 0.22);
  addSphere(body, assets, 0x1f2937, 0.045, 0.1, 1.4, 0.22);

  const makeLimb = (
    ox: number,
    oy: number,
    color: number,
    len: number,
    thick: number
  ) => {
    const g = new THREE.Group();
    g.position.set(ox, oy, 0);
    const mesh = new THREE.Mesh(assets.box, assets.mat(color));
    mesh.scale.set(thick, len, thick);
    mesh.position.y = -len / 2;
    g.add(mesh);
    body.add(g);
    return g;
  };

  const armL = makeLimb(-0.28, 1.02, style.shirt, 0.42, 0.12);
  const armR = makeLimb(0.28, 1.02, style.shirt, 0.42, 0.12);
  const legL = makeLimb(-0.12, 0.48, style.pants, 0.46, 0.14);
  const legR = makeLimb(0.12, 0.48, style.pants, 0.46, 0.14);

  root.scale.setScalar(scale);
  const limbs: PersonLimbs = { armL, armR, legL, legR, body };
  root.userData.limbs = limbs;
  return root;
}

function addPoliceHat(parent: THREE.Object3D, assets: RunnerAssets) {
  addCyl(parent, assets, 0xf8fafc, 0.3, 0.16, 0, 1.55, 0);
  addBox(parent, assets, 0x1e3a8a, 0.42, 0.05, 0.28, 0, 1.55, 0.12);
  addBox(parent, assets, 0xfacc15, 0.12, 0.06, 0.04, 0, 1.68, 0.22);
}

function addChengguanHat(parent: THREE.Object3D, assets: RunnerAssets) {
  addCyl(parent, assets, 0x1e3a5f, 0.3, 0.18, 0, 1.55, 0);
  addBox(parent, assets, 0x0f172a, 0.44, 0.05, 0.26, 0, 1.54, 0.12);
  addBox(parent, assets, 0xe2e8f0, 0.14, 0.05, 0.04, 0, 1.7, 0.2);
}

function addHelmet(
  parent: THREE.Object3D,
  assets: RunnerAssets,
  color: number
) {
  addSphere(parent, assets, color, 0.3, 0, 1.52, 0);
  addBox(parent, assets, 0x0f172a, 0.34, 0.06, 0.16, 0, 1.42, 0.2);
}

function createCar(
  assets: RunnerAssets,
  body: number,
  cabin = 0x93c5fd
): THREE.Group {
  const g = new THREE.Group();
  addBox(g, assets, body, 1.35, 0.42, 2.2, 0, 0.22, 0);
  addBox(g, assets, cabin, 1.15, 0.38, 1.1, 0, 0.62, -0.15);
  addBox(g, assets, 0xf8fafc, 1.05, 0.02, 0.08, 0, 0.44, 1.12);
  const wheels = [
    [-0.55, 0.16, 0.7],
    [0.55, 0.16, 0.7],
    [-0.55, 0.16, -0.7],
    [0.55, 0.16, -0.7],
  ] as const;
  wheels.forEach(([x, y, z]) => {
    const w = new THREE.Mesh(assets.cyl, assets.mat(0x111827));
    w.scale.set(0.28, 0.16, 0.28);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, y, z);
    g.add(w);
  });
  addBlobShadow(g, assets, 2.4);
  return g;
}

function createEBike(assets: RunnerAssets): THREE.Group {
  const g = new THREE.Group();
  addBox(g, assets, 0x111827, 0.22, 0.12, 1.55, 0, 0.28, 0);
  const addWheel = (z: number) => {
    const w = new THREE.Mesh(assets.cyl, assets.mat(0x1f2937));
    w.scale.set(0.4, 0.12, 0.4);
    w.rotation.z = Math.PI / 2;
    w.position.set(0, 0.22, z);
    g.add(w);
  };
  addWheel(0.62);
  addWheel(-0.62);
  addBox(g, assets, 0xfb923c, 0.5, 0.42, 0.42, 0, 0.55, -0.55);
  addBox(g, assets, 0x0f172a, 0.08, 0.55, 0.08, 0.12, 0.35, 0.42);
  addBox(g, assets, 0x0f172a, 0.42, 0.06, 0.08, 0, 0.88, 0.5);
  addBlobShadow(g, assets, 1.8);
  return g;
}

function createTrafficGantry(assets: RunnerAssets): THREE.Group {
  const g = new THREE.Group();
  addCyl(g, assets, 0x64748b, 0.08, 2.35, -0.85, 0, 0);
  addCyl(g, assets, 0x64748b, 0.08, 2.35, 0.85, 0, 0);
  addBox(g, assets, 0x334155, 1.9, 0.16, 0.18, 0, 2.2, 0);
  addBox(g, assets, 0x111827, 0.7, 0.55, 0.2, 0, 1.55, 0);
  addSphere(g, assets, 0xef4444, 0.1, 0, 1.72, 0.12);
  addSphere(g, assets, 0xfacc15, 0.1, 0, 1.55, 0.12);
  addSphere(g, assets, 0x22c55e, 0.1, 0, 1.38, 0.12);
  addBlobShadow(g, assets, 1.6);
  return g;
}

export function createPlayer(assets: RunnerAssets): THREE.Group {
  const g = createQPerson(assets, {
    hair: 0x1f2937,
    shirt: 0xf8fafc,
    pants: 0x1e3a8a,
  });
  addBox(g, assets, 0xb91c1c, 0.08, 0.32, 0.04, 0, 0.78, 0.16);
  addBox(g, assets, 0x92400e, 0.22, 0.18, 0.08, 0.38, 0.72, 0.12);
  addBlobShadow(g, assets, 1.15);
  g.name = 'player';
  return g;
}

export function createObstacleModel(
  assets: RunnerAssets,
  kind: ObstacleKind
): THREE.Group {
  const def = OBSTACLE_DEFS[kind];
  const root = new THREE.Group();
  root.name = kind;

  if (kind === 'police') {
    const p = createQPerson(assets, {
      hair: 0x1f2937,
      shirt: 0x1e3a8a,
      pants: 0x0f172a,
    });
    addBox(p, assets, 0xfacc15, 0.46, 0.12, 0.32, 0, 0.92, 0.02);
    addPoliceHat(p, assets);
    addBlobShadow(p, assets, 1.1);
    root.add(p);
  } else if (kind === 'chengguan') {
    const p = createQPerson(assets, {
      hair: 0x1f2937,
      shirt: 0x1e3a5f,
      pants: 0x0f172a,
    });
    addChengguanHat(p, assets);
    addBlobShadow(p, assets, 1.1);
    root.add(p);
  } else if (kind === 'kid') {
    const p = createQPerson(assets, {
      hair: 0xf59e0b,
      shirt: 0x38bdf8,
      pants: 0xf472b6,
      scale: 0.72,
    });
    addSphere(p, assets, 0xef4444, 0.12, 0.28, 1.7, 0);
    addBox(p, assets, 0x64748b, 0.02, 0.35, 0.02, 0.22, 1.35, 0);
    addBlobShadow(p, assets, 0.85);
    root.add(p);
  } else if (kind === 'elder') {
    const p = createQPerson(assets, {
      hair: 0xe5e7eb,
      shirt: 0xfde68a,
      pants: 0x78716c,
      hunch: 0.18,
    });
    addCyl(p, assets, 0x92400e, 0.035, 1.15, 0.32, 0, 0.1);
    addBlobShadow(p, assets, 1.05);
    root.add(p);
  } else if (kind === 'rider') {
    const bike = createEBike(assets);
    const p = createQPerson(assets, {
      hair: 0x1f2937,
      shirt: 0xf97316,
      pants: 0x1f2937,
      scale: 0.9,
    });
    p.position.y = 0.18;
    addHelmet(p, assets, 0xea580c);
    bike.add(p);
    root.add(bike);
  } else if (kind === 'taxi') {
    const car = createCar(assets, 0xfacc15, 0x7dd3fc);
    addBox(car, assets, 0xf8fafc, 0.42, 0.12, 0.18, 0, 1.05, 0.05);
    root.add(car);
  } else if (kind === 'vehicle') {
    const colors = [0xf8fafc, 0xfb7185, 0x38bdf8, 0x86efac];
    const c = colors[Math.floor(Math.random() * colors.length)] ?? 0xf8fafc;
    const car = createCar(assets, c);
    addCyl(car, assets, 0x64748b, 0.05, 1.4, 0.85, 0, 0.9);
    addBox(car, assets, 0x111827, 0.22, 0.5, 0.12, 0.85, 1.35, 0.9);
    addSphere(car, assets, 0xef4444, 0.07, 0.85, 1.72, 0.98);
    addSphere(car, assets, 0xfacc15, 0.07, 0.85, 1.55, 0.98);
    addSphere(car, assets, 0x22c55e, 0.07, 0.85, 1.38, 0.98);
    root.add(car);
  } else {
    root.add(createTrafficGantry(assets));
  }

  addLabel(
    root,
    assets,
    def.label,
    def.labelBg,
    kind === 'light' ? 2.55 : 2.12
  );
  root.userData.kind = kind;
  return root;
}

const BUILDING_COLORS = [
  0xffb4a2, 0x90dbf4, 0xb8e0d2, 0xf4a261, 0xc4b5fd, 0x83c5be, 0xf2cc8f,
  0xfda4af,
];

function createBuilding(assets: RunnerAssets, h: number): THREE.Group {
  const g = new THREE.Group();
  const w = 2.4 + Math.random() * 1.6;
  const d = 2.2 + Math.random() * 1.4;
  const mesh = new THREE.Mesh(assets.box, assets.facadeMat());
  mesh.scale.set(w, h, d);
  mesh.position.y = h / 2;
  g.add(mesh);
  const accent =
    BUILDING_COLORS[Math.floor(Math.random() * BUILDING_COLORS.length)] ??
    0xffb4a2;
  addBox(g, assets, accent, w + 0.08, 0.18, d + 0.08, 0, h, 0);
  return g;
}

function createTree(assets: RunnerAssets): THREE.Group {
  const g = new THREE.Group();
  addCyl(g, assets, 0x92400e, 0.1, 0.55, 0, 0, 0);
  addSphere(g, assets, 0x4ade80, 0.55, 0, 1.05, 0);
  addSphere(g, assets, 0x22c55e, 0.38, 0.28, 1.15, 0.1);
  return g;
}

function createLamp(assets: RunnerAssets): THREE.Group {
  const g = new THREE.Group();
  addCyl(g, assets, 0x64748b, 0.06, 2.1, 0, 0, 0);
  addBox(g, assets, 0x334155, 0.55, 0.08, 0.12, 0.18, 2.05, 0);
  addSphere(g, assets, 0xfef08a, 0.12, 0.38, 1.95, 0);
  return g;
}

export function createRoadSegment(
  assets: RunnerAssets,
  z0: number,
  variant: number
): THREE.Group {
  const g = new THREE.Group();
  g.position.z = z0;
  g.name = 'segment';

  const road = new THREE.Mesh(assets.box, assets.roadMat);
  road.scale.set(ROAD_WIDTH, 0.08, SEG_LEN);
  road.position.set(0, -0.04, SEG_LEN / 2);
  g.add(road);

  addBox(g, assets, 0xe7d3b0, 3.4, 0.1, SEG_LEN, -6.7, 0, SEG_LEN / 2);
  addBox(g, assets, 0xe7d3b0, 3.4, 0.1, SEG_LEN, 6.7, 0, SEG_LEN / 2);
  addBox(g, assets, 0xf8fafc, 0.16, 0.18, SEG_LEN, -4.28, 0, SEG_LEN / 2);
  addBox(g, assets, 0xf8fafc, 0.16, 0.18, SEG_LEN, 4.28, 0, SEG_LEN / 2);

  LANE_X.forEach((x, i) => {
    if (i === LANE_X.length - 1) return;
    const dashCount = 6;
    for (let d = 0; d < dashCount; d++) {
      addBox(
        g,
        assets,
        0xfde68a,
        0.1,
        0.02,
        1.4,
        (x + (LANE_X[i + 1] ?? 0)) / 2,
        0.01,
        2 + d * 4
      );
    }
  });

  if (variant % 4 === 0) {
    for (let i = -3; i <= 3; i++) {
      addBox(g, assets, 0xf8fafc, 0.7, 0.03, 0.28, i * 0.85, 0.02, 8);
    }
  }

  const side = 6.8;
  const bCount = 2 + (variant % 2);
  for (let i = 0; i < bCount; i++) {
    const h = 4.5 + ((variant + i * 3) % 7) * 1.1;
    const left = createBuilding(assets, h);
    left.position.set(-side - 1.2, 0, 4 + i * 8);
    g.add(left);
    const right = createBuilding(assets, h * 0.85 + 1.5);
    right.position.set(side + 1.2, 0, 6 + i * 8);
    g.add(right);
  }

  const treeL = createTree(assets);
  treeL.position.set(-5.2, 0, 5 + (variant % 3) * 4);
  g.add(treeL);
  const treeR = createTree(assets);
  treeR.position.set(5.2, 0, 14);
  g.add(treeR);

  const lamp = createLamp(assets);
  lamp.position.set(variant % 2 === 0 ? -4.9 : 4.9, 0, 11);
  if (variant % 2 === 1) lamp.rotation.y = Math.PI;
  g.add(lamp);

  return g;
}

export function createHouse(assets: RunnerAssets): THREE.Group {
  const g = new THREE.Group();
  addBox(g, assets, 0xfef3c7, 3.2, 2.1, 2.6, 0, 0, 0);
  const roof = new THREE.Mesh(assets.cone, assets.mat(0xef4444));
  roof.scale.set(4.2, 1.4, 3.4);
  roof.position.y = 2.75;
  g.add(roof);
  addBox(g, assets, 0xb45309, 0.7, 1.15, 0.08, 0, 0, 1.32);
  addBox(g, assets, 0x7dd3fc, 0.55, 0.5, 0.08, -0.85, 1.05, 1.32);
  addBox(g, assets, 0x7dd3fc, 0.55, 0.5, 0.08, 0.85, 1.05, 1.32);
  addLabel(g, assets, '家', '#ea580c', 3.55);
  return g;
}

export function createOffice(assets: RunnerAssets): THREE.Group {
  const g = new THREE.Group();
  const tower = new THREE.Mesh(assets.box, assets.facadeMats[1]);
  tower.scale.set(6.5, 11, 4.2);
  tower.position.y = 5.5;
  g.add(tower);
  addBox(g, assets, 0x1e3a8a, 7, 0.4, 4.6, 0, 11, 0);
  addBox(g, assets, 0x0f172a, 2.2, 2.2, 0.2, 0, 0, 2.15);
  addBox(g, assets, 0xfacc15, 0.18, 2.4, 0.18, -1.6, 0, 2.4);
  addBox(g, assets, 0xfacc15, 0.18, 2.4, 0.18, 1.6, 0, 2.4);
  addBox(g, assets, 0xfacc15, 3.4, 0.12, 0.12, 0, 2.35, 2.4);
  addLabel(g, assets, '公司 · 打卡', '#1d4ed8', 12.2);
  return g;
}

export function createSkyRig(assets: RunnerAssets): THREE.Group {
  const g = new THREE.Group();
  const sun = new THREE.Mesh(assets.sphere, assets.basic(0xffedd5));
  sun.scale.setScalar(7);
  sun.position.set(-18, 22, 40);
  g.add(sun);
  for (let i = 0; i < 10; i++) {
    const cloud = new THREE.Group();
    const c = 0xf8fafc;
    addSphere(cloud, assets, c, 1.1 + (i % 3) * 0.2, 0, 0, 0);
    addSphere(cloud, assets, c, 0.85, 1.2, 0.1, 0.2);
    addSphere(cloud, assets, c, 0.7, -1.1, 0.05, -0.1);
    cloud.position.set(
      (i % 2 === 0 ? -1 : 1) * (8 + (i % 5) * 3),
      12 + (i % 4) * 1.4,
      10 + i * 12
    );
    g.add(cloud);
  }
  return g;
}
