import { describe, it, expect, afterEach, vi, beforeEach } from 'vitest';
import { esPerfilPropioConSesion, instalarTrampaAtras } from '@/router/trampaAtras';

const sesion = (id = 'T1') => localStorage.setItem('tiendas', JSON.stringify({ id, nombreTienda: 'X' }));
afterEach(() => localStorage.clear());

describe('esPerfilPropioConSesion', () => {
  it('solo con sesión de tienda y en su propio perfil', () => {
    expect(esPerfilPropioConSesion({ path: '/store/profile', params: {} } as any)).toBe(false); // sin sesión
    sesion('T1');
    expect(esPerfilPropioConSesion({ path: '/store/profile', params: {} } as any)).toBe(true);
    expect(esPerfilPropioConSesion({ path: '/store/profile/T1', params: { id: 'T1' } } as any)).toBe(true);
    expect(esPerfilPropioConSesion({ path: '/store/profile/OTRA', params: { id: 'OTRA' } } as any)).toBe(false);
    expect(esPerfilPropioConSesion({ path: '/store/articles/T1', params: { id: 'T1' } } as any)).toBe(false);
    expect(esPerfilPropioConSesion({ path: '/', params: {} } as any)).toBe(false);
  });
});

describe('trampa de «Atrás»', () => {
  let despues: ((to: any) => void) | null = null;
  let actual = { path: '/store/profile', params: {} } as any;
  const router: any = { afterEach: (fn: any) => (despues = fn), currentRoute: { get value() { return actual; } } };
  beforeEach(() => { despues = null; actual = { path: '/store/profile', params: {} }; vi.useFakeTimers(); history.replaceState({ position: 3 }, '', '/store/profile'); });
  afterEach(() => vi.useRealTimers());

  it('al entrar al perfil propio deja una entrada de más (una sola vez)', () => {
    sesion();
    const antes = history.length;
    const quitar = instalarTrampaAtras(router);
    despues!(actual);
    expect(history.length).toBe(antes + 1);
    expect(history.state.trampaAtras).toBe(true);
    expect(history.state.position).toBe(3); // conserva el estado del router
    despues!(actual); // ya hay trampa: no se repite
    expect(history.length).toBe(antes + 1);
    quitar();
  });

  it('tras un «Atrás» vuelve a poner la trampa', () => {
    sesion();
    const quitar = instalarTrampaAtras(router);
    history.replaceState({ position: 3 }, '', '/store/profile'); // como si «Atrás» hubiera caído en la entrada original
    const antes = history.length;
    window.dispatchEvent(new PopStateEvent('popstate'));
    vi.runAllTimers();
    expect(history.length).toBe(antes + 1);
    expect(history.state.trampaAtras).toBe(true);
    quitar();
  });

  it('sin sesión de tienda o fuera del perfil no hace nada', () => {
    const quitar = instalarTrampaAtras(router);
    const antes = history.length;
    despues!(actual); // sin sesión
    sesion();
    despues!({ path: '/store/articles/T1', params: { id: 'T1' } });
    expect(history.length).toBe(antes);
    quitar();
  });
});

import { registrarAlAtras } from '@/router/trampaAtras';
describe('aviso al intentar regresar', () => {
  let actual: any = { path: '/store/profile', params: {} };
  const router: any = { afterEach: () => {}, currentRoute: { get value() { return actual; } } };
  beforeEach(() => { vi.useFakeTimers(); actual = { path: '/store/profile', params: {} }; history.replaceState({ position: 5 }, '', '/store/profile'); });
  afterEach(() => vi.useRealTimers());

  it('avisa a quien escucha cuando la tienda con sesión intenta regresar', () => {
    sesion();
    const quitar = instalarTrampaAtras(router);
    const fn = vi.fn();
    const dejar = registrarAlAtras(fn);
    window.dispatchEvent(new PopStateEvent('popstate'));
    vi.runAllTimers();
    expect(fn).toHaveBeenCalledTimes(1);
    dejar();
    window.dispatchEvent(new PopStateEvent('popstate'));
    vi.runAllTimers();
    expect(fn).toHaveBeenCalledTimes(1); // ya no escucha
    quitar();
  });

  it('no avisa sin sesión de tienda ni fuera de su perfil', () => {
    const quitar = instalarTrampaAtras(router);
    const fn = vi.fn();
    const dejar = registrarAlAtras(fn);
    window.dispatchEvent(new PopStateEvent('popstate')); // sin sesión
    vi.runAllTimers();
    sesion();
    actual = { path: '/store/profile/OTRA', params: { id: 'OTRA' } };
    history.replaceState({ position: 5 }, '', '/store/profile/OTRA');
    window.dispatchEvent(new PopStateEvent('popstate')); // perfil ajeno
    vi.runAllTimers();
    expect(fn).not.toHaveBeenCalled();
    dejar(); quitar();
  });
});

describe('rapidez del aviso', () => {
  it('quien escucha se entera en el mismo instante del «Atrás» (sin esperar timers)', () => {
    vi.useFakeTimers();
    try {
      localStorage.setItem('tiendas', JSON.stringify({ id: 'T1' }));
      history.replaceState({ position: 5 }, '', '/store/profile');
      const actual: any = { path: '/store/profile', params: {} };
      const router: any = { afterEach: () => {}, currentRoute: { value: actual } };
      const quitar = instalarTrampaAtras(router);
      const fn = vi.fn();
      const dejar = registrarAlAtras(fn);
      window.dispatchEvent(new PopStateEvent('popstate'));
      expect(fn).toHaveBeenCalledTimes(1); // sin vi.runAllTimers()
      dejar(); quitar();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('volver desde otra pantalla al perfil NO pregunta', () => {
  beforeEach(() => { vi.useFakeTimers(); history.replaceState({ position: 5 }, '', '/store/profile'); });
  afterEach(() => vi.useRealTimers());
  const montar = () => {
    sesion();
    const router: any = { afterEach: () => {}, currentRoute: { value: { path: '/store/profile', params: {} } } };
    const quitar = instalarTrampaAtras(router);
    const fn = vi.fn();
    const dejar = registrarAlAtras(fn);
    return { fn, limpiar: () => { dejar(); quitar(); } };
  };

  it('«Atrás» que cae en la trampa (venía del detalle de un artículo o una foto) no avisa', () => {
    const { fn, limpiar } = montar();
    window.dispatchEvent(new PopStateEvent('popstate', { state: { position: 5, trampaAtras: true } }));
    vi.runAllTimers();
    expect(fn).not.toHaveBeenCalled();
    limpiar();
  });

  it('«Atrás» que cae en la entrada original del perfil (quiso salir del perfil) sí avisa', () => {
    const { fn, limpiar } = montar();
    window.dispatchEvent(new PopStateEvent('popstate', { state: { position: 5 } }));
    expect(fn).toHaveBeenCalledTimes(1);
    limpiar();
  });

  it('«Atrás» que cae en otra pantalla (no es el perfil) no avisa', () => {
    const { fn, limpiar } = montar();
    history.replaceState({ position: 4 }, '', '/store/articles/T1');
    window.dispatchEvent(new PopStateEvent('popstate', { state: { position: 4 } }));
    expect(fn).not.toHaveBeenCalled();
    limpiar();
  });
});
