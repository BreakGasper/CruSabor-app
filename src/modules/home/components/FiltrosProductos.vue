<template>
  <div ref="raiz" class="filtros" data-testid="filtros-productos" @keydown.esc="cerrar">
    <div class="fila">
      <div class="chips" role="group" aria-label="Filtrar productos">
        <button
          type="button"
          class="chip"
          :class="{ activo: modelValue.categoriaId !== null }"
          data-testid="chip-categoria"
          aria-haspopup="listbox"
          :aria-expanded="abierto === 'categoria'"
          @click="alternar('categoria')"
        >
          {{ etiquetaCategoria }} <span class="flecha" aria-hidden="true">▾</span>
        </button>
        <button
          type="button"
          class="chip"
          :class="{ activo: modelValue.precio !== 'todos' }"
          data-testid="chip-precio"
          aria-haspopup="listbox"
          :aria-expanded="abierto === 'precio'"
          @click="alternar('precio')"
        >
          {{ etiquetaPrecio }} <span class="flecha" aria-hidden="true">▾</span>
        </button>
        <button
          type="button"
          class="chip"
          :class="{ activo: modelValue.abiertaAhora }"
          data-testid="chip-abierta"
          :aria-pressed="modelValue.abiertaAhora"
          @click="cambiar({ abiertaAhora: !modelValue.abiertaAhora })"
        >
          Abierta ahora
        </button>
        <button
          type="button"
          class="chip"
          :class="{ activo: modelValue.conEnvio }"
          data-testid="chip-envio"
          :aria-pressed="modelValue.conEnvio"
          @click="cambiar({ conEnvio: !modelValue.conEnvio })"
        >
          Con envío
        </button>
        <button v-if="hay" type="button" class="chip limpiar" data-testid="chip-limpiar" @click="limpiar">
          Limpiar
        </button>
      </div>
      <span class="total" aria-live="polite">{{ total }} {{ total === 1 ? 'producto' : 'productos' }}</span>
    </div>

    <ul v-if="abierto === 'categoria'" class="menu" role="listbox" aria-label="Categoría">
      <li>
        <button
          type="button"
          class="opcion"
          :class="{ elegida: modelValue.categoriaId === null }"
          role="option"
          :aria-selected="modelValue.categoriaId === null"
          data-testid="opcion-categoria-todas"
          @click="elegirCategoria(null)"
        >
          Todas
        </button>
      </li>
      <li v-for="c in categorias" :key="c.id">
        <button
          type="button"
          class="opcion"
          :class="{ elegida: modelValue.categoriaId === c.id }"
          role="option"
          :aria-selected="modelValue.categoriaId === c.id"
          :data-testid="`opcion-categoria-${c.id}`"
          @click="elegirCategoria(c.id)"
        >
          {{ c.nombre }}
        </button>
      </li>
    </ul>

    <ul v-if="abierto === 'precio'" class="menu" role="listbox" aria-label="Precio">
      <li>
        <button
          type="button"
          class="opcion"
          :class="{ elegida: modelValue.precio === 'todos' }"
          role="option"
          :aria-selected="modelValue.precio === 'todos'"
          data-testid="opcion-precio-todos"
          @click="elegirPrecio('todos')"
        >
          Cualquiera
        </button>
      </li>
      <li v-for="r in RANGOS_PRECIO" :key="r.valor">
        <button
          type="button"
          class="opcion"
          :class="{ elegida: modelValue.precio === r.valor }"
          role="option"
          :aria-selected="modelValue.precio === r.valor"
          :data-testid="`opcion-precio-${r.valor}`"
          @click="elegirPrecio(r.valor)"
        >
          {{ r.etiqueta }}
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * Chips de filtro de la lista "Productos": categoría, precio, abierta ahora y con envío.
 * No filtra nada por sí mismo: emite el nuevo modelo y quien lo usa aplica `aplicarFiltros`.
 */
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import {
  FILTROS_VACIOS,
  RANGOS_PRECIO,
  hayFiltros,
  type FiltrosProductos,
  type RangoPrecio,
} from '@/utils/filtrosProductos';

const props = defineProps<{
  modelValue: FiltrosProductos;
  categorias: { id: string; nombre: string }[];
  total: number;
}>();
const emit = defineEmits<{ (e: 'update:modelValue', v: FiltrosProductos): void }>();

const abierto = ref<'categoria' | 'precio' | null>(null);
const raiz = ref<HTMLElement | null>(null);

const hay = computed(() => hayFiltros(props.modelValue));
const etiquetaCategoria = computed(() => {
  const c = props.categorias.find((x) => x.id === props.modelValue.categoriaId);
  return c ? `Categoría: ${c.nombre}` : 'Categoría';
});
const etiquetaPrecio = computed(() => {
  const r = RANGOS_PRECIO.find((x) => x.valor === props.modelValue.precio);
  return r ? `Precio: ${r.etiqueta}` : 'Precio';
});

function cambiar(parcial: Partial<FiltrosProductos>) {
  emit('update:modelValue', { ...props.modelValue, ...parcial });
}
function alternar(menu: 'categoria' | 'precio') {
  abierto.value = abierto.value === menu ? null : menu;
}
function cerrar() {
  abierto.value = null;
}
function elegirCategoria(id: string | null) {
  cambiar({ categoriaId: id });
  cerrar();
}
function elegirPrecio(valor: RangoPrecio) {
  cambiar({ precio: valor });
  cerrar();
}
function limpiar() {
  cerrar();
  emit('update:modelValue', { ...FILTROS_VACIOS });
}

function fuera(e: Event) {
  if (abierto.value && raiz.value && !raiz.value.contains(e.target as Node)) cerrar();
}
function teclado(e: KeyboardEvent) {
  if (e.key === 'Escape') cerrar();
}
onMounted(() => {
  document.addEventListener('click', fuera);
  document.addEventListener('keydown', teclado);
});
onBeforeUnmount(() => {
  document.removeEventListener('click', fuera);
  document.removeEventListener('keydown', teclado);
});
</script>

<style scoped>
.filtros {
  position: relative;
  z-index: 5; /* sobre las tarjetas, bajo la barra superior (100) y el menú ☰ */
  margin-bottom: 0.75rem;
}
.fila {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.chips {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.chips::-webkit-scrollbar {
  display: none;
}
.chip {
  flex: 0 0 auto;
  min-height: 40px;
  padding: 0 0.9rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}
.chip.activo {
  background: var(--brand-blue-soft);
  color: var(--brand-blue-text);
  border-color: var(--brand-blue-text);
}
.chip.limpiar {
  background: var(--surface-2);
}
.flecha {
  font-size: 0.7em;
}
.total {
  flex: 0 0 auto;
  font-size: 0.8rem;
  color: var(--text);
  opacity: 0.7;
  white-space: nowrap;
}
.menu {
  position: absolute;
  top: calc(100% - 0.5rem);
  left: 0;
  min-width: 220px;
  max-width: 100%;
  max-height: 50vh;
  overflow-y: auto;
  margin: 0;
  padding: 0.35rem;
  list-style: none;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  box-shadow: 0 8px 24px var(--color-shadow);
}
.opcion {
  display: block;
  width: 100%;
  min-height: 40px;
  padding: 0 0.75rem;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: 0.9rem;
  text-align: left;
  cursor: pointer;
}
.opcion:hover {
  background: var(--surface-2);
}
.opcion.elegida {
  background: var(--brand-blue-soft);
  color: var(--brand-blue-text);
  font-weight: 700;
}
</style>
