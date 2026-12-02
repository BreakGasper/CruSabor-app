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
  /** Una fila por concepto; sin conceptos, una sola con el nombre del servicio */
  filas: FilaTicket[];
  total: string;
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
  const lista = normalizarConceptos(r?.conceptos);
  const filas: FilaTicket[] = lista.length
    ? lista.map((k) => ({
        producto: recortar(k.concepto, 80),
        cantidad: Number(k.cantidad).toLocaleString('es-MX', { maximumFractionDigits: 2 }),
        precio: dineroTicket(k.precio),
        importe: dineroTicket(importeConcepto(k)),
      }))
    : [{ producto: recortar(c.servicioNombre, 80) || 'Servicio', cantidad: '1', precio: dineroTicket(r?.precio ?? 0), importe: dineroTicket(r?.precio ?? 0) }];
  return {
    titulo: TITULOS[estado] ?? 'COTIZACIÓN',
    folio: String(c.id ?? '').slice(-6).toUpperCase(),
    emision,
    tienda: tienda.nombreTienda || c.tiendaNombre || 'Tienda',
    telefonoTienda: recortar(tienda.telefono || c.tiendaTelefono || '', 20),
    cliente: recortar(c.clienteNombre || 'Cliente', 60),
    filas,
    total: dineroTicket(r?.precio ?? 0),
    condiciones: recortar(r?.condiciones, 90),
    vigencia: r?.venceEl ? `Vigente hasta ${fechaCorta(r.venceEl)}` : '',
    estado,
    estadoEtiqueta: ETIQUETA_COTIZACION[estado] ?? '',
    pie: 'Este ticket no es un comprobante fiscal',
  };
}

// ---------- Dibujo ----------

const ANCHO = 720;
const ESCALA = 2;
const MARGEN = 40;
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
  /** Texto que se achica hasta caber en `max` px */
  const ajustado = (t: string, peso: string, px: number, max: number, fam = MONO) => {
    let p = px;
    while (p > 14 && medirCon(fuente(peso, p, fam))(t) > max) p -= 1;
    return fuente(peso, p, fam);
  };

  // Columnas de la tabla: Producto | Cant. | Precio | Importe
  const W_CANT = 72;
  const W_PRECIO = 140;
  const W_IMPORTE = 160;
  const GAP = 12;
  const xImporte = ANCHO - MARGEN;
  const xPrecio = xImporte - W_IMPORTE - GAP;
  const xCant = xPrecio - W_PRECIO - GAP - W_CANT / 2;
  const anchoProducto = ancho - W_IMPORTE - W_PRECIO - W_CANT - GAP * 3;
  const FT = 22;

  espacio(DIENTE + 22);
  // Logo pequeño o inicial
  bloques.push({
    alto: 64,
    pintar: (c, y) => {
      const cx = ANCHO / 2;
      const cy = y + 32;
      const r = 32;
      c.save();
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.closePath();
      if (logo) {
        try {
          c.clip();
          c.drawImage(logo, cx - r, cy - r, r * 2, r * 2);
          c.restore();
          return;
        } catch {
          c.restore();
          c.save();
          c.beginPath();
          c.arc(cx, cy, r, 0, Math.PI * 2);
        }
      }
      c.fillStyle = ACENTO;
      c.fill();
      c.restore();
      c.font = fuente('700', 34);
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.fillText((Array.from(datos.tienda.trim())[0] || '?').toUpperCase(), cx, cy + 12);
    },
  });
  espacio(8);
  parrafo(datos.tienda, fuente('700', 30), TINTA, 2, 'center', 36);
  if (datos.telefonoTienda) texto(datos.telefonoTienda, fuente('400', 20, MONO), GRIS, 'center', 26);
  espacio(6);
  texto(datos.titulo, fuente('700', 24), ACENTO, 'center', 34);
  texto([`Folio #${datos.folio}`, datos.emision].filter(Boolean).join(' · '), fuente('500', 20, MONO), GRIS, 'center', 28);
  parrafo(`Cliente: ${datos.cliente}`, fuente('500', FT), TINTA, 2, 'center', 30);
  punteada();

  // Encabezados de la tabla
  const encabezado = fuente('700', 18);
  bloques.push({
    alto: 28,
    pintar: (c, y) => {
      c.font = encabezado;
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
    const alto = 30 * lineas.length + 12;
    bloques.push({
      alto,
      pintar: (c, y) => {
        c.textBaseline = 'alphabetic';
        c.font = fp;
        c.fillStyle = TINTA;
        c.textAlign = 'left';
        lineas.forEach((l, i) => c.fillText(sinSuelto(l), MARGEN, y + 24 + i * 30));
        c.textAlign = 'center';
        c.fillStyle = TINTA;
        c.font = ajustado(f.cantidad, '500', FT, W_CANT);
        c.fillText(f.cantidad, xCant, y + 24);
        c.textAlign = 'right';
        c.font = ajustado(f.precio, '500', FT, W_PRECIO);
        c.fillText(f.precio, xPrecio, y + 24);
        c.font = ajustado(f.importe, '700', FT, W_IMPORTE);
        c.fillText(f.importe, xImporte, y + 24);
        c.strokeStyle = '#e1e4e8';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(MARGEN, y + alto - 2);
        c.lineTo(ANCHO - MARGEN, y + alto - 2);
        c.stroke();
      },
    });
  }
  punteada();
  // TOTAL grande
  const fTotal = ajustado(datos.total, '700', 52, ancho - 150);
  bloques.push({
    alto: 70,
    pintar: (c, y) => {
      c.textBaseline = 'alphabetic';
      c.fillStyle = TINTA;
      c.textAlign = 'left';
      c.font = fuente('700', 28);
      c.fillText('TOTAL', MARGEN, y + 50);
      c.textAlign = 'right';
      c.font = fTotal;
      c.fillText(datos.total, xImporte, y + 52);
    },
  });
  if (datos.vigencia) texto(datos.vigencia, fuente('700', 22), ACENTO, 'center', 32);
  if (datos.condiciones) {
    const fc = fuente('400', 18);
    const [linea] = partirLineas(medirCon(fc), `Condiciones: ${datos.condiciones}`, ancho, 1);
    texto(sinSuelto(linea), fc, GRIS, 'center', 26);
  }
  punteada();
  texto(`Generado con ${NOMBRE_APP}`, fuente('600', 18), GRIS, 'center', 24);
  texto(datos.pie, fuente('400', 15), GRIS, 'center', 20);
  espacio(14 + DIENTE);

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
