import { reactive, watch, onMounted } from 'vue';
import { db, type CarritoItem } from '../index';
import type { Producto } from '@/types/Producto';
import { sessionUser } from '@/utils/sessionUser';
import { idCarritoActual } from '@/db/carritoInvitado';
import { sessionPedidoId, generarNuevoPedidoId } from '@/utils/sessionPedido';
import Swal from 'sweetalert2';
import { useEnvioTienda, MENSAJE_SIN_ENVIO } from '@/composables/useEnvioTienda';
import { useEstadoTiendas, MENSAJE_TIENDA_NO_DISPONIBLE } from '@/composables/useMembresia';
import { MENSAJE_TIENDA_CERRADA_POR_DUENO } from '@/composables/modoTienda';
import { ventaBloqueada, MENSAJE_VENTA_PAUSADA } from '@/composables/useArticulos';
import { usePromociones } from '@/composables/usePromociones';

/**
 * Carrito "rápido" para listas de productos (tienda, categorías, perfil de tienda).
 * Agrega la variante por defecto del artículo y mantiene un mapa reactivo
 * articuloId -> cantidad total en el carrito del usuario logueado.
 *
 * Usa la misma clave compuesta que ProductDetail ([id_articulo+id_usuario+sku])
 * para que las cantidades coincidan entre pantallas.
 */
export function useCarritoRapido() {
  const cantidadEnCarrito = reactive<Record<string, number>>({});
  const { sinEnvio } = useEnvioTienda();
  const { promoDeArticulo } = usePromociones();
  const { noPuedeVender, cerradaPorDueno } = useEstadoTiendas();

  /** true si la tienda del producto NO hace envíos a domicilio */
  const sinEnvioTienda = (producto: Producto) => sinEnvio(producto.tiendaId);

  /** true si la tienda está pendiente, bloqueada o con membresía vencida */
  const tiendaNoDisponible = (producto: Producto) => noPuedeVender(producto.tiendaId);

  /** La dueña o dueño cerró o apagó la tienda: se ve el catálogo pero no se agrega al carrito */
  const tiendaCerradaManual = (producto: Producto) => cerradaPorDueno(producto.tiendaId);

  const varianteDefault = (producto: Producto) =>
    producto.variantes?.find((v) => v.isDefault) || producto.variantes?.[0];

  const skuDe = (producto: Producto) =>
    varianteDefault(producto)?.sku || 'default';

  /** Stock de la variante por defecto. -1 en Firebase significa ilimitado; bajo pedido no controla stock. */
  const stockDe = (producto: Producto): number => {
    if (producto.porPedido === true) return Infinity;
    const v = varianteDefault(producto);
    if (!v) return 0;
    if (v.stock === -1) return Infinity;
    return v.stock ?? 0;
  };

  /** Se elabora cuando el cliente lo pide */
  const esPorPedido = (producto: Producto) => producto.porPedido === true;

  /** La tienda pausó la venta o dio de baja el artículo */
  const ventaPausada = (producto: Producto) => ventaBloqueada(producto);

  const sinStock = (producto: Producto) => stockDe(producto) === 0;

  const limpiar = () => {
    for (const key in cantidadEnCarrito) delete cantidadEnCarrito[key];
  };

  const sincronizar = async () => {
    limpiar();
    const items = await db.Carrito.where('id_usuario')
      .equals(idCarritoActual())
      .toArray();
    for (const item of items) {
      cantidadEnCarrito[item.id_articulo] =
        (cantidadEnCarrito[item.id_articulo] || 0) + item.cantidad;
    }
  };

  const buscarItem = (producto: Producto) =>
    db.Carrito.where('[id_articulo+id_usuario+sku]')
      .equals([producto.articuloId, idCarritoActual(), skuDe(producto)])
      .first();

  const aumentar = async (producto: Producto) => {
    // Sin sesión también se puede llenar el carrito: queda a nombre del invitado
    // y se adopta al entrar. La sesión se pide al pagar, no al elegir.
    if (tiendaNoDisponible(producto)) {
      Swal.fire({ icon: 'info', title: 'Tienda no disponible', text: MENSAJE_TIENDA_NO_DISPONIBLE, confirmButtonColor: 'var(--color-bg-blue-ligth)' });
      return;
    }
    if (tiendaCerradaManual(producto)) {
      Swal.fire({ icon: 'info', title: 'Tienda cerrada', text: MENSAJE_TIENDA_CERRADA_POR_DUENO, confirmButtonColor: 'var(--color-bg-blue-ligth)' });
      return;
    }
    if (sinEnvioTienda(producto)) {
      Swal.fire({ icon: 'info', title: 'Sin envío a domicilio', text: MENSAJE_SIN_ENVIO, confirmButtonColor: 'var(--color-bg-blue-ligth)' });
      return;
    }
    if (ventaBloqueada(producto)) {
      Swal.fire({ icon: 'info', title: 'Venta pausada', text: MENSAJE_VENTA_PAUSADA, confirmButtonColor: 'var(--color-bg-blue-ligth)' });
      return;
    }
    if (!sessionPedidoId.value) generarNuevoPedidoId(idCarritoActual());

    const stock = stockDe(producto);
    const actual = cantidadEnCarrito[producto.articuloId] || 0;
    if (stock !== Infinity && actual >= stock) return;

    const item = await buscarItem(producto);
    if (item) {
      await db.Carrito.update(item.id!, { cantidad: item.cantidad + 1 });
    } else {
      const v = varianteDefault(producto);
      const nuevo: CarritoItem = {
        sku: skuDe(producto),
        id_articulo: producto.articuloId,
        id_usuario: idCarritoActual(),
        id_pedido: sessionPedidoId.value!,
        almacen: v?.almacen || producto.almacen || '',
        anticipo: producto.anticipo || 0,
        categoria: producto.categoria || '',
        descuentoCupon: 0,
        estatus: 'Preparacion',
        fechaEntrega: '',
        fecha_hora: new Date().toLocaleString(),
        metodo_pago: 'Efectivo',
        nombre: producto.nombre,
        // Con promoción vigente manda el precio de la promoción: es un descuento
        // sobre el artículo, y el precio se congela aquí al agregarlo al carrito.
        precio: promoDeArticulo(producto.articuloId)?.precioPromo ?? v?.precio ?? producto.precio,
        url: v?.url || producto.url,
        cantidad: 1,
        detalle: v?.detalle || '',
        id_tienda: producto.tiendaId || '',
        nombre_tienda: producto.tiendaNombre || '',
        porPedido: producto.porPedido === true,
      };
      await db.Carrito.add(nuevo);
    }
    cantidadEnCarrito[producto.articuloId] = actual + 1;
  };

  const disminuir = async (producto: Producto) => {
    const item = await buscarItem(producto);
    if (!item) return;

    if (item.cantidad > 1) {
      await db.Carrito.update(item.id!, { cantidad: item.cantidad - 1 });
    } else {
      await db.Carrito.delete(item.id!);
    }
    const actual = cantidadEnCarrito[producto.articuloId] || 0;
    cantidadEnCarrito[producto.articuloId] = Math.max(0, actual - 1);
  };

  onMounted(sincronizar);
  watch(() => sessionUser.value?.id, sincronizar);

  return {
    cantidadEnCarrito,
    aumentar,
    disminuir,
    sincronizar,
    stockDe,
    esPorPedido,
    ventaPausada,
    sinStock,
    sinEnvioTienda,
    tiendaNoDisponible,
    tiendaCerradaManual,
  };
}
