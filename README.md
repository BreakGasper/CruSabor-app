# 🛍️ Crustore

> Antes se llamó CruSabor / MAVI. Algunos nombres técnicos conservan el nombre anterior a propósito, porque cambiarlos rompería cosas que ya están publicadas: la carpeta y el repositorio de GitHub (`CruSabor-app`) y el servidor de Render (`mavi-api`, con su URL `https://mavi-api.onrender.com`, que es la que usa la app). El nombre visible vive en `src/constants/marca.ts` (`NOMBRE_APP`) y el logo en `src/components/LogoCrustore.vue` + `public/` (favicon e iconos). Dentro de la app el logo se pinta siempre con `LogoCrustore` (SVG que toma los colores de la paleta activa; `fondo="oscuro"` sobre cabeceras y botones oscuros), no con `public/logo.png`: la portada lo usa también como botón de perfil (arriba a la derecha), en lugar del ícono genérico de usuario que había antes.

Marketplace web con tres caras: la **tienda en línea** para clientes, el **panel de tiendas** para negocios que publican productos o servicios (pedidos, citas y cotizaciones) y el **panel de administración** de la plataforma. Incluye sorteos patrocinados por tiendas, una app instalable (PWA) y un agente de WhatsApp.

Construida con **Vue 3 + TypeScript + Vite**, **Firebase Realtime Database** como backend, **Dexie (IndexedDB)** para carrito y favoritos en el navegador, y un pequeño **servidor Express** (correo y pagos con Mercado Pago). Diseño adaptable a móvil, tablet y escritorio, con tema claro y oscuro.

> **Cómo leer este documento.** Primero, «Perfiles y flujos» explica **qué hace cada perfil** (visitante, cliente, tienda de productos, tienda de servicios, administrador) paso a paso. Las secciones 1 a 3 sirven para arrancar el proyecto. La sección 4 explica dónde vive cada cosa y las convenciones de código. Las secciones 5 a 9 son las **reglas de negocio**, agrupadas por tema (tiendas, artículos, carrito, pedidos, membresías, administración): ahí está el "por qué" de cada comportamiento. La 10 describe las pruebas, la 11 los scripts de mantenimiento, la 12 los pendientes y la 13 la bitácora de decisiones tomadas.

---

## Índice

0. [Perfiles y flujos](#perfiles-y-flujos-lectura-rápida) · [Funciones transversales](#funciones-transversales)
1. [Stack y URLs](#1-stack-y-urls)
2. [Puesta en marcha](#2-puesta-en-marcha)
3. [Despliegue](#3-despliegue)
4. [Mapa del código y convenciones](#4-mapa-del-código-y-convenciones)
5. [Rutas](#5-rutas)
6. [Tiendas](#6-tiendas)
7. [Artículos](#7-artículos)
8. [Carrito, checkout y pedidos](#8-carrito-checkout-y-pedidos)
9. [Membresías y pago con Mercado Pago](#9-membresías-y-pago-con-mercado-pago)
10. [Administración](#10-administración)
11. [Pruebas](#11-pruebas)
12. [Scripts de mantenimiento](#12-scripts-de-mantenimiento)
13. [Pendientes conocidos](#13-pendientes-conocidos)
14. [Bitácora de decisiones](#14-bitácora-de-decisiones)

---

## Perfiles y flujos (lectura rápida)

Crustore tiene **cinco perfiles**. Cada uno entra por un lugar distinto y ve cosas distintas. Las sesiones viven en `localStorage` (`usuario`, `tiendas`, `admin`) y **solo hay una activa a la vez**: entrar con una cierra las otras. Una sesión dura hasta pulsar **«Cerrar sesión»**; si alguien con sesión abierta llega a una pantalla de acceso (por ejemplo al deslizar «Atrás»), se le devuelve a su inicio en lugar de pedirle la contraseña otra vez (`src/router/guardSesion.ts`).

| Perfil | Quién es | Entra por | Pantalla principal | Qué puede hacer |
| --- | --- | --- | --- | --- |
| **Visitante** | Cualquiera, sin cuenta | `/` | Portada | Ver catálogo, tiendas, servicios y sorteos; **llenar el carrito** (carrito de invitado). No puede comprar, agendar, cotizar ni participar en sorteos |
| **Cliente** | Persona que compra o contrata | `/login`, `/register` | Portada y `/perfil` | Comprar, seguir pedidos, favoritos, direcciones, citas, cotizaciones, calificar, participar en sorteos |
| **Tienda de productos** | Negocio que vende artículos | `/store/login`, `/store/register` | `/store/profile` | Publicar artículos y promociones, atender pedidos, avisos, compartir su tienda, difundir con publicaciones, ver y compartir sus códigos de sorteo |
| **Tienda de servicios** (o **mixta**) | Negocio que da citas y cotizaciones | Igual que la tienda | `/store/profile` | Publicar servicios, horarios, equipo, citas, cotizaciones y clientes. La mixta tiene además todo lo de productos |
| **Administrador** | Quien opera la plataforma | `/admin/login` | `/admin` | Aprobar y cobrar membresías, configurar la app, categorías, banners, sorteos, municipios, apariencia, cuentas y soporte |

Además hay dos «agentes» que no son pantallas: el **servidor Express** (correo, pagos de membresía, escenas con IA) y el **agente de WhatsApp** (consultas de clientes y administración de la tienda por chat).

```mermaid
flowchart LR
  V[Visitante] -->|inicia sesión / se registra| C[Cliente]
  V -->|¿Tienes una tienda?| T[Tienda]
  T -->|paga membresía| M[Mercado Pago o pago manual]
  M -->|activa| T
  A[Administrador] -->|aprueba, cobra, configura| T
  A -->|cambio de perfil, mismo celular| C
  C -->|compra| P[Pedido]
  P -->|lo atiende| T
  C -->|cita o cotización| S[Servicio]
  S -->|lo atiende| T
```

---

### Visitante (sin sesión)

1. Abre `/` y ve la **portada** (ver «Portada» abajo). Puede buscar, abrir un producto (`/producto/:id`), una categoría, una tienda (`/store/profile/:id`), el directorio `/tiendas` y `/servicios`.
2. Puede **agregar al carrito** sin cuenta: esos artículos se guardan como carrito de invitado en el teléfono y, al iniciar sesión, se **suman** al carrito de la persona.
3. Al intentar **comprar, agendar una cita, pedir cotización, calificar, dar favorito o participar en un sorteo**, la app lo manda a `/login` y, al entrar, lo devuelve a donde iba (`?redirect=`).
4. Si abre un enlace compartido de una tienda o producto, la flecha de regreso lo lleva a la portada cuando no hay historial dentro de la app.

### Cliente

**Alta e ingreso**
- `/register`: nombre, correo, fecha de nacimiento, género, celular, contraseña y domicilio (calle, número, colonia, municipio). Acepta los Términos y la Privacidad (se guarda la versión aceptada y la fecha). El formulario se **guarda como borrador** (nunca la contraseña) por si se sale a otra app a revisar algo.
- `/login`: celular + contraseña. «¿Olvidaste tu contraseña?» manda un **código por correo** (servidor Express) para crear una nueva.
- Si el celular también es de un administrador, tras la contraseña pregunta **cómo entrar** (cliente o administrador).

**Portada (`/`)**: barra fija (menú ☰ · buscador · carrito · perfil/logo) → carrusel de banners (el **sorteo va primero**) → categorías → «Explorar» (los 10 más recientes) → tiendas destacadas → promociones vigentes («Destacados») → servicios recientes → lista **Productos** (más nuevos primero; un selector permite verlos del más viejo al más nuevo; se pintan de 12 en 12 al bajar). El menú ☰ lleva a Home, Carrito, Favoritos, Categorías, Tiendas, Servicios, Mi perfil y a **instalar la app** en iPhone o Android. Un selector (`SelectorModo`) alterna entre ver productos o servicios.

**Flujo de compra de productos**
```mermaid
flowchart LR
  A[Producto / variante] --> B[Carrito por tienda]
  B --> C[Checkout: 1 domicilio]
  C --> D[2 pago: efectivo o transferencia]
  D --> E[3 resumen + aceptar Términos]
  E --> F[Pedido creado]
  F --> G[Seguimiento en Mis pedidos]
```
1. **Detalle de producto**: fotos, variantes (color/tamaño/material), disponibilidad (o «Bajo pedido»), calificación, favorito, compartir. Una tienda con la venta pausada muestra el artículo pero no deja agregarlo.
2. **Carrito** (`/cart`): agrupado por tienda; las **tiendas cerradas** se atenúan y no cuentan en el total («Comprar N disponibles»). «Continuar compra» pide sesión si no la hay.
3. **Checkout** (`/checkout`, 3 pasos): domicilio de envío (o registrar uno), forma de pago (el pago se hace **directo a la tienda**: efectivo o transferencia; la plataforma no cobra) y resumen con el aviso de protección. **No se confirma sin aceptar los Términos.**
4. **Pedido**: se descuenta el stock de cada variante con una transacción (si falta, se revierte y se avisa). Un pedido puede incluir **varias tiendas**; cada una lleva su propio estatus.
5. **Seguimiento** (`/pedidos`, `/pedido/:id`): `Preparación → Atendiendo → Enviado → Entregado` (o `Cancelado`). El cliente **puede cancelar solo durante los primeros 5 minutos** y mientras ninguna tienda haya empezado a atender; después, hablando con la tienda. Si la tienda no atiende en **40 minutos**, el sistema cancela su parte y regresa el stock. Cada cancelación muestra quién la hizo y el motivo. Con artículos «bajo pedido», la tienda lo contactará (puede escribirle por WhatsApp).

**Servicios (citas y cotizaciones)**
- **Descubrir**: `/servicios` (directorio con buscador y categorías), el carrusel «Servicios recientes» de la portada y el catálogo dentro del perfil de cada tienda → `/servicio/:tiendaId/:servicioId`.
- **Agendar** (`/reservar/...`): elige profesional (si hay equipo), día y hora entre los **bloques realmente libres** (respeta horario, descansos, vacaciones y anticipación mínima); el sistema impide reservas dobles. Queda `Pendiente` hasta que la tienda confirma. **Mis citas** (`/mis-citas`) permite verlas y cancelarlas.
- **Cotizar** (`/cotizar/...`): describe lo que necesita, hasta 4 imágenes de referencia, fecha tentativa y si es a domicilio. La tienda responde con precio, condiciones y vigencia; el cliente **acepta o rechaza** en **Mis cotizaciones** (`/mis-cotizaciones`). Estados: pendiente → en revisión → cotizada → aceptada → completada (más rechazada y vencida). Máximo 5 solicitudes abiertas por tienda.
- Los borradores de la solicitud también se guardan solos.

**Perfil (`/perfil`)**: pestañas 👤 Yo (datos, foto, cambiar contraseña, editar), 🛒 Pedidos, ❤️ Favoritos, 🏪 Tiendas favoritas, 📍 Direcciones y ⚙️ Configuración (tema, paleta, versión). Aquí también están **Mis citas**, **Mis cotizaciones** y la sección **Sorteos**. El menú de pestañas puede ocultarse.

**Sorteos**: toca el banner del sorteo (o escribe el código en tu perfil) y captura **el código que te dio una tienda patrocinadora**. Una participación por cliente y sorteo; si el código no sirve, el mismo diálogo te deja corregirlo. El ganador se anuncia con nombre recortado («María G.») y efecto *Text Scramble*.

**Favoritos y calificaciones**: favoritos de artículos y de tiendas (local en el teléfono y respaldado en Firebase); calificación de 1 a 5 estrellas a artículos y tiendas (un voto por cliente).

### Tienda de productos

**Alta (`/store/register`, asistente de 5 pasos)**: 1 Información básica (nombre, categoría, tipo de negocio *Productos / Servicios / Mixto*, contraseña) → 2 Domicilio (**municipio con menú desplegable** y colonia) → 3 Datos de contacto (celular, correo, redes con enlace opcional) → 4 Información de venta (horario, formas de pago, envío y zonas de entrega) → 5 Extras. Un celular puede tener **hasta 3 tiendas** con la misma contraseña. La primera nace **activa con 15 días de prueba**; las siguientes quedan pendientes de aprobación. Aparte de eso, el administrador puede cerrar el registro de tiendas nuevas.

**Ingreso (`/store/login`)**: celular + contraseña; si el celular tiene varias tiendas, elige cuál administrar. Con la sesión abierta la tienda **no puede salirse de su pantalla principal con «Atrás»** y no ve botón de regresar en su perfil.

**Pantalla principal (`/store/profile`)**: su perfil público con **🔔 campana** fija (pedidos por atender con cuenta regresiva, artículos agotados o por agotarse, citas y cotizaciones pendientes) y el **menú lateral**: una pestaña fija en el borde izquierdo que se abre con un toque o **deslizándola a la derecha**, y se cierra deslizando a la izquierda. El botón **🎁 Sorteo** aparece si la tienda patrocina un sorteo abierto o por empezar: abre la **lista de sus códigos** con *Copiar* y *Compartir* (WhatsApp o menú del teléfono) para que más personas entren al sorteo.

**Menú de la tienda**
- **Mi tienda**: Editar mi tienda (datos, logo, banner, horario, redes, pagos, envío, zonas).
- **Panel de artículos**: Mis artículos · Agregar artículo · Pedidos · Crear promoción.
- **Mis tiendas**: cambiar entre las tiendas del celular o agregar otra.
- Atajos: Ver carrito, Cómo llegar (mapa), Llamar, Cerrar sesión. (El *Estudio de diseño* y *Crear publicación* existen pero están ocultos del menú.)

**Publicar un artículo (`/store/products/:id`)**: formulario en pasos (datos, fotos con recorte, variantes opcionales, precio y existencias), **vista previa** junto a los números de los pasos, y **borrador automático** (texto y fotos) para no perder lo capturado al cambiar de app. Requiere **membresía vigente**. Opciones: stock por variante o ilimitado, **bajo pedido**, escanear SKU con la cámara.

**Atender pedidos (`/store/pedidos/:id`)**, en tiempo real: *Nuevo · sin atender* → **Atender** → **Marcar enviado** → **Marcar entregado**; cancelar exige **motivo**. Hay botón **💬 Mandar WhatsApp** al cliente. Atender detiene el reloj de cancelación automática (40 min).

**Inventario**: desde la campana o `/store/articles/:id` puede **pausar la venta** (sigue visible, no se compra), **dar de baja** (se oculta), **actualizar stock** (con conteo por cámara).

**Inventario en tabla (`/store/inventario/:id`, menú «Inventario», solo la dueña o dueño)**: una fila por variante de cada artículo activo, con foto, estado (Agotado / Por agotarse / Ok / Sin control / Venta pausada), stock con **− / +** y campo numérico (Enter o salir del campo guarda) e interruptor **Pausar venta**. Los ajustes y el valor escrito a mano usan transacción (no baja de 0; ilimitado y bajo pedido no se tocan, y fijar en una variante ilimitada da error). `tieneStock` significa «la variante lleva control de stock», no «hay piezas»: llegar a 0 no lo apaga. Filtros: buscador y chips Todos / Por agotarse / Agotados / Pausados.

**Promociones (`/store/promociones/:id`)**: descuento con vigencia sobre artículos ya publicados; salen en «Destacados» de la portada mientras duren.

**Membresía**: ver abajo (sección 9). Estados: `pendiente`, `activa`, `vencida` (pasada la gracia) y `bloqueada`. Pagar la primera membresía durante la prueba regala **un mes extra**. Sin membresía vigente no se publica nada nuevo; una tienda vencida o bloqueada deja de vender.

**Difusión**: botón *Compartir* (perfil y productos), tarjeta «Crear publicación» (flyers de promoción con recorte de fondo y escenas con IA, hoy oculta) y *Estudio de diseño* (`/studio`, local y gratuito).

### Tienda de servicios (y mixta)

Misma alta, ingreso, campana y menú; el **tipo de negocio** (`productos | servicios | mixto`) decide qué paneles aparecen. En «solo servicios» no hay artículos, pedidos ni carrito, y el paso 4 del registro es «Atención y horario» (modalidad *local / domicilio / ambas* y cobertura).

- **Panel de servicios**: Resumen (`/store/panel/:id`: citas de hoy, pendientes, cotizaciones, clientes) · Mis servicios · Citas · Cotizaciones · Clientes · Horarios y equipo.
- **Mis servicios** (`/store/servicios/:id`): lista y botón **＋** que abre un diálogo para agregar el servicio (nombre, categoría, descripción, hasta 6 fotos, precio fijo / «desde» / a cotizar, duración, modalidad y cómo se contrata: cita o cotización). Borrador automático al crear.
- **Horarios y equipo** (`/store/horarios/:id`): horario semanal por profesional, descansos, bloqueos y vacaciones, anticipación mínima y días máximos hacia adelante. Siempre existe el profesional «principal».
- **Citas** (`/store/citas/:id`): `Pendiente → Confirmada → Completada`, o `Rechazada` / `Cancelada`; solo se muestran los botones que corresponden a cada estado.
- **Cotizaciones** (`/store/cotizaciones/:id`): ver la solicitud e imágenes, pasar a revisión, **responder con precio, condiciones y vigencia**, rechazar o completar. Cada cambio es una transacción: si cliente y tienda actúan a la vez, solo uno gana y el otro recibe un aviso claro.
- **Clientes** (`/store/clientes/:id`): quienes han reservado o cotizado, con su historial.
- Misma regla de **membresía** que los productos para publicar servicios.

### Administrador

Entra en `/admin/login` (celular + contraseña de `admins/`, sin Firebase Auth). Roles `superadmin` y `admin`; solo el superadmin crea o cambia cuentas.

| Pantalla | Para qué sirve |
| --- | --- |
| `/admin` Tablero | Contadores por estatus, tiendas pendientes, por vencer en 7 días, avisos «Ya pagué» y última revisión automática de membresías |
| `/admin/tiendas` y detalle | Aprobar, bloquear, **registrar pagos manuales**, ver historial; abrir/cerrar el **registro de tiendas nuevas**; vaciar artículos de prueba (con confirmación escrita) |
| `/admin/configuracion` | Precios de membresía, días de gracia, modo de pago (`links` manual o `automatico` con Mercado Pago), mantenimiento, registro abierto |
| `/admin/categorias` | Catálogo de categorías (renombrar se propaga a tiendas y artículos) |
| `/admin/banners` | Carrusel de la portada: imagen, título, enlace, vigencia y orden |
| `/admin/sorteos` | Crear el sorteo, **códigos por tienda** (con límite de usos), ver participantes por tienda y **sortear** al azar |
| `/admin/sorteos` | Sorteos patrocinados: crear, códigos por tienda, participantes y sorteo del ganador |
| `/admin/apariencia` | Paletas de color y temáticas de temporada |
| `/admin/municipios` | Municipios de Jalisco con alcance: solo los marcados se ofrecen al registrar tiendas |
| `/admin/apariencia` | Paletas de color, paletas propias y temáticas de temporada |
| `/admin/cuentas` | Cuentas de administrador y **soporte a clientes** (restablecer contraseña, corregir nombre o correo) |

El admin también puede **cambiar de perfil** (botón junto a la campana) para ver la app como un cliente o una tienda de su mismo celular, y un botón flotante «Volver a Admin» lo regresa al panel.

### Servidor y agentes

- **Express en Render** (`src/services/`): recuperar contraseña por correo, pagos de membresía con Mercado Pago (preferencia + webhook firmado), escenas de fondo con IA (Cloudflare Workers AI, con límites por día y por IP) y el agente de WhatsApp. En el plan gratuito, la primera respuesta tras inactividad puede tardar ~1 minuto.
- **Agente de WhatsApp**: pregunta «¿cliente o tienda?». El cliente consulta artículos, precios y datos de tiendas; la tienda (con su contraseña, sesión del día) publica artículos con foto, ve y edita su perfil. Detalle en la sección 3.
- **Revisión de membresías**: la función `revisarMembresias` (carpeta `functions/`) bloquea tiendas vencidas y manda recordatorios, pero **no está desplegada** (requiere plan Blaze); mientras tanto se corre a mano con `node scripts/revisar-membresias.mjs`.

---

## Funciones transversales

- **App instalable (PWA)**: en Android el botón instala directo (`beforeinstallprompt`); en iPhone se muestran los pasos con una flecha. Entradas «Instalar en iPhone/Android» en el menú de la portada. La app instalada se actualiza sola (`/version.json`).
- **Borradores automáticos** (`utils/borrador.ts`, `composables/useBorrador.ts`): artículo nuevo, servicio nuevo, solicitud de cotización y registro de cliente guardan lo capturado (texto y fotos, en localStorage/IndexedDB) al salir a otra app y lo recuperan al volver. Nunca se guardan contraseñas.
- **Navegación y scroll**: el `<body>` es quien se desplaza; cada pantalla nueva abre desde arriba y «Atrás» regresa al punto donde se estaba (`router/scroll.ts`). «Atrás» no saca a la tienda con sesión de su pantalla principal.
- **Rendimiento**: rutas cargadas bajo demanda, portada rápida (primero 40 artículos, luego el catálogo completo), listas por tandas, imágenes optimizadas por Cloudinary (`f_auto,q_auto,w_*`), esqueletos de carga.
- **Tema y paletas**: claro/oscuro del sistema, cuatro paletas fijas, paletas propias y temáticas de temporada elegidas por el administrador.
- **Deslizar para actualizar** en móvil desde la cabecera; sin zoom accidental.
- **Legal**: Términos y Privacidad con versión; cada pedido guarda qué versión se aceptó.

---

## 1. Stack y URLs

| Área | Herramienta |
| --- | --- |
| UI | [Vue 3](https://vuejs.org/) (script setup), [Vue Router](https://router.vuejs.org/), [Pinia](https://pinia.vuejs.org/), [PrimeVue](https://primevue.org/), [SweetAlert2](https://sweetalert2.github.io/) |
| Iconos | [FontAwesome](https://fontawesome.com/) y [Lucide](https://lucide.dev/) |
| Datos | [Firebase Realtime Database](https://firebase.google.com/products/realtime-database) (usuarios, tiendas, artículos, categorías, pedidos, configuración, admins, calificaciones) |
| Local | [Dexie](https://dexie.org/) sobre IndexedDB (carrito, favoritos, tiendas favoritas), respaldado por usuario en Firebase (`src/db/sync.ts`) |
| Imágenes | Cloudinary / Firebase Storage |
| Servidor | Express (`src/services/main.ts`): recuperar contraseña (código en el servidor; correo por SMTP en local y por API de Brevo en producción) y pagos de membresía con Mercado Pago. Publicado en Render (`render.yaml`) |
| Pagos | [Mercado Pago Checkout Pro](https://www.mercadopago.com.mx/developers/es/docs/checkout-pro/landing) vía API REST con `fetch` (sin SDK), webhook firmado |
| Calidad | [vue-tsc](https://github.com/vuejs/language-tools), [Vitest](https://vitest.dev/) + jsdom + fake-indexeddb + Vue Test Utils |
| Hosting | App: Firebase Hosting (`dist`) → https://mrapp-b8d1e.web.app · API: Render → https://mavi-api.onrender.com |

Proyecto de Firebase: `mrapp-b8d1e`. Base: `https://mrapp-b8d1e-default-rtdb.firebaseio.com`.

---

## 2. Puesta en marcha

```bash
git clone https://github.com/BreakGasper/CruSabor-app.git
cd CruSabor-app
npm install
```

### Variables de entorno

`.env` (valores generales; no subir al repositorio):

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_DATABASE_URL=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=

# Servidor de correo (recuperar contraseña)
SMTP_USER=
SMTP_PASS=
PORT=3000
FRONTEND_URL=http://localhost:5173
```

`.env.local` (secretos; lo ignora git, tiene prioridad sobre `.env`; lo leen Vite y el servidor):

```env
MP_ACCESS_TOKEN=TEST-...            # Access Token de Mercado Pago (TEST- pruebas / APP_USR- producción)
MP_WEBHOOK_SECRET=                  # clave del webhook (Mercado Pago › Tus integraciones › Webhooks)
API_PUBLIC_URL=https://mavi-api.onrender.com   # URL pública https del servidor Express
FRONTEND_URL=https://mrapp-b8d1e.web.app
FIREBASE_SERVICE_ACCOUNT_JSON=      # opcional: cuenta de servicio en una línea (firebase-admin)
VITE_API_URL=http://localhost:3000  # a dónde llama la app; al compilar para producción debe ser la URL de Render
```

`render.env.local` tiene el mismo contenido preparado para pegarse en Render › Environment › "Add from .env".

### Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con Vite |
| `npm run build` | Compila a `dist/` (la carpeta está versionada: Firebase Hosting la sirve) |
| `npm run preview` | Sirve el build localmente |
| `npm run type-check` | Revisa tipos en `.ts` y `.vue` con vue-tsc |
| `npm test` | Corre la suite de Vitest una vez |
| `npm run test:watch` | Vitest en modo interactivo |
| `npm run server` | Servidor Express local en el puerto 3000 (correo + pagos) |

**Datos de prueba (solo local).** Con `npm run dev`, los registros de tienda y de cliente y el alta de producto muestran abajo a la izquierda un botón **"Llenar con datos de prueba"** (`src/dev/`). Llena el formulario con datos inventados: nombres con "[Prueba]", correos @example.com, teléfono al azar, contraseña `Prueba123` y un logo o foto dibujados al vuelo. Se monta solo si `import.meta.env.DEV`, así que `npm run build` lo deja fuera del deploy. **Ojo:** en local la app usa la base del `.env`; si es la de producción, lo que registres con estos datos queda ahí (búscalo por "[Prueba]" para borrarlo).

Antes de dar por terminado un cambio: `npm test` y `npm run type-check` deben pasar.

---

## 3. Despliegue

- **App**: `npm run build` (con `VITE_API_URL` apuntando a Render) y luego `firebase deploy --only hosting`. Sin esto, los cambios no se ven en el teléfono.
- **Servidor**: Render hace `autoDeploy` con cada push a `main` (blueprint en `render.yaml`, health check `GET /salud`). Es plan gratuito: se duerme tras inactividad y la primera petición puede tardar ~1 minuto.
- **Función programada** `revisarMembresias` (carpeta `functions/`, Firebase Functions v2): está escrita para correr a diario a las 06:00 hora de Ciudad de México (bloquea tiendas vencidas, envía recordatorios y deja su resumen en `configuracion/ultimaRevisionMembresias`), pero **no está desplegada**: requiere plan Blaze y el proyecto está en Spark. Mientras tanto la misma lógica se corre a mano con `node scripts/revisar-membresias.mjs` (o con el Programador de tareas de Windows).

### Agente de WhatsApp (gratis)

El agente (`src/services/asistente/`) es independiente del canal; se monta en el servidor Express con el canal de **WhatsApp** (`src/services/whatsapp/`, `POST/GET /whatsapp/webhook`, Meta Cloud API).

Lo primero que hace es preguntar **¿cliente o tienda?** (botones *Soy cliente* / *Soy tienda*; *menú* vuelve a preguntar):

- **Cliente** (solo consulta): artículos, precios, existencias, colores y tamaños; de cada tienda, horario (y si está abierta ahora, en hora de México), dirección, teléfono, correo, redes, formas de pago, envío y preguntas frecuentes, es decir, lo mismo que muestra el perfil público de la app. Gemini redacta la respuesta usando **solo** esos datos. No puede cambiar nada.
- **Tienda** (administra **solo la suya**): escribe *entrar*; el agente comprueba que el celular de WhatsApp sea el de una tienda y pide su contraseña (el mismo hash bcrypt del login de la app; 5 fallos bloquean el número 15 min). La sesión **dura hasta el fin del día (hora de México)** y al día siguiente hay que entrar de nuevo. Puede:
  - **Publicar artículos:** una foto con nombre, precio y detalles (si la IA no devuelve el precio o el nombre pero la tienda los escribió, se leen del texto con reglas fijas: `$350`, `350 pesos`, `precio 350`, o un número suelto único que no sea cantidad, medida ni talla; nunca se inventan) (si el mensaje dice *bajo pedido*, *sobre pedido* o *por encargo* se publica como **bajo pedido**: sin existencias y con la etiqueta, con una regla fija y no solo lo que adivine la IA; "ya no es bajo pedido" lo corrige antes de confirmar); Gemini extrae los datos, el agente muestra el resumen (con **cantidad**, unidad, bajo pedido y categoría) con **Publicar / Editar / Descartar** y, solo si confirma, sube la foto a Cloudinary y crea `articulos/{id}` con la misma forma que el formulario de la app. Antes de publicar vuelve a comprobar la membresía. **Editar** explica cómo cambiar o completar datos escribiendo *campo valor* (uno por línea: `nombre`, `precio`, `cantidad`, `unidad`, `categoría`, `bajo pedido sí/no`, `descripción`, `marca`, `color`, `tamaño`, `material`; `ninguno` vacía un dato), con las mismas validaciones que la publicación; lo inválido se rechaza con su motivo y el resto se aplica. Si el texto no tiene esa forma, sigue yendo a la IA ("el precio es 120"). La cantidad escrita ("5 piezas") se lee del texto si la IA no la devuelve; bajo pedido no lleva cantidad. Sin categoría elegida, el artículo se guarda en **Sin categoría**, que se crea en `categorias/` la primera vez que hace falta (o se reutiliza si ya existe con ese nombre).
  - **Ver los datos de su tienda** (*mi tienda*): perfil, horario, pagos, envío, membresía y número de artículos.
  - **Clientes y artículos:** si preguntan por artículos ("¿tienes piñatas?"), el agente busca por nombre, descripción y categoría (también en plural/singular: "piñatas" encuentra "Piñata de tractor") y manda **como máximo 3**, cada uno con su **foto** y sus detalles (precio, descripción, tienda, disponibilidad o bajo pedido, marca, color, tamaño, categoría y enlace al producto), sin gastar IA; si hay más, avisa cuántos y manda a la app. Si la foto no se puede enviar, esa ficha va como texto. Las preguntas por horario, ubicación o contacto siguen respondiéndose con la IA.
  - **Cambiar su perfil** en lenguaje natural ("abro de lunes a viernes de 9 a 6", "acepto tarjeta", "hago envíos a Centro y Zapopan", "mi descripción es…"): descripción, dirección, correo, redes, horario, formas de pago, envío y zonas, preguntas frecuentes y certificaciones. **Logo y portada** con una foto cuyo mensaje diga *logo* o *portada*: al confirmar se guarda la nueva y **después** se borra la anterior de Cloudinary (con el mismo borrado de la app, que solo quita imágenes que la base ya no usa y necesita `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` en Render; si falla o faltan, la anterior solo queda huérfana). Siempre muestra el cambio y exige confirmar; los días del horario que no se mencionan se conservan.
  - **No** se pueden cambiar por chat: nombre de la tienda (viaja copiado en cada artículo y lo sincroniza la app), celular (es la identidad del login), contraseña, categoría, estado ni membresía. Para borrar un dato hay que usar la app (un valor vacío significa "sin cambio").

Seguridad del agente de tienda:
- La tienda sobre la que escribe sale **siempre de la sesión**, nunca de lo que diga el mensaje, y solo se escriben los campos de `CAMPOS_EDITABLES` (`logica.ts`), aunque la IA proponga otros.
- La sesión del día se guarda en `whatsappSesiones/{hash del número}` para sobrevivir a que Render se duerma o reinicie. La base acepta escrituras abiertas, así que cada registro va **firmado con HMAC** (secreto: `WHATSAPP_APP_SECRET`): un registro inventado, copiado de otro número o de otro día no sirve, y el celular tiene que seguir siendo el dueño de la tienda. *Salir* lo borra.
- La IA no tiene herramientas ni acceso a la base: recibe texto y devuelve texto o JSON, y todo se valida antes de mostrarse o guardarse.

Costo cero: Meta no cobra las respuestas dentro de las 24 h posteriores al mensaje del cliente, y Gemini tiene nivel gratuito sin tarjeta (con límites diarios; el agente limita 20 mensajes por número cada 10 min para cuidar la cuota). En el nivel gratuito Google puede usar lo enviado (fotos y textos) para mejorar sus productos.

Variables (Render › Environment; sin ellas queda apagado y `GET /whatsapp/estado` dice cuáles faltan):

| Variable | De dónde sale |
| --- | --- |
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey (`GEMINI_MODEL` opcional, por defecto `gemini-3.8-flash`, y puede ser una **cadena separada por comas** en orden de preferencia (p. ej. `gemini-3.8-flash,gemini-2.5-flash-lite`; qué modelos acepta tu clave lo dice `GET /whatsapp/modelos?token=<WHATSAPP_VERIFY_TOKEN>`): cuando a un modelo se le acaba su cuota por minuto se sigue con el siguiente, y los que no existan para la cuenta o tengan límite 0 se apartan una hora; si Google retira el modelo, cámbialo aquí sin tocar el código; `GEMINI_FALLBACK_MODEL` opcional fija modelos de respaldo, y si no se define, ante saturación o timeout se prueban solos otros modelos Flash) |
| `WHATSAPP_TOKEN` | Meta › WhatsApp › API Setup (el temporal dura 24 h; crea uno permanente con un *usuario del sistema*) |
| `WHATSAPP_PHONE_NUMBER_ID` | Meta › WhatsApp › API Setup (no es el teléfono) |
| `WHATSAPP_VERIFY_TOKEN` | texto que tú inventas; se pega igual al registrar el webhook |
| `WHATSAPP_APP_SECRET` | Meta › Configuración de la app › Básica › Clave secreta |

Webhook en Meta: URL `https://mavi-api.onrender.com/whatsapp/webhook`, el mismo verify token y suscripción al campo `messages`.

Limitaciones: las sesiones viven en memoria (si Render duerme o reinicia el servicio hay que volver a escribir *entrar*), y en el plan gratuito de Render la primera respuesta tras la inactividad puede tardar ~1 minuto. Las reglas puras, la conversación completa y y el webhook se prueban en `tests/asistente.spec.ts`; **no se ha probado contra Meta ni Gemini reales** (solo con simulaciones).

---

## 4. Mapa del código y convenciones

```
src/
├── components/          Compartidos: PageHeader (barra azul sticky), TopBarFija (píldora fija con regreso),
│                        ArrowBack, ConfirmModal, CustomToast, CartButton, StarRating, PullToRefresh, DireccionForm,
│                        BotonCompartir (menú del sistema o lista con WhatsApp / Facebook / correo / copiar)
├── composables/         Acceso a Firebase y reglas puras:
│                        useAuth, useTiendas, useArticulos, useCategorias, usePedidos, useMembresia,
│                        useHorarioTienda, useCalificaciones, useAlertasTienda, useEnvioTienda,
│                        useMercadoPago, useSolicitudesPago, useConfiguracion, useDirecciones,
│                        useAdmin, useAdminTiendas, useAdminCategorias
├── db/                  Dexie: esquema (Carrito, Favoritos, TiendasFavoritas), sync con Firebase y composables locales
│   └── composables/     useCarrito, useCarritoRapido, useFavoritos, useTiendasFavoritas
├── modules/
│   ├── home/            Flujo del cliente (Home, catálogo, carrito, checkout, pedidos, perfil, login/registro)
│   ├── store/           Flujo de la tienda (perfil, productos, pedidos, campana de avisos, login/registro)
│   └── admin/           Panel del administrador (tablero, tiendas, categorías, configuración, cuentas)
├── plugins/             Registro de iconos FontAwesome
├── services/            Servidor Express: main.ts (correo) y pagos/ (Mercado Pago: router, logicaPago, mercadoPagoApi, almacen)
├── utils/               sessionUser, sessionAdmin, sessionPedido, utilidades
├── types/               Producto
├── style.css            Base: tipografía, tokens en :root, campos de formulario con color del tema
└── assets/styles/ColorsVarCss.css   Tokens de color (claro/oscuro)
tests/                   Vitest: mocks de Firebase y router, pruebas de reglas y de componentes
scripts/                 Utilidades de mantenimiento sobre la base (ver sección 12)
functions/               Firebase Functions (revisión diaria de membresías)
```

### Patrón "mapa compartido en vivo"

Varios composables suscriben **una sola vez** un nodo completo de Firebase y lo comparten entre pantallas mediante un `ref` de módulo: `useEstadoTiendas` (estatus, membresía y **nombre** de cada tienda), `useEnvioTienda` (envío a domicilio), `useHorarioTiendas` (horario), `useCalificaciones` (votos). Todos exponen un `__set…` para fijar el mapa en pruebas sin Firebase. Úsalo antes de hacer `get` sueltos por pantalla.

### Sesiones

Tres sesiones distintas en `localStorage`: `usuario` (cliente, `sessionUser`), `tiendas` (tienda) y `admin` (administrador, `sessionAdmin`). Iniciar una cierra las otras: solo hay una activa a la vez. La excepción es el **cambio de perfil** del admin (`cambioPerfil.ts`): desde el botón junto a la campana entra sin contraseña como el cliente o las tiendas registrados con su mismo celular, conservando su sesión de admin; un botón flotante (`VolverAdmin.vue`) lo regresa al panel.

### Tema claro y oscuro

**Paletas y temáticas (Admin › Apariencia, `/admin/apariencia`).** Hay cuatro paletas fijas (*Carbón y lima* por defecto, *Negro y rosa mexicano*, *Naranja y cacao*, *Azul añil*), escritas a mano en `ColorsVarCss.css`, y el admin puede crear las suyas eligiendo tres colores (cabecera, botón, resaltado): `src/composables/usePaleta.ts` calcula el resto (texto sobre botones, modo oscuro, fondos suaves) garantizando contraste 4.5:1 y las inyecta en `<style id="paleta-personalizada">`. Todo se guarda en `configuracion/apariencia` (`paleta`, `personalizadas/{id}`, `tematicas/{id}`); la paleta activa se marca en `<html data-paleta>` y se recuerda en `localStorage` para que `index.html` la ponga antes de pintar. Los tokens de marca conservan sus nombres de cuando la app era azul: `--color-bg-blue-dark` (cabeceras, siempre oscuro, texto blanco), `--color-bg-blue-ligth` (relleno de botones) **con `--on-primary` como color de texto encima** (no siempre es blanco), `--brand-blue-text` y `--brand-blue-soft`. **Regla**: no escribir colores de marca a mano; en SweetAlert usar `confirmButtonColor: 'var(--color-bg-blue-ligth)'`.

**Temáticas de temporada** (`useTematicas.ts`, `components/TematicaDecoracion.vue`): hasta 6 decoraciones por temática, cada una con su imagen o GIF, animación (colgando, asomándose, flotando o caminando), posición y tamaño, encima de las pantallas elegidas (logins de cliente, tienda y admin, portada), con fechas opcionales y, si se quiere, otra paleta mientras dure. Solo una activa a la vez. Las imágenes vienen de dos lugares, ninguno es Cloudinary: (1) `src/assets/tematicas/`, empaquetadas con la app (copiar ahí, compilar y publicar; `arana.svg` y `calavera.svg` son ejemplos), o (2) "Subir icono" en el admin, que guarda la imagen como data URL en `iconosTematica/{id}` (máx. 300 KB; fuera de `configuracion` para que cada cliente descargue solo los iconos de la temática activa). En las piezas se referencian como `archivo.gif` o `subido:{id}`; las temáticas del formato anterior (una sola imagen) se convierten solas.

La app sigue la preferencia del sistema (`color-scheme: light dark`). Los colores viven en `src/assets/styles/ColorsVarCss.css` como tokens con variante clara y oscura: `--bg-page`, `--surface`, `--surface-2`, `--text`, `--text-muted`, `--border`, y para texto en color de marca `--brand-navy-text` / `--brand-blue-text`. **Regla**: no usar `white`, `#fff`, `#333`, `#666`, `#ccc`… para fondos, texto o bordes; usar los tokens. Los badges de estado (fondo pastel + texto oscuro fijados juntos) sí pueden llevar colores fijos porque se leen en ambos modos. `src/style.css` da a inputs, selects y textareas el fondo y color del tema para que el navegador no los pinte oscuros con texto invisible. `index.html` lleva dos `theme-color` (claro/oscuro).

### Cabeceras fijas

Título y botón de regresar nunca se pierden al hacer scroll:

- `PageHeader` (barra azul de listas y detalles) es `sticky` por defecto; `:sticky="false"` lo desactiva.
- Las pantallas con cabecera grande tipo portada (login, registro, checkout, formulario de producto, perfil de usuario) usan `TopBarFija.vue`: píldora fija arriba a la izquierda con la flecha y el título.
- En el detalle de producto y en el perfil de tienda (visitante) los botones flotantes son `position: fixed`.
- El perfil **propio** de la tienda es la única pantalla sin botón de regresar: la dueña o dueño entra ahí como pantalla principal.

### Deslizar para actualizar (móvil)

`PullToRefresh.vue` envuelve el `router-view` en `App.vue`. El gesto **solo empieza desde la cabecera** de la pantalla; si además la página y el contenedor bajo el dedo están arriba del todo y se arrastra hacia abajo más de 70 px, emite `refresh`; `App.vue` incrementa la `key` del `router-view`, la vista se desmonta y vuelve a montar y repite sus cargas de `onMounted`. No recarga la página ni toca sesión o carrito local. Existe porque `overscroll-behavior: contain` desactiva el gesto nativo y en modo PWA no hay botón de recargar.

Las zonas válidas están en `SELECTOR_CABECERA` (`PullToRefresh.vue`): `.page-header`, `.top-bar-fija`, `.top-bar-top` (portada), `.admin-topbar`, `.store-banner` (perfil de tienda), `.detalle-header` (detalle de producto) y cualquier elemento marcado con `data-pull-refresh`. Empezar el arrastre fuera de esas zonas no arma el gesto, así que `onMove` nunca llama a `preventDefault` y el contenido se desplaza sin estorbos. **Si agregas una pantalla con una cabecera propia, añade su clase a esa lista o márcala con `data-pull-refresh`**, si no esa pantalla se queda sin el gesto.

### Nombres y zona horaria

- Fechas de negocio en ISO (`fecha_creacion`, `historial[].fecha`); la zona horaria de la app es `America/Mexico_City` (horarios de tienda, servidor de pagos).
- Los mensajes al usuario están en español y sin tecnicismos; los identificadores de código en español también (`estatus`, `tienda`, `pedido`).

---

## 5. Rutas

**Cliente**

| Ruta | Pantalla |
| --- | --- |
| `/` | Portada: barra superior fija (menú · buscador · carrito · perfil), categorías, "Explorar", tiendas, productos |
| `/producto/:id` | Detalle de producto, variantes, calificación, agregar al carrito |
| `/categoria` | Categorías con buscador y conteo de productos |
| `/categoriaArticulos/:id/:nombre` | Productos de una categoría |
| `/tiendas` | Directorio de tiendas: buscador, chips de categoría y favoritas, tarjetas `TiendaCard` |
| `/cart` → `/checkout` | Carrito agrupado por tienda y confirmación en 3 pasos (domicilio, pago, resumen) |
| `/pedidos`, `/pedido/:id` | Mis pedidos y seguimiento con historial, motivo de cancelación y cancelación |
| `/favoritos`, `/perfil` | Favoritos y perfil (datos, compras, favoritos, tiendas favoritas, direcciones, configuración) |
| `/login`, `/register` | Acceso y registro de clientes (ver "Un celular, dos accesos" en la sección 10) |
| `/servicios`, `/servicio/:tiendaId/:servicioId` | Directorio de servicios y su detalle |
| `/reservar/:tiendaId/:servicioId`, `/mis-citas` | Agendar una cita y ver mis citas |
| `/cotizar/:tiendaId/:servicioId`, `/mis-cotizaciones` | Pedir una cotización y ver mis cotizaciones |
| `/promocion/:id`, `/productos`, `/about` | Detalle de promoción, lista de productos y «Acerca de» |

**Tienda**

| Ruta | Pantalla |
| --- | --- |
| `/store/login`, `/store/register` | Acceso y registro de tiendas (asistente de 5 pasos) |
| `/store/profile/:id?` | Perfil público de la tienda; para la dueña o dueño es su pantalla principal (campana de avisos, editar, pagar membresía) |
| `/store/articles/:id` | Catálogo de la tienda; la dueña o dueño ve además pausar venta / dar de baja |
| `/store/products/:id`, `/store/product/edit/:articuloId` | Alta y edición de productos |
| `/store/pedidos/:id_tienda` | Gestión de pedidos en tiempo real (Atender, Marcar enviado, Entregado, Cancelar) |
| `/store/promociones/:id` | Descuentos con vigencia sobre artículos publicados |
| `/store/publicaciones/:id`, `/studio` | Herramientas de difusión (hoy ocultas del menú) |
| `/store/panel/:id`, `/store/servicios/:id`, `/store/citas/:id`, `/store/cotizaciones/:id`, `/store/clientes/:id`, `/store/horarios/:id` | Panel de servicios: resumen, catálogo, citas, cotizaciones, clientes y horarios/equipo |

**Administrador** (login propio sin Firebase Auth, `useAdmin.ts`; guard en `modules/admin/adminRoutes.ts`)

| Ruta | Pantalla |
| --- | --- |
| `/admin/login` | Acceso con celular y contraseña (`admins/`) |
| `/admin` | Tablero: contadores por estatus, pendientes, pagos por confirmar, última revisión de membresías |
| `/admin/tiendas`, `/admin/tiendas/:id` | Tiendas: estatus, membresías, registrar pagos manuales, historial. Arriba, interruptor para **abrir/cerrar el registro de tiendas nuevas** |
| `/admin/categorias` | Catálogo de categorías (con propagación del nombre a tiendas y artículos) |
| `/admin/configuracion` | Nodo `configuracion`: precios de membresía, días de gracia, modo de pago (`links` / `automatico`), mantenimiento, registro abierto |
| `/admin/cuentas` | Cuentas de administrador (crear/editar/activar) y **soporte a clientes**: buscar cliente y restablecer su contraseña o corregir nombre/correo |
| `/admin/banners` | Banners del carrusel de la portada: subir imagen, título/subtítulo, enlace, vigencia (fechas), activar/ocultar y ordenar |
| `/admin/municipios` | Municipios de Jalisco: cargar los 125, marcar con check cuáles tienen alcance (cobertura), marcar/desmarcar todos y eliminar; solo los de alcance se ofrecen al registrar/editar tienda |

---

## 6. Tiendas

### Estatus y membresía (`useMembresia.ts`)

- Campo de control: `tiendas/{id}/estatus` (`pendiente | activa | bloqueada`; se llama **`estatus`**, porque `estado` es el estado geográfico). El estado efectivo agrega `vencida` cuando `membresia.vigenteHasta` pasó más los `configuracion.membresia.diasGracia`.
- Una tienda **puede vender** solo si su estado efectivo es `activa`. Tiendas anteriores a la regla (sin `estatus`) se tratan como activas. Para **publicar productos** además necesita membresía vigente (`membresiaVigente`).
- **Prueba gratis:** la primera tienda de un celular nace `activa` con `membresia = { plan: 'prueba', vigenteHasta: hoy + DIAS_PRUEBA_TIENDA (15) }`, sin esperar aprobación. Las siguientes del mismo celular nacen `pendiente`. Al terminar no aplican los días de gracia: pasa a `vencida` y se le pide pagar.
- **Primer pago a $99 (promoción):** reemplaza al antiguo «1 mes extra gratis». Solo aplica al plan **mensual** y a tiendas que nunca han pagado (sin `membresia.ultimoPago` ni nodos en `pagosMembresia`; la prueba gratis vigente cuenta como elegible y puede pagar antes de vencer). El precio es `configuracion/membresia/precioPrimerPago` (Admin › Configuración; default 99, `0` = sin promoción); de la segunda vez en adelante se cobra `precioMensual`/`precioAnual`. El anual siempre cuesta lo normal. Función pura `precioParaTienda(config, plan, primerPago)` (cliente: `useConfiguracion.ts`; servidor: `logicaPago.ts`). En modo automático el servidor calcula el monto leyendo el historial real de la tienda (nunca del cliente) y marca el intento con `primerPago: true`; la promoción solo es válida si `precioMensual > 0` y `0 < precioPrimerPago < precioMensual` (si no, precio normal). `/crear` reusa el intento de primer pago pendiente de la tienda creado hace <30 min (no genera otro link). Si un intento `primerPago` se aprueba cuando la tienda ya pagó entre tanto, se aplica la vigencia normal (un mes), se marca `primerPagoRepetido: true` y se escribe una alerta en `alertasPago/{id}` (`{tiendaId, intentoId, fecha, texto}`, solo accesible desde el servidor/consola) para que el admin revise un posible reembolso. **El link de $99 (modo links) es público**: cualquiera que lo tenga puede pagarlo y no hay forma de verificar automáticamente que la tienda sea elegible; depende de la confirmación manual del admin. En modo links la promoción solo se anuncia si hay `pagos.linkPrimerPago` (un link de Mercado Pago creado por ese monto); si no, se usa el link mensual y el precio normal. El pago manual del admin sugiere el monto promocional (editable). Ningún pago suma meses extra.
- El catálogo público, el carrito rápido y `guardarPedidos` bloquean tiendas que no pueden vender (`tiendasQueNoPuedenVender` → `TiendaNoDisponibleError`).

### Varias tiendas por celular (`cuentaTienda.ts`)

Un celular puede tener hasta `MAX_TIENDAS_POR_TELEFONO = 3` tiendas, todas con **la misma contraseña**: celular + contraseña funcionan como una cuenta. No hay nodo nuevo; cada tienda sigue en `tiendas/{id}` con su `telefono` y su hash, y la cuenta se arma buscando por teléfono. **Registro:** con un número que ya tiene tiendas se exige la contraseña de ellas (para no colgar una tienda del número de otra persona) y se respeta el máximo; se revisa en el paso 3 y otra vez al finalizar. **Login:** entran las tiendas de ese número cuya contraseña coincide; con varias, se elige cuál administrar. **Sesión** (`localStorage.tiendas`): la tienda activa más `cuenta`, la lista para cambiar sin volver a escribir la contraseña; el perfil carga la tienda por el **id** de la sesión (antes por teléfono, que con varias abría siempre la primera). El menú del perfil (`MenuTienda.vue`, panel lateral que se abre con ☰) tiene la sección **Mis tiendas**: cambia de tienda y ofrece **Agregar otra tienda**, que abre el registro con el celular y correo ya llenos y, al terminar, la suma a la cuenta. Al editar el celular de una tienda tampoco se puede pasar del máximo.

### Nombre de la tienda

Fuente de verdad: `tiendas/{id}/nombreTienda`. Artículos (`tiendaNombre`), carrito (`nombre_tienda`) y pedidos (`items[].nombreTienda`) guardan solo una copia. Al renombrar desde el perfil, `actualizarTienda` la propaga a todos sus artículos (`sincronizarNombreEnArticulos`); catálogo y carrito muestran siempre el nombre vivo vía `useEstadoTiendas().nombreDe`. Los pedidos conservan el nombre histórico a propósito. Copias viejas: `node scripts/sincronizar-nombre-tienda.mjs --apply`.

### Horario de atención (`useHorarioTienda.ts`)

`tiendas/{id}/horario` tiene una entrada por día ("Lunes"…"Domingo") con `inicio`/`fin` en `HH:MM`; día sin horas = cerrado. Los productos de una tienda **cerrada** se pueden guardar en el carrito pero no comprar: el carrito los marca, los excluye del total y manda al checkout solo los de tiendas abiertas; `guardarPedidos` vuelve a validar (`TiendaCerradaError`). Tras comprar solo salen del carrito los artículos comprados. Sin horario registrado = abierta. Se admiten horarios que cruzan la medianoche; `proximaApertura` da el texto "Abre hoy a las 10:00 a.m.".

**Captura rápida** (`useHorarioRapido.ts`, en el registro y en Editar tienda): casilla "Mismo horario de lunes a viernes" (una sola fila, la del lunes, que se copia de martes a viernes) y, con ella marcada, "Sábado y domingo con el mismo horario". Sin la segunda, sábado y domingo se capturan a mano y vacíos cuentan como cerrado. El lunes es la referencia: al editar, las casillas se marcan solas si lo guardado coincide con él; una tienda nueva arranca con "lunes a viernes" marcado. Se sigue guardando una entrada por día, así que el resto de la app no cambia.

### Compartir (`BotonCompartir.vue`, `useCompartir.ts`)

En el **perfil de tienda** es una píldora con texto (`mostrar-texto`) al cierre de la tarjeta "Otros datos", debajo del blog; queda fuera del `v-if` del blog para que aparezca aunque la tienda no lo tenga. Lo ven tanto visitantes como la dueña o dueño, porque quien más difunde su tienda es su propietario. En el teléfono abre `navigator.share`, la hoja del sistema con todas las apps instaladas (WhatsApp, Messenger, Telegram, Mensajes). Donde no existe —escritorio, o si el navegador la niega— se despliega una lista propia con WhatsApp, Facebook, correo y copiar enlace.

El mismo componente está en el **detalle de producto** (`urlProducto(articuloId)` → `/producto/:id`) como círculo flotante en la columna del borde derecho, debajo del corazón; sin corazón (visitante sin sesión o una tienda mirando) ocupa su lugar. A partir de 900 px el corazón cuelga del borde inferior de la imagen, así que ahí los dos van a la misma altura y compartir se pone a su izquierda. El mensaje del producto nombra el artículo y su tienda pero **no lleva precio**: cada variante tiene el suyo y cambia, así que el texto acabaría contradiciendo la pantalla que abre quien lo recibe.

El enlace se arma con `urlPerfilTienda(tiendaId)` / `urlProducto(articuloId)` a partir del origen y la ruta, **nunca** con `location.href`: así no se comparte por accidente la query del momento (`?pago=exito` al volver de Mercado Pago). `wa.me/?text=` sin número deja que la persona elija el contacto. La lista se teleporta a `<body>` por la misma razón que la campana: `.store-banner` tiene `overflow: hidden` y la recortaría.

**Salida de las pantallas compartidas.** Quien abre el enlace entra directo al perfil o al producto, sin historial dentro de la app: ahí `router.back()` no lleva a ningún lado (o saca de la app y regresa a WhatsApp). Por eso la flecha de esas dos pantallas usa `volverOInicio(router)` de `src/utils/navegacion.ts`, que mira `history.state.back` —lo llena Vue Router con la ruta anterior, o `null` si fue la primera— y manda a la portada con `replace` cuando no hay a dónde volver. `PageHeader` ya resolvía lo mismo por su cuenta (con su prop `fallback`); las pantallas que se saltaron la regla eran justo las dos que tienen flecha flotante propia. **Cualquier pantalla nueva que se pueda abrir por enlace debe usar una de las dos vías, nunca `router.back()` pelado.**

`BotonCompartir` tiene **un solo nodo raíz** (un `<span>` que envuelve al botón y al `Teleport`). No es cosmético: con dos raíces Vue no le pasa el `data-v-` del padre y **cualquier regla scoped del padre deja de aplicar en silencio** —posición, márgenes, centrado—. `tests/compartir.spec.ts` lo vigila comprobando que el envoltorio lleve también el scope de la pantalla que lo usa.

### Redes sociales y su enlace

`tiendas/{id}` guarda el nombre de la red (`facebook`, `instagram`) y, aparte, su enlace (`facebookUrl`, `instagramUrl`). El enlace es **opcional**: en el registro y en editar tienda aparece una casilla "Agregar enlace" y, al marcarla, el campo de la dirección. En el perfil, con enlace el nombre es un `<a target="_blank" rel="noopener noreferrer">` que abre la red en otra pestaña o en su app; sin enlace es un `<span>`, no un `<a>` muerto como antes.

**Lo que teclea la tienda acaba en un `href` que ven todos sus clientes**, así que pasa siempre por `normalizarEnlace` (`src/utils/enlaces.ts`): solo acepta `http` y `https` —un `javascript:` ahí se ejecutaría en el navegador de quien tocara el icono—, exige un dominio con punto y completa con `https://` lo que se escribe sin esquema (`facebook.com/lola`). Se normaliza **al guardar y otra vez al mostrar**: así un enlace que ya estuviera en la base tampoco puede llegar al `href`.

### Favoritas y calificación

- Tiendas favoritas por cliente en Dexie (`useTiendasFavoritas`), respaldadas en Firebase.
- **Calificaciones** (`useCalificaciones.ts`, `StarRating.vue`): `calificaciones/{articulos|tiendas}/{id}/{usuarioId} = { estrellas, fecha }`. Un voto por cliente (volver a votar lo reemplaza); promedio y total se calculan al leer (`resumirVotos`). Se califica una **tienda** solo desde su perfil (la dueña o dueño ve el promedio sin votar); en la portada y en `/tiendas` las estrellas son de lectura. Sin sesión de cliente se ofrece ir al login.

### Perfil propio y campana de avisos (`CampanaTienda.vue`, `useAlertasTienda.ts`)

La dueña o dueño ve en su perfil y en su lista de productos una campana con: **pedidos por atender** (su parte en `Preparacion`, con el tiempo que queda antes de la cancelación automática) y artículos **agotados** o **por agotarse** (`resumenStock`: alguna variante con stock ≤ `UMBRAL_STOCK_BAJO = 3`; no aplica a stock ilimitado, bajo pedido ni dados de baja). El panel se teleporta a `<body>` (hoja inferior en móvil, diálogo en escritorio) y ofrece pausar venta, dar de baja y **actualizar stock**. Este último **cierra el panel de avisos** y abre `ModalStock.vue`, que pide las piezas disponibles —un campo por variante que se cuente, con botones + / −— y escribe solo eso con `actualizarStockArticulo`, por ruta (`variantes/{i}/stock`) para no pisar lo demás del artículo. Antes mandaba al formulario completo, que es un rodeo largo para teclear un número.

El diálogo trae **cámara para contar escaneando**: cada lectura se compara con el SKU de las variantes (`indicePorCodigo`, que ignora espacios y mayúsculas pero exige el código completo) y suma **una pieza** a la que coincida; la cámara sigue encendida para contar pieza por pieza, y un código ajeno avisa sin sumar. Es un componente y no un `Swal` con html porque la cámara necesita ciclo de vida propio —se apaga al cerrar, al guardar y al desmontar— y los campos deben reaccionar a cada lectura. Las reglas puras (`variantesConStock`, `indicePorCodigo`, `normalizarStock`) se prueban solas; `normalizarStock` rechaza el campo vacío aparte, porque `Number("")` es 0 y borrar la caja habría guardado «cero piezas» en silencio.

---

## 7. Artículos

`articulos/{id}`: `nombre, descripcion, precio, categoria, categoriaId, unidadMedida, url, tiendaId, tiendaNombre, variantes[], porPedido, ventaPausada, baja, fecha_hora`. Cada variante: `sku, color, tamano, material, marca, precio, stock, tieneStock, url, detalle, isDefault`.

- **Stock**: por variante, transaccional al crear pedido y se devuelve al cancelar. `stock === -1` es ilimitado (`tieneStock: false`).
- **Bajo pedido** (`porPedido: true`, casilla del formulario): la tienda lo elabora cuando lo piden; no controla stock (carrito y detalle lo tratan como ilimitado), lleva etiqueta "Bajo pedido" y la marca viaja al carrito y a `items[].porPedido` del pedido.
- **Venta pausada** (`ventaPausada: true`): visible en el catálogo con etiqueta, pero no se puede agregar al carrito (`ventaBloqueada`) y `guardarPedidos` lo rechaza con `ArticuloNoDisponibleError`. Para resurtir.
- **Dado de baja** (`baja: true`): desaparece del catálogo público (`useArticulos` lo filtra); la tienda lo sigue viendo en su lista para reactivarlo. Funciones: `pausarVentaArticulo`, `darDeBajaArticulo`.
- Catálogo público (`useArticulos`) = artículos de tiendas que pueden vender, sin dados de baja, con el nombre vivo de la tienda.
- **Calificación** de artículos: desde la tarjeta y el detalle del producto (misma lógica que tiendas).

---

### Promociones y "Destacados" (`usePromociones.ts`)

Una promoción es un **descuento con caducidad sobre un artículo que la tienda ya publicó**; no
es un producto aparte. Vive en `promociones/{id}` y apunta a un `articuloId`: mientras está
vigente, la app cobra `precioPromo` en lugar del precio del artículo, y el carrito congela ese
precio al agregarlo. Así el stock, los pedidos, las calificaciones y la pantalla de detalle
siguen siendo los mismos, sin copias.

| Regla | Dónde |
| --- | --- |
| Dura **un mes** desde que se crea o se renueva (`vencimientoDesde`, recorta si el mes destino es más corto) | `usePromociones.ts` |
| Al caducar **solo sale de Destacados**: el artículo se sigue vendiendo a su precio normal | `promocionVigente` |
| La tienda puede pausarla sin borrarla, y renovar una caducada por otro mes | `/store/promociones/:id` |
| El administrador puede apagarlas para todas las tiendas (`configuracion/promociones/habilitadas`) | `/admin/configuracion` |

**Destacados** es la sección de la portada, entre las tiendas y la lista de productos: dos filas
que se recorren de lado, con el banner arriba y, abajo, el título, las estrellas del artículo, el
precio de promoción y cuándo se publicó. Muestra solo las vigentes, **las más recientes primero**
y, entre las publicadas el mismo día, las mejor calificadas.

Tocar una tarjeta abre `/promocion/:id`, la pantalla propia de la promoción: el banner grande, lo
que se ahorra, hasta cuándo dura y, debajo, **el artículo al que se le aplicó**, con su enlace a la
pantalla completa del artículo. Se compra desde ahí con el mismo carrito de las listas, así que al
carrito va el precio de la promoción.

---

## 8. Carrito, checkout y pedidos

### Carrito (`CartView.vue`, Dexie `Carrito`)

Agrupado **por tienda**: cada bloque muestra nombre (enlace al perfil), cantidad, subtotal y estado abierta/cerrada. Los artículos de tiendas cerradas se atenúan, no cuentan en el total y no viajan al checkout ("Comprar N disponibles"). Al confirmar, solo salen del carrito los comprados (`quitarArticulosDelCarrito`).

**Carrito de invitado** (`src/db/carritoInvitado.ts`). Se puede llenar el carrito **sin haber iniciado sesión**: esos artículos se guardan en la misma tabla `Carrito` con `id_usuario = ID_INVITADO`, así que todas las pantallas siguen leyendo lo mismo. Quién es el dueño del carrito lo decide **`idCarritoActual()`** (el cliente si hay sesión, el invitado si no); **ningún punto del carrito debe volver a leer `sessionUser.value.id` directamente**, o el invitado dejaría de ver lo suyo.

Al iniciar sesión en ese dispositivo, `adoptarCarritoInvitado(uid)` pasa esas líneas al cliente y **suma las cantidades** si ya tenía el mismo artículo y variante. Se llama desde `sync.ts` **después de `bajar(uid)`**, nunca antes: `bajar` reemplaza lo local del usuario con la copia remota, así que adoptar primero borraría lo del invitado. Lo adoptado se sube enseguida a mano, porque `observar` se salta la primera emisión de cada tabla.

La **compra sí exige sesión** (`guardarPedidos` lanza si no hay usuario): un pedido pertenece a un cliente. Por eso "Continuar compra" manda a `/login?redirect=/cart` cuando no hay sesión; al entrar, el carrito ya es suyo y sigue ahí. Los **favoritos** siguen siendo solo de clientes con sesión: no se comparten con el invitado.

`CartView` lee la tabla **en vivo** (`liveQuery`), igual que `CartButton`. No es un detalle: al iniciar sesión el dueño del carrito cambia al instante, pero la adopción tarda lo que tarda la ida a Firebase de `bajar`. Con una lectura única la pantalla se quedaba vacía hasta salir y volver a entrar. Mientras dura ese hueco, `sincronizando` (de `sync.ts`) hace que se muestre "Cargando tu carrito…" en vez de anunciar que está vacío.

### Ciclo de vida de un pedido (`usePedidos.ts`)

```
Preparacion ──► Atendiendo ──► Enviado ──► Entregado
     │              │            │
     └──────────► Cancelado ◄────┘
```

- **Crear**: `guardarPedidos` valida tiendas (pueden vender, abiertas), artículos (no pausados/baja), descuenta stock por variante con transacción (si falta, revierte y lanza `StockInsuficienteError`) y guarda en `pedidos/` con `estatusPorTienda`, `historial` y `fecha_creacion` ISO.
- Un pedido puede incluir varias tiendas: cada una lleva su estatus en `estatusPorTienda`; el `estatus` global se deriva (`derivarEstatusGlobal`). En **`PedidoDetalle`** los artículos van **agrupados por tienda** (`gruposPorTienda`), y cada bloque muestra el estatus de **esa** tienda, su motivo de cancelación si aplica y **su propio total**; la suma de todas solo se imprime cuando hay más de una. Mismo patrón visual que el carrito.
- **El total del detalle no es `total_compra`.** Ese campo guarda lo que se pidió el primer día y deja de decir la verdad en cuanto una tienda cancela o entrega su parte. La pantalla muestra: con el pedido **abierto** (alguna tienda en `Preparacion`, `Atendiendo` o `Enviado`), **"POR LLEGAR"** con la suma de solo esas tiendas —lo entregado y lo cancelado ya no se suman—; y cuando **se cierra** (ninguna en proceso: todo entregado o cancelado), **"TOTAL ENTREGADO"** con lo que realmente llegó, que es `$0.00` si todo se canceló. La suma del pie usa la misma regla para no contradecir a la cabecera.
- **Cliente** cancela solo mientras ninguna tienda haya empezado a atender ni enviado **y dentro de los primeros `MINUTOS_LIMITE_CANCELACION_CLIENTE = 5` minutos** (`clientePuedeCancelar`). El stock regresa. Pasada la ventana, se cancela hablando con la tienda: la leyenda `MENSAJE_LIMITE_CANCELACION` vive en `usePedidos.ts` y se muestra en los tres lugares donde hace falta —el diálogo de «Gracias por tu compra», la pestaña **Mis pedidos** y el detalle del pedido—, para que todos digan lo mismo. La ventana se revisa **también en `cancelarPedidoCliente`**, no solo en la pantalla: el botón puede quedar visible si la vista lleva rato abierta. Los pedidos sin `fecha_creacion` ISO (anteriores a la regla) conservan su comportamiento.
- **Tienda**: Atender → Marcar enviado → Marcar entregado (puede saltar directo a enviado); cancela mientras no esté entregado, con **motivo obligatorio**. Para la tienda `Preparacion` se muestra como "Nuevo · sin atender" (`ESTATUS_LABEL_TIENDA`).
- **Atendiendo**: la tienda confirma que ya prepara el pedido; el cliente ve "Atendiendo tu pedido" (y "tus artículos bajo pedido se están elaborando" si aplica) y ya no puede cancelar; detiene el reloj de cancelación automática.
- **Cancelación automática** (`MINUTOS_LIMITE_ATENCION = 40`): si la parte de una tienda sigue en `Preparacion` 40 min después de la creación, el sistema la cancela (historial `por: 'sistema'`; `canceladoPor: 'sistema'` si era la única) y devuelve su stock. Corre al leer pedidos (cliente y tienda) dentro de una transacción sobre el pedido para no duplicarse. Solo aplica a pedidos con `fecha_creacion` ISO (los antiguos con fecha en texto no se tocan). La tienda ve el tiempo restante en cada tarjeta y en la campana.
- **Motivo de cancelación**: `motivoCancelacion(pedido, tiendaId?)` toma del historial quién canceló y la nota; `textoCancelacion(m, 'cliente' | 'tienda')` lo redacta para cada lector ("Cancelado por la tienda: …", "Cancelaste este pedido: …", o el texto automático). Se muestra en lista y detalle del cliente y en la tarjeta de la tienda, también cuando solo una tienda del pedido canceló (`cancelacionesPorTienda`).
- Cada transición queda en `historial` (estatus, fecha ISO, quién, tienda, nota). La pantalla de pedidos de la tienda escucha cambios en vivo (`onValue`).

---

## 9. Membresías y pago con Mercado Pago

Las tiendas pagan una membresía (`mensual` o `anual`) para vender. Precios en `configuracion.membresia.precioMensual/precioAnual`; días de gracia en `configuracion.membresia.diasGracia`.

**Dos modos**, elegidos en `configuracion.pagos.modo` (panel admin › Configuración):

| Modo | Flujo |
| --- | --- |
| `links` (manual) | La tienda abre `linkMensual`/`linkAnual` (links del panel de Mercado Pago), paga y pulsa "Ya pagué" → crea una solicitud en `solicitudesPago` (`reportado | atendido | descartado`) que el administrador confirma con "Registrar pago" (`useSolicitudesPago.ts`, `useAdminTiendas.ts`). Es el respaldo si el automático falla |
| `automatico` | La app pide al servidor una preferencia de Checkout Pro, redirige a Mercado Pago y el **webhook** activa la membresía solo |

**Flujo automático paso a paso**

1. `StoreProfile.vue` → `iniciarPagoMembresia()` (`useMercadoPago.ts`) hace `POST {VITE_API_URL}/pagos/membresia/crear { tiendaId, plan, origen }`.
2. `src/services/pagos/router.ts` valida `pagos.modo === 'automatico'` y que haya precio, crea la preferencia con `external_reference = membresia|tiendaId|plan|intentoId`, guarda `pagosMercadoPago/{intentoId}` en estado `pendiente` y devuelve `init_point`.
3. La tienda paga. Mercado Pago regresa a `/store/profile/:id?pago=exito|pendiente|error` (solo aviso visual) y avisa al servidor en `POST /pagos/membresia/webhook`.
4. El webhook valida la firma `x-signature` con `MP_WEBHOOK_SECRET`, consulta `/v1/payments/{id}` y, si está `approved` y el monto alcanza, aplica `cambiosParaPagoAprobado()` (`logicaPago.ts`): registra el pago en `tiendas/{id}/pagosMembresia`, extiende `membresia.vigenteHasta`, pone la tienda en `activa` y marca el intento como `aprobado`. Deja exactamente los mismos datos que un pago manual del admin.
5. `GET /pagos/membresia/estado` dice si el servidor tiene las variables necesarias (`activo`, `faltan`).

Archivos del servidor: `src/services/pagos/{router,logicaPago,mercadoPagoApi,almacen}.ts`. `almacen.ts` escribe en Realtime Database con firebase-admin si hay cuenta de servicio, o por la API REST si no.

**Cómo probar un pago simulado (checklist)**

1. `curl https://mavi-api.onrender.com/pagos/membresia/estado` → debe dar `{"activo":true}` (la primera llamada puede tardar ~1 min).
2. En la base: `configuracion.pagos.modo` = `automatico` y precios > 0. **El monto no puede ser muy bajo:** con precios de $1 el checkout responde "La operación no acepta este medio de pago" porque está por debajo del mínimo de Mercado Pago. Usa precios reales (p. ej. $20–$50 MXN o más).
3. `MP_ACCESS_TOKEN` en Render debe ser el de **pruebas** (`TEST-`). Verificar con `curl -H "Authorization: Bearer $TOKEN" https://api.mercadopago.com/users/me`.
4. En Mercado Pago › Tus integraciones › Webhooks (modo pruebas) debe estar `https://mavi-api.onrender.com/pagos/membresia/webhook` con el evento **Pagos**, y su clave debe coincidir con `MP_WEBHOOK_SECRET`.
5. Entrar a la app publicada con una tienda → perfil → "Ir a pagar" → elegir plan. En el checkout usar un **usuario comprador de prueba** (con token `TEST-` una cuenta real no puede pagar) y tarjeta de prueba, p. ej. Visa `4075 5957 1648 3764`, CVV `123`, titular `APRO` (aprobado) u `OTHE` (rechazado).
6. Resultado esperado: aviso "¡Pago recibido!", la tienda queda `activa` con `membresia.vigenteHasta` extendido y `pagosMercadoPago/{intentoId}.estado === 'aprobado'`.
7. Para depurar: logs del servicio en Render ("Pago de membresía aprobado" / "Webhook ... firma inválida" / "pago no encontrado"). La prueba del simulador de webhooks de MP responde 200 con `ignorado` porque ese pago no existe.

**Salir a producción**: cambiar `MP_ACCESS_TOKEN` por el `APP_USR-...` y `MP_WEBHOOK_SECRET` por la clave del webhook de producción en Render; registrar el webhook de producción con la misma URL; llenar `FIREBASE_SERVICE_ACCOUNT_JSON`.

### Recuperar contraseña (servidor)

El cliente que olvidó su contraseña la recupera **sin que el navegador conozca ni valide el código**. Vive en el servidor Express (`src/services/recuperacion/`):

| Endpoint | Qué hace |
| --- | --- |
| `POST /recuperar-password/solicitar { telefono }` | Busca al cliente por celular; genera un código de 4 dígitos, lo guarda **hasheado** (bcrypt) en memoria del proceso con caducidad (`MINUTOS_VIGENCIA = 10`) y lo envía por correo. Responde `{ ok, email }` con el correo oculto (`b***@gmail.com`). Sin cuenta/correo → 404 |
| `POST /recuperar-password/cambiar { telefono, codigo, nuevaPassword }` | Verifica el código **en el servidor** (caducidad + `MAX_INTENTOS = 5`) y, si es correcto, escribe la nueva contraseña (hash) en `usuarios/{id}/pass` y descarta la solicitud (un solo uso) |

**Envío del correo.** En **local** se manda por el SMTP de Gmail (`SMTP_USER`/`SMTP_PASS`). En **producción (Render)** el SMTP directo a Gmail está bloqueado (da `Connection timeout`), así que el correo se manda por la **API HTTP de Brevo**: si existe `BREVO_API_KEY` se usa Brevo, si no, SMTP. El remitente es `SMTP_USER` y debe estar **verificado en Brevo**. Diagnóstico: `node scripts/probar-correo.mjs [telefono]` (local, SMTP).

El código se guarda en memoria, no en la base: es privado (la base es de lectura abierta) y si el servidor se reinicia, se pide de nuevo. La reglas puras (código, caducidad, intentos, validación) están en `logica.ts` y se prueban solas. `ForgotPassword.vue` solo pide teléfono → código + contraseña nueva; ya no genera ni compara nada.

**Teléfono con guiones.** El campo del teléfono se muestra formateado `375-124-1114` (formato 3-3-4) mientras se escribe; al servidor se le mandan **solo los dígitos** (`soloDigitosTel`). Da igual con guiones o sin ellos: el servidor normaliza con `soloDigitos`.

**En local hacen falta DOS procesos a la vez:** `npm run dev` (la app, puerto 5173) y `npm run server` (el que envía el correo, puerto 3000; configurable con `PORT` en `.env`). El navegador **no** manda correo por sí mismo: le pide al servidor Express que lo haga, por eso ambos deben estar encendidos. `VITE_API_URL` debe apuntar al puerto del servidor. En producción esto no aplica: el servidor vive en Render, siempre encendido. Para diagnosticar el correo sin la app: `node scripts/probar-correo.mjs [telefono]` prueba la conexión, la autenticación con Gmail y el envío, e imprime el error exacto si falla.

#### Configurar el correo en producción con Brevo (checklist)

Render bloquea el SMTP saliente, así que producción manda por la API HTTP de Brevo. Una sola vez:

1. **Crea la cuenta** en [brevo.com](https://www.brevo.com/) (es distinta de folk.app u otras; asegúrate de estar en `app.brevo.com`).
2. **API key HTTP:** en `app.brevo.com/settings/keys/api`, pestaña **"API keys"** (NO la de "SMTP"), genera una que empiece con **`xkeysib-`**. La de SMTP (`xsmtpsib-`) **no sirve** aquí.
3. **Verifica el remitente:** **Senders, Domains & Dedicated IPs → Senders → Add a sender** con el mismo correo que `SMTP_USER` (p. ej. `tu-correo@gmail.com`); abre el correo de confirmación de Brevo y pulsa el enlace hasta que quede con ✓ verde. Sin esto, Brevo acepta la llamada pero **rechaza el envío** ("the sender ... is not valid").
4. **Autoriza las IPs de Render:** si Brevo tiene activada la seguridad de "IPs autorizadas", agrega las **Outbound IP Addresses** del servicio de Render (Render → servicio → Settings → *Outbound IP Addresses*, son fijas) en `app.brevo.com/security/authorised_ips`. Si no, Brevo responde `401 unrecognised IP address`. (Local usa tu propia IP; agrégala igual si quieres probar el camino Brevo en local.)
5. **En Render → Environment:** `BREVO_API_KEY=xkeysib-...` (y `SMTP_USER` con el remitente verificado). En los logs del arranque debe verse `BREVO_API_KEY: Cargada ✅`.
6. **Verifica** en Brevo → **Transactional → Logs**: cada correo muestra su estado real (Delivered / Blocked / Bounce / rechazo por remitente). Ahí se ve el motivo si algo no llega.

---

## 10. Administración

- **Cuentas** (`admins/{id}`: `nombre, telefono, password(hash bcrypt), rol, activo, creadoEn, ultimoAcceso`). Roles: `superadmin` y `admin`. El primer administrador se crea con `node scripts/crear-admin.mjs`; los demás desde `/admin/cuentas`.
- Solo un **superadmin** crea, edita, cambia contraseña y activa/desactiva cuentas; un `admin` solo ve la lista. Reglas en `motivoBloqueoCambio`: nadie se desactiva a sí mismo ni se quita el rol de superadmin, y siempre debe quedar al menos un superadmin activo.
- **Un celular, dos accesos**: si el celular con el que entra un cliente (`/login`) también está en `admins/` y activo, tras validar la contraseña de cliente se pregunta "¿Cómo quieres entrar?" (cliente o administrador), en **cada** inicio de sesión. Como administrador se valida la misma contraseña contra el hash del admin; si es distinta se manda a `/admin/login?tel=…` con el celular prellenado. Hoy solo el celular 3751241114 cumple la condición (cliente "Carlos Gaspar" y superadmin "Administrador").
- Tablero: contadores por estatus, tiendas pendientes de aprobación, por vencer en 7 días, avisos "Ya pagué" por confirmar (con campana en `AdminTopbar`) y última corrida de la revisión de membresías.
- Registrar un pago (manual o automático) siempre deja la tienda `activa`: autoriza pendientes y reactiva bloqueadas o vencidas. La vigencia se cuenta desde hoy, o desde la vigencia actual si aún no venció. Historiales en `tiendas/{id}/historialEstatus` y `tiendas/{id}/pagosMembresia`.
- Para **publicar productos** una tienda necesita membresía vigente; una tienda activa sin membresía sigue vendiendo lo ya publicado pero no publica nuevo (guard en `ProductForm` y en el botón ➕ del perfil).
- **Cerrar el registro de tiendas nuevas** (`configuracion.registro.tiendasAbierto`): interruptor en `/admin/tiendas` (y en `/admin/configuracion`, con mensaje personalizable). Cerrarlo oculta el enlace "¿Tienes una tienda?" del login del cliente, oculta el botón de registro en `/store/login` y bloquea el alta en `/store/register`. **No afecta a los clientes** (siguen comprando) **ni a las tiendas existentes** (siguen operando y sus dueños siguen entrando). Sirve para pausar altas mientras se hace algún ajuste.
- Categorías: al renombrar se propaga a tiendas y artículos; no se elimina una categoría en uso.

---

## 11. Pruebas

```bash
npm test
```

La suite corre sin tocar Firebase real: `tests/mocks/firebaseDb.ts` es un Firebase en memoria (`get`, `set`, `update`, `push`, `query`, `onValue`, `runTransaction`, con `__reset`, `__getAt`, `__getTree`) y Dexie usa `fake-indexeddb`. `tests/setup.ts` mockea `vue-router` (`routerMock`, `routeMock`) y SweetAlert2 (`swalMock`); `tests/helpers.ts` tiene `withSetup` (composables con ciclo de vida) y `flush`.

| Archivo | Cubre |
| --- | --- |
| `pedidos.flujo.spec.ts` | Ciclo de pedidos desde cliente y tienda: creación, stock, cancelaciones, transiciones, pedidos antiguos |
| `pedidos.componentes.spec.ts` | `StorePedidos` y `PedidoDetalle` montados: Atender, enviar, entregar, cancelar, filtros, actualización en vivo |
| `pedidolist.spec.ts` | "Mis pedidos": pestañas, conteos, artículos, filtros |
| `atenderPedido.spec.ts` | Estatus Atendiendo, motivos de cancelación para cliente y tienda, artículos bajo pedido |
| `pedidosSinAtender.spec.ts` | Cancelación automática a las 2 h: tiempo restante, cancelación parcial/total, devolución de stock, expiración al leer |
| `horarioTienda.spec.ts` | Horario: regla pura (días, cierre exclusivo, medianoche, próxima apertura), mapa compartido y candado al guardar |
| `carrito.cliente.spec.ts` | Carrito rápido con límites de stock, tiendas favoritas, contador de `CartButton` |
| `cartview.navegacion.spec.ts` | Carrito agrupado por tienda; el estado enviado a `/checkout` debe ser clonable |
| `nombreTienda.spec.ts` | Renombrar tienda propaga a artículos; catálogo y carrito muestran el nombre vivo |
| `calificaciones.spec.ts` | Promedio, voto por cliente, `StarRating`, portada (`CategoriasScroll`, `TiendasDestacadas`) |
| `compartir.spec.ts` | Compartir tienda y producto: enlaces por destino, menú del sistema (incluido el cierre sin elegir), lista de respaldo y el botón dentro de `ProductDetail` |
| `alertasTienda.spec.ts` | Campana: reglas de stock, pedidos por atender, pausar venta / dar de baja y su efecto en catálogo, carrito y pedido |
| `pullToRefresh.spec.ts` | Gesto de deslizar para actualizar: umbral, scroll, estado refrescando |
| `membresia.spec.ts`, `vencimientos.spec.ts` | Estatus efectivo, vigencias, avisos y bloqueo de venta |
| `solicitudesPago.spec.ts`, `pagoAutomatico.spec.ts` | Modo manual ("Ya pagué") y servidor de pagos (preferencia, firma del webhook, activación) |
| `recuperacion.spec.ts` | Recuperar contraseña en el servidor: código hasheado con caducidad, intentos máximos, cambio de contraseña de un solo uso |
| `admin.login.spec.ts`, `adminCuentas.spec.ts` | Login de admin y guard; gestión de cuentas y elección cliente/administrador en `/login` |
| `banners.spec.ts` | Banners de la portada: regla de vigencia (activo + fechas) y CRUD del admin (crear, actualizar, ocultar, eliminar) |
| `municipios.spec.ts` | Municipios (125, alcance opt-in, sembrar sin duplicar, marcar todos, eliminar, nombre "San Martín de Hidalgo") y colonias por CP / por municipio (parseo y búsqueda tolerante a fallos) |
| `coloniasLocales.spec.ts` | Catálogo de colonias de Jalisco guardado en la app: listas por municipio, C.P. de cada colonia (y cuándo no se puede afirmar) y que no se consulta la API |
| `adminClientes.spec.ts` | Soporte a clientes desde el admin: búsqueda, restablecer contraseña (hash) y editar nombre/correo |
| `admin.tiendas.spec.ts`, `admin.categorias.spec.ts`, `configuracion.spec.ts` | Panel de tiendas (incluido el interruptor de registro de tiendas), categorías y nodo `configuracion` |
| `productForm.spec.ts`, `productCard.spec.ts`, `productosList.spec.ts` | Alta/edición de productos, la tarjeta de la lista del inicio y la lista pública |
| `promociones.spec.ts` | Promociones: vigencia de un mes, pausar y renovar, qué muestra Destacados y en qué orden, el precio con descuento en la tarjeta y en el carrito, y el interruptor del admin |
| `storeEdit.spec.ts`, `envio.spec.ts`, `favoritasSync.spec.ts`, `tiendasFavoritas.spec.ts`, `direcciones.spec.ts`, `sync.spec.ts` | Editar tienda, envío a domicilio, favoritas y su sincronización, libreta de direcciones, respaldo local↔Firebase |

---

## 12. Scripts de mantenimiento

Todos leen `VITE_FIREBASE_DATABASE_URL` del `.env` y usan la API REST de la base (si las reglas exigen auth, `FIREBASE_AUTH_TOKEN`). Los de migración aceptan simulación (sin `--apply`) para ver qué cambiaría.

| Script | Para qué |
| --- | --- |
| `node scripts/crear-admin.mjs --telefono … --nombre … --password … [--rol superadmin]` | Primer administrador |
| `node scripts/sincronizar-nombre-tienda.mjs [--apply]` | Copiar el nombre actual de cada tienda a sus artículos |
| `node scripts/migrar-estado-tiendas.mjs [--apply]` | Dejar explícito `estatus` en tiendas antiguas |
| `node scripts/migrar-categoriaId.mjs [--apply]` | Asignar `categoriaId` a artículos que solo tienen el nombre |
| `node scripts/revisar-membresias.mjs` | Correr a mano la revisión de membresías |
| `node scripts/probar-correo.mjs [telefono]` | Diagnóstico del correo (SMTP de Gmail): conexión, autenticación y envío; si pasas un celular, busca ese usuario y le envía |
| `node scripts/cargar-municipios-jalisco.mjs [--apply]` | Carga los 125 municipios de Jalisco en el nodo `municipios` (idempotente; no duplica; conserva los que ya tienen colonias) |
| `node scripts/generar-colonias-jalisco.mjs [--csv ruta.csv]` | Regenera `src/data/coloniasJalisco.json` (colonias de los 125 municipios de Jalisco con su C.P.) desde el padrón de SEPOMEX. Solo hace falta cuando cambie el padrón o se agregue un ajuste |
| `node scripts/establecer-password.mjs --password … ( --telefono … | --todos ) [--apply]` | Fijar una contraseña (hash bcrypt) a un cliente/admin por celular, o a todos |

---

## 13. Pendientes conocidos

- Reglas de seguridad de Firebase: la base no tiene reglas versionadas en el repo. Agregar reglas por nodo y `".indexOn": ["id_usuario"]` en `pedidos`.
- `FIREBASE_SERVICE_ACCOUNT_JSON` sigue vacío en Render: el servidor escribe en la base por la API REST abierta. Llenarlo antes de producción.
- Las credenciales de Mercado Pago en Render son de prueba (`TEST-`).
- `FIREBASE_STORAGE_BASE_URL` en `src/constants/firebase_util.ts` debe apuntar a la URL real de imágenes.
- Artículos antiguos no tienen `categoriaId`; la app compara por nombre como respaldo. Conviene migrarlos.
- Recuperar contraseña existe solo para clientes (no para tiendas ni admins). El flujo ya es server-side (`src/services/recuperacion/`); requiere `SMTP_USER`/`SMTP_PASS` en el servidor.
- El repositorio tiene `package-lock.json` y `yarn.lock`; usar solo uno.
- No se ha hecho una revisión visual pantalla por pantalla en modo oscuro; si algún texto queda sin contraste, corregirlo con los tokens.
- El repositorio es público y en algún momento `.env` estuvo versionado: conviene rotar la contraseña de aplicación de Gmail y regenerar el token TEST de Mercado Pago. Existe un nodo `Mpago` en la base con un token viejo que conviene borrar.
- **Rotar credenciales que estuvieron a punto de subirse** (GitHub Push Protection las frenó): la API key de Brevo y la contraseña de aplicación de Gmail. Regenerarlas y dejarlas solo en el `.env` local y en Render. `.gitignore` ya cubre `.env`, `.env.*` y `*.env`, pero conviene no dejar copias de secretos en la carpeta del repo.
- `functions/package.json` tiene la dependencia `mercadopago` sin uso.

---

## 14. Bitácora de decisiones

Decisiones de producto y técnicas tomadas durante el desarrollo, con su razón, para no volver a discutirlas.

| Fecha | Decisión | Por qué |
| --- | --- | --- |
| 2026-09 | El campo de control de tienda se llama `estatus` | `estado` ya era el estado geográfico |
| 2026-09 | Login de admin propio (celular + hash bcrypt), sin Firebase Auth | Mismo esquema que clientes y tiendas |
| 2026-09-06 | Tienda cerrada: se puede guardar en carrito, no comprar | El cliente no pierde su selección; la tienda no recibe pedidos fuera de horario |
| 2026-09-06 | Cancelación automática a las 2 h solo para pedidos con `fecha_creacion` ISO | La fecha en texto de pedidos antiguos depende del idioma; no es confiable para cancelar solo |
| 2026-09-06 | Nuevo estatus `Atendiendo` en vez de tratar "confirmar" como `Enviado` | La tienda necesita confirmar pedidos que tardan (bajo pedido) sin que se cancelen ni parezcan enviados |
| 2026-09-06 | Motivo de cancelación obligatorio para la tienda | El cliente veía "cancelado" sin explicación |
| 2026-09-06 | Los pedidos conservan el nombre histórico de la tienda; catálogo y carrito muestran el vivo | Un pedido es un registro; el catálogo debe reflejar el presente |
| 2026-09-06 | Tema claro/oscuro con tokens, no forzar claro | El usuario pidió adaptarse al sistema; el bug era texto blanco heredado sobre tarjetas blancas |
| 2026-09-06 | Pull to refresh remonta la vista (`key`) en vez de `location.reload()` | Mantiene sesión y carrito, es instantáneo y cubre todas las pantallas |
| 2026-09-19 | El gesto de deslizar para actualizar solo arranca desde la cabecera (`SELECTOR_CABECERA`) | Escuchando en toda la página, el `preventDefault` de `onMove` entorpecía el desplazamiento normal en todas las pantallas. Desde la cabecera el gesto es igual de alcanzable y el contenido se desplaza libre |
| 2026-09-19 | La flecha de regresar del formulario de artículo pide confirmación si hay captura sin guardar | Hacía `$router.back()` directo: un toque en el paso 3, con todo lleno, tiraba el trabajo sin aviso. Se compara contra un retrato tomado al abrir, así en edición lo ya publicado no cuenta como cambio |
| 2026-09-19 | Perfil de tienda y detalle de producto regresan con `volverOInicio`, no con `router.back()` | Son las dos pantallas que se comparten por enlace. Quien lo abre entra sin historial propio, así que `back()` no llevaba a ningún lado y dejaba a la persona atrapada. Se mira `history.state.back` (lo llena Vue Router) y, si no hay, se manda a la portada con `replace` |
| 2026-09-19 | El carrito se puede llenar sin sesión y se adopta al entrar (`ID_INVITADO`, `idCarritoActual()`) | Pedir cuenta antes de dejar elegir espanta al cliente nuevo. El carrito vive en el dispositivo de todas formas, así que basta con marcar de quién es y cambiarle el dueño al iniciar sesión. La sesión se pide al pagar, que es cuando el pedido necesita un cliente |
| 2026-09-19 | La adopción corre después de `bajar(uid)`, no antes | `bajar` reemplaza lo local del usuario con la copia remota; adoptando primero, lo del invitado se borraba antes de llegar a ser suyo |
| 2026-09-19 | El total del detalle del pedido es "por llegar" mientras esté abierto y "entregado" al cerrarse, no `total_compra` | `total_compra` es una foto del día que se pidió: con una tienda cancelada o ya entregada, cobraba de más. El cliente quiere saber cuánto le falta recibir y, al final, por cuánto fue realmente el pedido |
| 2026-09-19 | El cliente solo cancela en los primeros 5 minutos; después, hablando con la tienda | Pasados unos minutos la tienda ya pudo comprar insumos o empezar a cocinar: cancelar con un botón deja de ser gratis para ella. La leyenda se muestra al confirmar la compra, en "Mis pedidos" y en el detalle |
| 2026-09-19 | El límite para que la tienda atienda bajó de 2 h a 40 min | Dos horas era demasiado para comida: el cliente se quedaba esperando sin respuesta. A los 40 min el sistema cancela y le devuelve el dinero de su tiempo |
| 2026-09-06 | Calificaciones: un voto por cliente, promedio calculado al leer | Evita acumulados desincronizados; el nodo completo es pequeño |
| 2026-09-06 | Calificar tiendas solo desde su perfil; portada y lista muestran estrellas de lectura | El usuario quería ver la nota en todas partes pero votar solo con contexto |
| 2026-09-06 | Portada: tiendas en carrusel horizontal (máx. 10) con `TiendaCard`; lista completa en `/tiendas` con el mismo diseño | Una sola tarjeta compartida evita dos diseños divergentes |
| 2026-09-06 | Panel de la campana teleportado a `<body>` | El banner del perfil tiene `overflow: hidden` y lo recortaba |
| 2026-09-06 | Pausar venta y dar de baja como estados del artículo, sin borrar | La tienda resurte o retira sin perder el producto ni su historial |
| 2026-09-06 | `PageHeader` sticky por defecto + `TopBarFija` en cabeceras grandes | Título y regreso visibles en todas las pantallas sin rehacer las portadas |
| 2026-09-06 | Elección cliente/administrador basada en datos (celular presente en `admins/`), no en un número fijo | Funciona para cualquier admin que también sea cliente |
| 2026-09-06 | Gestión de cuentas solo para `superadmin`, con salvaguardas | Evitar quedarse sin acceso al panel |
| 2026-09-16 | Recuperar contraseña con el código generado y verificado en el servidor | En el navegador el código era decorativo: se generaba y comparaba en el cliente, así que no protegía nada |
| 2026-09-16 | El código se guarda en memoria del servidor, no en la base | La base es de lectura abierta; en memoria no se expone. Si el servidor se reinicia, se pide de nuevo |
| 2026-09-16 | El teléfono del recuperar contraseña se muestra con guiones, se envía solo con dígitos | Más legible al escribir; el servidor normaliza igual |
| 2026-09-16 | La preferencia de pago ya no fija `payer.email` con el correo de la tienda | Anclaba el Checkout Pro al modo "Sin cuenta" y rechazaba las tarjetas de prueba ("La operación no acepta este medio de pago"); el pagador se identifica en el checkout |
| 2026-09-16 | Los precios de membresía deben superar el mínimo de Mercado Pago | Con $1 el checkout rechaza el medio de pago ("La operación no acepta este medio de pago") por monto bajo; usar precios reales |
| 2026-09-16 | Cerrar el registro de tiendas se controla también desde `/admin/tiendas` y oculta el "¿Tienes una tienda?" del cliente | Pausar altas nuevas sin frenar a clientes ni a tiendas existentes; el enlace del cliente no respetaba el flag |
| 2026-09-16 | El panel "Pagos por confirmar" del admin se teleporta a `<body>` (centrado en móvil, desplegable en escritorio) | Como desplegable quedaba recortado/estrecho en móvil; mismo patrón que la campana de las tiendas |
| 2026-09-16 | `auto_return` solo se envía cuando `back_urls.success` es https | Mercado Pago rechaza la preferencia con URL de retorno en localhost ("auto_return invalid. back_url.success must be defined"); así se puede probar el pago en local |
| 2026-09-16 | El correo se envía por API HTTP de Brevo en producción (SMTP solo en local) | Render bloquea el SMTP saliente a Gmail ("Connection timeout"); la API de Brevo viaja por https y sí sale |
| 2026-09-16 | En Brevo hay que verificar el remitente y autorizar las IPs de salida de Render | Brevo acepta la llamada pero rechaza el envío si el remitente no está verificado, y da 401 si la IP no está autorizada |
| 2026-09-16 | Registro de tienda: estado fijo "Jalisco", campo "País: México" no editable, y los 125 municipios de Jalisco | Por ahora todas las tiendas son de Jalisco; los municipios salen del nodo `municipios` (se cargan con el script). La colonia es lista si el municipio tiene colonias cargadas, o texto libre si no |
| 2026-09-16 | Banners de la portada administrables (`banners/`), con imagen, título, subtítulo, enlace, vigencia, activo y orden | Un carrusel arriba de "Explorar" que el admin controla sin tocar código; el enlace hace clickeable el banner y la vigencia permite promos por fechas |
| 2026-09-16 | Municipios con `alcance` (check en /admin/municipios); registro y edición de tienda solo muestran los que tienen alcance | El admin controla la cobertura sin tocar código; `alcance` ausente = disponible, para no romper lo existente |
| 2026-09-19 | San Martín de Hidalgo tiene su lista de localidades guardada en la app (`coloniasLocales.ts`) | SEPOMEX no devuelve nada para ese municipio, ni por nombre ni por C.P. Es una tabla por municipio, no un caso especial: agregar otro es una entrada más. Como la lista se hizo a mano y puede tener huecos, ahí se ofrece como sugerencia y se sigue aceptando texto libre; con las listas de la API, que son el padrón, la validación sigue siendo estricta |
| 2026-09-19 | `api-sepomex.hckdrk.mx` se encontró caída por completo (HTTP 000) | Es la segunda API de colonias que se cae (antes Icalia). Mientras esté así, ningún municipio carga colonias y todos dependen del texto libre. Conviene dejar de depender de una API gratuita para esto |
| 2026-09-20 | Las promociones son un descuento sobre un artículo existente, no un producto aparte | Un nodo `promociones` propio habría obligado a duplicar carrito, pedidos y calificaciones para que se pudieran comprar. Apuntando al `articuloId` solo cambia el precio mientras está vigente. Al caducar el artículo se sigue vendiendo a su precio normal: dejar de vender sin avisar sería peor que cobrar de más |
| 2026-09-20 | Nuevo par de tokens `--brand-blue-soft` / `--brand-blue-soft-hover`, y con ellos los recuadros azules del perfil de tienda | Métodos de pago, horarios, zonas de entrega y avisos tenían el fondo azul clarito fijo y el texto en `--brand-blue-text`, que en oscuro se aclara: azul claro sobre azul claro. Como el fondo y ese texto solo funcionan juntos, el fondo ahora también es token y cambia con el tema. Sirve para los mismos recuadros en el resto de la app |
| 2026-09-20 | Al **editar** un artículo aparece "Guardar" en los pasos 1 y 2, además de "Siguiente" | Para corregir un precio o cambiar la foto no tenía caso recorrer los tres pasos. Guarda el artículo completo y valida lo mismo que el botón final: si falta algo de otro paso, avisa y lleva a ese paso sin guardar. En el alta no aparece, porque todavía no hay artículo que actualizar |
| 2026-09-20 | El menú lateral del perfil de tienda también sigue el tema (botón ☰, círculos de acciones y fondo de la pantalla) | Mismo problema que el del inicio: el ☰ era azul marino fijo y en oscuro se perdía contra el fondo (casi el mismo color), y los círculos eran gris claro fijo. En oscuro el ☰ pasa al azul claro. Se quitó una regla muerta (`.menu-item:nth-child(2)`, que nunca aplicaba porque el botón es el primer hijo de su contenedor) |
| 2026-09-20 | El menú lateral del inicio sigue el tema: blanco hueso en claro, superficie del tema en oscuro | Su fondo estaba fijo en `#f5f1eb` mientras el texto usaba `var(--text)`; en modo oscuro quedaban letras casi blancas sobre fondo casi blanco. De paso, el azul del hover se aclara en oscuro (el azul marino de marca se perdía contra la superficie) y se quitó un bloque de estilos del menú que estaba repetido tal cual |
| 2026-09-20 | En teléfono el inicio muestra **dos tarjetas por renglón** (la misma `ProductCard` de escritorio). Se eliminaron `ProductListItem.vue` y `useIsMobile`, que solo servían para alternar entre los dos diseños | Como fila, la foto quedaba demasiado chica para antojar, y sostener dos diseños de lo mismo costaba el doble. Con la tarjeta, el teléfono gana foto grande, calificación, etiqueta de estado y carrito sin entrar al detalle. Los botones de "Agregar" se alinean entre tarjetas del mismo renglón, aunque el nombre ocupe uno o dos renglones |
| 2026-09-20 | Las colonias de **todo Jalisco** viven en la app (`src/data/coloniasJalisco.json`: 125 municipios, 5,788 colonias con su C.P.) | Las dos APIs que se usaron se cayeron, y con ellas se quedaba sin lista todo el estado. El padrón de SEPOMEX cambia poco, así que guardarlo sale más barato que depender de un servicio gratuito. Se genera con `scripts/generar-colonias-jalisco.mjs` (ahí quedan escritos los ajustes hechos a mano) y se carga aparte, solo cuando hace falta: 164 KB, 47 KB comprimido |
| 2026-09-20 | Al elegir (o escribir completa) la colonia, el C.P. se pone solo en el registro y en la edición de tienda, en cualquier municipio | Va en dirección colonia → C.P., la contraria a `AUTOCOMPLETAR_POR_CP`, que sigue apagado: ese depende de la API caída y este sale del catálogo. Si de esa colonia no se puede afirmar el C.P. —no está en el catálogo, o el padrón le da varios, como "San Antonio" en Guadalajara— no se toca lo que la tienda escribió; el campo se corrige a mano siempre |
| 2026-09-20 | La lista del catálogo es sugerencia, no padrón cerrado: solo se exige elegir de la lista cuando la curó el admin o vino de la API | El padrón de SEPOMEX tiene huecos (a San Martín le faltaba La Loma, que se agregó a mano), así que exigirlo dejaría fuera a colonias que sí existen |
| 2026-09-16 | Colonias por código postal (API gratuita en vivo), con degradado a captura manual | Cargar todas las colonias de Jalisco es inviable/pesado; por CP es preciso y ligero. Si la API falla, el formulario sigue con texto libre |
| 2026-09-16 | Al elegir municipio también se listan sus colonias por API (por municipio), además del CP | El usuario quería ver la lista del municipio sin escribir CP; mejor esfuerzo y con degradado a texto libre |
| 2026-09-16 | Editar tienda usa el mismo selector de dirección que el registro (municipio, colonia, estado fijo Jalisco, país México) | Consistencia entre alta y edición |
| 2026-09-16 | Alcance de municipios es opt-in (solo `alcance === true`), con botones marcar/desmarcar todos | El admin decide activamente dónde hay cobertura; por defecto nada seleccionado |
| 2026-09-16 | Encabezado "Explorar" con enlace "Ver más productos" (→ /productos), como el de Tiendas | Consistencia visual entre secciones de la portada |
| 2026-09-16 | El admin puede dar soporte a clientes desde /admin/cuentas (restablecer contraseña, editar datos) | Resolver problemas de acceso de clientes sin tocar la base a mano |
| 2026-09-16 | API de colonias cambiada de Icalia Labs a `api-sepomex.hckdrk.mx` | El dominio de Icalia dejó de resolver (DNS caído); ambas consultas (por CP y por municipio) dependían de él |
| 2026-09-16 | El nombre oficial usado es "San Martín de Hidalgo" (con "de"); botón para eliminar municipios en /admin/municipios | La lista sembraba "San Martín Hidalgo" y duplicaba la entrada original con colonias; eliminar permite limpiar duplicados/errores |
| 2026-09-16 | `.gitignore` refuerza el ignorado de secretos: `.env`, `.env.*` y `*.env` | Se habían perdido las líneas de `.env` y una copia (` - copia.env`) casi se sube; GitHub Push Protection lo frenó |
| 2026-09-16 | Compartir con `navigator.share` y lista propia solo de respaldo | La hoja del sistema ya trae WhatsApp y todo lo instalado; mantener una lista fija se desactualiza y se ve ajena al teléfono |
| 2026-09-16 | El enlace a compartir se arma con la ruta, no con `location.href` | Evita compartir `?pago=exito` u otra query del momento |
| 2026-09-16 | El botón de compartir también lo ve la dueña o dueño | Es quien más difunde su propia tienda |
| 2026-09-16 | Compartir vive en la tarjeta del perfil y como círculo flotante en el producto | En el perfil compite con la campana y el corazón del banner; en el producto la columna derecha ya es la de acciones |
| 2026-09-16 | `BotonCompartir` con un solo nodo raíz, sin `inheritAttrs: false` | Con dos raíces (botón + Teleport) el componente no hereda el `data-v-` del padre y sus estilos scoped no aplican, sin error ni aviso |
| 2026-09-16 | El mensaje al compartir un producto no incluye el precio | Cada variante tiene el suyo y cambia; el texto quedaría contradiciendo la pantalla que se abre |
| 2026-10-03 | El botón de perfil de la portada muestra el logo (`LogoCrustore`) en vez del ícono genérico de usuario; se borró `src/assets/images/user.png` | Refuerza la marca en el lugar más visto; el SVG sigue la paleta activa y se lee sobre el botón oscuro, cosa que el PNG con su fondo claro no hacía |
| 2026-10-03 | Horario con casillas "lunes a viernes igual" y "sábado y domingo igual", tomando el lunes como referencia | La mayoría de las tiendas abre igual entre semana; capturar siete filas era lento. Se guarda igual (un registro por día) para no tocar la lógica de tienda abierta/cerrada |
| 2026-10-03 | Hasta 3 tiendas por celular, con la misma contraseña, sin migrar datos | Muchos dueños tienen más de un negocio. Compartir contraseña hace del celular una cuenta sin crear un nodo nuevo; pedirla al registrar evita que alguien agregue tiendas al número de otra persona |

## CG-Rat Promo Studio (`/studio`)

Herramienta gratuita y local para crear publicidad de productos (flyers, banners, publicaciones y estados). Se abre desde el menú de la tienda (**Estudio de diseño**) o directo en `/studio`. **No usa APIs de IA ni servicios de pago, y las fotos nunca salen del equipo**: todo se procesa en el navegador y los diseños se guardan en IndexedDB (`cgrat-studio`); la foto original se guarda aparte y nunca se modifica.

- **Flujo:** foto (arrastrar o elegir, girar sobre una copia) → datos del producto → estilo y formato → **Generar diseño** (3 propuestas; "Generar otras propuestas" da otras 3) → editor.
- **Motor de diseño** (`src/modules/studio/motor/`, reglas puras y probadas): 8 estilos, 6 layouts (`hero-product`, `price-focus`, `editorial`, `playful`, `minimal`, `catalog`) y varias paletas por estilo. Cada layout reparte el lienzo en zonas que no se tocan y ajusta el tamaño del texto para que quepa; `verificar()` comprueba (en `tests/studio-motor.spec.ts`, para todas las combinaciones de estilo × layout × formato × datos × foto) que nada se salga ni se encime. Las propuestas salen de combinaciones controladas con semilla (repetibles), no de azar suelto.
- **Editor** (`escena.ts`, Fabric.js 7): selección, mover, escalar, rotar, duplicar, eliminar, bloquear, ocultar, alinear y distribuir, orden de capas, panel de capas y de propiedades (posición, tamaño, color, contorno, sombra, tipografía…), deshacer/rehacer (60 pasos), zoom, vista previa y exportación PNG/JPG a 1× o 2×. Guardado automático (900 ms después del último cambio).
- **Plantillas profesionales** (estilos *Cartel gastronómico*, *Cartel urbano* y *Bloque de color*; layouts `cartel`, `bloques` y `arco`): título en dos niveles con la última palabra enorme, texto superior ("HOY JUEVES"), foto recortada en círculo o arco, precio grande y pedido con teléfono; fondos de tablero o rayas. Campos nuevos: texto superior, llamada a la acción y teléfono. Mejor aún con la foto sin fondo (recorte pendiente).
- **Giros:** *Calzado* (letras enormes y color fuerte; las medidas se llaman "Tallas"), *Ropa y moda* (editorial y elegante; "Tallas") y *Maquillaje y belleza* (rosas, dorados y brillo; "Contenido" y "Tono"), cada uno con dos paletas.
- **Recursos gráficos** (`motor/decor.ts`): confeti, estrellas, burbujas, destellos, rayos, franjas, colinas, sol, tablones, papel picado, puntos, marco, brillo, círculos, líneas y esquinas, todos generados con formas (nada se descarga). Tipografías: las del sistema (funciona sin internet).
- **Pendiente (siguiente fase):** recorte de fondo local (modelo ONNX, descarga opcional y avisando el tamaño), OCR local para autollenar los datos, recorte manual de la foto y plantillas guardables.

## Términos, privacidad y avisos de protección

- **Páginas públicas:** `public/terminos.html` (Términos y condiciones) y `public/privacidad.html`; se enlazan entre sí, desde el inicio de sesión, el registro de clientes, el de tiendas y el checkout.
- **Un solo lugar para los textos:** `src/legal/avisos.ts` (versión `VERSION_TERMINOS`, avisos del pedido, de la entrega y de las tiendas). Si se cambian los Términos, hay que subir la versión y la fecha (hay una prueba que comprueba que la página y la app coinciden). El plazo de cancelación que dicen los Términos también se comprueba contra el de la app.
- **Aceptación guardada:** el cliente (`versionTerminos`, `aceptoTerminosEn` en su usuario), la tienda (en su registro, ahora obligatoria) y cada pedido (`pedidos/{id}/terminos`) guardan qué versión se aceptó y cuándo.
- **Checkout:** el paso de pago y el resumen muestran el aviso de protección (trato directo con la tienda, Crustore no cobra ni pide dinero/claves, no es responsable) y **no se puede confirmar sin aceptar** los Términos. El detalle del pedido muestra el aviso "Al recibir tu pedido".
- **Importante:** los textos describen cómo funciona hoy (pago directo a la tienda en efectivo o transferencia). Si algún día se cobra dentro de la plataforma, hay que cambiar `avisos.ts` y `terminos.html`. Son textos generales: conviene que los revise una persona abogada.

## Artículos bajo pedido: aviso al cliente y WhatsApp de la tienda

- **Al cliente** (`src/constants/bajoPedido.ts`, un solo texto para todas las pantallas): en el detalle del artículo, el carrito, el resumen del checkout, el aviso al confirmar, la lista de pedidos y el **detalle del pedido** se le dice que *la tienda se pondrá en contacto con él* y que puede *revisar el estatus en Mis pedidos › Detalle del pedido*. Solo aparece si el pedido tiene artículos bajo pedido.
- **A la tienda** (`StorePedidos.vue`, `src/utils/whatsappCliente.ts`): botón **💬 Mandar WhatsApp** que abre el chat con el cliente (`wa.me`, México 52 + 10 dígitos) con un mensaje ya escrito (saluda con su nombre, dice de qué tienda y pedido, y menciona los artículos bajo pedido). Aparece en la tarjeta del pedido cuando incluye artículos bajo pedido, y siempre al abrir el pedido y en la ficha del cliente. Si el cliente no tiene un celular válido, se avisa. No se envía nada hasta que la tienda toca "enviar" en WhatsApp.

## Formulario de artículos: variantes opcionales, vista previa y recorte de fotos

- **Variantes opcionales** (paso 3): un interruptor "Crear variantes de este producto" (apagado por defecto) con la leyenda de que se crearán más artículos sobre la misma línea. Apagado, solo se piden SKU y existencias y el artículo se guarda con una variante base de datos **genéricos** (color Gris, tamaño y material "Otro", detalle "Producto Base") para que entre en los filtros; encendido, se muestra el editor de variantes de siempre. Al editar un artículo con variantes extra arranca encendido; apagarlo con variantes agregadas pide confirmar y las descarta.
- **Vista previa flotante** (`VistaPreviaArticulo.vue`): botón "👁️ Vista previa" en todos los pasos que abre el detalle como lo ve un cliente (foto, precio, tienda, título, opciones, disponibilidad o bajo pedido, características y descripción) con lo capturado hasta ese momento; "Agregar al carrito" va desactivado.
- **Recorte y ajuste de fotos** (`RecortadorImagen.vue`, lógica en `src/utils/recorte.ts`): al elegir la foto del producto o la de una variante se abre un editor para encuadrar (arrastrar y acercar), elegir la proporción (1:1, 4:3, 3:4, 16:9), girar 90° y ajustar brillo, contraste y color; "Usar sin recortar" la deja tal cual. Todo ocurre en el teléfono, sin librerías; la foto final sale como JPG de máximo 1600 px. El botón "✂️ Recortar / ajustar foto" permite volver a recortarla.

## Móvil: deslizar para actualizar y pantalla fija

- **Deslizar hacia abajo desde la cabecera = F5** (`PullToRefresh.vue`): en cualquier pantalla del teléfono (cliente, tienda y administrador), al jalar hacia abajo **empezando en la cabecera** y soltar pasado el umbral, la página se recarga (la sesión y el carrito están en el navegador y no se pierden). En el resto de la pantalla, deslizar solo desplaza el contenido: nunca recarga por accidente. En una pantalla cuya cabecera no está en `SELECTOR_CABECERA`, cuenta la franja de arriba (120 px) mientras el contenido esté arriba (el que hace scroll es el `<body>`). No empieza en campos de texto (la caja de búsqueda dentro de una cabecera sí, si no está enfocada), diálogos, el editor de fotos ni lienzos, y un arrastre horizontal lo cancela. En pantallas con un formulario a medias (`data-sin-recarga`: artículo, registro de cliente y de tienda, checkout y el Estudio) solo se puede desde su cabecera y **la app pide confirmar** antes de recargar.
- **Sin zoom, fija al teléfono:** `index.html` usa `maximum-scale=1, user-scalable=no`; el CSS global pone `touch-action: pan-x pan-y` y letra mínima de 16 px en campos táctiles (si no, el iPhone hace zoom al enfocarlos); `src/utils/sinZoom.ts` cancela el pellizco en Safari (que ignora el meta). Las pantallas usan `100dvh` además de `100vh`. Se revisó que ninguna pantalla se desborde a 360 px y 320 px de ancho.
- Nota de accesibilidad: sin zoom, quien necesita letra grande depende del tamaño de letra del sistema.

## Que la app instalada traiga siempre lo último publicado

Firebase Hosting guarda por defecto todo una hora (`max-age=3600`, incluido `index.html`), y el iPhone en modo "app" (icono en la pantalla de inicio) lo respeta aun al recargar. Por eso `firebase.json` marca todo como `no-cache` (se revalida en cada apertura) y solo `/assets/**` (archivos con hash en el nombre) como `immutable` por un año. Además cada compilación publica `/version.json` (`vite.config.js`): la app (`src/utils/actualizacion.ts`) lo compara con su propia versión al abrirse, al volver a primer plano y al reconectarse; si hay una nueva, se recarga sola, o avisa con un botón si hay un formulario a medias (`data-sin-recarga`). El gesto de deslizar hacia abajo vuelve a pedir el HTML sin caché y luego recarga.

**Primera vez:** la app que ya estaba instalada trae el código anterior y puede tardar hasta una hora en recibir esta versión (o hasta cerrarla por completo y abrirla de nuevo). Para forzarlo: quitar el icono y volver a agregarlo, o Ajustes › Safari › Avanzado › Datos de sitios web › borrar el de Crustore.

**Carga al actualizar:** al soltar el gesto de deslizar, el logo de carga (`CargandoCrustore`) cubre la pantalla de inmediato (`mostrarCargaYa` en `services/carga.ts`) y sigue visible al arrancar tras la recarga hasta que la primera pantalla está lista; antes de que cargue el JavaScript, `index.html` muestra su propia pantalla de carga dentro de `#app`. En el perfil del cliente, el menú de la tienda y el tablero del admin aparece "Versión xxxxxxx" (la del commit publicado) para comprobar qué versión corre cada teléfono.

## Limpiar datos de prueba (Admin): vaciar los artículos de una tienda o de todas

- **Una tienda:** Admin › Tiendas › Detalle › "Artículos de la tienda" muestra cuántos tiene y el botón "Vaciar artículos de esta tienda" (hay que escribir `VACIAR`).
- **Todas:** al final de Admin › Tiendas, "Vaciar artículos de todas las tiendas" (hay que escribir `VACIAR TODO`).
- **Qué borra** (`src/composables/vaciarArticulos.ts`): los artículos, sus promociones con descuento y sus fotos (el servidor solo borra las que nada más usa). **No toca** la tienda ni su perfil, los pedidos ya hechos (guardan su propia copia del nombre, precio y foto) ni los carritos y favoritos que cada cliente guarda en su teléfono (un artículo borrado que siga en un carrito se rechaza al confirmar el pedido).
- **Seguridad:** borra solo lo que se mostró en el aviso (si alguien publica algo mientras tanto, no se pierde), y deja un registro en `auditoria/` con quién, cuándo y cuántos.

## Sorteo patrocinado por tiendas

Todos los clientes registrados participan en el **mismo sorteo**. Cada tienda patrocinadora recibe un código; el cliente lo escribe en su perfil (sección «Sorteos») y así se sabe qué tienda lo trajo. Una participación por cliente y sorteo.

- Admin › **Sorteos** (`/admin/sorteos`): crear el sorteo (nombre, premio, fechas, activo), crear códigos por tienda (generados o propios, con límite de usos opcional), ver cuántos participantes trajo cada tienda y **sortear** (al azar, con `crypto`, sin repetir ganador; cierra la participación).
- Cliente (perfil): carrusel con los **logos de las tiendas patrocinadoras**, campo del código y estado ("Ya estás participando"). El ganador se muestra con nombre recortado ("María G.").
- **Pantalla principal:** el sorteo sale en el carrusel de banners (primero), con su imagen (opcional, se sube en Admin › Sorteos) y los **logos de las tiendas participantes abajo**. Al tocarlo se abre un **diálogo para escribir el código**.
- **Tiendas participantes:** su perfil muestra un **botón flotante 🎁 Sorteo** que abre el mismo diálogo (solo mientras el sorteo está abierto o por empezar y la tienda tenga un código activo).
- **Ganador:** se muestra con el efecto *Text Scramble* (símbolos al azar que se acomodan hasta formar el nombre; `src/utils/textScramble.ts` y `TextoDescifrado.vue`; respeta «reducir movimiento»).
- Datos: `sorteos/{id}` (con `codigos/` y `ganadores/`) y `sorteoParticipantes/{id}/{clienteId}` (aparte, para no cargar a todos los clientes). Lógica en `src/composables/useSorteos.ts`.

## Servicios profesionales (citas y cotizaciones)

Una tienda elige al registrarse qué ofrece: **Productos**, **Servicios** o **Mixto**. Los servicios no son artículos: tienen su propio modelo, su agenda anti reservas dobles y su flujo de citas y cotizaciones (sin carrito). Arquitectura, modelo de datos, reglas de la base y avance por módulos en [`docs/servicios.md`](docs/servicios.md). Código en `src/modules/servicios/`.
