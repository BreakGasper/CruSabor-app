import type { Producto } from '@/types/Producto';

export type RangoPrecio = 'todos' | 'hasta100' | '100a300' | '300a600' | 'mas600';

export interface FiltrosProductos {
  categoriaId: string | null;
  precio: RangoPrecio;
  abiertaAhora: boolean;
  conEnvio: boolean;
}

export const FILTROS_VACIOS: FiltrosProductos = Object.freeze({
  categoriaId: null,
  precio: 'todos',
  abiertaAhora: false,
  conEnvio: false,
}) as FiltrosProductos;

export const RANGOS_PRECIO: { valor: Exclude<RangoPrecio, 'todos'>; etiqueta: string; min: number; max: number }[] = [
  { valor: 'hasta100', etiqueta: 'Hasta $100', min: -Infinity, max: 100 },
  { valor: '100a300', etiqueta: '$100–$300', min: 100, max: 300 },
  { valor: '300a600', etiqueta: '$300–$600', min: 300, max: 600 },
  { valor: 'mas600', etiqueta: 'Más de $600', min: 600, max: Infinity },
];

export function hayFiltros(f: FiltrosProductos): boolean {
  return f.categoriaId !== null || f.precio !== 'todos' || f.abiertaAhora || f.conEnvio;
}

export interface ContextoFiltros {
  /** Precio efectivo (con promoción vigente) */
  precioDe(p: Producto): number;
  /** true/false, o undefined si no hay datos de horario */
  estaAbierta(tiendaId?: string | null, ahora?: Date): boolean | undefined;
  /** true solo si la tienda NO envía */
  sinEnvio(tiendaId?: string | null): boolean;
  /** Nombre de la categoría por id (para productos que solo traen el nombre) */
  nombreDeCategoria?(id: string): string | undefined;
  /** Id de la categoría raíz de una categoría (la misma si ya es raíz; undefined si no se conoce) */
  raizDeCategoria?(id: string): string | undefined;
  ahora?: Date;
}

/**
 * Categorías para el menú del filtro: las raíz que tienen algún producto, ya sea directo,
 * por una subcategoría suya (padreId) o porque el producto solo trae el nombre de la categoría
 * (sin `categoriaId`). Así el menú y `aplicarFiltros` coinciden y no se ofrece una categoría vacía.
 */
export function categoriasParaFiltro(
  todas: { id: string; nombre: string; padreId?: string }[],
  articulos: Pick<Producto, 'categoriaId' | 'categoria'>[],
): { id: string; nombre: string }[] {
  const porId = new Map(todas.map((c) => [c.id, c]));
  const raiz = (id: string) => {
    let c = porId.get(id);
    for (let i = 0; c?.padreId && i < 10; i++) c = porId.get(c.padreId);
    return c;
  };
  const usadas = new Set<string>();
  const nombres = new Set<string>();
  for (const a of articulos) {
    if (a.categoriaId) {
      const r = raiz(a.categoriaId);
      if (r) usadas.add(r.id);
    } else if (a.categoria) nombres.add(a.categoria.trim().toLowerCase());
  }
  return todas
    .filter((c) => !c.padreId && (usadas.has(c.id) || nombres.has(c.nombre.trim().toLowerCase())))
    .map((c) => ({ id: c.id, nombre: c.nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export function aplicarFiltros(lista: Producto[], f: FiltrosProductos, ctx: ContextoFiltros): Producto[] {
  if (!hayFiltros(f)) return lista;
  const rango = RANGOS_PRECIO.find((r) => r.valor === f.precio);
  const ahora = ctx.ahora ?? new Date();
  return lista.filter((p) => {
    if (f.categoriaId !== null) {
      if (p.categoriaId) {
        // Coincide la categoría o, si es una subcategoría, su categoría raíz (padreId)
        if (p.categoriaId !== f.categoriaId && ctx.raizDeCategoria?.(p.categoriaId) !== f.categoriaId) return false;
      } else {
        // sin id: se compara por nombre de la categoría elegida
        const nombre = ctx.nombreDeCategoria?.(f.categoriaId);
        if (!nombre || !p.categoria || p.categoria.trim().toLowerCase() !== nombre.trim().toLowerCase()) return false;
      }
    }
    if (rango) {
      const precio = ctx.precioDe(p);
      // (min, max]: cada precio cae en un solo rango ($100 es "hasta $100")
      if (precio <= rango.min || precio > rango.max) return false;
    }
    if (f.abiertaAhora && ctx.estaAbierta(p.tiendaId, ahora) === false) return false;
    if (f.conEnvio && ctx.sinEnvio(p.tiendaId)) return false;
    return true;
  });
}
