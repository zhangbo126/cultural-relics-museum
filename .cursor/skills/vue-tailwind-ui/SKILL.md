---
name: vue-tailwind-ui
description: >-
  Implements Vue SFC UI with Tailwind CSS v4 in this museum/ThreeFlow project.
  Use when creating or restyling views/components, converting SCSS to Tailwind,
  or working on Loading, panels, layouts, or page chrome.
---

# Vue + Tailwind UI

## When to use

- 新建/改版 `src/views/**`、`src/components/**`、`src/layouts/**`
- 把 `index.scss` 嵌套样式迁到 utility class
- Loading、遮罩、进度条、简单面板布局

## Stack facts

- Tailwind **v4** via `@tailwindcss/vite`；入口 `src/style/tailwind.css` → `@import 'tailwindcss'`
- 已在 `main.ts` 全局引入，组件内勿重复 import
- Element Plus 负责表单/弹窗/消息；布局与视觉层次用 Tailwind

## Workflow

1. 用 `<script setup lang="ts">`；props 用 `defineProps`（可带 default）
2. 布局/间距/颜色/字号写在 `class`；仅动态值用 `:style`
3. 不要新建同目录 `index.scss`（除非关键帧/Element `:deep` 必须）
4. 文案保持中文
5. 若整文件已无 SCSS，删除 `<style … src="./index.scss">` 与 `index.scss`

## Loading 参考模式

```vue
<template>
  <div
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
          <div class="mt-2.5 h-1.5 w-full overflow-hidden rounded-[3px] bg-white/20">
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
```

## SCSS 仍可用的边界

- `src/style/` 全局 reset / iconFont
- 复杂 `@keyframes`（可放全局或极少量 scoped）
- Element Plus 主题/深度选择器覆盖
