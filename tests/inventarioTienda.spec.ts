/** Pantalla «Inventario» (/store/inventario/:id) y su escritura segura de stock. */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { __reset, __getAt, runTransaction } from './mocks/firebaseDb';
import { routerMock, routeMock } from './setup';
import InventarioTienda from '@/modules/store/views/InventarioTienda.vue';
import MenuTienda from '@/modules/store/components/MenuTienda.vue';
import { ajustarStockVariante, fijarStockVariante } from '@/composables/useArticulos';

const T = 't1';
const stubs = { FontAwesomeIcon: true, PageHeader: true };
const v = (stock: number, extra: any = {}) => ({ stock, tieneStock: stock >= 0, estatus: true, sku: '', ...extra });

function datos() {
  __reset({
    articulos: {
      a1: { nombre: 'Pastel', tiendaId: T, variantes: [v(5, { color: 'Rojo' }), v(0, { color: 'Azul' })] },
      a2: { nombre: 'Galleta', tiendaId: T, variantes: [v(2)] },
      a3: { nombre: 'Café', tiendaId: T, variantes: [v(-1)] },
      a4: { nombre: 'Pausado', tiendaId: T, ventaPausada: true, variantes: [v(10)] },
      a5: { nombre: 'Baja', tiendaId: T, baja: true, variantes: [v(10)] },
      a6: { nombre: 'Ajeno', tiendaId: 'otra', variantes: [v(10)] },
    },
  });
}
const montar = async () => {
  const w = mount(InventarioTienda, { props: { id: T }, global: { stubs } });
  await flushPromises();
  return w;
};
const fila = (w: any, nombre: string, i = 0) =>
  w.findAll('[data-testid="fila-inventario"]').filter((f: any) => f.text().includes(nombre))[i];

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('tiendas', JSON.stringify({ id: T }));
  routerMock.replace.mockClear();
  routeMock.params = { id: T };
  (runTransaction as any).mockClear();
  datos();
});

describe('InventarioTienda', () => {
  it('lista solo variantes de artículos activos de la tienda', async () => {
    const w = await montar();
    expect(w.findAll('[data-testid="fila-inventario"]')).toHaveLength(5); // 2 + 1 + 1 + 1
    expect(w.text()).not.toContain('Ajeno');
    expect(w.text()).not.toContain('Baja');
    w.unmount();
  });

  it('+ y − llaman a la transacción; − no baja de 0; ilimitado no tiene botones', async () => {
    const w = await montar();
    await fila(w, 'Pastel', 0).get('[data-testid="mas"]').trigger('click');
    await fila(w, 'Pastel', 0).get('[data-testid="mas"]').trigger('click');
    await flushPromises();
    expect(runTransaction).toHaveBeenCalledTimes(2); // dos toques rápidos, ninguno se pierde
    expect(__getAt('articulos/a1/variantes/0/stock')).toBe(7);
    const menos0 = fila(w, 'Pastel', 1).get('[data-testid="menos"]');
    expect(menos0.attributes('disabled')).toBeDefined();
    expect(await ajustarStockVariante('a1', 1, -1, T)).toBe(0);
    expect(__getAt('articulos/a1/variantes/1/stock')).toBe(0);
    expect(__getAt('articulos/a1/variantes/1/tieneStock')).toBe(true); // 0 piezas sigue siendo controlada
    await ajustarStockVariante('a1', 1, 1, T);
    expect(__getAt('articulos/a1/variantes/1/tieneStock')).toBe(true);
    // ilimitado
    expect(await ajustarStockVariante('a3', 0, 1, T)).toBeNull();
    expect(__getAt('articulos/a3/variantes/0/stock')).toBe(-1);
    const cafe = fila(w, 'Café');
    expect(cafe.find('[data-testid="mas"]').exists()).toBe(false);
    expect(cafe.text()).toContain('Ilimitado');
    w.unmount();
  });

  it('fijar stock valida y guarda con Enter', async () => {
    await expect(fijarStockVariante('a2', 0, '-1', T)).rejects.toThrow();
    await expect(fijarStockVariante('a2', 0, '1.5', T)).rejects.toThrow();
    await expect(fijarStockVariante('a2', 0, '', T)).rejects.toThrow();
    await expect(fijarStockVariante('a2', 0, '1000000', T)).rejects.toThrow();
    expect(__getAt('articulos/a2/variantes/0/stock')).toBe(2);
    const w = await montar();
    const input = fila(w, 'Galleta').get('[data-testid="cantidad"]');
    await input.setValue('9');
    await input.trigger('keydown.enter');
    await flushPromises();
    expect(__getAt('articulos/a2/variantes/0/stock')).toBe(9);
    await input.setValue('abc');
    await input.trigger('keydown.enter');
    await flushPromises();
    expect(w.get('[role="alert"]').text()).toContain('Galleta');
    expect(__getAt('articulos/a2/variantes/0/stock')).toBe(9);
    w.unmount();
  });

  it('fijar stock 0 conserva tieneStock y rechaza ilimitadas o inexistentes', async () => {
    expect(await fijarStockVariante('a2', 0, 0, T)).toBe(0);
    expect(__getAt('articulos/a2/variantes/0/stock')).toBe(0);
    expect(__getAt('articulos/a2/variantes/0/tieneStock')).toBe(true);
    await expect(fijarStockVariante('a3', 0, 4, T)).rejects.toThrow(/control de stock/);
    await expect(fijarStockVariante('a2', 5, 4, T)).rejects.toThrow(/control de stock/);
    expect(__getAt('articulos/a3/variantes/0/stock')).toBe(-1);
  });

  it('variantes como objeto con hueco usan la clave real', async () => {
    __reset({ articulos: { h1: { nombre: 'Hueco', tiendaId: T, variantes: { 0: v(3), 2: v(4) } }, h2: { nombre: 'SinVar', tiendaId: T } } });
    const w = await montar();
    expect(w.findAll('[data-testid="fila-inventario"]')).toHaveLength(2);
    await fila(w, 'Hueco', 1).get('[data-testid="mas"]').trigger('click');
    await flushPromises();
    expect(__getAt('articulos/h1/variantes/2/stock')).toBe(5);
    expect(__getAt('articulos/h1/variantes/0/stock')).toBe(3);
    w.unmount();
  });

  it('pausar venta escribe ventaPausada', async () => {
    const w = await montar();
    await fila(w, 'Galleta').get('[data-testid="pausar"]').setValue(true);
    await flushPromises();
    expect(__getAt('articulos/a2/ventaPausada')).toBe(true);
    await fila(w, 'Pausado').get('[data-testid="pausar"]').setValue(false);
    await flushPromises();
    expect(__getAt('articulos/a4/ventaPausada')).toBe(false);
    w.unmount();
  });

  it('estados y filtros', async () => {
    const w = await montar();
    expect(fila(w, 'Galleta').get('[data-testid="estado"]').text()).toBe('Por agotarse');
    expect(fila(w, 'Pastel', 1).get('[data-testid="estado"]').text()).toBe('Agotado');
    expect(fila(w, 'Café').get('[data-testid="estado"]').text()).toBe('Sin control');
    expect(fila(w, 'Pausado').get('[data-testid="estado"]').text()).toBe('Venta pausada');
    await w.get('[data-filtro="agotado"]').trigger('click');
    expect(w.findAll('[data-testid="fila-inventario"]')).toHaveLength(1);
    await w.get('[data-filtro="bajo"]').trigger('click');
    expect(w.findAll('[data-testid="fila-inventario"]')).toHaveLength(1);
    await w.get('[data-filtro="pausado"]').trigger('click');
    expect(w.findAll('[data-testid="fila-inventario"]')).toHaveLength(1);
    await w.get('[data-filtro="todos"]').trigger('click');
    await w.get('[data-testid="buscador"]').setValue('gall');
    expect(w.findAll('[data-testid="fila-inventario"]')).toHaveLength(1);
    await w.get('[data-testid="buscador"]').setValue('zzz');
    expect(w.get('[data-testid="inventario-vacio"]').text()).toContain('coincide');
    w.unmount();
  });

  it('no escribe en artículos de otra tienda', async () => {
    await expect(ajustarStockVariante('a6', 0, 1, T)).rejects.toThrow(/no pertenece/);
    await expect(fijarStockVariante('a6', 0, 3, T)).rejects.toThrow(/no pertenece/);
    expect(__getAt('articulos/a6/variantes/0/stock')).toBe(10);
  });

  it('redirige al perfil si no es el dueño', async () => {
    localStorage.setItem('tiendas', JSON.stringify({ id: 'otra' }));
    const w = await montar();
    expect(routerMock.replace).toHaveBeenCalledWith('/store/profile');
    expect(w.find('[data-testid="fila-inventario"]').exists()).toBe(false);
    w.unmount();
  });
});

describe('MenuTienda: Inventario', () => {
  it('aparece para el dueño y emite «inventario»', () => {
    document.body.innerHTML = '';
    const w = mount(MenuTienda, { props: { abierto: true, esDueno: true, nombreTienda: 'X', cuenta: [], actualId: '' } as any, attachTo: document.body });
    const btn = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent?.includes('Inventario'))!;
    btn.click();
    expect(w.emitted('accion')?.[0]).toEqual(['inventario']);
    w.unmount();
  });
});
