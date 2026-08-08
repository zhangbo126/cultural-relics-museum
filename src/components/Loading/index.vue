<template>
  <div
    id="loading-component"
    v-show="loading"
    class="fixed inset-0 z-[2000] h-full w-full backdrop-blur-[8px]"
  >
    <div class="flex h-full w-full items-center justify-center bg-black/50">
      <div class="w-[360px] p-[30px] text-center">
        <img
          src="@/assets/image/loading.svg"
          class="mx-auto h-[120px] w-[120px]"
          alt=""
        />
        <div v-if="percentage > 0" class="mb-[15px] text-lg text-white">
          已加载 <b class="text-[#ff5f6d]">{{ percentage }}</b> %
          <div
            class="mt-2.5 h-1.5 w-full overflow-hidden rounded-[3px] bg-white/20"
          >
            <div
              class="h-full rounded-[3px] bg-gradient-to-r from-[#ff5f6d] to-[#ffc371] transition-[width] duration-300 ease-in-out"
              :style="{ width: `${percentage}%` }"
            />
          </div>
        </div>
        <div class="text-sm text-white/70">{{ loadingText }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const { percentage, loading, loadingText } = defineProps({
  percentage: {
    type: [Number],
    default: 0,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  loadingText: {
    type: String,
    default: '首次加载需要较长时间，请耐心等待...',
  },
});
</script>
