<template>
  <button v-if="visible" type="button" class="btn-ticket" data-testid="compartir-ticket" :disabled="generando" :aria-busy="generando" @click="compartir">
    <template v-if="generando">Generando…</template>
    <template v-else><span aria-hidden="true">🧾</span> Compartir ticket</template>
  </button>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import Swal from 'sweetalert2';
import { useTiendas } from '@/composables/useTiendas';
import { compartirTicket, generarTicket, logoDeTienda, puedeCompartirTicket, type TiendaTicket } from '../ticketCotizacion';
import type { Cotizacion } from '../tipos';

const props = defineProps<{ cotizacion: Cotizacion; tienda?: TiendaTicket }>();

const visible = computed(() => puedeCompartirTicket(props.cotizacion));
const generando = ref(false);
const MENSAJE_ERROR = 'No pudimos crear el ticket. Intenta de nuevo';

// El ticket se prepara de antemano: así, al tocar, se comparte sin esperar red (iOS exige llamar a share dentro del toque)
let blobListo: Blob | null = null;
let preparando: Promise<Blob | null> = Promise.resolve(null);
let version = 0;

function precargar() {
  const mia = ++version;
  blobListo = null;
  if (!visible.value) {
    preparando = Promise.resolve(null);
    return;
  }
  const c = props.cotizacion;
  preparando = (async () => {
    try {
      const logoUrl = props.tienda?.logoUrl ?? (await logoDeTienda(c.tiendaId, (id) => useTiendas().obtenerTienda(id)));
      const blob = await generarTicket(c, { nombreTienda: props.tienda?.nombreTienda, telefono: props.tienda?.telefono, logoUrl });
      if (mia === version) blobListo = blob;
      return blob;
    } catch {
      return null;
    }
  })();
}

// Se vuelve a preparar si cambia la cotización o su respuesta/estado
watch(() => [visible.value, props.cotizacion.id, props.cotizacion.estado, JSON.stringify(props.cotizacion.respuesta ?? null)], precargar, { immediate: true });
onBeforeUnmount(() => version++);

async function compartir() {
  if (generando.value) return;
  const c = props.cotizacion;
  const nombre = props.tienda?.nombreTienda || c.tiendaNombre || 'la tienda';
  let blob = blobListo;
  if (!blob) {
    generando.value = true;
    try {
      blob = await preparando;
      if (!blob) {
        precargar();
        blob = await preparando;
      }
    } finally {
      generando.value = false;
    }
  }
  if (!blob) {
    await Swal.fire({ icon: 'warning', title: 'No se pudo crear el ticket', text: MENSAJE_ERROR });
    return;
  }
  try {
    const r = await compartirTicket(blob, c, nombre);
    if (r === 'descargado') {
      await Swal.fire({
        icon: 'success',
        title: 'Ticket guardado',
        text: 'Guardamos la imagen del ticket. Envíala por WhatsApp o donde quieras',
        confirmButtonColor: 'var(--color-bg-blue-ligth)',
      });
    }
  } catch {
    await Swal.fire({ icon: 'warning', title: 'No se pudo crear el ticket', text: MENSAJE_ERROR });
  }
}
</script>

<style scoped>
.btn-ticket { min-height: 40px; padding: 8px 14px; border: 1.5px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); font: inherit; font-size: 0.9rem; font-weight: 600; cursor: pointer; }
.btn-ticket:disabled { opacity: 0.6; cursor: progress; }
</style>
