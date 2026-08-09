import {
  ARTIFACTS,
  type ArtifactItem,
} from '@/data/museumArtifacts';
import { ARTIFACTS_EN } from '@/data/museumArtifacts.en';
import type { AppLocale } from '@/i18n/types';

/** 按当前语言解析文物文案（中文为源数据，英文按 id 覆盖） */
export function localizeArtifact(
  item: ArtifactItem,
  locale: AppLocale
): ArtifactItem {
  if (locale === 'zh-CN') return item;
  const en = ARTIFACTS_EN[item.id];
  if (!en) return item;
  return { ...item, ...en };
}

export function localizeArtifacts(
  items: ArtifactItem[],
  locale: AppLocale
): ArtifactItem[] {
  return items.map((item) => localizeArtifact(item, locale));
}

export function getLocalizedArtifactById(
  id: string,
  locale: AppLocale
): ArtifactItem | undefined {
  const item = ARTIFACTS.find((a) => a.id === id);
  return item ? localizeArtifact(item, locale) : undefined;
}
