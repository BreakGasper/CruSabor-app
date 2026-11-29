/**
 * Borradores de formularios: lo que se lleva capturado sobrevive a salir de la app un momento.
 *
 * En el celular, al irse a otra app el navegador puede descartar la pestaña para liberar memoria; al volver la página
 * se recarga y el formulario aparecía vacío. Los textos se guardan en `localStorage` y las fotos elegidas (que son
 * archivos locales, no URLs) en IndexedDB. Todo queda SOLO en el teléfono, no se envía a ningún servidor, y caduca solo.
 *
 * Nunca guardes aquí contraseñas ni datos de pago: cada formulario decide qué campos entrega.
 */

const PREFIJO = 'borrador:';
const BD = 'crustore-borradores';
const ALMACEN = 'archivos';
export const DIAS_VIGENCIA = 7;

export interface Borrador<T = any> {
  datos: T;
  archivos: Record<string, File>;
  guardadoEn: number;
}

interface Registro {
  v: 1;
  t: number;
  datos: unknown;
  campos: string[]; // nombres de los archivos guardados en IndexedDB
}

const leerLS = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};

function abrirBD(): Promise<IDBDatabase | null> {
  return new Promise((ok) => {
    try {
      if (typeof indexedDB === 'undefined') return ok(null);
      const r = indexedDB.open(BD, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ALMACEN);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
    } catch {
      ok(null);
    }
  });
}

const llaveArchivo = (clave: string, campo: string) => `${clave}|${campo}`;

/** Los bytes de un archivo (ArrayBuffer sobrevive en cualquier navegador; un File/Blob guardado directo, no siempre) */
function bytesDe(f: Blob): Promise<ArrayBuffer> {
  if (typeof f.arrayBuffer === 'function') return f.arrayBuffer();
  return new Promise((ok, mal) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as ArrayBuffer);
    r.onerror = () => mal(r.error);
    r.readAsArrayBuffer(f);
  });
}

async function ponerArchivos(clave: string, archivos: Record<string, File>, anteriores: string[]): Promise<void> {
  if (!Object.keys(archivos).length && !anteriores.length) return; // nada que tocar en IndexedDB
  const bytes: Record<string, ArrayBuffer> = {};
  try {
    for (const [campo, f] of Object.entries(archivos)) bytes[campo] = await bytesDe(f);
  } catch {
    return;
  }
  const bd = await abrirBD();
  if (!bd) return;
  await new Promise<void>((fin) => {
    try {
      const tx = bd.transaction(ALMACEN, 'readwrite');
      const alm = tx.objectStore(ALMACEN);
      for (const campo of anteriores) if (!(campo in archivos)) alm.delete(llaveArchivo(clave, campo));
      for (const [campo, f] of Object.entries(archivos)) alm.put({ nombre: f.name, tipo: f.type, bytes: bytes[campo] }, llaveArchivo(clave, campo));
      tx.oncomplete = () => fin();
      tx.onerror = () => fin();
      tx.onabort = () => fin();
    } catch {
      fin();
    }
  });
  bd.close();
}

async function quitarArchivos(clave: string, campos: string[]): Promise<void> {
  if (!campos.length) return;
  await ponerArchivos(clave, {}, campos);
}

async function leerArchivos(clave: string, campos: string[]): Promise<Record<string, File>> {
  const salida: Record<string, File> = {};
  if (!campos.length) return salida;
  const bd = await abrirBD();
  if (!bd) return salida;
  await Promise.all(
    campos.map(
      (campo) =>
        new Promise<void>((fin) => {
          try {
            const r = bd.transaction(ALMACEN, 'readonly').objectStore(ALMACEN).get(llaveArchivo(clave, campo));
            r.onsuccess = () => {
              const v = r.result as { nombre: string; tipo: string; bytes: ArrayBuffer } | undefined;
              if (v?.bytes) salida[campo] = new File([v.bytes], v.nombre || campo, { type: v.tipo });
              fin();
            };
            r.onerror = () => fin();
          } catch {
            fin();
          }
        }),
    ),
  );
  bd.close();
  return salida;
}

function registro(clave: string): Registro | null {
  const crudo = leerLS(PREFIJO + clave);
  if (!crudo) return null;
  try {
    const r = JSON.parse(crudo) as Registro;
    return r && r.v === 1 && typeof r.t === 'number' ? r : null;
  } catch {
    return null;
  }
}

/** Guarda (o reemplaza) el borrador de `clave` */
export async function guardarBorrador(clave: string, datos: unknown, archivos: Record<string, File> = {}): Promise<void> {
  const previo = registro(clave);
  const campos = Object.keys(archivos);
  try {
    localStorage.setItem(PREFIJO + clave, JSON.stringify({ v: 1, t: Date.now(), datos, campos } satisfies Registro));
  } catch {
    return; // sin espacio o sin almacenamiento: el formulario sigue funcionando igual, solo sin borrador
  }
  await ponerArchivos(clave, archivos, previo?.campos ?? []);
}

/** El borrador de `clave`, o null si no hay, está dañado o ya caducó (se borra solo) */
export async function leerBorrador<T = any>(clave: string, diasVigencia = DIAS_VIGENCIA): Promise<Borrador<T> | null> {
  const r = registro(clave);
  if (!r) return null;
  if (Date.now() - r.t > diasVigencia * 86_400_000) {
    await borrarBorrador(clave);
    return null;
  }
  return { datos: r.datos as T, archivos: await leerArchivos(clave, r.campos ?? []), guardadoEn: r.t };
}

export async function borrarBorrador(clave: string): Promise<void> {
  const r = registro(clave);
  try {
    localStorage.removeItem(PREFIJO + clave);
  } catch {
    /* nada */
  }
  await quitarArchivos(clave, r?.campos ?? []);
}

export const hayBorrador = (clave: string): boolean => registro(clave) !== null;
