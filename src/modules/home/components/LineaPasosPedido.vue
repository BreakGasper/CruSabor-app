<template>
  <div class="linea-pasos-wrap">
    <ol class="linea-pasos" data-testid="linea-pasos">
      <li
        v-for="(paso, i) in pasos"
        :key="paso.estatus"
        class="step"
        :class="{
          done: paso.alcanzado,
          current: paso.actual,
          pendiente: !paso.alcanzado,
          cancelado: paso.estatus === 'Cancelado',
          'conector-activo': i > 0 && paso.alcanzado,
        }"
        :aria-current="paso.actual ? 'step' : undefined"
        :data-testid="`paso-${paso.estatus}`"
      >
        <span class="step-dot" aria-hidden="true">{{ paso.estatus === 'Cancelado' ? '✖' : paso.alcanzado ? '✓' : '' }}</span>
        <span class="step-label" aria-hidden="true">{{ paso.etiqueta }}</span>
        <span class="step-hora" :data-testid="`hora-${paso.estatus}`" aria-hidden="true">{{ paso.hora || '—' }}</span>
        <span class="visually-hidden">{{ paso.lector }}</span>
      </li>
    </ol>

    <p v-if="textoCancelar" class="tiempo tiempo-ok" data-testid="tiempo-cancelar">
      ⏱ {{ textoCancelar }}
    </p>
    <p v-else-if="textoAtencion" class="tiempo tiempo-aviso" data-testid="tiempo-atencion">
      ⏳ {{ textoAtencion }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import {
  clientePuedeCancelar,
  fechaPedido,
  tiempoRestanteCancelacionCliente,
  tiempoRestanteAtencion,
  tiendasDelPedido,
  formatoTiempoRestante,
  type EstatusPedido,
  type Pedido,
} from "@/composables/usePedidos";

const props = defineProps<{ pedido: Pedido; ahora: Date }>();

const ZONA = "America/Mexico_City";

const PASOS: { estatus: EstatusPedido; etiqueta: string }[] = [
  { estatus: "Preparacion", etiqueta: "Recibido" },
  { estatus: "Atendiendo", etiqueta: "Atendiendo" },
  { estatus: "Enviado", etiqueta: "Enviado" },
  { estatus: "Entregado", etiqueta: "Entregado" },
];

const fmtDia = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const fmtHora = new Intl.DateTimeFormat("es-MX", {
  timeZone: ZONA,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23", // 00:05 a medianoche (hour12:false daba 24:05 en algunos motores)
});
const fmtFechaCorta = new Intl.DateTimeFormat("es-MX", {
  timeZone: ZONA,
  day: "numeric",
  month: "short",
});

/** "hoy 14:32" o "12 may 14:32" (zona de México); null si la fecha no es válida */
function formatoHora(iso: string | number | undefined, ahora: Date): string | null {
  if (iso === undefined || iso === null || iso === "" || iso === 0) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const hora = fmtHora.format(d);
  if (fmtDia.format(d) === fmtDia.format(ahora)) return `hoy ${hora}`;
  return `${fmtFechaCorta.format(d).replace(/\./g, "")} ${hora}`;
}

/** Hora de un paso: la primera vez que se llegó a él (si varias tiendas avanzan, cuenta la primera) */
const fechaDe = (estatus: EstatusPedido): string | undefined =>
  props.pedido.historial?.find((h) => h.estatus === estatus)?.fecha;
/** «Cancelado» global ocurre cuando cancela la ÚLTIMA tienda: cuenta la última cancelación */
const fechaCancelacion = (): string | undefined => {
  const h = props.pedido.historial?.filter((x) => x.estatus === "Cancelado");
  return h?.length ? h[h.length - 1].fecha : undefined;
};

interface PasoVista {
  estatus: EstatusPedido;
  etiqueta: string;
  alcanzado: boolean;
  actual: boolean;
  hora: string | null;
  lector: string;
}

const pasos = computed<PasoVista[]>(() => {
  const p = props.pedido;
  const cancelado = p.estatus === "Cancelado";
  const idxActual = PASOS.findIndex((x) => x.estatus === p.estatus);

  const horaDe = (estatus: EstatusPedido) =>
    formatoHora(
      estatus === "Cancelado"
        ? fechaCancelacion()
        : (fechaDe(estatus) ?? (estatus === "Preparacion" ? fechaPedido(p) : undefined)),
      props.ahora,
    );

  let base: PasoVista[];
  if (cancelado) {
    // Solo los pasos que se alcanzaron antes de cancelar (Recibido siempre)
    base = PASOS.filter((x) => x.estatus === "Preparacion" || fechaDe(x.estatus)).map((x) => ({
      ...x,
      alcanzado: true,
      actual: false,
      hora: horaDe(x.estatus),
      lector: "",
    }));
    base.push({
      estatus: "Cancelado",
      etiqueta: "Cancelado",
      alcanzado: true,
      actual: true,
      hora: horaDe("Cancelado"),
      lector: "",
    });
  } else {
    const actual = Math.max(0, idxActual);
    base = PASOS.map((x, i) => ({
      ...x,
      alcanzado: i <= actual,
      actual: i === actual,
      hora: i <= actual ? horaDe(x.estatus) : null,
      lector: "",
    }));
  }

  const total = base.length;
  return base.map((x, i) => ({
    ...x,
    lector: `Paso ${i + 1} de ${total}: ${x.etiqueta}, ${x.hora ?? (x.alcanzado ? "sin hora" : "pendiente")}`,
  }));
});

const textoCancelar = computed(() => {
  const p = props.pedido;
  if (!clientePuedeCancelar(p, props.ahora)) return null;
  const ms = tiempoRestanteCancelacionCliente(p, props.ahora);
  if (ms === null || ms <= 0) return null;
  return `Puedes cancelar sin hablar con la tienda · quedan ${formatoTiempoRestante(ms)}`;
});

const textoAtencion = computed(() => {
  const p = props.pedido;
  if (p.estatus === "Cancelado") return null;
  const restantes = tiendasDelPedido(p)
    .map((t) => tiempoRestanteAtencion(p, t, props.ahora))
    .filter((ms): ms is number => ms !== null && ms > 0);
  if (!restantes.length) return null;
  return `Si la tienda no lo atiende en ${formatoTiempoRestante(Math.min(...restantes))} se cancela solo`;
});
</script>

<style scoped>
.linea-pasos {
  list-style: none;
  padding: 0;
  margin: 0.5rem 0 0.75rem;
  display: flex;
  align-items: flex-start;
}
.step {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
  min-width: 0;
}
/* Conector hacia el paso anterior */
.step:not(:first-child)::before {
  content: "";
  position: absolute;
  top: 9px;
  right: 50%;
  width: 100%;
  height: 2px;
  background: var(--surface-2);
}
.step.conector-activo::before {
  background: var(--brand-blue-text);
}
.step.cancelado.conector-activo::before {
  background: var(--peligro-texto);
}
.step-dot {
  position: relative;
  z-index: 1;
  width: 20px;
  height: 20px;
  box-sizing: border-box;
  border-radius: 50%;
  border: 2px solid var(--surface-2);
  background: var(--surface);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.6rem;
  font-weight: 700;
}
.step.done .step-dot {
  background: var(--brand-blue-text);
  border-color: var(--brand-blue-text);
  color: var(--on-primary);
}
.step.current .step-dot {
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--brand-blue-text) 22%, transparent);
  transition: box-shadow 0.3s ease;
}
.step.cancelado .step-dot {
  background: var(--peligro-fondo);
  border-color: var(--peligro-texto);
  color: var(--peligro-texto);
  box-shadow: none;
}
.step-label {
  font-size: 0.75rem;
  color: var(--text-muted);
}
.step.done .step-label {
  color: var(--text);
  font-weight: 600;
}
.step.current .step-label {
  color: var(--brand-blue-text);
  font-weight: 700;
}
.step.cancelado .step-label,
.step.cancelado .step-hora {
  color: var(--peligro-texto);
}
.step-hora {
  font-size: 0.7rem;
  color: var(--text-muted);
}
.step.pendiente .step-dot {
  border-style: dashed; /* pendiente se distingue por la forma, no solo por el color */
  border-color: var(--text-muted);
}

.tiempo {
  margin: 0 0 0.75rem;
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 0.8rem;
  line-height: 1.4;
}
.tiempo-ok {
  background: var(--ok-fondo);
  color: var(--ok-texto);
}
.tiempo-aviso {
  background: var(--aviso-fondo);
  color: var(--aviso-texto);
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

/* Pantallas muy angostas: la línea pasa a vertical */
@media (max-width: 359px) {
  .linea-pasos {
    flex-direction: column;
    gap: 14px;
  }
  .step {
    flex-direction: row;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
    text-align: left;
  }
  .step:not(:first-child)::before {
    top: auto;
    bottom: 100%;
    right: auto;
    left: 9px;
    width: 2px;
    height: 14px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .step-dot {
    transition: none;
  }
}
</style>
