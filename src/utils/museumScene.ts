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
import type { AppLocale } from '@/i18n/types';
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
const MODEL_FLOAT_Y = 0.36;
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
/** 展陈椭圆半径（外扩以拉开文物间距，仍留墙距） */
const LAYOUT_RX = 8.2;
const LAYOUT_RZ = 5.8;
/** 椭圆引导轨（略小于展位） */
const GUIDE_RX = 7.15;
const GUIDE_RZ = 5.05;
/** 墙裙高度（漆面分区） */
const DADO_H = 1.18;
/** 天花洗墙光带高度 */
const COVE_Y = ROOM.height - 0.08;

/** 程序化 Canvas 贴图 */
function createCanvasTexture(
  size: number,
  paint: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) paint(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/** 深色石材地面：微噪 + 暖金椭圆暗纹 */
function createFloorTexture(size: number): THREE.CanvasTexture {
  return createCanvasTexture(size, (ctx, s) => {
    const g = ctx.createRadialGradient(
      s * 0.5,
      s * 0.5,
      s * 0.05,
      s * 0.5,
      s * 0.5,
      s * 0.72
    );
    g.addColorStop(0, '#241c14');
    g.addColorStop(0.45, '#1a1510');
    g.addColorStop(1, '#120e0b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // 细石噪点
    for (let i = 0; i < s * 18; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const a = 0.02 + Math.random() * 0.05;
      ctx.fillStyle =
        Math.random() > 0.5
          ? `rgba(196,163,90,${a})`
          : `rgba(0,0,0,${a * 1.4})`;
      ctx.fillRect(x, y, 1 + Math.random() * 1.5, 1 + Math.random() * 1.5);
    }

    // 椭圆暗纹（与圜丘/展位呼应，极弱）
    ctx.save();
    ctx.translate(s * 0.5, s * 0.5);
    ctx.scale(1, GUIDE_RZ / GUIDE_RX);
    for (let r = 0.22; r <= 0.78; r += 0.14) {
      ctx.beginPath();
      ctx.arc(0, 0, s * r * 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(196,163,90,${0.04 + (0.78 - r) * 0.03})`;
      ctx.lineWidth = s * 0.003;
      ctx.stroke();
    }
    ctx.restore();

    // 极弱木纹走向，打破纯平
    ctx.strokeStyle = 'rgba(80,64,48,0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 28; i++) {
      const y = (i / 28) * s + (Math.random() - 0.5) * 6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x < s; x += 24) {
        ctx.lineTo(x, y + Math.sin(x * 0.04 + i) * 3);
      }
      ctx.stroke();
    }
  });
}

/** 上部墙面：暖灰石膏 + 纵向微影 */
function createUpperWallTexture(size: number): THREE.CanvasTexture {
  return createCanvasTexture(size, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#1a1612');
    g.addColorStop(0.35, '#2a241c');
    g.addColorStop(1, '#262018');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    for (let i = 0; i < s * 12; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      ctx.fillStyle = `rgba(232,220,200,${0.015 + Math.random() * 0.03})`;
      ctx.fillRect(x, y, 1.2, 1.2);
    }

    // 极淡竖向裱糊感
    for (let x = 0; x < s; x += 18) {
      ctx.fillStyle = `rgba(0,0,0,${0.02 + (x % 36 === 0 ? 0.02 : 0)})`;
      ctx.fillRect(x, 0, 1, s);
    }
  }, 3, 1);
}

/** 墙面题匾文案（经典句意，适配夜馆朱金） */
const WALL_INSCRIPTIONS: Array<{
  text: string;
  source: string;
  vertical: boolean;
  wall: 'north' | 'south' | 'west' | 'east';
  /** 墙面局部 X（墙中心为 0） */
  localX: number;
  /** 匾额中心高度 */
  y: number;
  width: number;
  height: number;
}> = [
  {
    text: '鉴古知今',
    source: '以古为镜·可知兴替',
    vertical: false,
    wall: 'north',
    localX: 0,
    y: 2.85,
    width: 3.6,
    height: 1.15,
  },
  {
    text: '格物致知',
    source: '礼记·大学',
    vertical: false,
    wall: 'north',
    localX: -6.2,
    y: 2.7,
    width: 2.4,
    height: 0.9,
  },
  {
    text: '器以藏礼',
    source: '左传·成公二年',
    vertical: false,
    wall: 'north',
    localX: 6.2,
    y: 2.7,
    width: 2.4,
    height: 0.9,
  },
  {
    text: '博物君子',
    source: '通古今之变',
    vertical: false,
    wall: 'south',
    localX: 0,
    y: 2.85,
    width: 3.4,
    height: 1.1,
  },
  {
    text: '观物取象',
    source: '周易·系辞',
    vertical: true,
    wall: 'west',
    localX: -2.8,
    y: 2.75,
    width: 0.72,
    height: 2.35,
  },
  {
    text: '温故知新',
    source: '论语·为政',
    vertical: true,
    wall: 'west',
    localX: 2.8,
    y: 2.75,
    width: 0.72,
    height: 2.35,
  },
  {
    text: '切磋琢磨',
    source: '诗经·卫风',
    vertical: true,
    wall: 'east',
    localX: -2.8,
    y: 2.75,
    width: 0.72,
    height: 2.35,
  },
  {
    text: '止于至善',
    source: '礼记·大学',
    vertical: true,
    wall: 'east',
    localX: 2.8,
    y: 2.75,
    width: 0.72,
    height: 2.35,
  },
];

/** 配置 UI/题匾类贴图过滤，减轻远距与斜视锯齿 */
function configureUiTexture(
  tex: THREE.CanvasTexture,
  anisotropy = 8
): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** 用填充矩形画框线，比 strokeRect 更稳、mipmap 更干净 */
function fillRectFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  thickness: number,
  color: string
): void {
  const t = Math.max(1, Math.round(thickness));
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, t);
  ctx.fillRect(x, y + h - t, w, t);
  ctx.fillRect(x, y, t, h);
  ctx.fillRect(x + w - t, y, t, h);
}

/** 题匾贴图：漆底金文 / 竖匾（高分辨率 + 软边框，减轻锯齿） */
function createInscriptionTexture(
  text: string,
  source: string,
  vertical: boolean,
  pixelW: number,
  pixelH: number,
  anisotropy = 8
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = pixelW;
  canvas.height = pixelH;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 漆面宣纸底
    const g = ctx.createLinearGradient(0, 0, pixelW, pixelH);
    g.addColorStop(0, '#1c1610');
    g.addColorStop(0.5, '#14100c');
    g.addColorStop(1, '#1a140e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, pixelW, pixelH);

    // 细密纸纹（略减密度，避免噪点放大锯齿感）
    const speckles = Math.floor((pixelW * pixelH) / 140);
    for (let i = 0; i < speckles; i++) {
      const x = Math.random() * pixelW;
      const y = Math.random() * pixelH;
      ctx.fillStyle = `rgba(232,220,200,${0.015 + Math.random() * 0.025})`;
      ctx.fillRect(x, y, 1.2, 1.2);
    }

    // 双线金框：填充式宽线 + 半透明内晕，斜视时更顺滑
    const m = Math.max(14, Math.floor(Math.min(pixelW, pixelH) * 0.05));
    const outerT = Math.max(5, Math.round(m * 0.42));
    const innerT = Math.max(3, Math.round(m * 0.22));
    const inset = Math.max(10, Math.round(m * 0.55));

    fillRectFrame(ctx, m, m, pixelW - m * 2, pixelH - m * 2, outerT, '#c4a35a');
    ctx.globalAlpha = 0.55;
    fillRectFrame(
      ctx,
      m + 1,
      m + 1,
      pixelW - (m + 1) * 2,
      pixelH - (m + 1) * 2,
      Math.max(2, Math.round(outerT * 0.45)),
      '#e0c878'
    );
    ctx.globalAlpha = 1;
    fillRectFrame(
      ctx,
      m + inset,
      m + inset,
      pixelW - (m + inset) * 2,
      pixelH - (m + inset) * 2,
      innerT,
      '#8a7340'
    );

    // 角部朱砂点缀
    const sealR = Math.min(pixelW, pixelH) * 0.045;
    const sealX = pixelW - m - 18 - sealR;
    const sealY = pixelH - m - 18 - sealR;
    ctx.fillStyle = '#b83b2e';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    const rr = Math.max(2, sealR * 0.12);
    ctx.moveTo(sealX + rr, sealY);
    ctx.lineTo(sealX + sealR - rr, sealY);
    ctx.quadraticCurveTo(sealX + sealR, sealY, sealX + sealR, sealY + rr);
    ctx.lineTo(sealX + sealR, sealY + sealR - rr);
    ctx.quadraticCurveTo(
      sealX + sealR,
      sealY + sealR,
      sealX + sealR - rr,
      sealY + sealR
    );
    ctx.lineTo(sealX + rr, sealY + sealR);
    ctx.quadraticCurveTo(sealX, sealY + sealR, sealX, sealY + sealR - rr);
    ctx.lineTo(sealX, sealY + rr);
    ctx.quadraticCurveTo(sealX, sealY, sealX + rr, sealY);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    const fontStack = '"ZCOOL XiaoWei", "Noto Serif SC", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const drawGlyph = (
      content: string,
      x: number,
      y: number,
      font: string,
      fill: string,
      strokeW: number
    ) => {
      ctx.font = font;
      // 软边阴影，减轻文字轮廓锯齿
      ctx.save();
      ctx.shadowColor = 'rgba(196,163,90,0.45)';
      ctx.shadowBlur = Math.max(4, strokeW * 2.2);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = fill;
      ctx.fillText(content, x, y);
      ctx.restore();
      ctx.strokeStyle = 'rgba(196,163,90,0.28)';
      ctx.lineWidth = strokeW;
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.strokeText(content, x, y);
      ctx.fillStyle = fill;
      ctx.fillText(content, x, y);
    };

    if (vertical) {
      const chars = [...text];
      const top = m + 28;
      const bottom = pixelH - m - 48;
      const span = bottom - top;
      const fontSize = Math.min(
        pixelW * 0.42,
        (span / Math.max(chars.length, 1)) * 0.85
      );
      const font = `bold ${fontSize}px ${fontStack}`;
      chars.forEach((ch, i) => {
        const y = top + (span * (i + 0.5)) / chars.length;
        drawGlyph(ch, pixelW / 2, y, font, '#f0e6d0', Math.max(2, fontSize * 0.04));
      });
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#a89880';
      ctx.font = `${Math.max(16, pixelW * 0.11)}px ${fontStack}`;
      ctx.fillText(source, pixelW / 2, pixelH - m - 22);
    } else {
      const fontSize = Math.min(pixelH * 0.38, (pixelW / text.length) * 0.85);
      drawGlyph(
        text,
        pixelW / 2,
        pixelH * 0.46,
        `bold ${fontSize}px ${fontStack}`,
        '#f0e6d0',
        Math.max(2.5, fontSize * 0.035)
      );
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#a89880';
      ctx.font = `${Math.max(18, pixelH * 0.12)}px ${fontStack}`;
      ctx.fillText(source, pixelW / 2, pixelH * 0.78);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return configureUiTexture(tex, anisotropy);
}

/** 墙裙漆面：深褐朱韵 */
function createDadoTexture(size: number): THREE.CanvasTexture {
  return createCanvasTexture(size, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#1c1612');
    g.addColorStop(0.5, '#14100d');
    g.addColorStop(1, '#0f0c0a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    for (let i = 0; i < s * 10; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const cinnabar = Math.random() > 0.92;
      ctx.fillStyle = cinnabar
        ? `rgba(184,59,46,${0.03 + Math.random() * 0.04})`
        : `rgba(196,163,90,${0.02 + Math.random() * 0.03})`;
      ctx.fillRect(x, y, 1 + Math.random(), 1 + Math.random());
    }

    // 横向髹漆笔触
    ctx.strokeStyle = 'rgba(40,30,22,0.15)';
    for (let i = 0; i < 20; i++) {
      const y = (i / 20) * s;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x < s; x += 20) {
        ctx.lineTo(x, y + Math.sin(x * 0.05 + i) * 1.5);
      }
      ctx.stroke();
    }
  }, 4, 1);
}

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

/** 裁掉透明边缘，得到仅含物体的 PNG canvas */
function cropCanvasToOpaqueBounds(
  source: HTMLCanvasElement,
  padding = 8
): HTMLCanvasElement {
  const w = source.width;
  const h = source.height;
  const read = document.createElement('canvas');
  read.width = w;
  read.height = h;
  const readCtx = read.getContext('2d');
  if (!readCtx) return source;
  readCtx.drawImage(source, 0, 0);
  const { data } = readCtx.getImageData(0, 0, w, h);

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return source;

  minX = Math.max(0, minX - padding);
  minY = Math.max(0, minY - padding);
  maxX = Math.min(w - 1, maxX + padding);
  maxY = Math.min(h - 1, maxY + padding);

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  const outCtx = out.getContext('2d');
  if (!outCtx) return source;
  outCtx.drawImage(source, minX, minY, cw, ch, 0, 0, cw, ch);
  return out;
}

function downloadCanvasPng(canvas: HTMLCanvasElement, filename: string): void {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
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
  /** 天花洗墙光带（呼吸动画） */
  private coveMats: THREE.MeshStandardMaterial[] = [];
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
  private locale: AppLocale = 'zh-CN';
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

  /** 切换热点文案语言（保持既有点位与抽样结果） */
  setLocale(locale: AppLocale): void {
    if (this.locale === locale) return;
    this.locale = locale;
    this.exhibits.forEach((unit) => {
      const pool = getArtifactHotspotPool(unit.id, locale);
      const contents = pickHotspotContents(
        unit.id,
        pool,
        unit.hotspots.length
      );
      unit.hotspots.forEach((marker, i) => {
        const content = contents[i];
        if (!content) return;
        marker.title = content.title;
        marker.body = content.body;
      });
    });
    if (!this.activeHotspotKey) return;
    const [artifactId, indexStr] = this.activeHotspotKey.split(':');
    const index = Number(indexStr);
    if (!artifactId || !Number.isFinite(index)) return;
    const unit = this.exhibits.get(artifactId);
    const marker = unit?.hotspots.find((h) => h.index === index);
    if (!marker) return;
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
      baseGeo: new THREE.CylinderGeometry(0.58, 0.7, 0.2, 40),
      plateGeo: new THREE.CylinderGeometry(0.44, 0.44, 0.045, 40),
      ringGeo: new THREE.TorusGeometry(0.52, 0.022, 12, 56),
      glowDiscGeo: new THREE.CircleGeometry(0.82, 48),
      hitProxyGeo: new THREE.CylinderGeometry(0.7, 0.75, 2.4, 16),
      baseMat: new THREE.MeshStandardMaterial({
        color: 0x2e261c,
        metalness: 0.42,
        roughness: 0.48,
      }),
      plateMat: new THREE.MeshStandardMaterial({
        color: 0x1c1814,
        metalness: 0.35,
        roughness: 0.32,
      }),
      ringMat: new THREE.MeshStandardMaterial({
        color: GOLD,
        metalness: 0.88,
        roughness: 0.24,
        emissive: 0x5a4418,
        emissiveIntensity: 0.62,
        transparent: true,
        opacity: 0.96,
      }),
      hitProxyMat: new THREE.MeshBasicMaterial({ visible: false }),
    };
  }

  private initCamera(): void {
    if (!this.container) return;
    const { offsetWidth, offsetHeight } = this.container;
    // 移动端竖屏 + UI 遮挡，加大 FOV 便于整器入画
    const fov = this.isMobile ? 58 : 48;
    this.camera = new THREE.PerspectiveCamera(
      fov,
      offsetWidth / offsetHeight,
      0.1,
      120
    );
    this.camera.position.copy(this.overviewPos);
  }

  private initRenderer(): void {
    if (!this.container) return;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    const maxDpr = 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDpr));
    const { offsetWidth, offsetHeight } = this.container;
    this.renderer.setSize(offsetWidth, offsetHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.84;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);
  }

  private initScene(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0908);
    this.scene.fog = new THREE.Fog(0x0b0908, 18, 46);
    this.scene.environmentIntensity = 0.92;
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

  /** 展厅房间：分层墙面、金线线脚、洗墙光带与柱饰 */
  private initHall(): void {
    if (!this.hallGroup) return;
    const { width, depth, height } = ROOM;
    const texSize = this.isMobile ? 256 : 512;

    const floorTex = createFloorTexture(texSize);
    floorTex.repeat.set(2.2, 1.6);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.12,
    });
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      floorMat
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.hallGroup.add(floor);

    // 地面外圈细金线（展陈区边界暗示）
    const floorInlay = new THREE.Mesh(
      new THREE.RingGeometry(0.965, 1.0, 96),
      new THREE.MeshStandardMaterial({
        color: GOLD,
        emissive: 0x3a2e14,
        emissiveIntensity: 0.22,
        metalness: 0.7,
        roughness: 0.4,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    floorInlay.rotation.x = -Math.PI / 2;
    floorInlay.position.y = 0.006;
    floorInlay.scale.set(LAYOUT_RX + 0.55, LAYOUT_RZ + 0.45, 1);
    this.hallGroup.add(floorInlay);

    this.buildCenterCourt();

    const upperTex = createUpperWallTexture(texSize);
    const dadoTex = createDadoTexture(texSize);
    const upperMat = new THREE.MeshStandardMaterial({
      map: upperTex,
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.04,
    });
    const dadoMat = new THREE.MeshStandardMaterial({
      map: dadoTex,
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.1,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: GOLD,
      metalness: 0.82,
      roughness: 0.32,
      emissive: 0x3a2e14,
      emissiveIntensity: 0.28,
    });
    const coveMat = new THREE.MeshStandardMaterial({
      color: 0xf0e0b8,
      emissive: GOLD,
      emissiveIntensity: 0.85,
      metalness: 0.15,
      roughness: 0.45,
      transparent: true,
      opacity: 0.92,
    });
    this.coveMats = [coveMat];

    const wallFaces: Array<{
      w: number;
      x: number;
      z: number;
      rotY: number;
    }> = [
      { w: width, x: 0, z: -depth / 2, rotY: 0 },
      { w: width, x: 0, z: depth / 2, rotY: Math.PI },
      { w: depth, x: -width / 2, z: 0, rotY: Math.PI / 2 },
      { w: depth, x: width / 2, z: 0, rotY: -Math.PI / 2 },
    ];
    wallFaces.forEach((face) => {
      this.addWallFace(face.w, face.x, face.z, face.rotY, {
        upperMat,
        dadoMat,
        trimMat,
        coveMat,
        height,
      });
    });

    // 顶面仅渲染朝下一面：室内仰视仍有天花，俯视可穿透查看展厅
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.35, depth - 0.35),
      new THREE.MeshStandardMaterial({
        color: 0x0c0a08,
        roughness: 0.95,
        metalness: 0.02,
        side: THREE.FrontSide,
      })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = height;
    ceiling.name = 'hallCeiling';
    this.hallGroup.add(ceiling);

    // 天花内凹金框（俯视时仍可见层次）
    this.addCeilingFrame(width - 0.9, depth - 0.9, height - 0.02, trimMat);
    this.buildCornerPillars(height, trimMat);
    this.buildWallInscriptions(trimMat);
  }

  /** 四面墙题匾：经典文句金框匾额 */
  private buildWallInscriptions(trimMat: THREE.MeshStandardMaterial): void {
    if (!this.hallGroup) return;
    const { width, depth } = ROOM;
    const wallPose: Record<
      'north' | 'south' | 'west' | 'east',
      { x: number; z: number; rotY: number }
    > = {
      north: { x: 0, z: -depth / 2, rotY: 0 },
      south: { x: 0, z: depth / 2, rotY: Math.PI },
      west: { x: -width / 2, z: 0, rotY: Math.PI / 2 },
      east: { x: width / 2, z: 0, rotY: -Math.PI / 2 },
    };

    // 手机端保留南北主匾 + 东西各一竖匾
    const list = this.isMobile
      ? WALL_INSCRIPTIONS.filter(
          (item) =>
            item.localX === 0 ||
            (item.wall === 'west' && item.localX < 0) ||
            (item.wall === 'east' && item.localX < 0)
        )
      : WALL_INSCRIPTIONS;

    const maxAniso = this.renderer?.capabilities.getMaxAnisotropy() ?? 8;
    const aniso = Math.min(this.isMobile ? 8 : 16, maxAniso);

    list.forEach((item) => {
      const pose = wallPose[item.wall];
      const group = new THREE.Group();
      group.position.set(pose.x, 0, pose.z);
      group.rotation.y = pose.rotY;
      group.name = `inscription-${item.text}`;

      // 提高贴图像素密度，减轻文字/框线锯齿
      const px = this.isMobile ? 1024 : 2048;
      const py = item.vertical
        ? this.isMobile
          ? 1400
          : 2048
        : this.isMobile
          ? 560
          : 900;
      const tex = createInscriptionTexture(
        item.text,
        item.source,
        item.vertical,
        item.vertical ? Math.floor(px * 0.5) : px,
        item.vertical ? py : Math.floor(py * 0.72),
        aniso
      );

      const faceMat = new THREE.MeshStandardMaterial({
        map: tex,
        color: 0xffffff,
        roughness: 0.62,
        metalness: 0.08,
        emissive: 0x1a140c,
        emissiveIntensity: 0.22,
      });

      // 背板略厚，呈匾额浮雕感
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(item.width, item.height, 0.04),
        new THREE.MeshStandardMaterial({
          color: 0x12100c,
          roughness: 0.8,
          metalness: 0.1,
        })
      );
      board.position.set(item.localX, item.y, 0.045);
      board.castShadow = !this.isMobile;
      board.receiveShadow = true;
      group.add(board);

      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(item.width - 0.06, item.height - 0.06),
        faceMat
      );
      face.position.set(item.localX, item.y, 0.068);
      group.add(face);

      // 金框外缘：略加厚，减轻无 MSAA / 远距时细条闪烁
      const frameT = 0.048;
      const fw = item.width + 0.05;
      const fh = item.height + 0.05;
      const frameParts: Array<[number, number, number, number, number]> = [
        [fw, frameT, 0.024, 0, fh / 2 - frameT / 2],
        [fw, frameT, 0.024, 0, -fh / 2 + frameT / 2],
        [frameT, fh, 0.024, -fw / 2 + frameT / 2, 0],
        [frameT, fh, 0.024, fw / 2 - frameT / 2, 0],
      ];
      frameParts.forEach(([bx, by, bz, ox, oy]) => {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(bx, by, bz),
          trimMat
        );
        bar.position.set(item.localX + ox, item.y + oy, 0.055);
        group.add(bar);
      });

      this.hallGroup!.add(group);
    });
  }

  /** 单面墙：墙裙 + 上部石膏 + 踢脚/腰线/檐口金线 + 洗墙光带 */
  private addWallFace(
    wallWidth: number,
    x: number,
    z: number,
    rotY: number,
    mats: {
      upperMat: THREE.MeshStandardMaterial;
      dadoMat: THREE.MeshStandardMaterial;
      trimMat: THREE.MeshStandardMaterial;
      coveMat: THREE.MeshStandardMaterial;
      height: number;
    }
  ): void {
    if (!this.hallGroup) return;
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;

    const inset = 0.01;
    const upperH = mats.height - DADO_H;

    const dado = new THREE.Mesh(
      new THREE.PlaneGeometry(wallWidth, DADO_H),
      mats.dadoMat
    );
    dado.position.set(0, DADO_H / 2, inset);
    dado.receiveShadow = true;
    group.add(dado);

    const upper = new THREE.Mesh(
      new THREE.PlaneGeometry(wallWidth, upperH),
      mats.upperMat
    );
    upper.position.set(0, DADO_H + upperH / 2, inset);
    upper.receiveShadow = true;
    group.add(upper);

    // 踢脚线
    const baseboard = new THREE.Mesh(
      new THREE.BoxGeometry(wallWidth - 0.04, 0.08, 0.04),
      mats.trimMat
    );
    baseboard.position.set(0, 0.04, inset + 0.02);
    baseboard.castShadow = !this.isMobile;
    group.add(baseboard);

    // 墙裙压条（腰线）
    const chairRail = new THREE.Mesh(
      new THREE.BoxGeometry(wallWidth - 0.04, 0.035, 0.03),
      mats.trimMat
    );
    chairRail.position.set(0, DADO_H, inset + 0.018);
    group.add(chairRail);

    // 朱砂细线（腰线下方，点题）
    const cinnabarLine = new THREE.Mesh(
      new THREE.BoxGeometry(wallWidth - 0.2, 0.01, 0.012),
      new THREE.MeshStandardMaterial({
        color: CINNABAR,
        emissive: 0x4a1812,
        emissiveIntensity: 0.35,
        metalness: 0.25,
        roughness: 0.55,
      })
    );
    cinnabarLine.position.set(0, DADO_H - 0.05, inset + 0.016);
    group.add(cinnabarLine);

    // 檐口线脚
    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(wallWidth - 0.04, 0.06, 0.05),
      mats.trimMat
    );
    cornice.position.set(0, mats.height - 0.05, inset + 0.025);
    group.add(cornice);

    // 洗墙光带（暖金自发光）
    const cove = new THREE.Mesh(
      new THREE.BoxGeometry(wallWidth - 0.5, 0.04, 0.08),
      mats.coveMat
    );
    cove.position.set(0, COVE_Y - 0.12, inset + 0.06);
    group.add(cove);

    this.hallGroup.add(group);
  }

  /** 天花内凹矩形金框 */
  private addCeilingFrame(
    fw: number,
    fd: number,
    y: number,
    trimMat: THREE.MeshStandardMaterial
  ): void {
    if (!this.hallGroup) return;
    const t = 0.045;
    const bars: Array<[number, number, number, number, number]> = [
      [fw, t, t, 0, -fd / 2],
      [fw, t, t, 0, fd / 2],
      [t, t, fd, -fw / 2, 0],
      [t, t, fd, fw / 2, 0],
    ];
    bars.forEach(([bx, by, bz, px, pz]) => {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(bx, by, bz),
        trimMat
      );
      bar.position.set(px, y, pz);
      this.hallGroup!.add(bar);
    });
  }

  /** 角柱：方础 + 柱身 + 金环 + 柱头 */
  private buildCornerPillars(
    height: number,
    trimMat: THREE.MeshStandardMaterial
  ): void {
    if (!this.hallGroup) return;
    const { width, depth } = ROOM;
    const shaftMat = new THREE.MeshStandardMaterial({
      color: 0x2c241c,
      metalness: 0.4,
      roughness: 0.5,
    });
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1e1812,
      metalness: 0.3,
      roughness: 0.6,
    });
    const shaftGeo = new THREE.CylinderGeometry(0.2, 0.24, height - 0.35, 16);
    const corners: Array<[number, number]> = [
      [-width / 2 + 0.55, -depth / 2 + 0.55],
      [width / 2 - 0.55, -depth / 2 + 0.55],
      [-width / 2 + 0.55, depth / 2 - 0.55],
      [width / 2 - 0.55, depth / 2 - 0.55],
    ];
    corners.forEach(([px, pz]) => {
      const pillar = new THREE.Group();
      pillar.position.set(px, 0, pz);

      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.14, 0.62),
        plinthMat
      );
      plinth.position.y = 0.07;
      plinth.castShadow = !this.isMobile;
      plinth.receiveShadow = true;
      pillar.add(plinth);

      const plinthTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.66, 0.03, 0.66),
        trimMat
      );
      plinthTrim.position.y = 0.155;
      pillar.add(plinthTrim);

      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.y = height / 2;
      shaft.castShadow = !this.isMobile;
      shaft.receiveShadow = true;
      pillar.add(shaft);

      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.23, 0.03, 10, 28),
        trimMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = DADO_H + 0.02;
      pillar.add(collar);

      const capital = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.22, 0.12, 16),
        trimMat
      );
      capital.position.y = height - 0.12;
      capital.castShadow = !this.isMobile;
      pillar.add(capital);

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
        color: 0x2e241a,
        roughness: 0.78,
        metalness: 0.32,
      })
    );
    bronzeDisc.rotation.x = -Math.PI / 2;
    bronzeDisc.position.y = 0.008;
    bronzeDisc.receiveShadow = true;
    court.add(bronzeDisc);

    // 圜丘外扩暗石环，与地面金线过渡
    const courtApron = new THREE.Mesh(
      new THREE.RingGeometry(2.15, 2.55, 64),
      new THREE.MeshStandardMaterial({
        color: 0x181410,
        roughness: 0.88,
        metalness: 0.12,
        side: THREE.DoubleSide,
      })
    );
    courtApron.rotation.x = -Math.PI / 2;
    courtApron.position.y = 0.007;
    courtApron.receiveShadow = true;
    court.add(courtApron);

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
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#6e241c';
      ctx.fillRect(0, 0, 256, 256);
      fillRectFrame(ctx, 18, 18, 220, 220, 10, '#c4a35a');
      fillRectFrame(ctx, 32, 32, 192, 192, 4, '#d4b56a');
      ctx.fillStyle = '#e8dcc8';
      ctx.font = 'bold 140px "ZCOOL XiaoWei", "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 6;
      ctx.fillText('古', 128, 138);
      ctx.shadowBlur = 0;
    }
    const tex = new THREE.CanvasTexture(canvas);
    configureUiTexture(tex, 8);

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
    this.scene.add(new THREE.AmbientLight(0xc4b498, 0.1));

    // 暖天光 / 冷地反弹，拉开墙面体积感
    const hemi = new THREE.HemisphereLight(0xf2e6c8, 0x1a1410, 0.18);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1dc, 0.52);
    key.position.set(4.5, 10.5, 6.5);
    key.castShadow = true;
    const mapSize = this.isMobile ? 512 : 1024;
    key.shadow.mapSize.set(mapSize, mapSize);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 40;
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 12;
    key.shadow.camera.bottom = -12;
    key.shadow.bias = -0.0002;
    this.scene.add(key);
    this.keyLight = key;

    const rim = new THREE.DirectionalLight(GOLD, 0.2);
    rim.position.set(-6.5, 5.5, -4.5);
    this.scene.add(rim);

    const fill = new THREE.DirectionalLight(0xd8c8a8, 0.1);
    fill.position.set(-2, 4, 8);
    this.scene.add(fill);

    // 中庭顶光：只照亮圜丘，不抬全局曝光
    const courtLight = new THREE.PointLight(GOLD, 0.62, 8.2, 2);
    courtLight.position.set(0, 3.35, 0);
    courtLight.name = 'courtLight';
    this.scene.add(courtLight);
    this.courtLight = courtLight;

    // 四面柔和洗墙（桌面端），强调墙裙分区与线脚
    if (!this.isMobile) {
      const { width, depth, height } = ROOM;
      const washY = DADO_H + (height - DADO_H) * 0.45;
      const washes: Array<[number, number, number, number, number, number]> = [
        [0, washY, -depth / 2 + 1.2, 0, washY, -depth / 2],
        [0, washY, depth / 2 - 1.2, 0, washY, depth / 2],
        [-width / 2 + 1.2, washY, 0, -width / 2, washY, 0],
        [width / 2 - 1.2, washY, 0, width / 2, washY, 0],
      ];
      washes.forEach(([lx, ly, lz, tx, ty, tz]) => {
        const spot = new THREE.SpotLight(
          0xf5e6c0,
          0.55,
          14,
          Math.PI / 3.2,
          0.72,
          1.4
        );
        spot.position.set(lx, ly, lz);
        spot.target.position.set(tx, ty, tz);
        this.scene!.add(spot);
        this.scene!.add(spot.target);
      });
    }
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
    base.position.y = 0.1;
    base.castShadow = !this.isMobile;
    base.receiveShadow = true;
    base.userData.artifactId = artifactId;
    group.add(base);

    // 展台腰线金环
    const waist = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.016, 8, 40),
      new THREE.MeshStandardMaterial({
        color: GOLD,
        metalness: 0.8,
        roughness: 0.35,
        emissive: 0x2a220e,
        emissiveIntensity: 0.25,
      })
    );
    waist.rotation.x = Math.PI / 2;
    waist.position.y = 0.12;
    waist.userData.artifactId = artifactId;
    group.add(waist);

    const plate = new THREE.Mesh(assets.plateGeo, assets.plateMat);
    plate.position.y = 0.22;
    plate.receiveShadow = true;
    plate.userData.artifactId = artifactId;
    group.add(plate);

    // 环：每台独立材质，便于选中色切换
    const ringMat = assets.ringMat.clone();
    const ring = new THREE.Mesh(assets.ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.245;
    ring.userData.artifactId = artifactId;
    group.add(ring);

    const glowDiscMat = new THREE.MeshBasicMaterial({
      color: GOLD,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glowDisc = new THREE.Mesh(assets.glowDiscGeo, glowDiscMat);
    glowDisc.rotation.x = -Math.PI / 2;
    glowDisc.position.y = 0.255;
    glowDisc.userData.artifactId = artifactId;
    glowDisc.userData.isGlowDisc = true;
    group.add(glowDisc);

    const glowLight = new THREE.PointLight(GOLD, 1.25, 3.4, 2);
    glowLight.position.set(0, 1.15, 0);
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
    // 聚焦中时按真实尺寸重算机位（animateCameraTo 会打断旧 tween）
    if (unit.id === this.selectedId && this.detailMode && !this.roaming) {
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
      // 占位高度与最终展陈一致，避免 focusOnInit 按过小包围盒取近景
      this.fitModelToDisplay(
        placeholder,
        artifact.displayHeight ?? DEFAULT_DISPLAY_HEIGHT
      );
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
    const pool = getArtifactHotspotPool(artifactId, this.locale);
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
      const fallbackDist = this.isMobile ? 4.4 : 2.8;
      const inward = new THREE.Vector3(-exhibitPos.x, 0, -exhibitPos.z)
        .normalize()
        .multiplyScalar(fallbackDist);
      if (inward.lengthSq() < 0.01) inward.set(0, 0, fallbackDist);
      return {
        focusPos: exhibitPos.clone().add(inward).setY(1.6),
        lookAt: exhibitPos.clone().setY(0.9),
        roamPos: exhibitPos
          .clone()
          .add(inward.multiplyScalar(0.85))
          .setY(1.62),
      };
    }

    const fov =
      ((this.camera?.fov ?? (this.isMobile ? 58 : 48)) * Math.PI) / 180;
    const aspect = this.camera?.aspect ?? 1.4;
    const halfH = Math.max(size.y, 0.2) * 0.5;
    const halfW = Math.max(size.x, size.z, 0.2) * 0.5;
    // 移动端顶栏+底栏约占竖向空间，按可用舞台高度放大取景距离
    const vFit = this.isMobile ? 0.44 : 1;
    const distByH = halfH / vFit / Math.tan(fov / 2);
    const distByW =
      halfW / Math.tan(fov / 2) / Math.max(aspect, this.isMobile ? 0.4 : 0.5);
    const effectiveMargin = this.isMobile ? margin * 1.4 : margin;
    const dist = Math.max(distByH, distByW) * effectiveMargin;

    const inward = new THREE.Vector3(-exhibitPos.x, 0, -exhibitPos.z);
    if (inward.lengthSq() < 0.0001) {
      inward.set(0, 0, 1);
    } else {
      inward.normalize();
    }

    const lookAt = center.clone();
    // 底栏更重：略压注视点，让主体落在顶栏与底栏之间的舞台区
    if (this.isMobile) {
      lookAt.y -= size.y * 0.07;
    }
    const focusPos = center.clone().add(inward.clone().multiplyScalar(dist));
    focusPos.y = center.y + size.y * (this.isMobile ? 0.25 : 0.12);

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

  /**
   * 临时：导出选中文物模型为透明底 PNG（仅物体，无背景）
   * 文件名：model-{fileIndex}.png
   */
  exportModelAsPng(artifactId: string, fileIndex: number): boolean {
    const unit = this.exhibits.get(artifactId);
    if (!unit || !this.renderer || !this.scene || !this.camera) {
      return false;
    }

    const renderer = this.renderer;
    const scene = this.scene;
    const mainCamera = this.camera;

    const prevBackground = scene.background;
    const prevFog = scene.fog;
    const prevClearAlpha = renderer.getClearAlpha();
    const prevClearColor = new THREE.Color();
    renderer.getClearColor(prevClearColor);

    const visibilityBackup = new Map<THREE.Object3D, boolean>();
    scene.traverse((obj) => {
      visibilityBackup.set(obj, obj.visible);
    });

    const hotspotParent = unit.hotspotRoot.parent;
    if (hotspotParent) {
      hotspotParent.remove(unit.hotspotRoot);
    }

    try {
      scene.traverse((obj) => {
        if (obj !== scene) obj.visible = false;
      });

      scene.traverse((obj) => {
        if ((obj as THREE.Light).isLight) {
          let p: THREE.Object3D | null = obj;
          while (p) {
            p.visible = true;
            p = p.parent;
          }
        }
      });

      let ancestor: THREE.Object3D | null = unit.model;
      while (ancestor) {
        ancestor.visible = true;
        ancestor = ancestor.parent;
      }
      unit.model.traverse((obj) => {
        obj.visible = true;
      });

      scene.background = null;
      scene.fog = null;
      renderer.setClearColor(0x000000, 0);

      unit.model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(unit.model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      if (
        !Number.isFinite(size.x) ||
        !Number.isFinite(size.y) ||
        size.lengthSq() < 1e-6
      ) {
        return false;
      }

      const aspect =
        renderer.domElement.width / Math.max(renderer.domElement.height, 1);
      const exportCam = new THREE.PerspectiveCamera(40, aspect, 0.01, 200);
      const maxDim = Math.max(size.x, size.y, size.z, 0.2);
      const fovRad = (exportCam.fov * Math.PI) / 180;
      const dist =
        ((maxDim * 0.5) / Math.tan(fovRad / 2)) *
        (1.45 / Math.min(aspect, 1.2));
      exportCam.position.set(
        center.x + dist * 0.55,
        center.y + dist * 0.22,
        center.z + dist * 0.78
      );
      exportCam.lookAt(center);
      exportCam.updateProjectionMatrix();

      renderer.render(scene, exportCam);
      const cropped = cropCanvasToOpaqueBounds(renderer.domElement);
      downloadCanvasPng(cropped, `model-${fileIndex}.png`);
      return true;
    } finally {
      if (hotspotParent) {
        hotspotParent.add(unit.hotspotRoot);
      }

      visibilityBackup.forEach((visible, obj) => {
        obj.visible = visible;
      });
      scene.background = prevBackground;
      scene.fog = prevFog;
      renderer.setClearColor(prevClearColor, prevClearAlpha);
      renderer.render(scene, mainCamera);
    }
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
        0.52 + Math.sin(t * 0.55) * 0.12;
    }
    if (this.coveMats.length) {
      const covePulse = 0.72 + Math.sin(t * 0.4) * 0.12;
      this.coveMats.forEach((m) => {
        m.emissiveIntensity = covePulse;
      });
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
    this.coveMats = [];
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
