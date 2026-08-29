import { createRouter, createWebHistory } from 'vue-router';
import type { RouteRecordRaw } from 'vue-router';
import { getDeviceHomePath, getForcedDevice } from '@/utils/device';

const routes: Array<RouteRecordRaw> = [
  {
    path: '/',
    name: 'RenderView',
    component: () => import('@/layouts/RenderView.vue'),
    children: [
      {
        path: '',
        name: 'deviceEntry',
        redirect: (to) => ({
          path: getDeviceHomePath(),
          query: to.query,
        }),
      },
      {
        path: 'pc',
        name: 'museumPc',
        component: () => import('@/views/viewPage/index.vue'),
        meta: { device: 'pc' },
      },
      {
        path: 'm',
        name: 'museumMobile',
        component: () => import('@/views/viewPageMobile/index.vue'),
        meta: { device: 'mobile' },
      },
    ],
  },
  {
    path: '/game',
    name: 'officeRunner',
    component: () => import('@/views/officeRunner/index.vue'),
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: (to) => ({
      path: getDeviceHomePath(),
      query: to.query,
    }),
  },
];

const base = import.meta.env.VITE_APP_BASE_URL as string;

const router = createRouter({
  history: createWebHistory(base),
  routes,
});

/** 进入错误设备页时纠正（保留 ?device= 强制） */
router.beforeEach((to) => {
  const forced = getForcedDevice();
  if (forced === 'pc' && to.name === 'museumMobile') {
    return { path: '/pc', query: to.query };
  }
  if (forced === 'mobile' && to.name === 'museumPc') {
    return { path: '/m', query: to.query };
  }
  return true;
});

export default router;
