import { db } from '@/firebase';
import { ref as dbRef, update } from '@/services/baseDatos';
import { leerSesionTienda } from '@/composables/cuentaTienda';

/**
 * Modo de la tienda, que fija la dueña o dueño (distinto del horario automático y del
 * estatus/membresía que controla el administrador): `tiendas/{id}/modoTienda`.
 *
 *  - 'abierta' (o sin valor): vende normal.
 *  - 'cerrada': el cliente ve el catálogo pero no puede agregar al carrito.
 *  - 'apagada': el cliente no ve ningún artículo; el perfil solo muestra datos de contacto.
 */
export type ModoTienda = 'abierta' | 'cerrada' | 'apagada';

export const MODOS_TIENDA: ModoTienda[] = ['abierta', 'cerrada', 'apagada'];

export const MENSAJE_TIENDA_CERRADA_POR_DUENO = 'Tienda cerrada por el momento: no se pueden agregar productos al carrito.';

/** Modo de una tienda (o de su bloque de control); ausente o desconocido = 'abierta' */
export function modoDe(t?: { modoTienda?: string | null } | null): ModoTienda {
  const m = t?.modoTienda;
  return m === 'cerrada' || m === 'apagada' ? m : 'abierta';
}

/** Cerrada o apagada: en ambos casos no se puede comprar */
export const tiendaCerrada = (t?: { modoTienda?: string | null } | null) => modoDe(t) !== 'abierta';

export const tiendaApagada = (t?: { modoTienda?: string | null } | null) => modoDe(t) === 'apagada';

/** Guarda el modo de la tienda. Solo la dueña con sesión de esa tienda puede hacerlo. */
export async function fijarModoTienda(tiendaId: string, modo: ModoTienda): Promise<void> {
  if (!tiendaId) throw new Error('Tienda sin id');
  if (!MODOS_TIENDA.includes(modo)) throw new Error('Modo de tienda no válido');
  const sesion = leerSesionTienda();
  if (!sesion || sesion.id !== tiendaId) throw new Error('Solo la dueña o dueño de la tienda puede cambiar su estado.');
  await update(dbRef(db, `tiendas/${tiendaId}`), { modoTienda: modo });
}
