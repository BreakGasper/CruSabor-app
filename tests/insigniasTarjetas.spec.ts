/**
 * Insignias sobre la foto de ProductCard (Nuevo, Por agotarse, Bajo pedido, Cerrada; máx. 2 por
 * prioridad) y Abierta/Cerrada en el banner de TiendaCard.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mount, flushPromises as fp } from '@vue/test-utils';
import { __reset } from './mocks/firebaseDb';
import { db } from '@/db';
import { sessionUser } from '@/utils/sessionUser';
import { __setHorarioPorTienda } from '@/composables/useHorarioTienda';
import ProductCard from '@/modules/home/components/ProductCard.vue';
import TiendaCard from '@/modules/home/components/TiendaCard.vue';
import type { Producto } from '@/types/Producto';

const flushPromises = async () => { await fp(); await new Promise((r) => setTimeout(r, 25)); await fp(); };

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const horario = (inicio: string, fin: string) =>
  Object.fromEntries(DIAS.map((d) => [d, { inicio, fin }])) as any;
const ABIERTA = horario('00:00', '23:59');
const CERRADA = horario('00:00', '00:01');

const haceDias = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const variante = (stock: number) => ({ sku: 'S1', stock, precio: 45, url: '', detalle: '' }) as any;
const producto = (extra: Partial<Producto> = {}): Producto =>
  ({
    articuloId: 'a1', nombre: 'Chocoflan', url: 'https://cdn.test/a.jpg', precio: 45, descripcion: '', categoria: 'Postres',
    tiendaId: 'tienda-A', variantes: [variante(10)], ...extra,
  }) as Producto;

let cleanups: Array<() => void> = [];
afterEach(() => { cleanups.forEach((c) => c()); cleanups = []; __setHorarioPorTienda(null); });
beforeEach(async () => {
  __reset({ tiendas: { 'tienda-A': { envioDomicilio: true } } });
  await db.Carrito.clear();
  await db.Favoritos.clear();
  sessionUser.value = { id: 'cliente-1' };
  __setHorarioPorTienda(null);
});

const stubs = { FontAwesomeIcon: true };
async function montar(p: Producto) {
  const w = mount(ProductCard, { props: { producto: p }, global: { stubs } });
  cleanups.push(() => w.unmount());
  await flushPromises();
  return w;
}
const hay = (w: any, id: string) => w.find(`[data-testid="insignia-${id}"]`).exists();

describe('ProductCard: insignias', () => {
  it('Nuevo: con fecha de hace 2 días sí, con hace 30 días no', async () => {
    expect(hay(await montar(producto({ fecha_hora: haceDias(2) })), 'nuevo')).toBe(true);
    expect(hay(await montar(producto({ fecha_hora: haceDias(30) })), 'nuevo')).toBe(false);
    expect(hay(await montar(producto({ fecha_hora: '' })), 'nuevo')).toBe(false);
    expect(hay(await montar(producto({ fecha_hora: haceDias(-3) })), 'nuevo')).toBe(false);
  });

  it('Por agotarse: stock 2 sí; stock 10 y -1 no', async () => {
    expect(hay(await montar(producto({ variantes: [variante(2)] })), 'por-agotarse')).toBe(true);
    expect(hay(await montar(producto({ variantes: [variante(10)] })), 'por-agotarse')).toBe(false);
    expect(hay(await montar(producto({ variantes: [variante(-1)] })), 'por-agotarse')).toBe(false);
  });

  it('Bajo pedido: con porPedido sí, y no se repite en la fila del precio', async () => {
    const w = await montar(producto({ porPedido: true }));
    expect(hay(w, 'bajo-pedido')).toBe(true);
    expect(w.text().match(/Bajo pedido/g)?.length).toBe(1);
    expect(w.find('.fila-precio').text()).not.toContain('Bajo pedido');
    expect(hay(await montar(producto()), 'bajo-pedido')).toBe(false);
  });

  it('Cerrada: tienda cerrada sí; abierta o sin datos no', async () => {
    __setHorarioPorTienda({ 'tienda-A': CERRADA });
    expect(hay(await montar(producto()), 'cerrada')).toBe(true);
    __setHorarioPorTienda({ 'tienda-A': ABIERTA });
    expect(hay(await montar(producto()), 'cerrada')).toBe(false);
    __setHorarioPorTienda(null);
    expect(hay(await montar(producto()), 'cerrada')).toBe(false);
  });

  it('máximo 2 insignias, por prioridad', async () => {
    __setHorarioPorTienda({ 'tienda-A': CERRADA });
    const w = await montar(producto({ variantes: [variante(1)], fecha_hora: haceDias(1) }));
    expect(w.findAll('.insignia').length).toBe(2);
    expect(hay(w, 'cerrada')).toBe(true);
    expect(hay(w, 'por-agotarse')).toBe(true);
    expect(hay(w, 'nuevo')).toBe(false);

    __setHorarioPorTienda({ 'tienda-A': ABIERTA });
    const w2 = await montar(producto({ porPedido: true, fecha_hora: haceDias(1) }));
    expect(w2.findAll('.insignia').map((e) => e.text())).toEqual(['Bajo pedido', 'Nuevo']);
  });
});

describe('TiendaCard: Abierta / Cerrada', () => {
  const tienda = { tiendaId: 't1', nombreTienda: 'X', categoria: 'Cat' } as any;
  const montarTienda = () => {
    const w = mount(TiendaCard, { props: { tienda }, global: { stubs: { RouterLink: true, FontAwesomeIcon: true } } });
    cleanups.push(() => w.unmount());
    return w;
  };

  it('abierta muestra Abierta', () => {
    __setHorarioPorTienda({ t1: ABIERTA });
    const w = montarTienda();
    expect(w.find('[data-testid="insignia-abierta"]').text()).toBe('Abierta');
    expect(w.find('[data-testid="insignia-cerrada"]').exists()).toBe(false);
  });

  it('cerrada muestra Cerrada', () => {
    __setHorarioPorTienda({ t1: CERRADA });
    const w = montarTienda();
    expect(w.find('[data-testid="insignia-cerrada"]').text()).toContain('Cerrada');
    expect(w.find('[data-testid="insignia-abierta"]').exists()).toBe(false);
  });

  it('sin datos de horario no muestra nada', () => {
    const w = montarTienda();
    expect(w.find('.insignia').exists()).toBe(false);
  });
});

describe('el paso del tiempo actualiza las insignias', () => {
  it('Cerrada aparece sola cuando la tienda cierra con la tarjeta abierta (sin fecha de producto)', async () => {
    const { vi } = await import('vitest');
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-06-15T18:00:00Z')); // lunes 12:00 en México
      const dias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
      const horario: any = {};
      dias.forEach((d) => (horario[d] = { inicio: '09:00', fin: '14:00' }));
      __setHorarioPorTienda({ 'tienda-A': horario });
      const w = mount(ProductCard, { props: { producto: { ...producto(), fecha_hora: undefined } as any }, global: { stubs: { FontAwesomeIcon: true, StarRating: true } } });
      await fp();
      expect(w.find('[data-testid="insignia-cerrada"]').exists()).toBe(false);
      vi.setSystemTime(new Date('2026-06-15T21:00:00Z')); // 15:00: ya cerró
      await vi.advanceTimersByTimeAsync(61_000);
      expect(w.find('[data-testid="insignia-cerrada"]').exists()).toBe(true);
      w.unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});
