import { describe, it, expect } from 'vitest';
import { categoriasParaFiltro, aplicarFiltros, hayFiltros, FILTROS_VACIOS, type FiltrosProductos } from '@/utils/filtrosProductos';
import type { Producto } from '@/types/Producto';

const p = (id: string, precio: number, extra: Partial<Producto> = {}) =>
  ({ articuloId: id, nombre: id, descripcion: '', url: '', precio, tiendaId: 'T1', variantes: [], ...extra }) as Producto;
const f = (x: Partial<FiltrosProductos>): FiltrosProductos => ({ ...FILTROS_VACIOS, ...x });
const ctx = (o: any = {}) => ({
  precioDe: (x: Producto) => x.precio,
  estaAbierta: () => true as boolean | undefined,
  sinEnvio: () => false,
  ...o,
});
const ids = (r: Producto[]) => r.map((x) => x.articuloId);

describe('filtros de productos', () => {
  it('sin filtros devuelve la misma lista', () => {
    const l = [p('a', 5)];
    expect(hayFiltros(FILTROS_VACIOS)).toBe(false);
    expect(aplicarFiltros(l, FILTROS_VACIOS, ctx())).toBe(l);
  });
  it('categoría por id, o por nombre si el producto no trae id', () => {
    const l = [p('a', 1, { categoriaId: 'c1' }), p('b', 1, { categoriaId: 'c2' }), p('c', 1, { categoria: 'Hogar' }), p('d', 1)];
    expect(ids(aplicarFiltros(l, f({ categoriaId: 'c1' }), ctx()))).toEqual(['a']);
    expect(ids(aplicarFiltros(l, f({ categoriaId: 'c9' }), ctx({ nombreDeCategoria: () => 'hogar' })))).toEqual(['c']);
  });
  it('rangos de precio', () => {
    const l = [p('a', 100), p('b', 101), p('c', 300), p('d', 450), p('e', 601)];
    expect(ids(aplicarFiltros(l, f({ precio: 'hasta100' }), ctx()))).toEqual(['a']);
    expect(ids(aplicarFiltros(l, f({ precio: '100a300' }), ctx()))).toEqual(['b', 'c']);
    expect(ids(aplicarFiltros(l, f({ precio: '300a600' }), ctx()))).toEqual(['d']);
    expect(ids(aplicarFiltros(l, f({ precio: 'mas600' }), ctx()))).toEqual(['e']);
  });
  it('el precio usa el precio con promoción', () => {
    const l = [p('a', 500)];
    expect(aplicarFiltros(l, f({ precio: 'hasta100' }), ctx({ precioDe: () => 80 }))).toHaveLength(1);
    expect(aplicarFiltros(l, f({ precio: 'mas600' }), ctx({ precioDe: () => 80 }))).toHaveLength(0);
  });
  it('abierta ahora: excluye cerradas, no las que no tienen datos', () => {
    const l = [p('a', 1, { tiendaId: 'A' }), p('b', 1, { tiendaId: 'B' }), p('c', 1, { tiendaId: 'C' })];
    const estaAbierta = (id?: string | null) => ({ A: true, B: false, C: undefined } as any)[id!];
    expect(ids(aplicarFiltros(l, f({ abiertaAhora: true }), ctx({ estaAbierta })))).toEqual(['a', 'c']);
  });
  it('con envío: excluye las tiendas que no envían', () => {
    const l = [p('a', 1, { tiendaId: 'A' }), p('b', 1, { tiendaId: 'B' })];
    expect(ids(aplicarFiltros(l, f({ conEnvio: true }), ctx({ sinEnvio: (id: string) => id === 'B' })))).toEqual(['a']);
  });
  it('combina los filtros', () => {
    const l = [
      p('a', 50, { categoriaId: 'c1', tiendaId: 'A' }),
      p('b', 50, { categoriaId: 'c1', tiendaId: 'B' }),
      p('c', 500, { categoriaId: 'c1', tiendaId: 'A' }),
    ];
    const r = aplicarFiltros(l, f({ categoriaId: 'c1', precio: 'hasta100', abiertaAhora: true }), ctx({ estaAbierta: (id: string) => id === 'A' }));
    expect(ids(r)).toEqual(['a']);
    expect(hayFiltros(f({ conEnvio: true }))).toBe(true);
  });
  it('la categoría raíz incluye a los productos de sus subcategorías', () => {
    const l = [p('a', 1, { categoriaId: 'sub' }), p('b', 1, { categoriaId: 'otra' })];
    const raizDeCategoria = (id: string) => (id === 'sub' ? 'raiz' : id);
    expect(ids(aplicarFiltros(l, f({ categoriaId: 'raiz' }), ctx({ raizDeCategoria })))).toEqual(['a']);
  });
  it('categoriasParaFiltro ofrece raíces con productos directos, por subcategoría o solo por nombre', () => {
    const todas = [
      { id: 'r1', nombre: 'Hogar' },
      { id: 's1', nombre: 'Cocina', padreId: 'r1' },
      { id: 'r2', nombre: 'Fiestas' },
      { id: 'r3', nombre: 'Vacía' },
    ];
    const arts = [{ categoriaId: 's1' }, { categoria: 'fiestas' }] as any;
    expect(categoriasParaFiltro(todas, arts).map((c) => c.id)).toEqual(['r2', 'r1']);
  });
});
