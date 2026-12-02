/** Lógica pura del tablero de cotizaciones: agrupa por columna según el estado efectivo (vencida incluida). */
import type { Cotizacion, EstadoCotizacion } from './tipos';
import { estadoEfectivoCotizacion } from './estados';

export type ColumnaId = 'nuevas' | 'revision' | 'cotizadas' | 'aceptadas' | 'cerradas';

export const COLUMNAS: { id: ColumnaId; texto: string; estados: EstadoCotizacion[] }[] = [
  { id: 'nuevas', texto: 'Nuevas', estados: ['pendiente'] },
  { id: 'revision', texto: 'En revisión', estados: ['en_revision'] },
  { id: 'cotizadas', texto: 'Cotizadas', estados: ['cotizada'] },
  { id: 'aceptadas', texto: 'Aceptadas', estados: ['aceptada'] },
  { id: 'cerradas', texto: 'Cerradas', estados: ['rechazada', 'vencida', 'completada'] },
];

export const columnaDe = (e: EstadoCotizacion): ColumnaId => COLUMNAS.find((c) => c.estados.includes(e))!.id;

/** Más recientes primero */
const masReciente = (a: Cotizacion, b: Cotizacion) => b.creadaEn.localeCompare(a.creadaEn);

export function agruparTablero(cotizaciones: Cotizacion[], hoy: string): { id: ColumnaId; texto: string; items: Cotizacion[] }[] {
  const grupos = COLUMNAS.map((c) => ({ id: c.id, texto: c.texto, items: [] as Cotizacion[] }));
  for (const c of [...cotizaciones].sort(masReciente)) {
    const col = columnaDe(estadoEfectivoCotizacion(c, hoy));
    grupos.find((g) => g.id === col)!.items.push(c);
  }
  return grupos;
}
