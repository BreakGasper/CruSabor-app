<template>
  <!-- Aviso flotante en la portada: «Instala Crustore» -->
  <Transition name="instalar">
    <aside v-if="mostrar" class="aviso-instalar" role="region" aria-label="Instalar la app" data-testid="aviso-instalar">
      <LogoCrustore fondo="claro" :tamano="44" alt="" />
      <div class="texto">
        <strong>Instala Crustore</strong>
        <small>Ábrela como una app desde el icono de tu pantalla de inicio.</small>
      </div>
      <div class="botones">
        <button type="button" class="si" data-testid="instalar" @click="alInstalar">Instalar</button>
        <button type="button" class="no" data-testid="ahora-no" @click="alPosponer">Ahora no</button>
      </div>
    </aside>
  </Transition>

  <!-- Pasos cuando el navegador no abre el instalador solo (iPhone, Safari, etc.) -->
  <div v-if="instrucciones" class="dialog-overlay" data-testid="instrucciones-instalar" @click.self="cerrarInstrucciones">
    <section class="dialogo" role="dialog" aria-modal="true" aria-label="Cómo instalar Crustore">
      <header>
        <strong>📲 Instala Crustore en tu teléfono</strong>
        <button type="button" class="cerrar" aria-label="Cerrar" @click="cerrarInstrucciones">✕</button>
      </header>

      <template v-if="plataforma === 'ios-navegador-interno'">
        <p class="aviso">Estás dentro de otra app (Facebook, Instagram…). Para instalarla, abre esta página en <b>Safari</b>: toca los tres puntos o el icono de compartir y elige «Abrir en Safari». Luego repite estos pasos.</p>
      </template>
      <ol v-if="plataforma === 'ios' || plataforma === 'ios-navegador-interno'" class="pasos" data-testid="pasos-ios">
        <li>Toca el botón <b>Compartir</b> <span class="icono" aria-hidden="true">⬆️</span> (cuadro con una flecha) en la barra de Safari.</li>
        <li>Desliza y toca <b>«Agregar a inicio»</b>.</li>
        <li>Toca <b>«Agregar»</b>. ¡Listo! Verás el icono de Crustore en tu pantalla.</li>
      </ol>
      <ol v-else class="pasos" data-testid="pasos-android">
        <li>Toca el menú del navegador <b>⋮</b> (arriba a la derecha).</li>
        <li>Elige <b>«Instalar app»</b> o <b>«Agregar a la pantalla de inicio»</b>.</li>
        <li>Confirma. ¡Listo! Verás el icono de Crustore en tu pantalla.</li>
      </ol>

      <button type="button" class="si ancho" @click="cerrarInstrucciones">Entendido</button>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import LogoCrustore from '@/components/LogoCrustore.vue';
import { useInstalarApp } from '@/composables/useInstalarApp';

/**
 * Invita a instalar la app. El aviso aparece unos segundos después de abrir la portada y, si la persona dice
 * «Ahora no», no vuelve a salir en dos semanas. La opción «Instalar app» del menú lateral abre el mismo flujo.
 */
const { mostrarAviso, instrucciones, plataforma, instalar, posponer, cerrarInstrucciones } = useInstalarApp();

const visible = ref(false);
let temporizador: ReturnType<typeof setTimeout> | undefined;
onMounted(() => {
  temporizador = setTimeout(() => (visible.value = true), 4000); // que no tape la portada al entrar
});
onBeforeUnmount(() => clearTimeout(temporizador));

// El aviso solo se ve mientras siga aplicando (por ejemplo, desaparece al instalarse)
const mostrar = computed(() => visible.value && mostrarAviso.value);

async function alInstalar() {
  const r = await instalar();
  if (r !== 'rechazada') visible.value = false; // aceptó, o ya se le muestran los pasos
}
function alPosponer() {
  posponer();
  visible.value = false;
}
</script>

<style scoped>
.aviso-instalar { position: fixed; left: 12px; right: 12px; bottom: calc(12px + env(safe-area-inset-bottom)); z-index: 900; display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 18px; background: var(--surface); color: var(--text); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25); max-width: 520px; margin: 0 auto; flex-wrap: wrap; }
.texto { display: flex; flex-direction: column; flex: 1 1 160px; min-width: 0; text-align: left; }
.texto small { color: var(--text-muted); }
.botones { display: flex; gap: 8px; flex: none; }
.si, .no { padding: 9px 16px; border: 0; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer; white-space: nowrap; }
.si { background: var(--color-bg-blue-ligth); color: var(--on-primary); }
.no { background: var(--surface-2); color: var(--text); }
.si.ancho { width: 100%; margin-top: 6px; padding: 12px; }
.dialog-overlay { position: fixed; inset: 0; z-index: 3000; display: flex; align-items: flex-end; justify-content: center; background: rgba(0, 0, 0, 0.55); }
@media (min-width: 640px) { .dialog-overlay { align-items: center; padding: 16px; } }
.dialogo { width: 100%; max-width: 480px; padding: 16px 18px 18px; border-radius: 22px 22px 0 0; background: var(--surface); color: var(--text); text-align: left; }
@media (min-width: 640px) { .dialogo { border-radius: 22px; } }
.dialogo header { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
.cerrar { width: 36px; height: 36px; padding: 0; border: 0; border-radius: 50%; background: var(--surface-2); color: var(--text); cursor: pointer; }
.pasos { margin: 8px 0; padding-left: 22px; display: flex; flex-direction: column; gap: 10px; line-height: 1.45; }
.aviso { margin: 6px 0; padding: 10px 12px; border-radius: 12px; background: var(--aviso-fondo); color: var(--aviso-texto); font-size: 0.9rem; }
.instalar-enter-active, .instalar-leave-active { transition: transform 0.25s ease, opacity 0.25s ease; }
.instalar-enter-from, .instalar-leave-to { transform: translateY(30px); opacity: 0; }
</style>
