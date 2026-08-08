/** 设备检测：用于入口分流 PC / 手机展厅页 */

const MOBILE_UA_RE =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|HarmonyOS/i;

/** 视口宽度阈值（与常见平板横屏边界对齐） */
export const MOBILE_BREAKPOINT = 768;

export type DeviceType = 'pc' | 'mobile';

/**
 * 判断当前是否为移动端（优先 query 强制，其次 UA + 视口 + 触控）
 */
export function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;

  const forced = getForcedDevice();
  if (forced) return forced === 'mobile';

  const ua = navigator.userAgent || '';
  const byUA = MOBILE_UA_RE.test(ua);
  const byWidth = window.matchMedia(
    `(max-width: ${MOBILE_BREAKPOINT}px)`
  ).matches;
  const byCoarse =
    navigator.maxTouchPoints > 0 &&
    window.matchMedia('(pointer: coarse)').matches &&
    window.innerWidth <= 1024;

  // 手机/平板竖屏：宽度优先；带 Mobile UA 的窄屏设备也算移动端
  if (byWidth) return true;
  if (byUA && window.innerWidth < 1024) return true;
  if (byCoarse && byUA) return true;
  return false;
}

export function getDeviceType(): DeviceType {
  return isMobileDevice() ? 'mobile' : 'pc';
}

/** 支持 ?device=pc|mobile 强制指定，便于调试 */
export function getForcedDevice(): DeviceType | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = new URLSearchParams(window.location.search)
      .get('device')
      ?.toLowerCase();
    if (raw === 'pc' || raw === 'desktop') return 'pc';
    if (raw === 'mobile' || raw === 'm' || raw === 'phone') return 'mobile';
  } catch {
    /* ignore */
  }
  return null;
}

/** 根据设备返回目标路由 path */
export function getDeviceHomePath(): '/pc' | '/m' {
  return isMobileDevice() ? '/m' : '/pc';
}
