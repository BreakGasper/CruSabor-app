import type { RouteLocationNormalized, RouterScrollBehavior } from 'vue-router';

/**
 * Posición de la pantalla al cambiar de ruta.
 *
 * Sin esto, al abrir una pantalla nueva (por ejemplo la tienda de un artículo) se conservaba el punto donde estaba la anterior
 * y la tienda se veía a la mitad. Reglas:
 *  - «Atrás» / «Adelante»: se regresa al punto donde se estaba (la lista sigue donde se dejó).
 *  - Un enlace con # (ancla): baja hasta ese elemento.
 *  - Misma pantalla y solo cambió un parámetro de consulta (?filtro=…): no se mueve nada.
 *  - Cualquier otra pantalla: se abre desde arriba.
 */
export const comportamientoDeScroll: RouterScrollBehavior = (
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
  savedPosition,
) => {
  if (savedPosition) return savedPosition;
  if (to.hash) return { el: to.hash, behavior: 'smooth' };
  if (to.path === from.path) return false;
  return { top: 0, left: 0 };
};
