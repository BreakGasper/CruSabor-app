import { db } from '@/firebase';
import { ref as dbRef, get, update } from '@/services/baseDatos';
import { hashPassword, errorLongitudPassword } from '@/composables/usePassword';

/**
 * Usuarios de tiendas desde el panel de administración (`/admin/cuentas`, pestaña Tiendas).
 * La cuenta de una tienda es celular + contraseña y vive en `tiendas/{id}`
 * (hasta 3 tiendas por celular comparten contraseña).
 */
export interface UsuarioTiendaAdmin {
  id: string;
  nombreTienda: string;
  telefono: string;
  email: string;
}

const soloDigitos = (s: string) => String(s || '').replace(/\D/g, '');

/** Regla pura: filtra por nombre de tienda, celular o correo */
export function filtrarUsuariosTienda(lista: UsuarioTiendaAdmin[], query: string): UsuarioTiendaAdmin[] {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return lista;
  const qDig = soloDigitos(q);
  return lista.filter(
    (t) =>
      t.nombreTienda.toLowerCase().includes(q) ||
      (!!qDig && soloDigitos(t.telefono).includes(qDig)) ||
      t.email.toLowerCase().includes(q),
  );
}

export async function buscarUsuariosTienda(query: string, limite = 5000): Promise<UsuarioTiendaAdmin[]> {
  const snap = await get(dbRef(db, 'tiendas'));
  if (!snap.exists()) return [];
  const data = snap.val() as Record<string, any>;
  const lista: UsuarioTiendaAdmin[] = Object.entries(data).map(([id, t]) => ({
    id,
    nombreTienda: String(t?.nombreTienda || ''),
    telefono: String(t?.telefono || ''),
    email: String(t?.email || ''),
  }));
  return filtrarUsuariosTienda(lista, query)
    .sort((a, b) => a.nombreTienda.localeCompare(b.nombreTienda, 'es'))
    .slice(0, limite);
}

/**
 * Restablece la contraseña de la cuenta (celular) de una tienda. Como las tiendas
 * del mismo celular comparten contraseña, se actualizan todas para que no se
 * desincronicen. Devuelve cuántas tiendas se actualizaron.
 */
export async function restablecerPasswordTienda(telefono: string, nueva: string): Promise<number> {
  const err = errorLongitudPassword(nueva);
  if (err) throw new Error(err);
  const tel = soloDigitos(telefono);
  if (!tel) throw new Error('La tienda no tiene celular');
  const snap = await get(dbRef(db, 'tiendas'));
  if (!snap.exists()) throw new Error('No hay tiendas');
  const ids = Object.entries(snap.val() as Record<string, any>)
    .filter(([, t]) => soloDigitos(t?.telefono) === tel)
    .map(([id]) => id);
  if (!ids.length) throw new Error('No se encontró la cuenta');
  const hash = await hashPassword(nueva);
  const cambios: Record<string, string> = {};
  ids.forEach((id) => (cambios[`${id}/password`] = hash));
  await update(dbRef(db, 'tiendas'), cambios);
  return ids.length;
}
