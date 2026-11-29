import { computed, ref } from 'vue';

/**
 * Instalar Crustore como icono en el teléfono (PWA).
 *
 *  - Android / Chrome: el navegador avisa con `beforeinstallprompt`; se guarda y se abre al tocar «Instalar».
 *  - iPhone / iPad: Safari no permite abrirlo desde la página, así que se muestran los pasos (Compartir › Agregar a inicio).
 *  - Si ya está instalada (se abrió como app) no se ofrece nada.
 */

const CLAVE_POSPUESTO = 'instalar-app-pospuesto';
const CLAVE_INSTALADA = 'instalar-app-instalada';
const DIAS_POSPUESTO = 14;

export type NavegadorIOS = 'safari' | 'chrome' | 'otro';
export type PlataformaInstalacion = 'ios' | 'ios-navegador-interno' | 'android' | 'otra';

const evento = ref<any>(null); // el aviso del navegador, listo para abrirse
const instalada = ref(false);
const instrucciones = ref(false); // ¿se están mostrando los pasos manuales?
const pasosDe = ref<'ios' | 'android' | null>(null); // pasos pedidos a propósito desde el menú (si no, los del aparato)
const pospuestoHasta = ref(0);
let escuchando = false;

const leer = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const guardar = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* sin almacenamiento: se ofrecerá de nuevo en la próxima visita */
  }
};

/** ¿Se abrió ya como app instalada (sin barra del navegador)? */
export function esModoApp(): boolean {
  try {
    return window.matchMedia?.('(display-mode: standalone)').matches === true || (navigator as any).standalone === true;
  } catch {
    return false;
  }
}

export function plataforma(ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''): PlataformaInstalacion {
  const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof document !== 'undefined' && 'ontouchend' in document);
  if (ios) {
    // Dentro de Facebook, Instagram, etc. no existe «Agregar a inicio»: hay que abrirla en Safari
    return /FBAN|FBAV|Instagram|Line\/|Messenger|TikTok|Snapchat|Twitter/i.test(ua) ? 'ios-navegador-interno' : 'ios';
  }
  if (/Android/i.test(ua)) return 'android';
  return 'otra';
}

/** En iPhone, qué navegador es: define dónde está el botón Compartir (Safari: abajo; Chrome: arriba a la derecha) */
export function navegadorIOS(ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''): NavegadorIOS {
  if (/CriOS/.test(ua)) return 'chrome';
  if (/FxiOS|EdgiOS|OPiOS|DuckDuckGo/.test(ua)) return 'otro';
  return /Safari/.test(ua) ? 'safari' : 'otro';
}

const esMovil = () => plataforma() !== 'otra';

function escuchar() {
  if (escuchando || typeof window === 'undefined') return;
  escuchando = true;
  instalada.value = leer(CLAVE_INSTALADA) === '1' || esModoApp();
  pospuestoHasta.value = Number(leer(CLAVE_POSPUESTO)) || 0;
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault(); // se abre cuando la persona lo pide, no antes
    evento.value = e;
  });
  window.addEventListener('appinstalled', () => {
    instalada.value = true;
    evento.value = null;
    instrucciones.value = false;
    guardar(CLAVE_INSTALADA, '1');
  });
}

export function useInstalarApp() {
  escuchar();

  /** ¿Tiene sentido ofrecer instalarla? (no instalada y, en móvil o con aviso del navegador) */
  const puedeOfrecer = computed(() => !instalada.value && !esModoApp() && (!!evento.value || esMovil()));
  const pospuesto = computed(() => Date.now() < pospuestoHasta.value);
  /** El aviso flotante: solo si se puede ofrecer y la persona no dijo «Ahora no» hace poco */
  const mostrarAviso = computed(() => puedeOfrecer.value && !pospuesto.value);

  /**
   * «Instalar»: si el navegador lo permite abre su cuadro; si no, muestra los pasos.
   * Devuelve 'aceptada' | 'rechazada' | 'instrucciones'.
   */
  async function instalar(): Promise<'aceptada' | 'rechazada' | 'instrucciones'> {
    const e = evento.value;
    if (e?.prompt) {
      try {
        await e.prompt();
        const r = await e.userChoice;
        evento.value = null; // el aviso solo se puede usar una vez
        if (r?.outcome === 'accepted') {
          instalada.value = true;
          guardar(CLAVE_INSTALADA, '1');
          return 'aceptada';
        }
        return 'rechazada';
      } catch {
        evento.value = null; // si falla, se cae a los pasos manuales
      }
    }
    pasosDe.value = null; // los del propio aparato
    instrucciones.value = true;
    return 'instrucciones';
  }

  /** Desde el menú: «Instalar en iPhone» muestra siempre los pasos; «Instalar en Android» abre el instalador si el navegador lo permite */
  async function instalarEn(destino: 'ios' | 'android'): Promise<void> {
    if (destino === 'android' && evento.value?.prompt) {
      await instalar();
      return;
    }
    pasosDe.value = destino;
    instrucciones.value = true;
  }

  function posponer(dias = DIAS_POSPUESTO) {
    pospuestoHasta.value = Date.now() + dias * 86_400_000;
    guardar(CLAVE_POSPUESTO, String(pospuestoHasta.value));
  }

  return {
    puedeOfrecer,
    mostrarAviso,
    instrucciones,
    instalada,
    plataforma: computed(() => plataforma()),
    navegador: computed(() => navegadorIOS()),
    instalar,
    posponer,
    cerrarInstrucciones: () => {
      instrucciones.value = false;
      pasosDe.value = null;
    },
    pasosDe,
    instalarEn,
    /** ¿Ya la tiene instalada o la abrió como app? (entonces el menú no ofrece instalar) */
    yaInstalada: computed(() => instalada.value || esModoApp()),
  };
}

/** Solo para pruebas: vuelve al estado inicial */
export function __reiniciarInstalarApp() {
  evento.value = null;
  instalada.value = false;
  instrucciones.value = false;
  pasosDe.value = null;
  pospuestoHasta.value = 0;
  escuchando = false;
}
