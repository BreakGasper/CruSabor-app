/**
 * Modo de la tienda que fija la dueña o dueño: 'abierta' | 'cerrada' | 'apagada'.
 * - cerrada: el catálogo se ve pero no se agrega al carrito ni se compra.
 * - apagada: sus artículos no aparecen en el catálogo público.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { __reset, __getAt } from './mocks/firebaseDb';
import { swalMock } from './setup';
import { withSetup } from './helpers';
import { db } from '@/db';
import { sessionUser } from '@/utils/sessionUser';
import { modoDe, tiendaCerrada, tiendaApagada, fijarModoTienda, MENSAJE_TIENDA_CERRADA_POR_DUENO } from '@/composables/modoTienda';
import { guardarSesionTienda } from '@/composables/cuentaTienda';
import { __setControlPorTienda, TiendaNoDisponibleError } from '@/composables/useMembresia';
import { useArticulos } from '@/composables/useArticulos';
import { useCarritoRapido } from '@/db/composables/useCarritoRapido';
import { guardarPedidos } from '@/composables/usePedidos';
import type { Producto } from '@/types/Producto';

const ABIERTA = 'tienda-abierta';
const CERRADA = 'tienda-cerrada';
const APAGADA = 'tienda-apagada';

const base = { telefono: '1', envioDomicilio: true, metodosPago: ['Efectivo'], horario: {}, estatus: 'activa', membresia: { vigenteHasta: '2099-12-31' } };
const producto = (id: string, tiendaId: string): Producto =>
  ({
    articuloId: id, nombre: `Prod ${id}`, url: '', precio: 10, descripcion: 'x', tiendaId, tiendaNombre: 'T',
    variantes: [{ sku: `S-${id}`, stock: 5, precio: 10, url: '', detalle: 'd' } as any],
  }) as Producto;

let cleanups: Array<() => void> = [];
afterEach(() => {
  cleanups.forEach((c) => c());
  cleanups = [];
  __setControlPorTienda(null);
  localStorage.clear();
});

beforeEach(async () => {
  __reset({
    tiendas: {
      [ABIERTA]: { ...base, nombreTienda: 'Abierta' },
      [CERRADA]: { ...base, nombreTienda: 'Cerrada', modoTienda: 'cerrada' },
      [APAGADA]: { ...base, nombreTienda: 'Apagada', modoTienda: 'apagada' },
    },
    articulos: Object.fromEntries(
      [['a-abierta', ABIERTA], ['a-cerrada', CERRADA], ['a-apagada', APAGADA]].map(([id, t]) => [id, { ...producto(id, t), articuloId: undefined }]),
    ),
    pedidos: {},
  });
  __setControlPorTienda(null);
  sessionUser.value = { id: 'cliente-1', nombre: 'Cliente' };
  await db.Carrito.clear();
  swalMock.fire.mockReset();
  swalMock.fire.mockResolvedValue({ isConfirmed: true });
});

describe('helpers puros', () => {
  it('sin valor o con valor desconocido la tienda está abierta', () => {
    expect(modoDe(null)).toBe('abierta');
    expect(modoDe({})).toBe('abierta');
    expect(modoDe({ modoTienda: 'otra' })).toBe('abierta');
    expect(tiendaCerrada({})).toBe(false);
    expect(tiendaApagada({})).toBe(false);
  });

  it('cerrada y apagada no dejan comprar; solo apagada oculta', () => {
    expect(modoDe({ modoTienda: 'cerrada' })).toBe('cerrada');
    expect(tiendaCerrada({ modoTienda: 'cerrada' })).toBe(true);
    expect(tiendaApagada({ modoTienda: 'cerrada' })).toBe(false);
    expect(tiendaCerrada({ modoTienda: 'apagada' })).toBe(true);
    expect(tiendaApagada({ modoTienda: 'apagada' })).toBe(true);
  });
});

describe('fijarModoTienda', () => {
  const sesion = (id: string) =>
    guardarSesionTienda({ id, nombre: 'x', nombreTienda: 'x', telefono: '1', cuenta: [{ id, nombreTienda: 'x' }] });

  it('la dueña con sesión de esa tienda lo guarda', async () => {
    sesion(ABIERTA);
    await fijarModoTienda(ABIERTA, 'apagada');
    expect(__getAt(`tiendas/${ABIERTA}/modoTienda`)).toBe('apagada');
    await fijarModoTienda(ABIERTA, 'abierta');
    expect(__getAt(`tiendas/${ABIERTA}/modoTienda`)).toBe('abierta');
  });

  it('sin sesión o con la sesión de otra tienda se rechaza y no escribe', async () => {
    await expect(fijarModoTienda(ABIERTA, 'cerrada')).rejects.toThrow();
    sesion(CERRADA);
    await expect(fijarModoTienda(ABIERTA, 'cerrada')).rejects.toThrow();
    expect(__getAt(`tiendas/${ABIERTA}/modoTienda`)).toBeUndefined();
  });

  it('rechaza un modo inválido', async () => {
    sesion(ABIERTA);
    await expect(fijarModoTienda(ABIERTA, 'x' as any)).rejects.toThrow();
  });
});

describe('catálogo (useArticulos)', () => {
  it('oculta los artículos de tiendas apagadas; los de cerradas siguen visibles', async () => {
    const { result, unmount } = withSetup(() => useArticulos());
    cleanups.push(unmount);
    await flushPromises();
    expect(result.articulos.value.map((a) => a.articuloId).sort()).toEqual(['a-abierta', 'a-cerrada']);
  });

  it('la dueña ve todos los suyos (incluirTiendasInactivas y cargarArticulosPorTienda)', async () => {
    const a = withSetup(() => useArticulos({ incluirTiendasInactivas: true }));
    cleanups.push(a.unmount);
    const b = withSetup(() => useArticulos());
    cleanups.push(b.unmount);
    b.result.cargarArticulosPorTienda(APAGADA);
    await flushPromises();
    expect(a.result.articulos.value).toHaveLength(3);
    expect(b.result.articulos.value.map((x) => x.articuloId)).toEqual(['a-apagada']);
  });
});

describe('carrito', () => {
  it('no agrega productos de una tienda cerrada ni apagada y avisa', async () => {
    const { result, unmount } = withSetup(() => useCarritoRapido());
    cleanups.push(unmount);
    await flushPromises();
    await result.aumentar(producto('a-cerrada', CERRADA));
    await result.aumentar(producto('a-apagada', APAGADA));
    expect(await db.Carrito.count()).toBe(0);
    expect(swalMock.fire).toHaveBeenCalledWith(expect.objectContaining({ text: MENSAJE_TIENDA_CERRADA_POR_DUENO }));
    expect(result.tiendaCerradaManual(producto('a-cerrada', CERRADA))).toBe(true);
    expect(result.tiendaCerradaManual(producto('a-abierta', ABIERTA))).toBe(false);
  });

  it('sí agrega de una tienda abierta', async () => {
    const { result, unmount } = withSetup(() => useCarritoRapido());
    cleanups.push(unmount);
    await flushPromises();
    await result.aumentar(producto('a-abierta', ABIERTA));
    expect(await db.Carrito.count()).toBe(1);
  });

  it('el checkout rechaza un carrito viejo con una tienda cerrada o apagada', async () => {
    const domicilio = { calle: 'A', numero: '1', colonia: 'C', municipio: 'M', estado: 'E', cp: '45100' };
    const item = (id: string, tienda: string) => ({
      id_articulo: id, sku: `S-${id}`, nombre: id, precio: 10, cantidad: 1, id_tienda: tienda, nombre_tienda: 'T',
    });
    for (const [id, t] of [['a-cerrada', CERRADA], ['a-apagada', APAGADA]]) {
      await expect(guardarPedidos([item('a-abierta', ABIERTA), item(id, t)], 'Efectivo', domicilio)).rejects.toBeInstanceOf(TiendaNoDisponibleError);
    }
    expect(__getAt('articulos/a-abierta/variantes/0/stock')).toBe(5);
    expect(__getAt('pedidos')).toEqual({});
  });
});

describe('asistente (servidor, regla replicada)', () => {
  it('modoTiendaDe coincide con modoDe', async () => {
    const { modoTiendaDe } = await import('../src/services/asistente/logica.ts');
    for (const t of [null, {}, { modoTienda: 'otra' }, { modoTienda: 'cerrada' }, { modoTienda: 'apagada' }, { modoTienda: 'abierta' }]) {
      expect(modoTiendaDe(t as any)).toBe(modoDe(t as any));
    }
  });

  it('buscarCatalogo excluye tiendas apagadas y marca las cerradas', async () => {
    const { buscarCatalogo, fichaArticulo } = await import('../src/services/asistente/logica.ts');
    const t = (modoTienda?: string) => ({ nombreTienda: 'Dulce', estatus: 'activa', membresia: { vigenteHasta: '2099-12-31' }, modoTienda });
    const tiendas = { ab: t(), ce: t('cerrada'), ap: t('apagada') };
    const arts = Object.fromEntries(['ab', 'ce', 'ap'].map((id) => [`a-${id}`, { nombre: `Pastel ${id}`, precio: 10, tiendaId: id, tiendaNombre: 'Dulce' }]));
    const r = buscarCatalogo(tiendas, arts, 'pastel', new Date(2026, 5, 1));
    expect(r.articulos.map((a) => a.nombre).sort()).toEqual(['Pastel ab', 'Pastel ce']);
    expect(r.articulos.find((a) => a.nombre === 'Pastel ce')?.tiendaCerrada).toBe(true);
    expect(r.articulos.find((a) => a.nombre === 'Pastel ab')?.tiendaCerrada).toBe(false);
    expect(fichaArticulo(r.articulos.find((a) => a.nombre === 'Pastel ce')!, '')).toContain('Tienda cerrada');
    expect(buscarCatalogo(tiendas, arts, 'Dulce', new Date(2026, 5, 1)).tiendas).toHaveLength(2);
  });
});
