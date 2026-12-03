<template>
  <Teleport to="body">
    <div v-if="archivo" class="rm-overlay rec-overlay" @keydown.escape="cancelar">
      <div ref="caja" class="rm-caja" role="dialog" aria-modal="true" aria-label="Recortar foto" tabindex="-1">
        <header class="rm-cabeza">
          <strong>✂️ Recortar foto</strong>
          <button type="button" class="rm-x" aria-label="Cerrar" @click="cancelar">✕</button>
        </header>

        <p v-if="error" class="rm-error" role="alert">{{ error }}</p>

        <div ref="area" class="rm-area">
          <p v-if="cargando" class="rm-cargando">Abriendo foto…</p>
          <div v-show="listoParaMostrar" class="rm-foto" :style="{ width: `${vista.w}px`, height: `${vista.h}px` }" data-testid="rm-foto">
            <canvas ref="lienzo" class="rm-lienzo" data-testid="rm-lienzo"></canvas>
            <div class="rm-sombra"><div class="rm-hueco" :style="estiloMarco"></div></div>
            <div class="rm-marco" data-testid="rm-marco" :style="estiloMarco" @pointerdown="empezarMover" @pointermove="alMoverPuntero" @pointerup="soltar" @pointercancel="soltar">
              <span class="rm-guia rm-v1"></span><span class="rm-guia rm-v2"></span><span class="rm-guia rm-h1"></span><span class="rm-guia rm-h2"></span>
              <button
                v-for="a in ASAS"
                :key="a"
                type="button"
                class="rm-asa"
                :class="`rm-asa-${a}`"
                :style="estiloAsa(a)"
                :data-testid="`asa-${a}`"
                :aria-label="`Ajustar ${NOMBRE_ASA[a]}`"
                @pointerdown.stop="empezarAsa($event, a)"
                @pointermove="alMoverPuntero"
                @pointerup="soltar"
                @pointercancel="soltar"
                @keydown="alTeclado($event, a)"
              ><i></i></button>
            </div>
          </div>
        </div>
        <p class="rm-ayuda">Arrastra las esquinas o los lados para recortar. Arrastra dentro del marco para moverlo.</p>

        <footer class="rm-pie rec-pie">
          <button type="button" class="rm-btn" @click="cancelar">Cancelar</button>
          <button type="button" class="rm-btn" data-testid="rec-original" :disabled="procesando" @click="$emit('sinCambios')">Usar sin recortar</button>
          <button type="button" class="rm-btn primario" data-testid="rec-aplicar" :disabled="cargando || procesando || !!error || !listoParaMostrar" @click="aplicar">{{ procesando ? 'Procesando…' : 'Usar recorte' }}</button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
/**
 * Recorte con marco: la foto se ve completa y fija; se ajusta un marco con asas (4 esquinas y 4 lados) o se
 * mueve arrastrando su interior. Solo recorta: sin zoom, giro ni ajustes de color. Todo ocurre en el teléfono.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { tamanoSalida } from '@/utils/recorte';
import {
  ASAS, NOMBRE_ASA, marcoAPixelesReales, marcoInicial, minimoMarco, moverMarco, redimensionarMarco, type Asa, type Marco,
} from '@/utils/recorteMarco';

const props = defineProps<{ archivo: File | null }>();
const emit = defineEmits<{ (e: 'listo', archivo: File): void; (e: 'cancelar'): void; (e: 'sinCambios'): void }>();

const caja = ref<HTMLElement | null>(null);
const area = ref<HTMLElement | null>(null);
const lienzo = ref<HTMLCanvasElement | null>(null);
const cargando = ref(false);
const procesando = ref(false);
const error = ref('');
const listoParaMostrar = ref(false);

const vista = reactive({ w: 0, h: 0 }); // tamaño de la foto en pantalla
const marco = reactive<Marco>({ x: 0, y: 0, w: 0, h: 0 });
let fuente: ImageBitmap | null = null;

const ZONA = 44; // zona táctil de esquinas (px)
const GROSOR = 32; // zona táctil de lados (px)
const PASO = 4;

const estiloMarco = computed(() => ({ left: `${marco.x}px`, top: `${marco.y}px`, width: `${marco.w}px`, height: `${marco.h}px` }));

/** Posición y tamaño de la zona táctil de cada asa, relativa al marco */
function estiloAsa(a: Asa) {
  const esq = a.length === 2;
  const lx = a.includes('w') ? '0%' : a.includes('e') ? '100%' : '50%';
  const ly = a.includes('n') ? '0%' : a.includes('s') ? '100%' : '50%';
  let w = ZONA;
  let h = ZONA;
  if (!esq) {
    if (a === 'n' || a === 's') { w = Math.max(0, marco.w - 2 * ZONA * 0.6); h = GROSOR; }
    else { h = Math.max(0, marco.h - 2 * ZONA * 0.6); w = GROSOR; }
  }
  return { left: lx, top: ly, width: `${w}px`, height: `${h}px`, display: w < 8 || h < 8 ? 'none' : undefined };
}

const minimo = () => (fuente && vista.w ? minimoMarco(fuente.width / vista.w, { w: vista.w, h: vista.h }) : { w: 48, h: 48 });

function medir() {
  if (!fuente || !area.value) return;
  const anchoDisp = Math.max(120, area.value.clientWidth - 24);
  const altoDisp = Math.max(160, Math.min(window.innerHeight * 0.5, 460));
  const k = Math.min(anchoDisp / fuente.width, altoDisp / fuente.height);
  const w = Math.max(1, Math.round(fuente.width * k));
  const h = Math.max(1, Math.round(fuente.height * k));
  const antes = { ...vista };
  vista.w = w;
  vista.h = h;
  if (antes.w > 0) {
    const fx = w / antes.w;
    const fy = h / antes.h;
    Object.assign(marco, { x: marco.x * fx, y: marco.y * fy, w: marco.w * fx, h: marco.h * fy });
  } else {
    Object.assign(marco, marcoInicial(vista));
  }
  const cv = lienzo.value;
  if (cv) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    cv.style.width = `${w}px`;
    cv.style.height = `${h}px`;
    const ctx = cv.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(fuente, 0, 0, cv.width, cv.height);
    }
  }
}

let secuencia = 0;
async function abrir(f: File) {
  const mia = ++secuencia;
  cargando.value = true;
  listoParaMostrar.value = false;
  error.value = '';
  fuente?.close?.();
  fuente = null;
  vista.w = 0;
  vista.h = 0;
  try {
    const bitmap = await createImageBitmap(f); // respeta la orientación de la cámara
    if (mia !== secuencia) {
      bitmap.close?.(); // llegó otra foto mientras esta se abría
      return;
    }
    fuente = bitmap;
    listoParaMostrar.value = true;
    await nextTick();
    medir();
    caja.value?.focus();
  } catch {
    error.value = 'No se pudo abrir esta foto. Prueba con otra (JPG, PNG o WebP).';
  } finally {
    if (mia === secuencia) cargando.value = false;
  }
}

watch(
  () => props.archivo,
  (f) => {
    if (f) {
      void abrir(f);
    } else {
      // Al cerrar se libera la foto grande de la memoria
      secuencia++;
      fuente?.close?.();
      fuente = null;
    }
  },
  { immediate: true },
);
onMounted(() => window.addEventListener('resize', medir));
onBeforeUnmount(() => {
  window.removeEventListener('resize', medir);
  fuente?.close?.();
});

/* ---- arrastre (ratón y dedo) ---- */
let gesto: { asa: Asa | null; x: number; y: number; inicio: Marco } | null = null;

function empezarAsa(e: PointerEvent, asa: Asa) {
  gesto = { asa, x: e.clientX, y: e.clientY, inicio: { ...marco } };
  (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
}
function empezarMover(e: PointerEvent) {
  gesto = { asa: null, x: e.clientX, y: e.clientY, inicio: { ...marco } };
  (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
}
function alMoverPuntero(e: PointerEvent) {
  if (!gesto) return;
  const dx = e.clientX - gesto.x;
  const dy = e.clientY - gesto.y;
  const lim = { w: vista.w, h: vista.h };
  Object.assign(marco, gesto.asa ? redimensionarMarco(gesto.inicio, gesto.asa, dx, dy, lim, minimo()) : moverMarco(gesto.inicio, dx, dy, lim));
}
function soltar() {
  gesto = null;
}

/** Flechas: mueven el asa enfocada (Mayús = pasos grandes) */
function alTeclado(e: KeyboardEvent, asa: Asa) {
  const p = e.shiftKey ? PASO * 4 : PASO;
  const d: Record<string, [number, number]> = { ArrowLeft: [-p, 0], ArrowRight: [p, 0], ArrowUp: [0, -p], ArrowDown: [0, p] };
  const m = d[e.key];
  if (!m) return;
  e.preventDefault();
  Object.assign(marco, redimensionarMarco({ ...marco }, asa, m[0], m[1], { w: vista.w, h: vista.h }, minimo()));
}

function cancelar() {
  if (!procesando.value) emit('cancelar');
}

/** Recorta la foto original (a resolución completa, máx. 1600 px) y la entrega como JPG */
async function aplicar() {
  if (!fuente || !props.archivo) return;
  procesando.value = true;
  error.value = '';
  try {
    const r = marcoAPixelesReales({ ...marco }, { w: vista.w, h: vista.h }, { w: fuente.width, h: fuente.height });
    const s = tamanoSalida(r.sw, r.sh);
    const c = document.createElement('canvas');
    c.width = s.w;
    c.height = s.h;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, s.w, s.h);
    ctx.drawImage(fuente, r.sx, r.sy, r.sw, r.sh, 0, 0, s.w, s.h);
    const blob: Blob = await new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error('sin imagen'))), 'image/jpeg', 0.9));
    const nombre = (props.archivo.name || 'foto').replace(/\.[^.]+$/, '') + '.jpg';
    emit('listo', new File([blob], nombre, { type: 'image/jpeg' }));
  } catch {
    error.value = 'No se pudo procesar la foto. Intenta de nuevo.';
  } finally {
    procesando.value = false;
  }
}
</script>

<style scoped>
.rm-overlay { position: fixed; inset: 0; z-index: 3000; background: rgba(0, 0, 0, 0.72); display: grid; place-items: center; padding: 12px; }
.rm-caja { width: min(440px, 100%); max-height: 100%; overflow-y: auto; background: var(--surface); color: var(--text); border-radius: 16px; padding: 14px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45); outline: none; }
.rm-cabeza { display: flex; align-items: center; justify-content: space-between; }
.rm-x { border: 0; background: transparent; color: var(--text); font-size: 1.1rem; cursor: pointer; width: 36px; height: 36px; }
.rm-area { position: relative; display: grid; place-items: center; padding: 12px 0; min-height: 120px; }
.rm-foto { position: relative; user-select: none; touch-action: none; }
.rm-lienzo { display: block; }
.rm-sombra { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.rm-hueco { position: absolute; box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.55); }
.rm-marco { position: absolute; border: 2px solid #fff; box-sizing: border-box; cursor: move; touch-action: none; }
.rm-guia { position: absolute; background: rgba(255, 255, 255, 0.55); pointer-events: none; }
.rm-v1, .rm-v2 { top: 0; bottom: 0; width: 1px; }
.rm-h1, .rm-h2 { left: 0; right: 0; height: 1px; }
.rm-v1 { left: 33.333%; } .rm-v2 { left: 66.666%; } .rm-h1 { top: 33.333%; } .rm-h2 { top: 66.666%; }
.rm-asa { position: absolute; transform: translate(-50%, -50%); padding: 0; border: 0; background: transparent; touch-action: none; display: grid; place-items: center; }
.rm-asa i { display: block; background: #fff; border-radius: 3px; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45); pointer-events: none; }
.rm-asa-nw i, .rm-asa-ne i, .rm-asa-se i, .rm-asa-sw i { width: 16px; height: 16px; border-radius: 4px; }
.rm-asa-n i, .rm-asa-s i { width: 28px; height: 6px; }
.rm-asa-e i, .rm-asa-w i { width: 6px; height: 28px; }
.rm-asa-nw, .rm-asa-se { cursor: nwse-resize; } .rm-asa-ne, .rm-asa-sw { cursor: nesw-resize; }
.rm-asa-n, .rm-asa-s { cursor: ns-resize; } .rm-asa-e, .rm-asa-w { cursor: ew-resize; }
.rm-asa:focus-visible { outline: none; }
.rm-asa:focus-visible i { background: var(--color-bg-blue-ligth); box-shadow: 0 0 0 2px #fff; }
.rm-cargando { margin: 0; color: var(--text-muted); font-size: 0.9rem; }
.rm-ayuda { margin: 0; text-align: center; font-size: 0.8rem; color: var(--text-muted); }
.rm-error { margin: 0; color: #d93025; font-size: 0.85rem; text-align: center; }
.rm-btn { border: 1px solid var(--border); background: var(--surface-2); color: var(--text); border-radius: 10px; padding: 9px 12px; font: inherit; font-size: 0.85rem; cursor: pointer; min-height: 40px; }
.rm-btn.primario { background: var(--color-bg-blue-ligth); color: var(--on-primary); border-color: transparent; font-weight: 700; }
.rm-btn:disabled { opacity: 0.55; cursor: default; }
.rm-pie { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; position: sticky; bottom: 0; background: var(--surface); padding-top: 6px; }
</style>
