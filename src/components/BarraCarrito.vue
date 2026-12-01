<template>
  <transition name="barra-carrito">
    <button
      v-if="visible"
      class="barra-carrito"
      type="button"
      data-testid="barra-carrito"
      :aria-label="`Ver carrito, ${articulos} ${articulos === 1 ? 'artículo' : 'artículos'}, subtotal ${totalTexto}`"
      @click="irAlCarrito"
    >
      <span class="bc-icono" aria-hidden="true">🛒</span>
      <span class="bc-texto">Ver carrito</span>
      <span class="bc-cantidad" data-testid="barra-cantidad" aria-hidden="true">{{ articulos }}</span>
      <span class="bc-total" data-testid="barra-total" aria-hidden="true">{{ totalTexto }}</span>
    </button>
  </transition>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { liveQuery, type Subscription } from 'dexie';
import { db } from '@/db';
import { idCarritoActual } from '@/db/carritoInvitado';
import { useHorarioTiendas } from '@/composables/useHorarioTienda';

/**
 * Barra fija inferior con el resumen del carrito (artículos y total, sin envío).
 * Igual que CartView, los artículos de tiendas cerradas no cuentan.
 */
const router = useRouter();
const items = ref<any[]>([]);
let sub: Subscription | null = null;

function suscribir(idDueno: string) {
  sub?.unsubscribe();
  sub = null;
  items.value = [];

  sub = liveQuery(() =>
    db.Carrito.where('id_usuario').equals(idDueno).toArray(),
  ).subscribe({
    next: (lista) => {
      items.value = lista;
    },
    error: (e) => console.error('BarraCarrito liveQuery:', e),
  });
}

watch(() => idCarritoActual(), suscribir, { immediate: true });

const { estaCerrada } = useHorarioTiendas();
const ahora = ref(new Date());
let reloj: ReturnType<typeof setInterval> | undefined;
onMounted(() => { reloj = setInterval(() => (ahora.value = new Date()), 60_000); });

const disponibles = computed(() => items.value.filter((i) => !estaCerrada(i.id_tienda, ahora.value)));
const articulos = computed(() => disponibles.value.reduce((s, i) => s + (i.cantidad || 0), 0));
const total = computed(() => disponibles.value.reduce((s, i) => s + i.precio * i.cantidad, 0));
const totalTexto = computed(() => `$${total.value.toFixed(2)}`);
const visible = computed(() => articulos.value > 0);

// Otras capas (botones flotantes, contenido) se ajustan mientras la barra está visible
watch(visible, (v) => document.body.classList.toggle('con-barra-carrito', v), { immediate: true });

onUnmounted(() => {
  sub?.unsubscribe();
  clearInterval(reloj);
  document.body.classList.remove('con-barra-carrito');
});

function irAlCarrito() {
  router.push('/cart');
}
</script>

<style>
body.con-barra-carrito {
  padding-bottom: 76px;
}
</style>

<style scoped>
.barra-carrito {
  --bc-azul: #1d4ed8;
  --bc-verde: #15803d;
  position: fixed;
  bottom: calc(14px + env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  width: min(78vw, 320px);
  min-height: 44px;
  padding: 0 16px;
  box-sizing: border-box;
  z-index: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  /* Minimalista: fondo de la superficie (blanco en claro) y contorno del color del texto (negro en claro) */
  border: 1.5px solid var(--text);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  box-shadow: 0 2px 10px var(--color-shadow);
}
.bc-cantidad {
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  box-sizing: border-box;
  border-radius: 999px;
  border: 1.5px solid var(--bc-azul);
  color: var(--bc-azul);
  font-weight: 700;
  font-size: 0.8rem;
  line-height: 19px;
  text-align: center;
}
.bc-total {
  color: var(--bc-verde);
  font-weight: 700;
}
@media (prefers-color-scheme: dark) {
  .barra-carrito {
    --bc-azul: #93c5fd;
    --bc-verde: #4ade80;
  }
}
.barra-carrito-enter-active,
.barra-carrito-leave-active {
  transition: transform 0.25s ease, opacity 0.25s ease;
}
.barra-carrito-enter-from,
.barra-carrito-leave-to {
  transform: translateX(-50%) translateY(24px);
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .barra-carrito-enter-active,
  .barra-carrito-leave-active {
    transition: none;
  }
}
</style>
