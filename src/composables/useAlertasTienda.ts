import { ref, shallowRef, computed, watch, toValue, onMounted, onUnmounted, type Ref, type ComputedRef, type ShallowRef, type MaybeRefOrGetter } from 'vue';
import { db } from '@/firebase';
import { ref as dbRef, onValue, type Unsubscribe } from '@/services/baseDatos';
import { suscribirPedidosProveedor, estatusDeTienda, tiendasDelPedido, type Pedido } from '@/composables/usePedidos';
import { resumenStock, type ResumenStock } from '@/composables/useArticulos';
import type { Producto } from '@/types/Producto';
import { useCotizacionesTienda } from '@/modules/servicios/cotizaciones';
import { useCitasTienda } from '@/modules/servicios/agenda';
import { ahoraEnZona } from '@/modules/servicios/disponibilidad';
import type { Cita, Cotizacion } from '@/modules/servicios/tipos';

/**
 * Avisos para la dueña o dueño de la tienda (campana de notificaciones):
 *  - pedidos nuevos sin atender (su parte sigue en Preparacion),
 *  - artículos agotados o por agotarse (stock ≤ UMBRAL_STOCK_BAJO en alguna variante),
 *  - cotizaciones de servicios sin responder y citas por confirmar.
 *
 * Todo en vivo desde Firebase; sin escrituras. Desde la campana la tienda puede
 * pausar la venta o dar de baja un artículo mientras resurte (ver useArticulos).
 */

export interface AlertaStock {
  articulo: Producto;
  stock: ResumenStock;
}

/** Regla pura: artículos que merecen aviso, agotados primero y luego por menor stock */
export function alertasDeStock(articulos: Producto[]): AlertaStock[] {
  return articulos
    .filter((a) => a.baja !== true) // los dados de baja ya no se venden: no molestan
    .map((a) => ({ articulo: a, stock: resumenStock(a) }))
    .filter((x) => x.stock.estado === 'agotado' || x.stock.estado === 'bajo')
    .sort((x, y) => (x.stock.estado === y.stock.estado ? x.stock.minimo - y.stock.minimo : x.stock.estado === 'agotado' ? -1 : 1));
}

/** Regla pura: pedidos con la parte de esta tienda aún sin atender */
export function pedidosSinAtenderDe(pedidos: Pedido[], tiendaId: string): Pedido[] {
  return pedidos.filter((p) => tiendasDelPedido(p).includes(tiendaId) && estatusDeTienda(p, tiendaId) === 'Preparacion');
}

/** Regla pura: solicitudes de cotización que la tienda aún no atiende */
export const cotizacionesSinResponder = <T extends Pick<Cotizacion, 'estado'>>(l: T[]): T[] => l.filter((c) => c.estado === 'pendiente');

/** Regla pura: citas que esperan la confirmación de la tienda (las que ya pasaron no cuentan) */
export const citasSinConfirmar = <T extends Pick<Cita, 'estado' | 'fecha'>>(l: T[], hoy: string = ahoraEnZona().fecha): T[] =>
  l.filter((c) => c.estado === 'pendiente' && c.fecha >= hoy);

/**
 * Suscripciones compartidas por tienda: el perfil, la campana y cualquier otra pantalla que pida los pedidos o los
 * artículos de la misma tienda reutilizan UN solo listener (con conteo de usos, como useRelojMinuto) en lugar de
 * descargar de nuevo el nodo completo. Se abre con el primer uso y se cierra al soltar el último; la última lista
 * se conserva (una entrada por tienda) para que al volver no parpadee a 0 mientras llega el nuevo snapshot.
 * Si el listener falla se marca `error`, se conserva el último dato y se vuelve a abrir al retomarlo o con `reintentar`.
 */
type Abrir<T> = (id: string, set: (v: T[]) => void, onError: (e: Error) => void) => Unsubscribe;
interface Canal<T> {
  datos: ShallowRef<T[]>;
  error: Ref<boolean>;
  usos: number;
  off: Unsubscribe | null;
  abrir: () => void;
}
type Canales<T> = Map<string, Canal<T>>;

function tomarCanal<T>(canales: Canales<T>, id: string, abrir: Abrir<T>): Canal<T> {
  let c = canales.get(id);
  if (!c) {
    const nuevo: Canal<T> = {
      datos: shallowRef<T[]>([]),
      error: ref(false),
      usos: 0,
      off: null,
      abrir: () => {
        nuevo.off?.();
        nuevo.off = null;
        let fallo = false;
        nuevo.off = abrir(
          id,
          (v) => {
            nuevo.datos.value = v;
            nuevo.error.value = false;
          },
          (e) => {
            console.error('Error en la suscripción compartida:', e);
            fallo = true;
            nuevo.error.value = true; // se conserva el último dato conocido
            nuevo.off?.();
            nuevo.off = null;
          },
        );
        if (fallo) {
          // el error llegó antes de que `abrir` devolviera su función de cierre
          nuevo.off?.();
          nuevo.off = null;
        }
      },
    };
    c = nuevo;
    canales.set(id, c);
  }
  if (c.usos++ === 0 || (c.error.value && !c.off)) c.abrir();
  return c;
}

function soltarCanal<T>(canales: Canales<T>, id: string) {
  const c = canales.get(id);
  if (!c) return;
  if (--c.usos <= 0) {
    c.usos = 0;
    c.off?.();
    c.off = null; // la lista se queda como caché
  }
}

const canalesPedidos: Canales<Pedido> = new Map();
const canalesArticulos: Canales<Producto> = new Map();

const abrirPedidos: Abrir<Pedido> = (id, set, onError) => suscribirPedidosProveedor(id, set, onError);
const abrirArticulos: Abrir<Producto> = (id, set, onError) =>
  onValue(
    dbRef(db, 'articulos'),
    (snap) => {
      const data = (snap.val() as Record<string, any>) || {};
      set(
        Object.entries(data)
          .filter(([, a]) => String(a?.tiendaId) === String(id))
          .map(([id2, a]) => ({ ...a, articuloId: id2 }) as Producto),
      );
    },
    (e) => onError(e),
  );

/** Usa un canal compartido mientras el componente está montado; `tiendaId` puede ser un valor o un getter (vacío = sin suscripción) */
function usarCanalCompartido<T>(canales: Canales<T>, abrir: Abrir<T>, tiendaId: MaybeRefOrGetter<string | undefined | null>) {
  const canal = shallowRef<Canal<T> | null>(null);
  let actual = '';
  const cambiar = (id: string) => {
    if (id === actual) return;
    if (actual) soltarCanal(canales, actual);
    actual = id;
    canal.value = id ? tomarCanal(canales, id, abrir) : null;
  };
  onMounted(() => {
    cambiar(toValue(tiendaId) || '');
    watch(() => toValue(tiendaId) || '', cambiar);
  });
  onUnmounted(() => cambiar(''));
  const datos: ComputedRef<T[]> = computed(() => canal.value?.datos.value ?? []);
  const error = computed(() => canal.value?.error.value ?? false);
  const reintentar = () => {
    if (canal.value && !canal.value.off) canal.value.abrir();
  };
  return { datos, error, reintentar };
}

/** Pedidos de la tienda en vivo (suscripción compartida). `error` = la descarga falló (se conserva el último dato) */
export function usePedidosDeTienda(tiendaId: MaybeRefOrGetter<string | undefined | null>) {
  const { datos: pedidos, error, reintentar } = usarCanalCompartido(canalesPedidos, abrirPedidos, tiendaId);
  const pedidosSinAtender = computed(() => pedidosSinAtenderDe(pedidos.value, toValue(tiendaId) || ''));
  return { pedidos, pedidosSinAtender, error, reintentar };
}

export function useAlertasTienda(tiendaId: string) {
  const { pedidos, pedidosSinAtender } = usePedidosDeTienda(tiendaId);
  const { datos: articulos } = usarCanalCompartido(canalesArticulos, abrirArticulos, tiendaId);

  const { cotizaciones } = useCotizacionesTienda(() => tiendaId);
  const { citas } = useCitasTienda(() => tiendaId);
  const cotizacionesPendientes = computed(() => cotizacionesSinResponder(cotizaciones.value));
  const citasPendientes = computed(() => citasSinConfirmar(citas.value));

  const alertasStock = computed(() => alertasDeStock(articulos.value));
  const agotados = computed(() => alertasStock.value.filter((a) => a.stock.estado === 'agotado'));
  const porAgotarse = computed(() => alertasStock.value.filter((a) => a.stock.estado === 'bajo'));
  const total = computed(() => pedidosSinAtender.value.length + alertasStock.value.length + cotizacionesPendientes.value.length + citasPendientes.value.length);

  return { pedidos, articulos, pedidosSinAtender, alertasStock, agotados, porAgotarse, cotizacionesPendientes, citasPendientes, total };
}
