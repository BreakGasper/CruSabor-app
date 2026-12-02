import { NOMBRE_APP } from '@/constants/marca';
import { canvasABlob, partirLineas } from '@/modules/store/utils/dibujarPublicacion';
import { ahoraEnZona } from './disponibilidad';
import { ETIQUETA_COTIZACION, estadoEfectivoCotizacion } from './estados';
import { importeConcepto, normalizarConceptos } from './conceptos';
import { fechaCorta } from './formato';
import type { Cotizacion, EstadoCotizacion } from './tipos';

/** En el ticket el total siempre lleva centavos: $3,450.50 (el formato general quita los ceros) */
const dineroTicket = (n: number): string =>
  `$${Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Ticket en imagen (PNG) de una cotización: se dibuja en un <canvas> del navegador, gratis y sin servidor. */

export interface TiendaTicket {
  nombreTienda?: string;
  telefono?: string;
  logoUrl?: string;
}

export interface FilaTicket {
  producto: string;
  cantidad: string;
  /** Precio unitario */
  precio: string;
  importe: string;
}

export interface DatosTicket {
  titulo: string;
  folio: string;
  emision: string;
  tienda: string;
  telefonoTienda: string;
  cliente: string;
  servicio: string;
  solicitud: string;
  modalidad: string;
  /** Renglones de la respuesta; vacío si la tienda no desglosó conceptos */
  filas: FilaTicket[];
  precio: string;
  descripcion: string;
  condiciones: string;
  vigencia: string;
  estado: EstadoCotizacion;
  estadoEtiqueta: string;
  pie: string;
}

const ESTADOS_TICKET: EstadoCotizacion[] = ['cotizada', 'aceptada', 'completada'];
const TITULOS: Partial<Record<EstadoCotizacion, string>> = {
  cotizada: 'COTIZACIÓN',
  aceptada: 'COTIZACIÓN ACEPTADA',
  completada: 'SERVICIO COMPLETADO',
};

export function puedeCompartirTicket(c: Cotizacion): boolean {
  if (!c?.respuesta) return false;
  return ESTADOS_TICKET.includes(estadoEfectivoCotizacion(c, ahoraEnZona().fecha));
}

/** Corta por puntos de código (un emoji no se parte a la mitad) */
function recortar(t: string | undefined, max: number): string {
  const x = Array.from(String(t ?? '').replace(/\s+/g, ' ').trim());
  return x.length > max ? `${x.slice(0, max - 1).join('').trimEnd()}…` : x.join('');
}

/** Quita una mitad de emoji suelta al final de un renglón (partirLineas corta por UTF-16) */
const sinSuelto = (l: string) => l.replace(/[\uD800-\uDBFF](…)?$/, '$1');

export function datosTicket(c: Cotizacion, tienda: TiendaTicket = {}, ahora: Date = new Date()): DatosTicket {
  const estado = estadoEfectivoCotizacion(c, ahoraEnZona(ahora).fecha);
  const r = c.respuesta;
  const emisionIso = r?.respondidaEn ?? c.creadaEn;
  const d = new Date(emisionIso ?? '');
  const emision = isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  const filas: FilaTicket[] = normalizarConceptos(r?.conceptos).map((k) => ({
    producto: recortar(k.concepto, 80),
    cantidad: Number(k.cantidad).toLocaleString('es-MX', { maximumFractionDigits: 2 }),
    precio: dineroTicket(k.precio),
    importe: dineroTicket(importeConcepto(k)),
  }));
  return {
    titulo: TITULOS[estado] ?? 'COTIZACIÓN',
    folio: String(c.id ?? '').slice(-6).toUpperCase(),
    emision,
    tienda: tienda.nombreTienda || c.tiendaNombre || 'Tienda',
    telefonoTienda: recortar(tienda.telefono || c.tiendaTelefono || '', 20),
    cliente: c.clienteNombre || 'Cliente',
    servicio: c.servicioNombre,
    solicitud: recortar(c.descripcion, 160),
    modalidad: c.adomicilio ? 'A domicilio' : 'En el local',
    filas,
    precio: dineroTicket(r?.precio ?? 0),
    descripcion: recortar(r?.descripcion, 160),
    condiciones: recortar(r?.condiciones, 160),
    vigencia: r?.venceEl ? `Vigente hasta ${fechaCorta(r.venceEl)}` : '',
    estado,
    estadoEtiqueta: ETIQUETA_COTIZACION[estado] ?? '',
    pie: 'Este ticket no es un comprobante fiscal',
  };
}

// ---------- Dibujo ----------

const ANCHO = 720;
const ESCALA = 2;
const MARGEN = 48;
const PAPEL = '#ffffff';
const TINTA = '#1b1b1f';
const GRIS = '#5f6368';
const ACENTO = '#1d6f42';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';
const DIENTE = 14;

type Ctx = CanvasRenderingContext2D;

interface Bloque {
  alto: number;
  pintar: (ctx: Ctx, y: number) => void;
}

/**
 * Dibuja el ticket. Ajusta el tamaño del canvas (ancho lógico 720, ×2 de resolución) al contenido.
 * Devuelve el alto lógico. Acepta un contexto 2D inyectado para pruebas.
 */
export function dibujarTicket(canvas: HTMLCanvasElement, datos: DatosTicket, logo?: HTMLImageElement | null, ctxInyectado?: Ctx): number {
  const ctx = (ctxInyectado ?? canvas.getContext('2d')) as Ctx;
  const ancho = ANCHO - MARGEN * 2;
  const fuente = (peso: string, px: number, fam = SANS) => `${peso} ${px}px ${fam}`;
  const medirCon = (f: string) => (t: string) => {
    ctx.font = f;
    return ctx.measureText(t).width;
  };

  const bloques: Bloque[] = [];
  const espacio = (n: number) => bloques.push({ alto: n, pintar: () => {} });
  const texto = (t: string, f: string, color: string, alineacion: CanvasTextAlign, alto: number, x?: number) =>
    bloques.push({
      alto,
      pintar: (c, y) => {
        c.font = f;
        c.fillStyle = color;
        c.textAlign = alineacion;
        c.textBaseline = 'alphabetic';
        c.fillText(t, x ?? (alineacion === 'center' ? ANCHO / 2 : alineacion === 'right' ? ANCHO - MARGEN : MARGEN), y + alto * 0.75);
      },
    });
  const punteada = () =>
    bloques.push({
      alto: 20,
      pintar: (c, y) => {
        c.strokeStyle = GRIS;
        c.lineWidth = 2;
        c.setLineDash([6, 6]);
        c.beginPath();
        c.moveTo(MARGEN, y + 10);
        c.lineTo(ANCHO - MARGEN, y + 10);
        c.stroke();
        c.setLineDash([]);
      },
    });
  const parrafo = (t: string, f: string, color: string, maxLineas: number, alineacion: CanvasTextAlign = 'left', interlineado = 30) => {
    const lineas = partirLineas(medirCon(f), t, ancho, maxLineas);
    lineas.forEach((l) => texto(sinSuelto(l), f, color, alineacion, interlineado));
  };
  const fila = (etiqueta: string, valor: string, mono = false) => {
    if (!valor) return;
    const fe = fuente('600', 22);
    const fv = fuente('500', 24, mono ? MONO : SANS);
    const anchoEt = 170;
    const lineas = partirLineas(medirCon(fv), valor, ancho - anchoEt - 10, 3);
    lineas.forEach((l, i) =>
      bloques.push({
        alto: 34,
        pintar: (c, y) => {
          if (i === 0) {
            c.font = fe;
            c.fillStyle = GRIS;
            c.textAlign = 'left';
            c.textBaseline = 'alphabetic';
            c.fillText(etiqueta, MARGEN, y + 26);
          }
          c.font = fv;
          c.fillStyle = TINTA;
          c.textAlign = 'left';
          c.fillText(sinSuelto(l), MARGEN + anchoEt + 10, y + 26);
        },
      })
    );
  };

  espacio(DIENTE + 28);
  // Logo o inicial
  bloques.push({
    alto: 110,
    pintar: (c, y) => {
      const cx = ANCHO / 2;
      const cy = y + 55;
      c.save();
      c.beginPath();
      c.arc(cx, cy, 50, 0, Math.PI * 2);
      c.closePath();
      if (logo) {
        try {
          c.clip();
          c.drawImage(logo, cx - 50, cy - 50, 100, 100);
          c.restore();
          return;
        } catch {
          c.restore();
          c.save();
          c.beginPath();
          c.arc(cx, cy, 50, 0, Math.PI * 2);
        }
      }
      c.fillStyle = ACENTO;
      c.fill();
      c.restore();
      c.font = fuente('700', 52);
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.fillText((Array.from(datos.tienda.trim())[0] || '?').toUpperCase(), cx, cy + 18);
    },
  });
  espacio(14);
  parrafo(datos.tienda, fuente('700', 36), TINTA, 2, 'center', 44);
  if (datos.telefonoTienda) texto(datos.telefonoTienda, fuente('400', 22, MONO), GRIS, 'center', 30);
  espacio(8);
  texto(datos.titulo, fuente('700', 28), ACENTO, 'center', 40);
  punteada();
  fila('Folio', `#${datos.folio}`, true);
  fila('Fecha', datos.emision);
  fila('Cliente', datos.cliente);
  fila('Servicio', datos.servicio);
  fila('Modalidad', datos.modalidad);
  fila('Estado', datos.estadoEtiqueta);
  if (datos.solicitud) {
    espacio(8);
    texto('Solicitud', fuente('600', 22), GRIS, 'left', 30);
    parrafo(datos.solicitud, fuente('400', 22), TINTA, 6, 'left', 28);
  }
  if (datos.filas.length) {
    // Tabla de conceptos: Producto | Cant. | Precio | Importe
    const W_CANT = 64;
    const W_PRECIO = 130;
    const W_IMPORTE = 150;
    const GAP = 10;
    const xImporte = ANCHO - MARGEN;
    const xPrecio = xImporte - W_IMPORTE - GAP;
    const xCant = xPrecio - W_PRECIO - GAP - W_CANT / 2;
    const anchoProducto = ancho - W_IMPORTE - W_PRECIO - W_CANT - GAP * 3;
    const FT = 20;
    const ajustado = (t: string, peso: string, max: number) => {
      let p = FT;
      while (p > 14 && medirCon(fuente(peso, p, MONO))(t) > max) p -= 1;
      return fuente(peso, p, MONO);
    };
    espacio(8);
    texto('Conceptos', fuente('600', 22), GRIS, 'left', 30);
    bloques.push({
      alto: 28,
      pintar: (c, y) => {
        c.font = fuente('600', 18);
        c.fillStyle = GRIS;
        c.textBaseline = 'alphabetic';
        c.textAlign = 'left';
        c.fillText('Producto', MARGEN, y + 20);
        c.textAlign = 'center';
        c.fillText('Cant.', xCant, y + 20);
        c.textAlign = 'right';
        c.fillText('Precio', xPrecio, y + 20);
        c.fillText('Importe', xImporte, y + 20);
      },
    });
    for (const f of datos.filas) {
      const fp = fuente('500', FT);
      const lineas = partirLineas(medirCon(fp), f.producto, anchoProducto, 3);
      const alto = 28 * lineas.length + 12;
      bloques.push({
        alto,
        pintar: (c, y) => {
          c.textBaseline = 'alphabetic';
          c.fillStyle = TINTA;
          c.font = fp;
          c.textAlign = 'left';
          lineas.forEach((l, i) => c.fillText(sinSuelto(l), MARGEN, y + 22 + i * 28));
          c.textAlign = 'center';
          c.font = ajustado(f.cantidad, '500', W_CANT);
          c.fillText(f.cantidad, xCant, y + 22);
          c.textAlign = 'right';
          c.font = ajustado(f.precio, '500', W_PRECIO);
          c.fillText(f.precio, xPrecio, y + 22);
          c.font = ajustado(f.importe, '700', W_IMPORTE);
          c.fillText(f.importe, xImporte, y + 22);
          c.strokeStyle = '#e1e4e8';
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(MARGEN, y + alto - 2);
          c.lineTo(ANCHO - MARGEN, y + alto - 2);
          c.stroke();
        },
      });
    }
  }
  punteada();
  texto('TOTAL', fuente('600', 22), GRIS, 'center', 30);
  let pxPrecio = 72;
  while (pxPrecio > 20 && medirCon(fuente('700', pxPrecio, MONO))(datos.precio) > ancho) pxPrecio -= 4;
  texto(datos.precio, fuente('700', pxPrecio, MONO), TINTA, 'center', 90);
  if (datos.descripcion || datos.condiciones) {
    espacio(6);
    if (datos.descripcion) {
      texto('Detalle', fuente('600', 22), GRIS, 'left', 30);
      parrafo(datos.descripcion, fuente('400', 22), TINTA, 6, 'left', 28);
    }
    if (datos.condiciones) {
      if (datos.descripcion) espacio(8);
      texto('Condiciones', fuente('600', 22), GRIS, 'left', 30);
      parrafo(datos.condiciones, fuente('400', 22), TINTA, 6, 'left', 28);
    }
  }
  if (datos.vigencia) {
    espacio(10);
    texto(datos.vigencia, fuente('700', 24), ACENTO, 'center', 34);
  }
  punteada();
  texto(datos.pie, fuente('400', 20), GRIS, 'center', 28);
  texto(`Generado con ${NOMBRE_APP}`, fuente('600', 20), GRIS, 'center', 28);
  espacio(10);
  // Código de barras decorativo (determinista según el folio)
  bloques.push({
    alto: 56,
    pintar: (c, y) => {
      c.fillStyle = TINTA;
      let x = MARGEN + 90;
      const fin = ANCHO - MARGEN - 90;
      let i = 0;
      while (x < fin) {
        const code = datos.folio.charCodeAt(i % Math.max(datos.folio.length, 1)) || 7;
        const w = 2 + ((code + i * 3) % 4);
        c.fillRect(x, y, w, 56);
        x += w + 2 + ((code + i) % 3) * 2;
        i++;
      }
    },
  });
  espacio(28 + DIENTE);

  const alto = bloques.reduce((s, b) => s + b.alto, 0);
  // Los navegadores limitan el tamaño del canvas: si es muy alto, se baja la resolución
  const escala = alto * ESCALA > 8000 ? Math.max(1, 8000 / alto) : ESCALA;
  canvas.width = Math.round(ANCHO * escala);
  canvas.height = Math.round(alto * escala);
  // Redimensionar reinicia el contexto: se vuelve a escalar
  ctx.setTransform?.(escala, 0, 0, escala, 0, 0);

  // Papel con bordes en dientes de sierra arriba y abajo
  ctx.fillStyle = '#e9ecef';
  ctx.fillRect(0, 0, ANCHO, alto);
  ctx.fillStyle = PAPEL;
  ctx.beginPath();
  ctx.moveTo(0, DIENTE);
  for (let x = 0; x < ANCHO; x += DIENTE * 2) {
    ctx.lineTo(x + DIENTE, 0);
    ctx.lineTo(x + DIENTE * 2, DIENTE);
  }
  ctx.lineTo(ANCHO, alto - DIENTE);
  for (let x = ANCHO; x > 0; x -= DIENTE * 2) {
    ctx.lineTo(x - DIENTE, alto);
    ctx.lineTo(x - DIENTE * 2, alto - DIENTE);
  }
  ctx.closePath();
  ctx.fill();

  let y = 0;
  for (const b of bloques) {
    b.pintar(ctx, y);
    y += b.alto;
  }
  return alto;
}

function cargarLogo(url: string, ms = 4000): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    if (!/^https?:\/\//i.test(url ?? '') || typeof Image === 'undefined') return ok(null);
    const img = new Image();
    const t = setTimeout(() => {
      img.onload = img.onerror = null;
      img.src = '';
      ok(null);
    }, ms);
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      clearTimeout(t);
      ok(img);
    };
    img.onerror = () => {
      clearTimeout(t);
      ok(null);
    };
    img.src = url;
  });
}

const logos = new Map<string, Promise<string>>();

/** logoUrl de la tienda: una sola lectura por tienda (caché del módulo) y nunca tarda más de `ms` */
export function logoDeTienda(tiendaId: string, leer: (id: string) => Promise<{ logoUrl?: string } | null | undefined>, ms = 3000): Promise<string> {
  let p = logos.get(tiendaId);
  if (!p) {
    const lectura = Promise.resolve()
      .then(() => leer(tiendaId))
      .then((t) => String(t?.logoUrl ?? ''))
      .catch(() => '');
    const limite = new Promise<string>((ok) => setTimeout(() => ok(''), ms));
    p = Promise.race([lectura, limite]);
    logos.set(tiendaId, p);
    // Si no hubo logo (falló o tardó), se permite reintentar más tarde
    void p.then((u) => {
      if (!u) logos.delete(tiendaId);
    });
  }
  return p;
}

export function limpiarCacheLogos() {
  logos.clear();
}

export async function generarTicket(c: Cotizacion, tienda: TiendaTicket = {}): Promise<Blob> {
  const datos = datosTicket(c, tienda);
  const logo = await cargarLogo(tienda.logoUrl ?? '');
  const canvas = document.createElement('canvas');
  const fallo = new Error('No pudimos crear el ticket. Intenta de nuevo');
  try {
    dibujarTicket(canvas, datos, logo);
    return await canvasABlob(canvas, 'image/png');
  } catch {
    if (!logo) throw fallo;
    // Un logo sin permiso CORS contamina el canvas: se reintenta sin logo
    try {
      dibujarTicket(canvas, datos, null);
      return await canvasABlob(canvas, 'image/png');
    } catch {
      throw fallo;
    }
  }
}

function descargar(archivo: File) {
  const url = URL.createObjectURL(archivo);
  const a = document.createElement('a');
  a.href = url;
  a.download = archivo.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Sin awaits antes de navigator.share: iOS exige que se llame dentro del toque del usuario */
export async function compartirTicket(blob: Blob, c: Cotizacion, nombreTienda: string): Promise<'compartido' | 'cancelado' | 'descargado'> {
  const folio = String(c.id ?? '').slice(-6).toUpperCase();
  const archivo = new File([blob], `ticket-cotizacion-${folio}.png`, { type: 'image/png' });
  const nav: any = typeof navigator !== 'undefined' ? navigator : {};
  if (nav.canShare?.({ files: [archivo] }) && nav.share) {
    try {
      await nav.share({ files: [archivo], title: `Cotización de ${nombreTienda}`, text: `Cotización de ${c.servicioNombre} - ${nombreTienda}` });
      return 'compartido';
    } catch (e: any) {
      if (e?.name === 'AbortError') return 'cancelado';
      // NotAllowedError u otro: se guarda la imagen para que la envíen a mano
    }
  }
  descargar(archivo);
  return 'descargado';
}
