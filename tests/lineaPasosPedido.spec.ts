/**
 * LineaPasosPedido: línea de seguimiento del cliente con la hora de cada paso
 * y el renglón de tiempo restante. Todas las fechas son relativas a `ahora`.
 */
import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import LineaPasosPedido from '@/modules/home/components/LineaPasosPedido.vue';
import type { Pedido, HistorialPedido, EstatusPedido } from '@/composables/usePedidos';

// 20:00 UTC = 14:00 en Ciudad de México (sin horario de verano desde 2022)
const AHORA = new Date('2026-06-15T20:00:00Z');
const hace = (min: number) => new Date(AHORA.getTime() - min * 60_000).toISOString();

function pedido(estatus: EstatusPedido, minDesdeCreacion: number, historial: HistorialPedido[] = []): Pedido {
  return {
    id_pedido: 'p1',
    id_usuario: 'u1',
    metodo_pago: 'Efectivo',
    total_compra: 100,
    estatus,
    estatusPorTienda: { 'tienda-A': estatus },
    historial,
    fecha_hora: '15/6/2026',
    fecha_creacion: hace(minDesdeCreacion),
    items: [{ id_articulo: 'a1', nombreProducto: 'Pan', precio: 10, cantidad: 1, proveedor: 'tienda-A' }],
  } as unknown as Pedido;
}

const montar = (p: Pedido, ahora = AHORA) => mount(LineaPasosPedido, { props: { pedido: p, ahora } });
const hora = (w: any, e: string) => w.get(`[data-testid="hora-${e}"]`).text();

describe('LineaPasosPedido', () => {
  it('Preparacion: solo Recibido alcanzado, con su hora; el resto "—"', () => {
    const w = montar(pedido('Preparacion', 2));
    expect(hora(w, 'Preparacion')).toBe('hoy 13:58');
    expect(hora(w, 'Atendiendo')).toBe('—');
    expect(hora(w, 'Enviado')).toBe('—');
    expect(hora(w, 'Entregado')).toBe('—');
    expect(w.findAll('.step.done')).toHaveLength(1);
    expect(w.get('[data-testid="paso-Preparacion"]').text()).toContain('Recibido');
  });

  it('Enviado con historial: cada paso muestra la hora de su primera entrada', () => {
    const h: HistorialPedido[] = [
      { estatus: 'Preparacion', fecha: '2026-06-14T20:32:00Z', por: 'cliente' },
      { estatus: 'Atendiendo', fecha: '2026-06-15T19:10:00Z', por: 'tienda' },
      { estatus: 'Atendiendo', fecha: '2026-06-15T19:11:00Z', por: 'tienda', tiendaId: 'otra' },
      { estatus: 'Enviado', fecha: '2026-06-15T19:45:00Z', por: 'tienda' },
    ];
    const w = montar(pedido('Enviado', 120, h));
    expect(hora(w, 'Preparacion')).toMatch(/^14 jun\.? 14:32$|^14 jun 14:32$/);
    expect(hora(w, 'Atendiendo')).toBe('hoy 13:10');
    expect(hora(w, 'Enviado')).toBe('hoy 13:45');
    expect(hora(w, 'Entregado')).toBe('—');
    expect(w.findAll('.step.done')).toHaveLength(3);
  });

  it('Cancelado: pasos alcanzados + paso rojo Cancelado, sin pasos pendientes', () => {
    const h: HistorialPedido[] = [
      { estatus: 'Preparacion', fecha: hace(4), por: 'cliente' },
      { estatus: 'Cancelado', fecha: hace(1), por: 'cliente', nota: 'Ya no lo necesito' },
    ];
    const w = montar(pedido('Cancelado', 4, h));
    expect(w.find('[data-testid="paso-Preparacion"]').exists()).toBe(true);
    expect(w.find('[data-testid="paso-Atendiendo"]').exists()).toBe(false);
    expect(w.find('[data-testid="paso-Enviado"]').exists()).toBe(false);
    expect(w.find('[data-testid="paso-Entregado"]').exists()).toBe(false);
    const c = w.get('[data-testid="paso-Cancelado"]');
    expect(c.classes()).toContain('cancelado');
    expect(c.attributes('aria-current')).toBe('step');
    expect(hora(w, 'Cancelado')).toBe('hoy 13:59');
    expect(w.findAll('.step.pendiente')).toHaveLength(0);
    // el motivo lo muestra el padre
    expect(w.text()).not.toContain('Ya no lo necesito');
  });

  it('tiempo-cancelar: visible dentro de 5 min y ausente después', () => {
    const dentro = montar(pedido('Preparacion', 2));
    const t = dentro.get('[data-testid="tiempo-cancelar"]').text();
    expect(t).toContain('Puedes cancelar sin hablar con la tienda');
    expect(t).toContain('quedan 3 min');
    expect(dentro.find('[data-testid="tiempo-atencion"]').exists()).toBe(false);

    const despues = montar(pedido('Preparacion', 6));
    expect(despues.find('[data-testid="tiempo-cancelar"]').exists()).toBe(false);
  });

  it('tiempo-atencion: visible pasada la ventana en Preparacion y ausente en Atendiendo', () => {
    const w = montar(pedido('Preparacion', 10));
    expect(w.find('[data-testid="tiempo-cancelar"]').exists()).toBe(false);
    const t = w.get('[data-testid="tiempo-atencion"]').text();
    expect(t).toContain('Si la tienda no lo atiende en');
    expect(t).toContain('se cancela solo');

    const atendiendo = montar(pedido('Atendiendo', 10));
    expect(atendiendo.find('[data-testid="tiempo-atencion"]').exists()).toBe(false);
    expect(atendiendo.find('[data-testid="tiempo-cancelar"]').exists()).toBe(false);
  });

  it('aria-current solo en el paso actual y texto para lector de pantalla', () => {
    const h: HistorialPedido[] = [
      { estatus: 'Preparacion', fecha: hace(30), por: 'cliente' },
      { estatus: 'Atendiendo', fecha: '2026-06-15T19:32:00Z', por: 'tienda' },
    ];
    const w = montar(pedido('Atendiendo', 30, h));
    const actuales = w.findAll('[aria-current="step"]');
    expect(actuales).toHaveLength(1);
    expect(actuales[0].attributes('data-testid')).toBe('paso-Atendiendo');
    expect(w.get('ol').element.tagName).toBe('OL');
    expect(w.get('[data-testid="paso-Atendiendo"] .visually-hidden').text()).toBe(
      'Paso 2 de 4: Atendiendo, hoy 13:32',
    );
    expect(w.get('[data-testid="paso-Enviado"] .visually-hidden').text()).toBe(
      'Paso 3 de 4: Enviado, pendiente',
    );
  });
});

describe('casos borde', () => {
  const ahora = new Date('2026-06-15T20:00:00Z');
  const base: any = { id_pedido: 'P1', items: [{ proveedor: 'A' }, { proveedor: 'B' }], estatus: 'Cancelado', estatusPorTienda: { A: 'Cancelado', B: 'Cancelado' }, fecha_creacion: '2026-06-15T18:00:00Z' };
  it('varias tiendas: «Cancelado» muestra la hora de la ÚLTIMA cancelación', () => {
    const w = mount(LineaPasosPedido, { props: { ahora, pedido: { ...base, historial: [
      { estatus: 'Cancelado', fecha: '2026-06-15T18:40:00Z', por: 'sistema', tiendaId: 'A' },
      { estatus: 'Cancelado', fecha: '2026-06-15T19:30:00Z', por: 'tienda', tiendaId: 'B' },
    ] } } });
    expect(w.get('[data-testid="hora-Cancelado"]').text()).toBe('hoy 13:30');
  });
  it('pedido viejo sin fecha_creacion: «Recibido» usa la fecha en texto', () => {
    const w = mount(LineaPasosPedido, { props: { ahora, pedido: { id_pedido: 'P2', items: [], estatus: 'Preparacion', fecha_hora: '15/6/2026, 12:05:00' } as any } });
    expect(w.get('[data-testid="hora-Preparacion"]').text()).not.toBe('—');
  });
  it('medianoche: 00:05 y no 24:05', () => {
    const w = mount(LineaPasosPedido, { props: { ahora, pedido: { id_pedido: 'P3', items: [], estatus: 'Preparacion', fecha_creacion: '2026-06-15T06:05:00Z' } as any } });
    expect(w.get('[data-testid="hora-Preparacion"]').text()).toContain('00:05');
  });
});
