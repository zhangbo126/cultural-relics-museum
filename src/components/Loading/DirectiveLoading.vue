<template>
  <div
    id="directive-loading-mark"
    class="fixed inset-0 top-0 left-0 z-[2000] h-full w-full backdrop-blur-[8px]"
  >
    <div
      class="flex h-full w-full items-center justify-center bg-black/50 transition-opacity duration-300"
    >
      <div class="w-[200px] text-center">
        <img src="@/assets/image/loading.svg" class="mx-auto" alt="" />
        <div class="text-center text-sm text-[#ff7c81]">加载中...</div>
      </div>
    </div>
  </div>
</template>
