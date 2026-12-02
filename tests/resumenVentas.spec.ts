/**
 * Resumen de ventas de una tienda: solo cuenta lo ENTREGADO, solo los items de esa tienda,
 * con día y mes en la zona de México (también cerca de la medianoche UTC).
 */
import { describe, it, expect } from 'vitest';
import { resumirVentas, diaEnZona, formatoMoneda } from '@/modules/store/utils/resumenVentas';
import type { Pedido } from '@/composables/usePedidos';

const T = 'tA';
// Miércoles 18 de marzo de 2026, 12:00 en México (UTC-6)
const AHORA = new Date('2026-03-18T18:00:00Z');

let n = 0;
function pedido(extra: Record<string, any> = {}): Pedido {
  const estatus = extra.estatus ?? 'Entregado';
  return {
    id_pedido: `p${++n}`,
    estatus,
    estatusPorTienda: { [T]: estatus },
    fecha_creacion: '2026-03-18T17:00:00Z',
    items: [{ id_articulo: 'a1', nombreProducto: 'Pastel', precio: 100, cantidad: 2, proveedor: T }],
    total_compra: 999,
    ...extra,
  } as unknown as Pedido;
}

describe('resumirVentas', () => {
  it('solo suma lo entregado: ni cancelados ni en proceso', () => {
    const r = resumirVentas(
      [pedido(), pedido({ estatus: 'Cancelado' }), pedido({ estatus: 'Enviado' }), pedido({ estatus: 'Atendiendo' }), pedido({ estatus: 'Preparacion' })],
      T,
      AHORA,
    );
    expect(r.ventasHoy).toBe(200);
    expect(r.ventasMes).toBe(200);
    expect(r.entregadosMes).toBe(1);
    expect(r.ticketPromedioMes).toBe(200);
    expect(r.canceladosMes).toBe(1);
    expect(r.pendientes).toBe(1);
    expect(r.enProceso).toBe(2);
    // pedidos: todos menos el cancelado
    expect(r.pedidosHoy).toBe(4);
  });

  it('multi-tienda: solo cuentan los items de la tienda y su propio estatus', () => {
    const mixto = pedido({
      estatus: 'Enviado',
      estatusPorTienda: { [T]: 'Entregado', otra: 'Preparacion' },
      items: [
        { id_articulo: 'a1', nombreProducto: 'Pastel', precio: 100, cantidad: 1, proveedor: T },
        { id_articulo: 'x', nombreProducto: 'Ajeno', precio: 500, cantidad: 3, proveedor: 'otra' },
      ],
    });
    const r = resumirVentas([mixto], T, AHORA);
    expect(r.ventasMes).toBe(100);
    expect(resumirVentas([mixto], 'otra', AHORA).ventasMes).toBe(0);
    expect(resumirVentas([mixto], 'otra', AHORA).pendientes).toBe(1);
  });

  it('usa la fecha del historial de ESA tienda para la venta', () => {
    const p = pedido({
      fecha_creacion: '2026-03-10T17:00:00Z',
      historial: [
        { estatus: 'Entregado', fecha: '2026-03-17T17:00:00Z', por: 'tienda', tiendaId: 'otra' },
        { estatus: 'Entregado', fecha: '2026-03-18T17:00:00Z', por: 'tienda', tiendaId: T },
      ],
      items: [
        { id_articulo: 'a1', nombreProducto: 'Pastel', precio: 50, cantidad: 1, proveedor: T },
        { id_articulo: 'x', nombreProducto: 'Ajeno', precio: 5, cantidad: 1, proveedor: 'otra' },
      ],
      estatusPorTienda: { [T]: 'Entregado', otra: 'Entregado' },
    });
    const r = resumirVentas([p], T, AHORA);
    expect(r.ventasHoy).toBe(50); // vendido hoy aunque se pidió el día 10
    expect(r.pedidosHoy).toBe(0); // el pedido es del día 10
    expect(r.pedidosMes).toBe(1);
  });

  it('día y mes en zona de México aunque en UTC ya sea otro día', () => {
    // 19 mar 03:30Z = 18 mar 21:30 en México -> hoy
    const tarde = pedido({ fecha_creacion: '2026-03-19T03:30:00Z' });
    // 1 mar 05:30Z = 28 feb 23:30 en México -> mes anterior
    const finFebrero = pedido({ fecha_creacion: '2026-03-01T05:30:00Z' });
    // 1 mar 06:30Z = 1 mar 00:30 en México -> este mes
    const inicioMarzo = pedido({ fecha_creacion: '2026-03-01T06:30:00Z' });
    const ahora = new Date('2026-03-19T03:45:00Z'); // sigue siendo 18 en México
    const r = resumirVentas([tarde, finFebrero, inicioMarzo], T, ahora);
    expect(r.ventasHoy).toBe(200);
    expect(r.ventasMes).toBe(400); // tarde + inicioMarzo
    expect(r.entregadosMes).toBe(2);
    expect(diaEnZona(new Date('2026-03-01T05:30:00Z').getTime())).toBe('2026-02-28');
  });

  it('mes vs hoy: una venta de días atrás cuenta en el mes pero no hoy', () => {
    const r = resumirVentas([pedido({ fecha_creacion: '2026-03-05T17:00:00Z' }), pedido()], T, AHORA);
    expect(r.ventasHoy).toBe(200);
    expect(r.ventasMes).toBe(400);
    expect(r.ticketPromedioMes).toBe(200);
  });

  it('últimos 7 días terminando hoy, con ceros y en orden', () => {
    const r = resumirVentas([pedido({ fecha_creacion: '2026-03-16T17:00:00Z' }), pedido()], T, AHORA);
    expect(r.dias.map((d) => d.fecha)).toEqual(['2026-03-12', '2026-03-13', '2026-03-14', '2026-03-15', '2026-03-16', '2026-03-17', '2026-03-18']);
    expect(r.dias.map((d) => d.etiqueta)).toEqual(['jue 12', 'vie 13', 'sáb 14', 'dom 15', 'lun 16', 'mar 17', 'mié 18']);
    expect(r.dias.map((d) => d.ventas)).toEqual([0, 0, 0, 0, 200, 0, 200]);
    expect(r.dias.map((d) => d.pedidos)).toEqual([0, 0, 0, 0, 1, 0, 1]);
  });

  it('los 7 días cruzan el cambio de mes', () => {
    const r = resumirVentas([], T, new Date('2026-03-02T18:00:00Z'));
    expect(r.dias[0].fecha).toBe('2026-02-24');
    expect(r.dias[6].fecha).toBe('2026-03-02');
    expect(r.dias).toHaveLength(7);
  });

  it('artículo más vendido del mes por unidades, con desempate por ingresos', () => {
    const item = (id: string, precio: number, cantidad: number) => ({ id_articulo: id, nombreProducto: id, precio, cantidad, proveedor: T });
    const r = resumirVentas(
      [pedido({ items: [item('a', 10, 3), item('b', 100, 3), item('c', 1, 1)] }), pedido({ items: [item('c', 1, 1)] })],
      T,
      AHORA,
    );
    expect(r.masVendido).toEqual({ nombre: 'b', unidades: 3, ingresos: 300 });
    const r2 = resumirVentas([pedido({ items: [item('a', 10, 3), item('c', 1, 1)] }), pedido({ items: [item('c', 1, 4)] })], T, AHORA);
    expect(r2.masVendido).toMatchObject({ nombre: 'c', unidades: 5, ingresos: 5 });
    expect(resumirVentas([], T, AHORA).masVendido).toBeNull();
  });

  it('pedidos viejos sin fecha_creacion ni historial no revientan', () => {
    const viejoConTexto = pedido({ fecha_creacion: undefined, fecha_hora: '18/3/2026, 10:00:00' });
    const sinFecha = pedido({ fecha_creacion: undefined, fecha_hora: '' });
    const sinProveedor = pedido({ items: [{ id_articulo: 'z', nombreProducto: 'Z', precio: 5, cantidad: 1 }] });
    const sinItems = { id_pedido: 'q', estatus: 'Entregado' } as unknown as Pedido;
    const pendienteSinFecha = pedido({ estatus: 'Preparacion', fecha_creacion: undefined, fecha_hora: undefined });
    let r!: ReturnType<typeof resumirVentas>;
    expect(() => (r = resumirVentas([viejoConTexto, sinFecha, sinProveedor, sinItems, pendienteSinFecha], T, AHORA))).not.toThrow();
    expect(r.ventasMes).toBe(200); // solo el que tiene fecha utilizable
    expect(r.pendientes).toBe(1); // pero el pendiente sin fecha sí se cuenta
  });

  it('formatoMoneda usa es-MX', () => {
    expect(formatoMoneda(1234.5)).toBe('$1,234.50');
    expect(formatoMoneda(0)).toBe('$0.00');
  });
});
