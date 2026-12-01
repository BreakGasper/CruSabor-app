/**
 * Barra fija inferior del carrito: resumen en vivo (Dexie), regla de tiendas
 * cerradas igual que CartView, navegación y clase del body.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { db } from '@/db';
import { sessionUser } from '@/utils/sessionUser';
import { __setHorarioPorTienda } from '@/composables/useHorarioTienda';
import BarraCarrito from '@/components/BarraCarrito.vue';
import { flush } from './helpers';
import { routerMock } from './setup';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const horario = (inicio: string, fin: string) =>
  Object.fromEntries(DIAS.map((d) => [d, { inicio, fin }])) as any;
const ABIERTA = horario('00:00', '23:59');
const CERRADA = horario('00:00', '00:01');

const item = (id_articulo: string, id_tienda: string, precio: number, cantidad: number): any => ({
  sku: `SKU-${id_articulo}`, almacen: '', anticipo: 0, cantidad, categoria: '', descuentoCupon: 0,
  estatus: '', fechaEntrega: '', fecha_hora: '', id_articulo, id_pedido: '', id_usuario: 'cliente-1',
  metodo_pago: '', nombre: `P${id_articulo}`, precio, url: '', detalle: '', id_tienda,
});

let wrapper: VueWrapper | null = null;
const montar = async () => {
  wrapper = mount(BarraCarrito);
  await flush();
  await flush();
  return wrapper;
};

beforeEach(async () => {
  await db.Carrito.clear();
  routerMock.push.mockClear();
  sessionUser.value = { id: 'cliente-1', nombre: 'Cliente' };
  __setHorarioPorTienda({ A: ABIERTA, B: ABIERTA, C: CERRADA });
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  __setHorarioPorTienda(null);
});

describe('BarraCarrito', () => {
  it('sin artículos no se ve', async () => {
    const w = await montar();
    expect(w.find('[data-testid="barra-carrito"]').exists()).toBe(false);
  });

  it('con artículos de tiendas abiertas muestra cantidad y total', async () => {
    await db.Carrito.bulkAdd([item('1', 'A', 10, 2), item('2', 'B', 5.5, 1)]);
    const w = await montar();
    const barra = w.find('[data-testid="barra-carrito"]');
    expect(barra.exists()).toBe(true);
    expect(barra.get('[data-testid="barra-cantidad"]').text()).toBe('3');
    expect(barra.get('[data-testid="barra-total"]').text()).toBe('$25.50');
    expect(barra.attributes('aria-label')).toBe('Ver carrito, 3 artículos, subtotal $25.50');
  });

  it('los artículos de tiendas cerradas no cuentan', async () => {
    await db.Carrito.bulkAdd([item('1', 'A', 10, 1), item('2', 'C', 100, 4)]);
    const w = await montar();
    const barra = w.find('[data-testid="barra-carrito"]');
    expect(barra.get('[data-testid="barra-cantidad"]').text()).toBe('1');
    expect(barra.get('[data-testid="barra-total"]').text()).toBe('$10.00');
  });

  it('si solo hay artículos de tiendas cerradas no se muestra', async () => {
    await db.Carrito.add(item('2', 'C', 100, 4));
    const w = await montar();
    expect(w.find('[data-testid="barra-carrito"]').exists()).toBe(false);
  });

  it('al tocarla navega al carrito', async () => {
    await db.Carrito.add(item('1', 'A', 10, 1));
    const w = await montar();
    await w.find('[data-testid="barra-carrito"]').trigger('click');
    expect(routerMock.push).toHaveBeenCalledWith('/cart');
  });

  it('agrega y quita la clase con-barra-carrito del body', async () => {
    expect(document.body.classList.contains('con-barra-carrito')).toBe(false);
    await db.Carrito.add(item('1', 'A', 10, 1));
    const w = await montar();
    expect(document.body.classList.contains('con-barra-carrito')).toBe(true);
    w.unmount();
    wrapper = null;
    expect(document.body.classList.contains('con-barra-carrito')).toBe(false);
  });
});
