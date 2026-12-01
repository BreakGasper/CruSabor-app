import { describe, it, expect, vi, beforeEach } from 'vitest';
import { __reset } from './mocks/firebaseDb';
import { flush, withSetup } from './helpers';
import { useArticulos } from '@/composables/useArticulos';
import { get as getMock } from './mocks/firebaseDb';

const art = (i: number) => [`-K${String(i).padStart(4, '0')}`, { nombre: `Artículo ${i}`, tiendaId: 'T1', precio: 10 + i, variantes: [{ sku: 'S', stock: 5 }] }] as const;
const catalogo = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => art(i + 1)));

beforeEach(() => {
  __reset({ tiendas: { T1: { nombreTienda: 'T', estatus: 'activa', membresia: { plan: 'mensual', vigenteHasta: '2099-12-31' } } }, articulos: catalogo(100) });
});

describe('useArticulos con carga rápida', () => {
  it('pide primero solo los últimos N artículos y luego el catálogo completo', async () => {
    getMock.mockClear();
    const { result, unmount } = withSetup(() => useArticulos({ rapido: 40 }));
    // la tanda rápida es una consulta con límite
    const llamada = getMock.mock.calls.at(-1)![0] as any;
    expect(llamada.__limitLast).toBe(40);
    await flush();
    // ya con el catálogo completo (el mock responde al instante), pisa a la tanda rápida
    expect(result.articulos.value).toHaveLength(100);
    expect(result.loading.value).toBe(false);
    expect(result.catalogoCompleto.value).toBe(true);
    unmount();
  });

  it('la tanda rápida trae los más nuevos (claves más altas)', async () => {
    getMock.mockClear();
    const { result, unmount } = withSetup(() => useArticulos({ rapido: 5 }));
    const snap = await (getMock.mock.results.at(-1)!.value as Promise<any>);
    const claves = Object.keys(snap.val());
    expect(claves).toEqual(['-K0096', '-K0097', '-K0098', '-K0099', '-K0100']);
    await flush();
    unmount();
    void result;
  });

  it('sin la opción se comporta como siempre: solo el catálogo completo', async () => {
    getMock.mockClear();
    const { result, unmount } = withSetup(() => useArticulos());
    await flush();
    expect(getMock).not.toHaveBeenCalled();
    expect(result.articulos.value).toHaveLength(100);
    unmount();
  });

  it('la tanda rápida no pisa al catálogo completo si este llegó antes', async () => {
    // el catálogo completo llega primero: la tanda (más vieja) se descarta
    let resolver: (v: any) => void = () => {};
    getMock.mockImplementationOnce(() => new Promise((ok) => (resolver = ok)) as any);
    const { result, unmount } = withSetup(() => useArticulos({ rapido: 3 }));
    await flush();
    expect(result.articulos.value).toHaveLength(100); // llegó el completo
    resolver({ val: () => ({ '-K0001': { nombre: 'viejo', tiendaId: 'T1' } }) });
    await flush();
    expect(result.articulos.value).toHaveLength(100); // la tanda tardía no lo reduce
    unmount();
  });
});

describe('Portada: productos por tandas', () => {
  it('pinta 12, y más al acercarse al final; una búsqueda vuelve a empezar', async () => {
    const callbacks: Array<(e: any[]) => void> = [];
    (globalThis as any).IntersectionObserver = class {
      constructor(cb: any) { callbacks.push(cb); }
      observe() {}
      disconnect() {}
    };
    const { shallowMount, flushPromises } = await import('@vue/test-utils');
    const { default: Home } = await import('@/modules/home/views/Home.vue');
    const w = shallowMount(Home);
    await flushPromises();
    await flushPromises();
    const tarjetas = () => w.findAll('product-card-stub').length;
    expect(tarjetas()).toBe(12);
    expect(w.find('[data-testid="centinela"]').exists()).toBe(true);
    callbacks.at(-1)!([{ isIntersecting: true }]);
    await flushPromises();
    expect(tarjetas()).toBe(24);
    // a la búsqueda se le aplica el catálogo completo, también por tandas
    await w.find('#buscar-productos').setValue('Artículo 9');
    await flushPromises();
    expect(tarjetas()).toBeLessThanOrEqual(12);
    expect(tarjetas()).toBeGreaterThan(0);
    w.unmount();
    delete (globalThis as any).IntersectionObserver;
  });

  it('la búsqueda tolera errores de escritura y muestra estado sin resultados', async () => {
    const { shallowMount, flushPromises } = await import('@vue/test-utils');
    const { default: Home } = await import('@/modules/home/views/Home.vue');
    const w = shallowMount(Home);
    await flushPromises();
    await flushPromises();
    await w.find('#buscar-productos').setValue('Articulo 9');
    await flushPromises();
    expect(w.findAll('product-card-stub').length).toBeGreaterThan(0);
    expect(w.find('[data-testid="sin-resultados"]').exists()).toBe(false);
    await w.find('#buscar-productos').setValue('zxqwvk');
    await flushPromises();
    expect(w.findAll('product-card-stub').length).toBe(0);
    expect(w.find('[data-testid="sin-resultados"]').exists()).toBe(true);
    w.unmount();
  });

  it('sin soporte de IntersectionObserver se pintan todos (nunca se queda a medias)', async () => {
    delete (globalThis as any).IntersectionObserver;
    const { shallowMount, flushPromises } = await import('@vue/test-utils');
    const { default: Home } = await import('@/modules/home/views/Home.vue');
    const w = shallowMount(Home);
    await flushPromises();
    await flushPromises();
    await flushPromises();
    expect(w.findAll('product-card-stub').length).toBe(100);
    w.unmount();
  });
});
