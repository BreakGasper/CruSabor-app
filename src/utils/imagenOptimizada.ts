/**
 * Versión liviana de una imagen para listas y tarjetas.
 *
 * Las fotos se suben desde el teléfono (varios MB y miles de píxeles) y en una tarjeta se ven a unos 200-400 px:
 * descargarlas completas es lo que más tarda al abrir la portada. Cloudinary puede entregar la misma imagen ya
 * reducida y en el mejor formato del aparato (WebP/AVIF) solo con cambiar la URL. Lo que no es de Cloudinary se
 * devuelve igual. La imagen original no se toca: el detalle del producto sigue mostrándola completa.
 */
const SUBIDA = '/image/upload/';

/** ¿El primer tramo después de /upload/ ya son transformaciones (f_auto,w_300…)? */
const esTransformacion = (tramo: string) => /(^|,)[a-z]{1,3}_[^/,]+/i.test(tramo) && !/^v\d+$/.test(tramo);

export function imagenOptimizada(url: string | null | undefined, ancho = 480): string {
  const u = String(url ?? '');
  if (!u) return '';
  try {
    const parsed = new URL(u);
    if (!/(^|\.)res\.cloudinary\.com$/i.test(parsed.hostname)) return u;
  } catch {
    return u;
  }
  const i = u.indexOf(SUBIDA);
  if (i === -1) return u;
  const resto = u.slice(i + SUBIDA.length);
  if (esTransformacion(resto.split('/')[0])) return u; // ya trae las suyas: no se pisan
  const w = Math.max(40, Math.round(ancho));
  return `${u.slice(0, i + SUBIDA.length)}f_auto,q_auto,c_limit,w_${w}/${resto}`;
}
