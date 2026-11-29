import { describe, it, expect } from 'vitest';
import { comportamientoDeScroll as scroll } from '@/router/scroll';

const ruta = (path: string, hash = '') => ({ path, hash, fullPath: path + hash }) as any;

describe('posición al cambiar de pantalla', () => {
  it('una pantalla nueva (la tienda de un artículo) se abre desde arriba', () => {
    expect(scroll(ruta('/store/profile/T1'), ruta('/producto/a1'), null)).toEqual({ top: 0, left: 0 });
    expect(scroll(ruta('/servicios'), ruta('/'), null)).toEqual({ top: 0, left: 0 });
  });
  it('otra tienda con la misma pantalla también empieza arriba (cambia la ruta aunque sea el mismo componente)', () => {
    expect(scroll(ruta('/store/profile/T2'), ruta('/store/profile/T1'), null)).toEqual({ top: 0, left: 0 });
  });
  it('«Atrás» regresa al punto donde se estaba', () => {
    const guardada = { left: 0, top: 1450 };
    expect(scroll(ruta('/'), ruta('/store/profile/T1'), guardada)).toBe(guardada);
  });
  it('un ancla baja hasta su elemento', () => {
    expect(scroll(ruta('/perfil', '#pedidos'), ruta('/'), null)).toEqual({ el: '#pedidos', behavior: 'smooth' });
  });
  it('si solo cambia la consulta de la misma pantalla no se mueve nada', () => {
    expect(scroll(ruta('/tiendas'), ruta('/tiendas'), null)).toBe(false);
  });
});
