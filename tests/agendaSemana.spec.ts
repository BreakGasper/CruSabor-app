import { describe, it, expect } from 'vitest';
import { agendaDeSemana, lunesDe, semanaDe, sumarDias } from '@/modules/servicios/agendaSemana';
import type { Cita } from '@/modules/servicios/tipos';

const cita = (id: string, fecha: string, inicio: string, estado: Cita['estado'] = 'confirmada'): Cita =>
  ({ id, fecha, inicio, fin: inicio, estado, servicioNombre: 's', clienteNombre: 'c' }) as Cita;

describe('agendaSemana', () => {
  it('lunes de cualquier día de la semana (2026-12-02 es miércoles)', () => {
    expect(lunesDe('2026-12-02')).toBe('2026-11-30');
    expect(lunesDe('2026-11-30')).toBe('2026-11-30');
    expect(lunesDe('2026-12-06')).toBe('2026-11-30'); // domingo
  });
  it('semana que cruza mes y año', () => {
    expect(semanaDe('2026-12-31')[0]).toBe('2026-12-28');
    expect(semanaDe('2026-12-31')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
  });
  it('agrupa, ordena por hora, resalta hoy y excluye canceladas', () => {
    const citas = [cita('a', '2026-12-02', '15:00'), cita('b', '2026-12-02', '09:00'), cita('c', '2026-12-02', '10:00', 'cancelada'), cita('d', '2026-12-09', '09:00')];
    const s = agendaDeSemana(citas, '2026-12-02', '2026-12-02');
    expect(s).toHaveLength(7);
    const mie = s.find((d) => d.fecha === '2026-12-02')!;
    expect(mie.esHoy).toBe(true);
    expect(mie.citas.map((c) => c.id)).toEqual(['b', 'a']);
    expect(s.flatMap((d) => d.citas).some((c) => c.id === 'd')).toBe(false);
    const con = agendaDeSemana(citas, '2026-12-02', '2026-12-02', true).find((d) => d.fecha === '2026-12-02')!;
    expect(con.citas.map((c) => c.id)).toEqual(['b', 'c', 'a']);
  });
});
