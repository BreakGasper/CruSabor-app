import { describe, it, expect } from 'vitest';
import { priorizarSeguidas, priorizarSeguidasSinBusqueda } from '@/utils/ordenSeguidas';

const p = (articuloId: string, tiendaId?: string) => ({ articuloId, tiendaId });
const ids = (l: { articuloId: string }[]) => l.map((x) => x.articuloId);
const lista = [p('1', 'A'), p('2', 'B'), p('3', 'A'), p('4', 'C'), p('5', 'B'), p('6')];

describe('priorizarSeguidas', () => {
  it('pone primero las seguidas y conserva el orden en cada grupo (estable)', () => {
    expect(ids(priorizarSeguidas(lista, new Set(['B', 'C'])))).toEqual(['2', '4', '5', '1', '3', '6']);
  });

  it('sin seguidas devuelve el mismo orden', () => {
    expect(priorizarSeguidas(lista, new Set())).toBe(lista);
    expect(ids(priorizarSeguidas(lista, []))).toEqual(ids(lista));
  });

  it('ids desconocidos no cambian nada; productos sin tiendaId van con las no seguidas', () => {
    expect(ids(priorizarSeguidas(lista, ['Z']))).toEqual(ids(lista));
    expect(ids(priorizarSeguidas(lista, ['A']))).toEqual(['1', '3', '2', '4', '5', '6']);
  });

  it('no muta la entrada', () => {
    const copia = [...lista];
    priorizarSeguidas(lista, ['C']);
    expect(lista).toEqual(copia);
  });
});

describe('priorizarSeguidasSinBusqueda', () => {
  it('con búsqueda no prioriza (respeta la relevancia)', () => {
    expect(ids(priorizarSeguidasSinBusqueda(lista, new Set(['C']), true))).toEqual(ids(lista));
  });
  it('sin búsqueda sí prioriza', () => {
    expect(ids(priorizarSeguidasSinBusqueda(lista, new Set(['C']), false))[0]).toBe('4');
  });
});
