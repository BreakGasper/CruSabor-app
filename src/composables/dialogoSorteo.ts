import Swal from 'sweetalert2';
import { sessionUser } from '@/utils/sessionUser';
import {
  estadoSorteo,
  participarEnSorteo,
  yaParticipa,
  patrocinadores,
  nombrePublico,
  ErrorSorteo,
  type Sorteo,
} from '@/composables/useSorteos';

/**
 * Diálogo para participar en un sorteo: se abre al tocar el banner del carrusel o el botón flotante de una tienda.
 * Pide el código que dio la tienda; si el código no sirve, avisa dentro del mismo diálogo y deja corregirlo.
 */

const esc = (t: unknown) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const COLOR = 'var(--color-bg-blue-ligth)';

export interface OpcionesDialogo {
  /** Lleva a la pantalla de inicio de sesión */
  irALogin: () => void;
  usuario?: { id?: string; nombre?: string; telefono?: string } | null;
}

function resumen(s: Sorteo): string {
  const tiendas = patrocinadores(s).map((t) => t.nombreTienda).filter(Boolean);
  return [
    s.premio ? `<p style="margin:0 0 6px"><b>🏆 ${esc(s.premio)}</b></p>` : '',
    s.descripcion ? `<p style="margin:0 0 6px;font-size:.9rem">${esc(s.descripcion)}</p>` : '',
    tiendas.length ? `<p style="margin:0;font-size:.82rem;opacity:.8">Patrocinan: ${esc(tiendas.join(', '))}</p>` : '',
  ].join('');
}

/** Abre el diálogo que corresponde según el estado del sorteo y de la persona. Devuelve true si quedó participando. */
export async function abrirDialogoSorteo(s: Sorteo, opciones: OpcionesDialogo): Promise<boolean> {
  const estado = estadoSorteo(s);

  if (estado === 'proximo') {
    await Swal.fire({ icon: 'info', title: s.titulo, html: `${resumen(s)}<p style="margin-top:10px">Podrás participar a partir del <b>${esc(s.fechaInicio)}</b>.</p>`, confirmButtonColor: COLOR });
    return false;
  }
  if (estado !== 'abierto') {
    const ganadores = s.ganadores.map((g) => nombrePublico(g.nombre)).join(', ');
    await Swal.fire({
      icon: 'info',
      title: s.titulo,
      html: `${resumen(s)}<p style="margin-top:10px">${ganadores ? `🎉 Ganó: <b>${esc(ganadores)}</b>` : 'Este sorteo ya no está recibiendo participantes.'}</p>`,
      confirmButtonColor: COLOR,
    });
    return false;
  }

  const u = opciones.usuario ?? sessionUser.value;
  if (!u?.id) {
    const r = await Swal.fire({
      icon: 'info',
      title: 'Inicia sesión para participar',
      html: resumen(s),
      showCancelButton: true,
      confirmButtonText: 'Iniciar sesión',
      cancelButtonText: 'Ahora no',
      confirmButtonColor: COLOR,
    });
    if (r.isConfirmed) opciones.irALogin();
    return false;
  }

  if (await yaParticipa(s.id, u.id).catch(() => false)) {
    await Swal.fire({ icon: 'success', title: 'Ya estás participando', html: `${resumen(s)}<p style="margin-top:10px">¡Mucha suerte! 🍀</p>`, confirmButtonColor: COLOR });
    return true;
  }

  const r = await Swal.fire({
    title: s.titulo,
    html: `${resumen(s)}<p style="margin:12px 0 0;font-weight:600">Escribe el código que te dio la tienda</p>`,
    input: 'text',
    inputPlaceholder: 'Ej. LOLA-7K3Q',
    inputAttributes: { autocapitalize: 'characters', autocomplete: 'off', maxlength: '24', 'data-testid': 'codigo-dialogo' },
    showCancelButton: true,
    confirmButtonText: 'Participar',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: COLOR,
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    // Si algo falla, el mensaje sale dentro del mismo diálogo y se puede corregir el código sin volver a abrirlo
    preConfirm: async (codigo: string) => {
      try {
        return await participarEnSorteo(s.id, { id: u.id!, nombre: u.nombre, telefono: u.telefono }, codigo);
      } catch (e: any) {
        Swal.showValidationMessage(e instanceof ErrorSorteo ? e.message : 'No se pudo participar. Intenta de nuevo en unos minutos.');
        return false;
      }
    },
  });

  if (!r.isConfirmed || !r.value) return false;
  await Swal.fire({
    icon: 'success',
    title: '¡Ya estás participando!',
    text: `Tu código de ${(r.value as { nombreTienda: string }).nombreTienda} quedó registrado. Mucha suerte.`,
    confirmButtonColor: COLOR,
  });
  return true;
}

/* ------------------------------------------------------------------ */
/* Para la tienda patrocinadora: ver sus códigos y compartirlos        */
/* ------------------------------------------------------------------ */

/** Texto para mandar por WhatsApp, redes, etc. */
export function textoCompartirCodigo(s: Pick<Sorteo, 'titulo' | 'premio'>, nombreTienda: string, codigo: string, sitio: string): string {
  return [
    `🎁 ¡Participa en el sorteo "${s.titulo}"!`,
    s.premio ? `🏆 Premio: ${s.premio}` : '',
    `Mi código de ${nombreTienda}: ${codigo}`,
    `Entra a ${sitio}, toca el banner del sorteo y escribe el código.`,
  ]
    .filter(Boolean)
    .join('\n');
}

async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

async function compartirTexto(texto: string): Promise<void> {
  const nav = navigator as Navigator & { share?: (d: { text: string }) => Promise<void> };
  if (nav.share) {
    try {
      await nav.share({ text: texto });
      return;
    } catch (e: any) {
      if (e?.name === 'AbortError') return; // la persona canceló
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
}

/** La tienda patrocinadora ve sus códigos del sorteo y los copia o comparte para que más personas entren */
export async function abrirCodigosTienda(s: Sorteo, tiendaId: string, sitio: string = window.location.origin): Promise<void> {
  const codigos = s.codigos.filter((c) => c.tiendaId === tiendaId);
  const filas = codigos
    .map((c, i) => {
      const limite = c.limite > 0 ? `${c.usos}/${c.limite} usos` : `${c.usos} usos`;
      return `<div class="cod-fila" style="display:flex;align-items:center;gap:6px;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(128,128,128,.25)">
        <div style="text-align:left"><b style="font-size:1.05rem;letter-spacing:.5px">${esc(c.codigo)}</b>
        <div style="font-size:.78rem;opacity:.75">${esc(limite)}${c.activo ? '' : ' · desactivado'}</div></div>
        <div style="display:flex;gap:6px">
          <button type="button" data-copiar="${i}" class="swal2-styled" style="margin:0;padding:6px 10px;background:#64748b">Copiar</button>
          <button type="button" data-compartir="${i}" class="swal2-styled" style="margin:0;padding:6px 10px;background:#16a34a">Compartir</button>
        </div></div>`;
    })
    .join('');
  await Swal.fire({
    title: s.titulo,
    html: `${resumen(s)}<p style="margin:12px 0 4px;font-weight:600">Tus códigos para este sorteo</p>${
      filas || '<p style="opacity:.8">Tu tienda aún no tiene códigos en este sorteo.</p>'
    }`,
    confirmButtonText: 'Cerrar',
    confirmButtonColor: COLOR,
    didOpen: (el) => {
      el.addEventListener('click', async (ev) => {
        const b = (ev.target as HTMLElement).closest('button[data-copiar],button[data-compartir]') as HTMLElement | null;
        if (!b) return;
        const c = codigos[Number(b.dataset.copiar ?? b.dataset.compartir)];
        if (!c) return;
        const texto = textoCompartirCodigo(s, c.nombreTienda, c.codigo, sitio);
        if (b.dataset.copiar !== undefined) {
          const ok = await copiarTexto(texto);
          b.textContent = ok ? '¡Copiado!' : 'No se pudo';
          setTimeout(() => (b.textContent = 'Copiar'), 1500);
        } else {
          await compartirTexto(texto);
        }
      });
    },
  });
}
