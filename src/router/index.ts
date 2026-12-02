import { createRouter, createWebHistory } from "vue-router";
import storeRoutes from '@/modules/store/storeRoutes'
import adminRoutes, { guardAdmin } from '@/modules/admin/adminRoutes'
import homeRoutes from "../modules/home";
import aboutRoutes from "../modules/about";
import studioRoutes from '@/modules/studio/studioRoutes'
import serviciosRoutes from '@/modules/servicios/serviciosRoutes'
import { guardSesion, atrasBloqueado } from './guardSesion'
import { comportamientoDeScroll, guardarPosicion } from './scroll'
import { instalarTrampaAtras } from './trampaAtras'

const routes = [...homeRoutes, ...aboutRoutes, ...storeRoutes, ...studioRoutes, ...serviciosRoutes, ...adminRoutes];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: comportamientoDeScroll, // cada pantalla nueva se abre desde arriba
});

// El panel de administración exige sesión de administrador
router.beforeEach((to) => {
  const destino = guardAdmin(to);
  return destino === true ? true : destino;
});

// «Atrás» del teléfono: se anota para que el guard sepa que no fue un botón de la app
let navegacionPorAtras = false;
router.options.history.listen((_to, _from, info) => {
  navegacionPorAtras = info.type === 'pop';
});
router.beforeEach((to, from) => {
  const atras = navegacionPorAtras;
  navegacionPorAtras = false;
  return atrasBloqueado(to, from, atras) ? false : true;
});
router.beforeEach(guardSesion);
// Antes de salir se anota hasta dónde se había bajado (para «Atrás»)
router.beforeEach((_to, from) => {
  guardarPosicion(from);
});

/**
 * Las pantallas se descargan al entrar a ellas. Si se publicó una versión nueva mientras la app estaba abierta, el archivo
 * de la pantalla que se pide ya no existe: se recarga una sola vez para tomar la versión nueva (en lugar de quedarse en blanco).
 */
const ERROR_DE_PANTALLA = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i;
router.onError((err, to) => {
  if (!ERROR_DE_PANTALLA.test(String((err as Error)?.message ?? err))) return;
  try {
    if (sessionStorage.getItem('pantalla-recargada')) return; // ya se intentó: no se hace un ciclo
    sessionStorage.setItem('pantalla-recargada', '1');
  } catch {
    /* sin almacenamiento: se recarga igual una vez por visita */
  }
  window.location.assign(to?.fullPath || '/');
});
router.afterEach(() => {
  try {
    sessionStorage.removeItem('pantalla-recargada');
  } catch {
    /* nada */
  }
});

// «Atrás» del teléfono no saca a la tienda con sesión de su perfil (ver trampaAtras.ts)
if (typeof window !== 'undefined') instalarTrampaAtras(router);

export default router;
