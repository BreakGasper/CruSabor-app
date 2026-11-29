<<<<<<< HEAD
import { describe, it, expect, vi, beforeEach } from 'vitest';

/** El que se desplaza es el <body>: se simula con un elemento falso para comprobar a dónde se manda la pantalla */
const falso = { scrollTop: 0, scrollTo: vi.fn((o: any) => { falso.scrollTop = Math.min(o.top, falso.altoMax); }), altoMax: 5000 };
vi.mock('@/utils/scrollPantalla', () => ({
  elementoDeScroll: () => falso,
  posicionDeScroll: () => falso.scrollTop,
  irAScroll: (top: number) => falso.scrollTo({ top }),
}));

import { comportamientoDeScroll as scroll, guardarPosicion } from '@/router/scroll';

const ruta = (path: string, hash = '') => ({ path, hash, fullPath: path + hash }) as any;

beforeEach(() => {
  falso.scrollTop = 0;
  falso.altoMax = 5000;
  falso.scrollTo.mockClear();
  vi.stubGlobal('requestAnimationFrame', (cb: any) => { cb(0); return 0; });
});

describe('posición al cambiar de pantalla', () => {
  it('una pantalla nueva (la tienda de un artículo) se abre desde arriba', () => {
    falso.scrollTop = 1800; // se había bajado en la portada
    scroll(ruta('/store/profile/T1'), ruta('/'), null);
    expect(falso.scrollTop).toBe(0);
  });

  it('otra tienda con la misma pantalla también empieza arriba', () => {
    falso.scrollTop = 900;
    scroll(ruta('/store/profile/T2'), ruta('/store/profile/T1'), null);
    expect(falso.scrollTop).toBe(0);
  });

  it('«Atrás» regresa al punto donde se estaba en esa pantalla', () => {
    falso.scrollTop = 1450;
    guardarPosicion(ruta('/')); // al salir de la portada
    scroll(ruta('/store/profile/T1'), ruta('/'), null);
    expect(falso.scrollTop).toBe(0);
    scroll(ruta('/'), ruta('/store/profile/T1'), { left: 0, top: 0 }); // atrás
    expect(falso.scrollTop).toBe(1450);
  });

  it('si al volver el contenido aún está cargando, lo reintenta hasta alcanzar el punto', () => {
    falso.scrollTop = 1200;
    guardarPosicion(ruta('/lista'));
    falso.altoMax = 400; // todavía no hay contenido suficiente
    let cuadros = 0;
    vi.stubGlobal('requestAnimationFrame', (cb: any) => { if (++cuadros === 3) falso.altoMax = 5000; cb(0); return 0; });
    scroll(ruta('/lista'), ruta('/otra'), { left: 0, top: 0 });
    expect(falso.scrollTop).toBe(1200);
  });

  it('atrás a una pantalla que no se había visto se abre arriba', () => {
    falso.scrollTop = 700;
    scroll(ruta('/nunca-vista'), ruta('/'), { left: 0, top: 0 });
    expect(falso.scrollTop).toBe(0);
  });

  it('si solo cambia la consulta de la misma pantalla no se mueve nada', () => {
    falso.scrollTop = 600;
    scroll(ruta('/tiendas'), ruta('/tiendas'), null);
    expect(falso.scrollTo).not.toHaveBeenCalled();
    expect(falso.scrollTop).toBe(600);
  });

  it('un ancla baja hasta su elemento', () => {
    const el = document.createElement('section');
    el.id = 'pedidos';
    el.scrollIntoView = vi.fn();
    document.body.appendChild(el);
    scroll(ruta('/perfil', '#pedidos'), ruta('/'), null);
    expect(el.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    el.remove();
  });

  it('las pruebas de vue-router reciben `false`: el movimiento ya lo hizo la app', () => {
    expect(scroll(ruta('/b'), ruta('/a'), null)).toBe(false);
=======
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
>>>>>>> origin/main
  });
});
