<template>
  <div v-if="lista.length" class="conceptos" data-testid="conceptos">
    <ul>
      <li v-for="(c, i) in lista" :key="i" :data-testid="`concepto-${i}`">
        <span class="nombre">{{ c.concepto }}</span>
        <span class="calculo">{{ cantidad(c.cantidad) }} × {{ dinero(c.precio) }}</span>
        <b class="importe">{{ dinero(importeConcepto(c)) }}</b>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { importeConcepto, normalizarConceptos } from '../conceptos';
import { dinero } from '../formato';
import type { ConceptoCotizacion } from '../tipos';

/** Renglones de una cotización: «Concepto · Cant. × Precio = Importe». El total lo muestra quien lo usa. */
const props = defineProps<{ conceptos?: ConceptoCotizacion[] | Record<string, ConceptoCotizacion> | null }>();

const lista = computed<ConceptoCotizacion[]>(() => normalizarConceptos(props.conceptos));
const cantidad = (n: number) => Number(n).toLocaleString('es-MX', { maximumFractionDigits: 2 });
</script>

<style scoped>
ul { list-style: none; margin: 4px 0; padding: 0; display: flex; flex-direction: column; border-top: 1px solid var(--border); }
li { display: grid; grid-template-columns: 1fr auto; column-gap: 10px; padding: 6px 0; border-bottom: 1px solid var(--border); font-size: 0.88rem; }
.nombre { grid-column: 1 / -1; font-weight: 600; overflow-wrap: anywhere; }
.calculo { color: var(--text-muted); font-size: 0.82rem; }
.importe { text-align: right; font-variant-numeric: tabular-nums; }
</style>
