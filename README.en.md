# Chinese Ancient Artifacts Digital Museum

> **Guofeng VibeCoding · Bring relics to life**
>
> Project name: `ThreeFlow`　｜　Theme: 「Night Gallery · Vermilion & Gold」　｜　Stack: Vue 3 · Three.js · Vite

A digital hall where you need neither a ticket nor a tip-toe glance through glass. Fifteen artifacts stand in a ring upon the “Circular Mound” (圜丘): the verdigris of bronze, the polychrome of Tang figurines, the warm glow of jade—rekindled in the browser. Walk the circuit, or lean in to a single hotspot on a carved motif.

Built with WebGL / Three.js for an immersive visit, with a **three-column PC hall** and a **fullscreen mobile hall**, this repo is a solid starting point for digital heritage, Chinese-style 3D, Three.js interaction study, and remixes.

---

## UI Preview

![Chinese Ancient Artifacts Digital Museum · hall UI](./docs/images/museum-hall-ui.png)

> Shown: top brand & nav · left categories & artifacts in class · center “Circular Mound · Ring Display” 3D hall · right artifact intro & narration.

---

## About

Physical museums are bound by space and opening hours; a digital museum can turn “silence beside a ritual vessel” into a dialogue you can rotate, roam, and annotate. The main product path in this repo is the **Chinese Ancient Artifacts Digital Museum**:

| Aspect | Description |
|------|------|
| Layout | Elliptical ring hall (Circular Mound), pedestals + GLB models |
| Interaction | Click to select, Orbit rotate/zoom, camera focus, auto-rotate, hall roaming |
| Content | Category nav; era / material / findspot; intro · story · knowledge points; detail hotspots |
| Clients | `/pc` desktop three-column; `/m` mobile fullscreen; root path auto-routes by device |
| Look & feel | Deep-brown night-gallery base, vermilion–gold accents, Song-style titles (Noto Serif SC / ZCOOL XiaoWei) |

The repo still keeps the engineering name **ThreeFlow**, plus historical build snapshots such as `study/` and `preview.html`—like old blueprints in the storeroom: useful for reference, but no longer the public entrance.

---

## Core Features

### 3D Hall

- **Circular Mound · Ring Display**: elliptical guide rails, radial light tracks, central light pool, and a “古” seal motif for a ceremonial atrium
- **HDR environment reflection**: `public/hdr/` for metal and glaze (environment map, not sky background)
- **Model pipeline**: GLTF + Draco + KTX2/Basis + Meshopt; placeholders first, real models swapped in progressively
- **Lighting**: ambient + key directional (shadows) + rim + atrium point lights + per-pedestal local lights

### Visit Interaction

- **Click artifact / pedestal** to switch the current piece; right panel (or mobile bottom bar) syncs copy
- **Previous / Next**, **Reset view**, **Focus detail**
- **Auto-rotate**: selected model slowly spins for all-around ornament viewing
- **Hall roaming**: camera flies to pieces in list order—guide-style browsing
- **Sketchfab-style hotspots**: numbered points after focus; click for detail commentary

### Content & Dual Clients

- **Ten categories**: bronze ritual vessels, pottery figurines, ceramics, jade treasures, Buddhist sculpture, textiles & dress, coins & seals, scholar’s objects, ancient weapons, and more
- **Fifteen mock artifacts** (intro, origin story, knowledge points)
- **Collection atlas** (local-state placeholder), **Listen** (interaction stub, ready for audio)
- **Device routing**: UA / viewport / coarse touch pointer; force with `?device=pc` / `?device=mobile`

---

## Tech Stack

| Layer | Choice |
|------|------|
| App | Vue 3.5 (`<script setup lang="ts">`) + Vue Router 5 + Pinia 4 |
| Build | Vite 8 (dual HTML entries: `index` / `preview`), TypeScript, pnpm |
| 3D | Three.js r185, OrbitControls, CSS2DRenderer, @tweenjs/tween.js |
| UI | Element Plus (global `size: 'small'`), Tailwind CSS v4, legacy SCSS |
| Tooling | ESLint · Prettier · Stylelint · Husky · lint-staged · Commitlint |
| Package manager | **pnpm** (avoid mixing npm/yarn to keep the lockfile stable) |

Path alias: `@/` → `src/`.

---

## Quick Start

### Requirements

- **Node.js** ≥ 18 (20+ recommended)
- **pnpm** ≥ 8 (this repo has been developed with pnpm 10.x)

If pnpm is not installed:

```bash
npm install -g pnpm
```

### Install

```bash
pnpm install
```

### Develop locally

```bash
pnpm dev
# same as: pnpm serve
```

Defaults (see `vite.config.ts`):

- URL: `http://localhost:1000`
- `host: 0.0.0.0` (LAN-accessible)
- Opens the browser on start

Common pages:

| URL | Description |
|------|------|
| `http://localhost:1000/` | Device redirect to `/pc` or `/m` |
| `http://localhost:1000/pc` | PC digital hall |
| `http://localhost:1000/m` | Mobile digital hall |
| `http://localhost:1000/pc?device=mobile` | Force mobile logic / route correction (see `device.ts`) |

### Build & preview

```bash
# Typecheck + build (current mode env)
pnpm build

# Production build (base=/museum/, output dir museum)
pnpm build:pro

# Preview build output
pnpm preview
```

Production env (`.env.production`):

```env
VITE_APP_BASE_URL ='/museum/'
VITE_APP_BUILD_NAME ='museum'
```

Deploy under the `/museum/` subpath, or change `VITE_APP_BASE_URL` accordingly.

### Code quality

```bash
pnpm lint
pnpm lint:fix
pnpm lint:stylelint
```

Commit messages follow Conventional Commits (`feat` / `fix` / `docs` / …), enforced by Commitlint + Husky.

---

## Directory Guide

```text
CulturalRelicsMuseum/
├── index.html                 # Museum main entry (“Hall opening…”)
├── preview.html               # Legacy ThreeFlow preview shell (same main.ts)
├── public/
│   ├── threeFile/glb/         # 15 artifact GLBs
│   ├── hdr/                   # Environment maps
│   ├── draco/ · basis/        # Decode / transcode assets
│   └── image/                 # Loading & legacy demo images
├── docs/images/               # Docs screenshots
├── study/                     # Old ThreeFlow build snapshot (not current source)
└── src/
    ├── main.ts
    ├── router/                # /pc · /m device routing
    ├── data/
    │   ├── museumArtifacts.ts # Categories, nav, 15 artifact texts
    │   └── museumHotspots.ts  # Detail hotspot copy
    ├── composables/
    │   └── useMuseumHall.ts   # Hall lifecycle & interaction (PC/mobile shared)
    ├── utils/
    │   ├── museumScene.ts     # ★ Museum Three.js scene core
    │   ├── artifactHotspots.ts
    │   ├── device.ts          # PC / mobile detection
    │   └── threeScene.ts      # Legacy editor host (not mounted by current routes)
    ├── views/
    │   ├── viewPage/          # PC hall
    │   └── viewPageMobile/    # Mobile hall
    ├── store/                 # sceneApi → MuseumScene
    ├── components/Loading/    # v-zLoading, etc.
    └── style/                 # Tailwind theme · reset · iconFont
```

To understand what visitors see, follow:

`museumArtifacts.ts` → `useMuseumHall.ts` → `museumScene.ts` → `views/viewPage` / `viewPageMobile`

---

## Routing & Device Strategy

```text
/          →  redirect → /pc or /m
/pc        →  PC three-column hall
/m         →  Mobile fullscreen hall
/*         →  back to device home
```

`src/utils/device.ts` combines UA, viewport width (768), and coarse touch pointer; query params can force:

```text
?device=pc | desktop
?device=mobile | m | phone
```

Route guards correct the path when a forced device does not match the current page, so phones do not get stuck in the desktop layout.

---

## Artifact List (Mock)

Data: `src/data/museumArtifacts.ts`. Models: `public/threeFile/glb/glb-1.glb` … `glb-15.glb`.

| Artifact | Category cue |
|------|----------|
| Square ding with nipple pattern (乳钉纹方鼎) | Bronze ritual · default focus on mobile |
| Taotie bronze gu, bronze jue | Ritual & wine vessels |
| Sword of King Goujian of Yue | Ancient weapons |
| Tang bright armor; kneeling archer; painted court lady | Armor & pottery figurines |
| Blue-and-white figural covered jar | Ceramics |
| Jade dragon pendant | Jade treasures |
| Stone seated Buddha in meditation; gilt lotus-throne Buddha | Buddhist sculpture |
| Tang-style high-waisted ruqun | Textiles & dress |
| Kaiyuan Tongbao; Chongning Zhongbao | Coins & seals |
| Duan inkstone | Scholar’s objects |

Each piece has **intro / story (then & now) / knowledge points**; hotspot copy lives in `museumHotspots.ts`. Prefer editing these two data files when swapping models or copy—scene logic can stay untouched.

---

## Tips (for visitors and developers)

### As a visitor

1. Open the hall and take in the spatial order of “Circular Mound · Ring Display” from the overview  
2. Click a piece; read era and story in the right panel (or bottom bar)  
3. Tap “Focus detail”, then numbered hotspots for motif and craft notes  
4. Try “Hall roaming”—a guide who never rushes you for a photo  

### As a developer

1. New artifact: add an `ARTIFACTS` entry, drop in the `glb`, add hotspots as needed  
2. Lighting & layout: mostly in `museumScene.ts` (ring radius, light intensity, roam poses)  
3. UI copy & layout: `viewPage` / `viewPageMobile`; prefer Tailwind utilities  
4. Mobile already lowers shadow resolution, etc.—touch both clients when changing quality  

---

## Design Note: 「Night Gallery · Vermilion & Gold」

We deliberately avoided “yet another purple tech wall.” Night gallery is not darkness—it lets the objects glow. Vermilion–gold is not bling; it is the warm note on temple beams worn by time. The loading line says “Hall opening…”—a breath before the curtain rises, not a cold `Loading...`.

The top-bar seal 「馆」 and the atrium seal 「古」 are two small cultural anchors: this is not only a model viewer, but a staged encounter.

---

## About ThreeFlow and `study/`

| Item | Status |
|------|------|
| `package.json` name | Still `ThreeFlow` |
| `preview.html` | Title still “ThreeFlow(3D场景编辑器)”; runtime shares the main entry |
| `public/image/demo-*.png` | Legacy editor UI screenshots |
| `study/` | Old editor build snapshot for comparison—**not** the current museum source tree |
| `src/utils/threeScene.ts`, etc. | Editor-era types / host; current routes do not mount the scene editor UI |

If you come from an earlier ThreeFlow scene-editor branch: camera-roaming list hover, left/right property panels, and similar features are **not** on this museum main path; notes and patches may live under `.cursor/`—when porting, trust the target branch’s real code.

---

## Scripts Cheat Sheet

| Command | Purpose |
|------|------|
| `pnpm dev` / `pnpm serve` | Local dev (port 1000) |
| `pnpm build` | Typecheck + build |
| `pnpm build:pro` | Production build → `museum/` |
| `pnpm preview` | Preview build output |
| `pnpm lint` / `lint:fix` | ESLint |
| `pnpm lint:stylelint` | Stylelint |

---

## License

This project is licensed under the **[Mulan Permissive Software License, Version 2 (Mulan PSL v2)](./LICENSE)** — fully open source and free to use.

You may freely use, copy, modify, and distribute this software (including for commercial purposes) without being required to open-source your derivatives; when redistributing, keep a copy of the license and the required notices. See [`LICENSE`](./LICENSE) for details.

---

## Author & Acknowledgments

- Author: `answer` (see `package.json`)
- 3D ecosystem: Three.js, Draco, Basis/KTX2, Meshopt, and other open components
- Fonts: Google Fonts · Noto Serif SC · ZCOOL XiaoWei

Artifacts do not walk onto the screen by themselves—code, light, and a little respect for “ritual” invite them back. Stars and Issues welcome; so is writing more of the collection into `ARTIFACTS`, so this night gallery keeps growing outward.

---

<p align="center">
  <sub>Chinese Ancient Artifacts Digital Museum · ThreeFlow · Bring relics to life</sub>
</p>
