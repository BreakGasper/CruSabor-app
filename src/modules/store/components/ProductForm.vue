<template>
  <div class="register-container" data-sin-recarga>
    <!-- Header -->
    <div class="register-header">
      <TopBarFija :titulo="isEdit ? 'Editar artículo' : 'Registrar artículo'" @back="intentarSalir" />
      <!-- Solo en npm run dev y al registrar (no al editar): no existe en el build de producción (src/dev/) -->
      <component :is="BotonDatosPrueba" v-if="BotonDatosPrueba && !isEdit" :al-llenar="llenarConDatosPrueba" />
      <h1 class="title">{{ isEdit ? 'Editar Artículo' : 'Registrar Artículo' }}</h1>
      <p class="subtitle">Rápido y fácil ✨</p>
      <div class="paso-y-vista">
        <div class="step-indicator">
          <span v-for="n in 3" :key="n" :class="{ active: step >= n }">{{
            n
          }}</span>
        </div>
        <!-- Vista previa de cómo lo verá un cliente, a un lado de los números de los pasos -->
        <button
          type="button"
          class="btn-vista-top"
          data-testid="abrir-vista-previa"
          aria-label="Ver vista previa del artículo"
          :disabled="!!fotoPorRecortar"
          @click="vistaPreviaAbierta = true"
        >
          <span aria-hidden="true">👁️</span> Vista previa
        </button>
      </div>
    </div>

    <!-- Card -->
    <div class="register-card">
      <!-- STEP 1 -->
      <div v-if="step === 1" class="step-container">
        <h2 class="card-title">
          <i class="fa-solid fa-box"></i> Datos Básicos
        </h2>

        <div class="form-group">
          <label><i class="fa-solid fa-tag"></i> Nombre Producto</label>
          <input
            v-model="form.nombre"
            type="text"
            class="form-input"
            placeholder="Nombre del artículo"
          />
        </div>

        <div class="form-group">
          <label><i class="fa-solid fa-align-left"></i> Descripción</label>
          <textarea
            v-model="form.descripcion"
            class="form-input"
            placeholder="Descripción breve"
          ></textarea>
        </div>

        <div class="form-group">
          <label><i class="fa-solid fa-image"></i> Imagen *</label>
          <div class="image-upload" @click="triggerFileInput">
            <input
              type="file"
              ref="fileInput"
              accept="image/*"
              @change="onImageSelected"
              hidden
            />
            <div v-if="form.url" class="image-preview-wrapper">
              <img :src="form.url" class="image-preview" />
              <button class="remove-btn" @click.stop="quitarImagenProducto">
                &times;
              </button>
            </div>

            <div v-else class="image-placeholder">
              <span>+</span>
            </div>
          </div>
          <button v-if="form.url" type="button" class="btn-recortar" data-testid="recortar-principal" @click="reeditarFotoPrincipal">
            ✂️ Recortar / ajustar foto
          </button>
          <small class="foto-ayuda">Al elegir tu foto podrás recortarla.</small>
        </div>

        <div class="button-row">
          <button
            v-if="isEdit"
            class="modern-button secondary"
            :disabled="guardando"
            @click="guardarCambios"
          >
            {{ guardando ? 'Guardando...' : 'Guardar' }}
          </button>
          <button class="modern-button" @click="nextStep">Siguiente</button>
        </div>
      </div>

      <!-- STEP 2 -->
      <div v-if="step === 2" class="step-container">
        <h2 class="card-title">
          <i class="fa-solid fa-dollar-sign"></i> Precio & Categoría
        </h2>

        <div class="form-row">
          <!-- Precio -->
          <div class="form-group flex-1">
            <label>Precio *</label>
            <input
              type="text"
              class="form-input"
              :value="precioDisplay"
              @keydown="onPrecioKeydown"
              @input="onPrecioInput"
              @focus="unformatPrecioDisplay"
              @blur="formatPrecioDisplay"
              placeholder="$0.00"
            />
          </div>

          <!-- Unidad de medida -->
          <div class="form-group flex-1">
            <label>Unidad de medida</label>
            <select v-model="form.unidadMedida" class="form-input">
              <option value="">Selecciona</option>
              <option value="pz">Pieza</option>
              <option value="paquete">Paquete</option>
              <option value="kg">Kilogramo</option>
              <option value="g">Gramo</option>
              <option value="l">Litro</option>
              <option value="ml">Mililitro</option>
              <option value="m">Metro</option>
              <option value="cm">Centímetro</option>
              <option value="unidad">Unidad</option>
            </select>
          </div>
        </div>

        <!-- Bajo pedido -->
        <div class="form-group por-pedido">
          <label class="por-pedido-label">
            <input type="checkbox" v-model="form.porPedido" class="por-pedido-check" />
            <span>
              <strong>Producto bajo pedido</strong>
              <small>
                Lo elaboras cuando el cliente lo pide. No se controla stock: siempre se puede agregar al carrito
                y el cliente verá "Atendiendo tu pedido" cuando pulses <em>Atender</em> en el pedido.
              </small>
            </span>
          </label>
        </div>

        <!-- Categoría -->
        <div class="form-group">
          <label>Categoría</label>
          <div class="custom-select-wrapper">
            <div class="custom-select" @click="toggleDropdown">
              {{ form.categoria || 'Selecciona' }}
            </div>
            <div v-if="showDropdown" class="dropdown-list">
              <div
                v-for="cat in categorias"
                :key="cat.id"
                class="dropdown-item"
                @click="selectCategoria(cat)"
              >
                {{ cat.nombre }}
              </div>
            </div>
          </div>
        </div>

        <div class="button-row">
          <button class="modern-button secondary" @click="prevStep">
            Anterior
          </button>
          <button
            v-if="isEdit"
            class="modern-button secondary"
            :disabled="guardando"
            @click="guardarCambios"
          >
            {{ guardando ? 'Guardando...' : 'Guardar' }}
          </button>
          <button class="modern-button" @click="nextStep">Siguiente</button>
        </div>
      </div>

      <!-- STEP 3 -->
      <div v-if="step === 3" class="step-container">
        <h2 class="card-title">
          <i class="fa-solid fa-gear"></i> Opciones Avanzadas
        </h2>

        <!-- ¿Crear variantes? (opcional) -->
        <div class="form-group variantes-switch">
          <label class="switch-fila" data-testid="switch-variantes">
            <input
              type="checkbox"
              role="switch"
              class="switch-input"
              :checked="usarVariantes"
              data-testid="switch-variantes-input"
              @change="alternarVariantes(($event.target as HTMLInputElement).checked, $event.target as HTMLInputElement)"
            />
            <span class="switch-pista" aria-hidden="true"></span>
            <span class="switch-texto">
              <strong>Crear variantes de este producto</strong>
              <small>Opcional</small>
            </span>
          </label>
          <p class="switch-leyenda" data-testid="leyenda-variantes">
            Si lo activas, se crearán más artículos (variantes) sobre la misma línea de este producto: por ejemplo otro
            color, tamaño o material, cada uno con su foto, precio y existencias. Si lo dejas apagado, se crea el
            artículo con lo básico y los datos de filtro (color, tamaño y material) se guardan como genéricos.
          </p>
        </div>

        <!-- Sin variantes: solo lo básico (código y existencias del artículo) -->
        <div v-if="!usarVariantes && varianteBase" class="form-group variante-simple" data-testid="bloque-sin-variantes">
          <label>Código y existencias</label>
          <div class="variante-card">
            <div class="form-group">
              <label>SKU (opcional)</label>
              <div style="display: flex; gap: 0.5rem; align-items: center">
                <input v-model="varianteBase.sku" type="text" class="form-input" placeholder="Código SKU" />
                <button type="button" class="circle-button" @click="abrirScanner(0)">📷</button>
              </div>
              <div v-if="scannerIndex === 0" id="scanner-0" style="width: 100%; margin-top: 0.5rem"></div>
            </div>

            <div v-if="form.porPedido" class="variante-row">
              <label>Bajo pedido: sin control de stock</label>
            </div>
            <template v-else>
              <div class="variante-row">
                <label>¿Tienes stock?</label>
                <input type="checkbox" v-model="varianteBase.tieneStock" class="stock-check" />
              </div>
              <div v-if="varianteBase.tieneStock" class="variante-row">
                <label>Stock disponible</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  inputmode="numeric"
                  v-model.number="varianteBase.stock"
                  class="form-input small-input stock-input"
                  placeholder="Cantidad disponible"
                />
              </div>
              <div v-else class="variante-row">
                <label>Stock ilimitado</label>
              </div>
            </template>
          </div>
        </div>

        <!-- Variantes del producto -->
        <div v-if="usarVariantes" class="form-group">
          <label>Caracteristica del producto</label>
          <div
            v-for="(variante, index) in form.variantes"
            :key="index"
            class="variante-card"
          >
            <button
              v-if="!variante.isDefault"
              type="button"
              class="remove-variante"
              @click="form.variantes.splice(index, 1)"
            >
              ×
            </button>
            <div class="form-row">
              <div class="form-group flex-1">
                <label>SKU</label>
                <div style="display: flex; gap: 0.5rem; align-items: center">
                  <input
                    v-model="variante.sku"
                    type="text"
                    class="form-input"
                    :disabled="variante.isDefault"
                    placeholder="Código SKU"
                  />
                  <button
                    type="button"
                    class="circle-button"
                    @click="abrirScanner(index)"
                  >
                    📷
                  </button>
                </div>

                <!-- Contenedor para la cámara -->
                <div
                  v-if="scannerIndex === index"
                  :id="'scanner-' + index"
                  style="width: 100%; margin-top: 0.5rem"
                ></div>
              </div>
            </div>

            <!-- IMAGEN VARIANTE -->
            <div class="form-group">
              <label>Imagen de variante</label>

              <div class="image-upload" @click="triggerVariantFileInput(index)">
                <input
                  type="file"
                  :ref="(el) => (variantFileInputs[index] = el)"
                  accept="image/*"
                  @change="(e) => onVariantImageSelected(e, variante)"
                  hidden
                  :disabled="variante.isDefault"
                />

                <!-- Preview -->
                <div v-if="variante.url" class="image-preview-wrapper">
                  <img :src="variante.url" class="image-preview" />
                  <button
                    v-if="!variante.isDefault"
                    class="remove-btn"
                    @click.stop="variante.url = ''"
                  >
                    &times;
                  </button>
                </div>

                <!-- Placeholder -->
                <div v-else class="image-placeholder">
                  <span>+</span>
                </div>
              </div>
            </div>
            <!-- FILA 1: SKU + COLOR -->
            <div class="form-row">
              <div class="form-group flex-1">
                <label>Marca / Modelo</label>
                <input
                  v-model="variante.marca"
                  type="text"
                  placeholder="Ej: Nike"
                  class="form-input"
                />
              </div>
              <!-- COLOR -->
              <div class="form-group flex-1">
                <label>Color</label>
                <div class="custom-select-wrapper">
                  <div
                    class="custom-select"
                    @click="toggleColorDropdown(index)"
                  >
                    <div
                      v-if="variante.color"
                      class="color-preview"
                      :style="{ backgroundColor: variante.colorCodigo }"
                    ></div>
                    <span>{{ variante.color || 'Elegir Color' }}</span>
                  </div>

                  <div
                    v-if="colorDropdownIndex === index"
                    class="dropdown-list"
                  >
                    <div
                      v-for="c in colores"
                      :key="c.nombre"
                      class="dropdown-item color-item"
                      :class="{ disabled: colorYaUsado(c.nombre, index) }"
                      @click="
                        !colorYaUsado(c.nombre, index) &&
                        seleccionarColor(variante, c.nombre)
                      "
                    >
                      <span
                        class="color-circle"
                        :style="{ backgroundColor: c.codigo }"
                      ></span>
                      <span>{{ c.nombre }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- FILA 2: ALMACÉN + PRECIO -->
            <div class="form-row">
              <!-- Almacén -->
              <div class="form-group flex-1">
                <label>Almacén</label>
                <input
                  v-model="variante.almacen"
                  type="text"
                  class="form-input"
                  placeholder="Ej: Bodega 1"
                />
              </div>

              <!-- Precio -->
              <div class="form-group flex-1">
                <label>Precio</label>
                <input
                  type="text"
                  class="form-input"
                  :value="variante.precio ? `$${variante.precio}` : ''"
                  @keydown="onPrecioKeydown"
                  @input="(e) => onVariantePrecioInput(e, variante)"
                  @blur="(e) => formatVariantePrecio(e, variante)"
                  placeholder="$0.00"
                  :disabled="variante.isDefault"
                />
              </div>
            </div>

            <!-- DETALLE VARIANTE -->
            <div class="form-group">
              <label>Detalle de variante</label>
              <textarea
                v-model="variante.detalle"
                class="form-input"
                placeholder="Ej: Edición especial, tela premium, etc."
                rows="2"
              ></textarea>
            </div>

            <!-- Tamaño -->
            <div class="variante-row">
              <label>Tamaño</label>
              <select v-model="variante.tamano" class="form-input small-input">
                <option value="">Selecciona</option>
                <option v-for="t in tamanios" :key="t" :value="t">
                  {{ t }}
                </option>
              </select>
            </div>

            <!-- Si selecciona "Otro", mostrar input -->
            <div class="variante-row" v-if="variante.tamano === 'Otro'">
              <label>Especificar tamaño</label>
              <input
                v-model="variante.tamanoOtro"
                type="text"
                placeholder="Escribe el tamaño"
                class="form-input small-input"
              />
            </div>

            <!-- Material y Marca -->
            <!-- Material -->
            <div class="variante-row">
              <label>Material</label>
              <select
                v-model="variante.material"
                class="form-input small-input"
              >
                <option value="">Selecciona</option>
                <option v-for="m in materiales" :key="m" :value="m">
                  {{ m }}
                </option>
              </select>
            </div>

            <!-- Si selecciona "Otro", aparece input -->
            <div class="variante-row" v-if="variante.material === 'Otro'">
              <label>Especificar material</label>
              <input
                v-model="variante.materialOtro"
                type="text"
                placeholder="Escribe el material"
                class="form-input small-input"
              />
            </div>

            <!-- Stock (un producto bajo pedido no lo controla) -->
            <div v-if="form.porPedido" class="variante-row">
              <label>Bajo pedido: sin control de stock</label>
            </div>
            <div v-else class="variante-row">
              <label>¿Tienes stock?</label>
              <input
                type="checkbox"
                v-model="variante.tieneStock"
                class="stock-check"
              />
            </div>

            <div class="variante-row" v-if="!form.porPedido && variante.tieneStock">
              <label>Stock disponible</label>
              <input
                type="number"
                min="1"
                step="1"
                inputmode="numeric"
                v-model.number="variante.stock"
                class="form-input small-input stock-input"
                placeholder="Cantidad disponible"
              />
            </div>
            <div class="variante-row" v-else-if="!form.porPedido">
              <label>Stock ilimitado</label>
            </div>
          </div>

          <button
            type="button"
            class="modern-button small-button"
            @click="agregarVariante"
          >
            + Agregar variante del mismo producto
          </button>
        </div>

        <div class="button-row">
          <button class="modern-button secondary" @click="prevStep">
            Anterior
          </button>
          <button class="modern-button" :disabled="guardando" @click="handleSubmit">
            {{ guardando ? 'Guardando...' : isEdit ? 'Guardar cambios' : 'Registrar' }}
          </button>
        </div>
      </div>
    </div>
    <VistaPreviaArticulo
      :visible="vistaPreviaAbierta"
      :articulo="articuloVista"
      :logo-tienda="logoTienda"
      @cerrar="vistaPreviaAbierta = false"
    />

    <RecortadorMarco
      :archivo="fotoPorRecortar"
      @listo="alRecorteListo"
      @sin-cambios="alRecorteSinCambios"
      @cancelar="alRecorteCancelado"
    />

    <Dialog
      v-model:visible="dialogError"
      modal
      :closable="false"
      :dismissableMask="false"
      :style="{ width: '350px' }"
    >
      <div
        style="
          background: var(--surface);
          border-radius: 16px;
          border: 1px solid black;
          padding: 20px;
        "
      >
        <h3
          style="
            font-weight: bold;
            color: #0d47a1;
            text-align: center;
            margin-bottom: 20px;
          "
        >
          {{ dialogMensaje }}
        </h3>

        <!-- 🔥 Botón centrado y estilizado -->
        <div style="display: flex; justify-content: center">
          <Button
            label="Aceptar"
            severity="primary"
            @click="dialogError = false"
            class="btn-elegante"
          />
        </div>
      </div>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch, defineAsyncComponent } from 'vue';
import { db } from '@/firebase';
import { push, ref as dbRef, get, update } from '@/services/baseDatos';
import type { Producto } from '@/types/Producto';
import {
  obtenerCategorias,
  type CategoriaData,
} from '@/composables/useCategorias';
import { uploadArticuloImagen } from '@/composables/useStorage'; // ajusta ruta
import { eliminarImagenes } from '@/composables/useCloudinary';
import Dialog from 'primevue/dialog';
import Button from 'primevue/button';
import { useRoute, useRouter } from 'vue-router';
import Swal from 'sweetalert2';
import { compartirEnEstado } from '@/composables/useCompartirEstado';
import { tiendasSinMembresiaVigente, MOTIVO_SIN_MEMBRESIA_LABEL } from '@/composables/useMembresia';
import { Html5Qrcode } from 'html5-qrcode';
import TopBarFija from '@/components/TopBarFija.vue';
import RecortadorMarco from '@/components/RecortadorMarco.vue';
import { useBorrador } from '@/composables/useBorrador';
import VistaPreviaArticulo, { type ArticuloVista } from '@/modules/store/components/VistaPreviaArticulo.vue';
import { computed } from 'vue';

const route = useRoute();
const router = useRouter();
const articuloId = route.params.articuloId as string | undefined;
const guardando = ref(false);

const isEdit = ref(!!articuloId);

const props = defineProps({
  tiendaId: {
    type: String,
    required: true,
  },
  tiendaNombre: {
    type: String,
    required: true,
  },
});
const dialogMensaje = ref('');
const dialogError = ref(false);

const step = ref(1);
const precioDisplay = ref(''); // lo que ve el usuario
const precioValue = ref(0); // valor numérico real
const scannerIndex = ref<number | null>(null);
const categorias = ref<CategoriaData[]>([]);
const form = ref<Omit<Producto, 'articuloId'>>({
  nombre: '',
  descripcion: '',
  categoria: '',
  categoriaId: '',
  subcategoria: '',
  url: '',
  precio: 0,
  anticipo: 0,
  descuentoCupon: 0,
  metodo_pago: '',
  unidadMedida: '',
  almacen: '',
  tiendaId: props.tiendaId,
  tiendaNombre: props.tiendaNombre,
  icono: '',
  fecha_hora: '',
  porPedido: false,
  variantes: [],
});

/**
 * Imágenes que tenía el artículo al abrirlo.
 *
 * Al cambiar una foto se sube la nueva y la vieja se quedaba en Cloudinary para
 * siempre. Con esta foto de partida se sabe, al guardar, cuáles dejaron de estar
 * referenciadas y se piden borrar.
 */
const urlsOriginales = ref<string[]>([]);

/** Todas las imágenes que usa un artículo: la principal y las de sus variantes */
function urlsDelArticulo(url: unknown, variantes: unknown): string[] {
  const lista = Array.isArray(variantes) ? variantes : Object.values(variantes || {});
  const todas = [url, ...lista.map((v: any) => v?.url)];
  return [
    ...new Set(
      todas.filter((u): u is string => typeof u === 'string' && u.trim() !== '' && !u.startsWith('blob:')),
    ),
  ];
}

/**
 * Salir sin guardar.
 *
 * La flecha de la cabecera hacía `$router.back()` directo, así que un toque
 * en el paso 3, con todo capturado, tiraba el trabajo sin avisar. Ahora se
 * compara el formulario contra un retrato tomado al abrir la pantalla: si hay
 * algo escrito, se pide confirmación antes de salir.
 */
const estadoInicial = ref('');

/** Retrato del formulario. Los File (imagen principal y de cada variante) se
 *  representan por nombre y tamaño, porque JSON.stringify los deja vacíos. */
function instantanea(): string {
  return JSON.stringify(
    { datos: form.value, precio: precioDisplay.value, imagen: imagenFile.value },
    (_clave, valor) =>
      typeof File !== 'undefined' && valor instanceof File ? `${valor.name}:${valor.size}` : valor,
  );
}

const hayCambiosSinGuardar = () => instantanea() !== estadoInicial.value;


async function intentarSalir() {
  if (guardando.value) return; // a media subida, mejor no soltar la pantalla
  if (!hayCambiosSinGuardar()) {
    router.back();
    return;
  }
  const { isConfirmed } = await Swal.fire({
    icon: 'warning',
    title: '¿Salir sin guardar?',
    text: isEdit.value
      ? 'Se perderán los cambios que hiciste en este artículo.'
      : 'Se perderá el producto que llevas capturado.',
    showCancelButton: true,
    confirmButtonText: 'Sí, salir',
    cancelButtonText: 'Seguir aquí',
    // Los dos botones siguen la paleta activa: "Seguir aquí" con el color de botón y
    // "Sí, salir" con el de cabecera (siempre oscuro, texto blanco)
    confirmButtonColor: 'var(--color-bg-blue-dark)',
    cancelButtonColor: 'var(--color-bg-blue-ligth)',
    reverseButtons: true,
  });
  if (isConfirmed) {
    await borrador.descartar(); // salió a propósito: ya no hay nada que recuperar
    router.back();
  }
}

const colores = ref([
  { nombre: 'Rojo', codigo: '#FF0000' },
  { nombre: 'Azul', codigo: '#0000FF' },
  { nombre: 'Verde', codigo: '#428f0b' },
  { nombre: 'Amarillo', codigo: '#FFFF00' },
  { nombre: 'Negro', codigo: '#000000' },
  { nombre: 'Blanco', codigo: '#FFFFFF' },
  { nombre: 'Naranja', codigo: '#FFA500' },
  { nombre: 'Morado', codigo: '#800080' },
  { nombre: 'Rosa', codigo: '#FFC0CB' },
  { nombre: 'Gris', codigo: '#808080' },

  // Colores adicionales
  { nombre: 'Marrón', codigo: '#A52A2A' },
  { nombre: 'Celeste', codigo: '#87CEEB' },
  { nombre: 'Turquesa', codigo: '#40E0D0' },
  { nombre: 'Vino', codigo: '#8B0000' },
  { nombre: 'Mostaza', codigo: '#FFDB58' },
  { nombre: 'Beige', codigo: '#F5F5DC' },
  { nombre: 'Salmón', codigo: '#FA8072' },
  { nombre: 'Fucsia', codigo: '#FF00FF' },
  { nombre: 'Caqui', codigo: '#F0E68C' },
  { nombre: 'Azul Marino', codigo: '#000080' },
  { nombre: 'Verde Oliva', codigo: '#808000' },
  { nombre: 'Gris Perla', codigo: '#C0C0C0' },
  { nombre: 'Rosa Pastel', codigo: '#FFD1DC' },
  { nombre: 'Verde Menta', codigo: '#98FF98' },
  { nombre: 'Terracota', codigo: '#E2725B' },
  { nombre: 'Cobre', codigo: '#B87333' },
  { nombre: 'Oro', codigo: '#FFD700' },
  { nombre: 'Plata', codigo: '#C0C0C0' },
]);
const imagenFile = ref<File | null>(null);

const fileInput = ref<HTMLInputElement | null>(null);
const MAX_IMG_MB = 5;
function imagenValida(file: File): boolean {
  if (!file.type.startsWith('image/')) {
    mostrarDialogo('El archivo debe ser una imagen (JPG, PNG o WebP).');
    return false;
  }
  if (file.size > MAX_IMG_MB * 1024 * 1024) {
    mostrarDialogo(`La imagen no debe pesar más de ${MAX_IMG_MB} MB.`);
    return false;
  }
  return true;
}

/**
 * Las variantes que no tienen foto propia muestran la del producto.
 *
 * Al guardar esto ya pasaba (`v.isDefault → urlFinal`), pero la vista previa del
 * paso 3 se quedaba con la imagen anterior: se veía una y se guardaba otra.
 * Esta función replica exactamente la regla del guardado, para que lo que se ve
 * sea lo que se va a guardar.
 */
function sincronizarImagenVariantes(url: string) {
  for (const v of form.value.variantes as any[]) {
    if (v._file) continue; // tiene su propia foto recién elegida: no se pisa
    if (v.isDefault || !v.url || String(v.url).startsWith('blob:')) v.url = url;
  }
}

/* ---------- Recorte y ajuste de fotos ---------- */
type DestinoFoto = { tipo: 'principal' } | { tipo: 'variante'; variante: any };
const fotoPorRecortar = ref<File | null>(null);
let destinoFoto: DestinoFoto | null = null;
let entradaFoto: HTMLInputElement | null = null;
/** La foto tal como se eligió (sin recortar), para poder volver a recortarla desde cero */
const fotoOriginalPrincipal = ref<File | null>(null);

function abrirRecorte(file: File, destino: DestinoFoto, input: HTMLInputElement | null = null) {
  destinoFoto = destino;
  entradaFoto = input;
  fotoPorRecortar.value = file;
}

function aplicarFoto(file: File) {
  const d = destinoFoto;
  if (!d) return;
  if (d.tipo === 'principal') {
    imagenFile.value = file; // guardar archivo real
    form.value.url = URL.createObjectURL(file); // preview
    sincronizarImagenVariantes(form.value.url); // el paso 3 debe reflejarlo
  } else {
    d.variante._file = file;
    d.variante.url = URL.createObjectURL(file);
  }
}

function cerrarRecorte() {
  fotoPorRecortar.value = null;
  destinoFoto = null;
  if (entradaFoto) entradaFoto.value = ''; // permite elegir la misma foto otra vez
  entradaFoto = null;
}

function alRecorteListo(file: File) {
  aplicarFoto(file);
  cerrarRecorte();
}
function alRecorteSinCambios() {
  if (fotoPorRecortar.value) aplicarFoto(fotoPorRecortar.value);
  cerrarRecorte();
}
function alRecorteCancelado() {
  cerrarRecorte();
}

const onImageSelected = (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (!imagenValida(file)) {
    input.value = '';
    return;
  }
  fotoOriginalPrincipal.value = file;
  abrirRecorte(file, { tipo: 'principal' }, input);
};

/** "Recortar / ajustar" sobre la foto ya elegida (o, al editar, la que ya estaba publicada) */
async function reeditarFotoPrincipal() {
  let origen: File | null = fotoOriginalPrincipal.value || imagenFile.value;
  if (!origen && form.value.url) {
    try {
      const blob = await (await fetch(form.value.url)).blob();
      origen = new File([blob], 'foto.jpg', { type: blob.type || 'image/jpeg' });
    } catch {
      mostrarDialogo('No se pudo abrir la foto actual para recortarla. Sube una foto nueva.');
      return;
    }
  }
  if (origen) abrirRecorte(origen, { tipo: 'principal' });
};

/** Quitar la foto del producto: las variantes que la seguían se quedan sin ella */
function quitarImagenProducto() {
  form.value.url = '';
  imagenFile.value = null;
  sincronizarImagenVariantes('');
}

const showDropdown = ref(false);
// Nuevo ref para controlar el checkbox
const tieneStock = ref(false);
const colorDropdownIndex = ref<number | null>(null);

const variantFileInputs = ref<any[]>([]);
const variantFiles = ref<(File | null)[]>([]);

function colorYaUsado(colorNombre: string, indexActual: number) {
  return form.value.variantes.some((v, i) => {
    return i !== indexActual && v.color === colorNombre;
  });
}

function triggerVariantFileInput(index: number) {
  variantFileInputs.value[index]?.click();
}
function onVariantImageSelected(e: Event, variante: any) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (!imagenValida(file)) {
    input.value = '';
    return;
  }
  abrirRecorte(file, { tipo: 'variante', variante }, input);
}

function abrirScanner(index: number) {
  scannerIndex.value = index;

  const scannerId = 'scanner-' + index;
  const html5QrCode = new Html5Qrcode(scannerId);

  html5QrCode
    .start(
      { facingMode: 'environment' },
      {
        fps: 10,
        qrbox: 250,
      },
      (decodedText) => {
        form.value.variantes[index].sku = decodedText;
        html5QrCode.stop();
        scannerIndex.value = null;
      },
      (errorMessage) => {
        // error opcional, ignorar
        console.log('No se detectó código: ', errorMessage);
      },
    )
    .catch((err) => console.error('Error al iniciar scanner: ', err));
}
function toggleColorDropdown(index: number) {
  if (colorDropdownIndex.value === index) colorDropdownIndex.value = null;
  else colorDropdownIndex.value = index;
}
function validarVariantes(): boolean {
  const variantes = form.value.variantes;
  if (variantes.length === 0) {
    mostrarDialogo('Debes tener al menos una variante del producto.');
    return false;
  }

  const skus = new Set<string>();
  for (let i = 0; i < variantes.length; i++) {
    const v = variantes[i];
    const n = i + 1;

    // Precio
    if (!v.precio || Number(v.precio) <= 0) {
      mostrarDialogo(`La variante ${n} debe tener un precio mayor a 0.`);
      return false;
    }

    // Stock: si dice que tiene, debe ser un entero de 1 en adelante
    if (v.tieneStock) {
      const stock = Number(v.stock);
      if (!Number.isInteger(stock) || stock < 1) {
        mostrarDialogo(`Indica la cantidad de stock de la variante ${n} (mínimo 1).`);
        return false;
      }
    }

    // SKU sin repetir
    const sku = (v.sku || '').trim();
    if (sku) {
      if (skus.has(sku.toUpperCase())) {
        mostrarDialogo(`El SKU "${sku}" está repetido en dos variantes.`);
        return false;
      }
      skus.add(sku.toUpperCase());
    }

    // La variante base hereda imagen, color y detalle del producto: no se le exige lo demás
    if (v.isDefault) continue;

    if (!v.color) {
      mostrarDialogo(`Selecciona un color para la variante ${n}.`);
      return false;
    }
    if (!v.material) {
      mostrarDialogo(`Selecciona un material para la variante ${n}.`);
      return false;
    }
    if (v.material === 'Otro' && !v.materialOtro?.trim()) {
      mostrarDialogo(`Especifica el material de la variante ${n}.`);
      return false;
    }
    if (!v.tamano) {
      mostrarDialogo(`Selecciona un tamaño para la variante ${n}.`);
      return false;
    }
    if (v.tamano === 'Otro' && !v.tamanoOtro?.trim()) {
      mostrarDialogo(`Especifica el tamaño de la variante ${n}.`);
      return false;
    }
    if (!v.detalle?.trim()) {
      mostrarDialogo(`Agrega un detalle a la variante ${n} (ej. "Edición especial").`);
      return false;
    }
    if (!v.url && !v._file) {
      mostrarDialogo(`La variante ${n} necesita una imagen.`);
      return false;
    }
  }

  return true;
}

function handleSubmit() {
  if (guardando.value) return;
  if (validarVariantes()) submitForm();
}

/**
 * Guardar desde cualquier paso. Solo aparece al editar.
 *
 * Para corregir un precio o cambiar la foto no hay por qué recorrer los tres
 * pasos: el artículo ya existe y se guarda completo, con lo que tenga cada paso.
 * Se valida lo mismo que al final —lo que se guarda es todo el artículo, no solo
 * el paso a la vista— y si algo falta se lleva al paso donde está, para que el
 * aviso se pueda atender ahí mismo.
 */
function guardarCambios() {
  if (guardando.value) return;
  if (!validarPaso1()) {
    step.value = 1;
    return;
  }
  if (!validarPaso2()) {
    step.value = 2;
    return;
  }
  // Artículos viejos pueden no tener variantes; es la misma base que crea el
  // paso 3 al entrar, para no dejar el guardado en un callejón sin salida.
  if (form.value.variantes.length === 0) {
    form.value.variantes.push(crearVarianteBase());
  }
  if (!validarVariantes()) {
    step.value = 3;
    return;
  }
  submitForm();
}

function seleccionarColor(variante: any, colorNombre: string) {
  const colorObj = colores.value.find((c) => c.nombre === colorNombre);
  variante.color = colorNombre;
  variante.colorCodigo = colorObj?.codigo || '#fff';
  colorDropdownIndex.value = null;
}

function agregarVariante() {
  form.value.variantes.push({
    color: '',
    colorCodigo: '',
    tamano: '',
    tamanoOtro: '', // ➕ Nuevo campo
    material: '',
    materialOtro: '', // ➕ Nuevo campo
    marca: '',
    stock: 0,
    estatus: true,
    tieneStock: false,
    almacen: '',
    precio: precioValue.value || 0,
    sku: '',
    url: '',
    detalle: '',
  });
}

function generarSKU(): string {
  const random = Math.random().toString(36).substring(2, 10).toUpperCase();
  const time = Date.now().toString().slice(-4);
  return `CRU-${random}-${time}`;
}

function toggleDropdown() {
  showDropdown.value = !showDropdown.value;
}

function selectCategoria(cat: CategoriaData) {
  form.value.categoria = cat.nombre;
  form.value.categoriaId = cat.id; // permite filtrar por categoría sin depender del nombre
  showDropdown.value = false;
}

/**
 * Para publicar productos la tienda debe estar aprobada y con membresía vigente.
 * Si no cumple, avisa y manda al perfil de tienda (donde puede pagar). Devuelve true si puede seguir.
 */
async function verificarMembresia(idTienda: string): Promise<boolean> {
  if (!idTienda) return true;
  const bloqueo = (await tiendasSinMembresiaVigente([idTienda]))[0];
  if (!bloqueo) return true;
  const sinMembresia = bloqueo.motivo === 'sin-membresia';
  await Swal.fire({
    icon: 'warning',
    title: sinMembresia ? 'Activa tu membresía para publicar' : 'Tu tienda no puede publicar por ahora',
    text: sinMembresia
      ? 'Tu tienda está aprobada, pero para registrar productos necesitas una membresía vigente. Actívala desde tu perfil de tienda.'
      : `Estado: ${MOTIVO_SIN_MEMBRESIA_LABEL[bloqueo.motivo]}. Revisa el aviso en tu perfil de tienda o contacta al administrador.`,
    confirmButtonText: 'Ir a mi perfil',
    confirmButtonColor: 'var(--color-bg-blue-ligth)',
  });
  router.replace('/store/profile');
  return false;
}

onMounted(async () => {
  categorias.value = await obtenerCategorias();
  // Retrato de partida, por si se sale antes de cargar el artículo
  estadoInicial.value = instantanea();

  // Alta de producto: se revisa la membresía antes de mostrar el formulario
  if (!isEdit.value && props.tiendaId && !(await verificarMembresia(String(props.tiendaId)))) return;

  if (isEdit.value && articuloId) {
    const snapshot = await get(dbRef(db, `articulos/${articuloId}`));

    if (snapshot.exists()) {
      const data = snapshot.val();

      Object.assign(form.value, data);

      precioValue.value = data.precio || 0;
      precioDisplay.value = data.precio ? `$${data.precio}` : '';

      // cargar variantes
      form.value.variantes = data.variantes || [];
      usarVariantes.value = (Array.isArray(data.variantes) ? data.variantes : Object.values(data.variantes || {})).filter((v: any) => !v?.isDefault).length > 0;

      // Qué imágenes tenía al abrir: al guardar, las que dejen de usarse se borran
      urlsOriginales.value = urlsDelArticulo(data.url, data.variantes);
    }
  }

  // Alta de producto: si se había empezado a capturar y la app se cerró o recargó, se recupera
  if (!isEdit.value && (await borrador.recuperar())) {
    Swal.fire({ toast: true, position: 'bottom', timer: 3500, showConfirmButton: false, icon: 'info', title: 'Recuperamos lo que llevabas capturado' });
    return; // el punto de partida sigue siendo el formulario vacío: lo recuperado cuenta como cambio
  }

  // Punto de partida definitivo: en edición, lo ya publicado no cuenta como cambio
  estadoInicial.value = instantanea();
});
// Función para forzar dos decimales en precio

// Bloquear caracteres no numéricos

function onPrecioKeydown(e: KeyboardEvent) {
  const allowedKeys = ['Backspace', 'ArrowLeft', 'ArrowRight', 'Tab', 'Delete'];
  const isNumber = /^[0-9]$/.test(e.key);
  const isDot = e.key === '.' && !precioDisplay.value.includes('.');
  if (!isNumber && !isDot && !allowedKeys.includes(e.key)) e.preventDefault();
}

function onPrecioInput(e: Event) {
  let val = (e.target as HTMLInputElement).value.replace(/[^0-9.]/g, '');
  if (val.startsWith('0') && val.length > 1 && val[1] !== '.')
    val = val.replace(/^0+/, '');
  if (val.includes('.')) {
    const [entero, decimales] = val.split('.');
    val = entero + '.' + decimales.slice(0, 2);
  }
  precioDisplay.value = val;
  precioValue.value = val ? parseFloat(val) : 0;
  form.value.precio = precioValue.value; // sincronizar solo aquí
}
function onVariantePrecioInput(e: Event, variante: any) {
  let val = (e.target as HTMLInputElement).value.replace(/[^0-9.]/g, '');

  if (val.startsWith('0') && val.length > 1 && val[1] !== '.')
    val = val.replace(/^0+/, '');

  if (val.includes('.')) {
    const [entero, decimales] = val.split('.');
    val = entero + '.' + decimales.slice(0, 2);
  }

  variante.precio = val ? parseFloat(val) : 0;
  (e.target as HTMLInputElement).value = val; // mantener la escritura limpia
}
function formatVariantePrecio(e: Event, variante: any) {
  if (!variante.precio) return;
  (e.target as HTMLInputElement).value = `$${parseFloat(
    variante.precio,
  ).toFixed(2)}`;
}

// Watch opcional para sincronizar stock -1 si no tiene stock
watch(
  () => form.value.variantes,
  (variantes) => {
    variantes.forEach((v) => {
      if (!v.tieneStock) v.stock = -1;
      else if (v.stock < 1) v.stock = 1;
    });
  },
  { deep: true },
);

watch(precioValue, (nuevoPrecio) => {
  if (!nuevoPrecio || nuevoPrecio <= 0) return;

  // Si no existen variantes, crear una automáticamente
  if (step.value === 3 && form.value.variantes.length === 0) {
    form.value.variantes.push({
      color: '',
      colorCodigo: '',
      tamano: '',
      tamanoOtro: '',
      material: '',
      materialOtro: '',
      marca: '',
      stock: 0,
      estatus: true,
      tieneStock: false,
      almacen: '',
      precio: nuevoPrecio, // precio inicial
      sku: '',
      url: '',
      detalle: '',
    });
    return;
  }

  // ✅ VALIDACIÓN CLAVE
  if (!form.value.variantes.length) return;

  for (const v of form.value.variantes) {
    if (v.isDefault || !v.precio) v.precio = nuevoPrecio;
  }
});

function formatPrecioDisplay() {
  if (precioDisplay.value)
    precioDisplay.value = `$${parseFloat(precioDisplay.value).toFixed(2)}`;
}

function unformatPrecioDisplay() {
  precioDisplay.value = precioDisplay.value.replace(/^\$/, '');
}
function triggerFileInput() {
  fileInput.value?.click();
}
function nextStep() {
  if (step.value === 1 && !validarPaso1()) return;
  if (step.value === 2 && !validarPaso2()) return;

  step.value = Math.min(step.value + 1, 3);

  // 👇 Cuando entra a paso 3, crear variante base si no existe
  if (step.value === 3 && form.value.variantes.length === 0) {
    form.value.variantes.push(crearVarianteBase());
  }
}

/* ---------- Variantes opcionales ---------- */
/** Sin variantes se guarda solo la base, con color, tamaño y material genéricos para que el artículo entre en los filtros */
const usarVariantes = ref(false);

/* ---------- Borrador: lo capturado sobrevive a salir un momento de la app ---------- */
/** Datos simples del formulario (sin File ni URLs temporales, que no sobreviven a una recarga) */
function formSerializable() {
  const f: any = JSON.parse(JSON.stringify(form.value, (k, v) => (k === '_file' ? undefined : v)));
  if (typeof f.url === 'string' && f.url.startsWith('blob:')) f.url = '';
  f.variantes = (Array.isArray(f.variantes) ? f.variantes : Object.values(f.variantes || {})).map((v: any) => ({
    ...v,
    url: typeof v?.url === 'string' && v.url.startsWith('blob:') ? '' : v?.url,
  }));
  return f;
}
const borrador = useBorrador<any>({
  clave: `articulo-nuevo:${props.tiendaId}`,
  leer: () => ({ step: step.value, precioDisplay: precioDisplay.value, precioValue: precioValue.value, usarVariantes: usarVariantes.value, form: formSerializable() }),
  archivos: () => {
    const salida: Record<string, File | null | undefined> = { principal: imagenFile.value };
    (form.value.variantes as any[]).forEach((v, i) => (salida[`v${i}`] = v?._file));
    return salida;
  },
  hayCambios: () => !isEdit.value && hayCambiosSinGuardar(),
  restaurar: (d, archivos) => {
    form.value = { ...form.value, ...d.form, tiendaId: props.tiendaId, tiendaNombre: props.tiendaNombre };
    precioDisplay.value = d.precioDisplay ?? '';
    precioValue.value = Number(d.precioValue) || 0;
    usarVariantes.value = !!d.usarVariantes;
    step.value = Math.min(3, Math.max(1, Number(d.step) || 1));
    if (archivos.principal) {
      imagenFile.value = archivos.principal;
      form.value.url = URL.createObjectURL(archivos.principal);
    }
    (form.value.variantes as any[]).forEach((v, i) => {
      const f = archivos[`v${i}`];
      if (f) {
        v._file = f;
        v.url = URL.createObjectURL(f);
      }
    });
  },
});

const varianteBase = computed<any>(() => (form.value.variantes as any[]).find((v) => v.isDefault) ?? null);

async function alternarVariantes(activar: boolean, casilla?: HTMLInputElement) {
  if (activar) {
    usarVariantes.value = true;
    return;
  }
  const extras = (form.value.variantes as any[]).filter((v) => !v.isDefault).length;
  if (extras > 0) {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning',
      title: '¿Quitar las variantes?',
      text: `Se descartarán las ${extras} variante(s) que agregaste y el artículo se guardará solo con lo básico.`,
      showCancelButton: true,
      confirmButtonText: 'Sí, quitarlas',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: 'var(--color-bg-blue-dark)',
      cancelButtonColor: 'var(--color-bg-blue-ligth)',
    });
    if (!isConfirmed) {
      usarVariantes.value = true;
      if (casilla) casilla.checked = true; // el interruptor vuelve a su sitio (Vue no lo repinta: el valor no cambió)
      return;
    }
    form.value.variantes = (form.value.variantes as any[]).filter((v) => v.isDefault) as any;
  }
  usarVariantes.value = false;
}

/* ---------- Vista previa flotante ---------- */
const vistaPreviaAbierta = ref(false);
const logoTienda = (() => {
  try {
    return String(JSON.parse(localStorage.getItem('tiendas') || '{}')?.logoUrl || '');
  } catch {
    return '';
  }
})();
/** Lo que ve el cliente, con lo que lleva capturado hasta ahora (aunque falten pasos) */
const articuloVista = computed<ArticuloVista>(() => {
  const variantes = (form.value.variantes as any[]).length
    ? (form.value.variantes as any[])
    : [{ precio: precioValue.value, url: form.value.url, tieneStock: false, stock: -1, isDefault: true }];
  return {
    nombre: form.value.nombre,
    descripcion: form.value.descripcion,
    precio: precioValue.value,
    unidadMedida: form.value.unidadMedida,
    categoria: form.value.categoria,
    tiendaNombre: form.value.tiendaNombre,
    url: form.value.url,
    porPedido: form.value.porPedido === true,
    variantes,
  };
});

function crearVarianteBase() {
  return {
    color: 'Gris',
    colorCodigo: '#cccccc',
    tamano: 'Otro',
    tamanoOtro: '',
    material: 'Otro',
    materialOtro: '',
    marca: '',
    stock: -1,
    estatus: true,
    tieneStock: false,
    almacen: form.value.almacen || '',
    precio: precioValue.value,
    sku: generarSKU(),
    url: form.value.url || '',
    detalle: 'Producto Base',
    // 🔒 bandera para bloquear
    isDefault: true,
  };
}

function prevStep() {
  step.value = Math.max(step.value - 1, 1);
}
async function submitForm() {
  guardando.value = true;
  try {
    // La tienda debe estar aprobada y con membresía vigente para publicar
    const idTiendaActual = String(form.value.tiendaId || props.tiendaId || '');
    if (!(await verificarMembresia(idTiendaActual))) return;

    form.value.fecha_hora = new Date().toISOString();
    form.value.precio = precioValue.value;

    // Imagen del producto: subir la nueva o conservar la ya guardada (edición)
    let urlFinal = form.value.url && !form.value.url.startsWith('blob:') ? form.value.url : '';
    if (imagenFile.value) {
      urlFinal = await uploadArticuloImagen(imagenFile.value);
    }

    const variantesFinal = await Promise.all(
      form.value.variantes.map(async (v) => {
        const skuFinal = v.sku && v.sku.trim() !== '' ? v.sku.trim() : generarSKU();

        // Imagen de la variante: la propia si subió una; la base (o una vista previa local) usa la del producto
        let urlVariante = v.url;
        if (v._file) urlVariante = await uploadArticuloImagen(v._file);
        else if (v.isDefault || !urlVariante || urlVariante.startsWith('blob:')) urlVariante = urlFinal;

        // Bajo pedido: nunca se controla stock
        const tieneStock = form.value.porPedido ? false : !!v.tieneStock;
        const { _file, ...resto } = v as any;
        return {
          ...resto,
          sku: skuFinal,
          url: urlVariante,
          tieneStock,
          stock: tieneStock ? Math.max(1, Math.trunc(Number(v.stock) || 1)) : -1,
          precio: Number(v.precio) || precioValue.value,
        };
      }),
    );

    const payload = { ...form.value, porPedido: form.value.porPedido === true, url: urlFinal, variantes: variantesFinal };
    const idTienda = form.value.tiendaId || props.tiendaId;

    let idNuevo = '';
    if (isEdit.value && articuloId) {
      await update(dbRef(db, `articulos/${articuloId}`), payload);
    } else {
      const nuevo: any = await push(dbRef(db, 'articulos'), payload);
      idNuevo = String(nuevo?.key || '');
    }

    // DESPUÉS de guardar, nunca antes: si se borrara primero y el guardado
    // fallara, el artículo se quedaría sin foto. Las que siguen en uso no se
    // tocan (una variante puede compartir la imagen del producto).
    const enUso = new Set(urlsDelArticulo(urlFinal, variantesFinal));
    const aBorrar = urlsOriginales.value.filter((u) => !enUso.has(u));
    void eliminarImagenes(aBorrar); // sin await: no debe retrasar el aviso
    urlsOriginales.value = [...enUso];

    // En un artículo nuevo se ofrece publicarlo en el estado de WhatsApp (sin timer: hay que poder tocar el botón)
    const ofrecerEstado = !isEdit.value && !!idNuevo;
    const resp: any = await Swal.fire({
      icon: 'success',
      title: isEdit.value ? 'Artículo actualizado' : 'Artículo registrado',
      text: isEdit.value
        ? 'Los cambios ya están publicados en tu tienda.'
        : 'Tu producto ya está publicado en tu tienda.',
      confirmButtonText: 'Ir a mi tienda',
      confirmButtonColor: 'var(--color-bg-blue-ligth)',
      ...(ofrecerEstado
        ? { showDenyButton: true, denyButtonText: '📲 Compartir en mi estado', denyButtonColor: '#25d366' }
        : { timer: 2500, timerProgressBar: true }),
    });
    if (ofrecerEstado && resp?.isDenied) {
      let tienda: any = {};
      try {
        tienda = JSON.parse(localStorage.getItem('tiendas') || '{}');
      } catch {
        /* sin datos de tienda: la imagen sale sin nombre ni logo */
      }
      try {
        await compartirEnEstado({ ...payload, articuloId: idNuevo } as any, tienda);
      } catch (e) {
        // El artículo ya está guardado: un fallo al compartir nunca debe cancelar el guardado ni la navegación
        console.warn('No se pudo compartir en el estado:', e);
      }
    }

    // Al terminar, de regreso al perfil de la tienda
    await borrador.descartar();
    router.replace(`/store/profile/${idTienda}`);
  } catch (error) {
    console.error('Error registrando artículo:', error);
    mostrarDialogo(
      isEdit.value ? 'No se pudo actualizar el artículo ❌' : 'No se pudo registrar el artículo ❌',
    );
  } finally {
    guardando.value = false;
  }
}

const materiales = ref([
  'Otro',
  'Algodón',
  'Poliéster',
  'Metal',
  'Plástico',
  'Vidrio',
  'Cuero',
  'Madera',
  'Cerámica',
  'Cartón',
  'Papel',
]);

const tamanios = ref([
  'Otro',
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'Chico',
  'Mediano',
  'Grande',
]);

function mostrarDialogo(mensaje: string) {
  dialogMensaje.value = mensaje;
  dialogError.value = true;
}

// Botón 'Llenar con datos de prueba': solo existe en `npm run dev`. Con
// import.meta.env.DEV en false (build de producción) Vite elimina el botón y
// src/dev/datosPrueba.ts del bundle.
const BotonDatosPrueba = import.meta.env.DEV ? defineAsyncComponent(() => import('@/dev/BotonDatosPrueba.vue')) : null;

/** Llena nombre, descripción, imagen, precio, unidad y categoría (pasos 1 y 2) */
async function llenarConDatosPrueba() {
  if (import.meta.env.DEV) {
    const d = await import('@/dev/datosPrueba');
    const p = d.productoPrueba();
    form.value.nombre = p.nombre;
    form.value.descripcion = p.descripcion;
    const imagen = await d.imagenPrueba(p.nombre.slice(0, 6), 'producto-prueba.png');
    imagenFile.value = imagen;
    form.value.url = URL.createObjectURL(imagen);
    sincronizarImagenVariantes(form.value.url);
    precioDisplay.value = String(p.precio);
    precioValue.value = p.precio;
    form.value.precio = p.precio;
    form.value.unidadMedida = 'pz';
    if (!form.value.categoria && categorias.value[0]) selectCategoria(categorias.value[0]);
  }
}

function validarPaso1() {
  const nombre = form.value.nombre.trim();
  const descripcion = form.value.descripcion.trim();

  if (nombre.length < 3) {
    mostrarDialogo('El nombre del artículo debe tener al menos 3 caracteres.');
    return false;
  }
  if (nombre.length > 60) {
    mostrarDialogo('El nombre del artículo no puede exceder 60 caracteres.');
    return false;
  }
  if (descripcion.length < 10) {
    mostrarDialogo('La descripción debe tener al menos 10 caracteres.');
    return false;
  }
  if (!form.value.url && !imagenFile.value) {
    mostrarDialogo('Debes subir una imagen del artículo antes de continuar.');
    return false;
  }
  form.value.nombre = nombre;
  form.value.descripcion = descripcion;
  return true;
}

function validarPaso2() {
  const precio = Number(precioValue.value);
  if (!precio || precio <= 0) {
    mostrarDialogo('El precio debe ser mayor a $0.');
    return false;
  }
  if (precio > 999999) {
    mostrarDialogo('El precio no puede exceder $999,999.');
    return false;
  }
  if (!form.value.unidadMedida) {
    mostrarDialogo('Debes seleccionar una unidad de medida.');
    return false;
  }
  if (!form.value.categoria) {
    mostrarDialogo('Debes seleccionar una categoría.');
    return false;
  }
  return true;
}
</script>

<style scoped>
.custom-dialog .p-dialog-content {
  background: transparent !important;
  padding: 0 !important;
}

.register-container {
  background: var(--surface-2);
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  justify-content: flex-start;
  align-items: center;
  flex-direction: column;
  padding: 2rem 0;
}

.register-header {
  width: 90%;
  max-width: 480px;
  text-align: center;
  padding: 2rem 1rem;
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
  border-radius: 0 0 40px 40px;
  margin-bottom: 1.5rem;
}

.title {
  font-size: 1.8rem;
  font-weight: 700;
}
.subtitle {
  margin-top: 0.3rem;
  font-size: 1.05rem;
}
.paso-y-vista { display: flex; align-items: center; justify-content: center; gap: 14px; flex-wrap: wrap; margin-top: 0.5rem; }
.btn-vista-top { display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; border: 1.5px solid rgba(255, 255, 255, 0.75); border-radius: 999px; background: rgba(255, 255, 255, 0.16); color: #fff; font: inherit; font-size: 0.85rem; font-weight: 700; cursor: pointer; }
.btn-vista-top:disabled { opacity: 0.5; cursor: default; }
.step-indicator {
  display: flex;
  justify-content: center;
  gap: 0.5rem;
  margin-top: 0;
}
.step-indicator span {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.3);
  display: flex;
  justify-content: center;
  align-items: center;
  font-weight: bold;
}
.step-indicator span.active {
  background: var(--surface);
  color: var(--brand-blue-text);
}

.register-card {
  background: var(--surface);
  width: 90%;
  max-width: 480px;
  border-radius: 25px;
  padding: 2rem 1.5rem;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
  gap: 1rem;
  align-items: center;
}

.card-title {
  font-size: 1.3rem;
  font-weight: 700;
  color: var(--brand-blue-text);
  margin-bottom: 1rem;
  text-align: center;
}

.step-container {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  align-items: center;
}

.por-pedido-label {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 10px 12px;
  border: 1px solid #c7d2fe;
  border-radius: 10px;
  background: var(--brand-blue-soft);
  cursor: pointer;
}
.por-pedido-label span {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.9rem;
  color: #312e81;
}
.por-pedido-label small {
  color: var(--text-muted);
  line-height: 1.35;
}
.por-pedido-check {
  margin-top: 3px;
  width: 18px;
  height: 18px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  width: 100%;
}
.form-input {
  width: 100%;
  padding: 0.85rem;
  border-radius: 16px;
  border: 1px solid var(--border);
  outline: none;
  font-size: 1rem;
  transition: all 0.2s ease;
  max-height: 150px; /* solo efectivo en algunos navegadores */
  overflow-y: auto;
}
.form-input:focus {
  border-color: var(--brand-blue-text);
  box-shadow: 0 0 6px rgba(106, 183, 255, 0.3);
}

.form-row {
  display: flex;
  gap: 0.8rem;
  width: 100%;
}
.flex-1 {
  flex: 1;
}

.button-row {
  display: flex;
  justify-content: space-between;
  gap: 0.7rem;
  width: 100%;
}
.modern-button {
  flex: 1;
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
  font-weight: 700;
  border-radius: 20px;
  padding: 0.9rem 0;
  font-size: 1.05rem;
  transition: 0.2s;
}
.modern-button:hover {
  transform: translateY(-2px);
}
.modern-button.secondary {
  background: var(--surface-2);
  color: var(--text);
}

.switch-group {
  display: flex;
  align-items: center;
  gap: 10px;
}
.image-upload {
  width: 100px;
  height: 100px;
  cursor: pointer;
  margin: 0 auto;
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
}

.image-placeholder {
  width: 100%;
  height: 100%;
  border: 2px dashed var(--brand-blue-text);
  border-radius: 16px;
  display: flex;
  justify-content: center;
  align-items: center;
  color: var(--brand-blue-text);
  font-size: 2rem;
  font-weight: bold;
}

.image-preview-wrapper {
  position: relative;
  width: 100px;
  height: 100px;
  border-radius: 16px;
  /* overflow: hidden; */
}
.image-preview {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.remove-btn {
  position: absolute;
  top: -10px;
  right: -10px;

  width: 26px; /* Igual ancho */
  height: 26px; /* Igual alto -> círculo real */
  border-radius: 50%;

  background: #ff6b6b;
  color: white;
  border: none;

  display: flex;
  justify-content: center;
  align-items: center;

  font-size: 16px; /* Tamaño de la X */
  line-height: 0; /* IMPORTANTE → evita que se estire */
  padding: 0; /* Nada de padding */

  cursor: pointer;
  box-sizing: border-box; /* Evita que borde/padding lo deformen */
}

.custom-select-wrapper {
  position: relative;
  width: 100%;
  background-color: var(--surface);
}

.custom-select {
  padding: 0.85rem;
  border-radius: 16px;
  border: 1px solid var(--border);
  cursor: pointer;
}

.dropdown-list {
  position: absolute;
  width: 100%;
  max-height: 150px; /* altura máxima */
  overflow-y: auto; /* scroll */
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
  z-index: 10;
}
.custom-select-wrapper .dropdown-list {
  background: var(--surface) !important;
}

.dropdown-item {
  padding: 0.5rem;
  cursor: pointer;
}
.dropdown-item:hover {
  background: var(--surface-2);
}

.estatus-wrapper {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.estatus-wrapper input[type='checkbox'] {
  width: 20px;
  height: 20px;
  cursor: pointer;
}

.disponible {
  color: green;
  font-weight: 700;
}

.no-disponible {
  color: red;
  font-weight: 700;
}

.variante-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: 100%;
}

.variante-card {
  background: var(--surface-2);
  border-radius: 16px;
  padding: 1rem;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  border: 1px solid var(--border);
}

.remove-variante {
  position: absolute;
  top: 8px;
  right: 8px;
  background: #ff6b6b;
  color: white;
  border: none;
  border-radius: 50%;
  width: 28px; /* ancho fijo */
  height: 28px; /* altura igual al ancho */
  display: flex; /* para centrar la cruz */
  justify-content: center;
  align-items: center;
  font-size: 16px; /* tamaño de la cruz */
  line-height: 1; /* para que no se desplace verticalmente */
  cursor: pointer;
  padding: 0; /* quitar padding que deformaba */
}

.variante-field {
  display: flex;
  flex-direction: column;
}

.variante-field input {
  padding: 0.5rem;
  border-radius: 12px;
  border: 1px solid var(--border);
}

.color-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.color-item {
  display: flex;
  align-items: center;
  cursor: pointer;
  padding: 0.3rem 0.5rem;
  border-radius: 8px;
  transition: 0.2s;
}

.color-item:hover {
  background: var(--surface-2);
}

.color-circle {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  margin-right: 0.5rem;
  border: 1px solid var(--border);
}

.color-item.selected {
  border: 2px solid var(--brand-blue-text); /* borde azul para el seleccionado */
  padding: 0.25rem 0.45rem; /* ajustar padding por el borde */
  border-radius: 8px;
}

.dropdown-list {
  position: absolute;
  width: 100%;
  max-height: 150px;
  overflow-y: auto;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
  z-index: 10;
}

.color-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  cursor: pointer;
}

.color-item:hover {
  background: var(--surface-2);
}

.color-preview {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid var(--border);
  display: inline-block;
  margin-right: 8px;
  vertical-align: middle;
}
.circle-button {
  width: 32px; /* más chico */
  height: 32px; /* igual que el ancho → círculo perfecto */
  border-radius: 50%;
  background: var(--surface);

  color: var(--brand-blue-text);
  font-size: 1rem; /* tamaño del emoji 📷 */
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  line-height: 1; /* evita que se vea ovalado */
  padding: 0; /* quita espacio extra */
}

.circle-button:hover {
  background: var(--surface-2);
  transform: scale(1.05);
}

.btn-elegante {
  background: var(--color-bg-blue-ligth);
  border: none !important;
  color: var(--on-primary) !important;
  padding: 10px 24px !important;
  font-size: 16px !important;
  font-weight: bold !important;
  border-radius: 12px !important;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.25);
  transition: all 0.25s ease !important;
}

.btn-elegante:hover {
  background: var(--color-bg-blue-ligth);
  transform: translateY(-2px);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.35);
  color: var(--on-primary);
}

.btn-elegante:active {
  transform: translateY(0px);
  box-shadow: 0 3px 7px rgba(0, 0, 0, 0.25);
}

.color-item.disabled {
  opacity: 0.4;
  pointer-events: none;
  cursor: not-allowed;
}
.back-btn {
  position: absolute;
  left: 25px;
  display: flex;
  align-items: center;
  cursor: pointer;
}

.btn-recortar { margin-top: 8px; padding: 8px 12px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface-2); color: var(--text); font: inherit; font-size: 0.85rem; cursor: pointer; }
.foto-ayuda { display: block; margin-top: 6px; color: var(--text-muted); font-size: 0.78rem; }

.variantes-switch { margin-bottom: 14px; }
.switch-fila { display: flex; align-items: center; gap: 12px; cursor: pointer; }
.switch-input { position: absolute; opacity: 0; width: 0; height: 0; }
.switch-pista { position: relative; flex: none; width: 46px; height: 26px; border-radius: 999px; background: var(--border); transition: background 0.2s; }
.switch-pista::after { content: ''; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3); transition: transform 0.2s; }
.switch-input:checked + .switch-pista { background: var(--color-bg-blue-ligth); }
.switch-input:checked + .switch-pista::after { transform: translateX(20px); }
.switch-input:focus-visible + .switch-pista { outline: 3px solid var(--brand-blue-text); outline-offset: 2px; }
.switch-texto { display: flex; flex-direction: column; line-height: 1.2; }
.switch-texto small { color: var(--text-muted); }
.switch-leyenda { margin: 8px 0 0; padding: 10px 12px; border-radius: 10px; background: var(--brand-blue-soft); color: var(--text); font-size: 0.82rem; line-height: 1.4; }

.fab-vista {
  position: fixed;
  right: 14px;
  bottom: calc(16px + env(safe-area-inset-bottom));
  z-index: 950;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 12px 16px;
  border: 0;
  border-radius: 999px;
  background: var(--color-bg-blue-ligth);
  color: var(--on-primary);
  font: inherit;
  font-weight: 700;
  font-size: 0.9rem;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
}
.fab-vista:active { transform: translateY(1px); }
</style>
