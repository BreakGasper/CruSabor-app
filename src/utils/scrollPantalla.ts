/**
 * Quién desplaza la pantalla.
 *
 * En esta app `html` y `body` tienen alto 100% y `overflow-x: hidden`, y por eso el que se desplaza es el <body>, no la
 * ventana: `window.scrollTo(...)` y `window.scrollY` no hacen nada. Todo lo que lea o mueva el desplazamiento de la
 * pantalla debe pasar por aquí.
 */
export function elementoDeScroll(): HTMLElement {
  const overflow = getComputedStyle(document.body).overflowY;
  if (overflow === 'auto' || overflow === 'scroll') return document.body;
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

export const posicionDeScroll = (): number => elementoDeScroll().scrollTop;

export function irAScroll(top: number, suave = false) {
  const el = elementoDeScroll();
  if (typeof el.scrollTo === 'function') el.scrollTo({ top, left: 0, behavior: suave ? 'smooth' : 'auto' });
  else el.scrollTop = top; // navegadores o entornos sin scrollTo
}
