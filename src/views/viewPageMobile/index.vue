<template>
  <div
    class="relative h-[100dvh] w-screen overflow-hidden bg-ink font-serif text-paper museum-grain select-none"
  >
    <!-- 氛围 -->
    <div
      class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_18%,rgba(184,59,46,0.16)_0%,transparent_50%),radial-gradient(ellipse_at_70%_90%,rgba(196,163,90,0.1)_0%,transparent_42%)]"
    />

    <!-- 全屏 3D -->
    <div
      id="museum-canvas-mobile"
      class="absolute inset-0 touch-none bg-[radial-gradient(ellipse_at_50%_55%,#2a2018_0%,#0c0a09_72%)]"
    >
      <div
        class="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_at_50%_55%,transparent_40%,rgba(12,10,9,0.5)_100%)]"
        aria-hidden="true"
      />
      <Transition
        enter-active-class="transition duration-500 ease-out"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition duration-300 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <p
          v-if="showCourtCaption"
          class="pointer-events-none absolute inset-x-0 top-[40%] z-[2] -translate-y-1/2 text-center font-display text-[10px] tracking-[0.5em] text-gold/30"
        >
          {{ t('hall.courtCaption') }}
        </p>
      </Transition>
    </div>

    <!-- 顶栏 -->
    <header
      class="pointer-events-none absolute inset-x-0 top-0 z-30 pt-[env(safe-area-inset-top)] animate-fade-up"
    >
      <div
        class="pointer-events-auto flex items-center justify-between gap-2 bg-gradient-to-b from-ink/90 via-ink/55 to-transparent px-4 pb-6 pt-3"
      >
        <div class="flex min-w-0 items-center gap-2.5">
          <span
            class="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-gold/55 text-[11px] tracking-[0.15em] text-gold animate-seal-pulse"
            aria-hidden="true"
          >
            {{ t('brand.seal') }}
          </span>
          <div class="min-w-0">
            <h1
              class="truncate font-display text-[17px] leading-none tracking-[0.14em] text-gold"
            >
              {{ t('brand.title') }}
            </h1>
            <p class="mt-1 text-[10px] tracking-[0.28em] text-mist/75">
              {{ t('brand.mobileHint') }}
            </p>
          </div>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <LanguageSwitch />
          <button
            type="button"
            class="border border-gold/35 bg-panel/70 px-2.5 py-1.5 text-[11px] tracking-[0.2em] text-mist backdrop-blur-sm active:border-gold active:text-gold"
            @click="showCategory = !showCategory"
          >
            {{ showCategory ? t('hall.collapse') : t('hall.category') }}
          </button>
        </div>
      </div>
    </header>

    <!-- 分类横滑 -->
    <Transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="opacity-0 -translate-y-2"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 -translate-y-2"
    >
      <div
        v-if="showCategory"
        class="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+3.75rem)] z-30 px-3 animate-fade-up"
      >
        <div
          class="overflow-x-auto touch-pan-x border border-gold/20 bg-panel/85 py-2.5 backdrop-blur-md [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div class="flex w-max gap-2 px-3">
            <button
              v-for="cat in CATEGORIES"
              :key="cat.id"
              type="button"
              class="shrink-0 border px-3 py-1.5 text-[12px] tracking-[0.18em] transition-colors"
              :class="
                activeCategory === cat.id
                  ? 'border-cinnabar/70 bg-cinnabar/20 text-paper'
                  : 'border-gold/25 bg-ink/40 text-mist active:border-gold/50 active:text-gold'
              "
              @click="onPickCategory(cat.id)"
            >
              {{ t(`category.${cat.id}`) }}
            </button>
          </div>
        </div>
        <div
          class="mt-2 flex gap-1.5 overflow-x-auto touch-pan-x px-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <button
            v-for="item in filteredArtifacts"
            :key="item.id"
            type="button"
            class="flex h-9 w-9 shrink-0 items-center justify-center border text-[11px] tracking-widest"
            :class="
              currentArtifact?.id === item.id
                ? 'border-cinnabar bg-cinnabar/25 text-paper'
                : 'border-gold/25 bg-ink/55 text-mist'
            "
            @click="selectArtifact(item.id)"
          >
            {{ item.shortLabel }}
          </button>
        </div>
      </div>
    </Transition>

    <!-- 漫游提示：置于顶栏下方，避免遮挡模型 -->
    <div
      v-if="isRoaming"
      class="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4.25rem)] z-20 text-center"
    >
      <p
        class="inline-block border border-cinnabar/45 bg-ink/60 px-4 py-1.5 text-xs tracking-[0.35em] text-cinnabar-soft backdrop-blur-sm"
      >
        {{ t('hall.roamingBanner') }}
      </p>
    </div>

    <!-- 热点标注：移动端底部卡片 -->
    <Transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="opacity-0 translate-y-4"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 translate-y-3"
    >
      <div
        v-if="hotspotAnno && !sheetExpanded"
        class="absolute inset-x-3 z-40"
        :style="{ bottom: 'calc(env(safe-area-inset-bottom) + 9.5rem)' }"
      >
        <div
          class="relative overflow-hidden border border-gold/40 bg-lacquer/94 shadow-[0_10px_36px_rgba(0,0,0,0.5)] backdrop-blur-md"
        >
          <span
            class="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-cinnabar via-gold to-cinnabar/40"
          />
          <div class="flex items-start gap-3 py-3 pl-4 pr-3">
            <span
              class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center border border-cinnabar/70 bg-cinnabar/25 font-display text-sm text-cinnabar-soft"
            >
              {{ hotspotAnno.index }}
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex items-start justify-between gap-2">
                <h4
                  class="font-display text-[15px] leading-snug tracking-[0.18em] text-gold"
                >
                  {{ hotspotAnno.title }}
                </h4>
                <button
                  type="button"
                  class="shrink-0 px-1 text-mist/70 active:text-paper"
                  :aria-label="t('hall.closeAnno')"
                  @click="closeHotspotAnno"
                >
                  ✕
                </button>
              </div>
              <p class="mt-2 text-[12px] leading-6 text-paper/88">
                {{ hotspotAnno.body }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 底部文物信息条 + 操作 -->
    <div
      class="absolute inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] animate-fade-up"
      style="animation-delay: 120ms"
    >
      <div
        class="border-t border-gold/20 bg-gradient-to-t from-ink via-ink/95 to-ink/70 backdrop-blur-md"
      >
        <!-- 简介条（可展开） -->
        <button
          v-if="currentArtifact"
          type="button"
          class="flex w-full items-start gap-3 px-4 pb-2 pt-3 text-left"
          @click="sheetExpanded = !sheetExpanded"
        >
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <h2
                class="truncate font-display text-lg tracking-[0.16em] text-paper"
              >
                {{ currentArtifact.name }}
              </h2>
              <span class="shrink-0 text-[10px] tracking-[0.2em] text-gold-dim">
                {{
                  sheetExpanded ? t('hall.collapseDetail') : t('hall.detail')
                }}
              </span>
            </div>
            <p class="mt-1 truncate text-[11px] tracking-[0.12em] text-mist">
              {{ currentArtifact.period }} · {{ currentArtifact.material }} ·
              {{ currentArtifact.site }}
            </p>
          </div>
        </button>

        <!-- 展开详情 -->
        <Transition
          enter-active-class="transition duration-300 ease-out"
          enter-from-class="opacity-0 max-h-0"
          enter-to-class="opacity-100 max-h-[45vh]"
          leave-active-class="transition duration-200 ease-in"
          leave-from-class="opacity-100 max-h-[45vh]"
          leave-to-class="opacity-0 max-h-0"
        >
          <div
            v-if="sheetExpanded && currentArtifact"
            class="max-h-[45vh] touch-pan-y overflow-y-auto overscroll-contain border-t border-gold/10 px-4 py-3"
          >
            <section class="mb-3">
              <h3 class="mb-1.5 text-[11px] tracking-[0.3em] text-cinnabar-soft">
                {{ t('hall.intro') }}
              </h3>
              <p class="text-[13px] leading-7 text-paper/85">
                {{ currentArtifact.intro }}
              </p>
            </section>
            <section class="mb-3">
              <h3 class="mb-1.5 text-[11px] tracking-[0.3em] text-cinnabar-soft">
                {{ t('hall.storyShort') }}
              </h3>
              <p class="text-[13px] leading-7 text-paper/85">
                {{ currentArtifact.story }}
              </p>
            </section>
            <section class="mb-2">
              <h3 class="mb-1.5 text-[11px] tracking-[0.3em] text-cinnabar-soft">
                {{ t('hall.knowledge') }}
              </h3>
              <ol class="space-y-2 text-[13px] leading-6 text-paper/85">
                <li
                  v-for="(point, i) in currentArtifact.knowledge"
                  :key="i"
                  class="flex gap-2"
                >
                  <span class="mt-0.5 shrink-0 text-gold">{{ i + 1 }}.</span>
                  <span>{{ point }}</span>
                </li>
              </ol>
            </section>
            <div class="mt-3 flex gap-2">
              <button
                type="button"
                class="flex-1 border border-gold/30 py-2.5 text-xs tracking-[0.15em] text-mist active:border-gold active:text-gold"
                @click.stop="onListen"
              >
                {{ t('hall.listen') }}
              </button>
              <button
                type="button"
                class="flex-1 border border-cinnabar/55 bg-cinnabar/20 py-2.5 text-xs tracking-[0.15em] text-paper active:bg-cinnabar/30"
                @click.stop="onCollect"
              >
                {{ collected ? t('hall.collected') : t('hall.collectShort') }}
              </button>
            </div>
          </div>
        </Transition>

        <!-- 切换 + 工具 -->
        <div class="flex items-center justify-between gap-2 px-3 pb-2 pt-1">
          <button
            type="button"
            class="min-w-[4.5rem] py-2 text-sm tracking-[0.15em] text-mist disabled:opacity-30"
            :disabled="!canPrev"
            @click="goPrev"
          >
            {{ t('hall.prev') }}
          </button>
          <div class="flex max-w-[40%] flex-wrap items-center justify-center gap-1.5">
            <button
              v-for="(item, idx) in filteredArtifacts"
              :key="item.id"
              type="button"
              class="h-1.5 w-1.5 rounded-full"
              :class="idx === currentIndex ? 'bg-cinnabar' : 'bg-gold/30'"
              @click="selectArtifact(item.id)"
            />
          </div>
          <button
            type="button"
            class="min-w-[4.5rem] py-2 text-right text-sm tracking-[0.15em] text-mist disabled:opacity-30"
            :disabled="!canNext"
            @click="goNext"
          >
            {{ t('hall.next') }}
          </button>
        </div>

        <div
          class="grid grid-cols-4 gap-1.5 border-t border-gold/10 px-3 py-2.5"
        >
          <button
            type="button"
            class="border border-gold/30 bg-ink/40 py-2 text-[11px] tracking-[0.12em] text-mist active:border-gold active:text-gold"
            @click="onResetView"
          >
            {{ t('hall.resetShort') }}
          </button>
          <button
            type="button"
            class="border border-gold/30 bg-ink/40 py-2 text-[11px] tracking-[0.12em] text-mist active:border-gold active:text-gold"
            @click="onFocusDetail"
          >
            {{ t('hall.focusShort') }}
          </button>
          <button
            type="button"
            class="border bg-ink/40 py-2 text-[11px] tracking-[0.12em]"
            :class="
              autoRotate
                ? 'border-cinnabar/60 text-cinnabar-soft'
                : 'border-gold/30 text-mist active:border-gold active:text-gold'
            "
            @click="toggleAutoRotate"
          >
            {{
              autoRotate ? t('hall.stopRotateShort') : t('hall.rotateShort')
            }}
          </button>
          <button
            type="button"
            class="border bg-ink/40 py-2 text-[11px] tracking-[0.12em]"
            :class="
              isRoaming
                ? 'border-cinnabar/60 text-cinnabar-soft'
                : 'border-gold/30 text-mist active:border-gold active:text-gold'
            "
            @click="toggleRoaming"
          >
            {{ isRoaming ? t('hall.stopRoamShort') : t('hall.roamShort') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import LanguageSwitch from '@/components/LanguageSwitch/index.vue';
import {
  CATEGORIES,
  type ArtifactCategoryId,
} from '@/data/museumArtifacts';
import {
  DEFAULT_MOBILE_ARTIFACT_ID,
  useMuseumHall,
} from '@/composables/useMuseumHall';

const { t } = useI18n();
const showCategory = ref(false);
const sheetExpanded = ref(false);

const {
  activeCategory,
  autoRotate,
  isRoaming,
  showCourtCaption,
  collected,
  hotspotAnno,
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
} = useMuseumHall({
  canvasSelector: '#museum-canvas-mobile',
  initialArtifactId: DEFAULT_MOBILE_ARTIFACT_ID,
  focusOnInit: true,
});

const onPickCategory = (id: ArtifactCategoryId) => {
  onSelectCategory(id);
};

watch(currentArtifact, () => {
  // 换件时收起详情，避免挡住舞台
  sheetExpanded.value = false;
});
</script>
