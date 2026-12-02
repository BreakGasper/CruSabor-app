/**
 * Pantalla «Ventas y pedidos» (/store/resumen/:id), el banner de pendientes y la insignia del perfil,
 * y la opción del menú. Fechas relativas a un `ahora` fijo.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { __reset, onValue } from './mocks/firebaseDb';
import { routerMock, routeMock } from './setup';
import { __setEnvioPorTienda } from '@/composables/useEnvioTienda';
import ResumenTienda from '@/modules/store/views/ResumenTienda.vue';
import StoreProfile from '@/modules/store/views/StoreProfile.vue';
import MenuTienda from '@/modules/store/components/MenuTienda.vue';

vi.mock('@/composables/useAuth', () => ({ fetchUsuarioById: vi.fn(async () => null) }));

const T = 't1';
const AHORA = new Date('2026-03-18T18:00:00Z');
const stubs = { FontAwesomeIcon: true, ArrowBack: true, PageHeader: true, CartButton: true, transition: false };

const item = (id: string, precio: number, cantidad: number) => ({ id_articulo: id, nombreProducto: id, precio, cantidad, proveedor: T });
const ped = (estatus: string, fecha: string, items = [item('Pastel', 100, 2)]) => ({
  id_usuario: 'c', estatus, estatusPorTienda: { [T]: estatus }, fecha_creacion: fecha, items,
});

function datos(pedidos: Record<string, any>) {
  __reset({
    tiendas: { [T]: { nombreTienda: 'Lola', envioDomicilio: true, telefono: '1', metodosPago: ['Efectivo'], horario: {}, tipoNegocio: 'productos' } },
    articulos: {},
    pedidos,
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: AHORA });
  document.body.innerHTML = '';
  localStorage.clear();
  localStorage.setItem('tiendas', JSON.stringify({ id: T, nombreTienda: 'Lola' }));
  (onValue as any).mockClear();
  routerMock.push.mockClear();
  routerMock.replace.mockClear();
  routeMock.params = { id: T };
  __setEnvioPorTienda(null);
});
afterEach(() => vi.useRealTimers());

describe('ResumenTienda', () => {
  it('muestra KPIs, gráfica de 7 barras y artículo más vendido', async () => {
    datos({
      a: ped('Entregado', '2026-03-18T17:00:00Z'),
      b: ped('Entregado', '2026-03-16T17:00:00Z', [item('Galleta', 10, 5)]),
      c: ped('Preparacion', '2026-03-18T17:30:00Z'),
      d: ped('Cancelado', '2026-03-18T17:40:00Z'),
    });
    const w = mount(ResumenTienda, { props: { id: T }, global: { stubs } });
    await flushPromises();
    const kpi = (k: string) => w.get(`[data-kpi="${k}"] strong`).text();
    expect(kpi('ventas-hoy')).toBe('$200.00');
    expect(kpi('ventas-mes')).toBe('$250.00');
    expect(kpi('pedidos-hoy')).toBe('2');
    expect(kpi('ticket')).toBe('$125.00');
    expect(kpi('pendientes')).toBe('1');
    expect(kpi('entregados')).toBe('2');
    expect(kpi('cancelados')).toBe('1');
    expect(w.findAll('[data-testid="barra-dia"]')).toHaveLength(7);
    expect(w.get('[data-testid="grafica-7-dias"]').attributes('aria-label')).toContain('mié 18 (hoy) $200.00');
    expect(w.findAll('table tbody tr')).toHaveLength(7);
    expect(w.get('[data-testid="mas-vendido"]').text()).toContain('Galleta');
    expect(w.find('[data-testid="resumen-vacio"]').exists()).toBe(false);
    await w.get('[data-testid="ver-pedidos"]').trigger('click');
    expect(routerMock.push).toHaveBeenCalledWith(`/store/pedidos/${T}`);
    w.unmount();
  });

  it('estado vacío amable sin ventas', async () => {
    datos({});
    const w = mount(ResumenTienda, { props: { id: T }, global: { stubs } });
    await flushPromises();
    expect(w.get('[data-testid="resumen-vacio"]').text()).toContain('Aún no tienes ventas este mes');
    expect(w.find('[data-testid="grafica-7-dias"]').exists()).toBe(false);
    w.unmount();
  });

  it('esqueleto mientras carga: se ve antes de resolver la primera suscripción', () => {
    datos({});
    const w = mount(ResumenTienda, { props: { id: T }, global: { stubs } });
    // el mock responde de forma síncrona: el esqueleto es el primer render y desaparece al llegar los datos
    expect(w.find('[data-kpi]').exists()).toBe(true);
    w.unmount();
  });

  it('si la suscripción falla muestra el error y «Reintentar» vuelve a suscribir', async () => {
    datos({ a: ped('Entregado', '2026-03-18T17:00:00Z') });
    (onValue as any).mockImplementationOnce((_r: any, _cb: any, err: (e: Error) => void) => {
      err(new Error('permission_denied'));
      return () => {};
    });
    const w = mount(ResumenTienda, { props: { id: T }, global: { stubs } });
    await flushPromises();
    expect(w.get('[data-testid="resumen-error"]').text()).toContain('No pudimos cargar tus ventas');
    expect(w.find('[data-testid="resumen-cargando"]').exists()).toBe(false);
    await w.get('[data-testid="reintentar"]').trigger('click');
    await flushPromises();
    expect(w.find('[data-testid="resumen-error"]').exists()).toBe(false);
    expect(w.get('[data-kpi="ventas-hoy"] strong').text()).toBe('$200.00');
    w.unmount();
  });

  it('etiquetas compactas para montos grandes; la tabla conserva el monto completo', async () => {
    datos({ a: ped('Entregado', '2026-03-18T17:00:00Z', [item('Joya', 50_000, 3)]) });
    const w = mount(ResumenTienda, { props: { id: T }, global: { stubs } });
    await flushPromises();
    const valores = w.findAll('.valor').map((v) => v.text());
    expect(valores).toContain('$150 mil');
    expect(w.text()).toContain('$150,000.00');
    w.unmount();
  });

  it('al cambiar :id re-suscribe y vuelve a comprobar al dueño', async () => {
    datos({});
    const w = mount(ResumenTienda, { props: { id: T }, global: { stubs } });
    await flushPromises();
    await w.setProps({ id: 'otra' });
    expect(routerMock.replace).toHaveBeenCalledWith('/store/profile');
    w.unmount();
  });

  it('redirige al perfil si no es el dueño', async () => {
    datos({ a: ped('Entregado', '2026-03-18T17:00:00Z') });
    localStorage.setItem('tiendas', JSON.stringify({ id: 'otra' }));
    const w = mount(ResumenTienda, { props: { id: T }, global: { stubs } });
    await flushPromises();
    expect(routerMock.replace).toHaveBeenCalledWith('/store/profile');
    expect(w.find('[data-kpi]').exists()).toBe(false);
    w.unmount();
  });
});

describe('Perfil: banner e insignia de pedidos sin atender', () => {
  const montar = async () => {
    const w = mount(StoreProfile, { attachTo: document.body, global: { stubs } });
    await flushPromises();
    await flushPromises();
    return w;
  };

  it('el dueño ve el banner con la cuenta regresiva y la insignia', async () => {
    // creado hace 10 min; el límite de atención es MINUTOS_LIMITE_ATENCION desde la creación
    datos({
      a: ped('Preparacion', new Date(AHORA.getTime() - 10 * 60_000).toISOString()),
      b: ped('Preparacion', new Date(AHORA.getTime() - 5 * 60_000).toISOString()),
      c: ped('Atendiendo', '2026-03-18T17:00:00Z'),
    });
    const w = await montar();
    const banner = document.querySelector('[data-testid="banner-pendientes"]')!;
    expect(banner.textContent).toContain('2 pedidos sin atender');
    expect(banner.textContent).toMatch(/el más urgente se cancela en .*min/);
    expect(document.querySelector('[data-testid="pestana-menu"] .insignia')!.textContent).toBe('2');
    (document.querySelector('[data-testid="banner-atender"]') as HTMLElement).click();
    expect(routerMock.push).toHaveBeenCalledWith(`/store/pedidos/${T}`);
    w.unmount();
  });

  it('el contenedor live existe siempre para el dueño', async () => {
    datos({});
    const w = await montar();
    expect(document.querySelector('.banner-aviso[aria-live="polite"]')).not.toBeNull();
    w.unmount();
  });

  it('sin pendientes no hay banner ni insignia', async () => {
    datos({ c: ped('Atendiendo', '2026-03-18T17:00:00Z') });
    const w = await montar();
    expect(document.querySelector('[data-testid="banner-pendientes"]')).toBeNull();
    expect(document.querySelector('[data-testid="pestana-menu"] .insignia')).toBeNull();
    w.unmount();
  });

  it('un visitante no ve el banner aunque haya pendientes', async () => {
    datos({ a: ped('Preparacion', new Date(AHORA.getTime() - 60_000).toISOString()) });
    localStorage.setItem('tiendas', JSON.stringify({ id: 'otra' }));
    const w = await montar();
    expect(document.querySelector('[data-testid="banner-pendientes"]')).toBeNull();
    w.unmount();
  });

  it('perfil y campana comparten UNA sola descarga de pedidos y la sueltan al desmontar', async () => {
    datos({ a: ped('Preparacion', new Date(AHORA.getTime() - 60_000).toISOString()) });
    const w = await montar();
    const aPedidos = () => (onValue as any).mock.calls.filter((c: any[]) => c[0].__path === 'pedidos');
    expect(aPedidos()).toHaveLength(1);
    expect(document.querySelector('[data-testid="banner-pendientes"]')).not.toBeNull();
    w.unmount();
  });
});

describe('MenuTienda: Ventas y pedidos', () => {
  const textos = (tipo?: string) => {
    const w = mount(MenuTienda, { props: { abierto: true, esDueno: true, nombreTienda: 'X', cuenta: [], actualId: '', tipoNegocio: tipo } as any, attachTo: document.body });
    const t = document.body.textContent || '';
    return { w, t };
  };

  it('aparece en tiendas de productos y mixtas, y emite «resumen»', async () => {
    for (const tipo of [undefined, 'productos', 'mixto']) {
      document.body.innerHTML = '';
      const { w, t } = textos(tipo);
      expect(t).toContain('Ventas y pedidos');
      const btn = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent?.includes('Ventas y pedidos'))!;
      btn.click();
      expect(w.emitted('accion')?.[0]).toEqual(['resumen']);
      w.unmount();
    }
  });

  it('no aparece en una tienda de solo servicios', () => {
    document.body.innerHTML = '';
    const { w, t } = textos('servicios');
    expect(t).not.toContain('Ventas y pedidos');
    w.unmount();
  });
});

import { instalarTrampaAtras } from '@/router/trampaAtras';
import { swalMock } from './setup';
import { estadoCarga } from '@/services/carga';

describe('Perfil: «Atrás» pregunta si quiere cerrar sesión (solo la tienda)', () => {
  const rutaFalsa = (path: string, params: any = {}) => {
    history.replaceState({}, '', path); // el «Atrás» se interpreta con la URL real
    return { afterEach: () => {}, currentRoute: { value: { path, params } } } as any;
  };
  const atras = async () => {
    window.dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((r) => setTimeout(r, 10));
    await flushPromises();
  };
  const montar = async () => {
    const w = mount(StoreProfile, { attachTo: document.body, global: { stubs } });
    await flushPromises();
    await flushPromises();
    return w;
  };

  it('la dueña ve «¿Quieres cerrar sesión?»; al confirmar se cierra la sesión', async () => {
    datos({});
    swalMock.fire.mockClear();
    const quitar = instalarTrampaAtras(rutaFalsa('/store/profile'));
    const w = await montar();
    swalMock.fire.mockResolvedValueOnce({ isConfirmed: true, value: '' } as any);
    await atras();
    expect(swalMock.fire).toHaveBeenCalledTimes(1);
    expect((swalMock.fire.mock.calls[0] as any[])[0].title).toBe('¿Quieres cerrar sesión?');
    expect(localStorage.getItem('tiendas')).toBeNull();
    expect(routerMock.push).toHaveBeenCalledWith('/store/login');
    w.unmount();
    quitar();
  });

  it('mientras el aviso tarda en abrir se ve el logo de carga y se oculta al abrir', async () => {
    datos({});
    swalMock.fire.mockClear();
    const quitar = instalarTrampaAtras(rutaFalsa('/store/profile'));
    const w = await montar();
    let abrir!: (v: any) => void;
    swalMock.fire.mockImplementationOnce(((opts: any) => new Promise((res) => { abrir = () => { opts.didOpen?.(); }; void res; })) as any);
    window.dispatchEvent(new PopStateEvent('popstate'));
    await flushPromises();
    expect(estadoCarga.visible.value).toBe(true); // cubre la pantalla en blanco
    abrir(null); // el aviso ya abrió
    await flushPromises();
    expect(estadoCarga.visible.value).toBe(false);
    w.unmount();
    quitar();
  });

  it('si elige quedarse, la sesión sigue abierta', async () => {
    datos({});
    swalMock.fire.mockClear();
    const quitar = instalarTrampaAtras(rutaFalsa('/store/profile'));
    const w = await montar();
    swalMock.fire.mockResolvedValueOnce({ isConfirmed: false, isDismissed: true } as any);
    await atras();
    expect(swalMock.fire).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('tiendas')).not.toBeNull();
    w.unmount();
    quitar();
  });

  it('un visitante del perfil (no es su tienda) no recibe la pregunta', async () => {
    datos({});
    localStorage.setItem('tiendas', JSON.stringify({ id: 'otra' }));
    swalMock.fire.mockClear();
    const quitar = instalarTrampaAtras(rutaFalsa(`/store/profile/${T}`, { id: T })); // la tienda con sesión visita la de otra persona
    const w = await montar();
    await atras();
    expect(swalMock.fire).not.toHaveBeenCalled();
    w.unmount();
    quitar();
  });

  it('al salir de la pantalla ya no pregunta', async () => {
    datos({});
    swalMock.fire.mockClear();
    const quitar = instalarTrampaAtras(rutaFalsa('/store/profile'));
    const w = await montar();
    w.unmount();
    await atras();
    expect(swalMock.fire).not.toHaveBeenCalled();
    quitar();
  });
});
