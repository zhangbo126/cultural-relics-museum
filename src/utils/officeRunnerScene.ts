import * as THREE from 'three';
import { isMobileDevice } from '@/utils/device';
import { disposeScene } from '@/utils/utils';
import {
  BASE_SPEED,
  GRAVITY,
  HIT_INVULN,
  JUMP_SPEED,
  LANE_SWITCH_TIME,
  LANE_X,
  MAX_HITS,
  MAX_SPEED,
  OBSTACLE_DEFS,
  PLAYER_RADIUS,
  SEG_LEN,
  SLIDE_DURATION,
  START_INVULN,
  TRACK_END,
  WARMUP_Z,
  isLaneOnly,
  obstaclesPerSegment,
  pickObstacleKind,
  type GamePhase,
  type ObstacleKind,
  type RunnerHudState,
} from '@/data/officeRunner';
import {
  RunnerAssets,
  createHouse,
  createObstacleModel,
  createOffice,
  createPlayer,
  createRoadSegment,
  createSkyRig,
  type PersonLimbs,
} from '@/utils/officeRunnerFactory';

export type HudHandler = (state: RunnerHudState) => void;

interface ObstacleActor {
  group: THREE.Group;
  kind: ObstacleKind;
  lane: number;
  z: number;
  hit: boolean;
}

interface SegmentActor {
  group: THREE.Group;
  z0: number;
}

const FRONT_SEGS = 6;
const BACK_SEGS = 1;

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function laneX(lane: number): number {
  return LANE_X[lane] ?? 0;
}

/**
 * 通勤跑酷场景：三车道自动向前，左右换道、上跳、下滑。
 * 程序化 Q 版角色与城市，不依赖外部模型。
 */
export default class OfficeRunnerScene {
  container: HTMLElement | null = null;
  scene: THREE.Scene | null = null;
  camera: THREE.PerspectiveCamera | null = null;
  renderer: THREE.WebGLRenderer | null = null;
  onHud: HudHandler | null = null;

  private assets: RunnerAssets | null = null;
  private world = new THREE.Group();
  private skyRig: THREE.Group | null = null;
  private player: THREE.Group | null = null;
  private house: THREE.Group | null = null;
  private office: THREE.Group | null = null;
  private segments: SegmentActor[] = [];
  private obstacles: ObstacleActor[] = [];
  private clock = new THREE.Clock();
  private raf = 0;
  private disposed = false;
  private isMobile = false;

  private phase: GamePhase = 'idle';
  private hits = 0;
  private distance = 0;
  private speed = BASE_SPEED;
  private lane = 1;
  private fromX = 0;
  private laneT = 1;
  private playerY = 0;
  private jumpVel = 0;
  private sliding = 0;
  private invuln = 0;
  private lastHitLabel = '';
  private camBlend = 0;
  private flash = 0;
  private playTime = 0;
  private look = new THREE.Vector3();
  private camIdle = new THREE.Vector3();
  private camPlay = new THREE.Vector3();
  private lastHud = '';
  private onResize: (() => void) | null = null;
  private nextSegZ = 0;
  private segIndex = 0;

  constructor(selector: string) {
    const el = document.querySelector(selector);
    if (!(el instanceof HTMLElement)) {
      throw new Error(`找不到画布容器: ${selector}`);
    }
    this.container = el;
  }

  init(): void {
    if (!this.container) return;
    this.disposed = false;
    this.isMobile = isMobileDevice();
    this.assets = new RunnerAssets();
    this.initScene();
    this.initCamera();
    this.initRenderer();
    this.initLights();
    this.buildWorld();
    this.resetRun(true);
    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    this.clock.start();
    this.resize();
    this.tick();
    this.emitHud(true);
  }

  start(): void {
    if (this.phase === 'playing') return;
    if (this.phase !== 'idle') this.resetRun(false);
    this.phase = 'playing';
    this.playTime = 0;
    this.invuln = START_INVULN;
    this.camBlend = 0;
    this.emitHud(true);
  }

  retry(): void {
    this.resetRun(false);
    this.phase = 'playing';
    this.playTime = 0;
    this.invuln = START_INVULN;
    this.camBlend = 0;
    this.emitHud(true);
  }

  swipe(dir: 'left' | 'right' | 'up' | 'down'): void {
    if (this.phase !== 'playing') return;
    if (dir === 'left') this.changeLane(-1);
    else if (dir === 'right') this.changeLane(1);
    else if (dir === 'up') this.jump();
    else this.slide();
  }

  dispose(): void {
    this.disposed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.onResize) {
      window.removeEventListener('resize', this.onResize);
      this.onResize = null;
    }
    disposeScene(this.scene);
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
    this.scene = null;
    this.camera = null;
    this.player = null;
    this.assets = null;
    this.container = null;
    this.obstacles = [];
    this.segments = [];
  }

  private initScene(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8ecfff);
    this.scene.fog = new THREE.Fog(0xb6e3ff, 42, 130);
    this.world = new THREE.Group();
    this.scene.add(this.world);
  }

  private initCamera(): void {
    if (!this.container) return;
    const { offsetWidth, offsetHeight } = this.container;
    const fov = this.isMobile ? 58 : 50;
    this.camera = new THREE.PerspectiveCamera(
      fov,
      Math.max(offsetWidth / Math.max(offsetHeight, 1), 0.5),
      0.1,
      180
    );
    this.camera.position.set(5.2, 3.5, -5.4);
  }

  private initRenderer(): void {
    if (!this.container) return;
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isMobile,
        alpha: false,
        powerPreference: this.isMobile ? 'low-power' : 'high-performance',
        failIfMajorPerformanceCaveat: false,
      });
    } catch (err) {
      console.error(err);
      this.renderer = null;
      return;
    }
    this.renderer.setClearColor(0x8ecfff, 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const { offsetWidth, offsetHeight } = this.container;
    this.renderer.setSize(offsetWidth, offsetHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);
  }

  private initLights(): void {
    if (!this.scene) return;
    const hemi = new THREE.HemisphereLight(0xfff1d6, 0x7dd3fc, 1.15);
    this.scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xfff7e6, 1.45);
    dir.position.set(12, 22, 8);
    this.scene.add(dir);
    const fill = new THREE.DirectionalLight(0xbfdbfe, 0.35);
    fill.position.set(-10, 8, -6);
    this.scene.add(fill);
  }

  private buildWorld(): void {
    if (!this.scene || !this.assets) return;
    this.skyRig = createSkyRig(this.assets);
    this.scene.add(this.skyRig);
    this.house = createHouse(this.assets);
    this.house.position.set(-6.2, 0, -4);
    this.house.rotation.y = Math.PI / 8;
    this.world.add(this.house);
    this.office = createOffice(this.assets);
    this.office.position.set(0, 0, TRACK_END + 6);
    this.world.add(this.office);
    this.player = createPlayer(this.assets);
    this.world.add(this.player);
  }

  private resetRun(keepIdle: boolean): void {
    this.hits = 0;
    this.distance = 0;
    this.speed = BASE_SPEED;
    this.lane = 1;
    this.fromX = 0;
    this.laneT = 1;
    this.playerY = 0;
    this.jumpVel = 0;
    this.sliding = 0;
    this.invuln = 0;
    this.lastHitLabel = '';
    this.flash = 0;
    this.playTime = 0;
    this.camBlend = keepIdle ? 0 : 1;
    this.phase = 'idle';
    this.clearObstacles();
    this.rebuildSegments();
    this.syncPlayer(0);
  }

  private clearObstacles(): void {
    this.obstacles.forEach((o) => o.group.removeFromParent());
    this.obstacles = [];
  }

  private rebuildSegments(): void {
    this.segments.forEach((s) => s.group.removeFromParent());
    this.segments = [];
    this.segIndex = 0;
    this.nextSegZ = -SEG_LEN;
    const total = BACK_SEGS + FRONT_SEGS + 2;
    for (let i = 0; i < total; i++) {
      this.spawnSegment();
    }
  }

  private spawnSegment(): void {
    if (!this.assets) return;
    const z0 = this.nextSegZ;
    const group = createRoadSegment(this.assets, z0, this.segIndex);
    this.world.add(group);
    this.segments.push({ group, z0 });
    this.placeObstacles(z0);
    this.nextSegZ += SEG_LEN;
    this.segIndex += 1;
  }

  private placeObstacles(z0: number): void {
    if (!this.assets) return;
    const progress = THREE.MathUtils.clamp(z0 / TRACK_END, 0, 1);
    const count = obstaclesPerSegment(progress, z0);
    if (count <= 0) return;
    const assets = this.assets;
    const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
    const kinds: ObstacleKind[] = [];
    for (let i = 0; i < count; i++) {
      kinds.push(pickObstacleKind(progress));
    }
    const allLane = kinds.length === 3 && kinds.every((k) => isLaneOnly(k));
    if (allLane) kinds[2] = 'kid';

    kinds.forEach((kind, i) => {
      let lane = lanes[i] ?? 1;
      if (z0 < 90 && lane === 1) {
        lane = Math.random() < 0.5 ? 0 : 2;
      }
      const z = z0 + 5 + i * 6 + Math.random() * 2;
      if (z > TRACK_END - 8) return;
      const group = createObstacleModel(assets, kind);
      group.position.set(laneX(lane), 0, z);
      this.world.add(group);
      this.obstacles.push({ group, kind, lane, z, hit: false });
    });
  }

  private recycleWorld(): void {
    const rear = this.distance - SEG_LEN * 1.2;
    while (this.segments.length && (this.segments[0]?.z0 ?? 0) < rear) {
      const first = this.segments.shift();
      first?.group.removeFromParent();
      if (this.nextSegZ < TRACK_END + SEG_LEN) this.spawnSegment();
    }
    this.obstacles = this.obstacles.filter((o) => {
      if (o.z < this.distance - 14) {
        o.group.removeFromParent();
        return false;
      }
      return true;
    });
  }

  private changeLane(delta: number): void {
    const next = THREE.MathUtils.clamp(this.lane + delta, 0, 2);
    if (next === this.lane && this.laneT >= 1) return;
    this.fromX = this.currentLaneX();
    this.lane = next;
    this.laneT = 0;
  }

  private jump(): void {
    if (this.playerY > 0.05 || this.sliding > 0) return;
    this.jumpVel = JUMP_SPEED;
    this.playerY = 0.02;
  }

  private slide(): void {
    if (this.playerY > 0.12) return;
    this.sliding = SLIDE_DURATION;
    this.jumpVel = 0;
    this.playerY = 0;
  }

  private currentLaneX(): number {
    const t = easeInOut(THREE.MathUtils.clamp(this.laneT, 0, 1));
    return THREE.MathUtils.lerp(this.fromX, laneX(this.lane), t);
  }

  private syncPlayer(dt: number): void {
    if (!this.player) return;
    if (this.laneT < 1) {
      this.laneT = Math.min(1, this.laneT + dt / LANE_SWITCH_TIME);
    }
    if (this.sliding > 0) {
      this.sliding = Math.max(0, this.sliding - dt);
    }
    if (this.playerY > 0 || this.jumpVel > 0) {
      this.jumpVel -= GRAVITY * dt;
      this.playerY += this.jumpVel * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.jumpVel = 0;
      }
    }
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt);

    const x = this.currentLaneX();
    const crouch = this.sliding > 0;
    this.player.position.set(x, this.playerY, this.distance);
    this.player.scale.set(1, crouch ? 0.55 : 1, 1);
    this.player.visible =
      this.invuln <= 0 || Math.floor(this.invuln * 18) % 2 === 0;
    this.animatePlayer(dt, crouch);
  }

  private animatePlayer(_dt: number, crouch: boolean): void {
    if (!this.player) return;
    const limbs = this.player.userData.limbs as PersonLimbs | undefined;
    if (!limbs) return;
    const running = this.phase === 'playing';
    const t = this.clock.elapsedTime;
    if (running && this.playerY <= 0.05 && !crouch) {
      const swing = Math.sin(t * 14) * 0.85;
      limbs.armL.rotation.x = swing;
      limbs.armR.rotation.x = -swing;
      limbs.legL.rotation.x = -swing;
      limbs.legR.rotation.x = swing;
    } else if (this.playerY > 0.05) {
      limbs.armL.rotation.x = -0.7;
      limbs.armR.rotation.x = 0.7;
      limbs.legL.rotation.x = -0.35;
      limbs.legR.rotation.x = 0.2;
    } else if (crouch) {
      limbs.armL.rotation.x = 0.4;
      limbs.armR.rotation.x = 0.4;
      limbs.legL.rotation.x = 0.15;
      limbs.legR.rotation.x = 0.15;
    } else {
      const bob = Math.sin(t * 2.2) * 0.08;
      limbs.armL.rotation.x = 0.15 + bob;
      limbs.armR.rotation.x = -0.1 - bob;
      limbs.legL.rotation.x = 0;
      limbs.legR.rotation.x = 0;
    }
  }

  private checkHits(): void {
    if (this.invuln > 0 || !this.player) return;
    if (this.playTime < START_INVULN) return;
    if (this.distance < WARMUP_Z) return;
    const px = this.player.position.x;
    const pz = this.distance;
    const pTop = this.playerY + (this.sliding > 0 ? 0.75 : 1.45);
    const pBottom = this.playerY;

    for (const o of this.obstacles) {
      if (o.hit) continue;
      const def = OBSTACLE_DEFS[o.kind];
      const ox = laneX(o.lane);
      if (Math.abs(px - ox) > def.halfWidth + PLAYER_RADIUS) continue;
      if (Math.abs(pz - o.z) > def.halfDepth + 0.35) continue;

      const canJump = def.dodge === 'jump' && pBottom > def.height * 0.55;
      const canSlide = def.dodge === 'slide' && this.sliding > 0 && pTop < 1.05;
      if (canJump || canSlide) continue;

      o.hit = true;
      this.registerHit(def.label);
      break;
    }
  }

  private registerHit(label: string): void {
    this.hits += 1;
    this.lastHitLabel = label;
    this.invuln = HIT_INVULN;
    this.flash = 0.35;
    this.speed = Math.max(BASE_SPEED * 0.72, this.speed * 0.82);
    if (this.hits >= MAX_HITS) {
      this.phase = 'failed';
    }
    this.emitHud(true);
  }

  private updateCamera(dt: number): void {
    if (!this.camera || !this.player) return;
    const x = this.player.position.x;
    const y = this.playerY;
    const z = this.distance;
    this.camIdle.set(5.2, 3.5, z - 5.4);
    this.camPlay.set(x * 0.28, 5.15 + y * 0.25, z - 8.4);
    if (this.phase === 'playing' || this.phase === 'won') {
      this.camBlend = Math.min(1, this.camBlend + dt * 1.35);
    } else if (this.phase === 'idle') {
      this.camBlend = Math.max(0, this.camBlend - dt * 0.8);
    }
    const t = easeInOut(this.camBlend);
    this.camera.position.lerpVectors(this.camIdle, this.camPlay, t);
    if (this.flash > 0) {
      this.camera.position.x += Math.sin(this.flash * 70) * 0.08;
    }
    this.look.set(x * 0.45, 1.15 + y * 0.3, z + 10);
    if (this.phase === 'idle') {
      this.look.set(0.4, 1.2, z + 8);
    }
    this.camera.lookAt(this.look);
  }

  private tick = (): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (this.phase === 'playing') {
      const progress = THREE.MathUtils.clamp(this.distance / TRACK_END, 0, 1);
      this.speed = THREE.MathUtils.lerp(
        BASE_SPEED,
        MAX_SPEED,
        Math.pow(progress, 0.85)
      );
      this.distance += this.speed * dt;
      this.playTime += dt;
      this.recycleWorld();
      if (this.distance >= TRACK_END && this.phase === 'playing') {
        this.distance = TRACK_END;
        this.phase = 'won';
        this.emitHud(true);
      }
    }
    this.syncPlayer(dt);
    if (this.phase === 'playing') {
      this.checkHits();
    }
    if (this.skyRig) this.skyRig.position.z = this.distance;
    this.updateCamera(dt);
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
    this.emitHud(false);
  };

  private emitHud(force: boolean): void {
    if (!this.onHud) return;
    const progress = THREE.MathUtils.clamp(this.distance / TRACK_END, 0, 1);
    const key = `${this.phase}|${this.hits}|${Math.floor(progress * 80)}|${this.lastHitLabel}`;
    if (!force && key === this.lastHud) return;
    this.lastHud = key;
    this.onHud({
      phase: this.phase,
      hits: this.hits,
      maxHits: MAX_HITS,
      progress,
      distanceLeft: Math.max(0, TRACK_END - this.distance),
      speed: this.speed,
      lastHitLabel: this.lastHitLabel,
    });
  }

  private resize(): void {
    if (!this.container || !this.camera || !this.renderer) return;
    const { offsetWidth, offsetHeight } = this.container;
    if (offsetWidth < 2 || offsetHeight < 2) return;
    this.camera.aspect = offsetWidth / offsetHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(offsetWidth, offsetHeight);
  }
}
