/**
 * "Compartir en mi estado" de WhatsApp.
 * WhatsApp no tiene API para publicar estados: se genera una imagen vertical 9:16 del artículo y se abre
 * el menú de compartir del sistema con ESA imagen como archivo; la persona elige "Mi estado".
 *
 * Límite iOS: Safari exige que navigator.share ocurra poco después del toque (activación transitoria,
 * ~5 s). Aquí la imagen se genera (cargar la foto + dibujar) justo antes de compartir; en conexiones muy
 * lentas Safari puede rechazar con NotAllowedError y se cae a la descarga con instrucciones.
 */
import Swal from 'sweetalert2';
import { copiarTexto, urlProducto } from '@/composables/useCompartir';
import { imagenUrl } from '@/constants/firebase_util';
import {
  generarImagenEstado,
  precioDeArticulo,
  textoEstado,
  type ArticuloEstado,
  type TiendaEstado,
} from '@/modules/store/utils/imagenEstado';

export type ResultadoEstado = 'compartido' | 'cancelado' | 'descargado' | 'error';

/**
 * Decide la rama con el navegador: 'compartir' si puede enviar el archivo por el menú del sistema, si no 'descargar'.
 * Pura salvo por leer `nav`; se inyecta para probarla.
 */
export function ramaEstado(file: File, nav: any = typeof navigator !== 'undefined' ? navigator : undefined): 'compartir' | 'descargar' {
  return typeof nav?.share === 'function' && typeof nav?.canShare === 'function' && nav.canShare({ files: [file] })
    ? 'compartir'
    : 'descargar';
}

function descargarArchivo(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export interface DepsEstado {
  generar: (a: ArticuloEstado, t: TiendaEstado, enlace: string) => Promise<File>;
  nav: any;
  descargar: (f: File) => void;
  copiar: (t: string) => Promise<boolean>;
  avisar: (o: any) => unknown;
}

const depsReales = (): DepsEstado => ({
  generar: (a, t, enlace) => generarImagenEstado(a, t, enlace, imagenUrl),
  nav: typeof navigator !== 'undefined' ? navigator : undefined,
  descargar: descargarArchivo,
  copiar: copiarTexto,
  avisar: (o) => Swal.fire(o),
});

export async function compartirEnEstado(a: ArticuloEstado, tienda: TiendaEstado, deps: DepsEstado = depsReales()): Promise<ResultadoEstado> {
  const enlace = urlProducto(String(a.articuloId || ''));
  const texto = textoEstado(a.nombre, precioDeArticulo(a), enlace);
  let file: File;
  try {
    file = await deps.generar(a, tienda, enlace);
  } catch (e: any) {
    await deps.avisar({ icon: 'error', title: 'No se pudo crear la imagen', text: e?.message || 'Inténtalo de nuevo.' });
    return 'error';
  }

  if (ramaEstado(file, deps.nav) === 'compartir') {
    try {
      await deps.nav.share({ files: [file], text: texto });
      return 'compartido';
    } catch (e: any) {
      if (e?.name === 'AbortError') return 'cancelado'; // cerró el menú: silencio
      // Cualquier otro rechazo (p. ej. iOS sin gesto vigente): cae a la descarga
    }
  }

  deps.descargar(file);
  const copiado = await deps.copiar(enlace);
  await deps.avisar({
    icon: 'info',
    title: 'Imagen lista para tu estado',
    html: `Se descargó la imagen. Ábrela desde tu galería y súbela a tu estado desde WhatsApp.<br>${
      copiado ? 'También copiamos el enlace del artículo para que lo pegues.' : `Enlace del artículo:<br><b>${enlace}</b>`
    }`,
    confirmButtonText: 'Entendido',
  });
  return 'descargado';
}
