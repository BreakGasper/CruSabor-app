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
      data-testid="pestana-menu"
      aria-label="Abrir menú"
      @click="abrir"
      @pointerdown="empezar"
      @pointermove="mover"
      @pointerup="terminar"
      @pointercancel="terminar"
    >
      <span class="rayas" aria-hidden="true">›</span>
      <span v-if="insignia" class="insignia">{{ insignia > 99 ? '99+' : insignia }}</span>
    </button>
  </Transition>
</template>

<script setup lang="ts">
defineProps<{ visible: boolean; insignia?: number }>();
const emit = defineEmits<{ (e: 'abrir'): void }>();

const UMBRAL = 24; // píxeles hacia la derecha para contar como deslizamiento
let inicioX: number | null = null;
let yaAbrio = false;

function empezar(e: PointerEvent) {
  inicioX = e.clientX;
  yaAbrio = false;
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
  left: 0;
  top: 42%;
  z-index: 998;
  width: 34px; /* más ancha que la zona del gesto «Atrás» de iPhone (~20 px): el pulgar cae dentro de la pestaña */
  height: 72px;
  padding: 0;
  border: 2px solid var(--color-bg-blue-ligth);
  border-left: 0;
  border-radius: 0 14px 14px 0;
  background: #fff;
  color: #1c1f1a;
  font-size: 1.3rem;
  font-weight: 700;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 2px 3px 10px var(--color-shadow);
  touch-action: pan-y; /* el deslizamiento horizontal es de la pestaña; el vertical sigue siendo scroll */
  cursor: pointer;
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
  .pestana-leave-active {
    transition: none;
  }
}
</style>
