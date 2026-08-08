import { defineStore } from 'pinia';
import { markRaw, shallowRef, type ShallowRef } from 'vue';
import type MuseumScene from '@/utils/museumScene';

type ModelStoreType = {
  sceneApi: ShallowRef<MuseumScene | null>;
  setSceneApi: (api: MuseumScene | null) => void;
};

/**
 * 场景宿主指针：仅 shallowRef + markRaw，禁止深度代理 Three 对象树。
 * 博物馆页优先用 composable 内 plain let；需要跨组件时再 setSceneApi。
 */
export const useSceneStore = defineStore('modelStore', (): ModelStoreType => {
  const sceneApi = shallowRef<MuseumScene | null>(
    null
  ) as ShallowRef<MuseumScene | null>;

  const setSceneApi = (api: MuseumScene | null) => {
    sceneApi.value = api ? markRaw(api) : null;
  };

  return {
    sceneApi,
    setSceneApi,
  };
});
