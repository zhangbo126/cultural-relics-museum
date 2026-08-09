<template>
  <div
    class="inline-flex items-center border border-gold/40 bg-ink/50 p-0.5 text-[11px] tracking-[0.18em] backdrop-blur-sm"
    role="group"
    :aria-label="locale === 'zh-CN' ? '语言切换' : 'Language'"
  >
    <button
      type="button"
      class="cursor-pointer px-2.5 py-1 transition-colors duration-300"
      :class="
        locale === 'zh-CN'
          ? 'bg-cinnabar/25 text-cinnabar-soft'
          : 'text-mist/70 hover:text-paper'
      "
      :aria-pressed="locale === 'zh-CN'"
      :title="t('lang.switchToZh')"
      @click="switchTo('zh-CN')"
    >
      {{ t('lang.zh') }}
    </button>
    <button
      type="button"
      class="cursor-pointer px-2.5 py-1 transition-colors duration-300"
      :class="
        locale === 'en-US'
          ? 'bg-cinnabar/25 text-cinnabar-soft'
          : 'text-mist/70 hover:text-paper'
      "
      :aria-pressed="locale === 'en-US'"
      :title="t('lang.switchToEn')"
      @click="switchTo('en-US')"
    >
      {{ t('lang.en') }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { setAppLocale } from '@/i18n';
import type { AppLocale } from '@/i18n/types';

const { locale, t } = useI18n();

const switchTo = (next: AppLocale) => {
  if (locale.value === next) return;
  setAppLocale(next);
};
</script>
