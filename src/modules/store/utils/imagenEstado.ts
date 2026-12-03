import { NOMBRE_APP } from '@/constants/marca';
import { formatoPesos } from '@/composables/usePublicaciones';
import { partirLineas, canvasABlob } from '@/modules/store/utils/dibujarPublicacion';

/**
 * Imagen vertical 9:16 (1080x1920) de un artículo para subirla al estado de WhatsApp.
 * dibujarPublicacion no tiene formato 9:16 (su "historia" es 3:4), así que el dibujo vive aquí;
 * reutiliza de allá partirLineas y canvasABlob. Todo en el navegador.
 */

export const ESTADO_ANCHO = 1080;
export const ESTADO_ALTO = 1920;

export interface ArticuloEstado {
  articuloId?: string;
  nombre?: string;
  precio?: number | string | null;
  url?: string;
  variantes?: Array<{ precio?: number | string | null }>;
}

export interface TiendaEstado {
  nombreTienda?: string;
  logoUrl?: string;
}

/* ============================ PURAS (probables sin canvas) ============================ */

/** Precio del artículo: el suyo o, si no, el menor de sus variantes. null si no hay */
export function precioDeArticulo(a: ArticuloEstado): number | null {
  const propio = Number(a.precio);
  if (propio > 0) return propio;
  const vs = (a.variantes || []).map((v) => Number(v.precio)).filter((n) => n > 0);
  return vs.length ? Math.min(...vs) : null;
}

/** "Nombre — $1,200" (sin precio, solo el nombre) */
export function textoPrecio(nombre: string | undefined, precio: number | null): string {
  const n = (nombre || '').trim() || 'Artículo';
  return precio ? `${n} — ${formatoPesos(precio)}` : n;
}

/** Texto que acompaña la imagen al compartir: "nombre — precio\nenlace" */
export function textoEstado(nombre: string | undefined, precio: number | null, enlace: string): string {
  return `${textoPrecio(nombre, precio)}\n${enlace}`;
}

/** Enlace para mostrarlo en la imagen: sin https:// ni "/" final */
export function enlaceCorto(enlace: string): string {
  return (enlace || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

/** Nombre del archivo: minúsculas, sin acentos, con guiones, terminado en .jpg */
export function nombreArchivoEstado(nombre?: string): string {
  const base = (nombre || 'articulo')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return `estado-${base || 'articulo'}.jpg`;
}

/* ============================ DIBUJO ============================ */

const FUENTE = `'Segoe UI', Roboto, Helvetica, Arial, sans-serif`;
const FONDO: [string, string] = ['#1f3a5f', '#10233b']; // azul de marca (plantilla "clásica")
const ACENTO = '#ffd166';
const SOBRE_ACENTO = '#10233b';

function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Carga una imagen sin ensuciar el canvas: crossOrigin y, si falla, descarga como blob (sin caché). null si no se puede */
export async function cargarImagenLimpia(url: string): Promise<HTMLImageElement | null> {
  const abrir = (src: string, cors: boolean) =>
    new Promise<HTMLImageElement>((ok, mal) => {
      const img = new Image();
      if (cors) img.crossOrigin = 'anonymous';
      img.onload = () => ok(img);
      img.onerror = () => mal(new Error('imagen'));
      img.src = src;
    });
  if (!url) return null;
  try {
    return await abrir(url, true);
  } catch {
    // Un caché previo sin cabeceras CORS la rechaza: se pide de nuevo ignorándolo
  }
  try {
    const r = await fetch(url, { cache: 'reload', mode: 'cors' });
    if (!r.ok) return null;
    const blobUrl = URL.createObjectURL(await r.blob());
    try {
      return await abrir(blobUrl, false);
    } finally {
      setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
    }
  } catch {
    return null;
  }
}

export interface OpcionesEstado {
  nombre: string;
  precio: number | null;
  tienda?: string;
  enlace: string;
  foto?: CanvasImageSource | null;
  logo?: CanvasImageSource | null;
}

export function dibujarEstado(canvas: HTMLCanvasElement, o: OpcionesEstado): void {
  const W = ESTADO_ANCHO;
  const H = ESTADO_ALTO;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const m = 70;
  const ancho = W - m * 2;
  const medir = (t: string) => ctx.measureText(t).width;

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, FONDO[0]);
  g.addColorStop(1, FONDO[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Cabecera: logo + nombre de la tienda
  let y = 90;
  if (o.tienda || o.logo) {
    const d = 110;
    let tx = m;
    if (o.logo) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(m + d / 2, y + d / 2, d / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(m, y, d, d);
      const lw = (o.logo as any).width || (o.logo as any).naturalWidth || d;
      const lh = (o.logo as any).height || (o.logo as any).naturalHeight || d;
      const e = Math.max(d / lw, d / lh);
      ctx.drawImage(o.logo, m + (d - lw * e) / 2, y + (d - lh * e) / 2, lw * e, lh * e);
      ctx.restore();
      tx = m + d + 28;
    }
    if (o.tienda) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 50px ${FUENTE}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const [l] = partirLineas(medir, o.tienda, W - tx - m, 1);
      ctx.fillText(l || '', tx, y + d / 2);
    }
    y += d + 50;
  } else {
    y = 120;
  }

  const pieY = H - 110; // línea base del enlace
  const hPrecio = o.precio ? 140 : 0;
  const zonaTextoH = 330 + hPrecio; // nombre (hasta 3 renglones) + precio
  const fotoH = Math.max(500, pieY - 150 - zonaTextoH - y);

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  if (o.foto) {
    // Marco blanco translúcido con la foto completa (contain) centrada dentro
    ctx.save();
    rect(ctx, m, y, ancho, fotoH, 48);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(m, y, ancho, fotoH);
    const fw = (o.foto as any).width || (o.foto as any).naturalWidth || ancho;
    const fh = (o.foto as any).height || (o.foto as any).naturalHeight || fotoH;
    // cover si la proporción es parecida al marco; contain si es muy distinta (no se corta el producto)
    const cover = Math.max(ancho / fw, fotoH / fh);
    const contain = Math.min(ancho / fw, fotoH / fh);
    const e = cover / contain <= 1.35 ? cover : contain;
    ctx.drawImage(o.foto, m + (ancho - fw * e) / 2, y + (fotoH - fh * e) / 2, fw * e, fh * e);
    ctx.restore();
    y += fotoH + 90;
  } else {
    // Sin foto: el nombre en grande ocupa el centro
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 120px ${FUENTE}`;
    const ls = partirLineas(medir, o.nombre, ancho, 5);
    const alto = ls.length * 132;
    let ty = y + (fotoH - alto) / 2 + 110;
    ctx.textAlign = 'center';
    for (const l of ls) {
      ctx.fillText(l, W / 2, ty);
      ty += 132;
    }
    ctx.textAlign = 'left';
    y += fotoH + 40;
  }

  // Nombre (solo si ya hay foto: sin foto salió arriba)
  if (o.foto) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 76px ${FUENTE}`;
    for (const l of partirLineas(medir, o.nombre, ancho, 2)) {
      ctx.fillText(l, m, y);
      y += 84;
    }
    y += 10;
  }

  // Precio
  if (o.precio) {
    const txt = formatoPesos(o.precio);
    ctx.font = `800 88px ${FUENTE}`;
    const pw = medir(txt) + 80;
    const ph = 124;
    ctx.fillStyle = ACENTO;
    rect(ctx, m, y - 20, pw, ph, ph / 2);
    ctx.fill();
    ctx.fillStyle = SOBRE_ACENTO;
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, m + 40, y - 20 + ph / 2 + 4);
    ctx.textBaseline = 'alphabetic';
  }

  // Pie: "Pídelo en Crustore" + enlace corto
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 54px ${FUENTE}`;
  ctx.fillText(`Pídelo en ${NOMBRE_APP}`, W / 2, pieY - 62);
  ctx.globalAlpha = 0.85;
  ctx.font = `500 38px ${FUENTE}`;
  const [enl] = partirLineas(medir, enlaceCorto(o.enlace), ancho, 1);
  ctx.fillText(enl || '', W / 2, pieY);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** Genera el archivo (JPEG) de la imagen de estado. Si la foto no carga, usa la variante de solo texto */
export async function generarImagenEstado(a: ArticuloEstado, t: TiendaEstado, enlace: string, imagenUrl: (u?: string | null) => string): Promise<File> {
  const [foto, logo] = await Promise.all([
    a.url ? cargarImagenLimpia(imagenUrl(a.url)) : Promise.resolve(null),
    t.logoUrl ? cargarImagenLimpia(imagenUrl(t.logoUrl)) : Promise.resolve(null),
  ]);
  const canvas = document.createElement('canvas');
  dibujarEstado(canvas, {
    nombre: (a.nombre || '').trim() || 'Artículo',
    precio: precioDeArticulo(a),
    tienda: (t.nombreTienda || '').trim(),
    enlace,
    foto,
    logo,
  });
  const blob = await canvasABlob(canvas, 'image/jpeg', 0.92);
  return new File([blob], nombreArchivoEstado(a.nombre), { type: 'image/jpeg' });
}
