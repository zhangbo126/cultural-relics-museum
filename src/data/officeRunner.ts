/** 疯狂的打工人：通勤跑酷配置与障碍物图鉴 */

export const LANE_X = [-2.4, 0, 2.4] as const;
export const ROAD_WIDTH = 8.4;
export const SEG_LEN = 24;
export const TRACK_END = 260;
export const BASE_SPEED = 15;
export const MAX_SPEED = 26;
export const MAX_HITS = 2;
export const JUMP_SPEED = 8.8;
export const GRAVITY = 24;
export const SLIDE_DURATION = 0.52;
export const HIT_INVULN = 1.2;
export const LANE_SWITCH_TIME = 0.16;
export const PLAYER_RADIUS = 0.42;
export const WARMUP_Z = 48;
export const START_INVULN = 1.6;

export type GamePhase = 'idle' | 'playing' | 'failed' | 'won';

export type ObstacleKind =
  | 'police'
  | 'chengguan'
  | 'vehicle'
  | 'kid'
  | 'elder'
  | 'rider'
  | 'taxi'
  | 'light';

/** jump=跳过；slide=下滑穿过；lane=必须换道 */
export type DodgeType = 'jump' | 'slide' | 'lane';

export interface ObstacleDef {
  kind: ObstacleKind;
  label: string;
  dodge: DodgeType;
  /** 碰撞体高度 */
  height: number;
  /** 碰撞半宽 */
  halfWidth: number;
  /** 碰撞半深（沿跑道） */
  halfDepth: number;
  labelBg: string;
}

export const OBSTACLE_DEFS: Record<ObstacleKind, ObstacleDef> = {
  police: {
    kind: 'police',
    label: '交警',
    dodge: 'jump',
    height: 1.45,
    halfWidth: 0.42,
    halfDepth: 0.38,
    labelBg: '#1d4ed8',
  },
  chengguan: {
    kind: 'chengguan',
    label: '城管',
    dodge: 'jump',
    height: 1.48,
    halfWidth: 0.44,
    halfDepth: 0.38,
    labelBg: '#1e3a5f',
  },
  vehicle: {
    kind: 'vehicle',
    label: '红灯车',
    dodge: 'lane',
    height: 1.15,
    halfWidth: 0.72,
    halfDepth: 1.15,
    labelBg: '#b91c1c',
  },
  kid: {
    kind: 'kid',
    label: '小朋友',
    dodge: 'jump',
    height: 0.95,
    halfWidth: 0.38,
    halfDepth: 0.32,
    labelBg: '#db2777',
  },
  elder: {
    kind: 'elder',
    label: '老人家',
    dodge: 'jump',
    height: 1.15,
    halfWidth: 0.4,
    halfDepth: 0.36,
    labelBg: '#a16207',
  },
  rider: {
    kind: 'rider',
    label: '外卖骑手',
    dodge: 'lane',
    height: 1.35,
    halfWidth: 0.5,
    halfDepth: 1.05,
    labelBg: '#ea580c',
  },
  taxi: {
    kind: 'taxi',
    label: '出租车',
    dodge: 'lane',
    height: 1.2,
    halfWidth: 0.78,
    halfDepth: 1.25,
    labelBg: '#ca8a04',
  },
  light: {
    kind: 'light',
    label: '红绿灯',
    dodge: 'slide',
    height: 2.4,
    halfWidth: 0.85,
    halfDepth: 0.28,
    labelBg: '#16a34a',
  },
};

const EARLY_KINDS: ObstacleKind[] = ['kid', 'elder', 'police'];
const MID_KINDS: ObstacleKind[] = [
  'kid',
  'elder',
  'police',
  'chengguan',
  'rider',
  'vehicle',
];
const LATE_KINDS: ObstacleKind[] = [
  'chengguan',
  'rider',
  'vehicle',
  'taxi',
  'light',
  'police',
  'kid',
];

export function pickObstacleKind(progress: number): ObstacleKind {
  const pool =
    progress < 0.28 ? EARLY_KINDS : progress < 0.62 ? MID_KINDS : LATE_KINDS;
  return pool[Math.floor(Math.random() * pool.length)] ?? 'kid';
}

/** 离公司越近，单段障碍越多；始终至少留一条可过的路 */
export function obstaclesPerSegment(progress: number, z: number): number {
  if (z < WARMUP_Z) return 0;
  if (progress < 0.12) return Math.random() < 0.55 ? 1 : 0;
  if (progress < 0.35) return 1;
  if (progress < 0.62) return Math.random() < 0.6 ? 2 : 1;
  if (progress < 0.82) return Math.random() < 0.45 ? 3 : 2;
  return Math.random() < 0.55 ? 3 : 2;
}

export function isLaneOnly(kind: ObstacleKind): boolean {
  return OBSTACLE_DEFS[kind].dodge === 'lane';
}

export interface RunnerHudState {
  phase: GamePhase;
  hits: number;
  maxHits: number;
  progress: number;
  distanceLeft: number;
  speed: number;
  lastHitLabel: string;
}
