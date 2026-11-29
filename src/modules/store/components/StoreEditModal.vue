<template>
  <div v-if="visible" class="se-overlay" @click.self="cerrar">
    <div class="se-modal" role="dialog" aria-modal="true" aria-labelledby="se-title">
      <header class="se-header">
        <h2 id="se-title">Editar mi tienda</h2>
        <button class="se-close" type="button" aria-label="Cerrar" @click="cerrar">✕</button>
      </header>

      <!-- Pestañas -->
      <nav class="se-tabs">
        <button
          v-for="t in TABS"
          :key="t.id"
          type="button"
          class="se-tab"
          :class="{ active: tab === t.id }"
          @click="tab = t.id"
        >
          {{ t.label }}
        </button>
      </nav>

      <form class="se-body" novalidate @submit.prevent="guardar">
        <!-- ============ DATOS ============ -->
        <section v-show="tab === 'datos'" class="se-section">
          <div class="se-imagenes">
            <div class="se-img-col">
              <span class="se-label">Portada</span>
              <div class="se-banner" @click="bannerInput?.click()">
                <img v-if="bannerPreview" :src="bannerPreview" alt="Portada" />
                <span v-else>＋ Subir portada</span>
              </div>
              <input ref="bannerInput" type="file" accept="image/*" hidden @change="onBanner" />
            </div>
            <div class="se-img-col logo">
              <span class="se-label">Logo</span>
              <div class="se-logo" @click="logoInput?.click()">
                <img v-if="logoPreview" :src="logoPreview" alt="Logo" />
                <span v-else>＋</span>
              </div>
              <input ref="logoInput" type="file" accept="image/*" hidden @change="onLogo" />
            </div>
          </div>

          <!-- ¿Qué ofrece? Cambia las herramientas del menú y qué ven los clientes -->
          <div class="se-campo" data-testid="editar-tipo-negocio">
            <span>¿Qué ofreces?</span>
            <div class="se-tipos" role="radiogroup" aria-label="Tipo de negocio">
              <label v-for="t in INFO_TIPOS_NEGOCIO" :key="t.id" class="se-tipo" :class="{ on: form.tipoNegocio === t.id }">
                <input v-model="form.tipoNegocio" type="radio" name="se-tipoNegocio" :value="t.id" :data-testid="'editar-tipo-' + t.id" />
                <span aria-hidden="true">{{ t.icono }}</span> {{ t.titulo }}
              </label>
            </div>
            <small v-if="form.tipoNegocio === 'servicios' && vendeProductos(tienda)" class="hint">
              Si cambias a «Servicios», tus artículos dejan de mostrarse a los clientes (no se borran: vuelven si regresas a Productos o Mixto).
            </small>
          </div>

          <label class="se-campo">
            <span>{{ ofreceServ && !vendeProd ? 'Nombre del negocio o profesional *' : 'Nombre de la tienda *' }}</span>
            <input v-model="form.nombreTienda" type="text" maxlength="60" :class="{ err: errores.nombreTienda }" />
            <small v-if="errores.nombreTienda">{{ errores.nombreTienda }}</small>
          </label>

          <label v-if="vendeProd" class="se-campo">
            <span>{{ ofreceServ ? 'Categoría de productos' : 'Categoría' }}</span>
            <select v-model="form.categoria">
              <option value="">Selecciona</option>
              <option v-for="c in categorias" :key="c.id" :value="c.nombre">{{ c.nombre }}</option>
            </select>
          </label>

          <label v-if="ofreceServ" class="se-campo">
            <span>Categoría de servicios *</span>
            <select v-model="form.categoriaServicio" :class="{ err: errores.categoriaServicio }" data-testid="editar-categoria-servicio">
              <option value="">Selecciona</option>
              <option v-for="c in CATEGORIAS_SERVICIO" :key="c.id" :value="c.id">{{ c.icono }} {{ c.nombre }}</option>
            </select>
            <small v-if="errores.categoriaServicio">{{ errores.categoriaServicio }}</small>
          </label>

          <label class="se-campo">
            <span>Descripción breve</span>
            <textarea v-model="form.descripcion" rows="3" maxlength="300"></textarea>
            <small class="hint">{{ form.descripcion.length }}/300</small>
          </label>

          <label class="se-campo">
            <span>Sobre la tienda / Blog</span>
            <textarea v-model="form.blog" rows="3" maxlength="600"></textarea>
          </label>

          <label v-if="ofreceServ" class="se-campo">
            <span>Especialidades</span>
            <input v-model="form.especialidadesTexto" type="text" maxlength="300" placeholder="Corte clásico, Barba, Degradado" data-testid="editar-especialidades" />
            <small class="hint">Sepáralas con comas.</small>
          </label>

          <label v-if="ofreceServ" class="se-campo">
            <span>Experiencia</span>
            <textarea v-model="form.experiencia" rows="3" maxlength="500" data-testid="editar-experiencia"></textarea>
          </label>
        </section>

        <!-- ============ CONTACTO ============ -->
        <section v-show="tab === 'contacto'" class="se-section">
          <label class="se-campo">
            <span>Teléfono *</span>
            <input
              v-model="form.telefono"
              type="tel"
              inputmode="numeric"
              maxlength="10"
              :class="{ err: errores.telefono }"
              @input="form.telefono = form.telefono.replace(/\D/g, '').slice(0, 10)"
            />
            <small v-if="errores.telefono">{{ errores.telefono }}</small>
            <small v-else class="hint">Es tu usuario para iniciar sesión.</small>
          </label>

          <label class="se-check">
            <input v-model="form.incluyeWhatsapp" type="checkbox" />
            Este número tiene WhatsApp
          </label>

          <label class="se-campo">
            <span>Correo electrónico</span>
            <input v-model="form.email" type="email" :class="{ err: errores.email }" />
            <small v-if="errores.email">{{ errores.email }}</small>
          </label>

          <div class="se-grid-2">
            <label class="se-campo">
              <span>Facebook</span>
              <input v-model="form.facebook" type="text" placeholder="usuario o enlace" />
            </label>
            <label class="se-campo">
              <span>Instagram</span>
              <input v-model="form.instagram" type="text" placeholder="@usuario" />
            </label>
          </div>

          <!-- Enlace opcional: con él, el icono del perfil lleva a la red -->
          <label v-if="form.facebook.trim()" class="se-check">
            <input v-model="form.conEnlaceFacebook" type="checkbox" />
            <span>Agregar enlace a mi página de Facebook</span>
          </label>
          <label v-if="form.conEnlaceFacebook && form.facebook.trim()" class="se-campo">
            <input v-model="form.facebookUrl" type="url" inputmode="url" placeholder="facebook.com/mi-tienda" />
            <em v-if="errores.facebookUrl" class="se-error">{{ errores.facebookUrl }}</em>
          </label>

          <label v-if="form.instagram.trim()" class="se-check">
            <input v-model="form.conEnlaceInstagram" type="checkbox" />
            <span>Agregar enlace a mi perfil de Instagram</span>
          </label>
          <label v-if="form.conEnlaceInstagram && form.instagram.trim()" class="se-campo">
            <input v-model="form.instagramUrl" type="url" inputmode="url" placeholder="instagram.com/mi-tienda" />
            <em v-if="errores.instagramUrl" class="se-error">{{ errores.instagramUrl }}</em>
          </label>
        </section>

        <!-- ============ UBICACIÓN ============ -->
        <section v-show="tab === 'ubicacion'" class="se-section">
          <div class="se-grid-2 calle">
            <label class="se-campo">
              <span>Calle *</span>
              <input v-model="form.calle" type="text" :class="{ err: errores.calle }" />
            </label>
            <label class="se-campo">
              <span>Número *</span>
              <input v-model="form.numero" type="text" :class="{ err: errores.numero }" />
            </label>
          </div>
          <div class="se-grid-2 calle">
            <!-- MUNICIPIO: se elige de la lista (no se escribe) -->
            <label class="se-campo">
              <span>Municipio *</span>
              <select :value="form.municipio" data-testid="editar-municipio" :class="{ err: errores.municipio }" @change="alElegirMunicipio(($event.target as HTMLSelectElement).value)">
                <option value="" disabled>Selecciona municipio</option>
                <!-- Una tienda que ya estaba en un municipio fuera de la lista lo conserva hasta que elija otro -->
                <option v-if="form.municipio && !municipios.some((m) => m.municipio === form.municipio)" :value="form.municipio">{{ form.municipio }}</option>
                <option v-for="m in municipios" :key="m.id" :value="m.municipio">{{ m.municipio }}</option>
              </select>
            </label>
            <!-- COLONIA: lista si el municipio tiene colonias, o texto libre -->
            <label class="se-campo" style="position: relative">
              <span>Colonia *</span>
              <input
                v-model="form.colonia"
                type="text"
                autocomplete="off"
                :placeholder="colonias.length ? 'Selecciona colonia' : 'Escribe tu colonia'"
                :class="{ err: errores.colonia }"
                @focus="mostrarColonias = true"
                @blur="mostrarColonias = false"
                @input="onColoniaInput"
              />
              <ul v-if="mostrarColonias && coloniasFiltradas.length" class="se-autocomplete">
                <li v-for="c in coloniasFiltradas" :key="c" @mousedown.prevent="seleccionarColonia(c)">{{ c }}</li>
              </ul>
            </label>
          </div>
          <div class="se-grid-2">
            <label class="se-campo">
              <span>C.P. *</span>
              <input v-model="form.cp" type="text" inputmode="numeric" maxlength="5" :class="{ err: errores.cp }" @input="onCpInput" />
              <small v-if="errores.cp">{{ errores.cp }}</small>
            </label>
            <label class="se-campo">
              <span>Estado *</span>
              <input v-model="form.estado" type="text" readonly :class="{ err: errores.estado }" />
            </label>
          </div>
          <div class="se-grid-2">
            <label class="se-campo">
              <span>País</span>
              <input v-model="form.pais" type="text" readonly />
            </label>
          </div>
          <small v-if="errores.direccion" class="se-error">{{ errores.direccion }}</small>
        </section>

        <!-- ============ VENTAS ============ -->
        <section v-show="tab === 'ventas'" class="se-section">
          <span class="se-label">Métodos de pago *</span>
          <div class="se-chips">
            <label v-for="mp in METODOS_PAGO" :key="mp" class="se-chip" :class="{ on: form.metodosPago.includes(mp) }">
              <input type="checkbox" :value="mp" v-model="form.metodosPago" />
              {{ mp }}
            </label>
          </div>
          <small v-if="errores.metodosPago" class="se-error">{{ errores.metodosPago }}</small>

          <div v-if="ofreceServ" class="se-campo" data-testid="editar-modalidad">
            <span>¿Dónde atiendes a tus clientes?</span>
            <div class="se-chips">
              <label v-for="m in MODALIDADES_ATENCION" :key="m" class="se-chip" :class="{ on: form.modalidadAtencion === m }">
                <input v-model="form.modalidadAtencion" type="radio" name="se-modalidad" :value="m" :data-testid="'editar-modalidad-' + m" />
                {{ ETIQUETA_MODALIDAD[m] }}
              </label>
            </div>
          </div>

          <label v-if="vendeProd" class="se-check">
            <input v-model="form.envioDomicilio" type="checkbox" />
            Hago envíos a domicilio
          </label>

          <div v-if="mostrarZonas" class="se-campo">
            <span>{{ ofreceServ ? (vendeProd ? 'Zonas de entrega y cobertura' : 'Zonas de cobertura') : 'Zonas de entrega' }}</span>
            <div class="se-zonas">
              <span v-for="(z, i) in form.zonasEntrega" :key="i" class="se-zona">
                {{ z }}
                <button type="button" aria-label="Quitar zona" @click="form.zonasEntrega.splice(i, 1)">✕</button>
              </span>
            </div>
            <div class="se-zona-add">
              <input v-model="nuevaZona" type="text" placeholder="Ej. Centro, Ameca" @keydown.enter.prevent="agregarZona" />
              <button type="button" class="se-btn-sec" @click="agregarZona">Agregar</button>
            </div>
          </div>
        </section>

        <!-- ============ HORARIO ============ -->
        <section v-show="tab === 'horario'" class="se-section">
          <p class="hint">Deja vacío el día que no abres.</p>
          <label class="se-check">
            <input v-model="mismoEntreSemana" type="checkbox" data-testid="horario-mismo" @change="alCambiarMismo" />
            <span>Mismo horario de lunes a viernes</span>
          </label>
          <label v-if="mismoEntreSemana" class="se-check">
            <input v-model="incluirFinDeSemana" type="checkbox" data-testid="horario-fin" @change="alCambiarFinDeSemana" />
            <span>Sábado y domingo con el mismo horario</span>
          </label>
          <div v-for="dia in diasVisibles" :key="dia" class="se-dia" :data-testid="`dia-${dia}`">
            <span class="se-dia-nombre">{{ etiquetaDia(dia) }}</span>
            <input v-model="form.horario[dia].inicio" type="time" aria-label="Apertura" />
            <span class="se-sep">a</span>
            <input v-model="form.horario[dia].fin" type="time" aria-label="Cierre" />
            <button
              v-if="form.horario[dia].inicio || form.horario[dia].fin"
              type="button"
              class="se-link"
              @click="form.horario[dia] = { inicio: '', fin: '' }"
            >
              Cerrado
            </button>
          </div>
          <small v-if="errores.horario" class="se-error">{{ errores.horario }}</small>
        </section>

        <p v-if="errorGeneral" class="se-error se-error-general">{{ errorGeneral }}</p>

        <footer class="se-footer">
          <button type="button" class="se-btn-sec" :disabled="guardando" @click="cerrar">Cancelar</button>
          <button type="submit" class="se-btn-pri" :disabled="guardando">
            {{ guardando ? 'Guardando...' : 'Guardar cambios' }}
          </button>
        </footer>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, watch, onMounted, computed } from 'vue';
import { useTiendas, type Tienda } from '@/composables/useTiendas';
import { obtenerCategorias, type CategoriaData } from '@/composables/useCategorias';
import { obtenerMunicipios, obtenerPueblosPorMunicipio, tieneAlcance, type MunicipioData } from '@/composables/useLugar';
import { buscarPorCP, coloniasPorMunicipio } from '@/composables/useCodigoPostal';
import { cpDeColonia } from '@/composables/coloniasLocales';
import { uploadStoreLogo, uploadStoreBanner } from '@/composables/useStorage';
import { eliminarImagenes } from '@/composables/useCloudinary';
import { esEnlaceValido, normalizarEnlace } from '@/utils/enlaces';
import { useHorarioRapido } from '@/composables/useHorarioRapido';
import { tiendasDelTelefono, MAX_TIENDAS_POR_TELEFONO, MENSAJE_LIMITE_TIENDAS } from '@/composables/cuentaTienda';
import { recortarFoto } from '@/utils/recortarFoto';
import { CATEGORIAS_SERVICIO, MODALIDADES_ATENCION, nombreCategoriaServicio, type TipoNegocio, type ModalidadAtencion } from '@/modules/servicios/tipos';
import { INFO_TIPOS_NEGOCIO, ETIQUETA_MODALIDAD, tipoDeTienda, modalidadDe, vendeProductos, ofreceServicios, atiendeADomicilio, envioDomicilioDe, listaDeTexto } from '@/modules/servicios/negocio';

/**
 * Edición de los datos de la tienda por su dueña o dueño.
 * Emite `saved` con los cambios ya guardados en Firebase.
 */
const props = defineProps<{ visible: boolean; tienda: Tienda }>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'saved', cambios: Partial<Tienda>): void }>();

const { actualizarTienda } = useTiendas();

type TabId = 'datos' | 'contacto' | 'ubicacion' | 'ventas' | 'horario';
const TABS = computed<{ id: TabId; label: string }[]>(() => [
  { id: 'datos', label: 'Datos' },
  { id: 'contacto', label: 'Contacto' },
  { id: 'ubicacion', label: 'Ubicación' },
  { id: 'ventas', label: ofreceServ.value && !vendeProd.value ? 'Atención' : 'Ventas' },
  { id: 'horario', label: 'Horario' },
]);
const tab = ref<TabId>('datos');

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const METODOS_PAGO = ['Efectivo', 'Tarjeta', 'Transferencia'];

const categorias = ref<CategoriaData[]>([]);

/* ---------- municipios y colonias (mismo criterio que el registro) ---------- */
const municipios = ref<MunicipioData[]>([]);
const municipiosFiltrados = ref<MunicipioData[]>([]);
const colonias = ref<string[]>([]);
const coloniasFiltradas = ref<string[]>([]);
const mostrarMunicipios = ref(false);
const mostrarColonias = ref(false);

onMounted(async () => {
  categorias.value = await obtenerCategorias();
  municipios.value = (await obtenerMunicipios()).filter(tieneAlcance);
  municipiosFiltrados.value = municipios.value;
  // Si ya hay municipio (tienda existente), carga sus colonias para el desplegable
  if (form.municipio) await cargarColonias(form.municipio);
});

async function cargarColonias(municipio: string) {
  // 1) colonias guardadas del municipio (si el admin las curó)
  const guardadas = await obtenerPueblosPorMunicipio(municipio);
  colonias.value = guardadas;
  coloniasFiltradas.value = [...guardadas];
  // 2) si no hay, se traen por API (mejor esfuerzo); si falla, queda texto libre
  if (!guardadas.length) {
    const api = await coloniasPorMunicipio(municipio);
    if (api.length) {
      colonias.value = api;
      coloniasFiltradas.value = [...api];
    }
  }
}
function onMunicipioInput() {
  mostrarMunicipios.value = true;
  const val = form.municipio.toLowerCase();
  municipiosFiltrados.value = municipios.value.filter((m) => m.municipio.toLowerCase().includes(val));
}
async function alElegirMunicipio(nombre: string) {
  const m = municipios.value.find((x) => x.municipio === nombre);
  if (m) await seleccionarMunicipio(m);
}
async function seleccionarMunicipio(m: MunicipioData) {
  form.municipio = m.municipio;
  form.estado = m.estado || 'Jalisco';
  mostrarMunicipios.value = false;
  form.colonia = '';
  await cargarColonias(m.municipio);
}
function onColoniaInput() {
  mostrarColonias.value = true;
  autocompletarCpPorColonia(); // también si escribió el nombre completo sin abrir la lista
  const val = form.colonia.toLowerCase();
  coloniasFiltradas.value = colonias.value.filter((c) => c.toLowerCase().includes(val));
}

/**
 * Colonia elegida → C.P. escrito solo, con el catálogo guardado en la app
 * (`coloniasLocales.ts`), que cubre los 125 municipios de Jalisco. Si de esa
 * colonia no se puede afirmar el C.P. —no está en el catálogo, o el padrón le da
 * varios— se respeta el que ya tenga la tienda; el campo sigue siendo editable.
 */
async function autocompletarCpPorColonia() {
  const colonia = form.colonia;
  const cp = await cpDeColonia(form.municipio, colonia);
  // si mientras se leía el catálogo ya eligió otra, esta respuesta ya no aplica
  if (!cp || form.colonia !== colonia) return;
  form.cp = cp;
  delete errores.cp;
}

function seleccionarColonia(c: string) {
  form.colonia = c;
  autocompletarCpPorColonia();
  mostrarColonias.value = false;
}
async function onCpInput() {
  form.cp = form.cp.replace(/\D/g, '').slice(0, 5);
  if (form.cp.length !== 5) return;
  const info = await buscarPorCP(form.cp);
  if (!info) return;
  if (info.colonias.length) {
    colonias.value = info.colonias;
    coloniasFiltradas.value = [...info.colonias];
  }
  if (info.municipio) {
    const existe = municipios.value.find((m) => m.municipio.toLowerCase() === info.municipio.toLowerCase());
    if (existe) form.municipio = existe.municipio;
  }
}

/* ---------- formulario ---------- */
const horarioVacio = () =>
  Object.fromEntries(DIAS.map((d) => [d, { inicio: '', fin: '' }])) as Record<string, { inicio: string; fin: string }>;

const form = reactive({
  nombreTienda: '',
  tipoNegocio: 'productos' as TipoNegocio,
  categoriaServicio: '',
  modalidadAtencion: 'local' as ModalidadAtencion,
  especialidadesTexto: '',
  experiencia: '',
  categoria: '',
  descripcion: '',
  blog: '',
  telefono: '',
  incluyeWhatsapp: false,
  email: '',
  facebook: '',
  instagram: '',
  conEnlaceFacebook: false,
  facebookUrl: '',
  conEnlaceInstagram: false,
  instagramUrl: '',
  calle: '',
  numero: '',
  colonia: '',
  cp: '',
  municipio: '',
  estado: 'Jalisco',
  pais: 'México',
  metodosPago: [] as string[],
  envioDomicilio: false,
  zonasEntrega: [] as string[],
  horario: horarioVacio(),
});

/** Qué herramientas le tocan según lo que ofrece */
const vendeProd = computed(() => vendeProductos(form));
const ofreceServ = computed(() => ofreceServicios(form));
const mostrarZonas = computed(
  () => (vendeProd.value && form.envioDomicilio) || (ofreceServ.value && atiendeADomicilio(form.modalidadAtencion)),
);

// Casillas "mismo horario de lunes a viernes" / "sábado y domingo igual": se marcan
// solas según el horario guardado, con el lunes como referencia (useHorarioRapido.ts)
const { mismoEntreSemana, incluirFinDeSemana, alCambiarMismo, alCambiarFinDeSemana, diasVisibles, etiquetaDia } =
  useHorarioRapido(() => form.horario);

function cargarDesde(t: Tienda) {
  form.nombreTienda = t.nombreTienda || '';
  form.tipoNegocio = tipoDeTienda(t);
  form.categoriaServicio = t.categoriaServicio || '';
  form.modalidadAtencion = modalidadDe(t);
  form.especialidadesTexto = (t.especialidades || []).join(', ');
  form.experiencia = t.experiencia || '';
  form.categoria = t.categoria || '';
  form.descripcion = t.descripcion || '';
  form.blog = t.blog || '';
  form.telefono = String(t.telefono || '');
  form.incluyeWhatsapp = !!t.incluyeWhatsapp;
  form.email = t.email || '';
  form.facebook = t.facebook || '';
  form.instagram = t.instagram || '';
  // La casilla se marca sola si la tienda ya tenía enlace guardado
  form.facebookUrl = (t as any).facebookUrl || '';
  form.conEnlaceFacebook = !!form.facebookUrl;
  form.instagramUrl = (t as any).instagramUrl || '';
  form.conEnlaceInstagram = !!form.instagramUrl;
  form.calle = t.calle || '';
  form.numero = String(t.numero || '');
  form.colonia = t.colonia || '';
  form.cp = String(t.cp || '');
  form.municipio = t.municipio || '';
  form.estado = t.estado || 'Jalisco';
  form.pais = t.pais || 'México';
  if (form.municipio) cargarColonias(form.municipio);
  form.metodosPago = [...(t.metodosPago || [])];
  form.envioDomicilio = !!t.envioDomicilio;
  form.zonasEntrega = [...(t.zonasEntrega || [])];
  const h = horarioVacio();
  for (const d of DIAS) if (t.horario?.[d]) h[d] = { inicio: t.horario[d].inicio || '', fin: t.horario[d].fin || '' };
  form.horario = h;
  logoPreview.value = t.logoUrl || '';
  bannerPreview.value = t.bannerUrl || '';
  logoFile.value = null;
  bannerFile.value = null;
  errorGeneral.value = '';
  Object.keys(errores).forEach((k) => delete errores[k]);
  tab.value = 'datos';
}

/* ---------- imágenes ---------- */
const logoInput = ref<HTMLInputElement | null>(null);
const bannerInput = ref<HTMLInputElement | null>(null);
const logoFile = ref<File | null>(null);
const bannerFile = ref<File | null>(null);
const logoPreview = ref('');
const bannerPreview = ref('');

async function tomarImagen(e: Event, destino: 'logo' | 'banner') {
  const input = e.target as HTMLInputElement;
  const elegida = input.files?.[0];
  if (!elegida) return;
  if (!elegida.type.startsWith('image/')) return (errorGeneral.value = 'El archivo debe ser una imagen.');
  if (elegida.size > 5 * 1024 * 1024) return (errorGeneral.value = 'La imagen no debe pesar más de 5 MB.');
  errorGeneral.value = '';
  // Recorte básico: el logo es cuadrado y el banner panorámico
  const file = await recortarFoto(elegida, destino === 'logo' ? '1:1' : '3:1');
  if (!file) {
    input.value = '';
    return;
  }
  const url = URL.createObjectURL(file);
  if (destino === 'logo') { logoFile.value = file; logoPreview.value = url; }
  else { bannerFile.value = file; bannerPreview.value = url; }
}
const onLogo = (e: Event) => tomarImagen(e, 'logo');
const onBanner = (e: Event) => tomarImagen(e, 'banner');

/* ---------- zonas ---------- */
const nuevaZona = ref('');
function agregarZona() {
  const z = nuevaZona.value.trim();
  if (!z) return;
  if (!form.zonasEntrega.some((x) => x.toLowerCase() === z.toLowerCase())) form.zonasEntrega.push(z);
  nuevaZona.value = '';
}

/* ---------- validación y guardado ---------- */
const errores = reactive<Record<string, string>>({});
const errorGeneral = ref('');
const guardando = ref(false);

function validar(): TabId | null {
  Object.keys(errores).forEach((k) => delete errores[k]);
  let primeraTab: TabId | null = null;
  const marca = (campo: string, msg: string, t: TabId) => {
    errores[campo] = msg;
    if (!primeraTab) primeraTab = t;
  };

  if (form.nombreTienda.trim().length < 3) marca('nombreTienda', 'El nombre debe tener al menos 3 caracteres.', 'datos');
  if (!/^\d{10}$/.test(form.telefono)) marca('telefono', 'El teléfono debe tener 10 dígitos.', 'contacto');
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) marca('email', 'Correo no válido.', 'contacto');
  // El enlace acaba en un href público: si lo pide, tiene que servir
  if (form.conEnlaceFacebook && form.facebook.trim() && !esEnlaceValido(form.facebookUrl))
    marca('facebookUrl', 'Escribe una dirección válida (ej. facebook.com/mi-tienda).', 'contacto');
  if (form.conEnlaceInstagram && form.instagram.trim() && !esEnlaceValido(form.instagramUrl))
    marca('instagramUrl', 'Escribe una dirección válida (ej. instagram.com/mi-tienda).', 'contacto');

  const dir: Array<[keyof typeof form, string]> = [['calle', 'calle'], ['numero', 'número'], ['colonia', 'colonia'], ['municipio', 'municipio'], ['estado', 'estado']];
  const faltan = dir.filter(([k]) => !String(form[k]).trim()).map(([, n]) => n);
  if (faltan.length) {
    faltan.forEach((n) => (errores[dir.find(([, x]) => x === n)![0] as string] = ' '));
    marca('direccion', `Completa: ${faltan.join(', ')}.`, 'ubicacion');
  }
  if (!/^\d{5}$/.test(form.cp)) marca('cp', 'C.P. de 5 dígitos.', 'ubicacion');

  if (form.metodosPago.length === 0) marca('metodosPago', 'Selecciona al menos un método de pago.', 'ventas');
  if (ofreceServ.value && !form.categoriaServicio) marca('categoriaServicio', 'Elige la categoría de tus servicios.', 'datos');

  for (const d of DIAS) {
    const { inicio, fin } = form.horario[d];
    if ((inicio && !fin) || (!inicio && fin)) { marca('horario', `${d}: indica apertura y cierre.`, 'horario'); break; }
    if (inicio && fin && inicio >= fin) { marca('horario', `${d}: la apertura debe ser antes del cierre.`, 'horario'); break; }
  }
  return primeraTab;
}

async function guardar() {
  errorGeneral.value = '';
  const tabConError = validar();
  if (tabConError) {
    tab.value = tabConError;
    errorGeneral.value = 'Revisa los campos marcados.';
    return;
  }

  // Cambiar el celular no puede dejar a otro número con más del máximo de tiendas
  if (form.telefono !== String(props.tienda.telefono || '')) {
    const delNuevo = (await tiendasDelTelefono(form.telefono)).filter((t) => t.id !== props.tienda.tiendaId);
    if (delNuevo.length >= MAX_TIENDAS_POR_TELEFONO) {
      errores.telefono = MENSAJE_LIMITE_TIENDAS;
      tab.value = 'contacto';
      errorGeneral.value = 'Revisa los campos marcados.';
      return;
    }
  }

  guardando.value = true;
  try {
    const id = props.tienda.tiendaId!;
    const envioDomicilio = envioDomicilioDe(form.tipoNegocio, form.modalidadAtencion, form.envioDomicilio);
    const cambios: Partial<Tienda> = {
      nombreTienda: form.nombreTienda.trim(),
      tipoNegocio: form.tipoNegocio,
      // Una tienda de solo servicios usa la categoría de servicios como su categoría
      categoria: vendeProd.value ? form.categoria : nombreCategoriaServicio(form.categoriaServicio),
      // Datos propios de los servicios: solo si los ofrece (Firebase no admite undefined)
      ...(ofreceServ.value
        ? {
            modalidadAtencion: form.modalidadAtencion,
            categoriaServicio: form.categoriaServicio,
            especialidades: listaDeTexto(form.especialidadesTexto),
            experiencia: form.experiencia.trim(),
          }
        : {}),
      descripcion: form.descripcion.trim(),
      blog: form.blog.trim(),
      telefono: form.telefono,
      incluyeWhatsapp: form.incluyeWhatsapp,
      email: form.email.trim(),
      facebook: form.facebook.trim(),
      instagram: form.instagram.trim(),
      facebookUrl: form.conEnlaceFacebook ? normalizarEnlace(form.facebookUrl) || '' : '',
      instagramUrl: form.conEnlaceInstagram ? normalizarEnlace(form.instagramUrl) || '' : '',
      calle: form.calle.trim(),
      numero: form.numero.trim(),
      colonia: form.colonia.trim(),
      cp: form.cp,
      municipio: form.municipio.trim(),
      estado: form.estado.trim(),
      pais: form.pais.trim(),
      metodosPago: [...form.metodosPago],
      envioDomicilio,
      zonasEntrega: envioDomicilio ? [...form.zonasEntrega] : [],
      horario: JSON.parse(JSON.stringify(form.horario)),
    };
    // Se recuerda lo que había para borrarlo DESPUÉS de guardar lo nuevo
    const logoAnterior = props.tienda.logoUrl;
    const bannerAnterior = props.tienda.bannerUrl;
    if (logoFile.value) cambios.logoUrl = await uploadStoreLogo(logoFile.value, id);
    if (bannerFile.value) cambios.bannerUrl = await uploadStoreBanner(bannerFile.value, id);

    await actualizarTienda(id, cambios);

    // Ya guardado: la imagen vieja ya no la referencia nadie. Si se borrara
    // antes y el guardado fallara, la tienda se quedaría sin logo.
    void eliminarImagenes([
      cambios.logoUrl && cambios.logoUrl !== logoAnterior ? logoAnterior : null,
      cambios.bannerUrl && cambios.bannerUrl !== bannerAnterior ? bannerAnterior : null,
    ]);

    emit('saved', cambios);
  } catch (e: any) {
    errorGeneral.value = e?.message || 'No se pudieron guardar los cambios.';
  } finally {
    guardando.value = false;
  }
}

function cerrar() {
  if (!guardando.value) emit('close');
}

// Al abrir (o cambiar de tienda) se cargan los datos. Va al final: usa refs declaradas arriba.
watch(
  () => [props.visible, props.tienda] as const,
  ([v, t]) => {
    if (v && t) cargarDesde(t);
  },
  { immediate: true },
);
</script>

<style scoped>
.se-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 2000;
  padding: 0;
}
.se-modal {
  width: 100%;
  max-width: 560px;
  max-height: 92vh;
  background: var(--surface);
  border-radius: 20px 20px 0 0;
  display: flex;
  flex-direction: column;
  box-shadow: 0 -8px 30px rgba(0, 0, 0, 0.25);
  animation: se-in 0.22s ease;
}
@keyframes se-in {
  from { transform: translateY(30px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}
@media (min-width: 700px) {
  .se-overlay { align-items: center; padding: 1rem; }
  .se-modal { border-radius: 20px; max-height: 88vh; }
}

.se-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.9rem 1.1rem 0.5rem;
}
.se-header h2 { margin: 0; font-size: 1.15rem; color: var(--brand-blue-text); }
.se-close {
  width: 34px; height: 34px; border: none; border-radius: 50%;
  background: var(--surface-2); cursor: pointer; font-size: 0.9rem; padding: 0;
}

.se-tabs {
  display: flex; gap: 4px; padding: 0 0.75rem 0.5rem; overflow-x: auto; scrollbar-width: none;
}
.se-tabs::-webkit-scrollbar { display: none; }
.se-tab {
  flex: 1 0 auto; padding: 7px 12px; border: none; border-radius: 999px;
  background: var(--surface-2); color: var(--text-muted); font-size: 0.82rem; font-weight: 600; cursor: pointer; white-space: nowrap;
}
.se-tab.active { background: var(--color-bg-blue-ligth); color: var(--on-primary); }

.se-body { overflow-y: auto; padding: 0.5rem 1.1rem 1rem; display: flex; flex-direction: column; gap: 0.75rem; }
.se-section { display: flex; flex-direction: column; gap: 0.75rem; }

.se-label { font-size: 0.8rem; font-weight: 600; color: var(--text); }
.se-campo { display: flex; flex-direction: column; gap: 4px; font-size: 0.8rem; color: var(--text); min-width: 0; }
.se-campo span { font-weight: 600; }
.se-campo input, .se-campo select, .se-campo textarea {
  width: 100%; padding: 0.65rem 0.75rem; border: 1px solid var(--border); border-radius: 10px;
  font-size: 16px; box-sizing: border-box; background: var(--surface); font-family: inherit;
}
.se-campo input:focus, .se-campo select:focus, .se-campo textarea:focus {
  outline: none; border-color: var(--brand-blue-text); box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-bg-blue-ligth) 15%, transparent);
}
.se-campo input.err, .se-campo select.err { border-color: #e74c3c; }
.se-campo small, .hint { color: var(--text-muted); font-size: 0.75rem; }
.se-campo small:not(.hint) { color: #c0392b; }
.se-autocomplete {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  z-index: 20;
  margin: 2px 0 0;
  padding: 4px 0;
  list-style: none;
  max-height: 200px;
  overflow-y: auto;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
}
.se-autocomplete li {
  padding: 8px 12px;
  cursor: pointer;
  font-size: 0.85rem;
  color: var(--text);
}
.se-autocomplete li:hover {
  background: var(--surface-2);
}
.se-error { color: #c0392b; font-size: 0.82rem; }
.se-error-general { margin: 0; padding: 8px 10px; background: var(--peligro-fondo); border-radius: 8px; color: var(--peligro-texto); }

.se-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.se-grid-2.calle { grid-template-columns: 2fr 1fr; }

.se-check { display: flex; align-items: center; gap: 8px; font-size: 0.88rem; color: var(--text); cursor: pointer; }
.se-check input { width: 16px; height: 16px; accent-color: var(--brand-blue-text); }

.se-chips { display: flex; gap: 8px; flex-wrap: wrap; }
.se-chip {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px;
  border: 1px solid var(--border); font-size: 0.85rem; cursor: pointer; user-select: none;
}
.se-chip input { display: none; }
.se-chip.on { background: var(--color-bg-blue-ligth); border-color: var(--brand-blue-text); color: var(--on-primary); }

.se-zonas { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0; }
.se-zona {
  display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px;
  background: var(--brand-blue-soft); color: var(--brand-blue-text); font-size: 0.82rem;
}
.se-zona button { border: none; background: transparent; color: var(--brand-blue-text); cursor: pointer; padding: 0; font-size: 0.75rem; }
.se-zona-add { display: flex; gap: 8px; }
.se-zona-add input {
  flex: 1; padding: 0.6rem 0.75rem; border: 1px solid var(--border); border-radius: 10px; font-size: 16px; min-width: 0;
}

.se-dia { display: grid; grid-template-columns: 90px 1fr auto 1fr auto; align-items: center; gap: 6px; font-size: 0.85rem; }
.se-dia input { padding: 0.45rem 0.5rem; border: 1px solid var(--border); border-radius: 8px; font-size: 14px; min-width: 0; }
.se-dia-nombre { font-weight: 600; color: var(--text); }
.se-sep { color: var(--text-muted); }
.se-link { border: none; background: none; color: var(--brand-blue-text); font-size: 0.78rem; cursor: pointer; padding: 0 4px; }

.se-imagenes { display: grid; grid-template-columns: 1fr 110px; gap: 10px; align-items: end; }
.se-img-col { display: flex; flex-direction: column; gap: 4px; }
.se-banner {
  height: 110px; border-radius: 12px; border: 2px dashed var(--border); background: var(--surface-2); overflow: hidden;
  display: flex; align-items: center; justify-content: center; color: var(--brand-blue-text); font-weight: 600; cursor: pointer;
}
.se-banner img { width: 100%; height: 100%; object-fit: cover; }
.se-logo {
  width: 100px; height: 100px; border-radius: 50%; border: 2px dashed var(--border); background: var(--surface-2); overflow: hidden;
  display: flex; align-items: center; justify-content: center; color: var(--brand-blue-text); font-size: 1.5rem; cursor: pointer;
}
.se-logo img { width: 100%; height: 100%; object-fit: cover; }

.se-footer { display: flex; gap: 8px; padding-top: 0.5rem; border-top: 1px solid #eef1f5; }
.se-btn-pri, .se-btn-sec { flex: 1; height: 42px; border-radius: 10px; font-weight: 700; font-size: 0.92rem; cursor: pointer; }
.se-btn-pri { border: none; background: var(--color-bg-blue-ligth); color: var(--on-primary); }
.se-btn-sec { border: 1px solid var(--border); background: var(--surface); color: var(--text); }
.se-btn-pri:disabled, .se-btn-sec:disabled { opacity: 0.6; cursor: not-allowed; }

@media (max-width: 480px) {
  .se-grid-2 { grid-template-columns: 1fr; }
  .se-grid-2.calle { grid-template-columns: 2fr 1fr; }
  .se-imagenes { grid-template-columns: 1fr 90px; }
  .se-logo { width: 84px; height: 84px; }
  .se-dia { grid-template-columns: 80px 1fr auto 1fr auto; }
}

/* Casilla "Agregar enlace" de las redes */
.se-check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0.35rem 0;
  font-size: 0.85rem;
  color: var(--text-muted);
  cursor: pointer;
}
.se-check input {
  width: 1rem;
  height: 1rem;
  accent-color: var(--brand-blue-text);
}

.se-tipos { display: flex; flex-wrap: wrap; gap: 8px; }
.se-tipo {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border: 1.5px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text);
  font-weight: 600;
  cursor: pointer;
}
.se-tipo input { position: absolute; opacity: 0; pointer-events: none; }
.se-tipo.on { border-color: var(--brand-blue-text); background: var(--brand-blue-soft); color: var(--brand-blue-text); }
.se-tipo:has(input:focus-visible) { outline: 2px solid var(--brand-blue-text); outline-offset: 2px; }
</style>
