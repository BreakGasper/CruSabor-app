import type { ConceptoCotizacion } from './tipos';

/** Cálculos de los renglones de una cotización. Se hacen en centavos enteros para evitar errores de flotantes (0.1 × 3). */

export const centavos = (n: number) => Math.round((Number(n) || 0) * 100);

const importeCentavos = (c: { cantidad: number; precio: number }) => Math.round((centavos(c.cantidad) * centavos(c.precio)) / 100);

/** Importe de un renglón (cantidad × precio unitario) redondeado a centavos */
export const importeConcepto = (c: { cantidad: number; precio: number }): number => importeCentavos(c) / 100;

/** Total de los renglones, redondeado a centavos */
export const totalConceptos = (conceptos: Array<{ cantidad: number; precio: number }> = []): number => conceptos.reduce((s, c) => s + importeCentavos(c), 0) / 100;

/**
 * Renglones seguros para mostrar o dibujar: acepta un array (con huecos) o el objeto que devuelve la base,
 * descarta lo que no sea un renglón con concepto de texto y fuerza números finitos.
 */
export function normalizarConceptos(valor: unknown): ConceptoCotizacion[] {
  const lista: unknown[] = Array.isArray(valor) ? valor : valor && typeof valor === 'object' ? Object.values(valor) : [];
  const num = (n: unknown) => (Number.isFinite(Number(n)) ? Number(n) : 0);
  const salida: ConceptoCotizacion[] = [];
  for (const k of lista) {
    if (!k || typeof k !== 'object') continue;
    const { concepto, cantidad, precio } = k as Record<string, unknown>;
    if (typeof concepto !== 'string' || !concepto.trim()) continue;
    salida.push({ concepto, cantidad: num(cantidad), precio: num(precio) });
  }
  return salida;
}

/**
 * Número escrito por una persona: tolera «$», espacios, miles con coma o punto y coma decimal
 * («1,000.50», «1.000,50», «$100», «10,5»). Vacío es 0; notación científica, hex o texto dan NaN.
 */
export function parsearNumero(texto: unknown): number {
  const s = String(texto ?? '').replace(/[\s$ ]/g, '');
  if (s === '') return 0;
  if (!/^[\d.,]+$/.test(s)) return NaN;
  const comas = (s.match(/,/g) ?? []).length;
  const puntos = (s.match(/\./g) ?? []).length;
  let limpio: string | null = null;
  if (!comas && !puntos) limpio = s;
  else if (comas && puntos) {
    const dec = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    const mil = dec === '.' ? ',' : '.';
    const [entero, ...resto] = s.split(dec);
    const grupos = new RegExp(`^\\d{1,3}(\\${mil}\\d{3})+$`);
    if (resto.length === 1 && /^\d+$/.test(resto[0]) && grupos.test(entero)) limpio = `${entero.split(mil).join('')}.${resto[0]}`;
  } else if (comas) {
    if (/^\d{1,3}(,\d{3})+$/.test(s)) limpio = s.replace(/,/g, '');
    else if (comas === 1 && /^\d*,\d+$/.test(s)) limpio = s.replace(',', '.');
  } else if (puntos === 1 && /^\d*\.\d+$|^\d+\.$/.test(s)) limpio = s;
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) limpio = s.replace(/\./g, '');
  return limpio === null ? NaN : Number(limpio);
}
