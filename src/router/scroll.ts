import type { RouteLocationNormalized, RouterScrollBehavior } from 'vue-router';
<<<<<<< HEAD
import { elementoDeScroll, irAScroll, posicionDeScroll } from '@/utils/scrollPantalla';
=======
>>>>>>> origin/main

/**
 * Posición de la pantalla al cambiar de ruta.
 *
 * Sin esto, al abrir una pantalla nueva (por ejemplo la tienda de un artículo) se conservaba el punto donde estaba la anterior
 * y la tienda se veía a la mitad. Reglas:
 *  - «Atrás» / «Adelante»: se regresa al punto donde se estaba (la lista sigue donde se dejó).
 *  - Un enlace con # (ancla): baja hasta ese elemento.
<<<<<<< HEAD
 *  - Misma pantalla y solo cambió la consulta (?filtro=…): no se mueve nada.
 *  - Cualquier otra pantalla: se abre desde arriba.
 *
 * El navegador no puede hacerlo solo: aquí quien se desplaza es el <body> (ver utils/scrollPantalla.ts), no la ventana,
 * y el vue-router solo sabe mover la ventana. Por eso se guarda y se restaura a mano, por dirección.
 */
const posiciones = new Map<string, number>();

/** Se llama justo antes de salir de una pantalla */
export function guardarPosicion(ruta: Pick<RouteLocationNormalized, 'fullPath'>) {
  try {
    posiciones.set(ruta.fullPath, posicionDeScroll());
  } catch {
    /* sin DOM (pruebas de servidor): nada que guardar */
  }
}

/** Pone la pantalla en `top`; si el contenido aún no es tan alto (sigue cargando) lo reintenta unos cuadros */
function colocar(top: number) {
  let intentos = 0;
  const aplicar = () => {
    irAScroll(top);
    if (top > 0 && Math.abs(elementoDeScroll().scrollTop - top) > 2 && intentos++ < 30) requestAnimationFrame(aplicar);
  };
  aplicar();
  requestAnimationFrame(aplicar); // otra vez cuando la pantalla nueva ya pintó
}

export const comportamientoDeScroll: RouterScrollBehavior = (to, from, savedPosition) => {
  if (savedPosition) {
    colocar(posiciones.get(to.fullPath) ?? 0); // Atrás / Adelante
  } else if (to.hash) {
    const el = document.querySelector(to.hash);
    el ? el.scrollIntoView({ behavior: 'smooth', block: 'start' }) : colocar(0);
  } else if (to.path !== from.path) {
    colocar(0); // pantalla nueva: desde arriba
  }
  return false; // el movimiento ya se hizo aquí
=======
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
>>>>>>> origin/main
};
