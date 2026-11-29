import { onBeforeUnmount, onMounted, watch } from 'vue';
import { borrarBorrador, guardarBorrador, leerBorrador } from '@/utils/borrador';

export interface OpcionesBorrador<T> {
  /** Identifica el formulario (por ejemplo `articulo-nuevo:T1`) */
  clave: string;
  /** Lo que se guarda: SOLO datos simples (sin File ni contraseñas) */
  leer: () => T;
  /** Fotos elegidas que aún son archivos locales: { nombreDelCampo: File } */
  archivos?: () => Record<string, File | null | undefined>;
  /** ¿Ya hay algo capturado? Un formulario intacto no deja borrador. */
  hayCambios?: () => boolean;
  /** Vuelve a poner lo guardado en el formulario */
  restaurar: (datos: T, archivos: Record<string, File>) => void | Promise<void>;
  /** Milisegundos de espera tras la última tecla antes de guardar */
  esperaMs?: number;
}

/**
 * Autoguardado de un formulario: se guarda poco después de cada cambio y de inmediato cuando la app pasa a segundo plano
 * (que es justo cuando el navegador puede descartarla). Al volver, `recuperar()` devuelve todo a su lugar.
 *
 * Al guardar con éxito o salir a propósito hay que llamar a `descartar()`: si no, el borrador reaparecería.
 */
export function useBorrador<T>(o: OpcionesBorrador<T>) {
  let descartado = false;
  let activo = false; // hasta restaurar no se guarda: el formulario vacío no debe pisar el borrador
  let temporizador: ReturnType<typeof setTimeout> | undefined;

  const archivosAhora = (): Record<string, File> => {
    const origen = o.archivos?.() ?? {};
    const salida: Record<string, File> = {};
    for (const [k, f] of Object.entries(origen)) if (f) salida[k] = f;
    return salida;
  };

  async function guardarYa() {
    clearTimeout(temporizador);
    if (descartado || !activo) return;
    if (o.hayCambios && !o.hayCambios()) {
      await borrarBorrador(o.clave); // se dejó como estaba: no queda nada que recuperar
      return;
    }
    await guardarBorrador(o.clave, o.leer(), archivosAhora());
  }

  /** Restaura lo guardado si lo hay. Devuelve true si recuperó algo. */
  async function recuperar(): Promise<boolean> {
    try {
      const b = await leerBorrador<T>(o.clave);
      if (b) {
        await o.restaurar(b.datos, b.archivos);
        return true;
      }
      return false;
    } finally {
      activo = true;
    }
  }

  /**
   * Borra el borrador. Por defecto ya no se vuelve a guardar (el formulario se cierra y la pantalla se va);
   * con `seguirActivo` el autoguardado sigue vigente para el siguiente formulario de la misma pantalla.
   */
  async function descartar(seguirActivo = false) {
    descartado = !seguirActivo;
    clearTimeout(temporizador);
    await borrarBorrador(o.clave);
  }

  const alCambiarVisibilidad = () => {
    if (document.visibilityState === 'hidden') void guardarYa();
  };
  const alOcultar = () => void guardarYa();

  watch(
    () => JSON.stringify(o.leer()),
    () => {
      clearTimeout(temporizador);
      temporizador = setTimeout(() => void guardarYa(), o.esperaMs ?? 700);
    },
  );
  // Las fotos no están en el JSON de arriba: cambiarlas también cuenta
  if (o.archivos) {
    watch(
      () => Object.keys(archivosAhora()).sort().join(',') + Object.values(archivosAhora()).map((f) => `${f.name}:${f.size}`).join(','),
      () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => void guardarYa(), o.esperaMs ?? 700);
      },
    );
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    window.addEventListener('pagehide', alOcultar);
  });
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    window.removeEventListener('pagehide', alOcultar);
    clearTimeout(temporizador);
  });

  return { recuperar, descartar, guardarYa };
}
