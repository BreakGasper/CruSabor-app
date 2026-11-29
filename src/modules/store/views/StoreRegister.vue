<template>
  <div class="wizard-container" data-sin-recarga>
    <!-- ENCABEZADO -->
    <TopBarFija titulo="Registro de tienda" @back="salirDelRegistro" />

    <!-- Solo en npm run dev: no existe en el build de producción (src/dev/) -->
    <component :is="BotonDatosPrueba" v-if="BotonDatosPrueba" :al-llenar="llenarConDatosPrueba" />

    <div class="wizard-header">
      <div class="store-emblem" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M3 9l1.5-5h15L21 9" />
          <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
          <path d="M5 11v9h14v-9" />
          <path d="M9 20v-5h6v5" />
        </svg>
      </div>
      <span class="badge">Panel de tiendas</span>
      <h2 class="header-title">Registra tu tienda</h2>
      <p class="step-indicator">
        Paso {{ step }} de 5 · {{ stepTitles[step - 1] }}
      </p>
      <div class="progress-bar" role="progressbar" :aria-valuenow="step" aria-valuemin="1" aria-valuemax="5">
        <div class="progress" :style="{ width: `${(step / 5) * 100}%` }"></div>
      </div>
    </div>

    <!-- CARD -->
    <div class="wizard-card">
      <div v-if="!registroTiendasAbierto" class="registro-cerrado" role="status">
        <strong>Registro cerrado</strong>
        <span>{{ configuracion.registro.mensajeCerrado }}</span>
        <span v-if="contactoSoporte" class="registro-contacto">Contacto: {{ contactoSoporte }}</span>
      </div>

      <!-- PASO 1 -->
      <div v-if="step === 1" class="wizard-step" :class="{ deshabilitado: !registroTiendasAbierto }">
        <h3 class="step-title">Información básica</h3>

        <!-- ¿Qué ofrece? Define qué pasos, formularios y panel tendrá -->
        <div class="form-group" data-testid="tipo-negocio">
          <label>¿Qué ofreces?</label>
          <div class="tipo-negocio" role="radiogroup" aria-label="Tipo de negocio">
            <label v-for="t in INFO_TIPOS_NEGOCIO" :key="t.id" class="tipo-card" :class="{ activo: form.tipoNegocio === t.id }">
              <input v-model="form.tipoNegocio" type="radio" name="tipoNegocio" :value="t.id" :data-testid="'tipo-' + t.id" />
              <span class="tipo-icono" aria-hidden="true">{{ t.icono }}</span>
              <strong>{{ t.titulo }}</strong>
              <small>{{ t.descripcion }}</small>
            </label>
          </div>
        </div>

        <div class="form-group">
          <label>{{ ofreceServ && !vendeProd ? 'Nombre del negocio o profesional' : 'Nombre de la tienda' }}</label>
          <input v-model="form.nombreTienda" type="text" class="form-input" />
          <span v-if="errors.nombreTienda" class="error-msg">{{
            errors.nombreTienda
          }}</span>
        </div>

        <div v-if="vendeProd" class="form-group" style="position: relative">
          <label>{{ ofreceServ ? 'Categoría de productos' : 'Categoría' }}</label>

          <!-- Contenedor del select + icono -->
          <div class="select-container">
            <img
              v-if="form.categoria"
              :src="categorias.find((c) => c.id === form.categoria)?.icono"
              alt="icono"
              class="icono-select"
            />
            <select
              v-model="form.categoria"
              class="form-input select-with-icon"
            >
              <option disabled value="">Selecciona...</option>
              <option
                v-for="categoria in categorias"
                :key="categoria.id"
                :value="categoria.id"
              >
                {{ categoria.nombre }}
              </option>
            </select>
          </div>

          <span v-if="errors.categoria" class="error-msg">
            {{ errors.categoria }}
          </span>
        </div>

        <div v-if="ofreceServ" class="form-group">
          <label>Categoría de servicios</label>
          <select v-model="form.categoriaServicio" class="form-input" data-testid="categoria-servicio">
            <option disabled value="">Selecciona...</option>
            <option v-for="c in CATEGORIAS_SERVICIO" :key="c.id" :value="c.id">{{ c.icono }} {{ c.nombre }}</option>
          </select>
          <span v-if="errors.categoriaServicio" class="error-msg">{{ errors.categoriaServicio }}</span>
        </div>

        <div class="form-group">
          <label>Descripción breve</label>
          <textarea v-model="form.descripcion" class="form-input"></textarea>
          <span v-if="errors.descripcion" class="error-msg">{{
            errors.descripcion
          }}</span>
        </div>
        <!-- Al agregar otra tienda desde una tienda con sesión, la contraseña es la de la cuenta: no se vuelve a pedir -->
        <div v-if="agregandoACuenta" class="form-group nota-cuenta" data-testid="nota-cuenta">
          <p>
            🔒 Esta tienda se agrega a tu cuenta con el número <strong>{{ form.telefono }}</strong>. Usa la misma contraseña
            que tus otras tiendas, no necesitas escribirla.
          </p>
        </div>
        <!-- CONTRASEÑA -->
        <div v-if="!agregandoACuenta" class="form-group">
          <label>Contraseña</label>
          <div class="input-with-icon password-input">
            <img
              src="@/assets/icons/lock.png"
              alt="Contraseña"
              class="input-icon"
            />
            <input
              :type="showPassword ? 'text' : 'password'"
              v-model="form.password"
              placeholder="Crea tu contraseña"
              class="form-input"
              autocomplete="new-password"
              :maxlength="PASSWORD_MAX"
              :minlength="PASSWORD_MIN"
            />
            <button
              type="button"
              class="toggle-password"
              :aria-label="
                showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
              "
              @click="showPassword = !showPassword"
            >
              <img :src="showPassword ? eyeOffIcon : eyeIcon" alt="" />
            </button>
          </div>
          <span v-if="errors.password" class="error-msg">{{
            errors.password
          }}</span>
        </div>

        <div v-if="!agregandoACuenta" class="form-group">
          <label>Confirmar contraseña</label>
          <div class="input-with-icon password-input">
            <img
              src="@/assets/icons/lock.png"
              alt="Confirmar Contraseña"
              class="input-icon"
            />
            <input
              :type="showPasswordConfirm ? 'text' : 'password'"
              v-model="form.confirmPassword"
              placeholder="Confirma tu contraseña"
              class="form-input"
              autocomplete="new-password"
              :maxlength="PASSWORD_MAX"
              :minlength="PASSWORD_MIN"
            />
            <button
              type="button"
              class="toggle-password"
              :aria-label="
                showPasswordConfirm ? 'Ocultar contraseña' : 'Mostrar contraseña'
              "
              @click="showPasswordConfirm = !showPasswordConfirm"
            >
              <img :src="showPasswordConfirm ? eyeOffIcon : eyeIcon" alt="" />
            </button>
          </div>
          <span v-if="errors.confirmPassword" class="error-msg">{{
            errors.confirmPassword
          }}</span>
        </div>

        <!-- BANNER -->
        <div class="form-group">
          <label>Portada | Banner</label>
          <p class="field-hint">Imagen ancha que se muestra arriba de tu tienda</p>
          <div class="banner-upload" @click="triggerBanner">
            <template v-if="!bannerPreview">
              <span class="add-banner">+</span>
              <span class="upload-hint">Subir portada</span>
            </template>
            <img
              v-else
              :src="bannerPreview"
              alt="Banner preview"
              class="banner-preview"
            />
          </div>
          <input
            ref="bannerInput"
            type="file"
            accept="image/*"
            class="hidden-input"
            @change="handleBannerChange"
          />
          <span v-if="errors.banner" class="error-msg">{{
            errors.banner
          }}</span>
        </div>

        <!-- LOGOTIPO -->
        <div class="form-group">
          <label>Logotipo</label>
          <div class="logo-upload" @click="triggerLogo">
            <!-- Si no hay logo, mostrar + -->
            <template v-if="!logoPreview">
              <span class="add-logo">+</span>
              <span class="upload-hint">Subir logo</span>
            </template>

            <!-- Si hay logo, mostrar la preview -->
            <img
              v-else
              :src="logoPreview"
              alt="Vista previa"
              class="logo-preview"
            />
          </div>
          <input
            ref="logoInput"
            type="file"
            accept="image/*"
            class="hidden-input"
            @change="handleLogoChange"
          />
          <span v-if="errors.logo" class="error-msg">{{ errors.logo }}</span>
        </div>

        <div class="buttons">
          <button type="button" class="btn-primary" @click="nextStep">Siguiente</button>
        </div>
      </div>

      <!-- PASO 2: DOMICILIO CON AUTOCOMPLETADO -->
      <div v-if="step === 2" class="wizard-step">
        <h3 class="step-title">Domicilio</h3>

        <div class="form-group address-group">
          <!-- CALLE -->
          <div class="col-large">
            <label for="calle">Calle</label>
            <div class="input-with-icon">
              <img
                src="@/assets/icons/street.png"
                alt="Calle"
                class="input-icon"
              />
              <input
                id="calle"
                v-model="form.calle"
                type="text"
                placeholder="Calle"
                class="form-input"
              />
            </div>
            <span v-if="errors.calle" class="error-msg">{{
              errors.calle
            }}</span>
          </div>

          <!-- NÚMERO -->
          <div class="col-small">
            <label for="numero">Número</label>
            <div class="input-with-icon">
              <img
                src="@/assets/icons/number_house.png"
                alt="Número"
                class="input-icon"
              />
              <input
                id="numero"
                v-model="form.numero"
                type="text"
                placeholder="Número"
                class="form-input"
              />
            </div>
            <span v-if="errors.numero" class="error-msg">{{
              errors.numero
            }}</span>
          </div>
          <!-- MUNICIPIO -->
          <div class="full-width" style="position: relative">
            <label for="municipio">Municipio</label>
            <div class="input-with-icon">
              <img
                src="@/assets/icons/municipio.png"
                alt="Municipio"
                class="input-icon"
              />
              <!-- Se elige de la lista (no se escribe): solo salen los municipios donde la plataforma tiene alcance -->
              <select
                id="municipio"
                class="form-input"
                data-testid="municipio-select"
                :value="form.municipio"
                @change="alElegirMunicipio(($event.target as HTMLSelectElement).value)"
              >
                <option value="" disabled>Selecciona municipio</option>
                <option v-for="m in municipios" :key="m.id" :value="m.municipio">{{ m.municipio }}</option>
              </select>
            </div>
            <span v-if="errors.municipio" class="error-msg">{{
              errors.municipio
            }}</span>
          </div>

          <!-- PUEBLO / Colonia-->
          <div class="col-large" style="position: relative">
            <label for="pueblo">Pueblo / Colonia</label>

            <div class="input-with-icon">
              <img
                src="@/assets/icons/colonia.png"
                alt="Pueblo"
                class="input-icon"
              />
              <input
                id="pueblo"
                v-model="puebloSeleccionado"
                type="text"
                :placeholder="pueblos.length ? 'Selecciona colonia' : 'Escribe tu colonia'"
                class="form-input"
                :disabled="puebloDisabled"
                @focus="mostrarListaPueblos = true"
                autocomplete="off"
                @input="onColoniaInput"
              />
            </div>
            <ul
              v-if="mostrarListaPueblos && pueblosFiltrados.length"
              class="autocomplete-list"
            >
              <li
                v-for="p in pueblosFiltrados"
                :key="p"
                @click="seleccionarPueblo(p)"
              >
                {{ p }}
              </li>
            </ul>
            <span v-if="errors.colonia" class="error-msg">{{
              errors.colonia
            }}</span>
          </div>

          <!-- CÓDIGO POSTAL -->
          <div class="col-small">
            <label for="cp">C.P.</label>
            <div class="input-with-icon">
              <img src="@/assets/icons/cp.png" alt="C.P." class="input-icon" />
              <input
                id="cp"
                v-model="form.cp"
                type="tel"
                placeholder="C.P."
                maxlength="5"
                minlength="5"
                class="form-input"
                @input="onCpInput"
              />
            </div>
            <span v-if="errors.cp" class="error-msg">{{ errors.cp }}</span>
          </div>

          <!-- ESTADO -->
          <div class="full-width">
            <label for="estado">Estado</label>
            <div class="input-with-icon">
              <img
                src="@/assets/icons/estado.png"
                alt="Estado"
                class="input-icon"
              />
              <input
                id="estado"
                v-model="form.estado"
                type="text"
                placeholder="Estado"
                class="form-input"
                readonly
              />
            </div>
            <span v-if="errors.estado" class="error-msg">{{
              errors.estado
            }}</span>
          </div>

          <!-- PAÍS (no editable) -->
          <div class="full-width">
            <label for="pais">País</label>
            <div class="input-with-icon">
              <img
                src="@/assets/icons/estado.png"
                alt="País"
                class="input-icon"
              />
              <input
                id="pais"
                v-model="form.pais"
                type="text"
                class="form-input"
                readonly
              />
            </div>
          </div>
        </div>

        <!-- BOTONES -->
        <div class="buttons">
          <button type="button" class="btn-secondary" @click="prevStep">Atrás</button>
          <button type="button" class="btn-primary" @click="nextStep">Siguiente</button>
        </div>
      </div>

      <!-- PASO 3 -->
      <div v-if="step === 3" class="wizard-step">
        <h3 class="step-title">Datos de contacto</h3>

        <div class="form-group">
          <label>Email</label>
          <div class="input-with-icon">
            <img
              src="@/assets/icons/email.png"
              alt="Email"
              class="input-icon"
            />
            <input v-model="form.email" type="email" class="form-input" />
          </div>
          <span v-if="errors.email" class="error-msg">{{ errors.email }}</span>
        </div>

        <div class="form-group">
          <label>Teléfono</label>
          <div class="input-with-icon">
            <img
              src="@/assets/icons/smartphone.png"
              alt="Teléfono"
              class="input-icon"
            />
            <input
              v-model="form.telefono"
              type="tel"
              class="form-input"
              :readonly="agregandoACuenta"
              data-testid="telefono"
              maxlength="10"
              minlength="10"
              pattern="[0-9]{10}"
              required
              @input="
                form.telefono = form.telefono.replace(/\D/g, '').slice(0, 10)
              "
            />
          </div>
          <div class="checkbox-with-icon">
            <input type="checkbox" v-model="form.incluyeWhatsapp" />
            <img
              src="@/assets/icons/whatsapp.png"
              alt="WhatsApp"
              class="wa-icon"
            />
            <span>Incluye WhatsApp</span>
          </div>
          <span v-if="errors.telefono" class="error-msg">{{
            errors.telefono
          }}</span>
        </div>

        <div class="form-group">
          <label>Redes sociales</label>
          <div class="input-with-icon">
            <img
              src="@/assets/icons/facebook.png"
              alt="Facebook"
              class="input-icon"
            />
            <input
              v-model="form.facebook"
              type="text"
              placeholder="Facebook"
              class="form-input"
            />
          </div>

          <!-- Enlace opcional: si lo pone, el icono del perfil lleva a su página -->
          <label v-if="form.facebook.trim()" class="red-check">
            <input v-model="form.conEnlaceFacebook" type="checkbox" />
            <span>Agregar enlace a mi página de Facebook</span>
          </label>
          <div v-if="form.conEnlaceFacebook && form.facebook.trim()" class="red-enlace">
            <input
              v-model="form.facebookUrl"
              type="url"
              inputmode="url"
              placeholder="facebook.com/mi-tienda"
              class="form-input"
            />
            <span v-if="errors.facebookUrl" class="error">{{ errors.facebookUrl }}</span>
          </div>

          <div class="input-with-icon">
            <img
              src="@/assets/icons/instagram.png"
              alt="Instagram"
              class="input-icon"
            />
            <input
              v-model="form.instagram"
              type="text"
              placeholder="Instagram"
              class="form-input"
            />
          </div>

          <label v-if="form.instagram.trim()" class="red-check">
            <input v-model="form.conEnlaceInstagram" type="checkbox" />
            <span>Agregar enlace a mi perfil de Instagram</span>
          </label>
          <div v-if="form.conEnlaceInstagram && form.instagram.trim()" class="red-enlace">
            <input
              v-model="form.instagramUrl"
              type="url"
              inputmode="url"
              placeholder="instagram.com/mi-tienda"
              class="form-input"
            />
            <span v-if="errors.instagramUrl" class="error">{{ errors.instagramUrl }}</span>
          </div>
        </div>

        <div class="buttons">
          <button type="button" class="btn-secondary" @click="prevStep">Atrás</button>
          <button type="button" class="btn-primary" @click="nextStep">Siguiente</button>
        </div>
      </div>

      <!-- PASO 4 -->
      <div v-if="step === 4" class="wizard-step">
        <h3 class="step-title">{{ ofreceServ && !vendeProd ? 'Atención y horario' : 'Información de venta' }}</h3>

        <!-- MÉTODOS DE PAGO -->
        <div class="form-group">
          <label>Métodos de pago</label>
          <div class="payment-options">
            <label class="payment-option">
              <input
                type="checkbox"
                v-model="form.metodosPago"
                value="Efectivo"
              />
              <img
                src="@/assets/icons/money.png"
                alt="Efectivo"
                class="payment-icon"
              />
              Efectivo
            </label>
            <label class="payment-option">
              <input
                type="checkbox"
                v-model="form.metodosPago"
                value="Tarjeta"
              />
              <img
                src="@/assets/icons/card_pay.png"
                alt="Tarjeta"
                class="payment-icon"
              />
              Tarjeta
            </label>
            <label class="payment-option">
              <input
                type="checkbox"
                v-model="form.metodosPago"
                value="Transferencia"
              />
              <img
                src="@/assets/icons/trasfer.png"
                alt="Transferencia"
                class="payment-icon"
              />
              Transferencia
            </label>
          </div>
          <span v-if="errors.metodosPago" class="error-msg">{{
            errors.metodosPago
          }}</span>
        </div>

        <!-- MODALIDAD DE ATENCIÓN (servicios) -->
        <div v-if="ofreceServ" class="form-group" data-testid="modalidad-atencion">
          <label>¿Dónde atiendes a tus clientes?</label>
          <div class="payment-options">
            <label v-for="m in MODALIDADES_ATENCION" :key="m" class="payment-option">
              <input v-model="form.modalidadAtencion" type="radio" name="modalidadAtencion" :value="m" :data-testid="'modalidad-' + m" />
              {{ ETIQUETA_MODALIDAD[m] }}
            </label>
          </div>
        </div>

        <!-- ENVÍOS A DOMICILIO (productos) -->
        <div v-if="vendeProd" class="form-group">
          <label class="check-card">
            <input type="checkbox" v-model="form.envioDomicilio" />
            <span>🛵 Ofrezco envíos a domicilio</span>
          </label>
        </div>

        <div v-if="mostrarZonas" class="form-group">
          <label for="zona">{{ ofreceServ ? (vendeProd ? 'Ingresar zonas de entrega y cobertura' : 'Ingresar zonas de cobertura') : 'Ingresar zonas de entrega' }}</label>
          <div class="input-with-button" style="position: relative">
            <input
              id="zona"
              v-model="zonaSeleccionada"
              type="text"
              placeholder="Ej. Crucero"
              class="form-input"
              @focus="mostrarListaZonas = true"
              autocomplete="off"
              @keyup.enter="agregarZona"
            />
            <button
              type="button"
              class="btn-add"
              :disabled="!agregarZonaHabilitada"
              @click="agregarZona"
            >
              Agregar
            </button>

            <ul
              v-if="mostrarListaZonas && pueblosZonaFiltrados.length"
              class="autocomplete-list"
            >
              <li
                v-for="p in pueblosZonaFiltrados"
                :key="p"
                @click="seleccionarZona(p)"
              >
                {{ p }}
              </li>
            </ul>
          </div>

          <span v-if="errors.zonas" class="error-msg">{{ errors.zonas }}</span>
          <!-- Lista de zonas -->
          <ul class="zona-list">
            <li
              v-for="(zona, index) in form.zonasEntrega"
              :key="index"
              class="zona-item"
            >
              {{ zona }}
              <button
                type="button"
                class="remove-zona"
                @click="eliminarZona(index)"
              >
                ✕
              </button>
            </li>
          </ul>
        </div>

        <!-- HORARIO -->
        <div class="form-group">
          <label>Horario</label>
          <label class="red-check">
            <input v-model="mismoEntreSemana" type="checkbox" data-testid="horario-mismo" @change="alCambiarMismo" />
            <span>Mismo horario de lunes a viernes</span>
          </label>
          <label v-if="mismoEntreSemana" class="red-check">
            <input v-model="incluirFinDeSemana" type="checkbox" data-testid="horario-fin" @change="alCambiarFinDeSemana" />
            <span>Sábado y domingo con el mismo horario</span>
          </label>
          <small v-if="mismoEntreSemana && !incluirFinDeSemana" class="horario-pista">
            Sábado y domingo: captúralos aparte o déjalos vacíos si no abres.
          </small>
          <div v-for="dia in diasVisibles" :key="dia" class="day-schedule" :data-testid="`dia-${dia}`">
            <strong>{{ etiquetaDia(dia) }}:</strong>
            <input
              type="time"
              v-model="form.horario[dia].inicio"
              @change="updateMinEndTime(dia)"
            />
            <span>a</span>
            <input
              type="time"
              v-model="form.horario[dia].fin"
              :min="minEndTime[dia]"
            />
          </div>
          <span v-if="errors.horario" class="error-msg">{{
            errors.horario
          }}</span>
        </div>

        <div class="buttons">
          <button type="button" class="btn-secondary" @click="prevStep">Atrás</button>
          <button type="button" class="btn-primary" @click="nextStep">Siguiente</button>
        </div>
      </div>

      <!-- PASO 5 -->
      <div v-if="step === 5" class="wizard-step">
        <h3 class="step-title">Extras</h3>
        <div v-if="ofreceServ" class="form-group">
          <label for="reg-especialidades">Especialidades (opcional)</label>
          <small class="field-hint">Sepáralas con comas. Ej. Corte clásico, Barba, Degradado.</small>
          <input id="reg-especialidades" v-model="form.especialidadesTexto" type="text" class="form-input" maxlength="300" data-testid="especialidades" />
        </div>
        <div v-if="ofreceServ" class="form-group">
          <label for="reg-experiencia">Experiencia (opcional)</label>
          <small class="field-hint">Años de experiencia, estudios o trabajos destacados. Tus certificaciones se capturan en el perfil.</small>
          <textarea id="reg-experiencia" v-model="form.experiencia" class="form-input" rows="3" maxlength="500" data-testid="experiencia"></textarea>
        </div>

        <div class="form-group">
          <label for="reg-blog">Novedades de tu tienda (opcional)</label>
          <small class="field-hint">Avisos, promociones o consejos que quieras que vean tus clientes en tu perfil.</small>
          <textarea
            id="reg-blog"
            v-model="form.blog"
            class="form-input"
            rows="3"
            placeholder="Ej. ¡Esta semana pan de muerto recién horneado! Hacemos pedidos para fiestas con 2 días de anticipación."
          ></textarea>
        </div>
        <div class="form-group">
          <label>Galería de tu tienda (máx. 3 imágenes)</label>
          <small class="field-hint">
            Muestra fotos de tu local, tu calle o alguna referencia para que tus clientes te encuentren fácil.
          </small>
          <div class="gallery-upload">
            <!-- Mostrar imágenes seleccionadas -->
            <div
              v-for="(img, i) in galleryPreview"
              :key="i"
              class="gallery-item"
            >
              <img :src="img" alt="Imagen" />
            </div>

            <!-- Cuadro para añadir más imágenes, solo si hay menos de 3 -->
            <div
              v-if="galleryPreview.length < 3"
              class="gallery-item add-image"
              @click="triggerGallery"
            >
              <span>+</span>
            </div>
          </div>

          <input
            ref="galleryInput"
            type="file"
            multiple
            accept="image/*"
            class="hidden-input"
            @change="handleGallery"
          />
        </div>

        <AvisoProteccion :avisos="AVISOS_TIENDA" titulo="Tu compromiso como tienda" :con-enlaces="false" />
        <div class="form-group">
          <label class="terminos-tienda" :class="{ 'terminos-error': !!errors.terminos }">
            <input v-model="aceptaTerminosTienda" type="checkbox" data-testid="acepto-terminos-tienda" />
            <span>
              Acepto los
              <a :href="URL_TERMINOS" target="_blank" rel="noopener">Términos y condiciones</a>
              y el
              <a :href="URL_PRIVACIDAD" target="_blank" rel="noopener">Aviso de privacidad</a>.
            </span>
          </label>
          <small v-if="errors.terminos" class="terminos-msg" role="alert">{{ errors.terminos }}</small>
        </div>

        <div class="buttons">
          <button type="button" class="btn-secondary" :disabled="enviando" @click="prevStep">Atrás</button>
          <button type="button" class="btn-success" :disabled="enviando" @click="submitStore">
            {{ enviando ? "Registrando…" : "Finalizar" }}
          </button>
        </div>
      </div>
    </div>

    <!-- Aviso de registro correcto antes de mandar al login -->
    <CustomToast
      v-if="showToast"
      :message="toastMensaje"
      :type="toastTipo"
      :duration="2500"
      @close="showToast = false"
    />
  </div>
</template>

<script setup lang="ts">
import TopBarFija from "@/components/TopBarFija.vue";
import { recortarFoto, recortarFotos } from "@/utils/recortarFoto";
import CustomToast from "@/components/CustomToast.vue";
import { ref, reactive, watch, computed, onMounted, defineAsyncComponent } from "vue";
import Swal from "sweetalert2";
import { useTiendas } from "@/composables/useTiendas";
import { hashPassword, errorLongitudPassword, PASSWORD_MIN, PASSWORD_MAX } from "@/composables/usePassword";
import { buscarPorCP, coloniasPorMunicipioConOrigen } from "@/composables/useCodigoPostal";
import router from "@/router";
import {
  obtenerMunicipios,
  obtenerPueblosPorMunicipio,
  obtenerTodosPueblos,
  tieneAlcance,
} from "@/composables/useLugar";
import type { MunicipioData } from "@/composables/useLugar";
import {
  obtenerCategorias,
  type CategoriaData,
} from "@/composables/useCategorias";
import eyeIcon from "@/assets/icons/eye.png";
import eyeOffIcon from "@/assets/icons/eye-off.png";
import { useConfiguracion } from "@/composables/useConfiguracion";
import AvisoProteccion from "@/components/AvisoProteccion.vue";
import { AVISOS_TIENDA, URL_PRIVACIDAD, URL_TERMINOS, aceptacionActual } from "@/legal/avisos";
import { esEnlaceValido, normalizarEnlace } from "@/utils/enlaces";
import { cpDeColonia } from "@/composables/coloniasLocales";
import { useHorarioRapido } from "@/composables/useHorarioRapido";
import { CATEGORIAS_SERVICIO, MODALIDADES_ATENCION, nombreCategoriaServicio, type TipoNegocio, type ModalidadAtencion } from "@/modules/servicios/tipos";
import { INFO_TIPOS_NEGOCIO, ETIQUETA_MODALIDAD, vendeProductos, ofreceServicios, atiendeADomicilio, envioDomicilioDe, listaDeTexto } from "@/modules/servicios/negocio";
import {
  revisarTelefonoNuevaTienda,
  revisarAgregarACuenta,
  hashDeCuenta,
  leerSesionTienda,
  guardarSesionTienda,
  MENSAJE_LIMITE_TIENDAS,
  MENSAJE_PASSWORD_CUENTA,
  MENSAJE_SIN_CUENTA,
} from "@/composables/cuentaTienda";
const { configuracion, registroTiendasAbierto, contactoSoporte } = useConfiguracion();
const step = ref(1);
const stepTitles = computed(() => [
  "Información básica",
  "Domicilio",
  "Contacto",
  ofreceServ.value && !vendeProd.value ? "Atención y horario" : "Ventas y horario",
  "Extras",
]);
const showPassword = ref(false);
const showPasswordConfirm = ref(false);

const categorias = ref<CategoriaData[]>([]);
const categoriaSeleccionada = ref("");
const mostrarListaCategorias = ref(false);

const form = ref({
  nombreTienda: "",
  // Qué ofrece: define qué pasos y herramientas tendrá la tienda (ver src/modules/servicios/negocio.ts)
  tipoNegocio: "productos" as TipoNegocio,
  categoriaServicio: "",
  modalidadAtencion: "local" as ModalidadAtencion,
  especialidadesTexto: "",
  experiencia: "",
  categoria: "",
  descripcion: "",
  email: "",
  telefono: "",
  calle: "",
  numero: "",
  colonia: "",
  cp: "",
  municipio: "",
  estado: "Jalisco", // por ahora todas las tiendas son de Jalisco
  pais: "México", // fijo, no editable
  facebook: "",
  instagram: "",
  // Enlace al perfil de la red: opcional, se activa con su casilla
  conEnlaceFacebook: false,
  facebookUrl: "",
  conEnlaceInstagram: false,
  instagramUrl: "",
  productos: "",
  metodosPago: [] as string[],
  envioDomicilio: false,
  zonasEntrega: [] as string[],
  horario: {} as Record<string, { inicio: string; fin: string }>,
  faq: "",
  certificaciones: "",
  blog: "",
  logo: null as File | null,
  gallery: [] as File[],
  incluyeWhatsapp: false,
  password: "",
  categoriaId: "",
  banner: null as File | null,
  confirmPassword: "",
});

/** Qué herramientas le tocan según lo que ofrece */
const vendeProd = computed(() => vendeProductos(form.value));
const ofreceServ = computed(() => ofreceServicios(form.value));
/** Las zonas se piden si hace envíos de productos o atiende a domicilio (cobertura) */
const mostrarZonas = computed(
  () => (vendeProd.value && form.value.envioDomicilio) || (ofreceServ.value && atiendeADomicilio(form.value.modalidadAtencion)),
);

// ------------------- BANNER -------------------
const bannerPreview = ref<string | null>(null);
const bannerInput = ref<HTMLInputElement | null>(null);
function triggerBanner() {
  bannerInput.value?.click();
}
async function handleBannerChange(e: Event) {
  const target = e.target as HTMLInputElement;
  if (target.files?.[0]) {
    const foto = await recortarFoto(target.files[0], "3:1"); // recorte básico: banner panorámico
    if (!foto) {
      target.value = "";
      return;
    }
    form.value.banner = foto;
    bannerPreview.value = URL.createObjectURL(foto);
  }
}
// ------------------- MUNICIPIOS Y PUEBLOS EN TIEMPO REAL -------------------
const municipios = ref<MunicipioData[]>([]);
const municipiosFiltrados = ref<MunicipioData[]>([]);
const pueblos = ref<string[]>([]);
const pueblosFiltrados = ref<string[]>([]);

const municipioSeleccionado = ref<MunicipioData | null>(null);
const puebloSeleccionado = ref("");
const mostrarListaMunicipios = ref(false);
const mostrarListaPueblos = ref(false);
const puebloDisabled = ref(false);

const todosPueblos = ref<string[]>([]);
/**
 * ¿La lista de colonias que se está mostrando es padrón cerrado?
 *
 * Lo es cuando la curó el admin (nodo `municipios` de la base) o cuando vino de
 * la API. El catálogo de la app no: se generó del padrón de SEPOMEX, que tiene
 * huecos —a San Martín le faltaba La Loma—, así que ahí la lista es sugerencia y
 * se acepta lo que la tienda escriba, para no dejar fuera a nadie.
 */
const listaEstricta = ref(false);
const pueblosZonaFiltrados = ref<string[]>([]);
const zonaSeleccionada = ref("");
const mostrarListaZonas = ref(false);
const agregarZonaHabilitada = ref(false);

// Seleccionar municipio y escuchar pueblos en tiempo real
/** El municipio se elige del menú: se busca su registro completo y se usa el mismo flujo de siempre */
async function alElegirMunicipio(nombre: string) {
  const m = municipios.value.find((x) => x.municipio === nombre);
  if (m) await seleccionarMunicipio(m);
}

async function seleccionarMunicipio(m: MunicipioData) {
  municipioSeleccionado.value = m;
  form.value.municipio = m.municipio;
  form.value.estado = m.estado;
  municipiosFiltrados.value = [];
  mostrarListaMunicipios.value = false;

  // Colonias: primero las guardadas del municipio; si no hay, se traen por API
  puebloSeleccionado.value = "";
  form.value.colonia = "";
  const guardadas = await obtenerPueblosPorMunicipio(m.municipio);
  pueblos.value = guardadas;
  pueblosFiltrados.value = [...guardadas];
  listaEstricta.value = guardadas.length > 0;
  if (!guardadas.length) {
    const { colonias, origen } = await coloniasPorMunicipioConOrigen(m.municipio);
    if (colonias.length) {
      pueblos.value = colonias;
      pueblosFiltrados.value = [...colonias];
      listaEstricta.value = origen === "api";
    }
  }

  // Municipio válido → habilitar pueblo y quitar error
  errors.value.municipio = "";
  puebloDisabled.value = false;
}

/**
 * Colonia elegida → C.P. escrito solo.
 *
 * Es la dirección contraria a `AUTOCOMPLETAR_POR_CP` (C.P. → colonias, apagado
 * porque depende de una API que ya se cayó dos veces): aquí el dato sale del
 * catálogo guardado en la app, que cubre los 125 municipios de Jalisco y siempre
 * está. Si de esa colonia no se puede afirmar el C.P. —no está en el catálogo, o
 * el padrón le da varios— no se toca lo que la tienda haya escrito; el campo se
 * puede corregir a mano en cualquier caso.
 */
async function autocompletarCpPorColonia() {
  const colonia = form.value.colonia;
  const cp = await cpDeColonia(form.value.municipio, colonia);
  // si mientras se leía el catálogo ya eligió otra, esta respuesta ya no aplica
  if (!cp || form.value.colonia !== colonia) return;
  form.value.cp = cp;
  errors.value.cp = "";
}

function seleccionarPueblo(pueblo: string) {
  puebloSeleccionado.value = pueblo;
  form.value.colonia = pueblo;
  autocompletarCpPorColonia();
  pueblosFiltrados.value = [];
  mostrarListaPueblos.value = false;
}

/**
 * Autocompletado por C.P.: apagado mientras se define la regla.
 *
 * Va como bandera tipada `boolean` y no como un `return` suelto: con el return,
 * todo lo de abajo queda inalcanzable, TypeScript deja de analizar el flujo y el
 * guardián `if (!info) return` ya no estrecha el tipo —salían 6 errores de
 * "possibly null" en código que nunca corre—. Así el apagado es explícito y los
 * tipos siguen limpios. Para reactivarlo: pon `true`.
 */
const AUTOCOMPLETAR_POR_CP: boolean = false;

// Al escribir un C.P. de 5 dígitos, busca colonias por API y autocompleta lo que se pueda
async function onCpInput() {
  if (!AUTOCOMPLETAR_POR_CP) return;
  form.value.cp = form.value.cp.replace(/\D/g, "").slice(0, 5);
  if (form.value.cp.length !== 5) return;
  const info = await buscarPorCP(form.value.cp);
  if (!info) return; // API caída/CORS: se sigue con captura manual
  if (info.colonias.length) {
    pueblos.value = info.colonias;
    pueblosFiltrados.value = [...info.colonias];
    puebloDisabled.value = false;
  }
  // El municipio solo se fija si la plataforma tiene alcance ahí
  if (info.municipio) {
    const existe = municipios.value.find((m) => m.municipio.toLowerCase() === info.municipio.toLowerCase());
    if (existe) {
      form.value.municipio = existe.municipio;
      errors.value.municipio = "";
      puebloDisabled.value = false;
    }
  }
}

// La colonia se puede elegir de la lista (si el municipio tiene colonias cargadas)
// o escribir a mano (municipios aún sin colonias). Lo tecleado cuenta como colonia.
function onColoniaInput() {
  form.value.colonia = puebloSeleccionado.value;
  autocompletarCpPorColonia(); // también si escribió el nombre completo sin abrir la lista
  pueblosFiltrados.value = pueblos.value.filter((p) =>
    p.toLowerCase().includes(puebloSeleccionado.value.toLowerCase()),
  );
}

// ------------------- HORARIO -------------------
const diasSemana = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];
const minEndTime = reactive<Record<string, string>>({});
diasSemana.forEach((dia) => (minEndTime[dia] = "00:00"));
form.value.horario = diasSemana.reduce((acc, dia) => {
  acc[dia] = { inicio: "", fin: "" };
  return acc;
}, {} as Record<string, { inicio: string; fin: string }>);

// Casillas "mismo horario de lunes a viernes" / "sábado y domingo igual" (useHorarioRapido.ts)
const { mismoEntreSemana, incluirFinDeSemana, alCambiarMismo, alCambiarFinDeSemana, diasVisibles, etiquetaDia } =
  useHorarioRapido(() => form.value.horario);

function updateMinEndTime(dia: string) {
  const inicio = form.value.horario[dia].inicio;
  if (inicio) {
    const [h, m] = inicio.split(":").map(Number);
    const date = new Date();
    date.setHours(h);
    date.setMinutes(m + 1);
    minEndTime[dia] = `${date.getHours().toString().padStart(2, "0")}:${date
      .getMinutes()
      .toString()
      .padStart(2, "0")}`;
  } else minEndTime[dia] = "00:00";
}

// ------------------- LOGO Y GALERÍA -------------------
const logoPreview = ref<string | null>(null);
const logoInput = ref<HTMLInputElement | null>(null);
const galleryPreview = ref<string[]>([]);
const galleryInput = ref<HTMLInputElement | null>(null);

function triggerLogo() {
  logoInput.value?.click();
}
async function handleLogoChange(e: Event) {
  const target = e.target as HTMLInputElement;
  if (target.files?.[0]) {
    const foto = await recortarFoto(target.files[0], "1:1"); // recorte básico: logo cuadrado
    if (!foto) {
      target.value = "";
      return;
    }
    form.value.logo = foto;
    logoPreview.value = URL.createObjectURL(foto);
  }
}
function triggerGallery() {
  galleryInput.value?.click();
}
async function handleGallery(e: Event) {
  const target = e.target as HTMLInputElement;
  if (target.files) {
    const elegidas = Array.from(target.files).slice(
      0,
      3 - form.value.gallery.length
    );
    const newFiles = await recortarFotos(elegidas, "4:3"); // recorte básico de cada foto
    target.value = "";
    form.value.gallery.push(...newFiles);
    galleryPreview.value = form.value.gallery.map((f) =>
      URL.createObjectURL(f)
    );
  }
}

// ------------------- ZONAS DE ENTREGA -------------------
const nuevaZona = ref("");
function seleccionarZona(z: string) {
  zonaSeleccionada.value = z;
  agregarZonaHabilitada.value = true;
  mostrarListaZonas.value = false;
}

function agregarZona() {
  if (agregarZonaHabilitada.value && zonaSeleccionada.value.trim() !== "") {
    form.value.zonasEntrega.push(zonaSeleccionada.value.trim());
    zonaSeleccionada.value = "";
    agregarZonaHabilitada.value = false;
  }
}

function eliminarZona(index: number) {
  form.value.zonasEntrega.splice(index, 1);
}
// ------------------- VALIDACIÓN Y PASOS -------------------
const { crearTienda } = useTiendas();

/*
 * Un celular puede tener hasta 3 tiendas con la misma contraseña (cuentaTienda.ts).
 * Si se llega desde "Agregar otra tienda" (hay sesión de tienda), el celular y el
 * correo vienen llenos: la tienda nueva queda en la misma cuenta.
 */
const sesionCuenta = leerSesionTienda();
/** true = llegó desde "Agregar otra tienda": ya está identificada y la tienda nueva usa la contraseña de su cuenta */
const agregandoACuenta = !!sesionCuenta;
if (sesionCuenta) {
  form.value.telefono = String(sesionCuenta.telefono || "").replace(/\D/g, "").slice(0, 10);
  form.value.email = sesionCuenta.email || "";
}
/** Lo que trae el formulario al abrir: no cuenta como avance para el aviso de salir */
const telefonoInicial = form.value.telefono;
const emailInicial = form.value.email;

/** El error de teléfono para una tienda nueva, o "" si se puede registrar */
async function errorTelefonoCuenta(): Promise<string> {
  if (agregandoACuenta) {
    // Sin contraseña que revisar: solo que haya lugar (el número viene de su sesión y no se puede cambiar)
    const r = await revisarAgregarACuenta(form.value.telefono);
    if (r === "limite") return MENSAJE_LIMITE_TIENDAS;
    if (r === "sin-cuenta") return MENSAJE_SIN_CUENTA;
    return "";
  }
  const revision = await revisarTelefonoNuevaTienda(form.value.telefono, form.value.password);
  if (revision === "limite") return MENSAJE_LIMITE_TIENDAS;
  if (revision === "password") return MENSAJE_PASSWORD_CUENTA;
  return "";
}
const errors = ref<any>({});
const aceptaTerminosTienda = ref(false);

// Candado de envío: crearTienda tarda (hash de contraseña + subida de logo,
// banner y galería), y sin esto cada toque extra en "Finalizar" creaba otra
// tienda, porque crearTienda hace push() y genera un id nuevo cada vez.
const enviando = ref(false);
const showToast = ref(false);
const toastMensaje = ref("");
const toastTipo = ref<"success" | "error" | "info">("success");

function avisar(mensaje: string, tipo: "success" | "error" | "info" = "success") {
  toastMensaje.value = mensaje;
  toastTipo.value = tipo;
  showToast.value = true;
}

async function validateStep() {
  errors.value = {};
  if (step.value === 1) {
    if (!form.value.nombreTienda)
      errors.value.nombreTienda = "El nombre es obligatorio";

    if (vendeProd.value && !form.value.categoria)
      errors.value.categoria = "Seleccione una categoría";
    if (ofreceServ.value && !form.value.categoriaServicio)
      errors.value.categoriaServicio = "Seleccione una categoría de servicios";

    if (!form.value.descripcion)
      errors.value.descripcion = "La descripción es obligatoria";

    if (!form.value.logo) errors.value.logo = "Debe subir un logotipo";

    if (!agregandoACuenta) {
      if (!form.value.password)
        errors.value.password = "La contraseña es obligatoria";
      else {
        const err = errorLongitudPassword(form.value.password);
        if (err) errors.value.password = err;
      }

      if (!form.value.confirmPassword)
        errors.value.confirmPassword = "Confirme su contraseña";
      else if (form.value.password !== form.value.confirmPassword)
        errors.value.confirmPassword = "Las contraseñas no coinciden";
    }
  }
  if (step.value === 2) {
    // Validaciones existentes
    if (!form.value.calle) errors.value.calle = "La calle es obligatoria";
    if (!form.value.numero) errors.value.numero = "El número es obligatorio";
    if (!form.value.colonia)
      errors.value.colonia = "El pueblo/colonia es obligatorio";
    if (!form.value.cp) errors.value.cp = "El código postal es obligatorio";
    else if (form.value.cp.replace(/\D/g, "").length !== 5)
      errors.value.cp = "El código postal debe tener 5 dígitos";
    if (!form.value.estado) errors.value.estado = "El estado es obligatorio";

    // --- VALIDACIÓN DE MUNICIPIO ---
    const municipioValido = municipios.value.some(
      (m) => m.municipio.toLowerCase() === form.value.municipio.toLowerCase()
    );
    if (!municipioValido) {
      errors.value.municipio = "Municipio no válido";
      puebloDisabled.value = true;
    }

    // --- VALIDACIÓN DE PUEBLO / COLONIA ---
    // Se exige estar en la lista solo cuando esa lista es padrón cerrado: la que
    // curó el admin o la de la API. Con el catálogo de la app se acepta lo que la
    // tienda escriba, porque el padrón de SEPOMEX tiene huecos y no se trata de
    // dejar fuera a una colonia que falte.
    if (listaEstricta.value && form.value.colonia && !pueblos.value.includes(form.value.colonia)) {
      errors.value.colonia = "Pueblo/Colonia no válido";
    }
  }

  if (step.value === 3) {
    const errorTel = await errorTelefonoCuenta();
    if (errorTel) errors.value.telefono = errorTel;
    else if (!form.value.email) errors.value.email = "El email es obligatorio";
    else if (!/\S+@\S+\.\S+/.test(form.value.email))
      errors.value.email = "Email inválido";
    if (!form.value.telefono)
      errors.value.telefono = "El teléfono es obligatorio";
    else if (form.value.telefono.replace(/\D/g, "").length !== 10)
      errors.value.telefono = "El teléfono debe tener 10 dígitos";

    // Si pidió enlace, tiene que servir: va a un href que verán sus clientes
    if (form.value.conEnlaceFacebook && form.value.facebook.trim() && !esEnlaceValido(form.value.facebookUrl))
      errors.value.facebookUrl = "Escribe una dirección válida (ej. facebook.com/mi-tienda)";
    if (form.value.conEnlaceInstagram && form.value.instagram.trim() && !esEnlaceValido(form.value.instagramUrl))
      errors.value.instagramUrl = "Escribe una dirección válida (ej. instagram.com/mi-tienda)";
  }
  if (step.value === 5 && !aceptaTerminosTienda.value) {
    errors.value.terminos = "Debes aceptar los Términos y condiciones para registrar tu tienda";
  }
  if (step.value === 4) {
    if (form.value.metodosPago.length === 0)
      errors.value.metodosPago = "Seleccione al menos un método de pago";
    // Quien atiende a domicilio dice dónde (la cobertura)
    if (ofreceServ.value && !vendeProd.value && atiendeADomicilio(form.value.modalidadAtencion) && form.value.zonasEntrega.length === 0)
      errors.value.zonas = "Agrega al menos una zona de cobertura";
    const horariosCompletos = Object.values(form.value.horario).some(
      (h) => h.inicio && h.fin
    );
    if (!horariosCompletos)
      errors.value.horario = "Debe ingresar al menos un horario válido";
    const diasInvalidos: string[] = [];
    Object.entries(form.value.horario).forEach(([dia, h]) => {
      if (h.inicio && h.fin && h.fin <= h.inicio) diasInvalidos.push(dia);
    });
    if (diasInvalidos.length > 0)
      errors.value.horario = `Por favor, corrige los horarios: ${diasInvalidos.join(
        ", "
      )}.`;
  }
  return Object.keys(errors.value).length === 0;
}

async function nextStep() {
  if ((await validateStep()) && step.value < 5) step.value++;
}
function prevStep() {
  if (step.value > 1) step.value--;
}

// Botón "Llenar con datos de prueba": solo existe en `npm run dev`. Con
// import.meta.env.DEV en false (build de producción) Vite elimina el botón y
// src/dev/datosPrueba.ts del bundle.
const BotonDatosPrueba = import.meta.env.DEV ? defineAsyncComponent(() => import('@/dev/BotonDatosPrueba.vue')) : null;

/** Llena los 5 pasos de una vez (se queda en el paso actual) */
async function llenarConDatosPrueba() {
  if (import.meta.env.DEV) {
    const d = await import("@/dev/datosPrueba");
    const nombre = d.nombreTiendaPrueba();
    Object.assign(form.value, {
      nombreTienda: nombre,
      descripcion: "Tienda de prueba creada en local para revisar el registro.",
      password: d.PASSWORD_PRUEBA,
      confirmPassword: d.PASSWORD_PRUEBA,
      calle: d.callePrueba(),
      numero: d.numeroPrueba(),
      telefono: d.telefonoPrueba(),
      email: d.correoPrueba("tienda"),
      incluyeWhatsapp: true,
      metodosPago: ["Efectivo", "Transferencia"],
      blog: "¡Abrimos de prueba! Esta tienda la creó el botón de datos de prueba.",
    });
    if (!form.value.categoria && categorias.value[0]) form.value.categoria = categorias.value[0].id;

    const logo = await d.imagenPrueba(nombre.slice(0, 2).toUpperCase(), "logo-prueba.png");
    form.value.logo = logo;
    logoPreview.value = URL.createObjectURL(logo);

    // Ubicación: el primer municipio con alcance y la primera colonia de su lista
    const municipio = municipios.value[0];
    if (municipio) {
      await seleccionarMunicipio(municipio);
      const colonia = pueblos.value[0] ?? "Centro";
      seleccionarPueblo(colonia);
      await autocompletarCpPorColonia();
    }
    if (!form.value.cp) form.value.cp = "44100";

    // Horario: lunes a viernes de 9 a 18 (useHorarioRapido lo copia a los cinco días)
    mismoEntreSemana.value = true;
    incluirFinDeSemana.value = false;
    form.value.horario.Lunes = { inicio: "09:00", fin: "18:00" };
    errors.value = {};
  }
}

/* Salir con la flecha de regresar: si ya capturó algo, se avisa que se pierde */
const registroTerminado = ref(false);
const hayAvance = computed(() => {
  const f = form.value;
  return (
    step.value > 1 ||
    [f.nombreTienda, f.categoria, f.descripcion, f.password].some((v) => String(v || "").trim()) ||
    // celular y correo cuentan solo si no son los que se llenaron solos desde la sesión
    (f.telefono.trim() !== "" && f.telefono !== telefonoInicial) ||
    (f.email.trim() !== "" && f.email !== emailInicial) ||
    !!f.logo ||
    !!f.banner
  );
});

async function salirDelRegistro() {
  if (hayAvance.value && !registroTerminado.value) {
    const r = await Swal.fire({
      icon: "warning",
      title: "¿Salir del registro?",
      text: "Perderás lo que llevas capturado de tu tienda.",
      showCancelButton: true,
      confirmButtonText: "Salir",
      cancelButtonText: "Seguir registrando",
      // Los dos botones siguen la paleta activa: "Seguir" con el color de botón y
      // "Salir" con el de cabecera (siempre oscuro, texto blanco)
      confirmButtonColor: "var(--color-bg-blue-dark)",
      cancelButtonColor: "var(--color-bg-blue-ligth)",
      reverseButtons: true,
    });
    if (!r.isConfirmed) return;
  }
  router.back();
}

// ------------------- ENVÍO -------------------
async function submitStore() {
  // Primer candado: si ya se está registrando, ignorar los toques siguientes.
  // Se pone ANTES de cualquier await, y por eso de forma síncrona: si se pusiera
  // después del primer await, los toques seguidos alcanzarían a pasar todos por
  // aquí con el candado aún abierto y volveríamos a crear tiendas de más.
  if (enviando.value) return;
  enviando.value = true;

  try {
    if (!registroTiendasAbierto.value) {
      alert(configuracion.value.registro.mensajeCerrado);
      enviando.value = false;
      return;
    }
    if (!(await validateStep())) {
      enviando.value = false; // hay errores que corregir: se puede reintentar
      return;
    }

    // Segundo candado: el teléfono se revisó en el paso 3, pero desde entonces
    // pudo registrarse otra tienda con él (otra pestaña, un intento anterior que
    // sí llegó) y llegar al máximo, o cambiar la contraseña del paso 1.
    const errorTel = await errorTelefonoCuenta();
    if (errorTel) {
      step.value = 3;
      errors.value.telefono = errorTel;
      avisar(errorTel, "error");
      enviando.value = false; // se puede corregir el teléfono y reintentar
      return;
    }

    // Al agregar otra tienda a su cuenta se reutiliza la contraseña (hash) que ya tienen sus otras tiendas
    const hashedPassword = agregandoACuenta ? await hashDeCuenta(form.value.telefono) : await hashPassword(form.value.password);
    if (!hashedPassword) {
      errors.value.telefono = MENSAJE_SIN_CUENTA;
      avisar(MENSAJE_SIN_CUENTA, "error");
      enviando.value = false;
      return;
    }

    // Buscar el nombre de la categoría seleccionada
    const categoriaObj = categorias.value.find(
      (c) => c.id === form.value.categoria
    );

    // Los enlaces se guardan ya normalizados (https, sin esquemas raros) y las
    // casillas no se guardan: son del formulario, no de la tienda.
    // La confirmación de la contraseña es solo del formulario: nunca viaja a la base
    const { conEnlaceFacebook, conEnlaceInstagram, especialidadesTexto, modalidadAtencion, categoriaServicio, experiencia, confirmPassword: _confirmacion, ...datos } = form.value;
    const tipo = form.value.tipoNegocio;
    const conServicios = ofreceServicios(form.value);
    const envioDomicilio = envioDomicilioDe(tipo, modalidadAtencion, form.value.envioDomicilio);

    const aceptacion = aceptacionActual();
    const nuevaId = await crearTienda({
      ...datos,
      aceptoTerminos: true,
      versionTerminos: aceptacion.version,
      aceptoTerminosEn: aceptacion.fecha,
      facebookUrl: conEnlaceFacebook ? normalizarEnlace(form.value.facebookUrl) || "" : "",
      instagramUrl: conEnlaceInstagram ? normalizarEnlace(form.value.instagramUrl) || "" : "",
      password: hashedPassword,
      logoFile: form.value.logo ?? undefined,
      galleryFiles: form.value.gallery,
      // Tienda de solo servicios: su categoría es la de servicios (no hay catálogo de productos)
      categoriaId: vendeProd.value ? form.value.categoria : "", // el id
      categoria: vendeProd.value ? categoriaObj?.nombre ?? "" : nombreCategoriaServicio(categoriaServicio), // el nombre
      tipoNegocio: tipo,
      envioDomicilio,
      zonasEntrega: envioDomicilio ? form.value.zonasEntrega : [],
      // Datos propios de los servicios: solo si los ofrece (Firebase no admite undefined)
      ...(conServicios
        ? { modalidadAtencion, categoriaServicio, especialidades: listaDeTexto(especialidadesTexto), experiencia: experiencia.trim() }
        : {}),
      bannerFile: form.value.banner ?? undefined,
    });
    // El aviso se ve un momento antes de mandar al login, si no la pantalla
    // cambia de golpe y no queda claro que sí se registró.
    avisar("¡Tienda registrada con éxito!", "success");
    registroTerminado.value = true;
    // Desde "Agregar otra tienda": la nueva entra a la cuenta y se vuelve al perfil,
    // donde aparece en "Mis tiendas" sin tener que iniciar sesión otra vez
    const sesion = leerSesionTienda();
    if (sesion && nuevaId && String(sesion.telefono) === form.value.telefono) {
      guardarSesionTienda({
        ...sesion,
        cuenta: [...sesion.cuenta, { id: String(nuevaId), nombreTienda: form.value.nombreTienda }],
      });
      setTimeout(() => router.replace("/store/profile"), 1800);
    } else {
      setTimeout(() => router.replace("/store/login"), 1800);
    }
  } catch (err) {
    console.error("Error registrando tienda:", err);
    avisar("Ocurrió un error al registrar la tienda", "error");
    // Solo aquí se suelta el candado: tras un registro correcto se mantiene
    // puesto hasta que la vista se va, para que no se pueda mandar de nuevo.
    enviando.value = false;
  }
}

function seleccionarCategoria(cat: CategoriaData) {
  categoriaSeleccionada.value = cat.nombre;
  mostrarListaCategorias.value = false;
  errors.value.categoria = "";
}

function validarCategoria() {
  if (
    !categorias.value.some(
      (c) =>
        c.nombre.toLowerCase() === categoriaSeleccionada.value.toLowerCase()
    )
  ) {
    errors.value.categoria = "Categoría no válida";
  } else {
    errors.value.categoria = "";
  }
}
// ------------------- ON MOUNT -------------------
onMounted(async () => {
  categorias.value = await obtenerCategorias();
  const lista = await obtenerMunicipios();
  // Solo los municipios donde la plataforma tiene alcance (los que marca el admin)
  municipios.value = lista.filter(tieneAlcance);
  municipiosFiltrados.value = municipios.value; // inicialmente todos
});

onMounted(async () => {
  todosPueblos.value = await obtenerTodosPueblos();
  pueblosZonaFiltrados.value = [...todosPueblos.value];
});

// Filtrar municipios mientras escribe
// ------------------- VALIDACIÓN DE MUNICIPIO -------------------

watch(zonaSeleccionada, (val) => {
  if (!val) {
    pueblosZonaFiltrados.value = [...todosPueblos.value];
    agregarZonaHabilitada.value = false;
    return;
  }

  pueblosZonaFiltrados.value = todosPueblos.value.filter((p) =>
    p.toLowerCase().includes(val.toLowerCase())
  );

  agregarZonaHabilitada.value = todosPueblos.value.some(
    (p) => p.toLowerCase() === val.toLowerCase()
  );
});
watch(
  () => form.value.municipio,
  (val) => {
    // Filtrar lista para autocomplete
    municipiosFiltrados.value = municipios.value.filter((m) =>
      m.municipio.toLowerCase().includes(val.toLowerCase())
    );

    // Validar municipio escrito
    const existe = municipios.value.some(
      (m) => m.municipio.toLowerCase() === val.toLowerCase()
    );

    if (!val || !existe) {
      errors.value.municipio = "Municipio no válido";
      puebloDisabled.value = true;
      puebloSeleccionado.value = "";
      form.value.colonia = "";
    } else {
      errors.value.municipio = "";
      puebloDisabled.value = false;
    }
  }
);

// Filtrar pueblos mientras escribe
watch(
  () => puebloSeleccionado.value,
  (val) => {
    if (!val) {
      pueblosFiltrados.value = [...pueblos.value];
      form.value.colonia = "";
      errors.value.colonia = "Pueblo/Colonia no válido";
      return;
    }
    pueblosFiltrados.value = pueblos.value.filter((p) =>
      p.toLowerCase().includes(val.toLowerCase())
    );

    // Validación de pueblo
    if (!pueblos.value.some((p) => p.toLowerCase() === val.toLowerCase())) {
      errors.value.colonia = "Pueblo/Colonia no válido";
    } else {
      errors.value.colonia = "";
    }
  }
);
</script>

<style scoped>
/* ===== Contenedor ===== */
.wizard-container {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  background: var(--color-bg-blue-dark);
  background-image:
    radial-gradient(circle at 15% 10%, rgba(245, 158, 11, 0.18), transparent 45%),
    radial-gradient(circle at 85% 90%, color-mix(in srgb, var(--color-bg-blue-ligth) 25%, transparent), transparent 50%);
  font-family: 'Poppins', 'Segoe UI', sans-serif;
  position: relative;
  padding-bottom: 2rem;
  box-sizing: border-box;
}

.btn-icon.back {
  position: absolute;
  top: 1rem;
  left: 1rem;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--surface);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
  cursor: pointer;
  z-index: 5;
}

/* ===== Encabezado ===== */
.wizard-header {
  width: 100%;
  padding: 3.5rem 1rem 2rem;
  text-align: center;
  color: #fff;
  background: var(--color-bg-blue-dark);
  border-bottom: 3px solid #f59e0b;
  border-radius: 0 0 40px 40px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
  box-sizing: border-box;
}
.store-emblem {
  width: 56px;
  height: 56px;
  margin: 0 auto 0.7rem;
  border-radius: 16px;
  background: linear-gradient(135deg, #f59e0b, #d97706);
  color: var(--text);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 20px rgba(245, 158, 11, 0.35);
}
.store-emblem svg {
  width: 32px;
  height: 32px;
}
.badge {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.18);
  border: 1px solid rgba(245, 158, 11, 0.5);
  color: #fbbf24;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 1px;
  text-transform: uppercase;
  margin-bottom: 0.6rem;
}
.header-title {
  font-size: 1.6rem;
  font-weight: 700;
  margin: 0;
}
.step-indicator {
  margin: 0.3rem 0 0;
  font-size: 0.9rem;
  opacity: 0.8;
}
.progress-bar {
  height: 6px;
  max-width: 320px;
  margin: 1rem auto 0;
  background: rgba(255, 255, 255, 0.15);
  border-radius: 4px;
  overflow: hidden;
}
.progress {
  height: 100%;
  background: linear-gradient(90deg, #fbbf24, #f59e0b);
  border-radius: 4px;
  transition: width 0.3s ease;
}

/* ===== Tarjeta ===== */
.wizard-card {
  width: 90%;
  max-width: 560px;
  margin-top: -1.5rem;
  background: var(--surface);
  padding: 2rem 1.5rem;
  border-radius: 20px;
  box-shadow: 0 8px 25px rgba(0, 0, 0, 0.25);
  box-sizing: border-box;
}
.step-title {
  font-weight: 700;
  color: var(--text);
  font-size: 1.25rem;
  margin: 0 0 1.2rem;
  padding-bottom: 0.6rem;
  border-bottom: 2px solid #fef3c7;
}

/* ===== Registro cerrado ===== */
.registro-cerrado {
  margin: 0 0 1rem;
  padding: 12px 14px;
  border-radius: 12px;
  border-left: 4px solid #d9534f;
  background: #fdecea;
  color: #8a1f1b;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.9rem;
}
.registro-contacto {
  font-size: 0.83rem;
  opacity: 0.9;
}
.wizard-step.deshabilitado {
  opacity: 0.55;
  pointer-events: none;
}

/* ===== Campos ===== */
.form-group {
  margin-bottom: 1.1rem;
  display: flex;
  flex-direction: column;
}
.form-group label,
.address-group label {
  font-weight: 600;
  font-size: 0.9rem;
  color: var(--text);
  margin-bottom: 6px;
}
.field-hint {
  margin: -2px 0 8px;
  font-size: 0.8rem;
  color: var(--text-muted);
}
.form-input,
textarea,
select {
  width: 100%;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--border);
  font-size: 16px; /* evita zoom automático en iOS */
  font-family: inherit;
  box-sizing: border-box;
  background: var(--surface);
  color: var(--text);
  transition: border-color 0.2s, box-shadow 0.2s;
}
textarea {
  min-height: 90px;
  resize: vertical;
}
.form-input:focus,
textarea:focus,
select:focus {
  outline: none;
  border-color: #f59e0b;
  box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.2);
}
.form-input:disabled {
  background: var(--surface-2);
  color: var(--text-muted);
}
.form-input[readonly] {
  background: var(--surface-2);
}

/* Inputs con icono */
.input-with-icon {
  position: relative;
}
.input-with-icon + .input-with-icon {
  margin-top: 10px;
}
.input-with-icon .input-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  width: 20px;
  height: 20px;
  z-index: 2;
  pointer-events: none;
  opacity: 0.7;
}
.input-with-icon input,
.input-with-icon select,
.input-with-icon textarea {
  padding-left: 42px;
}

/* Contraseña */
.password-input input {
  padding-right: 46px;
}
.toggle-password {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  width: 34px;
  height: 34px;
  padding: 0;
  border: none;
  background: transparent;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.toggle-password:hover {
  background: var(--aviso-fondo);
}
.toggle-password img {
  width: 20px;
  height: 20px;
  display: block;
  opacity: 0.75;
}
/* Oculta el ojo nativo de Edge/IE para no duplicar el botón propio */
.form-input::-ms-reveal,
.form-input::-ms-clear {
  display: none;
}

/* Select de categoría con icono */
.select-container {
  position: relative;
  display: flex;
  align-items: center;
}
.icono-select {
  width: 28px;
  height: 28px;
  object-fit: cover;
  border-radius: 6px;
  position: absolute;
  left: 10px;
  z-index: 2;
  pointer-events: none;
}
.select-with-icon {
  padding-left: 48px;
}

/* Errores */
.error-msg {
  color: #d9534f;
  font-size: 0.82rem;
  margin-top: 5px;
}

/* ===== Domicilio (grid) ===== */
.address-group {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 12px;
}
.address-group > div {
  display: flex;
  flex-direction: column;
}
.col-large {
  grid-column: span 8;
}
.col-small {
  grid-column: span 4;
}
.full-width {
  grid-column: span 12;
}

/* Autocompletado */
.autocomplete-list {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  max-height: 200px;
  overflow-y: auto;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  z-index: 10;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.15);
  list-style: none;
  padding: 4px 0;
  margin: 4px 0 0;
}
.autocomplete-list li {
  padding: 10px 14px;
  cursor: pointer;
  font-size: 0.95rem;
}
.autocomplete-list li:hover {
  background: var(--aviso-fondo);
}

/* ===== Subida de imágenes ===== */
.hidden-input {
  display: none;
}
.banner-upload,
.logo-upload,
.gallery-item {
  border: 2px dashed #f59e0b;
  border-radius: 14px;
  background: #fffbeb;
  color: #b45309;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  overflow: hidden;
  transition: background 0.2s, border-color 0.2s;
}
.banner-upload:hover,
.logo-upload:hover,
.gallery-item.add-image:hover {
  background: var(--aviso-fondo);
  border-color: #d97706;
}
.banner-upload {
  width: 100%;
  height: 150px;
}
.logo-upload {
  width: 120px;
  height: 120px;
  margin: 0 auto;
}
.add-banner,
.add-logo {
  font-size: 2.2rem;
  font-weight: 700;
  line-height: 1;
}
.upload-hint {
  font-size: 0.8rem;
  font-weight: 600;
  margin-top: 4px;
}
.banner-preview,
.logo-preview {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.logo-preview {
  object-fit: contain;
}

/* Galería */
.gallery-upload {
  display: flex;
  gap: 12px;
  justify-content: center;
  flex-wrap: wrap;
  margin-top: 6px;
}
.gallery-item {
  width: 110px;
  height: 110px;
}
.gallery-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.gallery-item.add-image {
  font-size: 2rem;
  font-weight: 700;
}

/* ===== Contacto ===== */
.checkbox-with-icon {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  font-size: 0.9rem;
  color: var(--text);
}
.checkbox-with-icon input[type="checkbox"],
.check-card input[type="checkbox"],
.payment-option input[type="checkbox"] {
  accent-color: #f59e0b;
  width: 18px;
  height: 18px;
  cursor: pointer;
  flex-shrink: 0;
}
.wa-icon {
  width: 20px;
  height: 20px;
}

/* ===== Ventas ===== */
.payment-options {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.form-group .payment-option,
.form-group .check-card {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.95rem;
  font-weight: 500;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid var(--border);
  cursor: pointer;
  background: var(--surface);
  transition: border-color 0.2s, background 0.2s;
  margin-bottom: 0;
}
.payment-option {
  flex: 1 1 140px;
}
.payment-option:hover,
.check-card:hover {
  border-color: #f59e0b;
  background: var(--aviso-fondo);
}
.payment-option:has(input:checked),
.check-card:has(input:checked) {
  border-color: #f59e0b;
  background: var(--aviso-fondo);
}
.payment-icon {
  width: 24px;
  height: 24px;
  object-fit: contain;
}

/* Zonas de entrega */
.input-with-button {
  display: flex;
  gap: 8px;
  align-items: center;
  position: relative;
}
.btn-add {
  flex-shrink: 0;
  background: var(--color-bg-blue-dark);
  color: #fff;
  border: none;
  padding: 12px 16px;
  border-radius: 12px;
  cursor: pointer;
  font-weight: 600;
  font-family: inherit;
}
.btn-add:hover:not(:disabled) {
  background: var(--color-bg-blue-dark);
}
.btn-add:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.zona-list {
  list-style: none;
  padding: 0;
  margin: 10px 0 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.zona-item {
  background: #fef3c7;
  color: #78350f;
  padding: 6px 12px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.9rem;
  font-weight: 500;
}
.remove-zona {
  background: transparent;
  border: none;
  color: #b45309;
  cursor: pointer;
  font-size: 14px;
  padding: 0 2px;
}

/* Horario */
.horario-pista {
  display: block;
  margin: 0 0 0.6rem;
  font-size: 0.78rem;
  color: var(--text-muted);
}
.day-schedule {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid #f3f4f6;
}
.day-schedule:last-of-type {
  border-bottom: none;
}
.day-schedule strong {
  width: 90px;
  font-weight: 600;
  font-size: 0.9rem;
  color: var(--text);
}
.day-schedule input[type="time"] {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--border);
  font-size: 0.9rem;
  font-family: inherit;
  background: var(--surface);
}
.day-schedule input[type="time"]:focus {
  outline: none;
  border-color: #f59e0b;
  box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.2);
}
.day-schedule span {
  font-size: 0.85rem;
  color: var(--text-muted);
}

/* ===== Botones ===== */
.buttons {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-top: 1.5rem;
}
.buttons button {
  flex: 1;
}
.btn-primary,
.btn-secondary,
.btn-success {
  border: none;
  padding: 13px 20px;
  border-radius: 12px;
  cursor: pointer;
  font-weight: 700;
  font-size: 1rem;
  font-family: inherit;
  transition: all 0.2s;
}
.btn-primary,
.btn-success {
  color: var(--text);
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  box-shadow: 0 6px 14px rgba(245, 158, 11, 0.35);
}
.btn-primary:hover,
.btn-success:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
}
.btn-secondary {
  background: var(--surface);
  color: var(--text);
  border: 2px solid var(--color-bg-blue-dark);
  padding: 11px 20px;
}
.btn-secondary:hover {
  background: var(--color-bg-blue-dark);
  color: #fff;
}

/* ===== Responsive ===== */
@media (max-width: 480px) {
  .wizard-header {
    padding: 3.25rem 1rem 1.75rem;
    border-radius: 0 0 28px 28px;
  }
  .wizard-card {
    width: calc(100% - 1.5rem);
    padding: 1.5rem 1rem;
    margin-top: -1.25rem;
  }
  .col-large {
    grid-column: span 7;
  }
  .col-small {
    grid-column: span 5;
  }
  .day-schedule strong {
    width: 78px;
    font-size: 0.85rem;
  }
}
@media (min-width: 900px) {
  .wizard-container {
    padding: 2rem 1rem;
  }
  .wizard-header {
    max-width: 640px;
    border-radius: 24px 24px 0 0;
    padding-top: 2.5rem;
  }
  .wizard-card {
    max-width: 640px;
    width: 100%;
    margin-top: 0;
    border-radius: 0 0 24px 24px;
    padding: 2.25rem 2rem;
  }
  .btn-icon.back {
    top: 1.5rem;
    left: 1.5rem;
  }
}

/* Casilla "Agregar enlace" y su campo, bajo cada red social */
.red-check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0.15rem 0 0.5rem;
  font-size: 0.85rem;
  color: var(--text-muted);
  cursor: pointer;
}
.red-check input {
  width: 1rem;
  height: 1rem;
  accent-color: var(--brand-blue-text);
}
.red-enlace {
  margin-bottom: 0.75rem;
}
.red-enlace .error {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.78rem;
  color: #c0392b;
}

.terminos-tienda { display: flex; align-items: flex-start; gap: 8px; font-size: 0.9rem; cursor: pointer; }
.terminos-tienda input { margin-top: 3px; }
.terminos-tienda a { color: var(--brand-blue-text); font-weight: 600; }
.terminos-error { color: #d93025; }
.terminos-msg { display: block; margin-top: 4px; color: #d93025; font-size: 0.82rem; }

/* ¿Qué ofreces? */
.tipo-negocio { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.tipo-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 12px;
  border: 1.5px solid var(--border);
  border-radius: 14px;
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
  text-align: left;
}
.tipo-card input { position: absolute; opacity: 0; pointer-events: none; }
.tipo-card.activo { border-color: var(--brand-blue-text); background: var(--brand-blue-soft); }
.tipo-card:has(input:focus-visible) { outline: 2px solid var(--brand-blue-text); outline-offset: 2px; }
.tipo-icono { font-size: 1.5rem; }
.tipo-card small { color: var(--text-muted); font-size: 0.75rem; line-height: 1.3; }
@media (max-width: 520px) {
  .tipo-negocio { grid-template-columns: 1fr; }
  .tipo-card { flex-direction: row; flex-wrap: wrap; align-items: center; }
  .tipo-card small { flex-basis: 100%; }
}

.nota-cuenta p { margin: 0; padding: 10px 12px; border-radius: 10px; background: var(--brand-blue-soft); color: var(--text); font-size: 0.88rem; line-height: 1.45; text-align: left; }
.nota-cuenta strong { color: var(--brand-blue-text); }
</style>
