import HomeView from "./views/Home.vue";

export default [
  {
    path: "/",
    name: "Home",
    component: HomeView,
  },
  {
    path: "/producto/:id",
    name: "ProductoDetalle",
    component: () => import("./views/ProductDetailPage.vue"),
    props: true,
  },    
  {
    path: "/promocion/:id",
    name: "PromocionDetalle",
    component: () => import("./views/PromocionDetalle.vue"),
    props: true,
  },
  {
    path: '/cart',
    name: 'Cart',
    component: () => import("@/modules/home/components/CartView.vue"), // aquí registras tu CartView
  },
  {
    path: '/favoritos',
    name: 'Favoritos',
    component: () => import("./components/FavoritosList.vue"), // aquí registras tu FavoritosList
  },{
    path: '/tiendas',
    name: 'Tiendas',
    component: () => import("./components/TiendasList.vue"),
    },{
    path: '/productos',
    name: 'Productos',
    component: () => import("./components/ProductosList.vue"),
    },{
    path: '/categoria',
    name: 'Categoria',
    component: () => import("./components/CategoriasList.vue"), // aquí registras tu CategoriasList
  }
  ,{
    path: '/perfil',
    name: 'Perfil',
    component: () => import("./views/PerfilUsuario.vue"), // aquí registras tu PerfilUsuario
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import("@/modules/home/components/Login.vue"), // aquí registras tu Login
  },{
    path: '/register',
    name: 'register',
    component: () => import("@/modules/home/components/Register.vue"), // aquí registras tu Login
  },{
    path: '/checkout',
    name: 'checkout',
    component: () => import("@/modules/home/components/CartCheckout.vue"), // aquí registras tu Checkout
  },{
    path: '/pedidos',
    name: 'pedidos',
    component: () => import("@/modules/home/components/PedidoList.vue"), // aquí registras tu Checkout
  },
  {
    path: "/pedido/:id",
    name: "PedidoDetallePage", 
    component: () => import("./components/PedidoDetalle.vue"),
    props: true
  }, {
    path: "/categoriaArticulos/:id/:categoriaNombre",
    name: "categoriaArticulos", 
    component: () => import("./components/ArticulosCategorias.vue"),
    props: true
  }
];
