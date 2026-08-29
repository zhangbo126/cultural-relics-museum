import { nextTick, onMounted, onUnmounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import {
  MAX_HITS,
  type GamePhase,
  type RunnerHudState,
} from '@/data/officeRunner';
import OfficeRunnerScene from '@/utils/officeRunnerScene';

const SWIPE_MIN = 36;

export function useOfficeRunner(canvasSelector = '#runner-canvas') {
  const phase = ref<GamePhase>('idle');
  const hits = ref(0);
  const maxHits = MAX_HITS;
  const progress = ref(0);
  const distanceLeft = ref(0);
  const lastHitLabel = ref('');
  const ready = ref(false);
  const hasWebGL = ref(true);

  let scene: OfficeRunnerScene | null = null;
  let pointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let onKey: ((e: KeyboardEvent) => void) | null = null;
  let onDown: ((e: PointerEvent) => void) | null = null;
  let onUp: ((e: PointerEvent) => void) | null = null;
  let onTouchMove: ((e: TouchEvent) => void) | null = null;

  const applyHud = (state: RunnerHudState) => {
    phase.value = state.phase;
    hits.value = state.hits;
    progress.value = state.progress;
    distanceLeft.value = state.distanceLeft;
    lastHitLabel.value = state.lastHitLabel;
  };

  const startGame = () => {
    scene?.start();
  };

  const retryGame = () => {
    scene?.retry();
  };

  const bindInput = (el: HTMLElement) => {
    onDown = (e: PointerEvent) => {
      if (phase.value !== 'playing') return;
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    };
    onUp = (e: PointerEvent) => {
      if (pointerId !== e.pointerId) return;
      pointerId = null;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.hypot(dx, dy) < SWIPE_MIN) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        scene?.swipe(dx < 0 ? 'left' : 'right');
      } else {
        scene?.swipe(dy < 0 ? 'up' : 'down');
      }
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    onTouchMove = (e: TouchEvent) => {
      if (phase.value === 'playing') e.preventDefault();
    };
    el.addEventListener('touchmove', onTouchMove, { passive: false });

    onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (phase.value !== 'playing') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        scene?.swipe('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        scene?.swipe('right');
      } else if (
        e.key === 'ArrowUp' ||
        e.key === 'w' ||
        e.key === 'W' ||
        e.key === ' '
      ) {
        e.preventDefault();
        scene?.swipe('up');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        scene?.swipe('down');
      }
    };
    window.addEventListener('keydown', onKey);
  };

  const unbindInput = (el: HTMLElement | null) => {
    if (el && onDown) el.removeEventListener('pointerdown', onDown);
    if (el && onUp) {
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
    }
    if (el && onTouchMove) {
      el.removeEventListener('touchmove', onTouchMove);
    }
    if (onKey) window.removeEventListener('keydown', onKey);
    onDown = null;
    onUp = null;
    onKey = null;
    onTouchMove = null;
  };

  onMounted(async () => {
    await nextTick();
    try {
      scene = new OfficeRunnerScene(canvasSelector);
      scene.onHud = applyHud;
      scene.init();
      hasWebGL.value = scene.renderer != null;
      const el = document.querySelector(canvasSelector);
      if (el instanceof HTMLElement) bindInput(el);
      ready.value = true;
    } catch (err) {
      console.error(err);
      ElMessage.error('通勤场景初始化失败');
    }
  });

  onUnmounted(() => {
    const el = document.querySelector(canvasSelector);
    unbindInput(el instanceof HTMLElement ? el : null);
    scene?.dispose();
    scene = null;
    ready.value = false;
  });

  return {
    phase,
    hits,
    maxHits,
    progress,
    distanceLeft,
    lastHitLabel,
    ready,
    hasWebGL,
    startGame,
    retryGame,
  };
}
