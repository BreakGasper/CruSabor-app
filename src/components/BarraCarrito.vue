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
      <span aria-hidden="true">🛒</span> Ver carrito · {{ articulos }} {{ articulos === 1 ? 'artículo' : 'artículos' }} · {{ totalTexto }}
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
  position: fixed;
  bottom: calc(14px + env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  width: min(92vw, 420px);
  min-height: 48px;
  padding: 0 18px;
  box-sizing: border-box;
  z-index: 900;
  border: 0;
  border-radius: 999px;
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
  font-weight: 700;
  font-size: 0.95rem;
  cursor: pointer;
  box-shadow: 0 4px 14px var(--color-shadow);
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
