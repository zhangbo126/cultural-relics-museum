import {
  computed,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  watch,
  type Ref,
} from 'vue';
import { useI18n } from 'vue-i18n';
import { ElMessage } from 'element-plus';
import {
  ARTIFACTS,
  getArtifactsByCategory,
  type ArtifactCategoryId,
  type ArtifactItem,
} from '@/data/museumArtifacts';
import { localizeArtifact, localizeArtifacts } from '@/i18n/content';
import type { AppLocale } from '@/i18n/types';
import MuseumScene from '@/utils/museumScene';

/** 热点标注内容（不含每帧变化的屏幕坐标，避免 Vue 响应式抖动） */
export interface HotspotAnnoContent {
  artifactId: string;
  index: number;
  title: string;
  body: string;
}

export interface UseMuseumHallOptions {
  /** 画布容器选择器，默认 #museum-canvas */
  canvasSelector?: string;
  /**
   * 初始选中的文物 id；默认取 ARTIFACTS[0]
   * 移动端可指定乳钉纹方鼎等
   */
  initialArtifactId?: string;
  /** 初始化完成后是否将相机聚焦到当前选中文物 */
  focusOnInit?: boolean;
  /** PC 热点浮层最大宽度 */
  hotspotBoxMaxWidth?: number;
}

/** 乳钉纹方鼎（移动端默认展品） */
export const DEFAULT_MOBILE_ARTIFACT_ID = 'runding-fangding';

/**
 * 展厅页共用逻辑：三维场景、文物选中、漫游/旋转等
 */
export function useMuseumHall(options: UseMuseumHallOptions = {}) {
  const canvasSelector = options.canvasSelector ?? '#museum-canvas';
  const focusOnInit = options.focusOnInit ?? false;
  const hotspotBoxMaxWidth = options.hotspotBoxMaxWidth ?? 280;
  const { t, locale } = useI18n();
  const appLocale = computed(() => locale.value as AppLocale);

  const resolveInitialId = () => {
    const preferred = options.initialArtifactId;
    if (preferred && ARTIFACTS.some((a) => a.id === preferred)) {
      return preferred;
    }
    return ARTIFACTS[0]?.id ?? '';
  };

  const activeCategory = ref<ArtifactCategoryId>('all');
  const currentId = ref(resolveInitialId());
  const autoRotate = ref(false);
  const isRoaming = ref(false);
  /** 是否处于文物聚焦视角（用于中庭字标显隐） */
  const isDetailMode = ref(false);
  const collected = ref(false);
  const hotspotAnno = ref<HotspotAnnoContent | null>(null);
  const hotspotAnnoPanelRef = ref<HTMLElement | null>(null);
  const sceneReady = ref(false);

  /** 非响应式屏幕坐标，由 rAF 直接写 DOM */
  const hotspotScreen = { x: 0, y: 0 };

  let museumScene: MuseumScene | null = null;
  let focusFromScene = false;

  const filteredArtifacts = computed(() =>
    localizeArtifacts(
      getArtifactsByCategory(activeCategory.value),
      appLocale.value
    )
  );

  const currentIndex = computed(() =>
    filteredArtifacts.value.findIndex((item) => item.id === currentId.value)
  );

  const currentArtifact = computed<ArtifactItem | undefined>(() => {
    if (currentIndex.value >= 0 && filteredArtifacts.value[currentIndex.value]) {
      return filteredArtifacts.value[currentIndex.value];
    }
    if (filteredArtifacts.value[0]) return filteredArtifacts.value[0];
    return ARTIFACTS[0]
      ? localizeArtifact(ARTIFACTS[0], appLocale.value)
      : undefined;
  });

  const canPrev = computed(() => currentIndex.value > 0);
  const canNext = computed(
    () =>
      currentIndex.value >= 0 &&
      currentIndex.value < filteredArtifacts.value.length - 1
  );

  /** 总览态显示「圜丘 · 环陈」字标 */
  const showCourtCaption = computed(
    () => sceneReady.value && !isDetailMode.value && !isRoaming.value
  );

  const syncDetailMode = () => {
    isDetailMode.value = museumScene?.isDetailMode ?? false;
  };

  const removeBootLoading = () => {
    const el = document.getElementById('loading-mark');
    if (!el) return;
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.35s ease';
    window.setTimeout(() => el.remove(), 360);
  };

  const ensureCurrentInList = () => {
    const list = filteredArtifacts.value;
    if (!list.length) {
      currentId.value = '';
      return;
    }
    if (!list.some((item) => item.id === currentId.value)) {
      currentId.value = list[0].id;
    }
  };

  const applyHotspotPanelPosition = () => {
    const el = hotspotAnnoPanelRef.value;
    if (!el || !hotspotAnno.value) return;
    const canvas = document.querySelector(canvasSelector) as HTMLElement | null;
    const cw = canvas?.clientWidth ?? 800;
    const ch = canvas?.clientHeight ?? 600;
    const boxW = Math.min(hotspotBoxMaxWidth, cw * 0.72);
    let left = hotspotScreen.x + 22;
    if (left + boxW > cw - 8) {
      left = Math.max(8, hotspotScreen.x - boxW - 22);
    }
    const top = Math.min(
      Math.max(hotspotScreen.y, 36),
      Math.max(36, ch - 36)
    );
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.width = `${boxW}px`;
  };

  const closeHotspotAnno = () => {
    museumScene?.clearHotspotSelection();
    hotspotAnno.value = null;
  };

  const onSelectCategory = (id: ArtifactCategoryId) => {
    activeCategory.value = id;
    ensureCurrentInList();
    collected.value = false;
    closeHotspotAnno();
    if (currentId.value) {
      void museumScene?.focusArtifact(currentId.value);
    }
  };

  const selectArtifact = (id: string, focusCamera = true) => {
    if (hotspotAnno.value && hotspotAnno.value.artifactId !== id) {
      museumScene?.clearHotspotSelection();
      hotspotAnno.value = null;
    }
    currentId.value = id;
    collected.value = false;
    if (focusCamera && !focusFromScene) {
      void museumScene?.focusArtifact(id);
      isDetailMode.value = true;
    } else {
      syncDetailMode();
    }
  };

  const goPrev = () => {
    if (!canPrev.value) return;
    const prev = filteredArtifacts.value[currentIndex.value - 1];
    if (prev) selectArtifact(prev.id);
  };

  const goNext = () => {
    if (!canNext.value) return;
    const next = filteredArtifacts.value[currentIndex.value + 1];
    if (next) selectArtifact(next.id);
  };

  const onResetView = () => {
    if (isRoaming.value) {
      museumScene?.stopRoaming();
      isRoaming.value = false;
    }
    autoRotate.value = false;
    hotspotAnno.value = null;
    isDetailMode.value = false;
    void museumScene?.resetView();
  };

  const onFocusDetail = () => {
    if (isRoaming.value) {
      museumScene?.stopRoaming();
      isRoaming.value = false;
    }
    isDetailMode.value = true;
    void museumScene?.focusDetail();
  };

  const toggleAutoRotate = () => {
    if (isRoaming.value) {
      ElMessage.info(t('msg.endRoamingFirst'));
      return;
    }
    autoRotate.value = !autoRotate.value;
    museumScene?.setAutoRotate(autoRotate.value);
  };

  const toggleRoaming = async () => {
    if (!museumScene) return;
    if (isRoaming.value) {
      museumScene.stopRoaming();
      isRoaming.value = false;
      ElMessage.success(t('msg.roamingEnded'));
      return;
    }
    autoRotate.value = false;
    museumScene.setAutoRotate(false);
    closeHotspotAnno();
    isRoaming.value = true;
    ElMessage.info(t('msg.roamingStarted'));
    const order = filteredArtifacts.value.map((item) => item.id);
    await museumScene.startRoaming(order);
    isRoaming.value = false;
  };

  const onListen = () => {
    // 讲解音频稍后接入
  };

  const onCollect = () => {
    collected.value = !collected.value;
    ElMessage.success(
      collected.value ? t('msg.collected') : t('msg.uncollected')
    );
  };

  /** 临时：导出当前选中模型为透明底 PNG（model-{序号}.png） */
  const onExportModelImage = () => {
    if (!museumScene || !currentId.value) {
      ElMessage.warning(t('msg.exportNeedSelect'));
      return;
    }
    const index = ARTIFACTS.findIndex((item) => item.id === currentId.value);
    if (index < 0) {
      ElMessage.warning(t('msg.exportNeedSelect'));
      return;
    }
    const fileIndex = index + 1;
    const ok = museumScene.exportModelAsPng(currentId.value, fileIndex);
    if (ok) {
      ElMessage.success(
        t('msg.exportSuccess', { name: `model-${fileIndex}.png` })
      );
    } else {
      ElMessage.error(t('msg.exportFailed'));
    }
  };

  watch(currentId, (id) => {
    if (id) museumScene?.setSelected(id);
  });

  watch(appLocale, (next) => {
    museumScene?.setLocale(next);
  });

  onMounted(async () => {
    ensureCurrentInList();
    await nextTick();
    try {
      museumScene = new MuseumScene(canvasSelector);
      museumScene.setLocale(appLocale.value);
      museumScene.onArtifactSelect = (id: string) => {
        focusFromScene = true;
        if (
          activeCategory.value !== 'all' &&
          !filteredArtifacts.value.some((item) => item.id === id)
        ) {
          activeCategory.value = 'all';
        }
        selectArtifact(id, false);
        syncDetailMode();
        focusFromScene = false;
      };
      museumScene.onHotspotSelect = (payload) => {
        if (!payload) {
          hotspotAnno.value = null;
          return;
        }
        hotspotScreen.x = payload.screenX;
        hotspotScreen.y = payload.screenY;
        hotspotAnno.value = {
          artifactId: payload.artifactId,
          index: payload.index,
          title: payload.title,
          body: payload.body,
        };
        void nextTick(() => applyHotspotPanelPosition());
      };
      museumScene.onHotspotScreen = (screenX, screenY) => {
        if (!hotspotAnno.value) return;
        if (
          Math.abs(hotspotScreen.x - screenX) < 0.5 &&
          Math.abs(hotspotScreen.y - screenY) < 0.5
        ) {
          return;
        }
        hotspotScreen.x = screenX;
        hotspotScreen.y = screenY;
        applyHotspotPanelPosition();
      };
      await museumScene.init(ARTIFACTS, { priorityId: currentId.value });
      if (currentId.value) {
        museumScene.setSelected(currentId.value);
        if (focusOnInit) {
          await museumScene.focusArtifact(currentId.value);
        }
      }
      syncDetailMode();
      sceneReady.value = true;
    } catch (err) {
      console.error(err);
      ElMessage.error(t('msg.initFailed'));
    } finally {
      removeBootLoading();
    }
  });

  onUnmounted(() => {
    museumScene?.stopRoaming();
    museumScene?.dispose();
    museumScene = null;
    sceneReady.value = false;
  });

  return {
    activeCategory,
    currentId,
    autoRotate,
    isRoaming,
    isDetailMode,
    showCourtCaption,
    collected,
    hotspotAnno,
    hotspotAnnoPanelRef: hotspotAnnoPanelRef as Ref<HTMLElement | null>,
    sceneReady,
    filteredArtifacts,
    currentIndex,
    currentArtifact,
    canPrev,
    canNext,
    closeHotspotAnno,
    onSelectCategory,
    selectArtifact,
    goPrev,
    goNext,
    onResetView,
    onFocusDetail,
    toggleAutoRotate,
    toggleRoaming,
    onListen,
    onCollect,
    onExportModelImage,
  };
}
