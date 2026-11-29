// modules/admin/adminRoutes.ts
import type { RouteLocationNormalized, RouteRecordRaw } from 'vue-router';
import { isAdminLoggedIn } from '@/utils/sessionAdmin';

export const RUTA_ADMIN_LOGIN = '/admin/login';
export const RUTA_ADMIN_HOME = '/admin';

const adminRoutes: RouteRecordRaw[] = [
  { path: RUTA_ADMIN_LOGIN, component: () => import('./views/AdminLogin.vue'), name: 'adminLogin' },
  {
    path: RUTA_ADMIN_HOME,
    component: () => import('./views/AdminDashboard.vue'),
    name: 'adminDashboard',
    meta: { requiereAdmin: true },
  },
  {
    path: '/admin/tiendas',
    component: () => import('./views/AdminTiendas.vue'),
    name: 'adminTiendas',
    meta: { requiereAdmin: true },
  },
  {
    path: '/admin/tiendas/:id',
    component: () => import('./views/AdminTiendaDetalle.vue'),
    name: 'adminTiendaDetalle',
    meta: { requiereAdmin: true },
  },
  {
    path: '/admin/configuracion',
    component: () => import('./views/AdminConfiguracion.vue'),
    name: 'adminConfiguracion',
    meta: { requiereAdmin: true },
  },
  {
    path: '/admin/apariencia',
    component: () => import('./views/AdminApariencia.vue'),
    name: 'adminApariencia',
    meta: { requiereAdmin: true },
  },
  {
    path: '/admin/categorias',
    component: () => import('./views/AdminCategorias.vue'),
    name: 'adminCategorias',
    meta: { requiereAdmin: true },
  },
  {
    path: '/admin/cuentas',
    component: () => import('./views/AdminCuentas.vue'),
    name: 'adminCuentas',
    meta: { requiereAdmin: true },
  },
  {
    path: '/admin/banners',
    component: () => import('./views/AdminBanners.vue'),
    name: 'adminBanners',
    meta: { requiereAdmin: true },
  },
  {
    path: '/admin/sorteos',
    component: () => import('./views/AdminSorteos.vue'),
    name: 'adminSorteos',
    meta: { requiereAdmin: true },
  },
  {
    path: '/admin/municipios',
    component: () => import('./views/AdminMunicipios.vue'),
    name: 'adminMunicipios',
    meta: { requiereAdmin: true },
  },
];

/**
 * Guard de rutas del panel de administración.
 * - Sin sesión de admin no se entra a rutas con `meta.requiereAdmin`.
 * - Con sesión, el login redirige al tablero.
 * Devuelve la ruta a la que hay que redirigir o `true` para continuar.
 */
export function guardAdmin(to: RouteLocationNormalized): true | string {
  const logueado = isAdminLoggedIn();
  if (to.meta?.requiereAdmin && !logueado) return RUTA_ADMIN_LOGIN;
  if (to.path === RUTA_ADMIN_LOGIN && logueado) return RUTA_ADMIN_HOME;
  return true;
}

export default adminRoutes;
