import type Fuse from 'fuse.js';
import type { Producto } from '@/types/Producto';

/** Minúsculas y sin acentos: "Piñata" -> "pinata" */
export function normalizarTexto(s: unknown): string {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

const LARGO_MINIMO = 2;

// Fuse se descarga la primera vez que se busca, para no engordar la carga inicial de la app
let FuseCtor: typeof Fuse | null = null;
let cargando: Promise<void> | null = null;

/** ¿Ya está lista la búsqueda inteligente? (antes de eso se usa una coincidencia simple) */
export const busquedaLista = () => FuseCtor !== null;

/** Descarga el motor de búsqueda (una sola vez) */
export function prepararBusqueda(): Promise<void> {
  if (FuseCtor) return Promise.resolve();
  return (cargando ??= import('fuse.js').then((m) => {
    FuseCtor = m.default;
  }));
}

// El índice se reconstruye solo si cambia la lista (referencia o tamaño), no en cada tecla
const indices = new WeakMap<Producto[], { fuse: Fuse<Producto>; largo: number }>();

function indiceDe(Ctor: typeof Fuse, lista: Producto[]): Fuse<Producto> {
  const previo = indices.get(lista);
  if (previo && previo.largo === lista.length) return previo.fuse;
  const fuse = new Ctor<Producto>(lista, {
    keys: [
      { name: 'nombre', weight: 3 },
      { name: 'categoria', weight: 1.5 },
      { name: 'tiendaNombre', weight: 1.5 },
      { name: 'descripcion', weight: 1 },
    ],
    threshold: 0.35,
    ignoreLocation: true,
    minMatchCharLength: LARGO_MINIMO,
    includeScore: true,
    // Índice normalizado (sin acentos ni mayúsculas); la consulta se normaliza igual
    getFn: (obj, path) => {
      const valor = Ctor.config.getFn(obj, path);
      return Array.isArray(valor) ? valor.map((v) => normalizarTexto(v)) : normalizarTexto(valor);
    },
  });
  indices.set(lista, { fuse, largo: lista.length });
  return fuse;
}

/**
 * Búsqueda inteligente de productos: tolera errores de escritura, acentos y mayúsculas.
 * Con varias palabras, todas deben coincidir (AND). Devuelve por relevancia.
 * Sin texto (o menos de 2 letras) devuelve la lista tal cual.
 */
export function buscarProductos(lista: Producto[], texto: string): Producto[] {
  const consulta = normalizarTexto(texto);
  if (consulta.length < LARGO_MINIMO) return lista;
  const palabras = consulta.split(/\s+/).filter((p) => p.length >= LARGO_MINIMO);
  if (!palabras.length) return lista;

  // Mientras se descarga Fuse: coincidencia simple (sin tolerancia a errores)
  if (!FuseCtor) {
    return lista.filter((x) => {
      const texto = normalizarTexto(`${x.nombre} ${x.categoria ?? ''} ${x.tiendaNombre ?? ''} ${x.descripcion ?? ''}`);
      return palabras.every((w) => texto.includes(w));
    });
  }
  const fuse = indiceDe(FuseCtor, lista);
  let acumulado: Map<Producto, number> | null = null;
  for (const palabra of palabras) {
    const encontrados = new Map<Producto, number>();
    for (const r of fuse.search(palabra)) encontrados.set(r.item, r.score ?? 0);
    if (!acumulado) {
      acumulado = encontrados;
    } else {
      const siguiente = new Map<Producto, number>();
      for (const [p, s] of acumulado) {
        const otra = encontrados.get(p);
        if (otra !== undefined) siguiente.set(p, s + otra);
      }
      acumulado = siguiente;
    }
    if (!acumulado.size) return [];
  }
  return [...(acumulado ?? [])].sort((a, b) => a[1] - b[1]).map(([p]) => p);
}
