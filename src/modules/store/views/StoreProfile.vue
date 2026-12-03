<template>
  <div class="store-detail-container" v-if="store">
    <!-- Botón flotante del sorteo (solo si esta tienda lo patrocina) -->
    <BotonSorteoTienda v-if="store.tiendaId" :tienda-id="store.tiendaId" :es-dueno="esDuenoTienda" />
    <div class="store-card">
      <!-- Banner / Galería principal -->
      <div class="store-banner">
        <!-- Visitante: botón de regresar fijo arriba (en <body>, para que ningún contenedor lo recorte ni lo mueva). La tienda con sesión no lo ve -->
        <Teleport to="body">
          <div v-if="!esDuenoTienda" class="back-btn" data-testid="volver-perfil">
            <!-- volverOInicio, no back(): este perfil suele abrirse desde un enlace compartido -->
            <arrow-back @click="volver()" />
          </div>
        </Teleport>
        <!-- Dueña o dueño: campana con pedidos por atender y alertas de stock -->
        <CampanaTienda v-if="esDuenoTienda && store.tiendaId" class="campana-tienda" :tienda-id="store.tiendaId" />
        <button
          v-if="!esDuenoTienda && !apagadaParaCliente"
          class="fav-store-btn"
          :class="{ active: esFavorita(store.tiendaId) }"
          :title="esFavorita(store.tiendaId) ? 'Dejar de seguir' : 'Seguir tienda'"
          :aria-pressed="esFavorita(store.tiendaId)"
          :aria-label="`Seguir tienda ${store.nombreTienda}`"
          data-testid="seguir-tienda"
          @click="toggleFavorita(store)"
        >
          <FontAwesomeIcon :icon="esFavorita(store.tiendaId) ? ['fas', 'heart'] : ['far', 'heart']" />
          <span class="fav-texto">{{ esFavorita(store.tiendaId) ? 'Siguiendo' : 'Seguir' }}</span>
        </button>
        <div v-if="store.bannerUrl" class="banner-carousel">
          <img :src="store.bannerUrl" class="banner-img" alt="Gallery" />
        </div>
        <img v-else :src="placeholderImg" alt="Banner" class="banner-img" />
      </div>

      <!-- Logo y Nombre -->
      <div class="store-header">
        <img
          :src="store.logoUrl || placeholderLogo"
          alt="Logo"
          class="store-logo"
        />
        <h1 class="store-name">{{ store.nombreTienda }}</h1>
        <p class="store-category">{{ store.categoria }}</p>
        <StarRating
          class="store-rating"
          :editable="!esDuenoTienda"
          :promedio="resumenTienda(store.tiendaId).promedio"
          :total="resumenTienda(store.tiendaId).total"
          :mi-voto="miVotoTienda(store.tiendaId)"
          @rate="calificarTienda"
        />
        <p></p>
        <!-- Pedidos sin atender (solo dueña o dueño): siempre visible al abrir el perfil -->
        <!-- Contenedor live siempre presente para que el lector de pantalla anuncie cuando aparece el aviso -->
        <div v-if="esDuenoTienda" class="banner-aviso" aria-live="polite">
        <div v-if="pedidosSinAtender.length > 0" class="banner-pendientes" data-testid="banner-pendientes">
          <span class="banner-pendientes__texto">
            🔔 {{ pedidosSinAtender.length }} {{ pedidosSinAtender.length === 1 ? 'pedido sin atender' : 'pedidos sin atender' }}<template v-if="textoUrgente"> · {{ textoUrgente }}</template>
          </span>
          <button type="button" class="banner-pendientes__btn" data-testid="banner-atender" @click="router.push(`/store/pedidos/${store.tiendaId}`)">Atender</button>
        </div>
        </div>
        <button v-if="esDuenoTienda" class="btn-editar-tienda" @click="abrirEdicion">
          ✏️ Editar mi tienda
        </button>
        <!-- Aviso al cliente: tienda cerrada o apagada por su dueña o dueño -->
        <p v-if="!esDuenoTienda && modoActual !== 'abierta'" class="aviso-cerrada" data-testid="aviso-tienda-cerrada" role="status">
          🔒 {{ modoActual === 'apagada' ? 'Tienda cerrada' : 'Tienda cerrada por el momento' }}
        </p>
      </div>

      <!-- Estado de la tienda (solo lo ve la dueña o dueño), debajo del logo -->
      <div
        v-if="esDuenoTienda && avisoEstado"
        class="aviso-estado"
        :class="'aviso-' + avisoEstado.tipo"
        role="status"
      >
        <strong>{{ avisoEstado.titulo }}</strong>
        <span>{{ avisoEstado.detalle }}</span>
        <span v-if="avisoEstado.tipo !== 'info' && contactoSoporte" class="aviso-contacto">
          Contacto: {{ contactoSoporte }}
        </span>
        <p v-if="solicitudPendiente" class="aviso-solicitud">
          ✅ Avisaste tu pago el {{ fechaCorta(solicitudPendiente.fecha) }}<span v-if="solicitudPendiente.referencia"> (ref. {{ solicitudPendiente.referencia }})</span>.
          El administrador lo está revisando; tu membresía se activará al confirmarlo.
        </p>
        <div v-else-if="pagoEnLineaDisponible && (!membresiaVigente(store) || pruebaVigenteSinPago(store))" class="aviso-acciones">
          <button type="button" class="btn-pagar-membresia" :disabled="iniciandoPago" @click="pagarMembresia">
            {{ iniciandoPago ? 'Abriendo Mercado Pago...' : '💳 Pagar membresía' }}
          </button>
          <button type="button" class="btn-ya-pague" @click="avisarPago()">Ya pagué</button>
        </div>
      </div>
      <!-- Sección: Otros datos -->
      <div v-if="!apagadaParaCliente" class="card-section">
        <div v-if="store.descripcion" class="info-row vertical">
          <strong>Descripción</strong><br />
          <span>{{ store.descripcion }}</span>
        </div>
        <div v-if="store.faq" class="info-row vertical">
          <strong>FAQ:</strong> <span>{{ store.faq }}</span>
        </div>
        <div v-if="store.certificaciones" class="info-row vertical">
          <strong>Certificaciones:</strong>
          <span>{{ store.certificaciones }}</span>
        </div>
        <div v-if="store.blog" class="info-row vertical">
          <strong>Blog</strong> <br />
          <span v-html="linkifyShort(store.blog)"></span>
        </div>

        <!-- Compartir el perfil: lo usan tanto visitantes como la dueña o dueño -->
        <BotonCompartir
          v-if="store.tiendaId"
          class="compartir-tienda"
          mostrar-texto
          etiqueta="Compartir esta tienda"
          :titulo="store.nombreTienda"
          :texto="textoCompartir"
          :url="urlCompartir"
        />
      </div>

      <!-- Sección: Datos de la empresa -->
      <div class="card-section">
        <h2>Datos de la empresa</h2>
        <div class="info-row telefono-row">
          <!-- La fila siempre lleva icono, como las de correo y dirección:
               WhatsApp si el número lo tiene, y si no el del teléfono, que
               marca desde el celular. Antes, sin WhatsApp, no se veía nada. -->
          <a
            v-if="store.incluyeWhatsapp"
            :href="enlaceWhatsAppTienda"
            target="_blank"
            rel="noopener noreferrer"
            class="contacto-icon"
            title="Escribir por WhatsApp"
          >
            <img src="@/assets/icons/whatsapp.png" alt="WhatsApp" />
          </a>
          <a
            v-else
            :href="`tel:${store.telefono}`"
            class="contacto-icon"
            title="Llamar"
          >
            <img src="@/assets/icons/smartphone.png" alt="Teléfono" />
          </a>
          <strong> {{ store.telefono }} </strong>
        </div>

        <div v-if="store.email" class="info-row email-row">
          <!-- Icono Email al lado -->
          <a class="email-icon" target="_blank">
            <img src="@/assets/icons/email.png" alt="Email" />
          </a>

          <strong>{{ store.email }}</strong>
        </div>

        <div class="info-row">
          <span
            ><strong>Calle: </strong>{{ store.calle }} <strong>#</strong
            >{{ store.numero }}</span
          >

          <span><strong>C.P: </strong>{{ store.cp }}</span>
        </div>

        <div class="info-row">
          <!-- Icono Email al lado -->
          <a @click="abrirMaps" class="email-icon" target="_blank">
            <img src="@/assets/icons/location.png" alt="street" />
          </a>
          {{ store.colonia }}, {{ store.municipio }}, {{ store.estado }}.
        </div>

        <!-- Redes Sociales dentro de Datos de la empresa -->
        <div
          v-if="store.facebook || store.instagram || store.incluyeWhatsapp"
          class="info-row social-row"
        >
          <strong>Redes Sociales:</strong>
          <div class="menu-icons">
            <!-- Con enlace el icono y el nombre llevan a la red (pestaña nueva o
                 la app del teléfono); sin enlace se queda en texto, no en un <a>
                 muerto como antes. `rel` evita que la página destino toque esta. -->
            <div v-if="store.facebook" class="icon-with-label">
              <component
                :is="enlaceDe(store.facebookUrl) ? 'a' : 'span'"
                :href="enlaceDe(store.facebookUrl) || undefined"
                :target="enlaceDe(store.facebookUrl) ? '_blank' : undefined"
                :rel="enlaceDe(store.facebookUrl) ? 'noopener noreferrer' : undefined"
                class="red-enlace-perfil"
              >
                <img src="@/assets/icons/facebook.png" alt="Facebook" />
                <span>{{ store.facebook }}</span>
              </component>
            </div>

            <div v-if="store.instagram" class="icon-with-label">
              <component
                :is="enlaceDe(store.instagramUrl) ? 'a' : 'span'"
                :href="enlaceDe(store.instagramUrl) || undefined"
                :target="enlaceDe(store.instagramUrl) ? '_blank' : undefined"
                :rel="enlaceDe(store.instagramUrl) ? 'noopener noreferrer' : undefined"
                class="red-enlace-perfil"
              >
                <img src="@/assets/icons/instagram.png" alt="Instagram" />
                <span>{{ store.instagram }}</span>
              </component>
            </div>
          </div>
        </div>
        <!-- Sección: Métodos de pago -->
        <div
          class="info-row social-row"
          v-if="!apagadaParaCliente && store.metodosPago && store.metodosPago.length"
        >
          <hr class="divider" />
          <strong>Métodos de pago</strong>
          <div class="payments">
            <div
              v-for="(mp, i) in store.metodosPago"
              :key="i"
              class="payment-item"
            >
              <img
                v-if="paymentIcons[mp]"
                :src="paymentIcons[mp]"
                :alt="mp"
                class="payment-icon"
              />
              {{ mp }}
            </div>
          </div>
        </div>

        <!-- Sección: Envíos a domicilio -->
        <div
          class="info-row social-row"
          v-if="
            !apagadaParaCliente &&
            store.envioDomicilio &&
            store.zonasEntrega &&
            store.zonasEntrega.length
          "
        >
          <hr class="divider" />
          <p><strong>Zonas de entrega:</strong></p>
          <ul class="zona-list">
            <li
              v-for="(zona, i) in store.zonasEntrega"
              :key="i"
              class="zona-item"
            >
              {{ zona }}
            </li>
          </ul>
        </div>
      </div>

      <!-- Sección: Horario -->
      <div class="card-section horario-section">
        <h2>Horario de atención</h2>
        <div class="horario-grid">
          <div v-for="dia in diasSemana" :key="dia" class="horario-item">
            <div class="dia">{{ dia }}</div>
            <div
              class="hora"
              :class="{
                cerrado:
                  !store.horario ||
                  !store.horario[dia] ||
                  !store.horario[dia].inicio,
              }"
            >
              {{
                store.horario &&
                store.horario[dia] &&
                store.horario[dia].inicio &&
                store.horario[dia].fin
                  ? `${formato12h(store.horario[dia].inicio)} - ${formato12h(
                      store.horario[dia].fin,
                    )}`
                  : 'Cerrado'
              }}
            </div>
          </div>
        </div>
      </div>
      <!-- Sección: Galería -->
      <div
        class="card-section"
        v-if="!apagadaParaCliente && store.galleryUrls && store.galleryUrls.length"
      >
        <h2>Galería</h2>
        <div class="gallery-grid">
          <img
            v-for="(img, i) in store.galleryUrls"
            :key="i"
            :src="img"
            alt="Galería"
          />
        </div>
      </div>

      <!-- Servicios: lo que ya se sabe del perfil profesional (portafolio, citas y cotizaciones llegan después) -->
      <div v-if="!apagadaParaCliente && ofreceServicios(store)" class="card-section servicios-info" data-testid="info-servicios">
        <h2>Servicios</h2>
        <p class="servicios-linea">
          <strong v-if="store.categoriaServicio">{{ nombreCategoriaServicio(store.categoriaServicio) }}</strong>
          <span>{{ ETIQUETA_MODALIDAD[modalidadDe(store)] }}</span>
        </p>
        <ul v-if="store.especialidades?.length" class="servicios-chips" aria-label="Especialidades">
          <li v-for="e in store.especialidades" :key="e">{{ e }}</li>
        </ul>
        <p v-if="store.experiencia" class="servicios-experiencia">{{ store.experiencia }}</p>
      </div>

      <!-- Catálogo del trabajo: servicios con fotos, precio y botón para cotizar -->
      <div v-if="!apagadaParaCliente && ofreceServicios(store) && store.tiendaId" class="card-section servicios-catalogo">
        <h2>Catálogo de servicios</h2>
        <CatalogoServicios :tienda-id="store.tiendaId" :es-dueno="esDuenoTienda" />
      </div>

      <!-- Sección: Productos de la tienda (una tienda de solo servicios no tiene) -->
      <div v-if="!apagadaParaCliente && vendeProductos(store)" class="card-section productos-section">
        <div class="productos-head">
          <h2>Productos</h2>
          <button
            v-if="articulosTienda.length > productosVisibles"
            class="link-btn"
            @click="irAArticulos"
          >
            Ver todos ({{ articulosTienda.length }})
          </button>
        </div>
        <p v-if="store.productos" class="productos-desc">
          {{ store.productos }}
        </p>
        <p v-if="!esDuenoTienda && tiendaNoDisponible" class="aviso-envio">
          🚫 Esta tienda no está disponible por el momento: sus productos no se pueden agregar al carrito.
        </p>
        <p v-else-if="!esDuenoTienda && modoActual === 'cerrada'" class="aviso-envio">
          🔒 {{ MENSAJE_TIENDA_CERRADA_POR_DUENO }}
        </p>
        <p v-else-if="!esDuenoTienda && !store.envioDomicilio" class="aviso-envio">
          🚫 Esta tienda no hace envíos a domicilio: sus productos no se pueden agregar al carrito.
        </p>

        <p v-if="!esDuenoTienda && tiendaNoDisponible" class="productos-empty">
          Los productos de esta tienda no están disponibles por el momento.
        </p>
        <p v-else-if="cargandoArticulos" class="productos-empty">
          Cargando productos...
        </p>
        <p v-else-if="articulosTienda.length === 0" class="productos-empty">
          Esta tienda aún no ha publicado productos.
        </p>

        <div v-else class="productos-grid">
          <div
            v-for="p in articulosTienda.slice(0, productosVisibles)"
            :key="p.articuloId"
            class="producto-mini"
            @click="irADetalleProducto(p)"
          >
            <img
              loading="lazy"
              :src="imagenUrl(p.url) || defaultArticulo"
              :alt="p.nombre"
              class="producto-mini-img"
              @error="onImgError"
            />
            <div class="producto-mini-info">
              <p class="producto-mini-nombre">{{ p.nombre }}</p>
              <p class="producto-mini-precio">${{ p.precio }}</p>
            </div>

            <!-- Carrito: solo clientes (no el dueño) -->
            <div v-if="!esDuenoTienda" class="producto-mini-acciones" @click.stop>
              <button
                v-if="!(cantidadEnCarrito[p.articuloId] > 0)"
                class="mini-add"
                :disabled="sinStock(p) || !store.envioDomicilio || tiendaCerradaManual(p)"
                :title="tiendaCerradaManual(p) ? 'Tienda cerrada' : !store.envioDomicilio ? 'Esta tienda no envía a domicilio' : sinStock(p) ? 'Sin stock' : 'Agregar al carrito'"
                @click.stop="aumentar(p)"
              >
                <FontAwesomeIcon :icon="['fas', 'shopping-cart']" />
                <span>{{ tiendaCerradaManual(p) ? 'Tienda cerrada' : !store.envioDomicilio ? 'Sin envío' : sinStock(p) ? 'Sin stock' : 'Agregar' }}</span>
              </button>
              <div v-else class="mini-contador">
                <button
                  class="mini-btn"
                  :class="cantidadEnCarrito[p.articuloId] > 1 ? 'menos' : 'basura'"
                  @click.stop="disminuir(p)"
                >
                  <FontAwesomeIcon
                    :icon="
                      cantidadEnCarrito[p.articuloId] > 1
                        ? ['fas', 'minus']
                        : ['fas', 'trash-can']
                    "
                  />
                </button>
                <span class="mini-cantidad">{{
                  cantidadEnCarrito[p.articuloId]
                }}</span>
                <button
                  class="mini-btn mas"
                  :disabled="
                    stockDe(p) !== Infinity &&
                    cantidadEnCarrito[p.articuloId] >= stockDe(p)
                  "
                  @click.stop="aumentar(p)"
                >
                  <FontAwesomeIcon :icon="['fas', 'plus']" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Botones principales -->
      <div class="store-actions">
        <button @click="goBack" class="btn-primary">Volver</button>
        <button @click="abrirMaps" class="btn-outline-blue">Cómo llegar</button>
        <button @click="llamar" class="btn-outline-blue">Llamar</button>
        <button v-if="!apagadaParaCliente" @click="irAArticulos" class="btn-outline-blue">
          Ver Lista de Artículos
        </button>
      </div>
    </div>

    <StoreEditModal
      v-if="esDuenoTienda"
      :visible="editando"
      :tienda="store"
      @close="editando = false"
      @saved="onTiendaGuardada"
    />

    <!-- Menú: botón ☰ y panel lateral (MenuTienda.vue) -->
    <!-- El menú se abre desde esta pestaña del borde izquierdo (tocarla o deslizarla a la derecha) -->
    <BarraCarrito v-if="!esDuenoTienda && !apagadaParaCliente" />
    <PestanaMenuLateral :visible="!menuOpen" :insignia="esDuenoTienda ? pedidosSinAtender.length : totalEnCarrito" @abrir="menuOpen = true" />
    <MenuTienda
      :abierto="menuOpen"
      :es-dueno="esDuenoTienda"
      :nombre-tienda="store?.nombreTienda"
      :logo-url="store?.logoUrl"
      :promociones-habilitadas="promocionesHabilitadas"
      :tipo-negocio="store?.tipoNegocio"
      :total-en-carrito="totalEnCarrito"
      :cuenta="cuentaTiendas"
      :actual-id="store?.tiendaId || ''"
      @cerrar="menuOpen = false"
      @accion="alElegirDelMenu"
      @cambiada="alCambiarTienda"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, computed } from 'vue';
import { registrarAlAtras } from '@/router/trampaAtras';
import { mostrarCargaYa, ocultarCargaYa } from '@/services/carga';
import { useRouter, useRoute } from 'vue-router';
import { useTiendas, type Tienda } from '@/composables/useTiendas';
import { leerSesionTienda } from '@/composables/cuentaTienda';
import { usePedidosDeTienda } from '@/composables/useAlertasTienda';
import { tiempoRestanteAtencion, formatoTiempoRestante } from '@/composables/usePedidos';
import { useRelojMinuto } from '@/composables/useRelojMinuto';
import PestanaMenuLateral from '@/components/PestanaMenuLateral.vue';
import MenuTienda, { type AccionMenuTienda } from '../components/MenuTienda.vue';
import cashIcon from '@/assets/icons/money.png';
import cardIcon from '@/assets/icons/card.png';
import transferIcon from '@/assets/icons/trasfer.png';
import ArrowBack from '@/components/ArrowBack.vue';
import StoreEditModal from '@/modules/store/components/StoreEditModal.vue';
import Swal from 'sweetalert2';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import { useArticulos } from '@/composables/useArticulos';
import { useCarritoRapido } from '@/db/composables/useCarritoRapido';
import { sessionAdmin } from '@/utils/sessionAdmin';
import { RUTA_ADMIN_HOME } from '@/modules/admin/adminRoutes';
import { modoDe, fijarModoTienda, MENSAJE_TIENDA_CERRADA_POR_DUENO, type ModoTienda } from '@/composables/modoTienda';
import { useTiendasFavoritas } from '@/db/composables/useTiendasFavoritas';
import { FIREBASE_STORAGE_BASE_URL, imagenUrl } from '@/constants/firebase_util';
import defaultArticulo from '@/assets/icons/default_articulo.png';
import { sessionUsuarioValidation } from '@/utils/sessionUser';
import { avisoEstadoTienda, tiendaPuedeVender, useEstadoTiendas, membresiaVigente, pruebaVigenteSinPago, MENSAJE_SIN_MEMBRESIA } from '@/composables/useMembresia';
import { useConfiguracion, esPrimerPagoMembresia, promoPrimerPagoActiva, precioParaTienda } from '@/composables/useConfiguracion';
import { reportarPago, useSolicitudesPago } from '@/composables/useSolicitudesPago';
import { iniciarPagoMembresia, resultadoPagoDesdeQuery, MENSAJE_RESULTADO_PAGO } from '@/composables/useMercadoPago';
import type { PlanMembresia } from '@/composables/useAdminTiendas';
import type { Producto } from '@/types/Producto';
import StarRating from '@/components/StarRating.vue';
import { useCalificaciones } from '@/composables/useCalificaciones';
import CampanaTienda from '@/modules/store/components/CampanaTienda.vue';
import BarraCarrito from '@/components/BarraCarrito.vue';
import BotonSorteoTienda from '@/modules/home/components/BotonSorteoTienda.vue';
import BotonCompartir from '@/components/BotonCompartir.vue';
import { urlPerfilTienda, textoCompartirTienda } from '@/composables/useCompartir';
import { volverOInicio } from '@/utils/navegacion';
import { normalizarEnlace } from '@/utils/enlaces';
import { nombreCategoriaServicio } from '@/modules/servicios/tipos';
import CatalogoServicios from '@/modules/servicios/components/CatalogoServicios.vue';
import { ETIQUETA_MODALIDAD, modalidadDe, vendeProductos, ofreceServicios } from '@/modules/servicios/negocio';

const router = useRouter();

/** Regresar; si se llegó por un enlace compartido no hay atrás, así que va a la portada */
const volver = () => volverOInicio(router);

/** El enlace de una red, solo si es seguro ponerlo en un href (http/https) */
const enlaceDe = (url?: string | null) => normalizarEnlace(url);

/* Calificación de la tienda por los clientes (la dueña o dueño solo la ve) */
const { resumenDe: resumenTienda, miVoto: miVotoTienda, calificar: calificarTiendaVoto } = useCalificaciones('tiendas');
async function calificarTienda(estrellas: number) {
  if (!store.value?.tiendaId) return;
  if (await calificarTiendaVoto(store.value.tiendaId, estrellas)) {
    Swal.fire({ toast: true, position: 'bottom', timer: 1500, showConfirmButton: false, icon: 'success', title: `Calificaste con ${estrellas} ★` });
    return;
  }
  const r = await Swal.fire({
    icon: 'info',
    title: 'Inicia sesión para calificar',
    text: 'Necesitas una cuenta de cliente para calificar tiendas.',
    showCancelButton: true,
    confirmButtonText: 'Ingresar',
    cancelButtonText: 'Ahora no',
    confirmButtonColor: 'var(--color-bg-blue-ligth)',
  });
  if (r.isConfirmed) router.push('/login');
}
const route = useRoute();
const { tiendaLogueada, obtenerTienda } = useTiendas();
const store = ref<Tienda | null>(null);

/* Compartir el perfil (WhatsApp y demás). El enlace se arma con la ruta pública,
   no con location.href, para no arrastrar query como ?pago=exito */
const urlCompartir = computed(() => urlPerfilTienda(store.value?.tiendaId || ''));
const textoCompartir = computed(() =>
  textoCompartirTienda(store.value?.nombreTienda || '', store.value?.categoria),
);

/* wa.me exige el número completo con lada de país: con los 10 dígitos que se
   guardan, el enlace abría WhatsApp sin contacto. Las tiendas son de México, así
   que a los de 10 dígitos se les antepone 52; si alguien guardó el número ya con
   lada, se respeta tal cual. */
const enlaceWhatsAppTienda = computed(() => {
  const digitos = (store.value?.telefono || '').replace(/\D/g, '');
  return `https://wa.me/${digitos.length === 10 ? `52${digitos}` : digitos}`;
});

// Productos de la tienda + carrito rápido.
// useArticulos carga todos los artículos; filtramos por tienda para no depender
// de qué suscripción de Firebase responde primero. Se incluyen los de tiendas
// inactivas porque la dueña o dueño debe ver su catálogo aunque no pueda vender.
const { articulos, loading: cargandoArticulos } = useArticulos({ incluirTiendasInactivas: true });

/** Estado de autorización / membresía */
const tiendaNoDisponible = computed(() => !!store.value && !tiendaPuedeVender(store.value));
const avisoEstado = computed(() => avisoEstadoTienda(store.value));
const { configuracion, contactoSoporte, pagoEnLineaDisponible, pagoAutomatico, promocionesHabilitadas } =
  useConfiguracion();

/** Pago de membresía con links de Mercado Pago + aviso "Ya pagué" (sin servidor) */
const formatoMXN = (n: number) => `$${n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const { solicitudes: solicitudesTienda } = useSolicitudesPago({
  soloPendientes: true,
  tiendaId: () => store.value?.tiendaId,
});
const solicitudPendiente = computed(() => solicitudesTienda.value[0] ?? null);

function fechaCorta(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Planes con link de pago configurado, con su etiqueta y precio */
/**
 * Promoción del primer pago mensual vigente para esta tienda. En modo automático el servidor cobra el monto
 * promocional; en modo links solo si hay un link por ese monto (nunca se promete un precio que el link no cobra).
 */
function promoPrimerPago(): boolean {
  const c = configuracion.value;
  if (!esPrimerPagoMembresia(store.value) || !promoPrimerPagoActiva(c)) return false;
  return pagoAutomatico.value || !!c.pagos.linkPrimerPago;
}

/** Monto que verá y pagará esta tienda en el plan (primer mes mensual con promoción, si aplica) */
function precioMostrado(plan: PlanMembresia): number {
  return precioParaTienda(configuracion.value, plan, promoPrimerPago());
}

function etiquetaPlan(plan: PlanMembresia): string {
  const { precioMensual } = configuracion.value.membresia;
  if (plan === 'mensual' && promoPrimerPago()) {
    const luego = precioMensual > 0 ? ` (luego ${formatoMXN(precioMensual)}/mes)` : '';
    return `Mensual · ${formatoMXN(precioMostrado('mensual'))} primer mes${luego}`;
  }
  const precio = precioMostrado(plan);
  const nombre = plan === 'anual' ? 'Anual' : 'Mensual';
  return precio > 0 ? `${nombre} · ${formatoMXN(precio)}` : nombre;
}

/** Planes con link de pago configurado, con su etiqueta y precio */
function planesDisponibles(): Record<string, string> {
  const { linkMensual, linkAnual, linkPrimerPago } = configuracion.value.pagos;
  const op: Record<string, string> = {};
  if (pagoAutomatico.value) {
    // Modo automático: los planes con precio configurado
    if (precioMostrado('mensual') > 0) op.mensual = etiquetaPlan('mensual');
    if (precioMostrado('anual') > 0) op.anual = etiquetaPlan('anual');
    return op;
  }
  if (linkMensual || (promoPrimerPago() && linkPrimerPago)) op.mensual = etiquetaPlan('mensual');
  if (linkAnual) op.anual = etiquetaPlan('anual');
  return op;
}

async function elegirPlan(titulo: string, confirmar: string): Promise<PlanMembresia | null> {
  const opciones = planesDisponibles();
  const planes = Object.keys(opciones) as PlanMembresia[];
  if (!planes.length) return null;
  if (planes.length === 1) return planes[0];
  const r = await Swal.fire({
    title: titulo,
    input: 'radio',
    inputOptions: opciones,
    inputValue: planes[0],
    showCancelButton: true,
    confirmButtonText: confirmar,
    cancelButtonText: 'Cancelar',
    confirmButtonColor: 'var(--color-bg-blue-ligth)',
  });
  return r.isConfirmed && r.value ? (r.value as PlanMembresia) : null;
}

/**
 * Modo automático: el servidor crea el pago en Mercado Pago y redirige a la tienda.
 * Al volver (?pago=exito|pendiente|error) se avisa; la membresía la activa el webhook.
 */
const iniciandoPago = ref(false);
async function pagarAutomatico(plan: PlanMembresia) {
  if (!store.value?.tiendaId || iniciandoPago.value) return;
  iniciandoPago.value = true;
  try {
    const inicio = await iniciarPagoMembresia({ tiendaId: store.value.tiendaId, plan });
    window.location.assign(inicio.url);
  } catch (e: any) {
    iniciandoPago.value = false;
    const r = await Swal.fire({
      icon: 'error',
      title: 'No se pudo iniciar el pago',
      text: `${e?.message || 'Intenta de nuevo en unos minutos.'} Si ya pagaste por otro medio, puedes avisarnos.`,
      showCancelButton: true,
      confirmButtonText: 'Ya pagué',
      cancelButtonText: 'Cerrar',
      confirmButtonColor: 'var(--color-bg-blue-ligth)',
    });
    if (r.isConfirmed) await avisarPago(plan);
  }
}

function avisarResultadoPago() {
  const resultado = resultadoPagoDesdeQuery(route.query as Record<string, unknown>);
  if (!resultado) return;
  const m = MENSAJE_RESULTADO_PAGO[resultado];
  Swal.fire({ icon: m.icon, title: m.titulo, text: m.texto, confirmButtonColor: 'var(--color-bg-blue-ligth)' });
  const { pago: _pago, ...resto } = route.query;
  router.replace({ query: resto });
}

/** Abre el link de pago del plan elegido y luego ofrece avisar (o, en modo automático, redirige a Mercado Pago) */
async function pagarMembresia() {
  if (!store.value?.tiendaId) return;
  const plan = await elegirPlan('Elige tu plan', 'Ir a pagar');
  if (!plan) return;
  if (pagoAutomatico.value) {
    await pagarAutomatico(plan);
    return;
  }
  const conPromo = plan === 'mensual' && promoPrimerPago();
  const link = plan === 'anual' ? configuracion.value.pagos.linkAnual : conPromo ? configuracion.value.pagos.linkPrimerPago : configuracion.value.pagos.linkMensual;
  const precio = precioMostrado(plan);
  const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

  // El link se abre con un enlace real dentro del diálogo: así el navegador no lo bloquea
  // como ventana emergente (window.open después de un diálogo suele bloquearse).
  const r = await Swal.fire({
    icon: 'info',
    title: 'Paga tu membresía en Mercado Pago',
    html: `
      <p style="margin:0 0 10px;color:var(--text);font-size:0.95rem">
        Plan <strong>${plan === 'anual' ? 'anual' : 'mensual'}</strong>${precio > 0 ? ` · <strong>${escapar(formatoMXN(precio))}</strong>${conPromo ? ' (primer mes)' : ''}` : ''}
      </p>
      <a href="${escapar(link)}" target="_blank" rel="noopener"
         style="display:inline-block;padding:12px 22px;border-radius:12px;background:var(--color-bg-blue-ligth);color:var(--on-primary);font-weight:700;text-decoration:none">
        Abrir Mercado Pago
      </a>
      <p style="margin:14px 0 0;color:var(--text-muted);font-size:0.85rem;line-height:1.4">${escapar(configuracion.value.pagos.instrucciones)}</p>
    `,
    showCancelButton: true,
    confirmButtonText: 'Ya pagué',
    cancelButtonText: 'Después',
    confirmButtonColor: 'var(--color-bg-blue-ligth)',
  });
  if (r.isConfirmed) await avisarPago(plan);
}

/** La tienda avisa que ya pagó: se crea una solicitud que el administrador atiende */
async function avisarPago(planElegido?: PlanMembresia) {
  if (!store.value?.tiendaId) return;
  const plan = planElegido ?? (await elegirPlan('¿Qué plan pagaste?', 'Continuar'));
  if (!plan) return;
  const r = await Swal.fire({
    title: 'Avisar de mi pago',
    text: 'Escribe el número de operación o referencia de Mercado Pago (opcional) para que el administrador lo ubique.',
    input: 'text',
    inputPlaceholder: 'Ej. 1234567890',
    showCancelButton: true,
    confirmButtonText: 'Enviar aviso',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: 'var(--color-bg-blue-ligth)',
  });
  if (!r.isConfirmed) return;
  try {
    await reportarPago({
      tiendaId: store.value.tiendaId,
      nombreTienda: store.value.nombreTienda,
      plan,
      referencia: r.value,
    });
    Swal.fire({
      icon: 'success',
      title: 'Aviso enviado',
      text: 'El administrador confirmará tu pago y activará tu membresía. Te avisaremos en tu perfil.',
      confirmButtonColor: 'var(--color-bg-blue-ligth)',
    });
  } catch (e: any) {
    Swal.fire({ icon: 'error', title: 'No se pudo enviar el aviso', text: e?.message || 'Intenta de nuevo.', confirmButtonColor: 'var(--color-bg-blue-ligth)' });
  }
}
const articulosTienda = computed<Producto[]>(() =>
  store.value?.tiendaId
    ? articulos.value.filter((a) => a.tiendaId === store.value?.tiendaId)
    : [],
);
const { cantidadEnCarrito, aumentar, disminuir, stockDe, sinStock, tiendaCerradaManual } =
  useCarritoRapido();
const productosVisibles = 6;
const { esFavorita, toggle: toggleFavorita, sincronizar: sincronizarFavorita } = useTiendasFavoritas();

const totalEnCarrito = computed(() =>
  Object.values(cantidadEnCarrito).reduce((a, b) => a + b, 0),
);

function irAlCarrito() {
  if (sessionUsuarioValidation()) router.push('/cart');
  else router.push('/login');
}

function irADetalleProducto(p: Producto) {
  router.push({
    path: `/producto/${p.articuloId}`,
    query: { fromStore: 'true', storeId: store.value?.tiendaId || '' },
  });
}

function onImgError(e: Event) {
  (e.target as HTMLImageElement).src = defaultArticulo;
}
const menuCollapsed = ref(true);
const tiendaLocal = JSON.parse(localStorage.getItem('tiendas') || '{}');

const placeholderImg = 'https://via.placeholder.com/600x250';
const placeholderLogo = 'https://via.placeholder.com/100';
function formato12h(hora24: string) {
  if (!hora24) return '';
  const [h, m] = hora24.split(':').map(Number);
  const periodo = h >= 12 ? 'PM' : 'AM';
  const hora12 = h % 12 === 0 ? 12 : h % 12;
  return `${hora12}:${m.toString().padStart(2, '0')} ${periodo}`;
}

const diasSemana = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
];

const esDuenoTienda = computed(() => {
  return store.value?.tiendaId === tiendaLocal.id;
});

/* Pedidos sin atender (solo dueño): suscripción compartida con la campana, una sola descarga */
const { pedidosSinAtender } = usePedidosDeTienda(() => (esDuenoTienda.value ? store.value?.tiendaId : undefined));
const relojMinuto = useRelojMinuto();
/** «el más urgente se cancela en X min» (menor tiempo restante positivo); vacío si ninguno tiene cuenta regresiva */
const textoUrgente = computed(() => {
  const restantes = pedidosSinAtender.value
    .map((p) => tiempoRestanteAtencion(p, store.value?.tiendaId || '', new Date(relojMinuto.value)))
    .filter((ms): ms is number => ms !== null && ms > 0);
  return restantes.length ? `el más urgente se cancela en ${formatoTiempoRestante(Math.min(...restantes))}` : '';
});

async function loadStore() {
  const tiendaId = route.params.id as string;
  if (tiendaId) {
    const tienda = await obtenerTienda(tiendaId);
    if (tienda) store.value = tienda;
  } else {
    // La tienda activa de la sesión, por su id: un celular puede tener varias.
    // Sesiones viejas sin id: por teléfono, como antes.
    const sesion = leerSesionTienda();
    const stored = localStorage.getItem('tiendas');
    const telefono = stored ? JSON.parse(stored)?.telefono : null;
    const tienda = sesion?.id ? await obtenerTienda(sesion.id) : telefono ? await tiendaLogueada(telefono) : null;
    if (tienda) store.value = tienda;
  }

  // Si el cliente la tiene en favoritos, la copia local se pone al día con los datos reales
  if (store.value) await sincronizarFavorita(store.value);
}

const menuOpen = ref(false);

/* ---------- Modo de la tienda: abierta / cerrada / apagada (la dueña o dueño lo elige) ---------- */
const { controlPorTienda } = useEstadoTiendas();
/** Modo vigente: el dato en vivo si ya llegó, si no el que se cargó con el perfil */
const modoActual = computed<ModoTienda>(() => {
  const id = store.value?.tiendaId;
  return modoDe((id && controlPorTienda.value[id]) || store.value);
});
/** Tienda apagada vista por un cliente: solo logo, banner, nombre, aviso y contacto */
const apagadaParaCliente = computed(() => !esDuenoTienda.value && modoActual.value === 'apagada');

const OPCIONES_MODO: { modo: ModoTienda; icono: string; titulo: string; explicacion: string }[] = [
  { modo: 'abierta', icono: '🟢', titulo: 'Abierta', explicacion: 'Tus clientes ven tus artículos y pueden comprarlos.' },
  { modo: 'cerrada', icono: '🔒', titulo: 'Cerrar tienda', explicacion: 'Tus clientes ven tus artículos como catálogo, pero no pueden agregarlos al carrito.' },
  { modo: 'apagada', icono: '⛔', titulo: 'Apagar tienda', explicacion: 'Tus clientes no ven ningún artículo; solo tu logo, nombre y datos de contacto.' },
];

const cambiandoModo = ref(false);
const TITULO_CONFIRMA: Record<ModoTienda, string> = {
  abierta: '¿Abrir tu tienda?',
  cerrada: '¿Cerrar tu tienda?',
  apagada: '¿Apagar tu tienda?',
};
const TEXTO_BOTON: Record<ModoTienda, string> = { abierta: 'Sí, abrir', cerrada: 'Sí, cerrar', apagada: 'Sí, apagar' };

/** Menú › «Estado de la tienda»: diálogo para elegir el estado y, después, otro para confirmar */
async function abrirDialogoEstado() {
  const id = store.value?.tiendaId;
  if (!id || cambiandoModo.value) return;
  const actual = modoActual.value;
  const opciones: Record<string, string> = {};
  OPCIONES_MODO.forEach((o) => {
    opciones[o.modo] = `${o.icono} ${o.titulo}${o.modo === actual ? ' (actual)' : ''} — ${o.explicacion}`;
  });
  const elegido = await Swal.fire({
    title: 'Estado de la tienda',
    input: 'radio',
    inputOptions: opciones,
    inputValue: actual,
    showCancelButton: true,
    confirmButtonText: 'Continuar',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: 'var(--color-bg-blue-ligth)',
    customClass: { input: 'swal-estado-tienda' },
    inputValidator: (v) => (!v ? 'Elige un estado' : undefined),
  });
  if (!elegido.isConfirmed || !elegido.value) return;
  await cambiarModo(elegido.value as ModoTienda);
}

async function cambiarModo(modo: ModoTienda) {
  const id = store.value?.tiendaId;
  if (!id || cambiandoModo.value) return;
  if (modo === modoActual.value) {
    Swal.fire({ toast: true, position: 'bottom', timer: 1800, showConfirmButton: false, icon: 'info', title: 'Tu tienda ya está en ese estado' });
    return;
  }
  const opcion = OPCIONES_MODO.find((o) => o.modo === modo)!;
  const r = await Swal.fire({
    icon: modo === 'abierta' ? 'question' : 'warning',
    title: TITULO_CONFIRMA[modo],
    text: opcion.explicacion,
    showCancelButton: true,
    confirmButtonText: TEXTO_BOTON[modo],
    cancelButtonText: 'Cancelar',
    confirmButtonColor: 'var(--color-bg-blue-ligth)',
  });
  if (!r.isConfirmed) return;
  cambiandoModo.value = true;
  try {
    await fijarModoTienda(id, modo);
    store.value = { ...store.value!, modoTienda: modo };
    Swal.fire({
      toast: true, position: 'bottom', timer: 1800, showConfirmButton: false, icon: 'success',
      title: modo === 'abierta' ? 'Tu tienda está abierta' : modo === 'cerrada' ? 'Tu tienda está cerrada' : 'Tu tienda está apagada',
    });
  } catch (e: any) {
    Swal.fire({ icon: 'error', title: 'No se pudo cambiar el estado', text: e?.message || 'Intenta de nuevo.', confirmButtonColor: 'var(--color-bg-blue-ligth)' });
  } finally {
    cambiandoModo.value = false;
  }
}

/* ---------- Mis tiendas: varias tiendas con el mismo celular (en el menú) ---------- */
const cuentaTiendas = ref(leerSesionTienda()?.cuenta ?? []);
/** La sesión ya apunta a la otra tienda: se recarga el perfil completo con sus datos */
function alCambiarTienda() {
  menuOpen.value = false;
  window.location.assign('/store/profile');
}

/** Opciones del menú lateral: cada una cierra el menú y hace lo mismo que antes */
function alElegirDelMenu(accion: AccionMenuTienda) {
  menuOpen.value = false;
  const acciones: Record<AccionMenuTienda, () => void> = {
    editar: abrirEdicion,
    'estado-tienda': () => abrirDialogoEstado(),
    pedidos: onPedidos,
    'agregar-articulo': artsTienda,
    promociones: irAPromociones,
    'crear-publicacion': irACrearPublicacion,
    estudio: () => router.push('/studio'),
    productos: irAArticulos,
    panel: () => router.push(`/store/panel/${store.value?.tiendaId}`),
    resumen: () => router.push(`/store/resumen/${store.value?.tiendaId}`),
    inventario: () => router.push(`/store/inventario/${store.value?.tiendaId}`),
    servicios: () => router.push(`/store/servicios/${store.value?.tiendaId}`),
    citas: () => router.push(`/store/citas/${store.value?.tiendaId}`),
    cotizaciones: () => router.push(`/store/cotizaciones/${store.value?.tiendaId}`),
    clientes: () => router.push(`/store/clientes/${store.value?.tiendaId}`),
    horarios: () => router.push(`/store/horarios/${store.value?.tiendaId}`),
    carrito: irAlCarrito,
    mapa: abrirMaps,
    llamar,
    'cerrar-sesion': closeSesionTienda,
  };
  acciones[accion]();
}

/* ---------- Edición de la tienda (solo dueño) ---------- */
const editando = ref(false);
function abrirEdicion() {
  menuOpen.value = false;
  editando.value = true;
}
function onTiendaGuardada(cambios: Partial<Tienda>) {
  if (store.value) {
    store.value = { ...store.value, ...cambios };
    sincronizarFavorita(store.value);
  }
  // La sesión guarda algunos datos de la tienda: se mantienen al día
  try {
    const sesion = JSON.parse(localStorage.getItem('tiendas') || '{}');
    if (sesion.id === store.value?.tiendaId) {
      localStorage.setItem(
        'tiendas',
        JSON.stringify({
          ...sesion,
          nombre: cambios.nombreTienda ?? sesion.nombre,
          nombreTienda: cambios.nombreTienda ?? sesion.nombreTienda,
          telefono: cambios.telefono ?? sesion.telefono,
          email: cambios.email ?? sesion.email,
          domicilio: cambios.calle ?? sesion.domicilio,
          colonia: cambios.colonia ?? sesion.colonia,
          municipio: cambios.municipio ?? sesion.municipio,
          codigpostal: cambios.cp ?? sesion.codigpostal,
          estado: cambios.estado ?? sesion.estado,
        }),
      );
    }
  } catch { /* sesión ilegible: se ignora */ }
  editando.value = false;
  Swal.fire({ toast: true, position: 'bottom', timer: 1800, showConfirmButton: false, icon: 'success', title: 'Tienda actualizada' });
}

const paymentIcons: Record<string, string> = {
  Efectivo: cashIcon,
  Tarjeta: cardIcon,
  Transferencia: transferIcon,
};

function toggleMenu() {
  if (!menuOpen.value) cuentaTiendas.value = leerSesionTienda()?.cuenta ?? [];
  menuOpen.value = !menuOpen.value;
}

function goBack() {
  router.back();
}

/**
 * «Atrás» (gesto de iPhone o botón de Android) en el perfil de la tienda con sesión: no la saca de ahí, pero pregunta
 * si quiere cerrar sesión. Solo para la dueña o dueño (ver trampaAtras.ts); quien visita otra tienda regresa normal.
 */
let dejarDeEscucharAtras: (() => void) | null = null;
async function preguntarCerrarSesion() {
  // La trampa solo avisa estando en el perfil PROPIO con sesión de tienda: no hace falta esperar a que carguen los datos de la tienda
  if (Swal.isVisible()) return;
  // El teléfono deja la pantalla en blanco un instante al regresar: el logo de carga la cubre hasta que el aviso abre
  mostrarCargaYa(4000);
  try {
    const r = await Swal.fire({
      icon: 'question',
      title: '¿Quieres cerrar sesión?',
      text: 'Saldrás de tu tienda en este teléfono.',
      showCancelButton: true,
      confirmButtonText: 'Sí, cerrar sesión',
      cancelButtonText: 'No, quedarme',
      confirmButtonColor: 'var(--color-bg-blue-ligth)',
      reverseButtons: true,
      didOpen: () => ocultarCargaYa(),
    });
    if (r.isConfirmed) closeSesionTienda();
  } finally {
    ocultarCargaYa();
  }
}
onMounted(() => {
  dejarDeEscucharAtras = registrarAlAtras(preguntarCerrarSesion);
});
onBeforeUnmount(() => dejarDeEscucharAtras?.());

function closeSesionTienda() {
  // 🔥 Eliminar sesión
  localStorage.removeItem('tiendas');

  // Si un administrador abrió esta tienda desde su panel, se regresa al panel (no al login de tiendas)
  if (sessionAdmin.value?.id) {
    router.push(RUTA_ADMIN_HOME);
    return;
  }

  // 🔁 Redirigir al login
  router.push('/store/login');
}

function artsTienda() {
  // Registrar productos exige membresía vigente
  if (store.value && !membresiaVigente(store.value)) {
    Swal.fire({
      icon: 'warning',
      title: 'Activa tu membresía para publicar',
      text: MENSAJE_SIN_MEMBRESIA,
      confirmButtonColor: 'var(--color-bg-blue-ligth)',
    });
    return;
  }
  const tienda = JSON.parse(localStorage.getItem('tiendas') || '{}');

  router.push({
    name: 'storeProducts',
    params: { id: tienda.id, nombre: tienda.nombreTienda },
  });
}

/**
 * Promociones de la tienda. Exige membresía igual que publicar un artículo: una
 * promoción es una venta, y sin membresía la tienda no puede vender.
 */
function irAPromociones() {
  if (store.value && !membresiaVigente(store.value)) {
    Swal.fire({
      icon: 'warning',
      title: 'Activa tu membresía para publicar',
      text: MENSAJE_SIN_MEMBRESIA,
      confirmButtonColor: 'var(--color-bg-blue-ligth)',
    });
    return;
  }
  const tienda = JSON.parse(localStorage.getItem('tiendas') || '{}');
  router.push(`/store/promociones/${tienda.id}`);
}

/** Herramienta de difusión (imagen de promoción para WhatsApp, Facebook…) */
function irACrearPublicacion() {
  const tienda = JSON.parse(localStorage.getItem('tiendas') || '{}');
  router.push(`/store/publicaciones/${tienda.id}`);
}

function onPedidos() {
  const tienda = JSON.parse(localStorage.getItem('tiendas') || '{}');

  router.push({
    name: 'storePedidos',
    params: {
      id_tienda: tienda.id || '', // Asegúrate de pasar el ID correcto
    },
  });
}

function abrirMaps() {
  if (!store.value) return;
  const direccion = encodeURIComponent(
    `${store.value.calle} ${store.value.numero}, ${store.value.colonia}, ${store.value.municipio}, ${store.value.estado}`,
  );
  window.open(
    `https://www.google.com/maps/search/?api=1&query=${direccion}`,
    '_blank',
  );
}
function llamar() {
  if (!store.value) return;
  window.location.href = `tel:${store.value.telefono}`;
}

function irAArticulos() {
  if (!store.value) return;
  router.push({
    name: 'storeArticles', // nombre de la ruta que definiste
    params: { id: store.value.tiendaId }, // id de la tienda
  });
}

function linkifyShort(text: string) {
  if (!text) return '';
  // Regex para URLs
  const urlRegex = /(https?:\/\/[^\s]+)/g;

  return text.replace(urlRegex, (url) => {
    // Recortar hasta el dominio principal
    // Busca el primer "/", después del dominio, y corta ahí
    const domainMatch = url.match(/https?:\/\/[^\/]+/);
    const shortUrl = domainMatch ? domainMatch[0] : url;
    return `<a href="${url}" target="_blank" rel="noopener">${shortUrl}</a>`;
  });
}

onMounted(() => {
  loadStore();
  avisarResultadoPago();
});
</script>

<style scoped>
html,
body {
  height: auto;
  min-height: 100%;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}
.divider {
  border: none;
  border-bottom: 1px solid var(--border);
  margin: 12px 0; /* espacio arriba y abajo */
  width: 100%;
}

/* Contenedor principal */
.store-detail-container {
  display: flex;
  justify-content: center;
  padding: 30px 20px;
  font-family: 'Poppins', sans-serif;
  /* El fondo de la pantalla estaba fijo en #f5f7fa: con el menú ya siguiendo el
     tema, en oscuro quedaban botones oscuros sobre una pantalla clara. */
  background: var(--bg-page);
  min-height: 100vh;
  min-height: 100dvh;
}
.store-card {
  width: 100%;
  max-width: 700px;
  background: var(--surface);
  border-radius: 20px;
  box-shadow: 0 12px 35px rgba(0, 0, 0, 0.1);
  overflow: visible;
  transition: all 0.3s;
}
.store-banner {
  width: 100%;
  height: 250px;
  position: relative;
  max-width: 100%; /* no se desborde */
  overflow: hidden; /* recorta cualquier exceso */
  border-radius: 20px;
  border: var(--brand-blue-text) solid 1px;
}
.banner-carousel {
  width: 100%;
  height: 100%;
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
}
.banner-carousel::-webkit-scrollbar {
  display: none;
}
.banner-img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  border-radius: 0;
}
.back-btn {
  margin-left: 5px;
  position: fixed; /* el visitante no pierde el regreso al bajar por el perfil */
  top: max(12px, env(safe-area-inset-top));
  left: 12px;
  z-index: 1000;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  color: #1c1f1a; /* el círculo es blanco en ambos temas: la flecha va oscura */
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12);
  cursor: pointer;
}
.back-btn:hover {
  background: rgba(255, 255, 255, 1);
}

.store-header {
  text-align: center;
  margin-top: -60px;
  position: relative;
  z-index: 10;
}
.store-logo {
  width: 120px;
  height: 120px;
  border-radius: 50%;
  border: 4px solid #fff;
  object-fit: cover;
  background: var(--surface);
  position: relative;
  z-index: 11;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
}
.store-name {
  font-size: 1.8rem;
  font-weight: 700;
  margin: 12px 0 5px;
  color: var(--brand-blue-text);
}
.store-rating {
  margin: 4px auto 8px;
  justify-content: center;
}

.campana-tienda {
  position: fixed; /* fija arriba a la derecha, como el ☰ a la izquierda */
  top: max(12px, env(safe-area-inset-top));
  right: 12px;
  z-index: 999;
}

.store-category {
  font-size: 1rem;
  color: var(--text-muted);
}

/* Cards */
.card-section {
  background: var(--surface);
  border-radius: 15px;
  padding: 20px;
  margin: 15px 20px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.08);
}
.card-section h2 {
  font-weight: 600;
  margin-bottom: 10px;
  color: var(--brand-blue-text);
}
.info-row {
  display: flex;
  gap: 10px;
  font-size: 0.95rem;
  color: var(--text);
  margin-bottom: 15px;
}
.info-row.vertical {
  display: block; /* 🔹 coloca los elementos uno debajo del otro */
}
.info-row.whatsapp {
  color: #25d366;
  font-weight: 600;
}

/* Galería */
.gallery-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.gallery-grid img {
  width: calc(50% - 5px);
  height: 100px;
  object-fit: cover;
  border-radius: 10px;
}

/* Métodos de pago */
.payments {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 10px;
  justify-content: center; /* 🔹 centra horizontalmente */
  align-items: center; /* centra verticalmente si hay varias filas */
}
.payment-item {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--brand-blue-soft);
  color: var(--brand-blue-text);
  padding: 6px 12px;
  border-radius: 8px;
  font-weight: 600;
  font-size: 0.9rem;
  justify-content: center; /* 🔹 centra icono y texto dentro de cada item */
}
.payment-icon {
  width: 20px;
  height: 20px;
}

/* Botones */
.store-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  padding: 20px;
}
.btn-primary {
  flex: 1;
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
  border: none;
  padding: 14px 0;
  border-radius: 12px;
  cursor: pointer;
  font-weight: 600;
  transition: 0.3s;
}
.btn-primary:hover {
  background: #105a8b;
}
.btn-outline-blue {
  flex: 1;
  border: 2px solid var(--brand-blue-text);
  background: var(--surface);
  color: var(--brand-blue-text);
  padding: 14px 0;
  border-radius: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: 0.3s;
}
.btn-outline-blue:hover {
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
}

/* Menú flotante lateral */
.floating-menu {
  position: fixed;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  background: var(--surface);
  border: 1px solid var(--brand-blue-text);
  border-radius: 0 10px 10px 0;
  padding: 10px;
  cursor: pointer;
  z-index: 999;
  display: flex;
  flex-direction: column;
  align-items: center;
  transition: all 0.3s;
}
.floating-menu.collapsed {
  transform: translate(-80%, -50%);
}
.menu-icon {
  width: 30px;
  height: 30px;
}
.menu-content {
  margin-top: 10px;
  background: var(--surface);
  padding: 10px;
  border-radius: 10px;
  width: 180px;
  color: var(--text);
}
.menu-content h3 {
  margin: 0 0 10px 0;
  font-size: 1rem;
  color: var(--brand-blue-text);
  text-align: center;
}
.menu-icons {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  margin-top: 5px;
}
.menu-icons img {
  width: 25px;
  height: 25px;
  cursor: pointer;
}
.btn-menu {
  width: 100%;
  padding: 6px 0;
  margin-top: 5px;
  background: var(--brand-blue-soft);
  border: none;
  border-radius: 5px;
  color: var(--brand-blue-text);
  font-weight: 600;
  cursor: pointer;
  transition: 0.2s;
}
.btn-menu:hover {
  background: var(--brand-blue-soft-hover);
}

/* Animación */
.slide-enter-active,
.slide-leave-active {
  transition: all 0.3s ease;
}
.slide-enter-from {
  opacity: 0;
  transform: translateX(-20px);
}
.slide-enter-to {
  opacity: 1;
  transform: translateX(0);
}
.slide-leave-from {
  opacity: 1;
  transform: translateX(0);
}
.slide-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}

/* Iconos sociales */
/* Redes dentro de Datos de la empresa con nombres */
.social-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}

.menu-icons {
  display: flex;
  gap: 20px;
  margin-top: 8px;
  justify-content: center;
}

.icon-with-label {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.icon-with-label img {
  width: 35px;
  height: 35px;
  align-items: center;
  transition: transform 0.2s ease;
}

.icon-with-label img:hover {
  transform: scale(1.1);
}

.icon-with-label span {
  font-size: 0.8rem;
  color: var(--text);
  margin-top: 5px;
  font-weight: 500;
}

.telefono-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.contacto-icon img {
  width: 22px;
  height: 22px;
  cursor: pointer;
  transition: transform 0.2s ease;
}

.contacto-icon img:hover {
  transform: scale(1.2);
}

.email-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.email-icon img {
  width: 22px;
  height: 22px;
  cursor: pointer;
  transition: transform 0.2s ease;
  object-fit: contain;
}

.email-icon img:hover {
  transform: scale(1.2);
}

.horario-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-top: 10px;
}

.horario-item {
  background: var(--brand-blue-soft);
  padding: 12px 15px;
  border-radius: 12px;
  display: flex;
  flex-direction: column; /* ✅ vertical: día arriba, hora abajo */
  align-items: center;
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--brand-blue-text);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.08);
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.horario-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.12);
}

.horario-item .dia {
  font-weight: 600;
  margin-bottom: 5px;
}

.horario-item .hora {
  font-weight: 500;
}

.horario-item .hora.cerrado {
  color: #ff4d4f; /* rojo para cerrado */
  font-style: italic;
}

/*Evio a domicilio */

.envio-section {
  background: var(--surface);
  border-radius: 15px;
  padding: 20px;
  margin: 15px 20px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.08);
}

.zona-list {
  list-style: none;
  padding: 0;
  margin-top: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
}
.zona-item {
  background: var(--brand-blue-soft);
  padding: 6px 12px;
  border-radius: 12px;
  color: var(--brand-blue-text);
  font-weight: 500;
  font-size: 0.9rem;
}
/* (la regla de .back-btn vive arriba, junto al banner: botón fijo de regresar) */

/* Botón ☰ del menú (el panel vive en MenuTienda.vue): arriba a la izquierda, en el extremo opuesto a la campana,
   y fijo para que siga a la mano al bajar por el perfil. Blanco con borde del azul del tema. */
.menu-toggle {
  position: fixed;
  left: 12px;
  top: max(12px, env(safe-area-inset-top));
  z-index: 999;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 2.5px solid var(--color-bg-blue-ligth);
  background: #fff;
  color: #1c1f1a; /* el círculo es blanco en ambos temas: las rayas van oscuras */
  font-size: 1.25rem;
  line-height: 1;
  box-shadow: 0 4px 12px var(--color-shadow);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
}
/* Quien visita ya tiene el botón de regresar en esa esquina: el menú va justo debajo */
.menu-toggle.bajo-volver {
  top: calc(max(12px, env(safe-area-inset-top)) + 52px);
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

/* ===== Aviso de estado de la tienda (dueña/o) ===== */
.aviso-estado {
  margin: 14px 16px 0;
  text-align: left;
  padding: 12px 14px;
  border-radius: 12px;
  border-left: 4px solid;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.9rem;
  line-height: 1.35;
}
.aviso-estado strong {
  font-size: 0.95rem;
}
.aviso-contacto {
  font-size: 0.83rem;
  opacity: 0.9;
}
.aviso-acciones {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 6px;
  position: relative;
  z-index: 1;
}
@media (max-width: 480px) {
  .aviso-acciones {
    flex-direction: column;
  }
  .aviso-acciones button {
    width: 100%;
    padding: 13px 16px;
    font-size: 0.95rem;
  }
}
.aviso-solicitud {
  margin: 6px 0 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.6);
  font-size: 0.85rem;
}
.btn-ya-pague {
  padding: 10px 16px;
  border-radius: 10px;
  border: 2px solid var(--brand-blue-text);
  background: var(--surface);
  color: var(--brand-blue-text);
  font-weight: 700;
  font-size: 0.9rem;
  cursor: pointer;
  font-family: inherit;
}
.btn-pagar-membresia {
  padding: 10px 16px;
  border-radius: 10px;
  border: none;
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
  font-weight: 700;
  font-size: 0.9rem;
  cursor: pointer;
  font-family: inherit;
  box-shadow: 0 4px 12px color-mix(in srgb, var(--color-bg-blue-ligth) 30%, transparent);
}
.btn-pagar-membresia:hover:not(:disabled) {
  filter: brightness(1.08);
}

.aviso-info {
  background: var(--brand-blue-soft);
  border-color: var(--brand-blue-text);
  color: var(--brand-blue-text);
}
.aviso-warning {
  background: #fff4e5;
  border-color: #f59e0b;
  color: #7a4a00;
}
.aviso-error {
  background: #fdecea;
  border-color: #d9534f;
  color: #8a1f1b;
}

/* ===== Banner de pedidos sin atender ===== */
.banner-pendientes {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin: 10px 12px 0;
  padding: 8px 12px;
  border-radius: 12px;
  background: var(--aviso-fondo);
  color: var(--aviso-texto);
  font-weight: 600;
  font-size: 0.9rem;
}
.banner-pendientes__btn {
  min-height: 40px;
  padding: 0 16px;
  border: 1px solid var(--aviso-texto);
  border-radius: 999px;
  background: transparent;
  color: var(--aviso-texto);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

/* ===== Editar tienda ===== */
.aviso-cerrada {
  margin: 8px 0 0;
  padding: 8px 14px;
  border-radius: 12px;
  background: var(--peligro-fondo);
  color: var(--peligro-texto);
  font-weight: 700;
  text-align: center;
}
.btn-editar-tienda {
  margin-top: 8px;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid var(--brand-blue-text);
  background: var(--surface);
  color: var(--brand-blue-text);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}
.btn-editar-tienda:hover {
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
}

/* ===== Favorita ===== */
.compartir-tienda {
  /* El envoltorio ocupa el ancho de la tarjeta y centra el botón dentro */
  display: flex;
  justify-content: center;
  margin-top: 4px;
}
.fav-store-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  min-width: 118px; /* cabe «Siguiendo»: no cambia de ancho al alternar */
  height: 40px;
  border-radius: 999px;
  border: none;
  background: rgba(255, 255, 255, 0.92);
  color: #b5bcc6;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  z-index: 12;
  padding: 0 14px;
  font-size: 1.05rem;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12);
  transition: transform 0.2s, color 0.2s;
}
.fav-store-btn:hover,
.fav-store-btn.active {
  color: #e74c3c;
}
.fav-store-btn:hover {
  transform: none; /* el botón con texto no debe crecer al pasar el cursor */
}
.fav-store-btn .fav-texto {
  font-size: 0.8rem;
  font-weight: 700;
  color: #333;
  white-space: nowrap;
}

/* ===== Productos de la tienda ===== */
.productos-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.productos-head h2 {
  margin-bottom: 0;
}
.link-btn {
  border: none;
  background: transparent;
  color: var(--brand-blue-text);
  font-weight: 600;
  cursor: pointer;
  font-size: 0.9rem;
  padding: 4px 0;
}
.link-btn:hover {
  text-decoration: underline;
}
.productos-desc {
  color: var(--text-muted);
  font-size: 0.9rem;
  margin: 8px 0 0;
}
.productos-empty {
  color: var(--text-muted);
  text-align: center;
  padding: 1rem 0;
  font-size: 0.9rem;
}
.productos-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
  margin-top: 14px;
}
.producto-mini {
  background: var(--surface-2);
  border-radius: 14px;
  overflow: hidden;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.producto-mini:hover {
  transform: translateY(-3px);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.1);
}
.producto-mini-img {
  width: 100%;
  aspect-ratio: 1 / 1;
  object-fit: cover;
  display: block;
  background: var(--surface);
}
.producto-mini-info {
  padding: 8px 10px 4px;
  text-align: left;
}
.producto-mini-nombre {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.producto-mini-precio {
  margin: 2px 0 0;
  color: #e74c3c;
  font-weight: 700;
  font-size: 0.9rem;
}
.producto-mini-acciones {
  padding: 6px 10px 10px;
  margin-top: auto;
}
.mini-add {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 7px 10px;
  border: none;
  border-radius: 10px;
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;
}
.mini-add:hover {
  background: #105a8b;
}
.mini-add:disabled {
  background: #ccc;
  cursor: not-allowed;
}
.mini-contador {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--surface);
  border-radius: 999px;
  padding: 3px;
  border: 1px solid var(--border);
}
.mini-btn {
  width: 30px;
  height: 30px;
  padding: 0;
  border-radius: 50%;
  border: none;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 0.75rem;
}
.mini-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.mini-btn.mas {
  background: #27ae60;
}
.mini-btn.menos {
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
}
.mini-btn.basura {
  background: #e74c3c;
}
.mini-cantidad {
  font-weight: 700;
  color: var(--text);
  min-width: 22px;
  text-align: center;
}
.cart-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: #e74c3c;
  color: #fff;
  font-size: 0.7rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

/* ===== Responsive ===== */
.store-actions {
  flex-wrap: wrap;
}
.store-actions button {
  flex: 1 1 45%;
  min-width: 140px;
}
.info-row {
  flex-wrap: wrap;
  word-break: break-word;
}
@media (min-width: 768px) {
  .horario-grid {
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  }
  .gallery-grid img {
    width: calc(33.333% - 7px);
    height: 140px;
  }
}
@media (max-width: 480px) {
  .store-detail-container {
    padding: 12px 8px 90px;
  }
  .store-banner {
    height: 190px;
  }
  .store-logo {
    width: 100px;
    height: 100px;
  }
  .store-header {
    margin-top: -50px;
  }
  .store-name {
    font-size: 1.4rem;
  }
  .card-section {
    margin: 12px 10px;
    padding: 16px;
  }
}

/* Red social del perfil: con enlace es un <a>, sin enlace un <span> */
.red-enlace-perfil {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  color: inherit;
  text-decoration: none;
}
a.red-enlace-perfil span {
  color: var(--brand-blue-text);
  text-decoration: underline;
}
a.red-enlace-perfil:hover span {
  opacity: 0.8;
}

/* ===== Servicios (perfil profesional) ===== */
.servicios-info { text-align: left; }
.servicios-info h2 { margin: 0 0 8px; }
.servicios-linea { margin: 0 0 8px; display: flex; flex-wrap: wrap; gap: 6px 12px; color: var(--text-muted); font-size: 0.9rem; }
.servicios-linea strong { color: var(--text); }
.servicios-chips { list-style: none; margin: 0 0 8px; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.servicios-chips li { padding: 4px 10px; border-radius: 999px; background: var(--brand-blue-soft); color: var(--brand-blue-text); font-size: 0.8rem; font-weight: 600; }
.servicios-experiencia { margin: 0; color: var(--text); font-size: 0.9rem; line-height: 1.45; white-space: pre-line; }

.servicios-catalogo { text-align: left; }
.servicios-catalogo h2 { margin: 0 0 10px; }
</style>
