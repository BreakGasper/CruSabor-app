<template>
  <div v-if="visible && cotizacion" class="overlay" @click.self="cerrar">
    <form ref="formEl" class="modal" role="dialog" aria-modal="true" aria-labelledby="resp-titulo" novalidate @submit.prevent="enviar">
      <h3 id="resp-titulo">Responder cotización</h3>
      <p class="sub">{{ cotizacion.servicioNombre }} · {{ cotizacion.clienteNombre || 'Cliente' }}</p>

      <div class="campo">
        <div class="cab">
          <span>Conceptos</span>
          <button type="button" class="chip" :class="{ on: desglosar }" role="switch" :aria-checked="desglosar" data-testid="resp-desglosar" @click="alternarDesglose">
            Desglosar en conceptos
          </button>
        </div>

        <template v-if="!desglosar">
          <label class="campo">
            <span>Precio total (MXN) *</span>
            <input v-model.number="form.precio" type="number" min="0" step="1" inputmode="decimal" data-testid="resp-precio" :class="{ err: errores.precio }" :aria-invalid="errores.precio ? 'true' : undefined" aria-describedby="resp-err-precio" />
            <small v-if="errores.precio" id="resp-err-precio" class="error" role="alert">{{ errores.precio }}</small>
          </label>
        </template>

        <template v-else>
          <div v-for="(r, i) in renglones" :key="r.clave" class="renglon" :data-testid="`resp-renglon-${i}`">
            <div class="fila-concepto">
              <div class="celda">
                <label :for="`resp-in-concepto-${i}`">Concepto</label>
                <input :id="`resp-in-concepto-${i}`" v-model="r.concepto" type="text" maxlength="80" :data-testid="`resp-concepto-${i}`" :class="{ err: errores[`concepto_${i}`] }" v-bind="aria('concepto', i)" />
              </div>
              <button type="button" class="quitar" :aria-label="`Quitar concepto ${i + 1}`" :disabled="renglones.length <= 1" :data-testid="`resp-quitar-${i}`" @click="quitar(i)">✕</button>
            </div>
            <div class="fila-numeros">
              <div class="celda cant">
                <label :for="`resp-in-cantidad-${i}`">Cant.</label>
                <input :id="`resp-in-cantidad-${i}`" v-model="r.cantidad" type="text" inputmode="decimal" :data-testid="`resp-cantidad-${i}`" :class="{ err: errores[`cantidad_${i}`] }" v-bind="aria('cantidad', i)" />
              </div>
              <div class="celda">
                <label :for="`resp-in-precio-${i}`">Precio</label>
                <input :id="`resp-in-precio-${i}`" v-model="r.precio" type="text" inputmode="decimal" :data-testid="`resp-precio-unit-${i}`" :class="{ err: errores[`precio_${i}`] }" v-bind="aria('precio', i)" />
              </div>
              <div class="celda imp">
                <span class="etq">Importe</span>
                <output class="importe" :data-testid="`resp-importe-${i}`">{{ dinero(importeRenglon(r)) }}</output>
              </div>
            </div>
            <template v-for="k in ['concepto', 'cantidad', 'precio']" :key="k">
              <small v-if="errores[`${k}_${i}`]" :id="`resp-err-${k}-${i}`" class="error" role="alert">{{ errores[`${k}_${i}`] }}</small>
            </template>
          </div>
          <button type="button" class="chip agregar" :disabled="renglones.length >= MAX_CONCEPTOS" data-testid="resp-agregar-concepto" @click="agregar">+ Agregar concepto</button>
          <p class="total" data-testid="resp-total">Total: <b>{{ dinero(total) }}</b></p>
          <small v-if="errores.conceptos" class="error" role="alert">{{ errores.conceptos }}</small>
        </template>
      </div>

      <label class="campo">
        <span>Descripción de lo que incluye</span>
        <textarea v-model="form.descripcion" rows="3" maxlength="1000" data-testid="resp-descripcion"></textarea>
      </label>

      <label class="campo">
        <span>Condiciones (anticipo, tiempos, materiales…)</span>
        <textarea v-model="form.condiciones" rows="2" maxlength="1000" data-testid="resp-condiciones"></textarea>
      </label>

      <label class="campo">
        <span>Válida hasta *</span>
        <input v-model="form.venceEl" type="date" :min="hoy" data-testid="resp-vence" :class="{ err: errores.venceEl }" :aria-invalid="errores.venceEl ? 'true' : undefined" aria-describedby="resp-err-vence" />
        <small v-if="errores.venceEl" id="resp-err-vence" class="error" role="alert">{{ errores.venceEl }}</small>
      </label>

      <p v-if="errorGeneral" class="error" role="alert">{{ errorGeneral }}</p>

      <div class="acciones">
        <button type="button" class="btn-sec" :disabled="enviando" @click="cerrar">Cancelar</button>
        <button type="submit" class="btn-pri" :disabled="enviando" data-testid="resp-enviar">{{ enviando ? 'Enviando…' : 'Enviar cotización' }}</button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { ahoraEnZona } from '../disponibilidad';
import { ErrorServicio } from '../catalogo';
import { MAX_CONCEPTOS, responderCotizacion, validarRespuesta, vigenciaSugerida } from '../cotizaciones';
import { importeConcepto, parsearNumero, totalConceptos } from '../conceptos';
import { dinero } from '../formato';
import type { Cotizacion } from '../tipos';

/** La tienda responde una solicitud con un precio (o renglones), lo que incluye, condiciones y hasta cuándo es válido */
const props = defineProps<{ visible: boolean; cotizacion: Cotizacion | null }>();
const emit = defineEmits<{ close: []; saved: [] }>();

interface Renglon {
  clave: number;
  concepto: string;
  cantidad: string;
  precio: string;
}

const hoy = ahoraEnZona().fecha;
const form = reactive({ precio: 0, descripcion: '', condiciones: '', venceEl: vigenciaSugerida() });
const desglosar = ref(false);
const renglones = ref<Renglon[]>([]);
const formEl = ref<HTMLFormElement | null>(null);
const errores = ref<Record<string, string>>({});
const aria = (campo: string, i: number) => (errores.value[`${campo}_${i}`] ? { 'aria-invalid': true, 'aria-describedby': `resp-err-${campo}-${i}` } : {});
const errorGeneral = ref('');
const enviando = ref(false);
let claves = 0;

const nuevoRenglon = (concepto = ''): Renglon => ({ clave: ++claves, concepto, cantidad: '1', precio: '' });
const aNumero = parsearNumero;
const conceptosNumericos = () => renglones.value.map((r) => ({ concepto: r.concepto, cantidad: aNumero(r.cantidad), precio: aNumero(r.precio) }));
const importeRenglon = (r: Renglon) => {
  const c = { cantidad: aNumero(r.cantidad), precio: aNumero(r.precio) };
  return c.cantidad > 0 && c.precio > 0 ? importeConcepto(c) : 0;
};
const total = computed(() => totalConceptos(renglones.value.map((r) => ({ cantidad: Math.max(0, aNumero(r.cantidad)), precio: Math.max(0, aNumero(r.precio)) }))));

watch(
  () => [props.visible, props.cotizacion?.id],
  () => {
    if (!props.visible) return;
    Object.assign(form, { precio: 0, descripcion: '', condiciones: '', venceEl: vigenciaSugerida() });
    desglosar.value = false;
    renglones.value = [];
    errores.value = {};
    errorGeneral.value = '';
  },
  { immediate: true },
);

function alternarDesglose() {
  desglosar.value = !desglosar.value;
  errores.value = {};
  // Primer renglón sugerido: el nombre del servicio
  if (desglosar.value && !renglones.value.length) renglones.value = [nuevoRenglon((props.cotizacion?.servicioNombre ?? '').slice(0, 80))];
}
const agregar = async () => {
  if (renglones.value.length >= MAX_CONCEPTOS) return;
  renglones.value.push(nuevoRenglon());
  await nextTick();
  formEl.value?.querySelector<HTMLInputElement>(`#resp-in-concepto-${renglones.value.length - 1}`)?.focus();
};
const quitar = (i: number) => {
  if (renglones.value.length > 1) renglones.value.splice(i, 1);
  errores.value = {};
};

const cerrar = () => !enviando.value && emit('close');

async function enviar() {
  if (enviando.value || !props.cotizacion) return;
  const datos = desglosar.value
    ? { precio: total.value, conceptos: conceptosNumericos(), descripcion: form.descripcion, condiciones: form.condiciones, venceEl: form.venceEl }
    : { ...form };
  errores.value = validarRespuesta(datos);
  if (Object.keys(errores.value).length) {
    await nextTick();
    formEl.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    return;
  }
  enviando.value = true;
  errorGeneral.value = '';
  try {
    await responderCotizacion(props.cotizacion.tiendaId, props.cotizacion.id, datos);
    emit('saved');
  } catch (e: any) {
    errorGeneral.value = e instanceof ErrorServicio ? e.message : 'No se pudo enviar. Intenta de nuevo.';
  } finally {
    enviando.value = false;
  }
}
</script>

<style scoped>
.overlay { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgba(17, 24, 39, 0.55); }
.modal { width: 100%; max-width: 460px; max-height: 92vh; overflow: auto; display: flex; flex-direction: column; gap: 12px; padding: 1.25rem; border-radius: 18px; background: var(--surface); color: var(--text); box-shadow: 0 16px 40px rgba(0, 0, 0, 0.3); text-align: left; box-sizing: border-box; }
h3 { margin: 0; }
.sub { margin: -6px 0 0; color: var(--text-muted); font-size: 0.88rem; }
.campo { display: flex; flex-direction: column; gap: 5px; font-size: 0.88rem; font-weight: 600; }
.campo input, .campo textarea { padding: 9px 11px; border: 1px solid var(--border); border-radius: 9px; background: var(--surface); color: var(--text); font: inherit; font-weight: 400; font-size: 16px; }
.campo .err { border-color: var(--peligro-texto); }
.error { color: var(--peligro-texto); font-weight: 600; font-size: 0.82rem; margin: 0; }
.cab { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.chip { min-height: 40px; padding: 8px 14px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); color: var(--text); font: inherit; font-size: 0.85rem; font-weight: 700; cursor: pointer; }
.chip.on { background: var(--brand-blue-soft); color: var(--brand-blue-text); border-color: var(--brand-blue-text); }
.chip:disabled { opacity: 0.5; cursor: not-allowed; }
.agregar { align-self: flex-start; }
.renglon { display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px solid var(--border); border-radius: 12px; }
.fila-concepto { display: flex; align-items: flex-end; gap: 6px; }
.fila-concepto .celda { flex: 1; }
.fila-numeros { display: grid; grid-template-columns: 4.2rem minmax(0, 1fr) minmax(5.5rem, auto); gap: 6px; align-items: end; }
.celda { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.celda label, .celda .etq { font-size: 0.75rem; font-weight: 600; color: var(--text-muted); }
.renglon input { min-height: 40px; box-sizing: border-box; min-width: 0; width: 100%; }
.imp { text-align: right; }
.importe { display: block; min-height: 40px; line-height: 40px; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--text); overflow-wrap: anywhere; }
.quitar { flex: none; width: 40px; height: 40px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--peligro-texto); font: inherit; cursor: pointer; }
.quitar:disabled { opacity: 0.4; cursor: not-allowed; }
/* Pantallas muy angostas: el importe baja a su propia fila para no apretar el precio */
@media (max-width: 400px) {
  .fila-numeros { grid-template-columns: 4.2rem minmax(0, 1fr); }
  .imp { grid-column: 1 / -1; display: flex; flex-direction: row; justify-content: space-between; align-items: center; }
  .importe { min-height: 0; line-height: 1.2; }
}
.total { margin: 0; text-align: right; font-size: 1.05rem; }
.acciones { display: flex; gap: 10px; justify-content: flex-end; }
.btn-pri, .btn-sec { padding: 10px 16px; border-radius: 10px; font: inherit; font-weight: 700; cursor: pointer; }
.btn-pri { border: 0; background: var(--color-bg-blue-ligth); color: var(--on-primary); }
.btn-sec { border: 1px solid var(--border); background: var(--surface); color: var(--text); }
.btn-pri:disabled, .btn-sec:disabled { opacity: 0.6; cursor: wait; }
</style>
