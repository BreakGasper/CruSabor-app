import { describe, it, expect } from 'vitest';
import { agruparTablero, columnaDe } from '@/modules/servicios/tableroCotizaciones';
import type { Cotizacion } from '@/modules/servicios/tipos';

const cot = (id: string, estado: Cotizacion['estado'], extra: Partial<Cotizacion> = {}): Cotizacion =>
  ({ id, estado, creadaEn: `2026-12-0${id}T10:00:00Z`, imagenes: [], ...extra }) as Cotizacion;

describe('tablero de cotizaciones', () => {
  it('mapea estados a columnas', () => {
    expect(columnaDe('pendiente')).toBe('nuevas');
    expect(columnaDe('en_revision')).toBe('revision');
    expect(columnaDe('rechazada')).toBe('cerradas');
    expect(columnaDe('completada')).toBe('cerradas');
  });
  it('agrupa por columna, la vencida cae en Cerradas y ordena recientes primero', () => {
    const vencida = cot('3', 'cotizada', { respuesta: { venceEl: '2026-11-01' } as any });
    const vigente = cot('4', 'cotizada', { respuesta: { venceEl: '2026-12-31' } as any });
    const g = agruparTablero([cot('1', 'pendiente'), cot('2', 'pendiente'), vencida, vigente, cot('5', 'aceptada'), cot('6', 'rechazada')], '2026-12-02');
    const ids = (c: string) => g.find((x) => x.id === c)!.items.map((i) => i.id);
    expect(g.map((x) => x.id)).toEqual(['nuevas', 'revision', 'cotizadas', 'aceptadas', 'cerradas']);
    expect(ids('nuevas')).toEqual(['2', '1']);
    expect(ids('cotizadas')).toEqual(['4']);
    expect(ids('aceptadas')).toEqual(['5']);
    expect(ids('cerradas')).toEqual(['6', '3']);
  });
});
