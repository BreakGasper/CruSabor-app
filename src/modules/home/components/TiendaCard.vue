<template>
  <article class="tienda-card" @click="$emit('abrir', tienda)">
    <div class="banner">
      <img loading="lazy" decoding="async" :src="imagenOptimizada(tienda.bannerUrl || tienda.logoUrl, 700) || placeholderBanner" :alt="tienda.nombreTienda" @error="onImgError" />
      <span
        v-if="abierta !== undefined"
        class="insignia"
        :class="abierta ? 'abierta' : 'cerrada'"
        :data-testid="abierta ? 'insignia-abierta' : 'insignia-cerrada'"
      >{{ abierta ? 'Abierta' : 'Cerrada' }}<template v-if="!abierta && apertura"> · {{ apertura }}</template></span>
      <img v-if="tienda.logoUrl" class="logo" decoding="async" :src="imagenOptimizada(tienda.logoUrl, 160)" alt="" @error="onLogoError" />
    </div>

    <div class="cuerpo">
      <div class="fila-nombre">
        <h3 class="nombre" :title="tienda.nombreTienda">{{ tienda.nombreTienda }}</h3>
        <button
          type="button"
          class="corazon"
          :class="{ activo: esFavorita(tienda.tiendaId) }"
          :title="esFavorita(tienda.tiendaId) ? 'Dejar de seguir' : 'Seguir tienda'"
          :aria-pressed="esFavorita(tienda.tiendaId)"
          :aria-label="`Seguir tienda ${tienda.nombreTienda}`"
          data-testid="seguir-tienda"
          @click.stop="toggle(tienda)"
        >
          <FontAwesomeIcon :icon="esFavorita(tienda.tiendaId) ? ['fas', 'heart'] : ['far', 'heart']" />
          <span class="corazon-texto">{{ esFavorita(tienda.tiendaId) ? 'Siguiendo' : 'Seguir' }}</span>
        </button>
      </div>
      <p v-if="tienda.categoria" class="categoria">{{ tienda.categoria }}</p>
      <p v-if="ofreceServicios(tienda)" class="etiqueta-servicios" data-testid="etiqueta-servicios">
        {{ vendeProductos(tienda) ? '🧩 Productos y servicios' : '💈 Servicios' }}
      </p>
      <!-- Solo lectura: se califica desde el perfil de la tienda -->
      <StarRating size="sm" :promedio="resumenDe(tienda.tiendaId).promedio" :total="resumenDe(tienda.tiendaId).total" />

      <div v-if="detalle" class="extras">
        <span class="ubicacion" :title="`${tienda.colonia}, ${tienda.municipio}`">
          📍 {{ [tienda.colonia, tienda.municipio].filter(Boolean).join(', ') || 'Sin ubicación' }}
        </span>
        <span v-if="tienda.envioDomicilio" class="tag envio">🚚 Envío a domicilio</span>
        <span v-if="tienda.incluyeWhatsapp" class="tag wa">WhatsApp</span>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { imagenOptimizada } from "@/utils/imagenOptimizada";
import { vendeProductos, ofreceServicios } from '@/modules/servicios/negocio';
/**
 * Tarjeta de tienda: banner a todo lo ancho con el logo encima, nombre en negritas con el
 * corazón de favoritos a la derecha, categoría y estrellas solo de lectura. Se usa en la
 * portada (carrusel horizontal) y en la lista completa de tiendas (vertical, con `detalle`).
 */
import { FontAwesomeIcon } from '@/plugins/fontawesome';
import StarRating from '@/components/StarRating.vue';
import type { Tienda } from '@/composables/useTiendas';
import { useTiendasFavoritas } from '@/db/composables/useTiendasFavoritas';
import { useCalificaciones } from '@/composables/useCalificaciones';
import { useHorarioTiendas } from '@/composables/useHorarioTienda';
import { useRelojMinuto } from '@/composables/useRelojMinuto';
import { tiendaCerrada } from '@/composables/modoTienda';
import placeholderBanner from '@/assets/icons/default_articulo.png';

const props = withDefaults(defineProps<{ tienda: Tienda; detalle?: boolean }>(), { detalle: false });
defineEmits<{ (e: 'abrir', tienda: Tienda): void }>();

const { esFavorita, toggle } = useTiendasFavoritas();
const { estaAbierta, aperturaDe } = useHorarioTiendas();
const ahora = useRelojMinuto(); // un reloj compartido: la insignia se actualiza sola al abrir o cerrar la tienda
// Cerrada o apagada por su dueña o dueño: se marca como cerrada sin importar el horario
const abierta = computed(() => (tiendaCerrada(props.tienda) ? false : estaAbierta(props.tienda.tiendaId, new Date(ahora.value))));
const apertura = computed(() => (abierta.value === false && !tiendaCerrada(props.tienda) ? aperturaDe(props.tienda.tiendaId, new Date(ahora.value)) : null));
const { resumenDe } = useCalificaciones('tiendas');

function onImgError(e: Event) {
  (e.target as HTMLImageElement).src = placeholderBanner;
}
function onLogoError(e: Event) {
  (e.target as HTMLImageElement).style.display = 'none';
}
</script>

<style scoped>
.tienda-card {
  width: 100%;
  background: var(--surface);
  border-radius: 16px;
  box-shadow: 0 3px 10px var(--color-shadow);
  overflow: hidden;
  cursor: pointer;
  text-align: left;
  transition: transform 0.15s, box-shadow 0.15s;
}
.tienda-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px var(--color-shadow);
}
.banner {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 7;
  min-height: 110px;
  max-height: 260px;
  background: var(--surface-2);
}
.banner > img:first-child {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.insignia {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 2;
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 1.3;
  padding: 2px 8px;
  border-radius: 999px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
  pointer-events: none;
  white-space: nowrap;
  max-width: calc(100% - 16px);
  overflow: hidden;
  text-overflow: ellipsis;
  box-sizing: border-box;
}
.insignia.abierta {
  background: var(--ok-fondo);
  color: var(--ok-texto);
}
.insignia.cerrada {
  background: var(--peligro-fondo);
  color: var(--peligro-texto);
}
.logo {
  position: absolute;
  left: 12px;
  bottom: -18px;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid var(--surface);
  background: var(--surface);
}
.cuerpo {
  padding: 22px 14px 12px;
}
.fila-nombre {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.nombre {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.corazon {
  flex: 0 0 auto;
  min-width: 104px; /* cabe «Siguiendo»: no cambia de ancho al alternar */
  height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  cursor: pointer;
}
.corazon-texto {
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
  color: var(--text);
}
.corazon.activo {
  color: #e74c3c;
}
.categoria {
  margin: 2px 0 6px;
  font-size: 0.75rem;
  color: var(--text-muted);
}
.extras {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  font-size: 0.75rem;
  color: var(--text-muted);
}
.ubicacion {
  flex: 1 1 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tag {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 600;
}
.tag.envio {
  background: var(--brand-blue-soft);
  color: var(--brand-blue-text);
}
.tag.wa {
  background: #e8f5e9;
  color: #2e7d32;
}

.etiqueta-servicios {
  margin: 2px 0 0;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--brand-blue-text);
}
</style>
