<template>
  <!--
    Pestaña fija en el borde izquierdo para abrir el menú.
    Se toca, o se desliza hacia la derecha, para abrir el menú.
  -->
  <Transition name="pestana">
    <button
      v-if="visible"
      type="button"
      class="pestana-menu"
      :class="{ presionada }"
      data-testid="pestana-menu"
      aria-label="Abrir menú"
      @click="abrir"
      @pointerdown="empezar"
      @pointermove="mover"
      @pointerup="terminar"
      @pointercancel="terminar"
      @lostpointercapture="terminar"
    >
      <span class="rayas" aria-hidden="true">›</span>
      <span v-if="insignia" class="insignia">{{ insignia > 99 ? '99+' : insignia }}</span>
    </button>
  </Transition>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue';

const props = defineProps<{ visible: boolean; insignia?: number }>();
const emit = defineEmits<{ (e: 'abrir'): void }>();

const UMBRAL = 24; // píxeles hacia la derecha para contar como deslizamiento
let inicioX: number | null = null;
let yaAbrio = false;
/** Mientras el dedo está sobre la pestaña cambia de color; al soltar vuelve al original */
const presionada = ref(false);
watch(() => props.visible, () => (presionada.value = false));
onBeforeUnmount(() => (presionada.value = false));

function empezar(e: PointerEvent) {
  inicioX = e.clientX;
  yaAbrio = false;
  presionada.value = true;
  // Con la captura, soltar el dedo fuera de la pestaña también avisa aquí y el color siempre se restablece
  try {
    (e.currentTarget as HTMLElement | null)?.setPointerCapture?.(e.pointerId);
  } catch {
    /* sin captura: pointerup/pointercancel bastan */
  }
}
function mover(e: PointerEvent) {
  if (inicioX === null || yaAbrio) return;
  if (e.clientX - inicioX >= UMBRAL) {
    yaAbrio = true;
    emit('abrir');
  }
}
function terminar() {
  inicioX = null;
  presionada.value = false;
}
/** El toque simple también abre (si ya se abrió al deslizar, no se repite) */
function abrir() {
  if (yaAbrio) {
    yaAbrio = false;
    return;
  }
  emit('abrir');
}
</script>

<style scoped>
.pestana-menu {
  position: fixed;
  /* Separada del borde: los primeros ~24 px de la pantalla son del gesto «Atrás» del sistema (iPhone y Android). Si el deslizamiento
     empezara ahí, el teléfono volvería a la pantalla anterior en lugar de abrir el menú. */
  left: calc(26px + env(safe-area-inset-left));
  top: 42%;
  z-index: 998;
  width: 36px;
  height: 72px;
  padding: 0;
  border: 2px solid var(--color-bg-blue-ligth);
  border-radius: 18px;
  background: #fff;
  color: #1c1f1a;
  font-size: 1.3rem;
  font-weight: 700;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 3px 10px var(--color-shadow);
  touch-action: pan-y; /* el deslizamiento horizontal es de la pestaña; el vertical sigue siendo scroll */
  cursor: pointer;
}
.pestana-menu {
  transition: background-color 0.12s ease, color 0.12s ease, transform 0.12s ease, border-color 0.12s ease;
}
/* Pulsada (dedo encima): toma el color de marca; al soltar regresa al original */
.pestana-menu.presionada {
  background: var(--color-bg-blue-ligth);
  border-color: var(--color-bg-blue-ligth);
  color: var(--on-primary);
  transform: scale(0.94);
}
.insignia {
  position: absolute;
  top: -8px;
  left: 2px;
  min-width: 18px;
  padding: 0 4px;
  border-radius: 9px;
  background: #dc2626;
  color: #fff;
  font-size: 0.7rem;
  line-height: 18px;
  text-align: center;
}
.pestana-enter-active,
.pestana-leave-active {
  transition: transform 0.2s ease, opacity 0.2s ease;
}
.pestana-enter-from,
.pestana-leave-to {
  transform: translateX(-100%);
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .pestana-enter-active,
  .pestana-leave-active,
  .pestana-menu {
    transition: none;
  }
  .pestana-menu.presionada {
    transform: none;
  }
}
</style>
