<template>
  <div class="detalle-container" v-if="producto">
    <!-- Imagen superior -->
    <div class="detalle-header">
      <div class="detalle-img-container">
        <img
          loading="lazy"
          :src="FIREBASE_STORAGE_BASE_URL+imagenUrl(imagenActual) || defaultImg"
          @error="onImgError"
          :alt="producto.nombre"
          class="detalle-img"
        />
        <!-- La portada va recortada (cover); aquí se pide la foto entera -->
        <VisorImagen
          class="detalle-ver-completa"
          :src="FIREBASE_STORAGE_BASE_URL + imagenUrl(imagenActual) || defaultImg"
          :alt="producto.nombre"
        />
      </div>

      <!-- Botón volver  con SVG -->
      <!-- volverOInicio, no back(): este detalle suele abrirse desde un enlace compartido -->
      <ArrowBack class="btn-icon back" @click="volver()" />

      <!-- Carrito -->
      <CartButton v-if="!esTienda" class="btn-icon cart" />


      <button
        v-if="sessionUsuarioValidation() && !esTienda"
        class="btn-fav"
        :class="{ active: esFavorito }"
        @click="toggleFavorito(producto)"
      >
        <FontAwesomeIcon
          :icon="esFavorito ? ['fas', 'heart'] : ['far', 'heart']"
          class="icono-corazon"
        />
      </button>
    </div>

    <!-- Información del producto -->
    <div class="detalle-info">
      <div class="precio-ranking">
        <!-- <p class="precio">${{ Number(producto.precio).toFixed(2) }}</p> -->
        <p class="precio">${{ Number(precioActual).toFixed(2) }}</p>
        <StarRating
          class="rating"
          editable
          :promedio="resumenDe(producto.articuloId).promedio"
          :total="resumenDe(producto.articuloId).total"
          :mi-voto="miVoto(producto.articuloId)"
          @rate="calificarProducto"
        />
      </div>

      <!-- Compartir debajo del precio: flotando sobre la imagen tapaba la foto y
           costaba encontrarlo. Aquí va en el flujo, como píldora con texto. -->
      <div class="fila-compartir">
        <BotonCompartir
          class="btn-compartir"
          mostrar-texto
          etiqueta="Compartir producto"
          :titulo="producto.nombre"
          :texto="textoCompartir"
          :url="urlCompartir"
        />
        <!-- Solo la dueña o dueño de la tienda del artículo: imagen para su estado de WhatsApp -->
        <button
          v-if="esDuenoDelArticulo"
          type="button"
          class="btn-estado"
          data-testid="compartir-estado"
          :disabled="compartiendoEstado"
          @click="compartirEstado"
        >
          📲 {{ compartiendoEstado ? 'Preparando...' : 'Compartir en estado' }}
        </button>
      </div>

      <div class="tienda-header">
        <h1
          class="titulo_header"
          @click="irPerfilTienda"
          :class="{ disabled: viewendesdeStore }"
        >
          {{ producto.tiendaNombre }}
        </h1>
        <img
          v-if="tiendaUrl"
          :src="tiendaUrl"
          alt="Logo tienda"
          class="logo-tienda"
          @click="irPerfilTienda"
          :class="{ disabled: viewendesdeStore }"
        />
      </div>

      <h1 class="titulo">{{ producto.nombre }}</h1>

      <!-- Opciones de color -->
      <div class="color-section">
        <p class="color-label">Color option</p>
        <div class="color-options">
          <span
            v-for="(variante, index) in coloresVariantes"
            :key="index"
            class="color-dot"
            :style="{
              backgroundColor: variante.colorCodigo,
              border:
                varianteSeleccionada?.sku === variante.sku
                  ? '3px solid var(--brand-blue-text)'
                  : '2px solid #ddd',
            }"
            @click="seleccionarColor(variante)"
          >
          </span>
        </div>
      </div>
      <p class="descripcion-title">Disponibilidad</p>

      <p v-if="producto.porPedido" class="stock-badge por-pedido">
        🛠️ Se elabora bajo pedido: la tienda lo prepara cuando lo pides
        <small class="leyenda-bajo-pedido" data-testid="leyenda-bajo-pedido">{{ LEYENDA_BAJO_PEDIDO_CORTA }}</small>
      </p>
      <p v-else class="stock-badge" :class="estadoStock">
        <span v-if="estadoStock === 'agotado'">🔴 Agotado</span>
        <span v-else-if="estadoStock === 'poco'">
          🟡 Últimas {{ stockActual }} unidades
        </span>
        <span v-else-if="estadoStock === 'disponible'"> 🟢 Disponible </span>
        <span v-else> 🟢 {{ stockActual }} disponibles </span>
      </p>

      <p v-if="tiendaNoDisponible" class="aviso-envio">
        🚫 Esta tienda no está disponible por el momento, por eso no puedes agregar este producto al carrito.
      </p>
      <p v-else-if="tiendaCerradaManual" class="aviso-envio">
        🚫 {{ MENSAJE_TIENDA_CERRADA_POR_DUENO }}
      </p>
      <p v-else-if="ventaPausadaProducto" class="aviso-envio">
        ⏸ {{ MENSAJE_VENTA_PAUSADA }}
      </p>
      <p v-else-if="sinEnvioTienda" class="aviso-envio">
        🚫 Esta tienda no hace envíos a domicilio, por eso no puedes agregar este producto al carrito.
      </p>

      <!-- Categoria -->
      <p class="descripcion-title">Categoría</p>
      <p class="descripcion">{{ producto.categoria }}</p>

      <!-- Tamaño -->
      <p class="descripcion-title">Tamaño</p>
      <p class="descripcion">
        {{
          varianteSeleccionada?.tamano === 'Otro'
            ? varianteSeleccionada?.tamanoOtro || 'Tamaño personalizado'
            : varianteSeleccionada?.tamano
        }}
      </p>
      <!-- Descripción -->
      <p class="descripcion-title">Descripción</p>
      <p class="descripcion">{{ producto.descripcion }}</p>
    </div>

    <!-- Footer con botón agregar -->
    <div class="detalle-footer">
      <!-- El invitado también agrega: su carrito se adopta al iniciar sesión -->
      <div v-if="!esTienda">
        <p
          v-if="
            stockActual !== Infinity &&
            cantidadEnCarrito[claveCarritoActual] >= stockActual
          "
          class="stock-warning"
        >
          Has alcanzado el máximo disponible
        </p>
        <div
          v-if="cantidadEnCarrito[claveCarritoActual] > 0"
          class="contador-carrito"
        >
          <button
            class="btn-carrito btn-mas"
            :disabled="
              stockActual !== Infinity &&
              cantidadEnCarrito[claveCarritoActual] >= stockActual
            "
            @click="aumentarCantidad(producto)"
          >
            <FontAwesomeIcon :icon="['fas', 'plus']" />
          </button>

          <span class="cantidad">{{
            cantidadEnCarrito[claveCarritoActual]
          }}</span>

          <button
            :class="{
              'btn-carrito': true,
              'btn-basura': cantidadEnCarrito[claveCarritoActual] === 1,
              'btn-menos': cantidadEnCarrito[claveCarritoActual] > 1,
            }"
            @click="disminuirCantidad(producto)"
          >
            <FontAwesomeIcon
              :icon="
                cantidadEnCarrito[claveCarritoActual] === 1
                  ? ['fas', 'trash-can']
                  : ['fas', 'minus']
              "
            />
          </button>
        </div>

        <button
          :disabled="stockActual === 0 || sinEnvioTienda || tiendaNoDisponible || tiendaCerradaManual || ventaPausadaProducto"
          v-else
          class="btn-agregar"
          @click="aumentarCantidad(producto)"
        >
          {{ etiquetaBotonAgregar }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { LEYENDA_BAJO_PEDIDO_CORTA } from "@/constants/bajoPedido";
import { ref, watch, computed, reactive, onMounted } from 'vue';
import { FIREBASE_STORAGE_BASE_URL, imagenUrl } from '@/constants/firebase_util';
import defaultImg from '@/assets/icons/default_articulo.png';
import { useHorizontalCarousel } from '@/modules/home/scripts/useHorizontalCarousel';
import type { Producto } from '@/types/Producto';
import { db, type CarritoItem } from '@/db';
import ArrowBack from '@/components/ArrowBack.vue';
import CartButton from '@/components/CartButton.vue';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import { sessionPedidoId, generarNuevoPedidoId } from '@/utils/sessionPedido';
import { sessionUsuarioValidation, sessionUser } from '@/utils/sessionUser';
import { volverOInicio } from '@/utils/navegacion';
import { idCarritoActual } from '@/db/carritoInvitado';
import VisorImagen from '@/components/VisorImagen.vue';
import { useRouter, useRoute } from 'vue-router';

import { useTiendas } from '@/composables/useTiendas';
import { useEnvioTienda, MENSAJE_SIN_ENVIO } from '@/composables/useEnvioTienda';
import { useEstadoTiendas, MENSAJE_TIENDA_NO_DISPONIBLE } from '@/composables/useMembresia';
import { MENSAJE_TIENDA_CERRADA_POR_DUENO } from '@/composables/modoTienda';
import Swal from 'sweetalert2';
import StarRating from '@/components/StarRating.vue';
import BotonCompartir from '@/components/BotonCompartir.vue';
import { compartirEnEstado } from '@/composables/useCompartirEstado';
import { leerSesionTienda } from '@/composables/cuentaTienda';
import { urlProducto, textoCompartirProducto } from '@/composables/useCompartir';
import { useCalificaciones } from '@/composables/useCalificaciones';
import { ventaBloqueada, MENSAJE_VENTA_PAUSADA } from '@/composables/useArticulos';
import { usePromociones } from '@/composables/usePromociones';

const props = defineProps<{ producto: Producto }>();

/* Compartir el producto (WhatsApp y demás) */
const urlCompartir = computed(() => urlProducto(String(props.producto.articuloId || '')));
const textoCompartir = computed(() =>
  textoCompartirProducto(props.producto.nombre, props.producto.tiendaNombre),
);

/* Calificación del producto (1 a 5 estrellas, un voto por cliente) */
const { resumenDe, miVoto, calificar } = useCalificaciones('articulos');
async function calificarProducto(estrellas: number) {
  if (await calificar(props.producto.articuloId, estrellas)) {
    Swal.fire({ toast: true, position: 'bottom', timer: 1500, showConfirmButton: false, icon: 'success', title: `Calificaste con ${estrellas} ★` });
    return;
  }
  const r = await Swal.fire({
    icon: 'info',
    title: 'Inicia sesión para calificar',
    text: 'Necesitas una cuenta de cliente para calificar productos.',
    showCancelButton: true,
    confirmButtonText: 'Ingresar',
    cancelButtonText: 'Ahora no',
    confirmButtonColor: 'var(--color-bg-blue-ligth)',
  });
  if (r.isConfirmed) router.push('/login');
}
defineEmits(['agregarCarrito']);

const { toggleFavoritoLocal, favoritosIds } = useHorizontalCarousel();

const router = useRouter();
const route = useRoute();

/** Regresar; si se llegó por un enlace compartido no hay atrás, así que va a la portada */
const volver = () => volverOInicio(router);

const tiendaUrl = ref('');

/* ---------- Compartir en el estado de WhatsApp (solo la dueña o dueño de esta tienda) ---------- */
const esDuenoDelArticulo = computed(() => {
  const id = props.producto?.tiendaId;
  return !!id && leerSesionTienda()?.id === id;
});
const compartiendoEstado = ref(false);
async function compartirEstado() {
  if (compartiendoEstado.value || !props.producto) return;
  compartiendoEstado.value = true;
  try {
    await compartirEnEstado(props.producto as any, {
      nombreTienda: props.producto.tiendaNombre,
      logoUrl: tiendaUrl.value || undefined,
    });
  } catch (e) {
    console.warn('No se pudo compartir en el estado:', e);
  } finally {
    compartiendoEstado.value = false;
  }
}

// Solo se puede comprar a tiendas con envío a domicilio
const { sinEnvio } = useEnvioTienda();
const sinEnvioTienda = computed(() => sinEnvio(props.producto?.tiendaId));

// ...y que estén aprobadas con membresía vigente
const { noPuedeVender, cerradaPorDueno } = useEstadoTiendas();
const tiendaNoDisponible = computed(() => noPuedeVender(props.producto?.tiendaId));
/* La dueña o dueño cerró la tienda: se ve el producto pero no se agrega */
const tiendaCerradaManual = computed(() => cerradaPorDueno(props.producto?.tiendaId));

/* La tienda pausó la venta (resurtiendo) o dio de baja el artículo */
const ventaPausadaProducto = computed(() => ventaBloqueada(props.producto));

const etiquetaBotonAgregar = computed(() => {
  if (tiendaNoDisponible.value) return 'Tienda no disponible';
  if (tiendaCerradaManual.value) return 'Tienda cerrada';
  if (ventaPausadaProducto.value) return 'Venta pausada';
  if (sinEnvioTienda.value) return 'Sin envío a domicilio';
  if (stockActual.value === 0) return 'Sin stock';
  return '+ Agregar al carrito';
});

// Detectar si viene desde la vista de artículos de una tienda
const viewendesdeStore = computed(() => {
  return route.query.fromStore === 'true';
});

const tiendaLocal = computed(() => {
  const stored = localStorage.getItem('tiendas');
  if (!stored) return null;
  try {
    return JSON.parse(stored);
  } catch (error) {
    console.warn('ProductDetail: invalid tiendas data', error);
    return null;
  }
});

const irPerfilTienda = () => {
  if (!esTienda.value) {
    router.push(`/store/profile/${props.producto.tiendaId}`);
  }
};

// Favorito reactivo
const esFavorito = computed(() =>
  props.producto
    ? favoritosIds.value.includes(String(props.producto.articuloId))
    : false,
);

// Función toggle favorito
const toggleFavorito = (producto: Producto) => {
  if (sessionUsuarioValidation()) {
    toggleFavoritoLocal(producto, sessionUser.value.id);
  } else {
    router.push('/login');
  }
};

// Reactivo para la cantidad en carrito
const cantidadEnCarrito = reactive<Record<string, number>>({});

// Sincronizar con Dexie
const sincronizarCarrito = async () => {
  if (!props.producto) return;
  const items = await db.Carrito.where('id_usuario')
    .equals(idCarritoActual())
    .toArray();

  for (const key in cantidadEnCarrito) delete cantidadEnCarrito[key];
  for (const item of items) {
    const clave = `${item.id_articulo}-${item.sku}`;
    cantidadEnCarrito[clave] = item.cantidad;
  }
};

// variante seleccionada
const varianteSeleccionada = ref(props.producto?.variantes?.[0] || null);

// precio dinámico: con promoción vigente manda el precio de la promoción
const { promoDeArticulo } = usePromociones();
const promoDelArticulo = computed(() => promoDeArticulo(props.producto.articuloId));
const precioActual = computed(() => {
  if (promoDelArticulo.value) return promoDelArticulo.value.precioPromo;
  return varianteSeleccionada.value?.precio || props.producto.precio;
});

// colores desde variantes
const coloresVariantes = computed(() => {
  return props.producto?.variantes || [];
});

// clave para cantidad en carrito por variante
const claveCarritoActual = computed(() => {
  const variante = varianteSeleccionada.value;
  return `${props.producto.articuloId}-${variante?.sku || 'default'}`;
});

// Detectar si el usuario es una tienda
// Solo consideramos modo tienda cuando viene desde StoreArticles y hay una sesión activa de tienda,
// no solo una tienda almacenada en localStorage con un usuario normal logueado.
const esTienda = computed(() => {
  console.log('=== esTienda Calculation ===');
  console.log('viewendesdeStore:', viewendesdeStore.value);
  console.log('sessionUsuarioValidation:', !!sessionUsuarioValidation());
  console.log('tiendaLocal:', tiendaLocal.value);

  const resultado =
    viewendesdeStore.value &&
    !!tiendaLocal.value &&
    !sessionUsuarioValidation();

  console.log('esTienda result:', resultado);
  console.log('============================');

  return resultado;
});

const { obtenerTienda } = useTiendas();
// seleccionar variante
function seleccionarColor(variante: any) {
  varianteSeleccionada.value = variante;
  console.log('Variante seleccionada:', variante);
}

// Ejecutar sincronización al montar
if (props.producto) sincronizarCarrito();

// Función para agregar / aumentar
const aumentarCantidad = async (producto: Producto) => {
  if (tiendaNoDisponible.value) {
    Swal.fire({ icon: 'info', title: 'Tienda no disponible', text: MENSAJE_TIENDA_NO_DISPONIBLE, confirmButtonColor: 'var(--color-bg-blue-ligth)' });
    return;
  }
  if (tiendaCerradaManual.value) {
    Swal.fire({ icon: 'info', title: 'Tienda cerrada', text: MENSAJE_TIENDA_CERRADA_POR_DUENO, confirmButtonColor: 'var(--color-bg-blue-ligth)' });
    return;
  }
  if (sinEnvioTienda.value) {
    Swal.fire({ icon: 'info', title: 'Sin envío a domicilio', text: MENSAJE_SIN_ENVIO, confirmButtonColor: 'var(--color-bg-blue-ligth)' });
    return;
  }
  if (!sessionPedidoId.value) {
    generarNuevoPedidoId(idCarritoActual());
  }

  const variante = varianteSeleccionada.value;
  const key = [producto.articuloId, idCarritoActual(), variante?.sku];
  const clave = `${producto.articuloId}-${variante?.sku || 'default'}`;

  const cantidadActual = cantidadEnCarrito[clave] || 0;

  // 🚫 BLOQUEO POR STOCK
  if (stockActual.value !== Infinity && cantidadActual >= stockActual.value) {
    console.log('Límite de stock alcanzado');
    return;
  }

  const item = await db.Carrito.where('[id_articulo+id_usuario+sku]')
    .equals([producto.articuloId, idCarritoActual(), variante?.sku])
    .first();
  if (item) {
    await db.Carrito.update(item.id!, { cantidad: item.cantidad + 1 });
    cantidadEnCarrito[clave] = item.cantidad + 1;
  } else {
    const variante = varianteSeleccionada.value;

    const newItem: CarritoItem = {
      id: undefined,

      // 🔑 IDENTIDAD
      sku: variante?.sku || 'default',
      id_articulo: producto.articuloId,
      id_usuario: idCarritoActual(),
      id_pedido: sessionPedidoId.value!,

      // 📦 PRODUCTO BASE (obligatorio en tu modelo)
      almacen: variante?.almacen || producto.almacen || '',
      anticipo: producto.anticipo || 0,
      categoria: producto.categoria || '',
      descuentoCupon: 0,
      estatus: 'Preparacion',
      fechaEntrega: '',
      fecha_hora: new Date().toLocaleString(),
      metodo_pago: 'Efectivo',

      // 🎨 VARIANTE (lo que quieres diferenciar)
      nombre: producto.nombre,
      precio: promoDelArticulo.value?.precioPromo ?? variante?.precio ?? producto.precio,
      url: variante?.url ?? producto.url,

      cantidad: 1,
      detalle: variante?.detalle || '',
      id_tienda: producto.tiendaId || '',
      nombre_tienda: producto.tiendaNombre || '',
      porPedido: producto.porPedido === true,
    };
    await db.Carrito.add(newItem);
    cantidadEnCarrito[clave] = 1;
  }
};

// Función para disminuir / eliminar
const disminuirCantidad = async (producto: Producto) => {
  const variante = varianteSeleccionada.value;
  const clave = `${producto.articuloId}-${variante?.sku || 'default'}`;
  const item = await db.Carrito.where('[id_articulo+id_usuario+sku]')
    .equals([
      producto.articuloId,
      idCarritoActual(),
      variante?.sku || 'default',
    ])
    .first();
  if (!item) return;

  if (item.cantidad > 1) {
    await db.Carrito.update(item.id!, { cantidad: item.cantidad - 1 });
    cantidadEnCarrito[clave] = item.cantidad - 1;
  } else {
    await db.Carrito.delete(item.id!);
    cantidadEnCarrito[clave] = 0;
  }
};

const imagenActual = computed(() => {
  return varianteSeleccionada.value?.url || props.producto.url;
});

const stockActual = computed(() => {
  if (props.producto?.porPedido) return Infinity; // bajo pedido: sin control de stock
  const variante = varianteSeleccionada.value;

  if (!variante) return 0;

  if (variante.stock === -1) return Infinity; // ilimitado
  return variante.stock ?? 0;
});

const estadoStock = computed(() => {
  if (stockActual.value === 0) return 'agotado';
  if (stockActual.value === Infinity) return 'disponible';
  if (stockActual.value <= 5) return 'poco';
  return 'normal';
});

watch(
  () => sessionUser.value?.id,
  async (newUserId) => {
    for (const key in cantidadEnCarrito) delete cantidadEnCarrito[key];
    if (props.producto) await sincronizarCarrito();
  },
);

watch(
  () => props.producto,
  (newProducto) => {
    if (newProducto?.variantes?.length) {
      varianteSeleccionada.value = newProducto.variantes[0];
    }
  },
  { immediate: true },
);
//console.log("Producto recibido en detalle:", props.producto);

onMounted(async () => {
  // Debug: mostrar estado de sesiones
  console.log('=== ProductDetail Mounted ===');
  console.log('sessionUser:', sessionUser.value);
  console.log('sessionUsuarioValidation():', !!sessionUsuarioValidation());
  console.log('tiendaLocal:', tiendaLocal.value);
  console.log('esTienda:', esTienda.value);
  console.log('=============================');

  if (props.producto?.tiendaId) {
    const ot = await obtenerTienda(props.producto.tiendaId);
    tiendaUrl.value = ot?.logoUrl || '';
    console.log('Tienda obtenida en detalle:', tiendaUrl.value);
  }
});

/** Si la imagen no carga, se muestra la imagen por defecto */
function onImgError(e: Event) {
  (e.target as HTMLImageElement).src = defaultImg;
}
</script>

<style scoped>
.detalle-container {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--surface);
}

.detalle-header {
  position: relative;
}

.detalle-img-container {
  width: 100%;
  height: 50vh; /* mantiene la altura que quieres */
  overflow: hidden; /* corta solo fuera del contenedor */
  border-bottom-left-radius: 60px; /* mantiene tu esquina redondeada */
  position: relative;
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
}

.detalle-img {
  width: 100%;
  height: 100%;
  object-fit: cover; /* llena todo el ancho del contenedor */
  object-position: center;
  display: block;
  background: var(--surface-2);
}

/* Abajo al centro: a la derecha está el corazón y a la izquierda la esquina
   redondeada de 60px; en medio no estorba a nada */
.detalle-ver-completa {
  position: absolute;
  bottom: 1rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
}

.btn-icon {
  position: fixed; /* volver y carrito siempre visibles al hacer scroll */
  top: max(1rem, env(safe-area-inset-top));
  z-index: 1000;
  background: var(--surface);
  border: none;
  border-radius: 50%;
  padding: 0.5rem;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
}
.btn-icon.back {
  border-radius: 30%;
  width: 40px;
  height: 40px;
  left: 1rem;
  top: 1rem;
  width: 40px; /* tamaño del botón */
  height: 40px;
  padding: 0;
  display: flex;
  justify-content: center;
  align-items: center;
}

.btn-icon.back svg {
  width: 50%; /* escala el SVG respecto al botón */
  height: 50%;
}

.btn-icon.cart {
  right: 1rem;
}

/* Compartir va en el flujo, bajo el precio y alineado con él */
.fila-compartir {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 0.75rem;
}
.fila-compartir .btn-compartir {
  margin-bottom: 0;
}
.btn-estado {
  padding: 8px 16px;
  border-radius: 999px;
  border: 1px solid #1fa855;
  background: var(--surface);
  color: #1fa855;
  font-size: 0.85rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
}
.btn-estado:disabled {
  opacity: 0.6;
  cursor: progress;
}
.btn-compartir {
  /* Sin display propio: el componente ya es inline-flex y así queda pegado a la
     izquierda, bajo el precio, sin estirarse al ancho de la columna */
  margin-bottom: 0.75rem;
}
.btn-fav {
  position: absolute;
  top: calc(50vh - 30px); /* ajusta si lo quieres más arriba/abajo */
  right: 1rem;
  width: 50px; /* tamaño fijo */
  height: 50px;
  border-radius: 50%;
  background: var(--surface);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
  border: none;
  cursor: pointer;
  transition: transform 0.2s ease;
}

.btn-fav.active {
  color: red;
}

.btn-fav:hover {
  transform: scale(1.1);
}
.icono-corazon {
  font-size: 60px;
}
.detalle-info {
  flex: 1;
  padding: 1.5rem;
}
.precio-ranking {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
}
.precio {
  font-size: 24px;
  font-weight: bold;
  color: var(--brand-blue-text);
  margin: 0;
  font-family: 'Poppins', sans-serif;
}
.tienda-header {
  display: flex;
  align-items: center; /* centra verticalmente nombre y logo */
  justify-content: flex-end; /* todo alineado a la derecha */
  gap: 10px; /* espacio entre nombre y logo */
}

.logo-tienda {
  width: 60px;
  height: 60px;
  object-fit: cover;
  border-radius: 50%; /* hace el logo circular */
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2); /* opcional: sombra */
  cursor: pointer;
  transition: opacity 0.2s ease;
}

.logo-tienda.disabled {
  cursor: not-allowed;
  opacity: 0.6;
  pointer-events: none;
}

.titulo_header {
  font-size: 14px;
  font-weight: 500;
  color: teal;
  text-align: right;
  color: #ff4da6;
  font-weight: bold;
  cursor: pointer;
  transition: opacity 0.2s ease;
}

.titulo_header.disabled {
  cursor: not-allowed;
  opacity: 0.6;
  pointer-events: none;
}
.titulo {
  font-size: 18px;
  font-weight: 600;
  margin: 0.2rem 0;
  text-align: left;
}

.rating {
  display: flex;
  align-items: center;
  gap: 2px;
}
.star {
  color: #ddd;
  font-size: 16px;
}
.star.filled {
  color: #f1c40f;
}
.rating-value {
  font-size: 14px;
  color: var(--text-muted);
  margin-left: 4px;
}

.color-section {
  margin-top: 1rem;
}
.color-label {
  font-weight: 500;
  font-size: 14px;
  margin-bottom: 0.5rem;
  text-align: left;
}
.color-options {
  display: flex;
  gap: 10px;
}
.color-dot {
  width: 25px;
  height: 25px;
  border-radius: 50%;
  border: 2px solid var(--border);
  cursor: pointer;
}
.color-dot.black {
  background: #000;
}
.color-dot.red {
  background: #e74c3c;
}
.color-dot.blue {
  background: #3498db;
}

.descripcion-title {
  font-size: 14px;
  font-weight: bold;
  margin-top: 1rem;
  margin-bottom: 0.3rem;
  text-align: left;
}
.descripcion {
  margin: 0;
  color: var(--text-muted);
  line-height: 1.5;
  text-align: left;
}

.detalle-footer {
  position: fixed;
  bottom: 0;
  right: 0;
  width: 50%;
  display: flex;
  justify-content: flex-end;
  padding: 0;
  background: transparent;
  gap: 0.5rem; /* espacio entre botones si quieres */
}

/* Botón Add to Cart con esquinas específicas redondeadas */
.btn-agregar {
  width: 100%;
  height: 50px;
  background: var(--color-bg-blue-dark);
  color: white;
  font-size: 1.1rem;
  font-weight: bold;
  padding: 1rem;
  border: none;
  cursor: pointer;
  border-top-left-radius: 60px; /* esquina sup izq curva */
  border-top-right-radius: 0;
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0; /* esquina inf der recta, pegada al borde */
}


/* Tienda sin envío a domicilio */
.aviso-envio {
  margin: 0 0 0.75rem;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fff4e5;
  color: #8a5a00;
  font-size: 0.85rem;
  text-align: center;
}

/* Sin stock: rojo con letras blancas */
.btn-agregar:disabled {
  background: #e74c3c;
  color: #fff;
  cursor: not-allowed;
  opacity: 1;
}

.contador-carrito {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%; /* ocupar toda la mitad del footer */
  height: 50px; /* misma altura que btn-agregar */
  background: var(--color-bg-blue-dark);
  border-radius: 25px; /* redondeado similar al botón */
  padding: 0 10px;
}

.contador-carrito .btn-carrito {
  width: 40px; /* tamaño similar al botón circular */
  height: 40px;
  border-radius: 50%;
  background: var(--surface);
  color: var(--text);
  font-size: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  cursor: pointer;
}

.contador-carrito .btn-basura {
  background: red;
  color: white;
}

.contador-carrito .cantidad {
  font-size: 18px;
  font-weight: bold;
  color: white;
  min-width: 40px;
  text-align: center;
}

.btn-carrito.btn-mas {
  background-color: green;
  color: white;
}

.btn-carrito.btn-menos {
  background-color: var(--color-bg-blue-ligth);
  color: var(--on-primary);
}

.detalle-modal-container {
  display: flex;
  flex-direction: column;
  height: 100%; /* importante para ocupar todo el modal */
  overflow-y: auto; /* scroll interno si el contenido es grande */
}

.stock-badge {
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: bold;
  margin-bottom: 10px;
  display: block; /* 👈 cambia de inline-block a block */
  text-align: left; /* 👈 fuerza alineación a la izquierda */
}

/* estados */
.stock-badge.por-pedido {
  background: #eef2ff;
  color: #3730a3;
}

.stock-badge.agotado {
  background: #ffe5e5;
  color: #e74c3c;
}

.stock-badge.poco {
  background: #fff4e5;
  color: #f39c12;
}

.stock-badge.disponible {
  background: #e8f8f5;
  color: #27ae60;
}

.stock-badge.normal {
  background: var(--brand-blue-soft);
  color: var(--brand-blue-text);
}

.btn-carrito:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.stock-warning {
  color: #e74c3c;
  font-size: 12px;
  margin-top: 4px;
}

/* ===== Responsive ===== */
@media (max-width: 480px) {
  .detalle-img-container {
    height: 42vh;
  }
  .btn-fav {
    top: calc(42vh - 25px);
  }
  .detalle-info {
    padding: 1.25rem 1rem;
    padding-bottom: 5rem; /* espacio para el botón fijo */
  }
  .detalle-footer {
    width: 60%;
  }
}
@media (min-width: 900px) {
  .detalle-container {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: flex-start;
    width: 100%;
    max-width: 1200px;
    margin: 0 auto;
    min-height: auto;
    padding: 2rem;
    gap: 2.5rem;
    box-sizing: border-box;
  }
  .detalle-header {
    flex: 1 1 0;
    min-width: 0;
    position: sticky;
    top: 2rem;
  }
  .detalle-img-container {
    height: 60vh;
    max-height: 560px;
    border-radius: 24px;
  }
  .btn-fav {
    top: auto;
    bottom: -25px;
    right: 1.5rem;
  }
  .detalle-info {
    flex: 1 1 0;
    min-width: 0;
    padding: 0;
  }
  .detalle-footer {
    position: static;
    width: 100%;
    justify-content: flex-end;
    order: 3;
  }
  .detalle-footer > div,
  .detalle-footer > .btn-agregar {
    width: 100%;
    max-width: 340px;
  }
  .btn-agregar {
    border-radius: 25px 25px 0 25px; /* inf der recta también en escritorio */
  }
}

.leyenda-bajo-pedido { display: block; margin-top: 4px; font-weight: 400; font-size: 0.8rem; line-height: 1.35; opacity: 0.9; }
</style>
