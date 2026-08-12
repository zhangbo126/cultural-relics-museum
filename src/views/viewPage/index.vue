<template>
  <div
    class="relative h-screen w-screen overflow-hidden bg-ink font-serif text-paper museum-grain"
  >
    <!-- 氛围底光 -->
    <div
      class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,rgba(184,59,46,0.14)_0%,transparent_55%),radial-gradient(ellipse_at_80%_80%,rgba(196,163,90,0.08)_0%,transparent_45%)]"
    />
    <div
      class="pointer-events-none absolute inset-0 opacity-[0.07] museum-lattice"
    />

    <!-- 顶栏 -->
    <header
      class="relative z-20 flex h-14 items-center justify-between border-b border-gold/25 bg-lacquer/80 px-6 backdrop-blur-md animate-fade-up"
    >
      <div class="flex items-center gap-3">
        <span
          class="inline-flex h-8 w-8 items-center justify-center border border-gold/50 text-xs tracking-[0.2em] text-gold animate-seal-pulse"
          aria-hidden="true"
        >
          {{ t('brand.seal') }}
        </span>
        <div>
          <h1 class="font-display text-xl leading-none tracking-[0.12em] text-gold">
            {{ t('brand.title') }}
          </h1>
          <p class="mt-1 text-[10px] tracking-[0.35em] text-mist/80">
            {{ t('brand.tagline') }}
          </p>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-3">
        <nav class="flex items-center gap-0.5">
          <button
            v-for="item in NAV_ITEMS"
            :key="item.key"
            type="button"
            class="relative cursor-pointer whitespace-nowrap px-3.5 py-2 text-sm tracking-[0.28em] transition-colors duration-300"
            :class="
              activeNav === item.key
                ? 'text-cinnabar-soft'
                : 'text-paper/65 hover:text-paper'
            "
            @click="activeNav = item.key"
          >
            {{ t(`nav.${item.key}`) }}
            <span
              v-if="activeNav === item.key"
              class="absolute inset-x-3 -bottom-px h-px bg-gradient-to-r from-transparent via-cinnabar to-transparent"
            />
          </button>
        </nav>
        <LanguageSwitch />
      </div>
    </header>

    <!-- 主体三栏 -->
    <main
      class="relative z-10 grid h-[calc(100vh-3.5rem)] grid-cols-[240px_minmax(0,1fr)_300px] gap-3 p-3"
    >
      <!-- 左：分类导航 -->
      <aside
        class="flex min-h-0 flex-col border border-gold/20 bg-panel/70 backdrop-blur-sm animate-fade-up"
        style="animation-delay: 80ms"
      >
        <div
          class="border-b border-gold/15 px-4 py-3 text-xs tracking-[0.4em] text-gold"
        >
          {{ t('hall.categoryNav') }}
        </div>

        <ul class="flex-1 space-y-0.5 overflow-y-auto px-2 py-3">
          <li v-for="cat in CATEGORIES" :key="cat.id">
            <button
              type="button"
              class="group flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left text-sm tracking-[0.18em] transition-all duration-300"
              :class="
                activeCategory === cat.id
                  ? 'bg-cinnabar/15 text-paper'
                  : 'text-mist hover:bg-gold/5 hover:text-paper'
              "
              @click="onSelectCategory(cat.id)"
            >
              <span
                class="relative flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border transition-colors duration-300"
                :class="
                  activeCategory === cat.id
                    ? 'border-cinnabar'
                    : 'border-gold-dim group-hover:border-gold'
                "
              >
                <span
                  v-if="activeCategory === cat.id"
                  class="h-1.5 w-1.5 rounded-full bg-cinnabar"
                />
              </span>
              {{ t(`category.${cat.id}`) }}
            </button>
          </li>
        </ul>

        <div class="border-t border-gold/15 px-3 py-3">
          <div class="mb-2 text-[11px] tracking-[0.35em] text-gold-dim">
            {{ t('hall.categoryArtifacts') }}
          </div>
          <div class="grid grid-cols-4 gap-1.5">
            <button
              v-for="item in filteredArtifacts"
              :key="item.id"
              type="button"
              class="aspect-square cursor-pointer border text-[11px] tracking-widest transition-all duration-300"
              :class="
                currentArtifact?.id === item.id
                  ? 'border-cinnabar bg-cinnabar/20 text-paper'
                  : 'border-gold/20 bg-ink/40 text-mist hover:border-gold/50 hover:text-gold'
              "
              :title="item.name"
              @click="selectArtifact(item.id)"
            >
              {{ item.shortLabel }}
            </button>
          </div>
        </div>
      </aside>

      <!-- 中：3D 主舞台 -->
      <section
        class="relative flex min-h-0 flex-col border border-gold/25 bg-lacquer/50 animate-fade-up"
        style="animation-delay: 140ms"
      >
        <div
          class="pointer-events-none absolute left-3 top-3 z-10 text-[11px] tracking-[0.4em] text-gold/70"
        >
          {{ t('hall.digitalHall') }}
        </div>
        <div
          class="pointer-events-none absolute right-3 top-3 z-10 max-w-[46%] text-right text-[11px] tracking-[0.25em] text-mist/60"
        >
          {{ t('hall.clickHint') }}
        </div>

        <!-- 角饰 -->
        <span
          class="pointer-events-none absolute left-2 top-2 z-10 h-4 w-4 border-l border-t border-gold/60"
        />
        <span
          class="pointer-events-none absolute right-2 top-2 z-10 h-4 w-4 border-r border-t border-gold/60"
        />
        <span
          class="pointer-events-none absolute bottom-[7.5rem] left-2 z-10 h-4 w-4 border-b border-l border-gold/60"
        />
        <span
          class="pointer-events-none absolute bottom-[7.5rem] right-2 z-10 h-4 w-4 border-b border-r border-gold/60"
        />

        <div
          id="museum-canvas"
          class="relative min-h-0 flex-1 animate-stage-glow bg-[radial-gradient(ellipse_at_50%_60%,#2a2018_0%,#0c0a09_70%)]"
        >
          <!-- 舞台暗角：强化纵深，不拦截交互 -->
          <div
            class="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_at_50%_55%,transparent_42%,rgba(12,10,9,0.45)_100%)]"
            aria-hidden="true"
          />

          <!-- 总览态中庭字标 -->
          <Transition
            enter-active-class="transition duration-500 ease-out"
            enter-from-class="opacity-0 translate-y-1"
            enter-to-class="opacity-100 translate-y-0"
            leave-active-class="transition duration-300 ease-in"
            leave-from-class="opacity-100"
            leave-to-class="opacity-0"
          >
            <p
              v-if="showCourtCaption"
              class="pointer-events-none absolute inset-x-0 top-[42%] z-[2] -translate-y-1/2 text-center font-display text-[11px] tracking-[0.55em] text-gold/35"
            >
              {{ t('hall.courtCaption') }}
            </p>
          </Transition>

          <!-- Sketchfab 式细节标注浮层 -->
          <Transition
            enter-active-class="transition duration-300 ease-out"
            enter-from-class="opacity-0 translate-y-1 scale-[0.96]"
            enter-to-class="opacity-100 translate-y-0 scale-100"
            leave-active-class="transition duration-200 ease-in"
            leave-from-class="opacity-100 scale-100"
            leave-to-class="opacity-0 scale-[0.96]"
          >
            <div
              v-if="hotspotAnno"
              :key="`${hotspotAnno.artifactId}-${hotspotAnno.index}`"
              ref="hotspotAnnoPanelRef"
              class="pointer-events-auto absolute z-20 -translate-y-1/2"
            >
              <div
                class="relative overflow-hidden border border-gold/40 bg-lacquer/92 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-md"
              >
                <span
                  class="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-cinnabar via-gold to-cinnabar/40"
                />
                <span
                  class="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent"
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
                        class="font-display text-[15px] leading-snug tracking-[0.2em] text-gold"
                      >
                        {{ hotspotAnno.title }}
                      </h4>
                      <button
                        type="button"
                        class="shrink-0 cursor-pointer px-1 text-mist/70 transition-colors hover:text-paper"
                        :aria-label="t('hall.closeAnno')"
                        @click="closeHotspotAnno"
                      >
                        ✕
                      </button>
                    </div>
                    <p
                      class="mt-2 text-[12px] leading-6 tracking-[0.06em] text-paper/88"
                    >
                      {{ hotspotAnno.body }}
                    </p>
                    <p
                      class="mt-2.5 text-[10px] tracking-[0.28em] text-gold-dim/80"
                    >
                      {{ t('hall.hotspotGuide') }}
                    </p>
                  </div>
                </div>
              </div>
              <span
                class="absolute left-0 top-1/2 h-2.5 w-2.5 -translate-x-[55%] -translate-y-1/2 rotate-45 border-b border-l border-gold/40 bg-lacquer/92"
              />
            </div>
          </Transition>
        </div>

        <div
          v-if="isRoaming"
          class="pointer-events-none absolute inset-x-0 top-10 z-10 text-center"
        >
          <p
            class="inline-block border border-cinnabar/40 bg-ink/55 px-4 py-1.5 text-xs tracking-[0.35em] text-cinnabar-soft backdrop-blur-sm"
          >
            {{ t('hall.roamingBanner') }}
          </p>
        </div>

        <div
          class="flex items-center justify-center gap-6 border-t border-gold/15 bg-panel/60 px-4 py-3"
        >
          <button
            type="button"
            class="cursor-pointer text-sm tracking-[0.2em] text-mist transition-colors hover:text-gold disabled:cursor-not-allowed disabled:opacity-30"
            :disabled="!canPrev"
            @click="goPrev"
          >
            {{ t('hall.prev') }}
          </button>
          <div class="flex items-center gap-2">
            <button
              v-for="(item, idx) in filteredArtifacts"
              :key="item.id"
              type="button"
              class="h-1.5 w-1.5 cursor-pointer rounded-full transition-colors duration-300"
              :class="
                idx === currentIndex ? 'bg-cinnabar' : 'bg-gold/25 hover:bg-gold/50'
              "
              :title="item.name"
              @click="selectArtifact(item.id)"
            />
          </div>
          <button
            type="button"
            class="cursor-pointer text-sm tracking-[0.2em] text-mist transition-colors hover:text-gold disabled:cursor-not-allowed disabled:opacity-30"
            :disabled="!canNext"
            @click="goNext"
          >
            {{ t('hall.next') }}
          </button>
        </div>

        <div
          class="flex flex-wrap items-center justify-center gap-3 border-t border-gold/10 bg-ink/50 px-4 py-2.5"
        >
          <button
            type="button"
            class="min-w-[5.5rem] cursor-pointer border border-gold/35 bg-ink/55 px-3.5 py-1.5 text-xs tracking-[0.2em] text-mist transition-all duration-300 hover:border-gold/70 hover:bg-gold/10 hover:text-gold"
            @click="onResetView"
          >
            {{ t('hall.resetView') }}
          </button>
          <button
            type="button"
            class="min-w-[5.5rem] cursor-pointer border border-gold/35 bg-ink/55 px-3.5 py-1.5 text-xs tracking-[0.2em] text-mist transition-all duration-300 hover:border-gold/70 hover:bg-gold/10 hover:text-gold"
            @click="onFocusDetail"
          >
            {{ t('hall.focusDetail') }}
          </button>
          <button
            type="button"
            class="min-w-[5.5rem] cursor-pointer border bg-ink/55 px-3.5 py-1.5 text-xs tracking-[0.2em] transition-all duration-300"
            :class="
              autoRotate
                ? 'border-cinnabar/60 text-cinnabar-soft'
                : 'border-gold/35 text-mist hover:border-gold/70 hover:bg-gold/10 hover:text-gold'
            "
            @click="toggleAutoRotate"
          >
            {{ autoRotate ? t('hall.stopRotate') : t('hall.autoRotate') }}
          </button>
          <button
            type="button"
            class="min-w-[5.5rem] cursor-pointer border bg-ink/55 px-3.5 py-1.5 text-xs tracking-[0.2em] transition-all duration-300"
            :class="
              isRoaming
                ? 'border-cinnabar/60 text-cinnabar-soft'
                : 'border-gold/35 text-mist hover:border-gold/70 hover:bg-gold/10 hover:text-gold'
            "
            @click="toggleRoaming"
          >
            {{ isRoaming ? t('hall.stopRoaming') : t('hall.startRoaming') }}
          </button>
        </div>
      </section>

      <!-- 右：文物介绍 -->
      <aside
        class="flex min-h-0 flex-col border border-gold/20 bg-panel/70 backdrop-blur-sm animate-fade-up"
        style="animation-delay: 200ms"
      >
        <div
          class="border-b border-gold/15 px-4 py-3 text-xs tracking-[0.4em] text-gold"
        >
          {{ t('hall.artifactIntro') }}
        </div>

        <div
          v-if="currentArtifact"
          class="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div class="border-b border-gold/10 px-4 py-4">
            <h2 class="font-display text-2xl tracking-[0.2em] text-paper">
              {{ currentArtifact.name }}
            </h2>
            <dl class="mt-3 space-y-1.5 text-xs tracking-[0.12em] text-mist">
              <div class="flex gap-2">
                <dt class="shrink-0 text-gold-dim">{{ t('hall.period') }}</dt>
                <dd>{{ currentArtifact.period }}</dd>
              </div>
              <div class="flex gap-2">
                <dt class="shrink-0 text-gold-dim">{{ t('hall.material') }}</dt>
                <dd>{{ currentArtifact.material }}</dd>
              </div>
              <div class="flex gap-2">
                <dt class="shrink-0 text-gold-dim">{{ t('hall.site') }}</dt>
                <dd>{{ currentArtifact.site }}</dd>
              </div>
            </dl>
          </div>

          <div class="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
            <section>
              <h3 class="mb-2 text-xs tracking-[0.35em] text-cinnabar-soft">
                {{ t('hall.intro') }}
              </h3>
              <p class="text-[13px] leading-7 text-paper/85">
                {{ currentArtifact.intro }}
              </p>
            </section>
            <section>
              <h3 class="mb-2 text-xs tracking-[0.35em] text-cinnabar-soft">
                {{ t('hall.story') }}
              </h3>
              <p class="text-[13px] leading-7 text-paper/85">
                {{ currentArtifact.story }}
              </p>
            </section>
            <section>
              <h3 class="mb-2 text-xs tracking-[0.35em] text-cinnabar-soft">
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
          </div>

          <div class="flex flex-wrap gap-2 border-t border-gold/15 bg-ink/40 px-3 py-3">
            <button
              type="button"
              class="min-w-[30%] flex-1 cursor-pointer border border-gold/30 bg-transparent px-2 py-2.5 text-xs tracking-[0.15em] text-mist transition-all duration-300 hover:border-gold hover:text-gold"
              @click="onListen"
            >
              {{ t('hall.listen') }}
            </button>
            <button
              type="button"
              class="min-w-[30%] flex-1 cursor-pointer border border-cinnabar/55 bg-cinnabar/20 px-2 py-2.5 text-xs tracking-[0.15em] text-paper transition-all duration-300 hover:border-cinnabar-soft hover:bg-cinnabar/30"
              @click="onCollect"
            >
              {{ collected ? t('hall.collected') : t('hall.collect') }}
            </button>
            <button
              type="button"
              class="min-w-[30%] flex-1 cursor-pointer border border-gold/40 bg-gold/10 px-2 py-2.5 text-xs tracking-[0.15em] text-gold transition-all duration-300 hover:border-gold hover:bg-gold/20"
              @click="onExportModelImage"
            >
              {{ t('hall.exportImage') }}
            </button>
          </div>
        </div>
      </aside>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import LanguageSwitch from '@/components/LanguageSwitch/index.vue';
import { CATEGORIES, NAV_ITEMS } from '@/data/museumArtifacts';
import { useMuseumHall } from '@/composables/useMuseumHall';

const { t } = useI18n();
const activeNav = ref<(typeof NAV_ITEMS)[number]['key']>('hall');

const {
  activeCategory,
  autoRotate,
  isRoaming,
  showCourtCaption,
  collected,
  hotspotAnno,
  hotspotAnnoPanelRef,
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
} = useMuseumHall({ canvasSelector: '#museum-canvas' });
</script>
