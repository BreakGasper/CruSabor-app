import type { RouteLocationNormalized, Router } from 'vue-router';
import { leerSesionTienda } from '@/composables/cuentaTienda';

/**
 * «Atrás» en el teléfono (el gesto de deslizar desde el borde izquierdo en iPhone o el botón de Android) no debe sacar a la
 * tienda con sesión de su pantalla principal.
 *
 * El guard de rutas (`atrasBloqueado`) solo detiene regresos DENTRO de la app. Si el perfil es la primera pantalla de la
 * pestaña, «Atrás» sale de la app por completo (a otra página o al navegador), y ahí ningún guard llega. Por eso, estando en
 * su perfil se deja una entrada de historial de más (una «trampa»): el primer «Atrás» solo cae sobre esa copia del mismo perfil
 * y se vuelve a poner la trampa, así que la persona se queda donde está.
 */
type Ruta = Pick<RouteLocationNormalized, 'path' | 'params'>;

/** Perfil propio de una tienda con la sesión abierta (no el perfil de otra tienda que se esté visitando) */
export function esPerfilPropioConSesion(ruta: Ruta): boolean {
  if (!ruta.path.startsWith('/store/profile')) return false;
  const sesion = leerSesionTienda();
  if (!sesion) return false;
  const id = ruta.params?.id;
  return !id || id === sesion.id;
}

const MARCA = 'trampaAtras';

/** Ruta mínima a partir de la URL actual (en el instante del «Atrás» el router aún no actualiza la suya) */
function rutaDeUrl(pathname: string): Ruta {
  const trozos = pathname.split('/').filter(Boolean); // ['store','profile', id?]
  return { path: pathname, params: { id: trozos[2] } } as unknown as Ruta;
}

function ponerTrampa(win: Window) {
  const estado = win.history.state;
  if (estado && estado[MARCA]) return; // ya hay una
  win.history.pushState({ ...(estado || {}), [MARCA]: true }, '', win.location.href);
}

const oyentes = new Set<() => void>();
/** Avisa cuando la persona intentó regresar («Atrás») estando en su perfil de tienda; devuelve cómo dejar de avisar */
export function registrarAlAtras(fn: () => void): () => void {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

export function instalarTrampaAtras(router: Pick<Router, 'afterEach' | 'currentRoute'>, win: Window = window): () => void {
  router.afterEach((to) => {
    if (esPerfilPropioConSesion(to)) ponerTrampa(win);
  });
  // Tras un «Atrás»: quien escucha (el aviso de cerrar sesión) se entera AL INSTANTE; la trampa se repone un momento después,
  // cuando el router ya terminó su propio manejo de ese «Atrás».
  //
  // IMPORTANTE: solo cuenta como «quiso salir del perfil» si el «Atrás» cayó en la entrada ORIGINAL del perfil (sin marca de
  // trampa), es decir, venía de la trampa que está encima. Si cae en la trampa (marcada), la persona venía de otra pantalla
  // (detalle de un artículo o de una foto, pedidos…) y solo está regresando a su perfil: ahí no se pregunta nada.
  const alRegresar = (e: Event) => {
    const aterrizoEnTrampa = !!(e as PopStateEvent).state?.[MARCA];
    if (!aterrizoEnTrampa && esPerfilPropioConSesion(rutaDeUrl(win.location.pathname))) oyentes.forEach((fn) => fn());
    setTimeout(() => {
      if (esPerfilPropioConSesion(router.currentRoute.value)) ponerTrampa(win);
    }, 0);
  };
  win.addEventListener('popstate', alRegresar);
  return () => win.removeEventListener('popstate', alRegresar);
}
