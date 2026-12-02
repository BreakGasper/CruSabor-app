/**
 * Promoción del primer pago (plan mensual a $99 configurable). Reemplaza al antiguo "1 mes gratis":
 * ya NINGÚN pago suma meses extra. Se prueba la regla de prueba vigente, el pago manual del admin,
 * el pago automático (servidor) y los avisos a la tienda.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { __reset, __getAt } from './mocks/firebaseDb';
import { guardarSesionAdmin, cerrarSesionAdmin } from '@/utils/sessionAdmin';
import { pruebaVigenteSinPago, avisoEstadoTienda } from '@/composables/useMembresia';
import { registrarPago, calcularVigencia, aYMD } from '@/composables/useAdminTiendas';
import { cambiosParaPagoAprobado } from '@/services/pagos/logicaPago';

const HOY = new Date(2026, 8, 6); // 6 sep 2026
const enDias = (n: number) => aYMD(new Date(2026, 8, 6 + n));
const real = (n: number) => { const h = new Date(); return aYMD(new Date(h.getFullYear(), h.getMonth(), h.getDate() + n)); };
const prueba = (vigenteHasta: string, extra: Record<string, any> = {}) => ({
  nombreTienda: 'Mi tienda',
  estatus: 'activa',
  membresia: { plan: 'prueba', vigenteHasta, ...extra },
});

beforeEach(() => {
  guardarSesionAdmin({ id: 'adm-1', nombre: 'Ana Admin', telefono: '3312345678', rol: 'superadmin', inicio: 'x' });
});
afterEach(() => {
  cerrarSesionAdmin();
  localStorage.clear();
});

describe('prueba vigente sin pago (puede pagar antes de que venza)', () => {
  it('aplica con la prueba vigente (incluido el último día) y sin pagos previos', () => {
    expect(pruebaVigenteSinPago(prueba(enDias(10)), HOY)).toBe(true);
    expect(pruebaVigenteSinPago(prueba(enDias(0)), HOY)).toBe(true);
  });

  it('no aplica con la prueba terminada, con un pago previo, en otros planes o sin membresía', () => {
    expect(pruebaVigenteSinPago(prueba(enDias(-1)), HOY)).toBe(false);
    expect(pruebaVigenteSinPago(prueba(enDias(10), { ultimoPago: { fecha: 'x', monto: 1, metodo: 'Efectivo' } }), HOY)).toBe(false);
    expect(pruebaVigenteSinPago({ estatus: 'activa', membresia: { plan: 'mensual', vigenteHasta: enDias(10) } }, HOY)).toBe(false);
    expect(pruebaVigenteSinPago({ estatus: 'activa' }, HOY)).toBe(false);
    expect(pruebaVigenteSinPago(null, HOY)).toBe(false);
    expect(pruebaVigenteSinPago({ ...prueba(enDias(10)), estatus: 'bloqueada' } as any, HOY)).toBe(false);
  });

  it('calcularVigencia: el pago se suma al fin de la prueba, sin meses extra', () => {
    expect(calcularVigencia('2026-09-21', 'mensual', HOY)).toEqual({ desde: '2026-09-21', hasta: '2026-10-21' });
    expect(calcularVigencia('2026-09-21', 'anual', HOY)).toEqual({ desde: '2026-09-21', hasta: '2027-09-21' });
  });
});

describe('avisos a la tienda durante la prueba', () => {
  it('ya no prometen meses gratis, hablan del precio de promoción', () => {
    for (const dias of [12, 3]) {
      const a = avisoEstadoTienda(prueba(enDias(dias)), HOY)!;
      expect(a.detalle).not.toContain('mes gratis');
      expect(a.detalle).toContain('promoción');
    }
  });

  it('una vez terminada la prueba no se menciona la promoción', () => {
    const vencida = avisoEstadoTienda(prueba(enDias(-2)), HOY)!;
    expect(vencida.detalle).not.toContain('gratis');
  });
});

describe('pago manual (administrador)', () => {
  beforeEach(() => __reset({ tiendas: { t1: prueba(real(10)), t2: prueba(real(-5)) } }));
  const t = (id: string) => ({ ...__getAt(`tiendas/${id}`), tiendaId: id });

  it('primer pago en prueba: vigencia = fin de la prueba + 1 mes, sin mes gratis', async () => {
    const pago = await registrarPago(t('t1'), { monto: 99, metodo: 'Efectivo', plan: 'mensual' });
    const esperado = calcularVigencia(real(10), 'mensual').hasta;
    expect(pago.vigenteHasta).toBe(esperado);
    expect((pago as any).mesesGratis).toBeUndefined();
    expect(__getAt('tiendas/t1/membresia/vigenteHasta')).toBe(esperado);
    expect(__getAt('tiendas/t1/membresia/plan')).toBe('mensual');
    expect(Object.values(__getAt('tiendas/t1/pagosMembresia') as any)[0]).toMatchObject({ monto: 99 });
  });

  it('con la prueba vencida: desde hoy, sin mes gratis', async () => {
    const vencida = await registrarPago(t('t2'), { monto: 99, metodo: 'Efectivo', plan: 'mensual' });
    expect((vencida as any).mesesGratis).toBeUndefined();
    expect(vencida.vigenteHasta).toBe(calcularVigencia(real(-5), 'mensual').hasta);
  });
});

describe('pago automático (servidor, Mercado Pago)', () => {
  const AHORA = new Date('2026-09-06T18:00:00Z');
  const base = { intento: { id: 'i1', plan: 'mensual' as const, monto: 99 }, mpPago: { id: 987, transaction_amount: 99 }, config: {}, ahora: AHORA, pagoId: 'p1', historialId: 'h1' };

  it('primer pago en prueba no suma mes gratis ni lo anota', () => {
    const r = cambiosParaPagoAprobado({ ...base, tiendaId: 't1', tienda: { estatus: 'activa', membresia: { plan: 'prueba', vigenteHasta: '2026-09-20' } } });
    expect(r.cambios['tiendas/t1/membresia/vigenteHasta']).toBe('2026-10-20');
    expect(r.pago).toMatchObject({ vigenteDesde: '2026-09-20', vigenteHasta: '2026-10-20', monto: 99 });
    expect((r.pago as any).mesesGratis).toBeUndefined();
  });
});
