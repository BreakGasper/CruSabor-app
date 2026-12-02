<template>
  <div class="pantalla">
    <PageHeader title="Citas" :fallback="`/store/profile/${tiendaId}`" />

    <main v-if="!esDueno" class="contenido" data-testid="no-es-dueno">
      <p class="vacio">Inicia sesión como esta tienda para ver sus citas.</p>
      <button type="button" class="btn pri" @click="router.push('/store/login')">Iniciar sesión</button>
    </main>

    <main v-else class="contenido">
      <div class="vistas" role="group" aria-label="Vista">
        <button type="button" class="vista-btn" :class="{ on: vista === 'lista' }" data-vista="lista" :aria-pressed="vista === 'lista'" @click="cambiarVista('lista')">Lista</button>
        <button type="button" class="vista-btn" :class="{ on: vista === 'agenda' }" data-vista="agenda" :aria-pressed="vista === 'agenda'" @click="cambiarVista('agenda')">Agenda</button>
      </div>

      <section v-if="vista === 'agenda'" class="agenda" data-testid="agenda">
        <div class="agenda-nav">
          <button type="button" class="btn" data-nav="prev" aria-label="Semana anterior" @click="semanaRef = sumarDias(semanaRef, -7)">‹</button>
          <button type="button" class="btn" data-nav="hoy" @click="semanaRef = hoyFecha()">Hoy</button>
          <button type="button" class="btn" data-nav="next" aria-label="Semana siguiente" @click="semanaRef = sumarDias(semanaRef, 7)">›</button>
          <strong class="agenda-rango">{{ rangoSemana }}</strong>
          <label class="ver-canc"><input v-model="verCanceladas" type="checkbox" data-testid="ver-canceladas" /> Ver canceladas</label>
        </div>
        <p v-if="cargando" class="vacio">Cargando…</p>
        <div v-else class="semana">
          <section v-for="d in semana" :key="d.fecha" class="dia" :class="{ hoy: d.esHoy }" :data-dia="d.fecha">
            <h3 class="dia-cab">{{ fechaDia(d.fecha) }}<span v-if="d.esHoy" class="hoy-tag">Hoy</span></h3>
            <p v-if="!d.citas.length" class="dia-vacio">Sin citas</p>
            <article v-for="c in d.citas" :key="c.id" class="tarjeta" :class="{ abierta: abierta === c.id }" :data-cita="c.id">
              <button type="button" class="tarjeta-cuerpo" :aria-expanded="abierta === c.id" @click="abierta = abierta === c.id ? '' : c.id">
                <span class="hora">{{ c.inicio }}–{{ c.fin }}</span>
                <strong>{{ c.clienteNombre || 'Cliente' }}</strong>
                <small>{{ c.servicioNombre }}</small>
                <InsigniaEstado :tono="TONO_CITA[c.estado]" :texto="ETIQUETA_CITA[c.estado]" />
              </button>
              <div v-if="abierta === c.id" class="acciones">
                <button v-for="a in accionesDe(c)" :key="a.id" type="button" class="btn" :class="a.clase" :data-accion="a.id" @click="a.hacer(c)">{{ a.texto }}</button>
                <a v-if="enlaceWa(c)" :href="enlaceWa(c)" target="_blank" rel="noopener" class="btn wa">WhatsApp</a>
              </div>
            </article>
          </section>
        </div>
      </section>

      <template v-else>
      <!-- Calendario de próximas citas -->
      <CalendarioMes :mes="mes" :seleccionada="dia" :marcadas="diasConCitas" @cambiar-mes="mes = $event" @seleccionar="elegirDia" />

      <nav class="filtros" aria-label="Filtrar citas">
        <button v-for="f in filtros" :key="f.id" type="button" class="filtro" :class="{ on: filtro === f.id }" :data-filtro="f.id" @click="filtro = f.id">
          {{ f.texto }}<span class="cuenta">{{ f.cuenta }}</span>
        </button>
      </nav>

      <p v-if="cargando" class="vacio">Cargando…</p>
      <p v-else-if="!visibles.length" class="vacio" data-testid="sin-citas">{{ vacioTexto }}</p>

      <ul v-else class="lista">
        <li v-for="c in visibles" :key="c.id" class="cita" :data-cita="c.id">
          <header class="cita-cab">
            <div class="cita-titulo">
              <strong>{{ c.servicioNombre }}</strong>
              <small>{{ c.clienteNombre || 'Cliente' }}<template v-if="c.profesionalNombre"> · con {{ c.profesionalNombre }}</template></small>
            </div>
            <InsigniaEstado :tono="TONO_CITA[c.estado]" :texto="ETIQUETA_CITA[c.estado]" />
          </header>
          <p class="cuando">📅 {{ fechaDia(c.fecha) }} · {{ c.inicio }}–{{ c.fin }}</p>
          <ul class="datos">
            <li v-if="c.clienteTelefono">📞 {{ c.clienteTelefono }}</li>
            <li v-if="c.adomicilio">🏠 A domicilio: {{ c.direccion }}</li>
            <li v-if="c.comentarios">💬 {{ c.comentarios }}</li>
          </ul>
          <div class="acciones">
            <button v-for="a in accionesDe(c)" :key="a.id" type="button" class="btn" :class="a.clase" :data-accion="a.id" @click="a.hacer(c)">{{ a.texto }}</button>
            <a v-if="enlaceWa(c)" :href="enlaceWa(c)" target="_blank" rel="noopener" class="btn wa" data-testid="whatsapp">WhatsApp</a>
          </div>
        </li>
      </ul>
      </template>
    </main>

    <ReprogramarCitaModal :visible="!!reprogramando" :cita="reprogramando" @close="reprogramando = null" @saved="reprogramando = null" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Swal from 'sweetalert2';
import PageHeader from '@/components/PageHeader.vue';
import CalendarioMes from '../components/CalendarioMes.vue';
import InsigniaEstado from '../components/InsigniaEstado.vue';
import ReprogramarCitaModal from '../components/ReprogramarCitaModal.vue';
import { ahoraEnZona } from '../disponibilidad';
import { useRelojMinuto } from '@/composables/useRelojMinuto';
import { ETIQUETA_CITA, TONO_CITA, accionesDeCita, citaOcupaHorario } from '../estados';
import { esDuenoDeTienda } from '../sesion';
import { ErrorServicio, mensajeError } from '../catalogo';
import { cambiarEstadoCita, citaYaEmpezo, citasPorConfirmar, citasProximas, enlaceWhatsappCita, useCitasTienda } from '../agenda';
import { fechaDia } from '../formato';
import { agendaDeSemana, sumarDias } from '../agendaSemana';
import type { Cita, EstadoCita } from '../tipos';

const route = useRoute();
const router = useRouter();
const tiendaId = computed(() => String(route.params.id ?? ''));
const esDueno = computed(() => esDuenoDeTienda(tiendaId.value));
const { citas, cargando } = useCitasTienda(() => (esDueno.value ? tiendaId.value : undefined));

const mes = ref(ahoraEnZona().fecha.slice(0, 7));
const dia = ref('');
type FiltroId = 'confirmar' | 'proximas' | 'dia' | 'historial';
const filtro = ref<FiltroId>('proximas');
const reprogramando = ref<Cita | null>(null);

const CLAVE_VISTA = 'servicios.citas.vista';
type Vista = 'lista' | 'agenda';
function leerVista(): Vista {
  try {
    return localStorage.getItem(CLAVE_VISTA) === 'agenda' ? 'agenda' : 'lista';
  } catch {
    return 'lista';
  }
}
const vista = ref<Vista>(leerVista());
function cambiarVista(v: Vista) {
  vista.value = v;
  try {
    localStorage.setItem(CLAVE_VISTA, v);
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
}
const hoyFecha = () => ahoraEnZona().fecha;
const semanaRef = ref(hoyFecha());
const verCanceladas = ref(false);
const abierta = ref('');
const reloj = useRelojMinuto();
const semana = computed(() => (reloj.value, agendaDeSemana(citas.value, semanaRef.value, hoyFecha(), verCanceladas.value)));
const rangoSemana = computed(() => `${fechaDia(semana.value[0].fecha)} – ${fechaDia(semana.value[6].fecha)}`);

const activas = computed(() => citas.value.filter((c) => citaOcupaHorario(c.estado) && c.estado !== 'completada'));
const diasConCitas = computed(() => new Set(activas.value.map((c) => c.fecha)));
const delDia = computed(() => citas.value.filter((c) => c.fecha === dia.value));
const proximas = computed(() => citasProximas(citas.value, ahoraEnZona(), 60));
const porConfirmar = computed(() => citas.value.filter((c) => c.estado === 'pendiente'));
const historial = computed(() => [...citas.value].filter((c) => !citasProximas([c], ahoraEnZona(), 3650).length).reverse());

const filtros = computed(() => [
  { id: 'confirmar' as FiltroId, texto: 'Por confirmar', cuenta: citasPorConfirmar(citas.value) },
  { id: 'proximas' as FiltroId, texto: 'Próximas', cuenta: proximas.value.length },
  ...(dia.value ? [{ id: 'dia' as FiltroId, texto: fechaDia(dia.value), cuenta: delDia.value.length }] : []),
  { id: 'historial' as FiltroId, texto: 'Historial', cuenta: historial.value.length },
]);
const visibles = computed(() => ({ confirmar: porConfirmar.value, proximas: proximas.value, dia: delDia.value, historial: historial.value })[filtro.value]);
const vacioTexto = computed(() => ({ confirmar: 'No tienes citas por confirmar.', proximas: 'No hay citas próximas.', dia: 'Ese día no tienes citas.', historial: 'Todavía no hay historial.' })[filtro.value]);

function elegirDia(f: string) {
  dia.value = f;
  filtro.value = 'dia';
}

const enlaceWa = (c: Cita) => enlaceWhatsappCita(c.clienteTelefono, c, 'tienda');

async function seguro(accion: () => Promise<void>) {
  try {
    await accion();
  } catch (e: any) {
    await Swal.fire({ icon: 'warning', title: 'No se pudo actualizar', text: mensajeError(e) });
  }
}

async function cancelarORechazar(c: Cita, estado: EstadoCita) {
  const rechazar = estado === 'rechazada';
  const r = await Swal.fire({
    icon: 'warning',
    title: rechazar ? '¿Rechazar esta cita?' : '¿Cancelar esta cita?',
    input: 'text',
    inputPlaceholder: 'Motivo (opcional)',
    showCancelButton: true,
    confirmButtonText: rechazar ? 'Rechazar' : 'Cancelar cita',
    cancelButtonText: 'Volver',
    confirmButtonColor: '#d9534f',
  });
  if (r.isConfirmed) await seguro(() => cambiarEstadoCita(c.tiendaId, c.id, estado, 'tienda', String(r.value ?? '').trim() || undefined));
}

/** Botones que corresponden al estado de cada cita (solo los cambios permitidos), más reprogramar */
function accionesDe(c: Cita) {
  const textos: Partial<Record<EstadoCita, string>> = { confirmada: 'Confirmar', rechazada: 'Rechazar', cancelada: 'Cancelar', completada: 'Marcar completada' };
  const clase = (e: EstadoCita) => (e === 'confirmada' || e === 'completada' ? 'pri' : e === 'rechazada' || e === 'cancelada' ? 'peligro' : '');
  const lista = accionesDeCita(c.estado, 'tienda')
    .filter((e) => e !== 'completada' || citaYaEmpezo(c))
    .map((e) => ({
      id: e as string,
      texto: textos[e] ?? e,
      clase: clase(e),
      hacer: (x: Cita) => (e === 'rechazada' || e === 'cancelada' ? void cancelarORechazar(x, e) : void seguro(() => cambiarEstadoCita(x.tiendaId, x.id, e, 'tienda'))),
    }));
  if (c.estado === 'pendiente' || c.estado === 'confirmada') lista.push({ id: 'reprogramar', texto: 'Reprogramar', clase: '', hacer: (x: Cita) => void (reprogramando.value = x) });
  return lista;
}
</script>

<style scoped>
.pantalla { min-height: 100vh; background: var(--bg-page); }
.contenido { max-width: 760px; margin: 0 auto; padding: 14px 16px 40px; text-align: left; color: var(--text); display: flex; flex-direction: column; gap: 14px; }
.vacio { color: var(--text-muted); line-height: 1.5; margin: 6px 0; }
.filtros { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
.filtros::-webkit-scrollbar { display: none; }
.filtro, .vista-btn { flex: none; display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border: 1.5px solid var(--border); border-radius: 999px; background: var(--surface); color: var(--text); font: inherit; font-size: 0.85rem; font-weight: 600; cursor: pointer; text-transform: capitalize; }
.filtro.on, .vista-btn.on { border-color: var(--brand-blue-text); background: var(--brand-blue-soft); color: var(--brand-blue-text); }
.cuenta { padding: 0 7px; border-radius: 999px; background: var(--surface-2); color: var(--text); font-size: 0.75rem; }
.lista { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.cita { padding: 14px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); display: flex; flex-direction: column; gap: 8px; }
.cita-cab { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.cita-titulo { display: flex; flex-direction: column; gap: 2px; }
.cita-titulo small { color: var(--text-muted); }
.cuando { margin: 0; font-weight: 700; text-transform: capitalize; }
.datos { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; color: var(--text-muted); font-size: 0.85rem; }
.acciones { display: flex; flex-wrap: wrap; gap: 8px; }
.vistas { display: flex; gap: 8px; }
.agenda { display: flex; flex-direction: column; gap: 12px; }
.agenda-nav { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.agenda-rango { flex: 1; min-width: 140px; text-transform: capitalize; font-size: 0.9rem; }
.ver-canc { display: inline-flex; align-items: center; gap: 6px; font-size: 0.85rem; color: var(--text-muted); }
.semana { display: grid; grid-template-columns: 1fr; gap: 10px; }
.dia { padding: 10px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.dia.hoy { border-color: var(--brand-blue-text); background: var(--brand-blue-soft); }
.dia-cab { margin: 0; font-size: 0.9rem; text-transform: capitalize; display: flex; align-items: center; gap: 8px; }
.hoy-tag { padding: 1px 8px; border-radius: 999px; background: var(--brand-blue-text); color: var(--on-primary); font-size: 0.7rem; }
.dia-vacio { margin: 0; color: var(--text-muted); font-size: 0.8rem; }
.tarjeta { border: 1px solid var(--border); border-radius: 10px; background: var(--surface); display: flex; flex-direction: column; gap: 8px; padding-bottom: 0; }
.tarjeta.abierta { padding-bottom: 10px; }
.tarjeta-cuerpo { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 10px; border: 0; background: transparent; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
.tarjeta-cuerpo small { color: var(--text-muted); }
.tarjeta .acciones { padding: 0 10px; }
.hora { font-weight: 700; font-size: 0.85rem; }
@media (min-width: 900px) {
  .semana { grid-template-columns: repeat(7, minmax(150px, 1fr)); overflow-x: auto; }
}
.btn { padding: 8px 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2); color: var(--text); font: inherit; font-size: 0.85rem; font-weight: 700; cursor: pointer; text-decoration: none; }
.btn.pri { border-color: transparent; background: var(--color-bg-blue-ligth); color: var(--on-primary); }
.btn.peligro { border-color: transparent; background: var(--peligro-fondo); color: var(--peligro-texto); }
.btn.wa { border-color: transparent; background: var(--ok-fondo); color: var(--ok-texto); }
</style>
