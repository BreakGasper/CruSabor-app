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
  <div v-if="instrucciones" class="dialog-overlay" :class="{ 'con-flecha': pasosIOS && esIOS }" data-testid="instrucciones-instalar" @click.self="cerrarInstrucciones">
    <section class="dialogo" role="dialog" aria-modal="true" aria-label="Cómo instalar Crustore">
      <header>
        <strong>📲 Instala Crustore en 3 pasos</strong>
        <button type="button" class="cerrar" aria-label="Cerrar" @click="cerrarInstrucciones">✕</button>
      </header>

      <p v-if="pasosIOS && plataforma === 'ios-navegador-interno'" class="aviso" data-testid="aviso-navegador-interno">
        Estás dentro de otra app (Facebook, Instagram…). Primero ábrela en <b>Safari</b>: toca los tres puntos o el icono de compartir y elige «Abrir en Safari».
      </p>

      <!-- iPhone -->
      <ol v-if="pasosIOS" class="pasos" data-testid="pasos-ios">
        <li>
          <span class="ico" aria-hidden="true">⬆️</span>
          <span v-if="navegador === 'chrome'">Toca <b>Compartir</b> en la barra de direcciones, <b>arriba a la derecha</b>.</span>
          <span v-else-if="navegador === 'safari'">Toca <b>Compartir</b> en la barra de <b>abajo</b> (en iPad, arriba a la derecha).</span>
          <span v-else>Toca <b>Compartir</b> (cuadro con una flecha) en la barra del navegador.</span>
        </li>
        <li><span class="ico" aria-hidden="true">➕</span><span>Desliza el menú y toca <b>«Agregar a inicio»</b>.</span></li>
        <li><span class="ico" aria-hidden="true">✅</span><span>Toca <b>«Agregar»</b>. ¡Listo! Crustore queda como icono en tu pantalla.</span></li>
      </ol>
      <p v-if="pasosIOS && esIOS && navegador === 'otro' && plataforma === 'ios'" class="nota" data-testid="nota-safari">Si no encuentras «Agregar a inicio», abre esta página en Safari y repite los pasos.</p>

      <!-- Android sin instalador directo -->
      <ol v-if="!pasosIOS" class="pasos" data-testid="pasos-android">
        <li><span class="ico" aria-hidden="true">⋮</span><span>Toca el menú del navegador <b>⋮</b> (arriba a la derecha).</span></li>
        <li><span class="ico" aria-hidden="true">➕</span><span>Elige <b>«Instalar app»</b> o <b>«Agregar a la pantalla de inicio»</b>.</span></li>
        <li><span class="ico" aria-hidden="true">✅</span><span>Confirma. ¡Listo! Crustore queda como icono en tu pantalla.</span></li>
      </ol>

      <button type="button" class="si ancho" @click="cerrarInstrucciones">Entendido</button>
    </section>

    <!-- Flecha que señala dónde está el botón Compartir -->
    <div v-if="pasosIOS && esIOS && navegador === 'safari'" class="flecha flecha-abajo" aria-hidden="true" data-testid="flecha-abajo"><span>Compartir</span>⬇️</div>
    <div v-else-if="pasosIOS && esIOS && navegador === 'chrome'" class="flecha flecha-arriba" aria-hidden="true" data-testid="flecha-arriba">↗️<span>Compartir</span></div>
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
const { mostrarAviso, instrucciones, plataforma, navegador, pasosDe, instalar, posponer, cerrarInstrucciones } = useInstalarApp();
/** ¿Este aparato es un iPhone? (la flecha solo tiene sentido ahí) */
const esIOS = computed(() => plataforma.value === 'ios' || plataforma.value === 'ios-navegador-interno');
/** Qué pasos mostrar: los que se pidieron desde el menú o, si no, los del propio aparato */
const pasosIOS = computed(() => (pasosDe.value ? pasosDe.value === 'ios' : esIOS.value));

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
.pasos { list-style: none; margin: 8px 0; padding: 0; display: flex; flex-direction: column; gap: 8px; line-height: 1.4; }
.pasos li { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 14px; background: var(--surface-2); }
.ico { flex: none; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--surface); font-size: 1.3rem; }
.nota { margin: 4px 0 0; color: var(--text-muted); font-size: 0.85rem; }
/* La hoja sube un poco para dejar ver la barra de Safari, donde apunta la flecha */
.dialog-overlay.con-flecha { padding-bottom: 76px; }
.flecha { position: fixed; z-index: 3100; display: flex; flex-direction: column; align-items: center; gap: 2px; color: #fff; font-size: 2rem; font-weight: 800; text-shadow: 0 2px 8px rgba(0, 0, 0, 0.6); pointer-events: none; }
.flecha span { font-size: 0.8rem; background: var(--color-bg-blue-ligth); color: var(--on-primary); padding: 2px 10px; border-radius: 999px; text-shadow: none; }
.flecha-abajo { left: 50%; bottom: calc(4px + env(safe-area-inset-bottom)); transform: translateX(-50%); animation: rebote-abajo 1s ease-in-out infinite; }
.flecha-arriba { right: 10px; top: calc(4px + env(safe-area-inset-top)); animation: rebote-arriba 1s ease-in-out infinite; }
@keyframes rebote-abajo { 0%, 100% { transform: translate(-50%, 0); } 50% { transform: translate(-50%, 8px); } }
@keyframes rebote-arriba { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(-6px, -6px); } }
@media (prefers-reduced-motion: reduce) { .flecha-abajo, .flecha-arriba { animation: none; } }
.aviso { margin: 6px 0; padding: 10px 12px; border-radius: 12px; background: var(--aviso-fondo); color: var(--aviso-texto); font-size: 0.9rem; }
.instalar-enter-active, .instalar-leave-active { transition: transform 0.25s ease, opacity 0.25s ease; }
.instalar-enter-from, .instalar-leave-to { transform: translateY(30px); opacity: 0; }
</style>
