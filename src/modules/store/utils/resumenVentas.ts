import { estatusDeTienda, fechaPedido, tiendasDelPedido, type Pedido } from '@/composables/usePedidos';

/**
 * Resumen de ventas de UNA tienda a partir de sus pedidos (lógica pura, sin Firebase).
 *
 * - Venta real = precio × cantidad de los items de ESTA tienda, solo si su parte del pedido está «Entregado»
 *   (ni cancelados ni en proceso; `total_compra` es el total global y no se usa).
 * - Día y mes se calculan en la zona del negocio (America/Mexico_City), no en la del dispositivo.
 * - Fecha de una venta: la del historial cuando la tienda marcó Entregado; si no hay, la del pedido.
 * - «Pedidos» (hoy / mes / por día) cuenta los pedidos de la tienda no cancelados, por la fecha en que se hicieron.
 */

export const ZONA_NEGOCIO = 'America/Mexico_City';

export interface DiaVentas {
  fecha: string; // YYYY-MM-DD
  etiqueta: string; // «lun 15»
  ventas: number;
  pedidos: number;
}

export interface ResumenVentas {
  ventasHoy: number;
  ventasMes: number;
  pedidosHoy: number;
  pedidosMes: number;
  ticketPromedioMes: number;
  pendientes: number;
  enProceso: number;
  entregadosMes: number;
  canceladosMes: number;
  masVendido: { nombre: string; unidades: number; ingresos: number } | null;
  dias: DiaVentas[];
}

const formato = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_NEGOCIO, year: 'numeric', month: '2-digit', day: '2-digit' });

/** «YYYY-MM-DD» de un instante en la zona del negocio (null si no es una fecha válida) */
export function diaEnZona(ms: number): string | null {
  if (!ms || !Number.isFinite(ms)) return null;
  const partes = formato.formatToParts(new Date(ms));
  const g = (t: string) => partes.find((x) => x.type === t)?.value;
  const y = g('year');
  const m = g('month');
  const d = g('day');
  return y && m && d ? `${y}-${m}-${d}` : null;
}

const DIAS_SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

/** Suma `n` días (puede ser negativo) a una fecha «YYYY-MM-DD» sin depender de zonas horarias */
function sumarDias(dia: string, n: number): string {
  const [y, m, d] = dia.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function etiquetaDia(dia: string): string {
  const [y, m, d] = dia.split('-').map(Number);
  return `${DIAS_SEMANA[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d}`;
}

/** Fecha en que la tienda entregó su parte (historial) o, si no hay, la del pedido */
function fechaVenta(p: Pedido, tiendaId: string): number {
  const unaTienda = tiendasDelPedido(p).length <= 1;
  const entradas = (p.historial || []).filter(
    (h) => h?.estatus === 'Entregado' && (h.tiendaId ? String(h.tiendaId) === String(tiendaId) : unaTienda),
  );
  const ult = entradas[entradas.length - 1];
  const ms = ult?.fecha ? new Date(ult.fecha).getTime() : 0;
  return ms && Number.isFinite(ms) ? ms : fechaPedido(p);
}

export function resumirVentas(pedidos: Pedido[], tiendaId: string, ahora: Date): ResumenVentas {
  const hoy = diaEnZona(ahora.getTime()) as string;
  const mes = hoy.slice(0, 7);
  const ultimos = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6));
  const dias: DiaVentas[] = ultimos.map((fecha) => ({ fecha, etiqueta: etiquetaDia(fecha), ventas: 0, pedidos: 0 }));
  const porDia = new Map(dias.map((d) => [d.fecha, d]));

  const r: ResumenVentas = {
    ventasHoy: 0,
    ventasMes: 0,
    pedidosHoy: 0,
    pedidosMes: 0,
    ticketPromedioMes: 0,
    pendientes: 0,
    enProceso: 0,
    entregadosMes: 0,
    canceladosMes: 0,
    masVendido: null,
    dias,
  };
  const productos = new Map<string, { nombre: string; unidades: number; ingresos: number }>();

  for (const p of pedidos || []) {
    if (!p || !tiendasDelPedido(p).includes(tiendaId)) continue;
    const estatus = estatusDeTienda(p, tiendaId);
    const diaPedido = diaEnZona(fechaPedido(p));

    if (estatus === 'Preparacion') r.pendientes++;
    else if (estatus === 'Atendiendo' || estatus === 'Enviado') r.enProceso++;

    if (estatus === 'Cancelado') {
      if (diaPedido?.startsWith(mes)) r.canceladosMes++;
      continue;
    }

    if (diaPedido) {
      if (diaPedido === hoy) r.pedidosHoy++;
      if (diaPedido.startsWith(mes)) r.pedidosMes++;
      const d = porDia.get(diaPedido);
      if (d) d.pedidos++;
    }

    if (estatus !== 'Entregado') continue;
    const diaVenta = diaEnZona(fechaVenta(p, tiendaId));
    if (!diaVenta) continue;
    const items = (p.items || []).filter((i) => i && String(i.proveedor) === String(tiendaId));
    const total = items.reduce((s, i) => s + (Number(i.precio) || 0) * (Number(i.cantidad) || 0), 0);

    if (diaVenta === hoy) r.ventasHoy += total;
    const d = porDia.get(diaVenta);
    if (d) d.ventas += total;
    if (diaVenta.startsWith(mes)) {
      r.ventasMes += total;
      r.entregadosMes++;
      for (const i of items) {
        const clave = String(i.id_articulo ?? i.nombreProducto);
        const x = productos.get(clave) ?? { nombre: i.nombreProducto || 'Artículo', unidades: 0, ingresos: 0 };
        x.unidades += Number(i.cantidad) || 0;
        x.ingresos += (Number(i.precio) || 0) * (Number(i.cantidad) || 0);
        productos.set(clave, x);
      }
    }
  }

  r.ticketPromedioMes = r.entregadosMes ? r.ventasMes / r.entregadosMes : 0;
  for (const x of productos.values()) {
    const m = r.masVendido;
    if (!m || x.unidades > m.unidades || (x.unidades === m.unidades && x.ingresos > m.ingresos)) r.masVendido = x;
  }
  return r;
}

/** $1,234.50 */
export const formatoMoneda = (n: number): string =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n || 0);
