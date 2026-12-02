/** Lógica pura de la vista "Agenda" semanal. Todo con strings AAAA-MM-DD (sin zonas horarias). */
import type { Cita } from './tipos';

const aUtc = (f: string) => {
  const [y, m, d] = f.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const aFecha = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Suma días a una fecha AAAA-MM-DD (cruza mes/año) */
export const sumarDias = (fecha: string, dias: number): string => aFecha(aUtc(fecha) + dias * 86400000);

/** Lunes de la semana que contiene la fecha */
export function lunesDe(fecha: string): string {
  const dow = new Date(aUtc(fecha)).getUTCDay(); // 0 = domingo
  return sumarDias(fecha, -((dow + 6) % 7));
}

/** Los 7 días (lun–dom) de la semana de la fecha */
export const semanaDe = (fecha: string): string[] => {
  const l = lunesDe(fecha);
  return Array.from({ length: 7 }, (_, i) => sumarDias(l, i));
};

export const esCitaCancelada = (c: Pick<Cita, 'estado'>) => c.estado === 'cancelada' || c.estado === 'rechazada';

/** Orden por hora de inicio, luego fin, luego id */
export const porHora = (a: Cita, b: Cita) => a.inicio.localeCompare(b.inicio) || a.fin.localeCompare(b.fin) || a.id.localeCompare(b.id);

export interface DiaAgenda {
  fecha: string;
  esHoy: boolean;
  citas: Cita[];
}

/** Agrupa las citas por día de la semana de `fecha`; excluye canceladas/rechazadas salvo `verCanceladas` */
export function agendaDeSemana(citas: Cita[], fecha: string, hoy: string, verCanceladas = false): DiaAgenda[] {
  return semanaDe(fecha).map((f) => ({
    fecha: f,
    esHoy: f === hoy,
    citas: citas.filter((c) => c.fecha === f && (verCanceladas || !esCitaCancelada(c))).sort(porHora),
  }));
}
