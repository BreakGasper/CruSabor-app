<template>
  <div class="pantalla">
    <PageHeader title="Ventas y pedidos" :fallback="`/store/profile/${id}`" />

    <main class="contenido" data-testid="resumen-tienda">
      <!-- Esqueleto mientras llegan los pedidos -->
      <div v-if="cargando" class="esqueleto" data-testid="resumen-cargando" aria-busy="true" aria-label="Cargando ventas">
        <div class="kpis">
          <div v-for="n in 8" :key="n" class="kpi sk"></div>
        </div>
        <div class="bloque sk sk-grafica"></div>
      </div>

      <div v-else-if="falloCarga" class="vacio" role="alert" data-testid="resumen-error">
        <p>No pudimos cargar tus ventas.</p>
        <button type="button" class="btn-pri" data-testid="reintentar" @click="suscribir">Reintentar</button>
      </div>

      <template v-else>
        <ul class="kpis">
          <li class="kpi" data-kpi="ventas-hoy"><strong>{{ formatoMoneda(r.ventasHoy) }}</strong><span>Ventas hoy</span></li>
          <li class="kpi" data-kpi="ventas-mes"><strong>{{ formatoMoneda(r.ventasMes) }}</strong><span>Ventas del mes</span></li>
          <li class="kpi" data-kpi="pedidos-hoy"><strong>{{ r.pedidosHoy }}</strong><span>Pedidos hoy</span></li>
          <li class="kpi" data-kpi="ticket"><strong>{{ formatoMoneda(r.ticketPromedioMes) }}</strong><span>Ticket promedio</span></li>
          <li class="kpi" :class="{ aviso: r.pendientes > 0 }" data-kpi="pendientes"><strong>{{ r.pendientes }}</strong><span>Pendientes por atender</span></li>
          <li class="kpi" data-kpi="en-proceso"><strong>{{ r.enProceso }}</strong><span>En proceso</span></li>
          <li class="kpi" data-kpi="entregados"><strong>{{ r.entregadosMes }}</strong><span>Entregados del mes</span></li>
          <li class="kpi" :class="{ peligro: r.canceladosMes > 0 }" data-kpi="cancelados"><strong>{{ r.canceladosMes }}</strong><span>Cancelados del mes</span></li>
        </ul>

        <p v-if="sinVentas" class="vacio" data-testid="resumen-vacio">
          Aún no tienes ventas este mes. Cuando entregues tu primer pedido, aquí verás cómo te va.
        </p>

        <template v-else>
          <section v-if="r.masVendido" class="bloque" data-testid="mas-vendido">
            <h3>Artículo más vendido del mes</h3>
            <p class="mas-vendido">
              <strong>{{ r.masVendido.nombre }}</strong>
              <span>{{ r.masVendido.unidades }} {{ r.masVendido.unidades === 1 ? 'unidad' : 'unidades' }} · {{ formatoMoneda(r.masVendido.ingresos) }}</span>
            </p>
          </section>

          <section class="bloque">
            <h3>Ventas de los últimos 7 días</h3>
            <svg class="grafica" :viewBox="`0 0 ${ANCHO} ${ALTO}`" role="img" :aria-label="descripcion" data-testid="grafica-7-dias">
              <g v-for="(b, i) in barras" :key="b.fecha" class="barra" :class="{ hoy: b.hoy }" data-testid="barra-dia">
                <rect :x="b.x" :y="b.y" :width="ANCHO_BARRA" :height="b.alto" rx="4" class="rect" />
                <text :x="b.x + ANCHO_BARRA / 2" :y="b.y - 5" text-anchor="middle" class="valor">{{ valorCorto(b.ventas) }}</text>
                <text :x="b.x + ANCHO_BARRA / 2" :y="ALTO - 8" text-anchor="middle" class="etiqueta">{{ b.etiqueta }}</text>
                <title>{{ b.etiqueta }}: {{ formatoMoneda(b.ventas) }}{{ i === barras.length - 1 ? ' (hoy)' : '' }}</title>
              </g>
              <line :x1="0" :x2="ANCHO" :y1="BASE" :y2="BASE" class="eje" />
            </svg>
            <!-- Los mismos datos en tabla para lectores de pantalla -->
            <table class="visually-hidden">
              <caption>Ventas y pedidos de los últimos 7 días</caption>
              <thead><tr><th>Día</th><th>Ventas</th><th>Pedidos</th></tr></thead>
              <tbody>
                <tr v-for="d in r.dias" :key="d.fecha"><td>{{ d.etiqueta }}</td><td>{{ formatoMoneda(d.ventas) }}</td><td>{{ d.pedidos }}</td></tr>
              </tbody>
            </table>
          </section>
        </template>

        <button type="button" class="btn-pri" data-testid="ver-pedidos" @click="router.push(`/store/pedidos/${id}`)">Ver pedidos</button>
      </template>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import PageHeader from '@/components/PageHeader.vue';
import { suscribirPedidosProveedor, type Pedido } from '@/composables/usePedidos';
import { useRelojMinuto } from '@/composables/useRelojMinuto';
import { esDuenoDeTienda } from '@/modules/servicios/sesion';
import { formatoMoneda, resumirVentas } from '../utils/resumenVentas';

/** Ventas y pedidos de la tienda, en vivo. Solo la dueña o dueño de esta tienda. */
const props = defineProps<{ id: string }>();
const router = useRouter();
const id = computed(() => props.id);

const pedidos = ref<Pedido[]>([]);
const cargando = ref(true);
const falloCarga = ref(false);
const reloj = useRelojMinuto();

let off: (() => void) | null = null;
function soltar() {
  off?.();
  off = null;
}
function suscribir() {
  soltar();
  falloCarga.value = false;
  cargando.value = true;
  pedidos.value = [];
  if (!esDuenoDeTienda(id.value)) {
    router.replace('/store/profile');
    return;
  }
  off = suscribirPedidosProveedor(
    id.value,
    (lista) => {
      pedidos.value = lista;
      cargando.value = false;
    },
    () => {
      soltar();
      cargando.value = false;
      falloCarga.value = true;
    },
  );
}
suscribir();
watch(id, suscribir);
onBeforeUnmount(soltar);

const r = computed(() => resumirVentas(pedidos.value, id.value, new Date(reloj.value)));
const sinVentas = computed(() => r.value.ventasMes === 0 && r.value.dias.every((d) => d.ventas === 0));

/* ---------- Gráfica de barras SVG (ancho 100%, escala con el viewBox) ---------- */
const ANCHO = 336;
const ALTO = 190;
const BASE = 160; // línea del eje (arriba de las etiquetas de día)
const TOPE = 28; // espacio para el valor de la barra más alta
const ANCHO_BARRA = 32;

const barras = computed(() => {
  const dias = r.value.dias;
  const max = Math.max(...dias.map((d) => d.ventas), 1);
  const ranura = ANCHO / dias.length;
  return dias.map((d, i) => {
    const alto = d.ventas > 0 ? Math.max(3, (d.ventas / max) * (BASE - TOPE)) : 2;
    return { ...d, hoy: i === dias.length - 1, alto, x: i * ranura + (ranura - ANCHO_BARRA) / 2, y: BASE - alto };
  });
});

/** Etiqueta corta sobre la barra: $1,234 y, desde 10 mil, «$12 mil» / «$3.4 M» para que no se pisen (el monto completo va en el título y la tabla) */
const valorCorto = (n: number) => {
  if (n >= 1_000_000) return `$${(Math.round(n / 100_000) / 10).toString()} M`;
  if (n >= 10_000) return `$${Math.round(n / 1000)} mil`;
  return '$' + new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 }).format(n);
};

const descripcion = computed(
  () => 'Ventas de los últimos 7 días: ' + r.value.dias.map((d, i) => `${d.etiqueta}${i === r.value.dias.length - 1 ? ' (hoy)' : ''} ${formatoMoneda(d.ventas)}`).join(', '),
);
</script>

<style scoped>
.pantalla { min-height: 100vh; background: var(--bg-page); }
.contenido { max-width: 760px; margin: 0 auto; padding: 14px 16px 40px; text-align: left; color: var(--text); display: flex; flex-direction: column; gap: 16px; }
.kpis { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
@media (min-width: 640px) { .kpis { grid-template-columns: repeat(4, 1fr); } }
.kpi { display: flex; flex-direction: column; gap: 2px; padding: 12px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); min-height: 40px; }
.kpi strong { font-size: 1.35rem; color: var(--brand-blue-text); overflow-wrap: anywhere; }
.kpi span { font-size: 0.75rem; color: var(--text-muted); line-height: 1.25; }
.kpi.aviso { border-color: transparent; background: var(--aviso-fondo); }
.kpi.aviso strong, .kpi.aviso span { color: var(--aviso-texto); }
.kpi.peligro { border-color: transparent; background: var(--peligro-fondo); }
.kpi.peligro strong, .kpi.peligro span { color: var(--peligro-texto); }
.bloque { padding: 14px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); }
.bloque h3 { margin: 0 0 8px; font-size: 1rem; }
.vacio { margin: 0; padding: 16px; border-radius: 14px; background: var(--surface-2); color: var(--text-muted); text-align: center; }
.mas-vendido { display: flex; flex-direction: column; gap: 2px; margin: 0; }
.mas-vendido span { color: var(--text-muted); font-size: 0.88rem; }
.grafica { display: block; width: 100%; height: auto; }
.rect { fill: var(--brand-blue-soft); stroke: var(--brand-blue-text); stroke-width: 1; }
.barra.hoy .rect { fill: var(--color-bg-blue-ligth); stroke: var(--color-bg-blue-ligth); }
.valor { font-size: 10.5px; font-weight: 700; fill: var(--text); }
.etiqueta { font-size: 11px; fill: var(--text-muted); text-transform: capitalize; }
.barra.hoy .etiqueta { fill: var(--brand-blue-text); font-weight: 800; }
.eje { stroke: var(--border); stroke-width: 1; }
.btn-pri { min-height: 44px; padding: 10px 16px; border: 0; border-radius: 10px; background: var(--color-bg-blue-ligth); color: var(--on-primary); font: inherit; font-weight: 700; cursor: pointer; }
.visually-hidden { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.esqueleto { display: flex; flex-direction: column; gap: 16px; }
.sk { min-height: 64px; background: var(--surface-2); animation: pulso 1.2s ease-in-out infinite; }
.sk-grafica { min-height: 210px; }
@keyframes pulso { 50% { opacity: 0.5; } }
@media (prefers-reduced-motion: reduce) { .sk { animation: none; } }
</style>
