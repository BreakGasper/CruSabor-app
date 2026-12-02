<template>
  <div class="card" @click="irADetalle">
    <div class="img-container">
      <img
        loading="lazy"
        decoding="async"
        :src="imagenOptimizada(FIREBASE_STORAGE_BASE_URL + imagenUrl(producto.url), 500) || defaultImg"
        :alt="producto.nombre"
        @error="onImgError"
      />
      <!-- Insignias sobre la foto (máx. 2, por prioridad) -->
      <div v-if="insignias.length" class="insignias">
        <span
          v-for="i in insignias"
          :key="i.id"
          class="insignia"
          :class="i.id"
          :data-testid="`insignia-${i.id}`"
          :title="i.titulo"
        >{{ i.texto }}</span>
      </div>
      <!-- ❤️ Favorito real (solo con sesión) -->
      <button
        v-if="sessionUsuarioValidation()"
        class="heart-icon"
        :class="{ active: estaFavorito(producto.articuloId) }"
        :title="estaFavorito(producto.articuloId) ? 'Quitar de favoritos' : 'Agregar a favoritos'"
        @click.stop="toggleFavoritoLocal(producto, sessionUser.id)"
      >
        <FontAwesomeIcon :icon="estaFavorito(producto.articuloId) ? ['fas', 'heart'] : ['far', 'heart']" />
      </button>
    </div>

    <div class="info">
      <h3 :title="producto.nombre">{{ producto.nombre }}</h3>
      <!-- Categoría y tienda, igual que en /productos: en un marketplace importa
           tanto qué es como quién lo vende -->
      <p class="meta">
        <span>{{ producto.categoria || "General" }}</span>
        <span v-if="producto.tiendaNombre" class="tienda">· {{ producto.tiendaNombre }}</span>
      </p>
      <StarRating
        size="sm"
        editable
        :promedio="resumenDe(producto.articuloId).promedio"
        :total="resumenDe(producto.articuloId).total"
        :mi-voto="miVoto(producto.articuloId)"
        @rate="(n) => calificarProducto(n)"
      />
      <div class="fila-precio">
        <span class="precio" :class="{ 'con-promo': promoDeArticulo(producto.articuloId) }">
          ${{ precioDe(producto).toFixed(2) }}
        </span>
        <!-- Con promoción vigente se cobra el precio con descuento y el normal va tachado -->
        <span v-if="promoDeArticulo(producto.articuloId)" class="antes">
          ${{ Number(producto.precio).toFixed(2) }}
        </span>
        <span v-if="ventaPausada(producto)" class="tag agotado" title="La tienda pausó la venta por el momento">Venta pausada</span>
        <span v-else-if="sinStock(producto)" class="tag agotado">Agotado</span>
        <span v-else-if="sinEnvioTienda(producto)" class="tag sin-envio">Sin envío</span>
      </div>

      <!-- 🛒 Carrito: mismo control que la lista de productos -->
      <div class="acciones" @click.stop>
        <button
          v-if="!(cantidadEnCarrito[producto.articuloId] > 0)"
          class="btn-agregar"
          :disabled="sinStock(producto) || sinEnvioTienda(producto) || ventaPausada(producto) || tiendaCerradaManual(producto)"
          @click.stop="aumentar(producto)"
        >
          <FontAwesomeIcon :icon="['fas', 'shopping-cart']" />
          {{ tiendaCerradaManual(producto) ? "Tienda cerrada" : ventaPausada(producto) ? "Pausado" : sinEnvioTienda(producto) ? "Sin envío" : sinStock(producto) ? "Sin stock" : "Agregar" }}
        </button>
        <div v-else class="contador">
          <button
            class="btn-c menos"
            :class="{ basura: cantidadEnCarrito[producto.articuloId] === 1 }"
            :title="cantidadEnCarrito[producto.articuloId] > 1 ? 'Quitar uno' : 'Quitar del carrito'"
            @click.stop="disminuir(producto)"
          >
            <FontAwesomeIcon :icon="cantidadEnCarrito[producto.articuloId] > 1 ? ['fas', 'minus'] : ['fas', 'trash-can']" />
          </button>
          <span class="cantidad">{{ cantidadEnCarrito[producto.articuloId] }}</span>
          <button
            class="btn-c mas"
            :disabled="stockDe(producto) !== Infinity && cantidadEnCarrito[producto.articuloId] >= stockDe(producto)"
            title="Agregar uno"
            @click.stop="aumentar(producto)"
          >
            <FontAwesomeIcon :icon="['fas', 'plus']" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRelojMinuto } from "@/composables/useRelojMinuto";
import { useRouter } from "vue-router";
import { resumenStock, fechaArticulo } from "@/composables/useArticulos";
import { useHorarioTiendas } from "@/composables/useHorarioTienda";
import { FontAwesomeIcon } from "@fortawesome/vue-fontawesome";
import { FIREBASE_STORAGE_BASE_URL, imagenUrl } from "@/constants/firebase_util";
import { imagenOptimizada } from "@/utils/imagenOptimizada";
import defaultImg from "@/assets/icons/default_articulo.png";
import { useCarritoRapido } from "@/db/composables/useCarritoRapido";
import { useHorizontalCarousel } from "@/modules/home/scripts/useHorizontalCarousel";
import { sessionUser, sessionUsuarioValidation } from "@/utils/sessionUser";
import type { Producto } from "@/types/Producto";
import StarRating from "@/components/StarRating.vue";
import { useCalificaciones } from "@/composables/useCalificaciones";
import { usePromociones } from "@/composables/usePromociones";

const router = useRouter();
const props = defineProps<{ producto: Producto; sigueTienda?: boolean }>();

const DIAS_NUEVO = 7;
const ahora = useRelojMinuto(); // un solo reloj compartido por todas las tarjetas
const { estaCerrada, aperturaDe } = useHorarioTiendas();

/** Hasta 2 insignias, en orden de prioridad: Cerrada > Por agotarse > Bajo pedido > Nuevo > Sigues esta tienda. */
const insignias = computed(() => {
  const p = props.producto;
  const lista: Array<{ id: string; texto: string; titulo: string }> = [];
  if (estaCerrada(p.tiendaId, new Date(ahora.value))) {
    lista.push({ id: "cerrada", texto: "Cerrada", titulo: aperturaDe(p.tiendaId, new Date(ahora.value)) || "Tienda cerrada por ahora" });
  }
  if (!ventaPausada(p) && resumenStock(p).estado === "bajo") {
    lista.push({ id: "por-agotarse", texto: "Por agotarse", titulo: "Quedan pocas piezas" });
  }
  if (esPorPedido(p)) {
    lista.push({ id: "bajo-pedido", texto: "Bajo pedido", titulo: "La tienda lo elabora cuando lo pides" });
  }
  const f = fechaArticulo(p);
  if (f > 0 && f <= ahora.value && ahora.value - f <= DIAS_NUEVO * 86_400_000) {
    lista.push({ id: "nuevo", texto: "Nuevo", titulo: "Publicado esta semana" });
  }
  if (props.sigueTienda) {
    lista.push({ id: "sigues-tienda", texto: "Sigues esta tienda", titulo: "Es una tienda que sigues" });
  }
  return lista.slice(0, 2);
});

const { cantidadEnCarrito, aumentar, disminuir, stockDe, sinStock, sinEnvioTienda, esPorPedido, ventaPausada, tiendaCerradaManual } = useCarritoRapido();
const { toggleFavoritoLocal, estaFavorito } = useHorizontalCarousel();
const { resumenDe, miVoto, calificar } = useCalificaciones("articulos");
const { promoDeArticulo, precioDe } = usePromociones();

async function calificarProducto(estrellas: number) {
  if (!(await calificar(props.producto.articuloId, estrellas))) router.push("/login");
}

function irADetalle() {
  router.push(`/producto/${props.producto.articuloId}`);
}
function onImgError(e: Event) {
  (e.target as HTMLImageElement).src = defaultImg;
}
</script>

<style scoped>
.card {
  width: 100%;
  max-width: 340px;
  margin: 0 auto;
  overflow: hidden;
  border-radius: 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
  box-sizing: border-box;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  background: var(--surface);
  cursor: pointer;
  display: flex;
  flex-direction: column;
}
.card:hover {
  transform: translateY(-4px);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.1);
}

.img-container {
  position: relative;
  padding: 8px 8px 0; /* la foto queda separada del borde para que se vean sus cuatro esquinas redondeadas */
}
.card img {
  width: 100%;
  height: 160px;
  object-fit: cover;
  display: block;
  border-radius: 12px;
  background: var(--surface-2);
}

/* Insignias sobre la foto: arriba a la izquierda, sin tocar el corazón de la derecha */
.insignias {
  position: absolute;
  top: 16px;
  left: 16px;
  max-width: calc(100% - 70px);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  z-index: 4;
}
.insignia {
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 1.3;
  padding: 2px 8px;
  border-radius: 999px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
  white-space: nowrap;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis; /* en columnas angostas no llega a pisar el corazón */
  box-sizing: border-box;
  background: var(--surface-2);
  color: var(--text);
}
.insignia.nuevo {
  background: var(--ok-fondo);
  color: var(--ok-texto);
}
.insignia.por-agotarse {
  background: var(--aviso-fondo);
  color: var(--aviso-texto);
}
.insignia.bajo-pedido {
  background: var(--brand-blue-soft);
  color: var(--brand-blue-text);
}
.insignia.sigues-tienda {
  background: var(--brand-blue-soft);
  color: var(--brand-blue-text);
}
.insignia.cerrada {
  background: var(--peligro-fondo);
  color: var(--peligro-texto);
}

/* ❤️ Corazón */
.heart-icon {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 30px;
  height: 30px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: var(--surface);
  color: var(--text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 5;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.15);
  transition: color 0.2s ease;
}
.heart-icon :deep(svg) {
  width: 0.95em;
  height: 0.95em;
}
.heart-icon.active,
.heart-icon:hover {
  color: #e74c3c;
}

.info {
  flex: 1; /* con el título de una o dos líneas, la tarjeta crece por aquí */
  padding: 0.75rem;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.info h3 {
  font-size: 1rem;
  font-weight: 700;
  margin: 0;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.meta {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.meta .tienda {
  opacity: 0.85;
}
.fila-precio {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap; /* en columna angosta, la etiqueta baja en vez de desbordar */
  gap: 6px;
  margin-top: 2px;
}
.precio {
  color: #e74c3c;
  font-weight: 800;
  font-size: 1rem;
}
/* Con promoción: lo que se paga en verde y el precio de antes tachado en rojo */
.precio.con-promo {
  color: #2e7d4f;
}
.antes {
  font-size: 0.78rem;
  color: #c0392b;
  text-decoration: line-through;
}
.tag {
  font-size: 0.68rem;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
}
.tag.agotado {
  background: #fdecea;
  color: #c0392b;
}
.tag.sin-envio {
  background: #fff4e5;
  color: #8a5a00;
}

/* 🛒 Carrito */
.acciones {
  margin-top: auto; /* pegado abajo: los botones se alinean entre tarjetas */
  padding-top: 0.45rem;
}
.btn-agregar {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0.5rem;
  border: none;
  border-radius: 10px;
  background: var(--color-bg-blue-dark);
  color: #fff;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.btn-agregar :deep(svg) {
  width: 0.95em;
  height: 0.95em;
}
.btn-agregar:hover {
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
}
.btn-agregar:disabled {
  background: #ccc;
  cursor: not-allowed;
}
.contador {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--surface-2);
  border-radius: 999px;
  padding: 3px;
}
.btn-c {
  width: 32px;
  height: 32px;
  padding: 0; /* el button global trae padding y aplasta el icono */
  border-radius: 50%;
  border: none;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 0.8rem;
  flex-shrink: 0;
}
.btn-c :deep(svg) {
  width: 0.9rem;
  height: 0.9rem;
}
.btn-c:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn-c.mas {
  background: #27ae60;
}
.btn-c.menos {
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
}
.btn-c.menos.basura {
  background: #e74c3c;
}
.cantidad {
  font-weight: 700;
  color: var(--text);
  min-width: 24px;
  text-align: center;
}

/* Teléfono: dos tarjetas por renglón (ver el .grid del inicio). La foto manda,
   así que se mide contra el ancho de la columna y no con un alto fijo. */
@media (max-width: 480px) {
  .card {
    max-width: 100%;
    border-radius: 14px;
  }
  .card img {
    height: auto;
    aspect-ratio: 4 / 3;
  }
  .info {
    padding: 0.55rem;
    gap: 2px;
  }
  .info h3 {
    font-size: 0.88rem;
    line-height: 1.25;
    white-space: normal; /* el nombre completo cabe en dos renglones */
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .meta {
    font-size: 0.72rem;
  }
  .precio {
    font-size: 0.95rem;
  }
  .tag {
    font-size: 0.62rem;
    padding: 2px 6px;
  }
  .btn-agregar {
    font-size: 0.76rem;
    padding: 0.42rem 0.3rem;
    border-radius: 9px;
  }
  .btn-c {
    width: 30px;
    height: 30px;
  }
}
</style>
