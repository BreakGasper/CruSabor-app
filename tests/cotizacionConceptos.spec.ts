/** Cotización con renglones (concepto, cantidad, precio unitario): cálculo, validación, guardado y pantallas */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { __reset, __getAt } from './mocks/firebaseDb';
import { PRECIO_MAX } from '@/modules/servicios/catalogo';
import { normalizarConceptos, parsearNumero } from '@/modules/servicios/conceptos';
import { totalConceptos, importeConcepto, validarRespuesta, responderCotizacion, MAX_CONCEPTOS } from '@/modules/servicios/cotizaciones';
import ResponderCotizacionModal from '@/modules/servicios/components/ResponderCotizacionModal.vue';
import ConceptosCotizacion from '@/modules/servicios/components/ConceptosCotizacion.vue';
import type { Cotizacion } from '@/modules/servicios/tipos';

const T = 'tC';
const AHORA = new Date('2026-12-01T18:00:00Z');
const VENCE = '2026-12-08';
const r = (concepto: string, cantidad: number, precio: number) => ({ concepto, cantidad, precio });

beforeEach(() => {
  __reset({ cotizaciones: { [T]: { k1: { estado: 'pendiente', servicioNombre: 'Pastel', clienteId: 'c1', creadaEn: '2026-12-01T10:00:00Z', historial: {} } } } });
});

describe('totalConceptos', () => {
  it('suma en centavos sin errores de flotantes', () => {
    expect(totalConceptos([r('a', 3, 0.1)])).toBe(0.3); // 0.1 × 3 = 0.30000000000000004
    expect(totalConceptos([r('a', 3, 19.99)])).toBe(59.97); // 19.99 × 3 = 59.97000000000001
    expect(totalConceptos([r('a', 1.1, 3), r('b', 0.1, 0.2)])).toBe(3.32);
    expect(importeConcepto(r('a', 0.5, 0.01))).toBe(0.01);
  });
  it('vacío es cero', () => {
    expect(totalConceptos([])).toBe(0);
    expect(totalConceptos()).toBe(0);
  });
});

describe('validarRespuesta con conceptos', () => {
  const v = (conceptos: any[], extra: Record<string, any> = {}) => validarRespuesta({ precio: 0, conceptos, venceEl: VENCE, ...extra }, '2026-12-01');
  it('válido: no pide el precio total', () => {
    expect(v([r('Pastel', 2, 10)])).toEqual({});
  });
  it('máximo 20 renglones', () => {
    expect(v(Array.from({ length: MAX_CONCEPTOS }, () => r('x', 1, 1)))).toEqual({});
    expect(v(Array.from({ length: MAX_CONCEPTOS + 1 }, () => r('x', 1, 1))).conceptos).toMatch(/Máximo 20/);
  });
  it('concepto vacío o de más de 80 caracteres', () => {
    expect(v([r('   ', 1, 1)]).concepto_0).toBeTruthy();
    expect(v([r('x'.repeat(80), 1, 1)]).concepto_0).toBeUndefined();
    expect(v([r('ok', 1, 1), r('x'.repeat(81), 1, 1)]).concepto_1).toMatch(/80/);
  });
  it('cantidad > 0, ≤ 9999 y hasta 2 decimales', () => {
    expect(v([r('a', 0, 1)]).cantidad_0).toBeTruthy();
    expect(v([r('a', -1, 1)]).cantidad_0).toBeTruthy();
    expect(v([r('a', 9999, 1)]).cantidad_0).toBeUndefined();
    expect(v([r('a', 10000, 1)]).cantidad_0).toBeTruthy();
    expect(v([r('a', 1.25, 1)]).cantidad_0).toBeUndefined();
    expect(v([r('a', 1.255, 1)]).cantidad_0).toMatch(/2 decimales/);
    expect(v([r('a', NaN, 1)]).cantidad_0).toBeTruthy();
  });
  it('precio > 0 y ≤ PRECIO_MAX; importe y total también', () => {
    expect(v([r('a', 1, 0)]).precio_0).toBeTruthy();
    expect(v([r('a', 1, PRECIO_MAX)])).toEqual({});
    expect(v([r('a', 1, PRECIO_MAX + 1)]).precio_0).toBeTruthy();
    expect(v([r('a', 2, PRECIO_MAX)]).precio_0).toMatch(/importe/);
    expect(v([r('a', 1, PRECIO_MAX), r('b', 1, 1)]).conceptos).toMatch(/total/);
  });
  it('precio unitario mínimo 0.01 y hasta 2 decimales; el total debe ser mayor a cero', () => {
    expect(v([r('a', 1, 0.004)]).precio_0).toMatch(/Mínimo/);
    expect(v([r('a', 1, 0.01)])).toEqual({});
    expect(v([r('a', 1, 1.005)]).precio_0).toMatch(/2 decimales/);
    expect(v([r('a', 1, NaN)]).precio_0).toMatch(/número válido/);
    expect(v([r('a', NaN, 1)]).cantidad_0).toMatch(/número válido/);
    expect(v([r('a', 0.01, 0.01)]).conceptos).toMatch(/total debe ser mayor a cero/); // 0.0001 → $0.00
    expect(v([null as any]).concepto_0).toBeTruthy(); // tipos raros no lanzan
  });
  it('sin conceptos sigue exigiendo el precio', () => {
    expect(validarRespuesta({ precio: 0, venceEl: VENCE }, '2026-12-01').precio).toBeTruthy();
    expect(validarRespuesta({ precio: 0, conceptos: [], venceEl: VENCE }, '2026-12-01').precio).toBeTruthy();
    expect(validarRespuesta({ precio: 100, venceEl: VENCE }, '2026-12-01')).toEqual({});
  });
});

describe('responderCotizacion con conceptos', () => {
  const resp = () => __getAt(`cotizaciones/${T}/k1/respuesta`);
  it('guarda el total calculado y normaliza los renglones', async () => {
    await responderCotizacion(T, 'k1', { precio: 1, conceptos: [r('  Pastel  ', 3, 19.99), r('Velas', 1.5, 10)], venceEl: VENCE }, AHORA);
    expect(resp().conceptos).toEqual([r('Pastel', 3, 19.99), r('Velas', 1.5, 10)]);
    expect(resp().precio).toBe(74.97); // 59.97 + 15
    expect(__getAt(`cotizaciones/${T}/k1/estado`)).toBe('cotizada');
  });
  it('ignora el precio manual cuando hay conceptos', async () => {
    await responderCotizacion(T, 'k1', { precio: 999999, conceptos: [r('a', 2, 50)], venceEl: VENCE }, AHORA);
    expect(resp().precio).toBe(100);
  });
  it('sin conceptos funciona como antes (y no guarda el campo)', async () => {
    await responderCotizacion(T, 'k1', { precio: 450.456, venceEl: VENCE }, AHORA);
    expect(resp().precio).toBe(450.46);
    expect(resp()).not.toHaveProperty('conceptos');
  });
  it('no lanza TypeError con un concepto que no es texto', async () => {
    await expect(responderCotizacion(T, 'k1', { precio: 0, conceptos: [{ concepto: null as any, cantidad: 1, precio: 1 }], venceEl: VENCE }, AHORA)).rejects.toThrow(/concepto/i);
  });
  it('rechaza renglones inválidos sin cambiar el estado', async () => {
    await expect(responderCotizacion(T, 'k1', { precio: 0, conceptos: [r('', 1, 1)], venceEl: VENCE }, AHORA)).rejects.toThrow(/concepto/i);
    expect(__getAt(`cotizaciones/${T}/k1/estado`)).toBe('pendiente');
  });
});

describe('ResponderCotizacionModal: desglosar en conceptos', () => {
  const cot = { id: 'k1', tiendaId: T, servicioNombre: 'Pastel de boda', clienteNombre: 'Ana' } as Cotizacion;
  const abrir = () => mount(ResponderCotizacionModal, { props: { visible: true, cotizacion: cot } });
  const t = (w: any, id: string) => w.find(`[data-testid="${id}"]`);

  it('por defecto muestra solo el precio total y manda el flujo de siempre', async () => {
    const w = abrir();
    expect(t(w, 'resp-precio').exists()).toBe(true);
    expect(t(w, 'resp-concepto-0').exists()).toBe(false);
    await t(w, 'resp-precio').setValue('450');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(resp()).toMatchObject({ precio: 450 });
    expect(resp()).not.toHaveProperty('conceptos');
    expect(w.emitted('saved')).toBeTruthy();
  });
  const resp = () => __getAt(`cotizaciones/${T}/k1/respuesta`);

  it('al desglosar oculta el precio total y empieza con un renglón con el servicio', async () => {
    const w = abrir();
    await t(w, 'resp-desglosar').trigger('click');
    expect(t(w, 'resp-precio').exists()).toBe(false);
    expect((t(w, 'resp-concepto-0').element as HTMLInputElement).value).toBe('Pastel de boda');
    expect((t(w, 'resp-cantidad-0').element as HTMLInputElement).value).toBe('1');
    expect(t(w, 'resp-cantidad-0').attributes('inputmode')).toBe('decimal');
    expect(t(w, 'resp-precio-unit-0').attributes('inputmode')).toBe('decimal');
    expect(t(w, 'resp-total').text()).toContain('$0');
  });

  it('agrega y quita renglones (mínimo 1, máximo 20) y el total cambia en vivo', async () => {
    const w = abrir();
    await t(w, 'resp-desglosar').trigger('click');
    await t(w, 'resp-precio-unit-0').setValue('19.99');
    await t(w, 'resp-cantidad-0').setValue('3');
    expect(t(w, 'resp-importe-0').text()).toBe('$59.97');
    expect(t(w, 'resp-total').text()).toContain('$59.97');
    await t(w, 'resp-agregar-concepto').trigger('click');
    await t(w, 'resp-precio-unit-1').setValue('10,5');
    expect(t(w, 'resp-total').text()).toContain('$70.47');
    await t(w, 'resp-quitar-0').trigger('click');
    expect(t(w, 'resp-total').text()).toContain('$10.5');
    expect(t(w, 'resp-quitar-0').attributes('disabled')).toBeDefined(); // último renglón: no se quita
    for (let i = 0; i < 25; i++) await t(w, 'resp-agregar-concepto').trigger('click');
    expect(w.findAll('[data-testid^="resp-renglon-"]')).toHaveLength(20);
    expect(t(w, 'resp-agregar-concepto').attributes('disabled')).toBeDefined();
  });

  it('envía los conceptos y el total calculado', async () => {
    const w = abrir();
    await t(w, 'resp-desglosar').trigger('click');
    await t(w, 'resp-concepto-0').setValue('Pastel');
    await t(w, 'resp-cantidad-0').setValue('3');
    await t(w, 'resp-precio-unit-0').setValue('19.99');
    await t(w, 'resp-agregar-concepto').trigger('click');
    await t(w, 'resp-concepto-1').setValue('Velas');
    await t(w, 'resp-precio-unit-1').setValue('10');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(resp().conceptos).toEqual([r('Pastel', 3, 19.99), r('Velas', 1, 10)]);
    expect(resp().precio).toBe(69.97);
    expect(w.emitted('saved')).toBeTruthy();
  });

  it('errores por renglón y no envía', async () => {
    const w = abrir();
    await t(w, 'resp-desglosar').trigger('click');
    await t(w, 'resp-concepto-0').setValue('');
    await t(w, 'resp-cantidad-0').setValue('0');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('Escribe el concepto');
    expect(w.text()).toContain('Escribe una cantidad mayor a cero');
    expect(w.text()).toContain('Mínimo $0.01');
    expect(__getAt(`cotizaciones/${T}/k1/estado`)).toBe('pendiente');
    expect(w.emitted('saved')).toBeFalsy();
  });

  it('apagar el interruptor no cambia lo escrito: vuelve al precio total', async () => {
    const w = abrir();
    await t(w, 'resp-desglosar').trigger('click');
    await t(w, 'resp-desglosar').trigger('click');
    expect(t(w, 'resp-precio').exists()).toBe(true);
    expect(t(w, 'resp-concepto-0').exists()).toBe(false);
  });
});

describe('ConceptosCotizacion (vista de la respuesta)', () => {
  it('muestra concepto, cantidad × precio e importe', () => {
    const w = mount(ConceptosCotizacion, { props: { conceptos: [r('Pastel', 3, 19.99), r('Velas', 0.5, 100)] } });
    const f = w.findAll('li');
    expect(f).toHaveLength(2);
    expect(f[0].text().replace(/\s+/g, '')).toBe('Pastel3×$19.99$59.97');
    expect(f[1].text().replace(/\s+/g, '')).toBe('Velas0.5×$100$50');
  });
  it('sin conceptos no pinta nada; acepta el objeto que devuelve la base', () => {
    expect(mount(ConceptosCotizacion, { props: { conceptos: undefined } }).find('[data-testid="conceptos"]').exists()).toBe(false);
    expect(mount(ConceptosCotizacion, { props: { conceptos: [] } }).find('[data-testid="conceptos"]').exists()).toBe(false);
    expect(mount(ConceptosCotizacion, { props: { conceptos: { 0: r('A', 1, 5) } as any } }).findAll('li')).toHaveLength(1);
  });
});

describe('normalizarConceptos', () => {
  it('array con huecos y basura', () => {
    expect(normalizarConceptos([null, r('A', 1, 5), undefined, 7, { concepto: 3 }, { concepto: '  ' }])).toEqual([r('A', 1, 5)]);
  });
  it('objeto disperso de la base', () => {
    expect(normalizarConceptos({ '0': r('A', 1, 5), '2': r('C', 2, 3) })).toEqual([r('A', 1, 5), r('C', 2, 3)]);
  });
  it('fuerza números finitos y tolera valores raros', () => {
    expect(normalizarConceptos([{ concepto: 'A', cantidad: 'x', precio: Infinity }])).toEqual([r('A', 0, 0)]);
    expect(normalizarConceptos(undefined)).toEqual([]);
    expect(normalizarConceptos('texto')).toEqual([]);
    expect(normalizarConceptos(null)).toEqual([]);
  });
});

describe('parsearNumero', () => {
  it.each([
    ['100', 100],
    ['$100', 100],
    [' 1 000 ', 1000],
    ['1,000.50', 1000.5],
    ['1.000,50', 1000.5],
    ['1,000', 1000],
    ['1,000,000', 1000000],
    ['1.000.000', 1000000],
    ['10,5', 10.5],
    ['10.5', 10.5],
    ['0,25', 0.25],
    ['', 0],
  ])('%s -> %s', (t, n) => expect(parsearNumero(t)).toBe(n));
  it.each(['1e3', '0x10', 'abc', '-5', '1,00,0', '1.2.3', '1,5.5,5', '12a'])('%s -> NaN', (t) => expect(parsearNumero(t)).toBeNaN());
});

describe('ResponderCotizacionModal: validación y accesibilidad', () => {
  const cot = { id: 'k1', tiendaId: T, servicioNombre: 'Pastel', clienteNombre: 'Ana' } as Cotizacion;
  const abrir = () => mount(ResponderCotizacionModal, { props: { visible: true, cotizacion: cot }, attachTo: document.body });
  const t = (w: any, id: string) => w.find(`[data-testid="${id}"]`);

  it('«1e3» y «0x10» dan «Escribe un número válido», no «mayor a cero»', async () => {
    const w = abrir();
    await t(w, 'resp-desglosar').trigger('click');
    await t(w, 'resp-cantidad-0').setValue('1e3');
    await t(w, 'resp-precio-unit-0').setValue('0x10');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(w.text().match(/Escribe un número válido/g)).toHaveLength(2);
    expect(w.text()).not.toContain('mayor a cero');
    w.unmount();
  });

  it('acepta «$1,000.50» como precio unitario', async () => {
    const w = abrir();
    await t(w, 'resp-desglosar').trigger('click');
    await t(w, 'resp-precio-unit-0').setValue('$1,000.50');
    expect(t(w, 'resp-total').text()).toContain('$1,000.5');
    w.unmount();
  });

  it('errores con id, aria-invalid, aria-describedby y role=alert; el foco va al primer campo inválido', async () => {
    const w = abrir();
    await t(w, 'resp-desglosar').trigger('click');
    await t(w, 'resp-concepto-0').setValue('');
    await w.find('form').trigger('submit');
    await flushPromises();
    const concepto = t(w, 'resp-concepto-0');
    expect(concepto.attributes('aria-invalid')).toBe('true');
    const id = concepto.attributes('aria-describedby')!;
    const err = w.find(`#${id}`);
    expect(err.exists()).toBe(true);
    expect(err.attributes('role')).toBe('alert');
    expect(document.activeElement).toBe(concepto.element);
    expect(t(w, 'resp-cantidad-0').attributes('aria-invalid')).toBeUndefined();
    w.unmount();
  });

  it('al agregar un renglón enfoca su campo Concepto; etiquetas visibles; el botón switch tiene texto fijo', async () => {
    const w = abrir();
    const sw = t(w, 'resp-desglosar');
    const texto = sw.text();
    expect(sw.attributes('aria-checked')).toBe('false');
    await sw.trigger('click');
    expect(sw.text()).toBe(texto);
    expect(sw.attributes('aria-checked')).toBe('true');
    expect(w.find('label[for="resp-in-concepto-0"]').text()).toBe('Concepto');
    expect(w.find('label[for="resp-in-cantidad-0"]').text()).toBe('Cant.');
    expect(w.find('label[for="resp-in-precio-0"]').text()).toBe('Precio');
    await t(w, 'resp-agregar-concepto').trigger('click');
    await flushPromises();
    expect(document.activeElement).toBe(t(w, 'resp-concepto-1').element);
    w.unmount();
  });
});
