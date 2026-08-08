---
name: threejs-community-skills
description: >-
  Catalog of popular GitHub / skills.sh Three.js agent skills and install
  commands. Use when the user asks for mainstream Three.js skills, WebGPU/TSL
  guidance, game/graphics skill packs, or wants to install community skills.
---

# 主流 Three.js Agent Skills（GitHub / skills.sh）

本仓库自用规范见 `threejs-scene-modules`（`MuseumScene` / `useMuseumHall`）。下列为社区热门包，可按需安装；**安装前确认与本项目 WebGL + Vue 展厅架构兼容**（多数游戏/WebGPU skill 不直接替换 `museumScene`）。

## 推荐优先级（按热度与通用性）

| Skill / Repo | Stars / Installs（约） | 适用场景 | 安装 |
|--------------|------------------------|----------|------|
| [dgreenheck/webgpu-claude-skill](https://github.com/dgreenheck/webgpu-claude-skill) → `webgpu-threejs-tsl` | ~1.1k ★ / ~900+ installs | WebGPU、TSL、NodeMaterial、compute、后处理 | `npx skills add https://github.com/dgreenheck/webgpu-claude-skill --skill webgpu-threejs-tsl` |
| [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | ~1.2k ★ | 可玩浏览器 3D 游戏、玩法/画面/UI/QA | clone 或按该仓库 README 安装 skills |
| [scottstts/Threejs-Awesome-Graphics-Agent-Skills](https://github.com/scottstts/Threejs-Awesome-Graphics-Agent-Skills) | ~535 ★ | 高质量场景/游戏画面表现 | 按仓库 README |
| [freshtechbro/claudedesignskills](https://github.com/freshtechbro/claudedesignskills) → `threejs-webgl` | ~641 ★ / ~2.5k installs | 通用 WebGL/WebGPU Three 基础 | `npx skills add https://github.com/freshtechbro/claudedesignskills --skill threejs-webgl` |
| [cloudai-x/threejs-skills](https://github.com/cloudai-x/threejs-skills) → `threejs-shaders` | ~2.8k ★ / ~7k installs | GLSL ShaderMaterial | `npx skills add https://github.com/cloudai-x/threejs-skills --skill threejs-shaders` |
| [chongdashu/vibejam-starter-pack](https://github.com/chongdashu/vibejam-starter-pack) | ~143 ★ | Three.js + Phaser vibe jam 起步 skills | 按仓库 README |
| [linegel/threejs-complete-set-of-skill](https://github.com/linegel/threejs-complete-set-of-skill) | 较小但专题深 | WebGPU/TSL 海洋/云/行星等高级效果集 | 按仓库 README |
| [full-stack-skills/threejs-skills](https://github.com/full-stack-skills/threejs-skills) → `threejs-materials` | 材料向 | PBR / map slots / 透明度 | `npx skills add https://github.com/full-stack-skills/threejs-skills --skill threejs-materials` |

数据来自 GitHub / [skills.sh](https://www.skills.sh) 检索（会随时间变化）。

## 与本项目怎么选

| 需求 | 建议 |
|------|------|
| 展厅场景、dispose、composable | **只用** 本仓库 `threejs-scene-modules` |
| 自定义 GLSL / 后处理实验 | 可加 `threejs-shaders` 或 awesome-graphics |
| 明确上 WebGPU + TSL | 加 `webgpu-threejs-tsl`（与当前 WebGL 主路径并行，勿混用同一 renderer） |
| 独立小游戏 / jam | `threejs-game-skills` / `vibejam-starter-pack` |

## Cursor 安装注意

- 项目级目录：`.cursor/skills/<name>/SKILL.md`
- 也可用 Cursor Settings → Rules → Remote Rule (GitHub) 引入带 `.cursor/rules` 的仓库（如 `webgpu-claude-skill` 同时提供 rules shim）
- 安装命令在仓库根目录执行；装完确认 `name` 与文件夹名一致

## Agent 行为

用户要「装社区 Three skill」时：

1. 按上表确认目标 skill
2. 运行对应 `npx skills add …`（需网络）
3. 说明是否与现有 `WebGLRenderer` 冲突
4. **不要**把游戏 skill 的目录结构强行套进本博物馆展厅，除非用户要求
