import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { ArtifactHotspot } from '@/data/museumHotspots';

export interface HotspotMarker {
  index: number;
  title: string;
  body: string;
  object: CSS2DObject;
  el: HTMLElement;
  localPos: THREE.Vector3;
}

/** 基于文物 id 的稳定伪随机 */
export function seededUnit(seed: string, salt = 0): number {
  let h = salt * 374761393;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(h ^ seed.charCodeAt(i), 2654435761);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h >>> 0) % 10000) / 10000;
}

/** 随机决定本件展示几个点位（1–3） */
export function pickHotspotCount(artifactId: string, poolSize: number): number {
  const n = Math.max(1, Math.min(3, poolSize));
  const r = seededUnit(artifactId, 11);
  if (n === 1) return 1;
  if (n === 2) return r < 0.45 ? 1 : 2;
  if (r < 0.28) return 1;
  if (r < 0.62) return 2;
  return 3;
}

/** 从池中稳定抽取 count 条文案 */
export function pickHotspotContents(
  artifactId: string,
  pool: ArtifactHotspot[],
  count: number
): ArtifactHotspot[] {
  if (!pool.length || count <= 0) return [];
  const indices = pool.map((_, i) => i);
  indices.sort(
    (a, b) => seededUnit(artifactId, a + 3) - seededUnit(artifactId, b + 3)
  );
  return indices.slice(0, count).map((i) => pool[i]);
}

/**
 * 在模型表面采样互不靠近的局部坐标（相对 model 根节点）
 */
export function sampleHotspotLocalPositions(
  model: THREE.Object3D,
  count: number,
  artifactId: string
): THREE.Vector3[] {
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const candidates: THREE.Vector3[] = [];

  model.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    if (child.userData.isHotspotMarker) return;
    const geo = child.geometry as THREE.BufferGeometry;
    const posAttr = geo.attributes.position;
    if (!posAttr || posAttr.count < 3) return;

    const normalAttr = geo.attributes.normal;
    const step = Math.max(1, Math.floor(posAttr.count / 48));
    const worldPos = new THREE.Vector3();
    const worldN = new THREE.Vector3();

    for (let i = 0; i < posAttr.count; i += step) {
      worldPos.fromBufferAttribute(posAttr, i).applyMatrix4(child.matrixWorld);
      if (normalAttr) {
        worldN.fromBufferAttribute(normalAttr, i);
        worldN.transformDirection(child.matrixWorld).normalize();
        worldPos.addScaledVector(worldN, 0.04);
      } else {
        worldPos.y += 0.03;
      }
      candidates.push(worldPos.clone().applyMatrix4(inv));
    }
  });

  if (!candidates.length) {
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3()).applyMatrix4(inv);
    const fallback: THREE.Vector3[] = [];
    for (let i = 0; i < count; i += 1) {
      const a = seededUnit(artifactId, 20 + i) * Math.PI * 2;
      const y = seededUnit(artifactId, 40 + i);
      fallback.push(
        new THREE.Vector3(
          center.x + Math.cos(a) * size.x * 0.28,
          box.min.y * 0 + size.y * (0.25 + y * 0.5),
          center.z + Math.sin(a) * size.z * 0.28
        )
      );
    }
    return fallback;
  }

  // 尽量分散：贪心选距已选点最远者
  const picked: THREE.Vector3[] = [];
  let startIdx = Math.floor(seededUnit(artifactId, 7) * candidates.length);
  picked.push(candidates[startIdx].clone());

  while (picked.length < count && picked.length < candidates.length) {
    let best: THREE.Vector3 | null = null;
    let bestDist = -1;
    for (const c of candidates) {
      const minD = Math.min(...picked.map((p) => p.distanceTo(c)));
      const jitter = seededUnit(artifactId, picked.length * 17 + 5) * 0.02;
      if (minD + jitter > bestDist) {
        bestDist = minD + jitter;
        best = c;
      }
    }
    if (!best) break;
    picked.push(best.clone());
  }

  return picked;
}

function ensureHotspotStyles(): void {
  if (document.getElementById('museum-hotspot-style')) return;
  const style = document.createElement('style');
  style.id = 'museum-hotspot-style';
  style.textContent = `
    .mh-marker {
      position: relative;
      width: 28px;
      height: 28px;
      border-radius: 999px;
      border: 1.5px solid rgba(196, 163, 90, 0.9);
      background: rgba(12, 10, 9, 0.78);
      color: #e8dcc8;
      font-family: "ZCOOL XiaoWei", "Noto Serif SC", serif;
      font-size: 13px;
      line-height: 28px;
      text-align: center;
      cursor: pointer;
      user-select: none;
      box-shadow: 0 0 0 1px rgba(196, 163, 90, 0.15), 0 4px 14px rgba(0, 0, 0, 0.35);
      transition: transform 0.25s ease, border-color 0.25s ease, background 0.25s ease, box-shadow 0.25s ease;
      pointer-events: auto;
    }
    .mh-marker::before {
      content: "";
      position: absolute;
      inset: -5px;
      border-radius: 999px;
      border: 1px solid rgba(196, 163, 90, 0.35);
      animation: mh-pulse 2.4s ease-in-out infinite;
      pointer-events: none;
    }
    .mh-marker:hover {
      transform: scale(1.12);
      border-color: #d45648;
      background: rgba(184, 59, 46, 0.35);
      box-shadow: 0 0 12px rgba(184, 59, 46, 0.35);
    }
    .mh-marker.is-active {
      border-color: #d45648;
      background: rgba(184, 59, 46, 0.55);
      color: #f5ebe0;
      transform: scale(1.15);
      box-shadow: 0 0 16px rgba(184, 59, 46, 0.45);
    }
    .mh-marker.is-active::before {
      border-color: rgba(212, 86, 72, 0.55);
    }
    @keyframes mh-pulse {
      0%, 100% { transform: scale(1); opacity: 0.7; }
      50% { transform: scale(1.18); opacity: 0.2; }
    }
  `;
  document.head.appendChild(style);
}

export function createHotspotMarkerEl(
  index: number,
  onClick: () => void
): HTMLElement {
  ensureHotspotStyles();
  const el = document.createElement('div');
  el.className = 'mh-marker';
  el.textContent = String(index);
  el.title = `细节标注 ${index}`;
  el.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
  });
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    e.preventDefault();
    onClick();
  });
  return el;
}

export function createHotspotObject(
  localPos: THREE.Vector3,
  index: number,
  content: ArtifactHotspot,
  onClick: () => void
): HotspotMarker {
  const el = createHotspotMarkerEl(index, onClick);
  const object = new CSS2DObject(el);
  object.position.copy(localPos);
  object.userData.isHotspotMarker = true;
  object.userData.hotspotIndex = index;
  return {
    index,
    title: content.title,
    body: content.body,
    object,
    el,
    localPos: localPos.clone(),
  };
}

export function setHotspotActive(marker: HotspotMarker, active: boolean): void {
  marker.el.classList.toggle('is-active', active);
}

export function setHotspotVisible(marker: HotspotMarker, visible: boolean): void {
  marker.el.style.display = visible ? '' : 'none';
  marker.object.visible = visible;
}
