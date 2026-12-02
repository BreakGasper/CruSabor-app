<template>
  <!-- Botón scroll to top -->
  <button v-if="showScrollTop" class="scroll-top-btn" @click="scrollToTop">
    ↑
  </button>

  <div class="home">
    <!-- 🔝 Barra superior fija: menú · buscador · carrito · perfil (no se pierde al hacer scroll) -->
    <div class="top-bar-top">
      <button class="menu-button" aria-label="Menú" @click="menuAbierto = !menuAbierto">
        <template v-if="!menuAbierto"> ☰ </template>
        <template v-else>
          <X class="close-icon" />
        </template>
      </button>

      <div class="search-wrapper">
        <input
          id="buscar-productos"
          v-model="busqueda"
          type="search"
          class="search-input"
          placeholder="Buscar productos..."
          aria-label="Buscar productos"
        />
        <svg
          class="search-icon"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 1110.5 3a7.5 7.5 0 016.15 13.65z"
          />
        </svg>
      </div>

      <CartButton class="btn-icon cart bg-bnt-cart" />

      <button class="user-button" aria-label="Mi perfil" @click="validarLoginSession">
        <LogoCrustore fondo="oscuro" :tamano="28" alt="" />
      </button>
    </div>

    <!-- Menú lateral -->
    <div class="sidebar" :class="{ open: menuAbierto }">
      <div class="sidebar-header">
        <h1 class="logo-text"><MarcaCrustore acento /></h1>
      </div>

      <ul class="sidebar-menu">
        <li>
          <a href="#" @click.prevent="irAlInicio">
            <Home class="icon" />
            Home
          </a>
        </li>
        <li>
          <a href="#" @click.prevent="$router.push('/cart')">
            <ShoppingCart class="icon" />
            Carrito
          </a>
        </li>
        <li>
          <a href="#">
            <Star class="icon" />
            Populares
          </a>
        </li>
        <li>
          <a
            href="#"
            @click.prevent="
              sessionUsuarioValidation()
                ? $router.push('/favoritos')
                : $router.push('/login')
            "
          >
            <Heart class="icon" />
            Favoritos
          </a>
        </li>
        <li>
          <a @click.prevent="$router.push('/categoria')" href="#">
            <Grid class="icon" />
            Categorias
          </a>
        </li>
        <li>
          <a @click.prevent="$router.push('/tiendas')" href="#">
            <Store class="icon" />
            Tiendas
          </a>
        </li>
        <li>
          <a @click.prevent="$router.push('/servicios')" href="#" data-testid="menu-servicios">
            <Scissors class="icon" />
            Servicios
          </a>
        </li>
        <li v-if="!yaInstalada">
          <a href="#" data-testid="menu-instalar-ios" @click.prevent="instalarDesdeMenu('ios')">
            <Smartphone class="icon" />
            Instalar en iPhone
          </a>
        </li>
        <li v-if="!yaInstalada">
          <a href="#" data-testid="menu-instalar-android" @click.prevent="instalarDesdeMenu('android')">
            <Smartphone class="icon" />
            Instalar en Android
          </a>
        </li>
      </ul>

      <ul class="sidebar-footer">
        <li v-if="sessionUsuarioValidation()">
          <a href="#" @click="validarLoginSession">
            <Settings class="icon" />
            Mi Perfil
          </a>
        </li>

        <li>
          <div v-if="sessionUsuarioValidation()">
            <a href="#" @click="cerrarSesionLogin()">
              <LogOut class="icon" />
              Cerrar sesión
            </a>
          </div>
          <div v-else>
            <a href="#" @click.prevent="$router.push('/login')">
              <User class="icon" />
              Ingresar
            </a>
          </div>
        </li>
      </ul>
    </div>

    <!-- Overlay -->
    <div class="overlay" v-if="menuAbierto" @click="menuAbierto = false"></div>

    <!-- Invitación a instalar la app como icono en el teléfono -->
    <InstalarApp />

    <!-- ¿Qué buscas? Comprar productos o encontrar servicios -->
    <SelectorModo modo="productos" class="selector-modo" />

    <!-- Categorías: icono + nombre en scroll horizontal -->
    <CategoriasScroll />

    <!-- Banners promocionales (los administra el admin), arriba de "Explorar" -->
    <BannersCarousel class="carrusel-div" />

    <!-- Carrusel de productos destacados (Explorar) -->
    <HorizontalCarousel
      :productos="productosParaCarrusel"
      class="carrusel-div"
    />

    <!-- Tiendas: banner, nombre, favorito y calificación -->
    <TiendasDestacadas />

    <!-- Destacados: las promociones vigentes de las tiendas -->
    <Destacados class="carrusel-div" />

    <!-- Servicios recientes (junto a los productos) -->
    <ServiciosRecientes />

    <!-- Lista de todos los productos -->
    <section class="destacados">
      <div class="productos-cabecera">
        <h2 class="title">Productos</h2>
        <select v-if="!hayBusqueda" v-model="ordenProductos" class="orden-productos" data-testid="orden-productos" aria-label="Ordenar productos">
          <option value="nuevos">Más nuevos primero</option>
          <option value="viejos">Más viejos primero</option>
        </select>
      </div>
      <FiltrosProductos v-model="filtros" :categorias="categoriasChip" :total="productosLista.length" :parcial="catalogoParcial" />
      <div v-if="sinResultados" class="sin-resultados" data-testid="sin-resultados">
        <p>No encontramos productos con esa búsqueda/filtros</p>
        <button type="button" class="btn-limpiar-filtros" @click="limpiarTodo">Limpiar filtros</button>
      </div>
      <div class="grid">
        <ProductCard
          v-for="p in productosVisibles"
          :key="p.articuloId"
          :producto="p"
          :sigue-tienda="!!p.tiendaId && tiendasSeguidas.has(p.tiendaId)"
          @verDetalle="verDetalle"
        />
        <!-- Mientras llegan los primeros productos: tarjetas de relleno en lugar de una pantalla vacía -->
        <div v-for="n in cargandoProductos || buscandoTodavia ? 6 : 0" :key="'sk' + n" class="esqueleto-producto" data-testid="esqueleto-producto" aria-hidden="true">
          <span class="esq-foto"></span>
          <span class="esq-linea"></span>
          <span class="esq-linea corta"></span>
        </div>
      </div>
      <!-- Al acercarse al final se pintan más productos (de poco a poco) -->
      <div v-if="hayMasProductos" ref="centinela" class="centinela" data-testid="centinela" aria-hidden="true"></div>
    </section>

    <!-- Detalle de producto -->
    <ProductDetail
      v-if="productoSeleccionado"
      :producto="productoSeleccionado"
      @agregarCarrito="agregarAlCarrito"
    />
  </div>

  <BarraCarrito v-if="!productoSeleccionado && !menuAbierto" />

  <ConfirmModal
    :visible="showConfirmLogout"
    mensaje="¿Estás seguro de cerrar tu sesión?"
    @confirm="confirmLogout"
    @cancel="cancelLogout"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, onBeforeUnmount, defineAsyncComponent } from "vue";
import { useRouter } from "vue-router";
import BarraCarrito from "@/components/BarraCarrito.vue";
import HorizontalCarousel from "../components/HorizontalCarousel.vue";
import BannersCarousel from "../components/BannersCarousel.vue";
import SelectorModo from "@/modules/servicios/components/SelectorModo.vue";
const InstalarApp = defineAsyncComponent(() => import("@/components/InstalarApp.vue"));
import { useInstalarApp } from "@/composables/useInstalarApp";
import { elementoDeScroll, irAScroll, posicionDeScroll } from "@/utils/scrollPantalla";
const ServiciosRecientes = defineAsyncComponent(() => import("@/modules/servicios/components/ServiciosRecientes.vue"));
import MarcaCrustore from "@/components/MarcaCrustore.vue";
import LogoCrustore from "@/components/LogoCrustore.vue";
import CategoriasScroll from "../components/CategoriasScroll.vue";
const TiendasDestacadas = defineAsyncComponent(() => import("../components/TiendasDestacadas.vue"));
const Destacados = defineAsyncComponent(() => import("../components/Destacados.vue"));
import ProductCard from "../components/ProductCard.vue";
import FiltrosProductos from "../components/FiltrosProductos.vue";
const ProductDetail = defineAsyncComponent(() => import("../components/ProductDetail.vue"));

import { useArticulos, fechaArticulo } from "@/composables/useArticulos";
import { obtenerCategorias, type CategoriaData } from "@/composables/useCategorias";
import { usePromociones } from "@/composables/usePromociones";
import { useEnvioTienda } from "@/composables/useEnvioTienda";
import { useHorarioTiendas } from "@/composables/useHorarioTienda";
import { useRelojMinuto } from "@/composables/useRelojMinuto";
import { useTiendasFavoritas } from "@/db/composables/useTiendasFavoritas";
import { priorizarSeguidasSinBusqueda } from "@/utils/ordenSeguidas";
import { buscarProductos, prepararBusqueda, busquedaLista } from "@/utils/busquedaProductos";
import { aplicarFiltros, categoriasParaFiltro, hayFiltros, FILTROS_VACIOS, type FiltrosProductos as Filtros } from "@/utils/filtrosProductos";
import {
  cerrarSesion,
  cargarSesion,
  isLoggedIn,
  sessionUser,
  sessionUsuarioValidation,
} from "@/utils/sessionUser";

// Portada rápida: primero llegan los últimos 40 productos y el catálogo completo se carga detrás (ver useArticulos)
const { articulos, loading: cargandoArticulos, catalogoCompleto } = useArticulos({ rapido: 40 });
const { tiendasSeguidas } = useTiendasFavoritas();
const productoSeleccionado = ref<any | null>(null);
const busqueda = ref("");
const router = useRouter();
const menuAbierto = ref(false);
const showScrollTop = ref(false);
const showConfirmLogout = ref(false);

// Instalar la app como icono en el teléfono (aviso flotante y entrada del menú)
const { yaInstalada, instalarEn } = useInstalarApp();
function instalarDesdeMenu(destino: 'ios' | 'android') {
  menuAbierto.value = false;
  void instalarEn(destino);
}
// Importar iconos Lucide
import {
  Grid,
  Home,
  Search,
  User,
  Star,
  Heart,
  LogOut,
  Settings,
  Sparkles,
  X,
  ShoppingCart,
  LogIn,
  Store,
  Scissors,
  Smartphone,
} from "lucide-vue-next";
import { faShoppingCart } from "@fortawesome/free-solid-svg-icons";
import ConfirmModal from "@/components/ConfirmModal.vue";
import CartButton from "@/components/CartButton.vue";

function verDetalle(produc: any) {
  productoSeleccionado.value = produc;
}
function CerrarSessionHome() {
  // abrir modal en vez de cerrar directamente
  showConfirmLogout.value = true;
}
function confirmLogout() {
  cerrarSesion();
  router.push("/");
  showConfirmLogout.value = false;
}

function cancelLogout() {
  showConfirmLogout.value = false;
}
function agregarAlCarrito(produc: any) {
  productoSeleccionado.value = null;
}

// Carrusel "Explorar": primero los productos de tiendas seguidas y luego los más recientes (máximo 10)
const productosParaCarrusel = computed(() =>
  priorizarSeguidasSinBusqueda(
    [...categoriasFiltradas.value].sort((a, b) => fechaArticulo(b) - fechaArticulo(a)),
    tiendasSeguidas.value,
    hayBusqueda.value,
  )
    .slice(0, 10)
    .map((a) => ({
    ...a, // incluye todos los articulos de firebase
    url: a.url || "", // <- Aquí asignamos la propiedad url
  }))
);

function validarLoginSession() {
  if (isLoggedIn()) {
    router.push("/perfil");
    console.log("Usuario activo:", sessionUser.value?.nombre);
  } else {
    router.push("/login");
    console.log("No hay sesión");
  }
}
/* Los productos se pintan por tandas: sin esto, con cientos de publicaciones la portada pintaría todas de golpe */
const TANDA = 12;
const mostrar = ref(TANDA);
const centinela = ref<HTMLElement | null>(null);
const cargandoProductos = computed(() => cargandoArticulos.value && !articulos.value.length);
const productosVisibles = computed(() => productosLista.value.slice(0, mostrar.value));
const hayMasProductos = computed(() => productosLista.value.length > mostrar.value);
watch(busqueda, () => (mostrar.value = TANDA)); // otra búsqueda empieza de nuevo
let observador: IntersectionObserver | null = null;
watch(centinela, (el) => {
  observador?.disconnect();
  observador = null;
  if (!el || typeof IntersectionObserver === "undefined") {
    if (el) mostrar.value = Infinity; // sin soporte: se pintan todos
    return;
  }
  observador = new IntersectionObserver(
    (entradas) => {
      if (entradas.some((e) => e.isIntersecting)) mostrar.value += TANDA;
    },
    { rootMargin: "600px 0px" }, // antes de llegar al final, para que no se note la espera
  );
  observador.observe(el);
});
onBeforeUnmount(() => observador?.disconnect());

/** Orden de la lista "Productos": por defecto lo más nuevo arriba */
const ordenProductos = ref<"nuevos" | "viejos">("nuevos");
watch(ordenProductos, () => (mostrar.value = TANDA));

/** Búsqueda inteligente (tolera errores y acentos); sin texto devuelve todo */
const hayBusqueda = computed(() => busqueda.value.trim().length >= 2);
const motorListo = ref(busquedaLista());
// En cada búsqueda (no solo al empezar) se reintenta la descarga si falló; mientras, sirve la búsqueda simple
watch(busqueda, () => {
  if (hayBusqueda.value && !motorListo.value) {
    void prepararBusqueda()
      .then(() => {
        if (busquedaLista()) motorListo.value = true;
      })
      .catch(() => {});
  }
});
const buscados = computed(() => {
  void motorListo.value; // al descargarse Fuse se vuelve a buscar con tolerancia a errores
  return buscarProductos(articulos.value, busqueda.value);
});

// Con texto, el orden es por relevancia; sin texto, por fecha según el selector
const categoriasFiltradas = computed(() => {
  if (hayBusqueda.value) return buscados.value;
  const signo = ordenProductos.value === "viejos" ? 1 : -1;
  return [...buscados.value].sort((a, b) => signo * (fechaArticulo(a) - fechaArticulo(b)));
});

// Filtros (chips): solo afectan a la lista "Productos", no al carrusel "Explorar"
const filtros = ref<Filtros>({ ...FILTROS_VACIOS });
const todasCategorias = ref<CategoriaData[]>([]);
onMounted(async () => {
  todasCategorias.value = await obtenerCategorias();
});
const categoriasChip = computed(() => categoriasParaFiltro(todasCategorias.value, articulos.value));
const { precioDe } = usePromociones();
const { estaAbierta } = useHorarioTiendas();
const { sinEnvio } = useEnvioTienda();
const ahora = useRelojMinuto();
const productosLista = computed(() =>
  priorizarSeguidasSinBusqueda(aplicarFiltros(categoriasFiltradas.value, filtros.value, {
    precioDe,
    estaAbierta,
    sinEnvio,
    ahora: new Date(ahora.value),
    nombreDeCategoria: (id) => todasCategorias.value.find((c) => c.id === id)?.nombre,
    raizDeCategoria: (id) => {
      let c = todasCategorias.value.find((x) => x.id === id);
      for (let i = 0; c?.padreId && i < 10; i++) c = todasCategorias.value.find((x) => x.id === c!.padreId);
      return c?.id;
    },
  }), tiendasSeguidas.value, hayBusqueda.value),
);
// Con la tanda rápida (40) todavía no se conoce el total: no se da por definitivo "sin resultados" ni el contador
const catalogoParcial = computed(() => !catalogoCompleto.value);
const buscandoTodavia = computed(
  () => catalogoParcial.value && !productosLista.value.length && (hayBusqueda.value || hayFiltros(filtros.value)),
);
const sinResultados = computed(
  () => catalogoCompleto.value && !productosLista.value.length && (hayBusqueda.value || hayFiltros(filtros.value)),
);
watch(filtros, () => (mostrar.value = TANDA), { deep: true });
function limpiarTodo() {
  busqueda.value = "";
  filtros.value = { ...FILTROS_VACIOS };
}

function cerrarSesionLogin() {
  CerrarSessionHome();
  menuAbierto.value = false;
}
/**
 * "Home" del menú: cierra el menú y sube al principio.
 *
 * No navega a ningún lado porque el menú solo existe en esta pantalla: quien lo
 * abre ya está en el inicio. Si no se cerrara, se tocaría la opción y la página
 * subiría detrás del menú abierto, que se siente como que no pasó nada.
 */
function irAlInicio() {
  menuAbierto.value = false;
  scrollToTop();
}

function handleScroll() {
  // La barra superior siempre queda visible; solo se controla el botón de subir
  showScrollTop.value = posicionDeScroll() > 200;
}

function scrollToTop() {
  irAScroll(0, true); // scroll suave
}

function handleBack() {
  // Si está en checkout y presiona atrás

  // 👇 Evitar volver atrás y mandar al perfil
  router.replace("/");
}
onMounted(() => {
  cargarSesion(); // carga sesión desde localStorage

  /*  if (!sessionUser.value) {
    // Si no hay sesión, redirige al login
    router.push("/login");
  }*/
});
onMounted(() => {
  elementoDeScroll().addEventListener("scroll", handleScroll, { passive: true });
});

onUnmounted(() => {
  elementoDeScroll().removeEventListener("scroll", handleScroll);
});

onMounted(() => {
  window.addEventListener("popstate", handleBack);
});

onBeforeUnmount(() => {
  window.removeEventListener("popstate", handleBack);
});
</script>

<style scoped>
.productos-cabecera {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
}
.productos-cabecera .title {
  margin-bottom: 0;
}
.sin-resultados {
  text-align: center;
  padding: 1.5rem 0.5rem;
  color: var(--text);
}
.btn-limpiar-filtros {
  min-height: 40px;
  padding: 0 1rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--text);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.orden-productos {
  padding: 0.4rem 0.6rem;
  border-radius: 8px;
  border: 1px solid var(--border-color, #ccc);
  background: var(--card-bg, #fff);
  color: inherit;
  font-size: 0.85rem;
}
.home {
  width: 100%;
  max-width: 100%;
  overflow-x: hidden;
  padding: 1rem;
  padding-top: 84px; /* deja espacio a la barra superior fija */
  margin: 0 auto;
}
.title {
  font-size: 1.5rem;
  font-weight: bold;
  text-align: left;
  margin-bottom: 1rem;
}

/* 🔝 Barra superior fija: menú · buscador · carrito · perfil */
.top-bar-top {
  position: fixed; /* se queda fija al hacer scroll */
  top: 10px; /* margen superior */
  left: 50%; /* centrada horizontalmente */
  transform: translateX(-50%);
  width: calc(100% - 1.5rem); /* ancho responsivo */
  max-width: 1200px;
  z-index: 100; /* encima de todo */
  background-color: var(--surface);
  padding: 0.45rem 0.6rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 16px; /* esquinas redondeadas */
  box-shadow: 0 4px 12px var(--color-shadow);
}
.menu-button {
  flex: 0 0 auto;
  background: transparent;
  color: var(--text);
  border: 0;
  font-size: 1.4rem; /* tamaño más compacto */
  width: 36px;
  height: 36px;
  border-radius: 8px; /* pequeño borde redondeado */
  padding: 0;
}
.close-icon {
  display: block;
  margin: auto;
  width: 20px;
  height: 20px;
  color: var(--text);
}

.user-button {
  flex: 0 0 auto;
  background: var(--color-bg-blue-dark);
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
}

.cart-button {
  background: #007bff00;
  color: white;
  font-size: 1.3rem;
  border: none;
  border-radius: 10px;
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s;
}
.cart-button:hover {
  background: #0173ecfa;
}

/* 🧩 grid de productos */
.grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  padding: 1rem 0;
}

.esqueleto-producto { display: flex; flex-direction: column; gap: 10px; padding: 10px; border-radius: 16px; background: var(--surface); border: 1px solid var(--border); }
.esq-foto, .esq-linea { display: block; border-radius: 10px; background: linear-gradient(90deg, var(--surface-2) 25%, var(--border) 37%, var(--surface-2) 63%); background-size: 400% 100%; animation: esqueleto 1.4s ease infinite; }
.esq-foto { aspect-ratio: 1 / 1; }
.esq-linea { height: 14px; }
.esq-linea.corta { width: 60%; }
@keyframes esqueleto { 0% { background-position: 100% 50%; } 100% { background-position: 0 50%; } }
@media (prefers-reduced-motion: reduce) { .esq-foto, .esq-linea { animation: none; } }
.centinela { height: 1px; }
.carrusel-div {
  margin: 1rem 0;
}

/* Teléfono: dos tarjetas por renglón, como en las tiendas en línea. Se probó
   con una fila por producto y la foto quedaba demasiado chica para antojar. */
@media (max-width: 480px) {
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.7rem;
    padding: 0.75rem 0;
  }
} /* Lista de enlaces sin puntos y expandida */
.sidebar ul {
  list-style: none; /* quita los puntos */
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 3px; /* margen entre botones */
}

.sidebar ul li {
  width: 100%; /* cada item ocupa todo el ancho del drawer */
}

.sidebar ul li a {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: var(--text); /* sigue el tema: oscuro en claro, claro en oscuro */
  font-size: 1.1rem;
  font-weight: 500;
  padding: 0.5rem 1rem;
  border-radius: 10px;
  transition: background 0.3s, color 0.3s;
  width: 100%; /* ocupa todo el ancho */
}

/* Hover: fondo suave de marca con su texto de pareja. Selección: el color de los
   botones. Todo sale de la paleta activa, así que sigue al admin y al modo oscuro. */
.sidebar ul li a:hover {
  background-color: var(--brand-blue-soft);
  color: var(--brand-blue-text);
}
.sidebar ul li a.active {
  background-color: var(--color-bg-blue-ligth);
  color: var(--on-primary);
}

/* Iconos Lucide: toman el color del enlace, en reposo, hover y selección */
.sidebar ul li a svg {
  width: 20px;
  height: 20px;
  color: currentColor;
  flex-shrink: 0;
}
/* Separador gris entre Account y Settings */
.sidebar-footer li:first-child {
  border-top: 1px solid var(--border); /* línea gris */
  padding-top: 0.5rem; /* espacio arriba de la línea */
  margin-top: 0.5rem; /* espacio entre Account y la línea */
}

.sidebar-header {
  padding-bottom: 0.75rem;
  margin-bottom: 0.75rem;
  border-bottom: 1px solid var(--border);
}

.logo-text {
  display: flex;
  align-items: center;
  margin: 0;
  font-size: 1.4rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--text);
}

/* "store" va en el color de marca: lo pinta MarcaCrustore.vue */

/* Drawer lateral compacto */
.sidebar {
  /* Superficie del tema: blanca en claro, oscura en modo oscuro. Antes era un
     beige fijo (#f5f1eb) que no cambiaba con la paleta elegida en el admin. */
  --sidebar-bg: var(--surface);
  position: fixed;
  top: 20%; /* centrado verticalmente */
  left: -240px; /* fuera de pantalla inicialmente, sombra incluida */
  width: 220px; /* ancho del drawer */
  /* Alto según su contenido: con 60% fijo, en teléfono "Ingresar" quedaba fuera
     del recuadro. Si la pantalla es muy baja, se recorre por dentro. */
  height: auto;
  max-height: 75%;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none; /* se recorre, pero sin barra visible */
  background: var(--sidebar-bg);
  color: var(--text);
  z-index: 20;
  padding: 2rem 1.5rem;
  /* Franja del color de botones arriba (sombra interior, para que siga la curva
     de las esquinas) y la sombra de siempre afuera */
  box-shadow:
    inset 0 4px 0 var(--color-bg-blue-ligth),
    4px 4px 16px var(--color-shadow);
  border: 1px solid var(--border);
  /* Flota separado de la orilla, con las cuatro esquinas redondeadas */
  border-radius: 20px;
  transition: left 0.4s ease, background 0.3s;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.sidebar::-webkit-scrollbar {
  display: none;
}

.sidebar.open {
  left: 12px;
}

/* Overlay */
.overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.2);
  z-index: 15;
}

.search-wrapper {
  position: relative;
  flex: 1;
  min-width: 0;
}

.search-input {
  width: 100%;
  padding: 0.6rem 0.8rem 0.6rem 2.4rem; /* espacio extra para icono */
  border: none;
  border-radius: 12px;
  background: var(--surface-2); /* gris claro */
  font-size: 0.95rem;
  outline: none;
  transition: all 0.3s ease;
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.05);
}

.search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  width: 18px;
  height: 18px;
  color: var(--text-muted);
  pointer-events: none;
  transition: color 0.3s ease;
}
.bg-bnt-cart {
  background-color: transparent;
  flex: 0 0 auto;
}
.scroll-top-btn {
  position: fixed;
  bottom: 20px;
  right: 16px;
  /* Círculo perfecto: el botón global trae relleno y radio propios que lo ovalaban */
  box-sizing: border-box;
  width: 40px;
  height: 40px;
  min-width: 40px;
  padding: 0;
  flex: none;
  aspect-ratio: 1 / 1;
  background: var(--surface);
  color: var(--brand-navy-text); /* flecha azul */
  border: 2px solid var(--color-bg-blue-dark);
  border-radius: 50%;
  display: flex;
  justify-content: center;
  align-items: center;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
  font-size: 18px; /* tamaño de la flecha */
  z-index: 901; /* por encima de la barra del carrito */
  transition: transform 0.2s ease, opacity 0.3s ease;
}

/* Con la barra del carrito abajo, la flecha va en su misma fila, pegada a su derecha
   (la barra mide min(68vw, 280px) y está centrada: ver BarraCarrito.vue) */
:global(body.con-barra-carrito .scroll-top-btn) {
  right: auto;
  left: calc(50% + min(34vw, 140px) + 10px);
  bottom: calc(16px + env(safe-area-inset-bottom)); /* 14px de la barra + 2px para centrar 40px contra sus 44px */
}

.scroll-top-btn:hover {
  transform: scale(1.1);
}

/* ===== Responsive: contenido centrado en pantallas grandes ===== */
.home > .top-bar,
.home > .carrusel-div,
.home > .destacados {
  width: 100%;
  max-width: 1200px;
  margin-left: auto;
  margin-right: auto;
}
.home > .top-bar {
  padding-left: 0;
  padding-right: 0;
}
@media (max-width: 480px) {
  .home {
    padding: 0.75rem;
    padding-top: 100px;
  }
  .search-input {
    font-size: 16px; /* evita zoom automático en iOS */
  }
}
@media (min-width: 1024px) {
  .grid {
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 1.5rem;
  }
}

.selector-modo { margin: 10px 16px 4px; }
</style>
