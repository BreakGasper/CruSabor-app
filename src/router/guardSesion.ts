import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router';
import { sessionUser } from '@/utils/sessionUser';
import { leerSesionTienda } from '@/composables/cuentaTienda';

/**
 * La sesión dura hasta que se pulsa «Cerrar sesión». Si alguien con sesión abierta llega a una pantalla
 * de acceso (por ejemplo al deslizar hacia atrás), se le devuelve a su inicio en lugar de pedirle otra vez la contraseña.
 */
export function guardSesion(to: Pick<RouteLocationNormalized, 'path' | 'query'>): true | RouteLocationRaw {
  if (to.path === '/store/login' && leerSesionTienda()) return { path: '/store/profile', replace: true };
  if (to.path === '/login') {
    if (leerSesionTienda()) return { path: '/store/profile', replace: true };
    if (sessionUser.value?.id) {
      const r = to.query?.redirect;
      return { path: typeof r === 'string' && /^\/(?!\/)/.test(r) ? r : '/', replace: true };
    }
  }
  return true;
}

/**
 * Con la sesión de la tienda abierta, «Atrás» desde su pantalla principal no la saca de ahí
 * (no vuelve al login, al inicio de clientes ni a otra pantalla pública).
 * Solo aplica a «Atrás/Adelante» del teléfono; navegar con los botones de la app sigue igual.
 */
export function atrasBloqueado(
  to: Pick<RouteLocationNormalized, 'path'>,
  from: Pick<RouteLocationNormalized, 'path' | 'params'>,
  esAtras: boolean,
): boolean {
  if (!esAtras || !from.path.startsWith('/store/profile')) return false;
  const sesion = leerSesionTienda();
  if (!sesion) return false;
  const idPerfil = from.params?.id;
  if (idPerfil && idPerfil !== sesion.id) return false; // viendo la tienda de otra persona: sí puede regresar
  const adentroDeLaTienda = to.path.startsWith('/store/') && to.path !== '/store/login' && to.path !== '/store/register';
  return !adentroDeLaTienda;
}
