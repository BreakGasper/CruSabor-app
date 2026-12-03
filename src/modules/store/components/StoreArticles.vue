<template>
  <div class="articulos-list-container">
    <!-- Header -->
    <PageHeader v-if="showHeader" title="Productos" :fallback="`/store/profile/${tiendaId}`" sticky>
        <CampanaTienda v-if="esDuenoTienda" :tienda-id="tiendaId" />
        <button
          v-if="!esDuenoTienda"
          class="icon-btn icon-circle cart-btn"
          title="Mi carrito"
          @click="irAlCarrito"
        >
          <FontAwesomeIcon :icon="['fas', 'shopping-cart']" />
          <span v-if="totalEnCarrito > 0" class="cart-badge">{{
            totalEnCarrito
          }}</span>
        </button>
        <button class="icon-btn icon-circle" @click="toggleFiltros" title="Filtros">
          <img loading="lazy" src="@/assets/icons/filter.png" alt="Filtro" />
        </button>
    </PageHeader>

    <!-- Filtros -->
    <transition name="slide-fade" v-if="showHeader">
      <div v-show="showFiltros" class="filtros">
        <input
          type="text"
          v-model="filtroNombre"
          placeholder="Buscar producto..."
          class="filtro-input"
        />

        <select v-model="filtroCategoria" class="filtro-input">
          <option value="">Todas las categorías</option>
          <option v-for="cat in categorias" :key="cat" :value="cat">
            {{ cat }}
          </option>
        </select>

        <button class="icon-btn" @click="limpiarFiltros">
          <img loading="lazy" src="@/assets/icons/clean.png" alt="Limpiar" />
        </button>

        <!-- ORDEN POR PRECIO -->
        <select v-model="ordenPrecio" class="filtro-input">
          <option value="">Ordenar por precio</option>
          <option value="asc">Menor → Mayor</option>
          <option value="desc">Mayor → Menor</option>
        </select>

        <!-- FILTRO POR STOCK -->
        <select v-model="filtroStock" class="filtro-input">
          <option value="">Stock</option>
          <option value="con">Con stock</option>
          <option value="sin">Sin stock</option>
        </select>
      </div>
    </transition>

    <p v-if="!esDuenoTienda && tiendaSinEnvio" class="aviso-envio">
      🚫 Esta tienda no hace envíos a domicilio: sus productos no se pueden agregar al carrito.
    </p>

    <p v-if="tiendaOculta" class="aviso-envio" data-testid="tienda-apagada">
      🔒 Tienda cerrada por el momento. Visita su perfil para ver sus datos de contacto.
    </p>
    <p v-else-if="!esDuenoTienda && tiendaCerradaDueno" class="aviso-envio">
      🔒 Tienda cerrada por el momento: sus productos no se pueden agregar al carrito.
    </p>

    <!-- Lista de artículos en cards -->
    <div class="cards-grid">
      <div
        v-for="producto in articulosPaginados"
        :key="producto.articuloId"
        class="card"
        :class="{ 'de-baja': producto.baja, pausado: producto.ventaPausada && !producto.baja }"
        @click="irADetalle(producto)"
      >
        <div class="img-container">
          <span v-if="producto.baja" class="estado-tag baja">Dado de baja</span>
          <span v-else-if="producto.ventaPausada" class="estado-tag pausado">⏸ Venta pausada</span>
          <img
             style="border-radius: 5%;"
            loading="lazy"
            :src="imagenUrl(producto.url) || defaultImage"
            :alt="producto.nombre"
            @error="onImageError($event)"
          />

           
          <span
            v-if="sessionUsuarioValidation() && !esDuenoTienda"
            class="heart-icon"
            :class="{ active: estaFavorito(producto.articuloId) }"
            @click.stop="toggleFavoritoLocal(producto, sessionUser.id)"
          >
            <FontAwesomeIcon
              :icon="
                estaFavorito(producto.articuloId)
                  ? ['fas', 'heart']
                  : ['far', 'heart']
              "
            />
          </span>

          <span
            v-if="esDuenoTienda"
            class="heart-icon"
            @click.stop="editarArticulo(producto.articuloId)"
          >
            ✏️
          </span>
        </div>
        <div class="info">
          <h3>{{ producto.nombre }}</h3>

          <p class="stock" :class="estadoStock(producto)">
            {{
              estadoStock(producto) === 'agotado'
                ? 'Sin stock'
                : estadoStock(producto) === 'poco'
                  ? 'Pocas unidades'
                  : estadoStock(producto) === 'disponible'
                    ? `Disponible`
                    : `Disponible: ${obtenerStock(producto)}`
            }}
          </p>

          <p class="subcategoria">{{ producto.categoria || 'General' }}</p>
          <p class="precio">${{ producto.precio }}</p>

          <!-- Acciones de la dueña o dueño: pausar venta / dar de baja -->
          <div v-if="esDuenoTienda" class="acciones-dueno" @click.stop>
            <button
              type="button"
              class="btn-estado"
              :class="{ activo: producto.ventaPausada }"
              :disabled="procesando === producto.articuloId || producto.baja"
              :title="producto.ventaPausada ? 'Reanudar la venta' : 'Pausar la venta hasta resurtir'"
              @click="togglePausa(producto)"
            >
              {{ producto.ventaPausada ? '▶ Reanudar venta' : '⏸ Pausar venta' }}
            </button>
            <button
              type="button"
              class="btn-estado"
              :class="producto.baja ? 'reactivar' : 'baja'"
              :disabled="procesando === producto.articuloId"
              :title="producto.baja ? 'Volver a mostrarlo en el catálogo' : 'Ocultarlo del catálogo'"
              @click="toggleBaja(producto)"
            >
              {{ producto.baja ? '↺ Reactivar' : '⬇ Dar de baja' }}
            </button>
            <button
              type="button"
              class="btn-estado"
              :disabled="procesando === producto.articuloId || producto.baja"
              title="Publica este artículo en tu estado de WhatsApp"
              @click="compartirEstado(producto)"
            >
              📲 Compartir en estado
            </button>
          </div>

          <!-- Agregar al carrito (solo clientes, no el dueño) -->
          <div v-if="!esDuenoTienda" class="acciones" @click.stop>
            <button
              v-if="!(cantidadEnCarrito[producto.articuloId] > 0)"
              class="btn-agregar"
              :disabled="sinStock(producto) || tiendaSinEnvio || ventaPausada(producto) || tiendaCerradaDueno"
              :title="tiendaCerradaDueno ? 'Tienda cerrada por el momento' : ventaPausada(producto) ? 'La tienda pausó la venta por el momento' : tiendaSinEnvio ? 'Esta tienda no envía a domicilio' : ''"
              @click.stop="aumentar(producto)"
            >
              <FontAwesomeIcon :icon="['fas', 'shopping-cart']" />
              {{ tiendaCerradaDueno ? 'Tienda cerrada' : ventaPausada(producto) ? 'Venta pausada' : tiendaSinEnvio ? 'Sin envío' : sinStock(producto) ? 'Sin stock' : 'Agregar' }}
            </button>

            <div v-else class="contador-carrito">
              <button
                class="btn-carrito"
                :class="
                  cantidadEnCarrito[producto.articuloId] > 1
                    ? 'btn-menos'
                    : 'btn-basura'
                "
                @click.stop="disminuir(producto)"
              >
                <FontAwesomeIcon
                  :icon="
                    cantidadEnCarrito[producto.articuloId] > 1
                      ? ['fas', 'minus']
                      : ['fas', 'trash-can']
                  "
                />
              </button>
              <span class="cantidad">{{
                cantidadEnCarrito[producto.articuloId]
              }}</span>
              <button
                class="btn-carrito btn-mas"
                :disabled="
                  stockDe(producto) !== Infinity &&
                  cantidadEnCarrito[producto.articuloId] >= stockDe(producto)
                "
                @click.stop="aumentar(producto)"
              >
                <FontAwesomeIcon :icon="['fas', 'plus']" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <p v-if="articulosFiltrados.length === 0 && !tiendaOculta">No se encontraron productos.</p>

    <!-- Paginación -->
    <div v-if="totalPaginas > 1 && showHeader" class="pagination">
      <button
        class="page-btn"
        :disabled="paginaActual === 1"
        @click="paginaActual--"
      >
        ◀ Anterior
      </button>
      <span class="page-info"
        >Página {{ paginaActual }} de {{ totalPaginas }}</span
      >
      <button
        class="page-btn"
        :disabled="paginaActual === totalPaginas"
        @click="paginaActual++"
      >
        Siguiente ▶
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useArticulos, pausarVentaArticulo, darDeBajaArticulo } from '@/composables/useArticulos';
import PageHeader from '@/components/PageHeader.vue';
import CampanaTienda from '@/modules/store/components/CampanaTienda.vue';
import Swal from 'sweetalert2';
import { compartirEnEstado } from '@/composables/useCompartirEstado';
import userDefaultImage from '@/assets/icons/user_back_profile.png';
import { useRoute, useRouter } from 'vue-router';
import { FIREBASE_STORAGE_BASE_URL, imagenUrl } from '@/constants/firebase_util';
import { useHorizontalCarousel } from '@/modules/home/scripts/useHorizontalCarousel';
import { sessionUser } from '@/utils/sessionUser';
import { sessionUsuarioValidation } from '@/utils/sessionUser';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import type { Producto } from '@/types/Producto';
import { useCarritoRapido } from '@/db/composables/useCarritoRapido';
import { useEstadoTiendas } from '@/composables/useMembresia';
import { useEnvioTienda } from '@/composables/useEnvioTienda';

const { toggleFavoritoLocal, estaFavorito } = useHorizontalCarousel();
const { cantidadEnCarrito, aumentar, disminuir, stockDe, sinStock, ventaPausada } =
  useCarritoRapido();

/* Acciones de la dueña o dueño sobre la disponibilidad de sus artículos */
const procesando = ref<string | null>(null);
async function togglePausa(p: Producto) {
  procesando.value = p.articuloId;
  try {
    await pausarVentaArticulo(p.articuloId, !p.ventaPausada);
    Swal.fire({ toast: true, position: 'bottom', timer: 1600, showConfirmButton: false, icon: 'success', title: p.ventaPausada ? 'Venta reanudada' : 'Venta pausada' });
  } catch (e: any) {
    Swal.fire({ icon: 'error', title: 'No se pudo actualizar', text: e?.message || String(e) });
  } finally {
    procesando.value = null;
  }
}
async function compartirEstado(p: Producto) {
  procesando.value = p.articuloId;
  try {
    await compartirEnEstado(p as any, tiendaLocal);
  } finally {
    procesando.value = null;
  }
}
async function toggleBaja(p: Producto) {
  if (!p.baja) {
    const r = await Swal.fire({
      icon: 'warning',
      title: `¿Dar de baja "${p.nombre}"?`,
      text: 'Dejará de aparecer en el catálogo. Podrás reactivarlo desde aquí cuando quieras.',
      showCancelButton: true,
      confirmButtonText: 'Sí, dar de baja',
      cancelButtonText: 'Volver',
      confirmButtonColor: '#e74c3c',
    });
    if (!r.isConfirmed) return;
  }
  procesando.value = p.articuloId;
  try {
    await darDeBajaArticulo(p.articuloId, !p.baja);
    Swal.fire({ toast: true, position: 'bottom', timer: 1600, showConfirmButton: false, icon: 'success', title: p.baja ? 'Artículo reactivado' : 'Artículo dado de baja' });
  } catch (e: any) {
    Swal.fire({ icon: 'error', title: 'No se pudo actualizar', text: e?.message || String(e) });
  } finally {
    procesando.value = null;
  }
}
const { cerradaPorDueno, apagada } = useEstadoTiendas();
const tiendaCerradaDueno = computed(() => cerradaPorDueno(tiendaId));
const { sinEnvio } = useEnvioTienda();
const tiendaSinEnvio = computed(() => sinEnvio(tiendaId));

const totalEnCarrito = computed(() =>
  Object.values(cantidadEnCarrito).reduce((a, b) => a + b, 0),
);

function irAlCarrito() {
  if (sessionUsuarioValidation()) router.push('/cart');
  else router.push('/login');
}

const route = useRoute();
const router = useRouter();
const tiendaId = route.params.id as string;

const defaultImage = userDefaultImage;
const showHeader = true;
const tiendaLocal = (() => {
  try {
    return JSON.parse(localStorage.getItem('tiendas') || '{}') || {};
  } catch {
    return {};
  }
})();

const esDuenoTienda = computed(() => {
  return tiendaLocal?.id === tiendaId;
});
// Tienda apagada: el visitante no ve ningún artículo (la dueña sí)
const tiendaOculta = computed(() => !esDuenoTienda.value && apagada(tiendaId));
// Filtros
const filtroNombre = ref('');
const filtroCategoria = ref('');
const ordenPrecio = ref(''); // "asc" | "desc"
const filtroStock = ref(''); // "con" | "sin"
const showFiltros = ref(false);
// Paginación
const paginaActual = ref(1);
const itemsPorPagina = 6;

// Favoritos local
//const favoritos = ref<Record<string, boolean>>({});

// Categorías dinámicas
const categorias = ref<string[]>([]);

const { articulos, cargarArticulosPorTienda } = useArticulos();

function getPrecioReal(producto: any) {
  if (!producto.variantes?.length) return producto.precio || 0;

  return Math.min(...producto.variantes.map((v: any) => v.precio || 0));
}
function getStockInfo(producto: any) {
  if (!producto.variantes?.length) {
    return { disponible: producto.stock > 0, total: producto.stock || 0 };
  }

  const total = producto.variantes.reduce(
    (sum: number, v: any) => sum + (v.stock > 0 ? v.stock : 0),
    0,
  );

  return {
    disponible: total > 0,
    total,
  };
}

onMounted(async () => {
  await cargarArticulosPorTienda(tiendaId);

  // Extraer categorías únicas
  const cats = new Set<string>();
  articulosFiltrados.value.forEach((a) => {
    if (a.categoria) cats.add(a.categoria);
  });
  categorias.value = Array.from(cats);
});

// Filtros computados
const articulosFiltrados = computed(() => {
  // useArticulos también carga el catálogo completo; nos quedamos solo con esta tienda
  if (tiendaOculta.value) return [];
  let filtered = articulos.value.filter((a) => a.tiendaId === tiendaId);

  // 🔍 1. FILTRO POR NOMBRE
  if (filtroNombre.value) {
    filtered = filtered.filter((a) =>
      a.nombre?.toLowerCase().includes(filtroNombre.value.toLowerCase()),
    );
  }

  // 📂 2. FILTRO POR CATEGORÍA
  if (filtroCategoria.value) {
    filtered = filtered.filter((a) => a.categoria === filtroCategoria.value);
  }

  // 📦 3. FILTRO POR STOCK (USANDO VARIANTES)
  if (filtroStock.value === 'con') {
    filtered = filtered.filter((a) =>
      a.variantes?.some((v: any) => v.stock === -1 || v.stock > 0),
    );
  }

  if (filtroStock.value === 'sin') {
    filtered = filtered.filter((a) =>
      a.variantes?.every((v: any) => v.stock === 0),
    );
  }

  // 💰 4. ORDEN POR PRECIO (USANDO VARIANTES)
  if (ordenPrecio.value === 'asc') {
    filtered.sort((a, b) => (a.precio || 0) - (b.precio || 0));
  }

  if (ordenPrecio.value === 'desc') {
    filtered.sort((a, b) => (b.precio || 0) - (a.precio || 0));
  }

  return filtered;
});

// Paginación
const totalPaginas = computed(() =>
  Math.ceil(articulosFiltrados.value.length / itemsPorPagina),
);

const articulosPaginados = computed(() => {
  const start = (paginaActual.value - 1) * itemsPorPagina;
  return articulosFiltrados.value.slice(start, start + itemsPorPagina);
});

// Funciones
function toggleFiltros() {
  showFiltros.value = !showFiltros.value;
}

function limpiarFiltros() {
  filtroNombre.value = '';
  filtroCategoria.value = '';
  ordenPrecio.value = '';
  filtroStock.value = '';
  paginaActual.value = 1;
}

function onImageError(event: Event) {
  const target = event.target as HTMLImageElement;
  target.src = defaultImage;
}

function irADetalle(producto: any) {
  router.push({
    path: `/producto/${producto.articuloId}`,
    query: { fromStore: 'true', storeId: tiendaId },
  });
}

function editarArticulo(id: string) {
  router.push(`/store/product/edit/${id}`);
}

const estadoStock = (producto: Producto) => {
  const stock = obtenerStock(producto);

  if (stock === 0) return 'agotado';
  if (stock === Infinity) return 'disponible';
  if (stock <= 5) return 'poco';
  return 'normal';
};

const obtenerStock = (producto: Producto) => {
  const variante = producto.variantes?.[0];

  if (!variante) return 0;

  if (variante.stock === -1) return Infinity; // ilimitado
  return variante.stock ?? 0;
};
</script>

<style scoped>
.articulos-list-container {
  width: 90%;
  max-width: 700px;
  margin: 0 auto;
  padding-bottom: 2rem;
  font-family: Arial, sans-serif;
}

/* Header */
.header-bar {
  position: sticky;
  top: 0;
  left: 0;
  width: 100%;
  background: var(--color-bg-blue-dark);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.25rem 0.75rem;
  z-index: 100;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
  margin-bottom: 10px;
  border-radius: 10px;
}
.back-button {
  width: 26px;
  height: 26px;
}
.header-title {
  color: white;
  font-weight: bold;
  font-size: 0.95rem;
}
.header-icons {
  display: flex;
  gap: 8px;
}
.icon-btn {
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 2px;
}
.icon-btn img {
  width: 22px;
  height: 22px;
}
.icon-circle {
  width: 36px;
  height: 36px;

  background: var(--color-bg-blue-dark);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
  cursor: pointer;
  border: white 2px solid;
  padding: 6px;
}

/* Filtros */
.filtros {
  display: flex;
  gap: 8px;
  margin-bottom: 15px;
  flex-wrap: wrap;
  padding: 8px;
  background: var(--surface-2);
  border-radius: 10px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}
.filtro-input {
  flex: 1;
  min-width: 120px;
  padding: 6px 10px;
  font-size: 12px;
  border: 1px solid var(--border);
  border-radius: 6px;
}

/* Transición filtros */
.slide-fade-enter-active,
.slide-fade-leave-active {
  transition: all 0.3s ease;
}
.slide-fade-enter-from,
.slide-fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

/* Grid de cards */
.cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 10px;
}

/* Card de producto */
.card {
  width: 100%;
  max-width: 340px;
  margin: 0 auto;
  overflow: hidden;
  border-radius: 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
  box-sizing: border-box;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
  background: var(--surface);
  cursor: pointer;
}
.card:hover {
  transform: translateY(-4px);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.1);
}

.img-container {
  position: relative;
}
.card img {
  width: 100%;
  height: 140px;
  object-fit: cover;
  display: block;
}

/* Corazón */
.heart-icon {
  position: absolute;
  top: 8px;
  right: 8px;
  font-size: 1.1rem;
  color: #bbb;
  background: var(--surface);
  border-radius: 50%;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 5;
  transition: color 0.2s ease;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
}
.heart-icon.active {
  color: red;
}
.heart-icon:hover {
  color: #e63946;
}

.info {
  padding: 0.75rem;
  text-align: center;
}
.info h3 {
  font-size: 1rem;
  font-weight: 500;
  margin-bottom: 0.2rem;
  color: var(--text);
}
.subcategoria {
  font-size: 0.85rem;
  color: var(--text-muted);
  margin-bottom: 0.5rem;
}
.precio {
  color: #e74c3c;
  font-weight: bold;
  font-size: 0.95rem;
}

/* Paginación */
.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  margin-top: 1rem;
  gap: 12px;
}
.page-btn {
  padding: 6px 12px;
  border-radius: 6px;
  border: none;
  background: var(--color-bg-blue-dark);
  color: white;
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: 600;
}
.page-btn:disabled {
  background: #ccc;
  cursor: not-allowed;
}
.page-info {
  font-size: 0.9rem;
  font-weight: 500;
}

/* Responsive */
@media (max-width: 480px) {
  .card {
    max-width: 100%;
    width: 100%;
    margin: 0 auto;
  }
  .btn-agregar {
    font-size: 0.78rem;
    padding: 0.45rem 0.4rem;
    gap: 4px;
  }

  .card img {
    height: 120px;
  }

  .info {
    padding: 0.5rem;
  }

  .info h3 {
    font-size: 0.95rem;
  }

  .subcategoria {
    font-size: 0.8rem;
  }

  .precio {
    font-size: 0.9rem;
  }
}
.stock {
  font-size: 0.8rem;
  margin-top: 0.3rem;
  font-weight: 500;
}

/* Estado del artículo (dueña o dueño) */
.card.de-baja .img-container img,
.card.pausado .img-container img {
  filter: grayscale(0.7);
  opacity: 0.7;
}
.estado-tag {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 2;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
}
.estado-tag.baja {
  background: #fdecea;
  color: #c0392b;
}
.estado-tag.pausado {
  background: #e0e7ff;
  color: #3730a3;
}
.acciones-dueno {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.btn-estado {
  flex: 1 1 auto;
  padding: 6px 8px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-2);
  color: var(--text);
  font-size: 0.75rem;
  cursor: pointer;
}
.btn-estado.activo {
  background: #e0e7ff;
  color: #3730a3;
  border-color: #c7d2fe;
}
.btn-estado.baja {
  color: #c0392b;
}
.btn-estado.reactivar {
  background: #ecfdf5;
  color: #047857;
  border-color: #a7f3d0;
}
.btn-estado:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.agotado {
  color: #e74c3c;
}

.poco {
  color: #f39c12;
}

.disponible {
  color: #2ecc71;
}

.normal {
  color: var(--brand-blue-text);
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

/* Carrito en header */
.cart-btn {
  position: relative;
  color: white;
  font-size: 0.95rem;
}
.cart-badge {
  position: absolute;
  top: -6px;
  right: -6px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: #e74c3c;
  color: white;
  font-size: 0.7rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

/* Agregar al carrito en cada card */
.acciones {
  margin-top: 0.6rem;
  display: flex;
  justify-content: center;
}
.btn-agregar {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0.5rem 0.75rem;
  border: none;
  border-radius: 10px;
  background: var(--color-bg-blue-dark);
  color: white;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;
}
.btn-agregar:hover {
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
}
.btn-agregar:disabled {
  background: #ccc;
  cursor: not-allowed;
}
.contador-carrito {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  background: var(--surface-2);
  border-radius: 999px;
  padding: 3px;
}
.btn-carrito {
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 50%;
  border: none;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 0.8rem;
}
.btn-carrito:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn-mas {
  background: #27ae60;
}
.btn-menos {
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
}
.btn-basura {
  background: #e74c3c;
}
.cantidad {
  font-weight: 700;
  color: var(--text);
  min-width: 24px;
  text-align: center;
}
</style>
