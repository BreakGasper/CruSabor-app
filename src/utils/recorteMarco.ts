/**
 * Lógica pura del recorte con marco (sin DOM): la foto queda fija y se arrastra un marco con asas.
 * Todas las medidas del marco están en píxeles de pantalla, relativos a la foto mostrada.
 */
import type { Recorte } from '@/utils/recorte';

export interface Marco {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Dims {
  w: number;
  h: number;
}
export type Asa = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
export const ASAS: Asa[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export const MIN_PANTALLA = 48;
export const MIN_REAL = 100;

const acotar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Marco que cubre `fraccion` (0-1) de la foto, centrado */
export function marcoInicial(limites: Dims, fraccion = 1): Marco {
  const w = limites.w * fraccion;
  const h = limites.h * fraccion;
  return { x: (limites.w - w) / 2, y: (limites.h - h) / 2, w, h };
}

/**
 * Tamaño mínimo del marco en pantalla: `minPantalla` px y además lo que equivalga a `minReal` px de la foto original
 * (`escala` = píxeles reales por píxel de pantalla); nunca más que la propia foto.
 */
export function minimoMarco(escala: number, limites: Dims, minPantalla = MIN_PANTALLA, minReal = MIN_REAL): Dims {
  const m = Math.max(minPantalla, minReal / Math.max(escala, 1e-6));
  return { w: Math.min(m, limites.w), h: Math.min(m, limites.h) };
}

/** Arrastra un asa `dx`,`dy`: cambia solo los bordes que toca, sin salir de la foto ni bajar del mínimo */
export function redimensionarMarco(marco: Marco, asa: Asa, dx: number, dy: number, limites: Dims, minimo: Dims | number): Marco {
  const min = typeof minimo === 'number' ? { w: minimo, h: minimo } : minimo;
  const minW = Math.min(min.w, limites.w);
  const minH = Math.min(min.h, limites.h);
  let izq = marco.x;
  let der = marco.x + marco.w;
  let arr = marco.y;
  let aba = marco.y + marco.h;
  if (asa.includes('w')) izq = acotar(izq + dx, 0, Math.max(0, der - minW));
  if (asa.includes('e')) der = acotar(der + dx, izq + minW, limites.w);
  if (asa.includes('n')) arr = acotar(arr + dy, 0, Math.max(0, aba - minH));
  if (asa.includes('s')) aba = acotar(aba + dy, arr + minH, limites.h);
  return { x: izq, y: arr, w: der - izq, h: aba - arr };
}

/** Mueve el marco entero sin salir de la foto */
export function moverMarco(marco: Marco, dx: number, dy: number, limites: Dims): Marco {
  return {
    x: acotar(marco.x + dx, 0, Math.max(0, limites.w - marco.w)),
    y: acotar(marco.y + dy, 0, Math.max(0, limites.h - marco.h)),
    w: marco.w,
    h: marco.h,
  };
}

/** Pasa el marco (pantalla) a píxeles de la imagen original, enteros y dentro de la imagen */
export function marcoAPixelesReales(marco: Marco, mostrada: Dims, real: Dims): Recorte {
  const kx = real.w / Math.max(mostrada.w, 1e-6);
  const ky = real.h / Math.max(mostrada.h, 1e-6);
  const sx = acotar(Math.round(marco.x * kx), 0, real.w - 1);
  const sy = acotar(Math.round(marco.y * ky), 0, real.h - 1);
  const sw = acotar(Math.round(marco.w * kx), 1, real.w - sx);
  const sh = acotar(Math.round(marco.h * ky), 1, real.h - sy);
  return { sx, sy, sw, sh };
}

export const NOMBRE_ASA: Record<Asa, string> = {
  nw: 'esquina superior izquierda',
  n: 'lado superior',
  ne: 'esquina superior derecha',
  e: 'lado derecho',
  se: 'esquina inferior derecha',
  s: 'lado inferior',
  sw: 'esquina inferior izquierda',
  w: 'lado izquierdo',
};
