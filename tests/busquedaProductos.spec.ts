import { describe, it, expect } from 'vitest';
import { beforeAll } from 'vitest';
import { buscarProductos, prepararBusqueda } from '@/utils/busquedaProductos';
import type { Producto } from '@/types/Producto';

beforeAll(() => prepararBusqueda());

const p = (id: string, nombre: string, extra: Partial<Producto> = {}) =>
  ({ articuloId: id, nombre, descripcion: '', url: '', precio: 10, tiendaId: 'T1', variantes: [], ...extra }) as Producto;

const lista = [
  p('1', 'Piñata de tractor', { categoria: 'Fiestas', tiendaNombre: 'Dulce Fiesta' }),
  p('2', 'Mochila azul', { descripcion: 'Resistente al agua', categoria: 'Escolar', tiendaNombre: 'Útiles Pepe' }),
  p('3', 'Mochila roja', { categoria: 'Escolar' }),
  p('4', 'Lámpara de mesa', { categoria: 'Hogar', tiendaNombre: 'Casa Luz' }),
];
const ids = (r: Producto[]) => r.map((x) => x.articuloId);

describe('buscarProductos', () => {
  it('tolera errores de escritura y acentos', () => {
    expect(ids(buscarProductos(lista, 'piniata'))).toContain('1');
    expect(ids(buscarProductos(lista, 'mochla'))).toEqual(expect.arrayContaining(['2', '3']));
  });
  it('ignora acentos y mayúsculas', () => {
    expect(ids(buscarProductos(lista, 'LAMPARA'))).toEqual(['4']);
    expect(ids(buscarProductos(lista, 'piñata'))).toContain('1');
  });
  it('coincide por descripción, tienda y categoría', () => {
    expect(ids(buscarProductos(lista, 'resistente'))).toEqual(['2']);
    expect(ids(buscarProductos(lista, 'casa luz'))).toEqual(['4']);
    expect(ids(buscarProductos(lista, 'hogar'))).toEqual(['4']);
  });
  it('varias palabras: todas deben coincidir', () => {
    expect(ids(buscarProductos(lista, 'mochila azul'))).toEqual(['2']);
    expect(buscarProductos(lista, 'mochila tractor')).toEqual([]);
  });
  it('vacío o una letra devuelve la lista completa', () => {
    expect(buscarProductos(lista, '')).toBe(lista);
    expect(buscarProductos(lista, '  ')).toBe(lista);
    expect(buscarProductos(lista, 'm')).toBe(lista);
  });
  it('un texto sin relación devuelve []', () => {
    expect(buscarProductos(lista, 'zxqwvk')).toEqual([]);
  });
  it('ordena por relevancia: el nombre pesa más que la descripción', () => {
    const l = [p('a', 'Cojín', { descripcion: 'tipo mochila' }), p('b', 'Mochila grande')];
    expect(ids(buscarProductos(l, 'mochila'))[0]).toBe('b');
  });
  it('palabras de 3 letras o menos no toleran errores ("pan" no trae ruido)', () => {
    const l = [p('a', 'Pan dulce'), p('b', 'Pantalón de mezclilla'), p('c', 'Lámpara'), p('d', 'Mochila'), p('e', 'Pen drive')];
    const r = ids(buscarProductos(l, 'pan'));
    expect(r).toEqual(expect.arrayContaining(['a', 'b']));
    expect(r).not.toContain('c');
    expect(r).not.toContain('e');
    expect(ids(buscarProductos(l, 'mochla'))).toContain('d');
  });
});
