<template>
  <!-- El header va fijo arriba; esta caja ocupa su alto para que el contenido no quede debajo -->
  <div class="admin-topbar-espacio" :style="{ height: alto ? `${alto}px` : undefined }">
  <header ref="header" class="admin-topbar">
    <div class="brand">
      <ArrowBack v-if="volver" class="btn-back" @click="$router.push(volver)" />
      <router-link v-else to="/admin" class="admin-emblem" aria-label="Tablero">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" />
          <path d="M9.5 12l2 2 3.5-4" />
        </svg>
      </router-link>
      <div>
        <p class="brand-title">{{ titulo }}</p>
        <p class="brand-sub">Crustore · Admin</p>
      </div>
    </div>

    <nav class="nav">
      <router-link to="/admin" class="nav-link" exact-active-class="active">Tablero</router-link>
      <router-link to="/admin/tiendas" class="nav-link" active-class="active">Tiendas</router-link>
      <router-link to="/admin/categorias" class="nav-link" active-class="active">Categorías</router-link>
      <router-link to="/admin/banners" class="nav-link" active-class="active">Banners</router-link>
      <router-link to="/admin/sorteos" class="nav-link" active-class="active">Sorteos</router-link>
      <router-link to="/admin/municipios" class="nav-link" active-class="active">Municipios</router-link>
      <router-link to="/admin/apariencia" class="nav-link" active-class="active">Apariencia</router-link>
      <router-link to="/admin/configuracion" class="nav-link" active-class="active">Configuración</router-link>
      <router-link to="/admin/cuentas" class="nav-link" active-class="active">Cuentas</router-link>
    </nav>

    <div class="user">
      <!-- Cambiar a los perfiles registrados con el celular del admin -->
      <div class="notif" @keydown.escape="perfilAbierto = false">
        <button
          type="button"
          class="notif-btn"
          aria-label="Cambiar de perfil"
          title="Cambiar de perfil"
          data-test="abrir-perfiles"
          @click="abrirPerfiles"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        </button>

        <Teleport to="body">
          <div v-if="perfilAbierto" class="notif-overlay" @click.self="perfilAbierto = false">
            <div class="notif-panel" role="dialog" aria-label="Cambiar de perfil">
              <div class="notif-head">
                <strong>Cambiar de perfil</strong>
                <button type="button" class="notif-cerrar" aria-label="Cerrar" @click="perfilAbierto = false">✕</button>
              </div>
              <p v-if="cargandoPerfiles" class="notif-vacio">Buscando tus perfiles...</p>
              <p v-else-if="errorPerfiles" class="notif-vacio">{{ errorPerfiles }}</p>
              <ul v-else class="notif-lista">
                <li>
                  <div class="notif-item perfil-item perfil-actual">
                    <span class="notif-nombre">Administrador · actual</span>
                    <span class="notif-meta">{{ admin?.nombre }}</span>
                  </div>
                </li>
                <li v-if="perfiles.cliente">
                  <button type="button" class="notif-item perfil-item" data-test="perfil-cliente" @click="irACliente">
                    <span class="notif-nombre">Cliente</span>
                    <span class="notif-meta">{{ perfiles.cliente.nombre || 'Mi cuenta' }}</span>
                  </button>
                </li>
                <li v-for="t in perfiles.tiendas" :key="t.id">
                  <button type="button" class="notif-item perfil-item" data-test="perfil-tienda" @click="irATienda(t)">
                    <span class="notif-nombre">Tienda</span>
                    <span class="notif-meta">{{ t.nombreTienda }}</span>
                  </button>
                </li>
              </ul>
              <p v-if="!cargandoPerfiles && !errorPerfiles && !perfiles.cliente && !perfiles.tiendas.length" class="notif-vacio" data-test="sin-perfiles">
                {{
                  celularBuscado
                    ? `Tu celular (terminado en ${celularBuscado.slice(-4)}) no tiene otros perfiles registrados.`
                    : 'Tu cuenta de administrador no tiene un celular guardado.'
                }}
                Aquí solo aparecen el cliente y las tiendas registrados con ese mismo celular.
              </p>
            </div>
          </div>
        </Teleport>
      </div>

      <!-- Notificaciones: pagos por confirmar -->
      <div class="notif" @keydown.escape="notifAbierto = false">
        <button
          type="button"
          class="notif-btn"
          :class="{ activo: pendientes.length }"
          :aria-label="`${pendientes.length} pagos por confirmar`"
          :title="pendientes.length ? `${pendientes.length} pago(s) por confirmar` : 'Sin pagos por confirmar'"
          @click="notifAbierto = !notifAbierto"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.7 21a2 2 0 0 1-3.4 0" />
          </svg>
          <span v-if="pendientes.length" class="notif-badge">{{ pendientes.length > 99 ? '99+' : pendientes.length }}</span>
        </button>

        <!-- El panel se teleporta a <body> para no quedar recortado: en móvil se ve
             centrado, en escritorio arriba a la derecha (como desplegable). -->
        <Teleport to="body">
          <div v-if="notifAbierto" class="notif-overlay" @click.self="notifAbierto = false">
            <div class="notif-panel" role="dialog" aria-label="Pagos por confirmar">
              <div class="notif-head">
                <strong>Pagos por confirmar</strong>
                <button type="button" class="notif-cerrar" aria-label="Cerrar" @click="notifAbierto = false">✕</button>
              </div>
              <p v-if="!pendientes.length" class="notif-vacio">No hay avisos pendientes.</p>
              <ul v-else class="notif-lista">
                <li v-for="s in pendientes.slice(0, 8)" :key="s.id">
                  <router-link :to="`/admin/tiendas/${s.tiendaId}`" class="notif-item" @click="notifAbierto = false">
                    <span class="notif-nombre">{{ s.nombreTienda || s.tiendaId }}</span>
                    <span class="notif-meta">
                      {{ PLAN_LABEL[s.plan] || s.plan }} · {{ fechaCorta(s.fecha) }}
                      <span v-if="s.referencia"> · Ref. <strong>{{ s.referencia }}</strong></span>
                      <span v-else class="sin-ref"> · sin referencia</span>
                    </span>
                  </router-link>
                </li>
              </ul>
              <router-link to="/admin" class="notif-todo" @click="notifAbierto = false">
                Ver todos en el tablero<span v-if="pendientes.length > 8"> ({{ pendientes.length }})</span>
              </router-link>
            </div>
          </div>
        </Teleport>
      </div>

      <span class="user-name">{{ admin?.nombre }}</span>
      <span class="user-rol">{{ admin?.rol }}</span>
      <button type="button" class="btn-logout" @click="salir">Cerrar sesión</button>
    </div>
  </header>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import ArrowBack from '@/components/ArrowBack.vue';
import { sessionAdmin } from '@/utils/sessionAdmin';
import { useSolicitudesPago } from '@/composables/useSolicitudesPago';
import { PLAN_LABEL } from '@/composables/useAdminTiendas';
import { perfilesDelCelular, cambiarACliente, cambiarATienda, cerrarSesionAdminYPerfiles, celularDe10, type PerfilesDelCelular } from '@/composables/cambioPerfil';
import type { TiendaDeCuenta } from '@/composables/cuentaTienda';

withDefaults(defineProps<{ titulo?: string; volver?: string }>(), { titulo: 'Panel de administración' });

const router = useRouter();
const admin = computed(() => sessionAdmin.value);

/* Campana: avisos "Ya pagué" que faltan por confirmar */
const { solicitudes: pendientes } = useSolicitudesPago({ soloPendientes: true });
const notifAbierto = ref(false);
function fechaCorta(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
}

/* Cambio de perfil: se consulta al abrir para reflejar registros recientes */
const perfilAbierto = ref(false);
const cargandoPerfiles = ref(false);
const errorPerfiles = ref('');
const perfiles = ref<PerfilesDelCelular>({ cliente: null, tiendas: [] });
const celularBuscado = computed(() => celularDe10(admin.value?.telefono));

async function abrirPerfiles() {
  perfilAbierto.value = true;
  cargandoPerfiles.value = true;
  errorPerfiles.value = '';
  try {
    perfiles.value = await perfilesDelCelular(admin.value?.telefono || '');
  } catch (e) {
    console.error('Error al buscar los perfiles del administrador:', e);
    errorPerfiles.value = 'No se pudieron cargar tus perfiles. Intenta de nuevo.';
  } finally {
    cargandoPerfiles.value = false;
  }
}

function irACliente() {
  if (!perfiles.value.cliente) return;
  cambiarACliente(perfiles.value.cliente);
  perfilAbierto.value = false;
  router.push('/');
}

function irATienda(tienda: TiendaDeCuenta) {
  cambiarATienda(tienda, perfiles.value.tiendas);
  perfilAbierto.value = false;
  router.push('/store/profile');
}

/* Alto real del header (en móvil ocupa dos renglones): se mide y se reserva */
const header = ref<HTMLElement | null>(null);
const alto = ref(0);
let observador: ResizeObserver | null = null;
onMounted(() => {
  if (!header.value) return;
  alto.value = header.value.offsetHeight;
  if (typeof ResizeObserver !== 'undefined') {
    observador = new ResizeObserver(() => {
      if (header.value) alto.value = header.value.offsetHeight;
    });
    observador.observe(header.value);
  }
});
onBeforeUnmount(() => observador?.disconnect());

function salir() {
  cerrarSesionAdminYPerfiles();
  router.replace('/admin/login');
}
</script>

<style scoped>
.admin-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1.25rem;
  background: linear-gradient(160deg, #1f2937, #111827 70%);
  border-bottom: 3px solid #10b981;
  color: #fff;
  /* Fijo, no sticky: sticky se despega si algún contenedor de arriba tiene su propio scroll */
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  padding-top: max(0.75rem, env(safe-area-inset-top));
  box-sizing: border-box;
  font-family: 'Poppins', 'Segoe UI', sans-serif;
}
.admin-topbar-espacio {
  min-height: 64px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex-shrink: 1;
}
.admin-emblem {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: linear-gradient(135deg, #34d399, #059669);
  color: #052e16;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.admin-emblem svg {
  width: 24px;
  height: 24px;
}
.btn-back {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--surface);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}
.brand-title {
  margin: 0;
  font-weight: 700;
  font-size: 1rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.brand-sub {
  margin: 0;
  font-size: 0.75rem;
  opacity: 0.75;
}
.nav {
  display: flex;
  gap: 6px;
  flex: 1 1 auto;
  min-width: 0;
  /* Todas las secciones a la vista: se acomodan en filas, sin deslizar la cabecera */
  flex-wrap: wrap;
}
.nav-link {
  flex: 0 0 auto;
  white-space: nowrap;
  padding: 8px 14px;
  border-radius: 10px;
  color: rgba(255, 255, 255, 0.8);
  text-decoration: none;
  font-weight: 600;
  font-size: 0.9rem;
}
.nav-link:hover {
  background: rgba(255, 255, 255, 0.08);
}
.nav-link.active {
  background: rgba(16, 185, 129, 0.2);
  color: #6ee7b7;
}
.user {
  display: flex;
  align-items: center;
  gap: 10px;
  justify-content: flex-end;
  flex-shrink: 0;
}
.user-name {
  font-weight: 600;
  font-size: 0.9rem;
}

/* Notificaciones */
.notif {
  position: relative;
}
.notif-btn {
  position: relative;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: transparent;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
}
.notif-btn svg {
  width: 22px;
  height: 22px;
}
.notif-btn:hover {
  background: rgba(255, 255, 255, 0.1);
}
.notif-btn.activo {
  border-color: #f59e0b;
  color: #fbbf24;
}
.notif-badge {
  position: absolute;
  top: -6px;
  right: -6px;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 10px;
  background: #d9534f;
  color: #fff;
  font-size: 0.72rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #111827;
  box-sizing: border-box;
}
/* Overlay del panel (teleportado a <body>). En móvil, centrado con fondo oscuro;
   en escritorio, arriba a la derecha como desplegable, sin fondo. */
.notif-overlay {
  position: fixed;
  inset: 0;
  z-index: 5000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.45);
}
.notif-panel {
  width: 100%;
  max-width: 360px;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  background: var(--surface);
  color: var(--text);
  border-radius: 16px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.3);
  padding: 10px 0 6px;
}
@media (min-width: 721px) {
  .notif-overlay {
    background: transparent;
    align-items: flex-start;
    justify-content: flex-end;
    padding: 72px 18px 0; /* debajo del topbar fijo, alineado a la campana */
  }
  .notif-panel {
    max-width: 340px;
    max-height: 70vh;
  }
}
.notif-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 14px 8px;
  border-bottom: 1px solid #f3f4f6;
  font-size: 0.95rem;
}
.notif-cerrar {
  border: none;
  background: transparent;
  cursor: pointer;
  color: var(--text-muted);
  font-size: 0.9rem;
  padding: 4px 6px;
}
.notif-vacio {
  margin: 0;
  padding: 14px;
  color: var(--text-muted);
  font-size: 0.88rem;
  text-align: center;
}
.notif-lista {
  list-style: none;
  margin: 0;
  padding: 0;
  flex: 1 1 auto;
  overflow-y: auto;
}
.notif-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 14px;
  text-decoration: none;
  color: inherit;
  border-left: 3px solid #f59e0b;
}
.notif-item:hover {
  background: var(--aviso-fondo);
}
.perfil-item {
  box-sizing: border-box;
  width: 100%;
  border-width: 0 0 0 3px;
  border-style: solid;
  border-color: #10b981;
  background: transparent;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}
.perfil-item:hover {
  background: var(--surface-2);
}
.perfil-actual {
  cursor: default;
  border-color: var(--border);
}
.notif-nombre {
  font-weight: 700;
  font-size: 0.9rem;
}
.notif-meta {
  font-size: 0.8rem;
  color: var(--text-muted);
}
.sin-ref {
  color: #b91c1c;
}
.notif-todo {
  display: block;
  padding: 10px 14px 6px;
  font-size: 0.85rem;
  font-weight: 600;
  color: #047857;
  text-decoration: none;
  border-top: 1px solid #f3f4f6;
}
.user-rol {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 1px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.5);
  color: #6ee7b7;
}
.btn-logout {
  padding: 8px 14px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.35);
  background: transparent;
  color: #fff;
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
  font-family: inherit;
}
.btn-logout:hover {
  background: rgba(255, 255, 255, 0.1);
}
@media (max-width: 1180px) {
  .user-name,
  .user-rol {
    display: none;
  }
}
@media (max-width: 720px) {
  .admin-topbar {
    flex-wrap: wrap;
    padding: 0.75rem 1rem;
  }
  .nav {
    order: 3;
    flex-basis: 100%;
    gap: 6px;
  }
  .nav-link {
    padding: 8px 12px;
    background: rgba(255, 255, 255, 0.06);
  }
  .nav-link.active {
    background: rgba(16, 185, 129, 0.25);
  }
  .brand-sub,
  .user-rol,
  .user-name {
    display: none;
  }
}
</style>
