// modules/store/storeRoutes.ts

export default [
  { path: '/store/login', component: () => import('./views/StoreLogin.vue'), name: 'storeLogin' }, //login para tiendas
  { path: '/store/register', component: () => import('./views/StoreRegister.vue'), name: 'storeRegister' },
  {
    path: '/store/profile/:id?',
    component: () => import('./views/StoreProfile.vue'),
    name: 'storeProfile',
    props: true,
  },

  {
    path: '/store/products/:id', //Registrar productos
    component: () => import('./views/ProductManagement.vue'),
    name: 'storeProducts',
  },
  {
    path: '/store/articles/:id', // Nueva ruta para lista de artículos
    component: () => import('./components/StoreArticles.vue'),
    name: 'storeArticles',
  },
  {
    path: '/store/pedidos/:id_tienda',
    component: () => import('./views/StorePedidos.vue'),
    name: 'storePedidos',
    props: true,
  },
  {
    path: '/store/resumen/:id', // Ventas y pedidos de la tienda (solo la dueña o dueño)
    component: () => import('./views/ResumenTienda.vue'),
    name: 'storeResumen',
    props: true,
  },
  {
    path: '/store/inventario/:id', // Stock y pausa de venta por variante (solo la dueña o dueño)
    component: () => import('./views/InventarioTienda.vue'),
    name: 'storeInventario',
    props: true,
  },
  {
    path: '/store/promociones/:id', // Descuentos con vigencia sobre artículos ya publicados
    component: () => import('./views/PromocionesTienda.vue'),
    name: 'storePromociones',
    props: true,
  },
  {
    path: '/store/publicaciones/:id', // Herramienta de difusión: imagen de promoción para compartir
    component: () => import('./views/CrearPublicacion.vue'),
    name: 'storePublicaciones',
    props: true,
  },
  {
    path: '/store/product/edit/:articuloId',
    component: () => import('./views/ProductManagement.vue'),
    name: 'editProduct',
    props: true,
  },
];
