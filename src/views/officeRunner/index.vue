<template>
  <div
    class="relative h-[100dvh] w-screen overflow-hidden select-none overscroll-none bg-[#7ec8ff] font-sans"
  >
    <div id="runner-canvas" class="absolute inset-0 touch-none" />

    <!-- HUD -->
    <div
      v-if="phase === 'playing' || phase === 'failed' || phase === 'won'"
      class="pointer-events-none absolute inset-x-0 top-0 z-20 pt-[env(safe-area-inset-top)]"
    >
      <div class="flex items-start justify-between gap-3 px-4 pb-3 pt-3">
        <div
          class="rounded-2xl bg-white/85 px-3 py-2 shadow-[0_8px_24px_rgba(15,23,42,0.12)] backdrop-blur-md"
        >
          <p class="text-[11px] tracking-widest text-slate-500">容错</p>
          <div class="mt-1 flex gap-1.5">
            <span
              v-for="i in maxHits"
              :key="i"
              class="inline-flex h-7 w-7 items-center justify-center rounded-full text-sm"
              :class="
                i <= maxHits - hits
                  ? 'bg-orange-400 text-white'
                  : 'bg-slate-200 text-slate-400'
              "
            >
              工
            </span>
          </div>
        </div>
        <div
          class="min-w-0 flex-1 rounded-2xl bg-white/85 px-3 py-2 shadow-[0_8px_24px_rgba(15,23,42,0.12)] backdrop-blur-md"
        >
          <div
            class="flex items-center justify-between text-[11px] text-slate-500"
          >
            <span>家</span>
            <span>距公司 {{ Math.ceil(distanceLeft) }} 米</span>
            <span>公司</span>
          </div>
          <div class="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
            <div
              class="h-full rounded-full bg-gradient-to-r from-orange-400 to-amber-300 transition-[width] duration-200"
              :style="{ width: `${Math.round(progress * 100)}%` }"
            />
          </div>
        </div>
      </div>
      <p
        v-if="lastHitLabel && phase === 'playing'"
        class="text-center text-sm font-medium text-rose-600 drop-shadow"
      >
        撞到{{ lastHitLabel }}！再撞一次就迟到
      </p>
    </div>

    <!-- 开始页：上下留文案，中间透出 3D 街道 -->
    <div
      v-if="phase === 'idle'"
      class="absolute inset-0 z-30 flex flex-col justify-between"
    >
      <div
        class="bg-gradient-to-b from-slate-950/85 via-slate-950/40 to-transparent px-6 pb-10 pt-[calc(env(safe-area-inset-top)+1.5rem)] text-center"
      >
        <p
          class="inline-block rounded-full bg-white/90 px-3 py-1 text-[11px] tracking-[0.35em] text-orange-600"
        >
          COMMUTE RUSH
        </p>
        <h1
          class="mt-4 font-display text-[42px] leading-tight tracking-wide text-white drop-shadow-[0_4px_0_#ea580c,0_10px_24px_rgba(0,0,0,0.45)]"
        >
          疯狂的打工人
        </h1>
        <p class="mt-3 text-sm leading-6 text-white/95 drop-shadow">
          早八将至，从家冲到公司。路上全是生活的障碍：
          <br />
          交警、城管、红灯车、小朋友、老人家、外卖骑手、出租车
        </p>
        <p v-if="!hasWebGL" class="mt-3 text-xs text-amber-200">
          当前环境无法创建 WebGL 画布，玩法仍可运行；请用手机查看卡通 3D 画面
        </p>
      </div>

      <div
        class="bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent px-6 pt-10 pb-[calc(env(safe-area-inset-bottom)+2rem)]"
      >
        <div class="mx-auto w-full max-w-sm">
          <button
            type="button"
            class="w-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 py-3.5 text-lg font-semibold tracking-widest text-white shadow-[0_10px_0_#c2410c] active:translate-y-1 active:shadow-[0_6px_0_#c2410c]"
            @click="startGame"
          >
            开始上班
          </button>
          <div
            class="mt-5 grid grid-cols-3 gap-2 text-center text-[11px] leading-5 text-white/90"
          >
            <p class="rounded-2xl bg-slate-900/55 px-2 py-2 backdrop-blur-sm">
              左右滑
              <br />
              换车道
            </p>
            <p class="rounded-2xl bg-slate-900/55 px-2 py-2 backdrop-blur-sm">
              上滑
              <br />
              跳跃
            </p>
            <p class="rounded-2xl bg-slate-900/55 px-2 py-2 backdrop-blur-sm">
              下滑
              <br />
              俯冲
            </p>
          </div>
          <p class="mt-3 text-center text-xs text-white/85">
            累计碰到两次障碍物即判定迟到失败 · 越靠近公司障碍越多
          </p>
        </div>
      </div>
    </div>

    <!-- 失败 / 打卡成功 -->
    <div
      v-if="phase === 'failed' || phase === 'won'"
      class="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/45 px-6 backdrop-blur-[2px]"
    >
      <div
        class="w-full max-w-sm rounded-[28px] bg-white p-6 text-center shadow-[0_20px_50px_rgba(15,23,42,0.25)]"
      >
        <p class="text-4xl">{{ phase === 'won' ? '🎉' : '⏰' }}</p>
        <h2 class="mt-2 font-display text-3xl text-slate-800">
          {{ phase === 'won' ? '卡点成功！' : '迟到了！' }}
        </h2>
        <p class="mt-2 text-sm leading-6 text-slate-500">
          <template v-if="phase === 'won'">
            一路躲过交警城管和早高峰，工牌已打上。
          </template>
          <template v-else>
            撞到{{ lastHitLabel || '障碍' }}太多次，今日未打卡。
          </template>
        </p>
        <button
          type="button"
          class="mt-5 w-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 py-3 text-base font-semibold tracking-widest text-white shadow-[0_8px_0_#c2410c] active:translate-y-1 active:shadow-[0_4px_0_#c2410c]"
          @click="retryGame"
        >
          {{ phase === 'won' ? '再通勤一次' : '再跑一次' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useOfficeRunner } from '@/composables/useOfficeRunner';

const {
  phase,
  hits,
  maxHits,
  progress,
  distanceLeft,
  lastHitLabel,
  hasWebGL,
  startGame,
  retryGame,
} = useOfficeRunner('#runner-canvas');
</script>
