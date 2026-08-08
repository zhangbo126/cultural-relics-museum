# 中国古文物数字博物馆

> **国风 VibeCoding · 让文物活起来**
>
> 工程名：`ThreeFlow`　｜　主题：「夜馆 · 朱金」　｜　技术栈：Vue 3 · Three.js · Vite

一座不必买票、也不必踮脚隔着玻璃凝视的数字展厅。十五件藏品环陈于「圜丘」之上，青铜的锈绿、唐俑的彩绘、玉佩的温润，在浏览器里被重新点亮——你可以绕场漫游，也可以凑近看纹饰上的一枚热点。

本项目以 WebGL / Three.js 构建沉浸式观展体验，并提供 **PC 三栏展厅** 与 **移动端全屏展厅** 双端适配，适合作为数字文博、国风 3D、Three.js 交互学习与二次创作的起点。

---

## 界面预览

![中国古文物数字博物馆 · 数字展厅界面示意](./docs/images/museum-hall-ui.png)

> 示意：顶栏品牌与导航 · 左侧分类与本类藏品 · 中央「圜丘 · 环陈」三维展厅 · 右侧文物介绍与讲解区。

---

## 项目简介

传统博物馆受物理空间与开放时间限制；数字博物馆则可以把「礼器旁的沉默」变成「可旋转、可漫游、可标注」的对话。本仓库当前主产品路径是 **中国古文物数字博物馆**：

| 维度 | 说明 |
|------|------|
| 观展形态 | 椭圆环陈展厅（圜丘布局），展台 + GLB 文物模型 |
| 交互 | 点击选件、Orbit 旋转缩放、相机聚焦、自动旋转、展厅漫游 |
| 内容 | 分类导航、年代 / 材质 / 出土地、简介 · 故事 · 知识点、细节热点 |
| 端形态 | `/pc` 桌面三栏；`/m` 移动全屏；根路径按设备自动分流 |
| 视觉气质 | 深褐夜馆底、朱金点缀、宋体感标题（Noto Serif SC / 站酷小薇） |

仓库仍保留工程名 **ThreeFlow**，以及历史构建快照 `study/`、`preview.html` 等编辑器时代痕迹——它们像展厅库房里的旧图纸：可对照，但不再是当前观众入口。

---

## 核心功能

### 三维展厅

- **圜丘 · 环陈**：椭圆引导轨、径向光轨、中庭光池与「古」印章意象，营造仪式感中庭
- **HDR 环境反射**：使用 `public/hdr/` 提升金属与釉面质感（作环境贴图，非背景天空）
- **模型管线**：GLTF + Draco + KTX2/Basis + Meshopt；占位体先出壳，真模型渐进替换
- **灯光体系**：环境光 + 主向光（阴影）+ 轮廓光 + 中庭点光 + 展台局部光

### 观展交互

- **点击文物 / 展台** 切换当前藏品，右侧（或移动底栏）同步文案
- **上一件 / 下一件**、**重置视角**、**聚焦细节**
- **自动旋转**：选中模型缓缓自转，便于观看周身纹饰
- **展厅漫游**：相机按藏品列表依次飞抵，适合「导览员」式浏览
- **Sketchfab 风格热点**：聚焦后显示编号点，点击弹出细节解说

### 内容与双端

- **十大分类**：青铜礼器、陶俑塑像、陶瓷器皿、玉石珍宝、佛教造像、纺织服饰、钱币印章、文房清供、古代兵器……
- **十五件 mock 藏品**（含简介、前世今生、知识点）
- **图鉴收藏**（本地态占位）、**听讲解**（交互占位，可接音频）
- **设备分流**：UA / 视口 / 触控粗指针识别；支持 `?device=pc` / `?device=mobile` 强制

---

## 技术栈

| 层级 | 选型 |
|------|------|
| 框架 | Vue 3.5（`<script setup lang="ts">`）+ Vue Router 5 + Pinia 4 |
| 构建 | Vite 8（双 HTML 入口：`index` / `preview`）、TypeScript、pnpm |
| 3D | Three.js r185、OrbitControls、CSS2DRenderer、@tweenjs/tween.js |
| UI | Element Plus（全局 `size: 'small'`）、Tailwind CSS v4、遗留 SCSS |
| 工程化 | ESLint · Prettier · Stylelint · Husky · lint-staged · Commitlint |
| 包管理 | **pnpm**（请勿混用 npm/yarn 以免锁文件漂移） |

路径别名：`@/` → `src/`。

---

## 快速开始

### 环境要求

- **Node.js** ≥ 18（推荐 20+）
- **pnpm** ≥ 8（本仓库开发环境曾使用 pnpm 10.x）

若尚未安装 pnpm：

```bash
npm install -g pnpm
```

### 安装依赖

```bash
pnpm install
```

### 本地开发

```bash
pnpm dev
# 等价：pnpm serve
```

默认配置（见 `vite.config.ts`）：

- 地址：`http://localhost:1000`
- `host: 0.0.0.0`（局域网可访问）
- 启动后自动 `open` 浏览器

常用页面：

| 地址 | 说明 |
|------|------|
| `http://localhost:1000/` | 按设备跳转 `/pc` 或 `/m` |
| `http://localhost:1000/pc` | PC 数字展厅 |
| `http://localhost:1000/m` | 移动数字展厅 |
| `http://localhost:1000/pc?device=mobile` | 强制按移动逻辑纠正路由（见 `device.ts`） |

### 构建与预览

```bash
# 类型检查 + 构建（读取当前 mode 环境变量）
pnpm build

# 生产模式构建（base=/museum/，输出目录 museum）
pnpm build:pro

# 预览构建产物
pnpm preview
```

生产环境变量见 `.env.production`：

```env
VITE_APP_BASE_URL ='/museum/'
VITE_APP_BUILD_NAME ='museum'
```

部署时请将站点挂在 `/museum/` 子路径下，或同步修改 `VITE_APP_BASE_URL`。

### 代码质量

```bash
pnpm lint
pnpm lint:fix
pnpm lint:stylelint
```

提交信息遵循 Conventional Commits（`feat` / `fix` / `docs` / …），由 Commitlint + Husky 校验。

---

## 目录导览

```text
CulturalRelicsMuseum/
├── index.html                 # 博物馆主入口（展厅启幕中）
├── preview.html               # 历史 ThreeFlow 预览壳（同挂 main.ts）
├── public/
│   ├── threeFile/glb/         # 15 件展品 GLB
│   ├── hdr/                   # 环境贴图
│   ├── draco/ · basis/        # 解码 / 转码资源
│   └── image/                 # loading、历史 demo 图等
├── docs/images/               # 文档用界面图
├── study/                     # 旧版 ThreeFlow 构建快照（非当前源码）
└── src/
    ├── main.ts
    ├── router/                # /pc · /m 设备分流
    ├── data/
    │   ├── museumArtifacts.ts # 分类、导航、15 件文物文案
    │   └── museumHotspots.ts  # 细节热点文案
    ├── composables/
    │   └── useMuseumHall.ts   # 展厅生命周期与交互（PC/移动共用）
    ├── utils/
    │   ├── museumScene.ts     # ★ 博物馆 Three 场景核心
    │   ├── artifactHotspots.ts
    │   ├── device.ts          # PC / 移动识别
    │   └── threeScene.ts      # 遗留编辑器宿主（当前路由未挂载）
    ├── views/
    │   ├── viewPage/          # PC 展厅
    │   └── viewPageMobile/    # 移动展厅
    ├── store/                 # sceneApi → MuseumScene
    ├── components/Loading/    # v-zLoading 等
    └── style/                 # Tailwind 主题 · reset · iconFont
```

若你只想读懂「观众看到的那一层」，建议按这条线走：

`museumArtifacts.ts` → `useMuseumHall.ts` → `museumScene.ts` → `views/viewPage` / `viewPageMobile`

---

## 路由与设备策略

```text
/          →  redirect → /pc 或 /m
/pc        →  PC 三栏展厅
/m         →  移动全屏展厅
/*         →  回设备首页
```

`src/utils/device.ts` 综合 UA、视口宽度（768）、触控指针类型判断端形态；查询参数可强制：

```text
?device=pc | desktop
?device=mobile | m | phone
```

路由守卫会在强制设备与当前页不匹配时纠正路径，避免「手机误入桌面布局却无法返回」的尴尬。

---

## 展品一览（Mock）

数据源：`src/data/museumArtifacts.ts`，模型：`public/threeFile/glb/glb-1.glb` … `glb-15.glb`。

| 藏品 | 分类意象 |
|------|----------|
| 乳钉纹方鼎 | 青铜礼器 · 移动端默认聚焦 |
| 饕餮纹青铜觚、青铜爵 | 礼器与酒器 |
| 越王勾践剑 | 古代兵器 |
| 唐代明光铠、跪射俑、彩绘仕女俑 | 甲胄与陶俑 |
| 青花人物盖罐 | 陶瓷器皿 |
| 玉龙佩 | 玉石珍宝 |
| 石雕禅定佛坐像、鎏金莲座佛坐像 | 佛教造像 |
| 唐式齐胸襦裙 | 纺织服饰 |
| 开元通宝、崇宁重宝 | 钱币印章 |
| 端砚 | 文房清供 |

每一件都配有 **简介 / 故事（前世今生）/ 知识点**，热点文案见 `museumHotspots.ts`。替换模型或改文案时，优先改这两处数据文件，场景逻辑可少动。

---

## 使用建议（给观众，也给开发者）

### 作为观众

1. 打开展厅，先在总览位感受「圜丘 · 环陈」的空间秩序  
2. 点击一件器物，读右侧（或底栏）的年代与故事  
3. 点「聚焦细节」，再点序号热点，看纹饰与工艺解说  
4. 试试「展厅漫游」——像请了一位不会催你合影的导览员  

### 作为开发者

1. 新文物：在 `ARTIFACTS` 增加条目，放入对应 `glb`，按需补热点  
2. 调光与布局：集中在 `museumScene.ts`（环陈半径、灯光强度、漫游位姿）  
3. 改 UI 文案与布局：`viewPage` / `viewPageMobile`，样式优先 Tailwind utility  
4. 注意移动端阴影分辨率等已做降级，改画质时记得两端都点一点  

---

## 设计小记：「夜馆 · 朱金」

我们刻意避开「又一个紫色科技大屏」。夜馆不是黑暗，是让器物自己发光；朱金不是土豪金，是殿宇梁柱上那一丝被岁月磨过的暖色。加载页写着「展厅启幕中」——像幕布拉开前的半息，而不是冷冰冰的 `Loading...`。

顶栏印章「馆」、中庭印章「古」，是两枚小小的文化锚点：提醒用户，这不只是模型浏览器，而是一次被编排过的遇见。

---

## 关于 ThreeFlow 与 `study/`

| 条目 | 现状 |
|------|------|
| `package.json` name | 仍为 `ThreeFlow` |
| `preview.html` | 标题仍为「ThreeFlow(3D场景编辑器)」，运行时与主站同入口 |
| `public/image/demo-*.png` | 历史编辑器界面截图 |
| `study/` | 旧编辑器构建产物快照，便于对照，**不是**当前博物馆源码树 |
| `src/utils/threeScene.ts` 等 | 编辑器时代遗留类型 / 宿主，当前路由未挂载场景编辑 UI |

若你从更早的 ThreeFlow 场景编辑器分支而来：相机漫游列表 hover、左右属性面板等能力**不在**本博物馆主路径中；相关约定与 patch 可能留在 `.cursor/` 工作区备忘里，移植时请以目标分支实码为准。

---

## 脚本速查

| 命令 | 作用 |
|------|------|
| `pnpm dev` / `pnpm serve` | 本地开发（端口 1000） |
| `pnpm build` | 类型检查 + 构建 |
| `pnpm build:pro` | 生产模式构建 → `museum/` |
| `pnpm preview` | 预览构建结果 |
| `pnpm lint` / `lint:fix` | ESLint |
| `pnpm lint:stylelint` | Stylelint |

---

## 开源协议

本项目采用 **[木兰宽松许可证第 2 版（Mulan PSL v2）](./LICENSE)**，完全开源、免费使用。

你可以自由地使用、复制、修改、分发本软件（含商用），无需开源你的衍生作品；分发时保留许可证副本与相关声明即可。详见 [`LICENSE`](./LICENSE)。

---

## 作者与致谢

- Author：`answer`（见 `package.json`）
- 三维生态：Three.js、Draco、Basis/KTX2、Meshopt 等开源组件
- 字体：Google Fonts · Noto Serif SC · ZCOOL XiaoWei

文物不会自己走到屏幕里——是代码、光影与一点点对「礼」的敬意，把它们请了回来。欢迎 Star、Issue，也欢迎你把更多馆藏写进 `ARTIFACTS`，让这座夜馆继续向外生长。

---

<p align="center">
  <sub>中国古文物数字博物馆 · ThreeFlow · 让文物活起来</sub>
</p>
