import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { Easing, Group, Tween } from '@tweenjs/tween.js';
import type { ArtifactItem } from '@/data/museumArtifacts';
import { getArtifactHotspotPool } from '@/data/museumHotspots';
import {
  createHotspotObject,
  pickHotspotContents,
  pickHotspotCount,
  sampleHotspotLocalPositions,
  setHotspotActive,
  setHotspotVisible,
  type HotspotMarker,
} from '@/utils/artifactHotspots';
import { isMobileDevice } from '@/utils/device';
import { disposeScene } from './utils';

export type ArtifactSelectHandler = (id: string) => void;

export interface HotspotSelectPayload {
  artifactId: string;
  index: number;
  title: string;
  body: string;
  /** 相对画布容器的像素坐标 */
  screenX: number;
  screenY: number;
}

export type HotspotSelectHandler = (payload: HotspotSelectPayload | null) => void;
export type HotspotScreenHandler = (screenX: number, screenY: number) => void;

export interface MuseumSceneInitOptions {
  /** 优先加载的文物 id（当前选中） */
  priorityId?: string;
}

const HDR_PATH = 'hdr/view-hdr-1.hdr';
/** 模型底部相对展台台面的悬空高度 */
const MODEL_FLOAT_Y = 0.32;
const DEFAULT_DISPLAY_HEIGHT = 0.9;
/** 选中模型自动旋转角速度（弧度/帧，约 60fps） */
const MODEL_AUTO_ROTATE_SPEED = 0.012;
/** 模型加载并发数 */
const MODEL_LOAD_CONCURRENCY = 3;
/** pointermove 拾取节流间隔（ms） */
const PICK_MOVE_THROTTLE_MS = 40;

const ROOM = { width: 22, depth: 16, height: 5.2 };
const GOLD = 0xc4a35a;
const CINNABAR = 0xb83b2e;
/** 展陈椭圆半径（略收紧，与中庭咬合） */
const LAYOUT_RX = 6.4;
const LAYOUT_RZ = 4.5;
/** 椭圆引导轨（略小于展位） */
const GUIDE_RX = 5.55;
const GUIDE_RZ = 3.9;

interface PedestalAssets {
  baseGeo: THREE.CylinderGeometry;
  plateGeo: THREE.CylinderGeometry;
  ringGeo: THREE.TorusGeometry;
  glowDiscGeo: THREE.CircleGeometry;
  hitProxyGeo: THREE.CylinderGeometry;
  baseMat: THREE.MeshStandardMaterial;
  plateMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
  hitProxyMat: THREE.MeshBasicMaterial;
}

interface ExhibitUnit {
  id: string;
  group: THREE.Group;
  model: THREE.Object3D;
  glowMats: THREE.MeshStandardMaterial[];
  glowDisc: THREE.Mesh;
  glowDiscMat: THREE.MeshBasicMaterial;
  glowLight: THREE.PointLight;
  hitProxy: THREE.Mesh;
  baseScale: number;
  floatY: number;
  phase: number;
  focusPos: THREE.Vector3;
  lookAt: THREE.Vector3;
  roamPos: THREE.Vector3;
  hotspots: HotspotMarker[];
  hotspotRoot: THREE.Group;
  modelLoaded: boolean;
}

/** 有限并发执行异步任务 */
async function runPool<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>
): Promise<void> {
  if (!items.length) return;
  let cursor = 0;
  const run = async () => {
    while (cursor < items.length) {
      const index = cursor++;
      await worker(items[index], index);
    }
  };
  const n = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: n }, () => run()));
}

/** 博物馆多文物展厅场景 */
class MuseumScene {
  container: HTMLElement | null;
  camera: THREE.PerspectiveCamera | null = null;
  renderer: THREE.WebGLRenderer | null = null;
  scene: THREE.Scene | null = null;
  controls: OrbitControls | null = null;
  renderAnimation: number | null = null;

  private onWindowResizesListener: (() => void) | null = null;
  private onPointerDownListener: ((e: PointerEvent) => void) | null = null;
  private onPointerUpListener: ((e: PointerEvent) => void) | null = null;
  private onPointerMoveListener: ((e: PointerEvent) => void) | null = null;
  private clock = new THREE.Clock();
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDown = { x: 0, y: 0 };
  private exhibits = new Map<string, ExhibitUnit>();
  private exhibitOrder: string[] = [];
  private hitProxies: THREE.Object3D[] = [];
  private selectedId: string | null = null;
  private modelAutoRotate = false;
  private cameraAnimating = false;
  private roaming = false;
  private roamAbort = false;
  /** 总览机位（顶面仅朝下可见，俯视可穿透） */
  private overviewPos = new THREE.Vector3(0, 3.35, 6.4);
  private overviewTarget = new THREE.Vector3(0, 0.9, 0);
  private hallGroup: THREE.Group | null = null;
  private centerCourtGroup: THREE.Group | null = null;
  private courtSeal: THREE.Group | null = null;
  private courtGlowMat: THREE.MeshBasicMaterial | null = null;
  private courtLight: THREE.PointLight | null = null;
  private tweenGroup = new Group();
  private envTexture: THREE.DataTexture | null = null;
  private gltfLoader: GLTFLoader | null = null;
  private dracoLoader: DRACOLoader | null = null;
  private ktx2Loader: KTX2Loader | null = null;
  private labelRenderer: CSS2DRenderer | null = null;
  private activeHotspotKey: string | null = null;
  /** 聚焦某件文物后才显示细节点位（避免总览时远处飘点） */
  private detailMode = false;
  private _projVec = new THREE.Vector3();
  private isMobile = false;
  private keyLight: THREE.DirectionalLight | null = null;
  private lastPickMoveAt = 0;
  private disposed = false;
  /** 本场景内共享的展台 geo/mat（随场景 dispose 释放） */
  private pedestalAssets: PedestalAssets | null = null;
  onArtifactSelect: ArtifactSelectHandler | null = null;
  onHotspotSelect: HotspotSelectHandler | null = null;
  onHotspotScreen: HotspotScreenHandler | null = null;

  constructor(selector: string) {
    this.container = document.querySelector(selector);
  }

  get isRoaming(): boolean {
    return this.roaming;
  }

  /** 是否处于文物聚焦/细节视角（非总览） */
  get isDetailMode(): boolean {
    return this.detailMode;
  }

  async init(
    artifacts: ArtifactItem[],
    options: MuseumSceneInitOptions = {}
  ): Promise<boolean> {
    if (!this.container) {
      throw new Error('博物馆画布容器未找到');
    }
    this.isMobile = isMobileDevice();
    this.initCamera();
    this.initRenderer();
    this.initLabelRenderer();
    this.initScene();
    await this.loadEnvironmentHDR();
    this.initHall();
    this.initLights();
    this.initGltfLoader();
    this.initPedestalAssets();
    // 先同步搭好展台 + 占位，尽快开渲染；模型后台有限并发加载
    this.buildExhibitShells(artifacts);
    this.initControls();
    this.addEventListeners();
    this.sceneAnimation();
    void this.loadExhibitModels(artifacts, options.priorityId);
    return true;
  }

  private initLabelRenderer(): void {
    if (!this.container) return;
    this.labelRenderer = new CSS2DRenderer();
    const { offsetWidth, offsetHeight } = this.container;
    this.labelRenderer.setSize(offsetWidth, offsetHeight);
    const el = this.labelRenderer.domElement;
    el.style.position = 'absolute';
    el.style.inset = '0';
    el.style.pointerEvents = 'none';
    el.style.zIndex = '5';
    this.container.style.position = 'relative';
    this.container.appendChild(el);
  }

  private initGltfLoader(): void {
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('draco/');
    this.dracoLoader.preload();

    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath('basis/');
    if (this.renderer) {
      this.ktx2Loader.detectSupport(this.renderer);
    }

    this.gltfLoader = new GLTFLoader()
      .setDRACOLoader(this.dracoLoader)
      .setKTX2Loader(this.ktx2Loader)
      .setMeshoptDecoder(MeshoptDecoder);
  }

  private initPedestalAssets(): void {
    this.pedestalAssets = {
      baseGeo: new THREE.CylinderGeometry(0.55, 0.65, 0.16, 32),
      plateGeo: new THREE.CylinderGeometry(0.42, 0.42, 0.05, 32),
      ringGeo: new THREE.TorusGeometry(0.5, 0.025, 12, 48),
      glowDiscGeo: new THREE.CircleGeometry(0.75, 40),
      hitProxyGeo: new THREE.CylinderGeometry(0.7, 0.75, 2.4, 16),
      baseMat: new THREE.MeshStandardMaterial({
        color: 0x2a241c,
        metalness: 0.35,
        roughness: 0.55,
      }),
      plateMat: new THREE.MeshStandardMaterial({
        color: 0x1a1612,
        metalness: 0.25,
        roughness: 0.4,
      }),
      ringMat: new THREE.MeshStandardMaterial({
        color: GOLD,
        metalness: 0.85,
        roughness: 0.28,
        emissive: 0x5a4418,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.95,
      }),
      hitProxyMat: new THREE.MeshBasicMaterial({ visible: false }),
    };
  }

  private initCamera(): void {
    if (!this.container) return;
    const { offsetWidth, offsetHeight } = this.container;
    this.camera = new THREE.PerspectiveCamera(
      48,
      offsetWidth / offsetHeight,
      0.1,
      120
    );
    this.camera.position.copy(this.overviewPos);
  }

  private initRenderer(): void {
    if (!this.container) return;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isMobile,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    const maxDpr = this.isMobile ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDpr));
    const { offsetWidth, offsetHeight } = this.container;
    this.renderer.setSize(offsetWidth, offsetHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.78;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);
  }

  private initScene(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0a09);
    this.scene.fog = new THREE.Fog(0x0c0a09, 16, 42);
    this.scene.environmentIntensity = 0.85;
    this.hallGroup = new THREE.Group();
    this.scene.add(this.hallGroup);
  }

  /** 加载 Poly Haven / 本地 HDR 作为环境光与反射 */
  private async loadEnvironmentHDR(): Promise<void> {
    if (!this.scene) return;
    try {
      const texture = await new HDRLoader().loadAsync(HDR_PATH);
      texture.mapping = THREE.EquirectangularReflectionMapping;
      this.envTexture = texture;
      this.scene.environment = texture;
    } catch (err) {
      console.error('HDR 环境贴图加载失败:', err);
    }
  }

  /** 展厅房间：地面、墙面、顶梁 */
  private initHall(): void {
    if (!this.hallGroup) return;
    const { width, depth, height } = ROOM;

    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1c1712,
      roughness: 0.88,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      floorMat
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.hallGroup.add(floor);

    this.buildCenterCourt();

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x221c16,
      roughness: 0.92,
      metalness: 0.06,
    });
    const wallH = height;
    const walls: Array<[number, number, number, number, number]> = [
      [0, wallH / 2, -depth / 2, width, wallH],
      [0, wallH / 2, depth / 2, width, wallH],
    ];
    walls.forEach(([x, y, z, w, h], i) => {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
      wall.position.set(x, y, z);
      if (i === 1) wall.rotation.y = Math.PI;
      wall.receiveShadow = true;
      this.hallGroup!.add(wall);
    });

    const sideWallGeo = new THREE.PlaneGeometry(depth, wallH);
    const west = new THREE.Mesh(sideWallGeo, wallMat);
    west.position.set(-width / 2, wallH / 2, 0);
    west.rotation.y = Math.PI / 2;
    west.receiveShadow = true;
    this.hallGroup.add(west);

    const east = new THREE.Mesh(sideWallGeo.clone(), wallMat);
    east.position.set(width / 2, wallH / 2, 0);
    east.rotation.y = -Math.PI / 2;
    east.receiveShadow = true;
    this.hallGroup.add(east);

    // 顶面仅渲染朝下一面：室内仰视仍有天花，俯视可穿透查看展厅
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.4, depth - 0.4),
      new THREE.MeshStandardMaterial({
        color: 0x0a0908,
        roughness: 1,
        metalness: 0,
        side: THREE.FrontSide,
      })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = height;
    ceiling.name = 'hallCeiling';
    this.hallGroup.add(ceiling);

    const pillarGeo = new THREE.CylinderGeometry(0.22, 0.28, height, 12);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x2a241c,
      metalness: 0.35,
      roughness: 0.55,
    });
    const corners: Array<[number, number]> = [
      [-width / 2 + 0.6, -depth / 2 + 0.6],
      [width / 2 - 0.6, -depth / 2 + 0.6],
      [-width / 2 + 0.6, depth / 2 - 0.6],
      [width / 2 - 0.6, depth / 2 - 0.6],
    ];
    corners.forEach(([x, z]) => {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(x, height / 2, z);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      this.hallGroup!.add(pillar);
    });
  }

  /** 圜丘中庭：椭圆引导轨 + 径向光轨 + 多层圜丘 + 印章光池 */
  private buildCenterCourt(): void {
    if (!this.hallGroup) return;

    const court = new THREE.Group();
    court.name = 'centerCourt';
    this.centerCourtGroup = court;

    // —— 椭圆引导轨（Ring 经非均匀缩放）——
    const guideOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.985, 1.0, 96),
      new THREE.MeshBasicMaterial({
        color: GOLD,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    guideOuter.rotation.x = -Math.PI / 2;
    guideOuter.position.y = 0.012;
    guideOuter.scale.set(GUIDE_RX, GUIDE_RZ, 1);
    court.add(guideOuter);

    const guideInner = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 0.972, 96),
      new THREE.MeshBasicMaterial({
        color: GOLD,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    guideInner.rotation.x = -Math.PI / 2;
    guideInner.position.y = 0.013;
    guideInner.scale.set(GUIDE_RX, GUIDE_RZ, 1);
    court.add(guideInner);

    // —— 径向光轨（从圜丘外缘伸向引导轨内侧）——
    const spokeMat = new THREE.MeshBasicMaterial({
      color: GOLD,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const spokeCount = 12;
    const spokeInner = 2.2;
    const spokeOuter = 0.88;
    for (let i = 0; i < spokeCount; i++) {
      const t = (i / spokeCount) * Math.PI * 2 - Math.PI / 2;
      const cos = Math.cos(t);
      const sin = Math.sin(t);
      const x0 = cos * spokeInner;
      const z0 = sin * spokeInner * (GUIDE_RZ / GUIDE_RX);
      const x1 = cos * GUIDE_RX * spokeOuter;
      const z1 = sin * GUIDE_RZ * spokeOuter;
      const mx = (x0 + x1) / 2;
      const mz = (z0 + z1) / 2;
      const len = Math.hypot(x1 - x0, z1 - z0);
      const spoke = new THREE.Mesh(
        new THREE.PlaneGeometry(len, 0.028),
        spokeMat
      );
      spoke.rotation.x = -Math.PI / 2;
      spoke.rotation.z = -Math.atan2(z1 - z0, x1 - x0);
      spoke.position.set(mx, 0.014, mz);
      court.add(spoke);
    }

    // —— 多层圜丘 ——
    const bronzeDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.15, 64),
      new THREE.MeshStandardMaterial({
        color: 0x2a2218,
        roughness: 0.82,
        metalness: 0.28,
      })
    );
    bronzeDisc.rotation.x = -Math.PI / 2;
    bronzeDisc.position.y = 0.008;
    bronzeDisc.receiveShadow = true;
    court.add(bronzeDisc);

    const outerGoldRing = new THREE.Mesh(
      new THREE.RingGeometry(1.85, 2.12, 64),
      new THREE.MeshStandardMaterial({
        color: GOLD,
        emissive: 0x3a2e14,
        emissiveIntensity: 0.28,
        metalness: 0.72,
        roughness: 0.38,
        side: THREE.DoubleSide,
      })
    );
    outerGoldRing.rotation.x = -Math.PI / 2;
    outerGoldRing.position.y = 0.016;
    court.add(outerGoldRing);

    const cinnabarRing = new THREE.Mesh(
      new THREE.RingGeometry(1.55, 1.68, 64),
      new THREE.MeshStandardMaterial({
        color: CINNABAR,
        emissive: 0x3a1410,
        emissiveIntensity: 0.2,
        metalness: 0.45,
        roughness: 0.5,
        side: THREE.DoubleSide,
      })
    );
    cinnabarRing.rotation.x = -Math.PI / 2;
    cinnabarRing.position.y = 0.017;
    court.add(cinnabarRing);

    const midGoldRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.32, 64),
      new THREE.MeshStandardMaterial({
        color: GOLD,
        emissive: 0x2e2410,
        emissiveIntensity: 0.18,
        metalness: 0.65,
        roughness: 0.42,
        side: THREE.DoubleSide,
      })
    );
    midGoldRing.rotation.x = -Math.PI / 2;
    midGoldRing.position.y = 0.018;
    court.add(midGoldRing);

    const innerDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1.05, 48),
      new THREE.MeshStandardMaterial({
        color: 0x1a1510,
        roughness: 0.75,
        metalness: 0.35,
      })
    );
    innerDisc.rotation.x = -Math.PI / 2;
    innerDisc.position.y = 0.015;
    innerDisc.receiveShadow = true;
    court.add(innerDisc);

    // —— 加性光池 ——
    const courtGlowMat = new THREE.MeshBasicMaterial({
      color: GOLD,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.courtGlowMat = courtGlowMat;
    const glowPool = new THREE.Mesh(
      new THREE.CircleGeometry(1.75, 48),
      courtGlowMat
    );
    glowPool.rotation.x = -Math.PI / 2;
    glowPool.position.y = 0.022;
    court.add(glowPool);

    // —— 中心印章 ——
    const seal = this.createCourtSeal();
    seal.position.y = 0.06;
    court.add(seal);
    this.courtSeal = seal;

    this.hallGroup.add(court);
  }

  /** 程序化方印（CanvasTexture「古」） */
  private createCourtSeal(): THREE.Group {
    const seal = new THREE.Group();
    seal.name = 'courtSeal';

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#6e241c';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#c4a35a';
      ctx.lineWidth = 10;
      ctx.strokeRect(18, 18, 220, 220);
      ctx.strokeStyle = '#d4b56a';
      ctx.lineWidth = 3;
      ctx.strokeRect(32, 32, 192, 192);
      ctx.fillStyle = '#e8dcc8';
      ctx.font = 'bold 140px "ZCOOL XiaoWei", "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('古', 128, 138);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.06, 0.52),
      new THREE.MeshStandardMaterial({
        color: 0x5a1e18,
        roughness: 0.55,
        metalness: 0.2,
      })
    );
    body.castShadow = !this.isMobile;
    body.receiveShadow = true;
    seal.add(body);

    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.02, 0.58),
      new THREE.MeshStandardMaterial({
        color: GOLD,
        emissive: 0x3a2e14,
        emissiveIntensity: 0.35,
        metalness: 0.8,
        roughness: 0.35,
      })
    );
    edge.position.y = -0.04;
    seal.add(edge);

    const topFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.5),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.45,
        metalness: 0.15,
        emissive: 0x2a120e,
        emissiveIntensity: 0.15,
      })
    );
    topFace.rotation.x = -Math.PI / 2;
    topFace.position.y = 0.032;
    seal.add(topFace);

    return seal;
  }

  private initLights(): void {
    if (!this.scene) return;
    this.scene.add(new THREE.AmbientLight(0xb8a890, 0.08));

    const key = new THREE.DirectionalLight(0xfff1dc, 0.45);
    key.position.set(4, 10, 6);
    key.castShadow = true;
    const mapSize = this.isMobile ? 512 : 1024;
    key.shadow.mapSize.set(mapSize, mapSize);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 40;
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 12;
    key.shadow.camera.bottom = -12;
    this.scene.add(key);
    this.keyLight = key;

    const rim = new THREE.DirectionalLight(GOLD, 0.16);
    rim.position.set(-6, 5, -4);
    this.scene.add(rim);

    // 中庭顶光：只照亮圜丘，不抬全局曝光
    const courtLight = new THREE.PointLight(GOLD, 0.55, 7.5, 2);
    courtLight.position.set(0, 3.2, 0);
    courtLight.name = 'courtLight';
    this.scene.add(courtLight);
    this.courtLight = courtLight;
  }

  private layoutPositions(count: number): THREE.Vector3[] {
    const positions: THREE.Vector3[] = [];
    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 2 - Math.PI / 2;
      positions.push(
        new THREE.Vector3(Math.cos(t) * LAYOUT_RX, 0, Math.sin(t) * LAYOUT_RZ)
      );
    }
    return positions;
  }

  private createPlaceholderModel(
    artifact: ArtifactItem,
    index: number
  ): THREE.Object3D {
    const hueShift = (index * 17) % 40;
    const colors: Record<string, number> = {
      bronze: 0x8a6a3e,
      figurine: 0xa89078,
      ceramic: 0xc4a070,
      jade: 0x5b8c7a,
      buddhist: 0xd4c4a0,
      textile: 0xd4a090,
      coin: 0xc4a35a,
      scholar: 0x5a3a4a,
      weapon: 0x7a8a9a,
    };
    const color = colors[artifact.categoryId] ?? 0x9a8060;
    const mat = new THREE.MeshStandardMaterial({
      color,
      metalness:
        artifact.categoryId === 'bronze' ||
        artifact.categoryId === 'coin' ||
        artifact.categoryId === 'weapon'
          ? 0.72
          : 0.25,
      roughness: artifact.categoryId === 'jade' ? 0.25 : 0.45,
      emissive: new THREE.Color(color).offsetHSL(0, 0, -0.35),
      emissiveIntensity: 0.15 + hueShift * 0.001,
    });

    let mesh: THREE.Mesh;
    switch (artifact.categoryId) {
      case 'bronze':
        mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.38, 0.72, 24),
          mat
        );
        break;
      case 'figurine':
        mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.45, 6, 12), mat);
        break;
      case 'ceramic':
        mesh = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), mat);
        break;
      case 'jade':
        mesh = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.1, 16, 32), mat);
        break;
      case 'buddhist':
        mesh = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.75, 5), mat);
        break;
      case 'textile':
        mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.55, 6, 12), mat);
        break;
      case 'coin':
        mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 0.06, 32),
          mat
        );
        mesh.rotation.x = Math.PI / 2;
        break;
      case 'scholar':
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.4), mat);
        break;
      case 'weapon':
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.06), mat);
        break;
      default:
        mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 0), mat);
    }
    mesh.castShadow = !this.isMobile;
    mesh.receiveShadow = true;
    mesh.name = 'artifactModel';
    mesh.userData.artifactId = artifact.id;
    mesh.userData.isPlaceholder = true;
    return mesh;
  }

  private createPedestal(artifactId: string): {
    group: THREE.Group;
    glowMats: THREE.MeshStandardMaterial[];
    glowDisc: THREE.Mesh;
    glowDiscMat: THREE.MeshBasicMaterial;
    glowLight: THREE.PointLight;
    hitProxy: THREE.Mesh;
  } {
    const assets = this.pedestalAssets;
    if (!assets) {
      throw new Error('展台资源未初始化');
    }
    const group = new THREE.Group();
    group.name = `pedestal-${artifactId}`;
    group.userData.artifactId = artifactId;

    const base = new THREE.Mesh(assets.baseGeo, assets.baseMat);
    base.position.y = 0.08;
    base.castShadow = !this.isMobile;
    base.receiveShadow = true;
    base.userData.artifactId = artifactId;
    group.add(base);

    const plate = new THREE.Mesh(assets.plateGeo, assets.plateMat);
    plate.position.y = 0.18;
    plate.receiveShadow = true;
    plate.userData.artifactId = artifactId;
    group.add(plate);

    // 环：每台独立材质，便于选中色切换
    const ringMat = assets.ringMat.clone();
    const ring = new THREE.Mesh(assets.ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    ring.userData.artifactId = artifactId;
    group.add(ring);

    const glowDiscMat = new THREE.MeshBasicMaterial({
      color: GOLD,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glowDisc = new THREE.Mesh(assets.glowDiscGeo, glowDiscMat);
    glowDisc.rotation.x = -Math.PI / 2;
    glowDisc.position.y = 0.21;
    glowDisc.userData.artifactId = artifactId;
    glowDisc.userData.isGlowDisc = true;
    group.add(glowDisc);

    const glowLight = new THREE.PointLight(GOLD, 1.1, 3.2, 2);
    glowLight.position.set(0, 1.1, 0);
    group.add(glowLight);

    const hitProxy = new THREE.Mesh(assets.hitProxyGeo, assets.hitProxyMat);
    hitProxy.position.y = 1.2;
    hitProxy.userData.artifactId = artifactId;
    hitProxy.userData.isHitProxy = true;
    group.add(hitProxy);

    return {
      group,
      glowMats: [ringMat],
      glowDisc,
      glowDiscMat,
      glowLight,
      hitProxy,
    };
  }

  /** 将模型缩放到目标高度，底部对齐本地 y=0 */
  private fitModelToDisplay(
    object: THREE.Object3D,
    targetHeight: number
  ): void {
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
    const scale = targetHeight / maxDim;
    object.scale.multiplyScalar(scale);

    object.updateMatrixWorld(true);
    box.setFromObject(object);
    const center = box.getCenter(new THREE.Vector3());
    object.position.x -= center.x;
    object.position.z -= center.z;
    object.position.y -= box.min.y;
  }

  private prepareLoadedModel(
    root: THREE.Object3D,
    artifactId: string,
    castShadow: boolean
  ): void {
    root.traverse((child) => {
      child.userData.artifactId = artifactId;
      if (child instanceof THREE.Mesh) {
        child.castShadow = castShadow;
        child.receiveShadow = true;
      }
    });
  }

  private disposeObject3D(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh ||
        obj instanceof THREE.Line ||
        obj instanceof THREE.Points
      ) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          Object.values(m).forEach((v) => {
            if (v instanceof THREE.Texture) v.dispose();
          });
          m.dispose();
        });
      }
    });
  }

  private async loadArtifactModel(
    artifact: ArtifactItem,
    index: number
  ): Promise<THREE.Object3D> {
    const root = new THREE.Group();
    root.name = 'artifactModel';
    root.userData.artifactId = artifact.id;
    const castShadow = !this.isMobile || artifact.id === this.selectedId;

    if (artifact.modelUrl && this.gltfLoader) {
      try {
        const gltf = await this.gltfLoader.loadAsync(artifact.modelUrl);
        const content = gltf.scene;
        this.prepareLoadedModel(content, artifact.id, castShadow);
        this.fitModelToDisplay(
          content,
          artifact.displayHeight ?? DEFAULT_DISPLAY_HEIGHT
        );
        root.add(content);
        return root;
      } catch (err) {
        console.error(`模型加载失败: ${artifact.modelUrl}`, err);
      }
    }

    const placeholder = this.createPlaceholderModel(artifact, index);
    this.fitModelToDisplay(placeholder, DEFAULT_DISPLAY_HEIGHT);
    root.add(placeholder);
    return root;
  }

  private clearHotspots(unit: ExhibitUnit): void {
    unit.hotspots.forEach((h) => {
      h.el.remove();
      unit.hotspotRoot.remove(h.object);
    });
    unit.hotspots = [];
  }

  private attachModelToUnit(
    unit: ExhibitUnit,
    model: THREE.Object3D,
    artifact: ArtifactItem
  ): void {
    // 卸下旧 model（含 placeholder / 旧热点）
    this.clearHotspots(unit);
    unit.group.remove(unit.model);
    this.disposeObject3D(unit.model);

    model.position.y = MODEL_FLOAT_Y;
    const pos = unit.group.position;
    model.rotation.y = Math.atan2(pos.x, pos.z) + Math.PI;
    unit.group.add(model);
    unit.model = model;

    const hotspotRoot = new THREE.Group();
    hotspotRoot.name = 'hotspotRoot';
    model.add(hotspotRoot);
    unit.hotspotRoot = hotspotRoot;
    unit.hotspots = this.buildHotspotsForModel(artifact.id, model, hotspotRoot);

    unit.group.updateMatrixWorld(true);
    const views = this.computeViewPoints(pos, model);
    unit.focusPos.copy(views.focusPos);
    unit.lookAt.copy(views.lookAt);
    unit.roamPos.copy(views.roamPos);
    unit.modelLoaded = true;
    this.syncExhibitShadows(unit);
    this.syncHotspotVisibility();
    // 若正在聚焦该展品，按真实尺寸轻推相机（避免占位体机位偏差）
    if (
      unit.id === this.selectedId &&
      this.detailMode &&
      !this.roaming &&
      !this.cameraAnimating
    ) {
      void this.animateCameraTo(unit.focusPos, unit.lookAt, 700);
    }
  }

  /** 同步创建展台与占位模型 */
  private buildExhibitShells(artifacts: ArtifactItem[]): void {
    if (!this.hallGroup) return;
    const positions = this.layoutPositions(artifacts.length);
    this.exhibitOrder = artifacts.map((a) => a.id);
    this.hitProxies = [];

    artifacts.forEach((artifact, index) => {
      const pos = positions[index];
      const unitGroup = new THREE.Group();
      unitGroup.position.copy(pos);
      unitGroup.userData.artifactId = artifact.id;

      const {
        group: pedestal,
        glowMats,
        glowDisc,
        glowDiscMat,
        glowLight,
        hitProxy,
      } = this.createPedestal(artifact.id);
      unitGroup.add(pedestal);
      this.hitProxies.push(hitProxy);

      const model = new THREE.Group();
      model.name = 'artifactModel';
      model.userData.artifactId = artifact.id;
      model.position.y = MODEL_FLOAT_Y;
      model.rotation.y = Math.atan2(pos.x, pos.z) + Math.PI;
      const placeholder = this.createPlaceholderModel(artifact, index);
      this.fitModelToDisplay(placeholder, DEFAULT_DISPLAY_HEIGHT);
      model.add(placeholder);
      unitGroup.add(model);

      this.hallGroup!.add(unitGroup);
      unitGroup.updateMatrixWorld(true);

      const hotspotRoot = new THREE.Group();
      hotspotRoot.name = 'hotspotRoot';
      model.add(hotspotRoot);

      const views = this.computeViewPoints(pos, model);

      this.exhibits.set(artifact.id, {
        id: artifact.id,
        group: unitGroup,
        model,
        glowMats,
        glowDisc,
        glowDiscMat,
        glowLight,
        hitProxy,
        baseScale: 1,
        floatY: MODEL_FLOAT_Y,
        phase: index * 0.7,
        focusPos: views.focusPos,
        lookAt: views.lookAt,
        roamPos: views.roamPos,
        hotspots: [],
        hotspotRoot,
        modelLoaded: false,
      });
    });
  }

  /** 有限并发加载真实 GLB，优先当前选中 */
  private async loadExhibitModels(
    artifacts: ArtifactItem[],
    priorityId?: string
  ): Promise<void> {
    const loadOrder = [...artifacts];
    if (priorityId) {
      loadOrder.sort((a, b) => {
        if (a.id === priorityId) return -1;
        if (b.id === priorityId) return 1;
        return 0;
      });
    }

    await runPool(loadOrder, MODEL_LOAD_CONCURRENCY, async (artifact) => {
      if (this.disposed) return;
      const unit = this.exhibits.get(artifact.id);
      if (!unit || unit.modelLoaded) return;
      const index = artifacts.findIndex((a) => a.id === artifact.id);
      const loaded = await this.loadArtifactModel(artifact, Math.max(0, index));
      if (this.disposed) {
        this.disposeObject3D(loaded);
        return;
      }
      this.attachModelToUnit(unit, loaded, artifact);
    });
  }

  private buildHotspotsForModel(
    artifactId: string,
    model: THREE.Object3D,
    hotspotRoot: THREE.Group
  ): HotspotMarker[] {
    const pool = getArtifactHotspotPool(artifactId);
    const count = pickHotspotCount(artifactId, pool.length);
    const contents = pickHotspotContents(artifactId, pool, count);
    const positions = sampleHotspotLocalPositions(
      model,
      contents.length,
      artifactId
    );
    const markers: HotspotMarker[] = [];

    contents.forEach((content, i) => {
      const localPos =
        positions[i] ?? new THREE.Vector3(0, 0.4 + i * 0.2, 0.2);
      const marker = createHotspotObject(localPos, i + 1, content, () => {
        this.selectHotspot(artifactId, i + 1);
      });
      setHotspotVisible(marker, false);
      hotspotRoot.add(marker.object);
      markers.push(marker);
    });

    return markers;
  }

  /** 选中编号热点，投影到画布并回调 UI */
  selectHotspot(artifactId: string, index: number): void {
    const unit = this.exhibits.get(artifactId);
    if (!unit) return;

    if (this.selectedId !== artifactId) {
      void this.focusArtifact(artifactId);
      this.onArtifactSelect?.(artifactId);
    }

    const marker = unit.hotspots.find((h) => h.index === index);
    if (!marker) return;

    const key = `${artifactId}:${index}`;
    if (this.activeHotspotKey === key) {
      this.clearHotspotSelection();
      return;
    }

    this.activeHotspotKey = key;
    this.exhibits.forEach((u) => {
      u.hotspots.forEach((h) => {
        setHotspotActive(h, u.id === artifactId && h.index === index);
      });
    });

    const screen = this.projectHotspotToScreen(marker);
    if (!screen) return;
    this.onHotspotSelect?.({
      artifactId,
      index,
      title: marker.title,
      body: marker.body,
      screenX: screen.x,
      screenY: screen.y,
    });
  }

  clearHotspotSelection(): void {
    this.activeHotspotKey = null;
    this.exhibits.forEach((unit) => {
      unit.hotspots.forEach((h) => setHotspotActive(h, false));
    });
    this.onHotspotSelect?.(null);
  }

  private projectHotspotToScreen(
    marker: HotspotMarker
  ): { x: number; y: number } | null {
    if (!this.camera || !this.container) return null;
    marker.object.getWorldPosition(this._projVec);
    this._projVec.project(this.camera);
    const { clientWidth, clientHeight } = this.container;
    if (clientWidth <= 0 || clientHeight <= 0) return null;
    return {
      x: (this._projVec.x * 0.5 + 0.5) * clientWidth,
      y: (-this._projVec.y * 0.5 + 0.5) * clientHeight,
    };
  }

  private syncHotspotVisibility(): void {
    this.exhibits.forEach((unit) => {
      const show =
        this.detailMode && unit.id === this.selectedId && !this.roaming;
      unit.hotspots.forEach((h) => setHotspotVisible(h, show));
    });
  }

  private hasVisibleHotspots(): boolean {
    if (!this.detailMode || this.roaming || !this.selectedId) return false;
    const unit = this.exhibits.get(this.selectedId);
    return Boolean(unit?.hotspots.some((h) => h.object.visible));
  }

  private emitActiveHotspotScreen(): void {
    if (!this.activeHotspotKey || !this.onHotspotScreen) return;
    const [artifactId, indexStr] = this.activeHotspotKey.split(':');
    const index = Number(indexStr);
    const unit = this.exhibits.get(artifactId);
    const marker = unit?.hotspots.find((h) => h.index === index);
    if (!marker) return;
    const screen = this.projectHotspotToScreen(marker);
    if (!screen) return;
    if (this._projVec.z > 1) return;
    this.onHotspotScreen(screen.x, screen.y);
  }

  /**
   * 按模型包围盒计算聚焦 / 漫游机位，保证整件文物落入视野
   */
  private computeViewPoints(
    exhibitPos: THREE.Vector3,
    model: THREE.Object3D,
    margin = 1.4
  ): { focusPos: THREE.Vector3; lookAt: THREE.Vector3; roamPos: THREE.Vector3 } {
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    if (!Number.isFinite(size.y) || size.y < 0.01) {
      const inward = new THREE.Vector3(-exhibitPos.x, 0, -exhibitPos.z)
        .normalize()
        .multiplyScalar(2.8);
      if (inward.lengthSq() < 0.01) inward.set(0, 0, 2.8);
      return {
        focusPos: exhibitPos.clone().add(inward).setY(1.6),
        lookAt: exhibitPos.clone().setY(0.9),
        roamPos: exhibitPos.clone().add(inward.multiplyScalar(0.85)).setY(1.62),
      };
    }

    const fov = ((this.camera?.fov ?? 48) * Math.PI) / 180;
    const aspect = this.camera?.aspect ?? 1.4;
    const halfH = Math.max(size.y, 0.2) * 0.5;
    const halfW = Math.max(size.x, size.z, 0.2) * 0.5;
    const distByH = halfH / Math.tan(fov / 2);
    const distByW = halfW / Math.tan(fov / 2) / Math.max(aspect, 0.5);
    const dist = Math.max(distByH, distByW) * margin;

    const inward = new THREE.Vector3(-exhibitPos.x, 0, -exhibitPos.z);
    if (inward.lengthSq() < 0.0001) {
      inward.set(0, 0, 1);
    } else {
      inward.normalize();
    }

    const lookAt = center.clone();
    const focusPos = center.clone().add(inward.clone().multiplyScalar(dist));
    focusPos.y = center.y + size.y * 0.12;

    const roamPos = center
      .clone()
      .add(inward.clone().multiplyScalar(dist * 0.88));
    roamPos.y = Math.max(1.55, center.y);

    return { focusPos, lookAt, roamPos };
  }

  private initControls(): void {
    if (!this.camera || !this.renderer) return;
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 1.2;
    this.controls.maxDistance = 22;
    // 允许更大俯视角，配合可穿透顶面从上方观察展厅
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minPolarAngle = 0.05;
    this.controls.target.copy(this.overviewTarget);
    this.controls.autoRotate = false;
    this.controls.touches.ONE = THREE.TOUCH.ROTATE;
    this.controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    this.controls.update();
    this.renderer.domElement.style.touchAction = 'none';
  }

  private addEventListeners(): void {
    this.onWindowResizesListener = this.onWindowResizes.bind(this);
    window.addEventListener('resize', this.onWindowResizesListener);

    if (!this.renderer) return;
    this.renderer.domElement.style.cursor = 'grab';

    this.onPointerDownListener = (e: PointerEvent) => {
      this.pointerDown = { x: e.clientX, y: e.clientY };
      if (this.renderer) this.renderer.domElement.style.cursor = 'grabbing';
    };
    this.onPointerUpListener = (e: PointerEvent) => {
      if (this.renderer) {
        this.renderer.domElement.style.cursor = this.pickArtifactId(e)
          ? 'pointer'
          : 'grab';
      }
      if (this.roaming || this.cameraAnimating) return;
      const dist = Math.hypot(
        e.clientX - this.pointerDown.x,
        e.clientY - this.pointerDown.y
      );
      if (dist > 6) return;
      this.handlePick(e);
    };
    this.onPointerMoveListener = (e: PointerEvent) => {
      if (this.roaming || this.cameraAnimating || !this.renderer) return;
      if (e.buttons > 0) {
        this.renderer.domElement.style.cursor = 'grabbing';
        return;
      }
      const now = performance.now();
      if (now - this.lastPickMoveAt < PICK_MOVE_THROTTLE_MS) return;
      this.lastPickMoveAt = now;
      const next = this.pickArtifactId(e) ? 'pointer' : 'grab';
      if (this.renderer.domElement.style.cursor !== next) {
        this.renderer.domElement.style.cursor = next;
      }
    };
    this.renderer.domElement.addEventListener(
      'pointerdown',
      this.onPointerDownListener
    );
    this.renderer.domElement.addEventListener(
      'pointerup',
      this.onPointerUpListener
    );
    this.renderer.domElement.addEventListener(
      'pointermove',
      this.onPointerMoveListener
    );
  }

  private pickArtifactId(e: PointerEvent): string | null {
    if (!this.container || !this.camera || !this.scene) return null;
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects(this.hitProxies, false);
    const hit = hits.find((h) => h.object.userData.artifactId);
    return hit ? (hit.object.userData.artifactId as string) : null;
  }

  private handlePick(e: PointerEvent): void {
    const id = this.pickArtifactId(e);
    if (!id) {
      this.clearHotspotSelection();
      return;
    }
    if (this.selectedId !== id) {
      this.clearHotspotSelection();
    }
    void this.focusArtifact(id);
    this.onArtifactSelect?.(id);
  }

  onWindowResizes(): void {
    if (!this.container || !this.camera || !this.renderer) return;
    const { offsetWidth, offsetHeight } = this.container;
    this.camera.aspect = offsetWidth / offsetHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(offsetWidth, offsetHeight);
    this.labelRenderer?.setSize(offsetWidth, offsetHeight);
  }

  private syncExhibitShadows(unit?: ExhibitUnit): void {
    const targets = unit ? [unit] : [...this.exhibits.values()];
    targets.forEach((u) => {
      const cast = !this.isMobile || u.id === this.selectedId;
      u.model.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        if (obj.userData.isHitProxy || obj.userData.isGlowDisc) return;
        obj.castShadow = cast;
      });
    });
  }

  private applySelectionGlow(id: string | null): void {
    this.exhibits.forEach((unit) => {
      const active = unit.id === id;
      unit.glowMats.forEach((mat) => {
        mat.emissiveIntensity = active ? 1.15 : 0.55;
        mat.color.setHex(active ? CINNABAR : GOLD);
        mat.emissive.setHex(active ? 0x5a1814 : 0x5a4418);
      });
      unit.glowDiscMat.color.setHex(active ? CINNABAR : GOLD);
      unit.glowDiscMat.opacity = active ? 0.38 : 0.22;
      unit.glowLight.color.setHex(active ? CINNABAR : GOLD);
      unit.glowLight.intensity = active ? 2.2 : 1.1;
    });
    this.selectedId = id;
    this.syncExhibitShadows();
    this.syncHotspotVisibility();
    if (this.activeHotspotKey && !this.activeHotspotKey.startsWith(`${id}:`)) {
      this.clearHotspotSelection();
    }
  }

  private animateCameraTo(
    position: THREE.Vector3,
    target: THREE.Vector3,
    duration = 1200
  ): Promise<void> {
    if (!this.camera || !this.controls) return Promise.resolve();
    this.tweenGroup.removeAll();
    this.cameraAnimating = true;
    const controls = this.controls;
    const cam = this.camera;
    const fromPos = cam.position.clone();
    const fromTarget = controls.target.clone();
    const toPos = position.clone();
    const toTarget = target.clone();
    const state = { t: 0 };

    return new Promise((resolve) => {
      new Tween(state, this.tweenGroup)
        .to({ t: 1 }, duration)
        .easing(Easing.Cubic.InOut)
        .onUpdate(() => {
          cam.position.lerpVectors(fromPos, toPos, state.t);
          controls.target.lerpVectors(fromTarget, toTarget, state.t);
          controls.update();
        })
        .onComplete(() => {
          this.cameraAnimating = false;
          resolve();
        })
        .onStop(() => {
          this.cameraAnimating = false;
          resolve();
        })
        .start();
    });
  }

  async focusArtifact(id: string, duration = 1100): Promise<void> {
    const unit = this.exhibits.get(id);
    if (!unit || !this.controls) return;
    if (this.roaming) this.stopRoaming();
    this.detailMode = true;
    this.applySelectionGlow(id);
    unit.group.updateMatrixWorld(true);
    const views = this.computeViewPoints(unit.group.position, unit.model);
    unit.focusPos.copy(views.focusPos);
    unit.lookAt.copy(views.lookAt);
    unit.roamPos.copy(views.roamPos);
    await this.animateCameraTo(unit.focusPos, unit.lookAt, duration);
  }

  async resetView(duration = 1000): Promise<void> {
    if (this.roaming) this.stopRoaming();
    if (!this.controls) return;
    this.modelAutoRotate = false;
    this.clearHotspotSelection();
    this.detailMode = false;
    this.selectedId = null;
    this.syncExhibitShadows();
    this.syncHotspotVisibility();
    await this.animateCameraTo(
      this.overviewPos.clone(),
      this.overviewTarget.clone(),
      duration
    );
  }

  async focusDetail(): Promise<void> {
    this.detailMode = true;
    if (!this.selectedId) {
      const first = this.exhibitOrder[0];
      if (first) await this.focusArtifact(first);
      return;
    }
    const unit = this.exhibits.get(this.selectedId);
    if (!unit || !this.controls) return;
    unit.group.updateMatrixWorld(true);
    const views = this.computeViewPoints(
      unit.group.position,
      unit.model,
      1.05
    );
    this.syncHotspotVisibility();
    await this.animateCameraTo(views.focusPos, views.lookAt, 900);
  }

  setAutoRotate(enabled: boolean): void {
    if (this.roaming) return;
    this.modelAutoRotate = enabled;
  }

  setSelected(id: string): void {
    this.applySelectionGlow(id);
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      window.setTimeout(resolve, ms);
    });
  }

  async startRoaming(ids?: string[]): Promise<void> {
    if (!this.camera || !this.controls) return;
    if (this.roaming) {
      this.stopRoaming();
      await this.wait(80);
    }

    const order = ids?.length ? ids : this.exhibitOrder;
    if (!order.length) return;

    this.roaming = true;
    this.roamAbort = false;
    this.modelAutoRotate = false;
    this.controls.enabled = false;
    this.clearHotspotSelection();
    this.syncHotspotVisibility();

    const start = this.camera.position.clone();
    start.y = 1.62;
    await this.animateCameraTo(
      start,
      this.controls.target.clone().setY(1.2),
      700
    );

    for (const id of order) {
      if (this.roamAbort || !this.roaming) break;
      const unit = this.exhibits.get(id);
      if (!unit) continue;

      this.applySelectionGlow(id);
      this.onArtifactSelect?.(id);
      await this.animateCameraTo(unit.roamPos, unit.lookAt, 1600);
      if (this.roamAbort || !this.roaming) break;

      await this.dwellLook(unit, 2200);
    }

    this.roaming = false;
    this.roamAbort = false;
    if (this.controls) this.controls.enabled = true;
    this.syncHotspotVisibility();
  }

  private dwellLook(unit: ExhibitUnit, duration: number): Promise<void> {
    if (!this.camera || !this.controls) return Promise.resolve();
    const cam = this.camera;
    const controls = this.controls;
    const origin = cam.position.clone();
    const look = unit.lookAt.clone();
    const side = new THREE.Vector3()
      .subVectors(origin, look)
      .cross(new THREE.Vector3(0, 1, 0))
      .normalize()
      .multiplyScalar(0.35);
    const state = { t: 0 };

    const left = origin.clone().add(side.clone().multiplyScalar(-1));
    const right = origin.clone().add(side);

    return new Promise((resolve) => {
      new Tween(state, this.tweenGroup)
        .to({ t: 1 }, duration)
        .easing(Easing.Sinusoidal.InOut)
        .onUpdate(() => {
          if (this.roamAbort) return;
          const swing = Math.sin(state.t * Math.PI * 2) * 0.5 + 0.5;
          cam.position.lerpVectors(left, right, swing);
          controls.target.copy(look);
          controls.update();
        })
        .onComplete(() => resolve())
        .onStop(() => resolve())
        .start();
    });
  }

  stopRoaming(): void {
    if (!this.roaming) return;
    this.roamAbort = true;
    this.roaming = false;
    this.tweenGroup.removeAll();
    this.cameraAnimating = false;
    if (this.controls) this.controls.enabled = true;
    this.syncHotspotVisibility();
  }

  private sceneAnimation(time?: number): void {
    if (!this.controls || !this.renderer || !this.scene || !this.camera) return;
    this.renderAnimation = requestAnimationFrame((next) =>
      this.sceneAnimation(next)
    );
    if (typeof time === 'number') {
      this.tweenGroup.update(time);
    }
    const t = this.clock.getElapsedTime();

    this.exhibits.forEach((unit) => {
      const bob = Math.sin(t * 1.4 + unit.phase) * 0.045;
      unit.model.position.y = unit.floatY + bob;
      unit.model.scale.setScalar(unit.baseScale);

      const active = unit.id === this.selectedId;
      if (this.modelAutoRotate && active) {
        unit.model.rotation.y += MODEL_AUTO_ROTATE_SPEED;
      }

      const pulse = 0.9 + Math.sin(t * 2.2 + unit.phase) * 0.25;
      unit.glowLight.intensity = (active ? 2.0 : 1.0) * pulse;
      unit.glowDiscMat.opacity =
        (active ? 0.34 : 0.18) *
        (0.85 + Math.sin(t * 2 + unit.phase) * 0.15);
    });

    // 中庭：印章缓转 + 光池慢呼吸（弱于展台脉冲）
    if (this.courtSeal) {
      this.courtSeal.rotation.y = t * 0.12;
    }
    if (this.courtGlowMat) {
      this.courtGlowMat.opacity =
        0.12 + Math.sin(t * 0.55) * 0.05;
    }
    if (this.courtLight) {
      this.courtLight.intensity =
        0.48 + Math.sin(t * 0.55) * 0.1;
    }

    if (!this.cameraAnimating && !this.roaming) {
      this.controls.update();
    }

    this.renderer.render(this.scene, this.camera);
    if (this.hasVisibleHotspots()) {
      this.labelRenderer?.render(this.scene, this.camera);
    }
    this.emitActiveHotspotScreen();
  }

  dispose(): void {
    this.disposed = true;
    this.stopRoaming();
    this.clearHotspotSelection();
    this.tweenGroup.removeAll();
    if (this.renderAnimation !== null) {
      cancelAnimationFrame(this.renderAnimation);
      this.renderAnimation = null;
    }
    if (this.onWindowResizesListener) {
      window.removeEventListener('resize', this.onWindowResizesListener);
      this.onWindowResizesListener = null;
    }
    if (this.renderer && this.onPointerDownListener) {
      this.renderer.domElement.removeEventListener(
        'pointerdown',
        this.onPointerDownListener
      );
    }
    if (this.renderer && this.onPointerUpListener) {
      this.renderer.domElement.removeEventListener(
        'pointerup',
        this.onPointerUpListener
      );
    }
    if (this.renderer && this.onPointerMoveListener) {
      this.renderer.domElement.removeEventListener(
        'pointermove',
        this.onPointerMoveListener
      );
    }
    this.controls?.dispose();
    if (this.scene) {
      this.scene.environment = null;
    }
    this.envTexture?.dispose();
    this.envTexture = null;
    this.dracoLoader?.dispose();
    this.dracoLoader = null;
    this.ktx2Loader?.dispose();
    this.ktx2Loader = null;
    this.gltfLoader = null;
    this.exhibits.forEach((unit) => {
      unit.hotspots.forEach((h) => h.el.remove());
    });
    if (this.keyLight?.shadow.map) {
      this.keyLight.shadow.map.dispose();
    }
    this.keyLight = null;
    this.courtLight = null;
    this.courtSeal = null;
    this.courtGlowMat = null;
    this.centerCourtGroup = null;
    disposeScene(this.scene);
    // ringMat 模板未挂到场景（仅 clone 使用），需单独释放
    this.pedestalAssets?.ringMat.dispose();
    this.pedestalAssets = null;
    if (this.labelRenderer) {
      this.labelRenderer.domElement.remove();
      this.labelRenderer = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
    THREE.Cache.clear();
    this.exhibits.clear();
    this.hitProxies = [];
    this.scene = null;
    this.camera = null;
    this.controls = null;
    this.hallGroup = null;
  }
}

export default MuseumScene;
