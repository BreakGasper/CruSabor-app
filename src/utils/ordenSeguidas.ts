/** Con búsqueda de texto manda la relevancia: no se reordena. Sin búsqueda, seguidas primero. */
export function priorizarSeguidasSinBusqueda<T extends { tiendaId?: string }>(
  productos: T[],
  idsTiendasSeguidas: Iterable<string> | ReadonlySet<string>,
  hayBusqueda: boolean,
): T[] {
  return hayBusqueda ? productos : priorizarSeguidas(productos, idsTiendasSeguidas);
}

/**
 * Pone primero los productos de tiendas que el cliente sigue (favoritas).
 * Partición estable: dentro de cada grupo se conserva el orden de entrada.
 * Sin seguidas devuelve la misma lista (misma referencia).
 */
export function priorizarSeguidas<T extends { tiendaId?: string }>(
  productos: T[],
  idsTiendasSeguidas: Iterable<string> | ReadonlySet<string>,
): T[] {
  const seguidas = idsTiendasSeguidas instanceof Set ? idsTiendasSeguidas : new Set(idsTiendasSeguidas);
  if (!seguidas.size) return productos;
  const primero: T[] = [];
  const resto: T[] = [];
  for (const p of productos) (p.tiendaId && seguidas.has(p.tiendaId) ? primero : resto).push(p);
  return primero.length ? [...primero, ...resto] : productos;
}
