import { ref as vueRef, computed, onMounted } from "vue";
import type { Ref } from "vue";
import { useEstadoTiendas } from "@/composables/useMembresia";
import { db } from "@/firebase";
import { ref as dbRef, onValue, push, set, update, get, query, limitToLast, runTransaction } from "@/services/baseDatos";
import type { Producto } from "@/types/Producto";

/* =========================================================================
 *  DISPONIBILIDAD Y STOCK DE UN ARTÍCULO (reglas puras)
 * ========================================================================= */

/** Con esta cantidad o menos en alguna variante, el artículo se avisa como "por agotarse" */
export const UMBRAL_STOCK_BAJO = 3;

export type EstadoStock = "agotado" | "bajo" | "ok" | "sin-control";

export interface ResumenStock {
  estado: EstadoStock;
  /** Menor stock entre las variantes con control (Infinity si ninguna lo controla) */
  minimo: number;
  /** Suma del stock controlado */
  total: number;
}

/**
 * Stock de un artículo mirando todas sus variantes. Las variantes con -1 (ilimitado)
 * y los artículos bajo pedido no se controlan.
 */
export function resumenStock(p: Pick<Producto, "variantes" | "porPedido"> | null | undefined): ResumenStock {
  if (!p || p.porPedido) return { estado: "sin-control", minimo: Infinity, total: Infinity };
  const lista: any[] = Array.isArray(p.variantes) ? p.variantes : Object.values(p.variantes || {});
  const controladas = lista.map((v) => Number(v?.stock)).filter((s) => Number.isFinite(s) && s !== -1);
  if (!controladas.length) return { estado: "sin-control", minimo: Infinity, total: Infinity };
  const minimo = Math.min(...controladas);
  const total = controladas.reduce((a, b) => a + Math.max(0, b), 0);
  if (total <= 0) return { estado: "agotado", minimo, total };
  if (minimo <= UMBRAL_STOCK_BAJO) return { estado: "bajo", minimo, total };
  return { estado: "ok", minimo, total };
}

/** true si la tienda pausó la venta o dio de baja el artículo (no se puede comprar) */
export const ventaBloqueada = (p: Pick<Producto, "ventaPausada" | "baja"> | null | undefined) =>
  p?.ventaPausada === true || p?.baja === true;

export const MENSAJE_VENTA_PAUSADA = "La tienda pausó la venta de este producto por el momento (está resurtiendo).";

/** La tienda pausa o reanuda la venta de un artículo (sigue visible en el catálogo) */
export async function pausarVentaArticulo(articuloId: string, pausar: boolean) {
  await update(dbRef(db, `articulos/${articuloId}`), {
    ventaPausada: pausar,
    ventaPausadaEn: pausar ? new Date().toISOString() : null,
  });
}

/** La tienda da de baja (oculta del catálogo) o reactiva un artículo */
export async function darDeBajaArticulo(articuloId: string, baja: boolean) {
  await update(dbRef(db, `articulos/${articuloId}`), {
    baja,
    bajaEn: baja ? new Date().toISOString() : null,
  });
}

/* ---------------- Resurtir: capturar el stock disponible ---------------- */

/** Una variante a la que se le puede poner un número de piezas */
export interface VarianteStock {
  /** posición en `variantes[]`: es por donde se escribe */
  indice: number;
  /** cómo nombrarla en el diálogo ("Producto Base", "Rojo · Ch"...) */
  etiqueta: string;
  /** lo que tiene registrado hoy */
  stock: number;
  /** código de la variante: con esto se compara lo que se escanea */
  sku: string;
}

/**
 * Variantes cuyo stock se lleva por número, listas para pedirlo en un diálogo.
 *
 * Quedan fuera las que no se cuentan: `stock === -1` (ilimitado) y los artículos
 * bajo pedido, que se elaboran cuando el cliente los pide.
 */
export function variantesConStock(
  p: Pick<Producto, "variantes" | "porPedido"> | null | undefined,
): VarianteStock[] {
  if (!p || p.porPedido) return [];
  const lista: any[] = Array.isArray(p.variantes) ? p.variantes : Object.values(p.variantes || {});
  return lista
    .map((v, indice) => ({ v, indice }))
    .filter(({ v }) => Number(v?.stock) !== -1)
    .map(({ v, indice }) => ({
      indice,
      etiqueta:
        [v?.color, v?.tamano, v?.material, v?.marca].filter(Boolean).join(" · ") ||
        v?.detalle ||
        v?.sku ||
        `Variante ${indice + 1}`,
      stock: Math.max(0, Number(v?.stock) || 0),
      sku: String(v?.sku || ""),
    }));
}

/** Compara códigos sin castigar por espacios ni mayúsculas */
const codigoNormalizado = (s: unknown) => String(s ?? "").trim().toUpperCase();

/**
 * Qué variante corresponde a un código escaneado, por su SKU.
 *
 * Se usa al contar inventario con la cámara: cada lectura que coincide suma una
 * pieza a esa variante. La comparación ignora espacios y mayúsculas, pero exige
 * el código completo: parecerse no basta, o se sumaría a la variante equivocada.
 *
 * @returns el índice de la variante, o null si el código no es de este artículo
 */
export function indicePorCodigo(variantes: VarianteStock[], codigo: string): number | null {
  const buscado = codigoNormalizado(codigo);
  if (!buscado) return null;
  const encontrada = variantes.find((v) => v.sku && codigoNormalizado(v.sku) === buscado);
  return encontrada ? encontrada.indice : null;
}

/**
 * Piezas válidas: entero, no negativo. Devuelve null si el texto no sirve.
 *
 * El campo vacío se rechaza aparte: `Number("")` es 0, así que sin esta guarda
 * borrar la caja guardaría "0 piezas" en silencio en vez de pedir el dato.
 */
export function normalizarStock(valor: unknown): number | null {
  const texto = String(valor ?? "").trim();
  if (!texto) return null;
  const n = Number(texto);
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) return null;
  return n;
}

/**
 * Fija las piezas disponibles de una o varias variantes.
 *
 * Se escribe por ruta (`variantes/{i}/stock`) en vez de reemplazar el arreglo
 * completo, para no pisar cambios que la tienda haya hecho desde otra pantalla.
 * `tieneStock` queda en true: si hay número, es porque se cuenta.
 */
export async function actualizarStockArticulo(
  articuloId: string,
  stockPorIndice: Record<number, number>,
): Promise<void> {
  const cambios: Record<string, unknown> = {};
  for (const [indice, piezas] of Object.entries(stockPorIndice)) {
    const n = normalizarStock(piezas);
    if (n === null) continue;
    cambios[`variantes/${indice}/stock`] = n;
    cambios[`variantes/${indice}/tieneStock`] = true;
  }
  if (!Object.keys(cambios).length) return;
  await update(dbRef(db, `articulos/${articuloId}`), cambios);
}

/* ---------------- Inventario: ajustes rápidos y seguros ---------------- */

/** Tope razonable de piezas que se puede capturar en una variante */
export const STOCK_MAXIMO = 99999;

/** Confirma que el artículo existe y pertenece a la tienda; si no, lanza error */
async function verificarArticuloDeTienda(articuloId: string, tiendaId: string) {
  const snap = await get(dbRef(db, `articulos/${articuloId}/tiendaId`));
  if (!snap.exists() || snap.val() !== tiendaId) throw new Error("Este artículo no pertenece a tu tienda.");
}

/**
 * Suma o resta piezas a una variante con transacción (no pisa ventas simultáneas).
 * No baja de 0 y no toca las ilimitadas (-1) ni las sin número.
 * @returns el stock resultante, o null si no se pudo ajustar (ilimitada)
 */
export async function ajustarStockVariante(
  articuloId: string,
  indice: number,
  delta: number,
  tiendaId: string,
): Promise<number | null> {
  if (!Number.isInteger(delta) || delta === 0) throw new Error("Ajuste de stock no válido.");
  if (!Number.isInteger(indice) || indice < 0) throw new Error("Variante no válida.");
  await verificarArticuloDeTienda(articuloId, tiendaId);
  const res = await runTransaction(dbRef(db, `articulos/${articuloId}/variantes/${indice}/stock`), (actual) => {
    if (typeof actual !== "number" || !Number.isFinite(actual) || actual === -1) return; // aborta
    return Math.min(STOCK_MAXIMO, Math.max(0, actual + delta));
  });
  if (!res.committed) return null;
  const nuevo = Number(res.snapshot.val());
  return nuevo;
}

/** Fija las piezas de una variante (entero 0..STOCK_MAXIMO); lanza error si el valor no sirve */
export async function fijarStockVariante(
  articuloId: string,
  indice: number,
  valor: unknown,
  tiendaId: string,
): Promise<number> {
  const n = normalizarStock(valor);
  if (n === null) throw new Error("Escribe un número entero de 0 o más.");
  if (n > STOCK_MAXIMO) throw new Error(`El máximo es ${STOCK_MAXIMO} piezas.`);
  if (!Number.isInteger(indice) || indice < 0) throw new Error("Variante no válida.");
  await verificarArticuloDeTienda(articuloId, tiendaId);
  const res = await runTransaction(dbRef(db, `articulos/${articuloId}/variantes/${indice}/stock`), (actual) => {
    if (typeof actual !== "number" || !Number.isFinite(actual) || actual === -1) return; // aborta
    return n;
  });
  if (!res.committed) throw new Error("Esta variante no existe o no lleva control de stock (ilimitada).");
  // `tieneStock` = la variante lleva control de stock (no "hay piezas"): nunca baja a false
  const marca = dbRef(db, `articulos/${articuloId}/variantes/${indice}/tieneStock`);
  if ((await get(marca)).val() !== true) await update(dbRef(db, `articulos/${articuloId}`), { [`variantes/${indice}/tieneStock`]: true });
  return n;
}






/** Fecha de publicación de un artículo en ms (0 si no tiene). Acepta ISO o texto local "d/m/aaaa, h:mm". */
export function fechaArticulo(a: Pick<Producto, "fecha_hora"> | null | undefined): number {
  const f = a?.fecha_hora;
  if (!f) return 0;
  const iso = Date.parse(f);
  if (!isNaN(iso)) return iso;
  const [d, h] = f.split(",").map((s) => s.trim());
  const [dia, mes, anio] = (d || "").split("/").map(Number);
  if (!anio) return 0;
  const m = (h || "").match(/(\d+):(\d+)/);
  return new Date(anio, mes - 1, dia, m ? +m[1] : 0, m ? +m[2] : 0).getTime();
}

export interface UseArticulosOpciones {
  /**
   * Por defecto el catálogo público oculta los artículos de tiendas que no pueden
   * vender (pendientes, bloqueadas o con membresía vencida). La dueña o dueño de la
   * tienda necesita verlos todos: pasa true en esas pantallas. Con true tampoco se
   * ocultan los de tiendas apagadas: esa pantalla decide (el perfil se los oculta a los clientes).
   */
  incluirTiendasInactivas?: boolean;
  /**
   * Portada: primero se piden SOLO los últimos `rapido` artículos (llegan casi al instante aunque el catálogo sea
   * enorme) y enseguida se carga el catálogo completo en segundo plano, que reemplaza a esa primera tanda.
   */
  rapido?: number;
}

export function useArticulos(opciones: UseArticulosOpciones = {}) {
  const crudos: Ref<Producto[]> = vueRef([]);
  const loading: Ref<boolean> = vueRef(true);
  /** true cuando ya llegó el catálogo completo (con `rapido`, `loading` baja antes, con solo la primera tanda) */
  const catalogoCompleto: Ref<boolean> = vueRef(false);
  const { noPuedeVender, soloServicios, nombreDe, apagada } = useEstadoTiendas();
  // Cuando se cargan los artículos de una sola tienda (panel de la tienda) no se filtra
  const filtrarPorTienda = vueRef(!opciones.incluirTiendasInactivas);

  // `tiendaNombre` es una copia hecha al publicar; se muestra el nombre vivo de la tienda si ya cargó
  const conNombreVivo = (a: Producto): Producto => {
    const actual = nombreDe(a.tiendaId);
    return actual && actual !== a.tiendaNombre ? { ...a, tiendaNombre: actual } : a;
  };

  // Catálogo público: fuera tiendas que no pueden vender o están apagadas, y artículos dados de baja.
  // La tienda (cargarArticulosPorTienda) ve todo, incluidos los de baja, para reactivarlos.
  const articulos = computed<Producto[]>(() =>
    (filtrarPorTienda.value ? crudos.value.filter((a) => !noPuedeVender(a.tiendaId) && !apagada(a.tiendaId) && !soloServicios(a.tiendaId) && a.baja !== true) : crudos.value).map(
      conNombreVivo,
    ),
  );

  onMounted(() => {
    const articulosRef = dbRef(db, "articulos");
    let completo = false; // ¿ya llegó el catálogo entero? (la tanda rápida ya no debe pisarlo)

    if (opciones.rapido && opciones.rapido > 0) {
      // Las claves de Firebase son cronológicas: las últimas son las publicaciones más nuevas
      get(query(articulosRef, limitToLast(opciones.rapido)))
        .then((snap) => {
          if (completo) return;
          const data = snap.val() || {};
          crudos.value = Object.keys(data).map((artId) => ({ ...data[artId], articuloId: artId }));
          loading.value = false;
        })
        .catch(() => {
          /* si falla, el catálogo completo (abajo) llega igual */
        });
    }

    onValue(
      articulosRef,
      (snapshot) => {
        completo = true;
        catalogoCompleto.value = true;
        const data = snapshot.val();
        if (!data) {
          crudos.value = [];
          loading.value = false;
          return;
        }

        const result: Producto[] = [];
        for (const artId in data) {
          result.push({
            ...data[artId],
            articuloId: artId,
          });
        }

        crudos.value = result;
        loading.value = false;
      },
      (error) => {
        console.error("❌ Error leyendo articulos:", error);
        loading.value = false;
        catalogoCompleto.value = true; // no dejar la pantalla "buscando" para siempre
      }
    );
  });

  // ➕ Crear un artículo y asociarlo a una tienda
  async function crearArticulo(articulo: Omit<Producto, "articuloId">) {
    try {
      const articulosRef = dbRef(db, "articulos");
      const nuevoArticuloRef = push(articulosRef);
      const articuloId = nuevoArticuloRef.key!;

      await set(nuevoArticuloRef, {
        ...articulo,
        articuloId,
        fecha_hora: new Date().toISOString(),
      });

      return articuloId;
    } catch (error) {
      console.error("❌ Error creando artículo:", error);
      throw error;
    }
  }



  function cargarArticulosPorTienda(tiendaId: string) {
    loading.value = true;
    catalogoCompleto.value = false;
    filtrarPorTienda.value = false; // la tienda ve sus artículos aunque no pueda vender
    const articulosRef = dbRef(db, "articulos");

    onValue(
      articulosRef,
      (snapshot) => {
        const data = snapshot.val();
        if (!data) {
          crudos.value = [];
          loading.value = false;
          return;
        }

        const result: Producto[] = [];
        for (const artId in data) {
          const art = data[artId];
          if (art.tiendaId === tiendaId) {
            result.push({
              ...art,
              articuloId: artId,
            });
          }
        }

        crudos.value = result;
        loading.value = false;
        catalogoCompleto.value = true;
      },
      (error) => {
        console.error("❌ Error leyendo artículos por tienda:", error);
        loading.value = false;
        catalogoCompleto.value = true;
      }
    );
  }

  return { articulos, loading, catalogoCompleto, crearArticulo, cargarArticulosPorTienda };
}

