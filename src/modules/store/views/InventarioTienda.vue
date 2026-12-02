<template>
  <div class="pantalla">
    <PageHeader title="Inventario" :fallback="`/store/profile/${id}`" />

    <main class="contenido" data-testid="inventario-tienda">
      <p v-if="error" class="error" role="alert" data-testid="inventario-error">{{ error }}</p>

      <div v-if="cargando" class="vacio" aria-busy="true" data-testid="inventario-cargando">Cargando inventario…</div>

      <div v-else-if="falloCarga" class="vacio" role="alert" data-testid="inventario-fallo">
        <p>No pudimos cargar tu inventario.</p>
        <button type="button" class="btn-pri" data-testid="reintentar" @click="suscribir">Reintentar</button>
      </div>

      <template v-else>
        <input
          v-model="busqueda"
          type="search"
          class="buscador"
          placeholder="Buscar por nombre"
          aria-label="Buscar artículo por nombre"
          data-testid="buscador"
        />
        <div class="chips" role="group" aria-label="Filtrar inventario">
          <button
            v-for="f in FILTROS"
            :key="f.id"
            type="button"
            class="chip"
            :class="{ activo: filtro === f.id }"
            :aria-pressed="filtro === f.id"
            :data-filtro="f.id"
            @click="filtro = f.id"
          >{{ f.texto }}</button>
        </div>

        <p v-if="!filas.length" class="vacio" data-testid="inventario-vacio">
          {{ todas.length ? 'Ningún artículo coincide con el filtro.' : 'Aún no tienes artículos activos. Agrega uno para controlar su inventario.' }}
        </p>

        <ul v-else class="lista">
          <li v-for="f in filas" :key="f.clave" class="fila" data-testid="fila-inventario">
            <img v-if="f.foto" :src="f.foto" alt="" class="foto" loading="lazy" />
            <div v-else class="foto sin" aria-hidden="true">📦</div>

            <div class="datos">
              <strong class="nombre">{{ f.nombre }}</strong>
              <span v-if="f.detalle" class="detalle">{{ f.detalle }}</span>
              <span class="estado" :class="f.estado.clase" data-testid="estado">{{ f.estado.texto }}</span>
            </div>

            <div class="stock">
              <template v-if="f.controlado">
                <button
                  type="button"
                  class="paso"
                  :aria-label="`Quitar una pieza a ${f.nombre}${f.detalle ? ' ' + f.detalle : ''}`"
                  data-testid="menos"
                  :disabled="f.stock <= 0"
                  @click="ajustar(f, -1)"
                >−</button>
                <input
                  class="cantidad"
                  type="number"
                  inputmode="numeric"
                  min="0"
                  step="1"
                  :value="f.stock"
                  :disabled="guardando[f.clave] > 0"
                  :aria-label="`Piezas disponibles de ${f.nombre}${f.detalle ? ' ' + f.detalle : ''}`"
                  data-testid="cantidad"
                  @keydown.enter.prevent="fijar(f, $event)"
                  @blur="fijar(f, $event)"
                />
                <button
                  type="button"
                  class="paso"
                  :aria-label="`Agregar una pieza a ${f.nombre}${f.detalle ? ' ' + f.detalle : ''}`"
                  data-testid="mas"
                  @click="ajustar(f, 1)"
                >+</button>
              </template>
              <span v-else class="ilimitado" data-testid="sin-stock-numerico">{{ f.porPedido ? 'Sin control' : 'Ilimitado' }}</span>
            </div>

            <label class="pausa">
              <input
                type="checkbox"
                role="switch"
                :checked="f.pausada"
                :disabled="guardandoPausa[f.articuloId]"
                :aria-label="`Pausar venta de ${f.nombre}`"
                data-testid="pausar"
                @change="pausar(f, ($event.target as HTMLInputElement).checked)"
              />
              <span>Pausar venta</span>
            </label>
          </li>
        </ul>
      </template>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import PageHeader from '@/components/PageHeader.vue';
import { db } from '@/firebase';
import { ref as dbRef, onValue } from '@/services/baseDatos';
import {
  UMBRAL_STOCK_BAJO,
  ajustarStockVariante,
  fijarStockVariante,
  pausarVentaArticulo,
} from '@/composables/useArticulos';
import { esDuenoDeTienda } from '@/modules/servicios/sesion';

/** Stock y pausa de venta por variante, en vivo. Solo la dueña o dueño de esta tienda. */
const props = defineProps<{ id: string }>();
const router = useRouter();
const id = computed(() => props.id);

type Estado = { texto: string; clase: 'agotado' | 'bajo' | 'ok' | 'sin' | 'pausada' };
interface Fila {
  clave: string;
  articuloId: string;
  indice: number;
  nombre: string;
  detalle: string;
  foto: string;
  stock: number;
  controlado: boolean;
  porPedido: boolean;
  pausada: boolean;
  estado: Estado;
}

const FILTROS = [
  { id: 'todos', texto: 'Todos' },
  { id: 'bajo', texto: 'Por agotarse' },
  { id: 'agotado', texto: 'Agotados' },
  { id: 'pausado', texto: 'Pausados' },
] as const;
type FiltroId = (typeof FILTROS)[number]['id'];

const articulos = ref<any[]>([]);
const cargando = ref(true);
const falloCarga = ref(false);
const error = ref('');
const busqueda = ref('');
const filtro = ref<FiltroId>('todos');
const guardando = reactive<Record<string, number>>({});
const guardandoPausa = reactive<Record<string, boolean>>({});

let off: (() => void) | null = null;
function soltar() {
  off?.();
  off = null;
}
function suscribir() {
  soltar();
  falloCarga.value = false;
  cargando.value = true;
  articulos.value = [];
  if (!esDuenoDeTienda(id.value)) {
    router.replace('/store/profile');
    return;
  }
  off = onValue(
    dbRef(db, 'articulos'),
    (snap) => {
      const data = snap.val() || {};
      articulos.value = Object.keys(data)
        .filter((k) => data[k]?.tiendaId === id.value && data[k]?.baja !== true)
        .map((k) => ({ ...data[k], articuloId: k }));
      cargando.value = false;
    },
    () => {
      soltar();
      cargando.value = false;
      falloCarga.value = true;
    },
  ) as unknown as () => void;
}
suscribir();
watch(id, suscribir);
onBeforeUnmount(soltar);

function estadoDe(pausada: boolean, controlado: boolean, stock: number): Estado {
  if (pausada) return { texto: 'Venta pausada', clase: 'pausada' };
  if (!controlado) return { texto: 'Sin control', clase: 'sin' };
  if (stock <= 0) return { texto: 'Agotado', clase: 'agotado' };
  if (stock <= UMBRAL_STOCK_BAJO) return { texto: 'Por agotarse', clase: 'bajo' };
  return { texto: 'Ok', clase: 'ok' };
}

const todas = computed<Fila[]>(() => {
  const filas: Fila[] = [];
  for (const a of articulos.value) {
    const origen: any = a.variantes || {};
    // Con huecos Firebase devuelve un objeto: el índice real es la CLAVE, no la posición
    const entradas: [number, any][] = (Array.isArray(origen) ? origen.map((v, i) => [i, v]) : Object.entries(origen).map(([k, v]) => [Number(k), v]))
      .filter(([i, v]: any) => Number.isInteger(i) && i >= 0 && v && typeof v === 'object') as [number, any][];
    if (!entradas.length) continue; // sin variantes: no hay stock que controlar
    const lista = entradas.map(([, v]) => v);
    const pausada = a.ventaPausada === true;
    const porPedido = a.porPedido === true;
    entradas.forEach(([indice, v]) => {
      const n = Number(v?.stock);
      const controlado = !porPedido && Number.isFinite(n) && n !== -1 && v?.stock !== undefined && v?.stock !== null;
      const detalle = [
        [v?.color, v?.tamano, v?.material, v?.marca].filter(Boolean).join(' · ') || (lista.length > 1 ? v?.detalle || '' : ''),
        v?.sku ? `SKU ${v.sku}` : '',
      ].filter(Boolean).join(' · ');
      filas.push({
        clave: `${a.articuloId}:${indice}`,
        articuloId: a.articuloId,
        indice,
        nombre: a.nombre || 'Artículo',
        detalle,
        foto: v?.url || a.url || '',
        stock: controlado ? Math.max(0, n) : -1,
        controlado,
        porPedido,
        pausada,
        estado: estadoDe(pausada, controlado, n),
      });
    });
  }
  return filas;
});

const filas = computed(() => {
  const q = busqueda.value.trim().toLowerCase();
  return todas.value.filter((f) => {
    if (q && !f.nombre.toLowerCase().includes(q)) return false;
    if (filtro.value === 'pausado') return f.pausada;
    if (filtro.value === 'bajo') return f.controlado && f.stock > 0 && f.stock <= UMBRAL_STOCK_BAJO;
    if (filtro.value === 'agotado') return f.controlado && f.stock <= 0;
    return true;
  });
});

/* ---------- Escritura: cada toque es una transacción; en cola por variante para no perder ninguno ---------- */
const colas = new Map<string, Promise<unknown>>();
function encolar(f: Fila, tarea: () => Promise<unknown>) {
  guardando[f.clave] = (guardando[f.clave] || 0) + 1;
  const previa = colas.get(f.clave) ?? Promise.resolve();
  const p = previa
    .then(tarea)
    .then(() => {
      error.value = '';
    })
    .catch((e: any) => {
      error.value = `No se pudo guardar "${f.nombre}": ${e?.message || 'intenta de nuevo'}`;
    })
    .finally(() => {
      guardando[f.clave]--;
      if (colas.get(f.clave) === p) colas.delete(f.clave);
    });
  colas.set(f.clave, p);
  return p;
}

function ajustar(f: Fila, delta: number) {
  if (!f.controlado || !esDuenoDeTienda(id.value)) return;
  return encolar(f, () => ajustarStockVariante(f.articuloId, f.indice, delta, id.value));
}

function fijar(f: Fila, ev: Event) {
  const el = ev.target as HTMLInputElement;
  const texto = el.value;
  if (texto.trim() === String(f.stock) || el.disabled) return; // sin cambios (evita doble guardado Enter + blur)
  if (!esDuenoDeTienda(id.value)) return;
  return encolar(f, async () => {
    try {
      await fijarStockVariante(f.articuloId, f.indice, texto, id.value);
    } catch (e) {
      el.value = String(f.stock); // vuelve al valor real
      throw e;
    }
  });
}

async function pausar(f: Fila, valor: boolean) {
  if (!esDuenoDeTienda(id.value)) return;
  if (!articulos.value.some((a) => a.articuloId === f.articuloId)) return; // solo artículos de esta tienda
  guardandoPausa[f.articuloId] = true;
  try {
    await pausarVentaArticulo(f.articuloId, valor);
    error.value = '';
  } catch (e: any) {
    error.value = `No se pudo cambiar la pausa de "${f.nombre}": ${e?.message || 'intenta de nuevo'}`;
  } finally {
    guardandoPausa[f.articuloId] = false;
  }
}
</script>

<style scoped>
.pantalla { min-height: 100vh; background: var(--bg-page); }
.contenido { max-width: 760px; margin: 0 auto; padding: 14px 16px 40px; text-align: left; color: var(--text); display: flex; flex-direction: column; gap: 12px; }
.buscador { min-height: 44px; padding: 8px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; width: 100%; box-sizing: border-box; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { min-height: 44px; padding: 6px 14px; border: 1px solid var(--border); border-radius: 22px; background: var(--surface); color: var(--text); font: inherit; cursor: pointer; }
.chip.activo { background: var(--color-bg-blue-ligth); border-color: transparent; color: var(--on-primary); font-weight: 700; }
.lista { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.fila { display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: 8px 12px; padding: 10px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); }
.foto { width: 56px; height: 56px; border-radius: 10px; object-fit: cover; background: var(--surface-2); display: flex; align-items: center; justify-content: center; }
.datos { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.nombre { overflow-wrap: anywhere; }
.detalle { font-size: 0.8rem; color: var(--text-muted); overflow-wrap: anywhere; }
.estado { align-self: flex-start; padding: 2px 8px; border-radius: 10px; font-size: 0.75rem; font-weight: 700; background: var(--surface-2); color: var(--text); }
.estado.agotado { background: var(--peligro-fondo); color: var(--peligro-texto); }
.estado.bajo, .estado.pausada { background: var(--aviso-fondo); color: var(--aviso-texto); }
.stock { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; }
.paso { min-width: 44px; min-height: 44px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); color: var(--text); font-size: 1.3rem; font-weight: 700; cursor: pointer; }
.paso:disabled { opacity: 0.45; cursor: not-allowed; }
.cantidad { width: 80px; min-height: 44px; text-align: center; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; box-sizing: border-box; }
.ilimitado { color: var(--text-muted); font-weight: 600; min-height: 44px; display: flex; align-items: center; }
.pausa { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; min-height: 44px; cursor: pointer; }
.pausa input { width: 22px; height: 22px; }
.vacio { margin: 0; padding: 16px; border-radius: 14px; background: var(--surface-2); color: var(--text-muted); text-align: center; }
.error { margin: 0; padding: 10px 12px; border-radius: 10px; background: var(--peligro-fondo); color: var(--peligro-texto); }
.btn-pri { min-height: 44px; padding: 10px 16px; border: 0; border-radius: 10px; background: var(--color-bg-blue-ligth); color: var(--on-primary); font: inherit; font-weight: 700; cursor: pointer; }
@media (min-width: 640px) {
  .fila { grid-template-columns: 56px minmax(0, 1fr) auto auto; align-items: center; }
  .stock, .pausa { grid-column: auto; }
}
</style>
