import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { swalMock } from './setup';

const obtenerTienda = vi.fn();
vi.mock('@/composables/useTiendas', () => ({ useTiendas: () => ({ obtenerTienda }) }));

import { compartirTicket, datosTicket, dibujarTicket, limpiarCacheLogos, logoDeTienda, puedeCompartirTicket } from '@/modules/servicios/ticketCotizacion';
import * as ticket from '@/modules/servicios/ticketCotizacion';
import BotonTicketCotizacion from '@/modules/servicios/components/BotonTicketCotizacion.vue';
import type { Cotizacion } from '@/modules/servicios/tipos';

const base = (o: Partial<Cotizacion> = {}): Cotizacion =>
  ({
    id: '-Nabcdef123456',
    tiendaId: 't1',
    tiendaNombre: 'Pastelería Lupita',
    tiendaTelefono: '5551234567',
    servicioId: 's1',
    servicioNombre: 'Pastel de boda',
    clienteId: 'c1',
    clienteNombre: 'Ana',
    clienteTelefono: '5559999999',
    descripcion: 'Quiero un pastel',
    imagenes: [],
    adomicilio: false,
    estado: 'cotizada',
    respuesta: { precio: 1500, descripcion: 'Tres pisos', condiciones: 'Anticipo 50%', venceEl: '2999-12-05', respondidaEn: '2026-12-01T10:00:00.000Z' },
    creadaEn: '2026-11-30T10:00:00.000Z',
    ...o,
  }) as Cotizacion;

function ctxFalso() {
  const textos: string[] = [];
  const base: any = {
    textos,
    measureText: (t: string) => ({ width: t.length * 10 }),
    fillText: (t: string) => textos.push(t),
  };
  return new Proxy(base, {
    get: (o, p) => (p in o ? o[p] : () => {}),
    set: (o, p, v) => ((o[p] = v), true),
  });
}

describe('puedeCompartirTicket', () => {
  it.each([
    ['cotizada', true],
    ['aceptada', true],
    ['completada', true],
    ['pendiente', false],
    ['en_revision', false],
    ['rechazada', false],
    ['vencida', false],
  ])('estado %s -> %s', (estado, esperado) => {
    expect(puedeCompartirTicket(base({ estado: estado as any }))).toBe(esperado);
  });
  it('cotizada vencida y sin respuesta -> false', () => {
    const c = base();
    c.respuesta!.venceEl = '2020-01-01';
    expect(puedeCompartirTicket(c)).toBe(false);
    expect(puedeCompartirTicket(base({ respuesta: undefined }))).toBe(false);
  });
});

describe('datosTicket', () => {
  it('título, folio, tienda y total', () => {
    expect(datosTicket(base()).titulo).toBe('COTIZACIÓN');
    expect(datosTicket(base({ estado: 'aceptada' })).titulo).toBe('COTIZACIÓN ACEPTADA');
    expect(datosTicket(base({ estado: 'completada' })).titulo).toBe('SERVICIO COMPLETADO');
    const d = datosTicket(base(), { nombreTienda: 'Otra', telefono: '111' });
    expect(d.folio).toBe('123456');
    expect(d.tienda).toBe('Otra');
    expect(d.telefonoTienda).toBe('111');
    expect(d.total).toBe('$1,500.00');
    expect(d.pie).toBe('Este ticket no es un comprobante fiscal');
  });
  it('sin conceptos: una fila con el servicio, cantidad 1 y el precio total; sin subtotal', () => {
    const d = datosTicket(base());
    expect(d.filas).toEqual([{ producto: 'Pastel de boda', cantidad: '1', precio: '$1,500.00', importe: '$1,500.00' }]);
  });
  it('con conceptos: una fila por concepto y sin SUBTOTAL (solo total)', () => {
    const c = base();
    c.respuesta!.conceptos = [
      { concepto: 'Pastel', cantidad: 2, precio: 19.99 },
      { concepto: 'Velas', cantidad: 0.5, precio: 100 },
    ];
    c.respuesta!.precio = 89.98;
    const d = datosTicket(c);
    expect(d.filas).toEqual([
      { producto: 'Pastel', cantidad: '2', precio: '$19.99', importe: '$39.98' },
      { producto: 'Velas', cantidad: '0.5', precio: '$100.00', importe: '$50.00' },
    ]);
    expect(d).not.toHaveProperty('subtotal');
    expect(d.total).toBe('$89.98');
    c.respuesta!.conceptos = [{ concepto: 'Pastel', cantidad: 3, precio: 19.99 }];
    c.respuesta!.precio = 59.97;
    const u = datosTicket(c);
    expect(u.filas).toHaveLength(1);
    expect(u.filas[0].importe).toBe('$59.97');
  });
  it('condiciones recortadas a 90 caracteres; el resto no entra al ticket', () => {
    const d = datosTicket(base({ descripcion: 'x'.repeat(400) }));
    expect(d).not.toHaveProperty('solicitud');
    expect(d).not.toHaveProperty('descripcion');
    const c = base();
    c.respuesta!.condiciones = 'y'.repeat(300);
    const l = datosTicket(c).condiciones;
    expect(Array.from(l).length).toBe(90);
    expect(l.endsWith('…')).toBe(true);
  });
  it('conceptos con huecos o basura se normalizan; sin renglones válidos: fila única', () => {
    const c = base();
    c.respuesta!.conceptos = [null, { concepto: 'Velas', cantidad: 'x', precio: 10 }, { concepto: 5, cantidad: 1, precio: 1 }] as any;
    expect(datosTicket(c).filas).toEqual([{ producto: 'Velas', cantidad: '0', precio: '$10.00', importe: '$0.00' }]);
    c.respuesta!.conceptos = [null, 3, { cantidad: 1 }] as any;
    expect(datosTicket(c).filas).toEqual([{ producto: 'Pastel de boda', cantidad: '1', precio: '$1,500.00', importe: '$1,500.00' }]);
  });
  it('vigencia y vencida', () => {
    expect(datosTicket(base()).vigencia).toMatch(/^Vigente hasta .*2999/);
    const c = base();
    c.respuesta!.venceEl = '2020-01-01';
    const d = datosTicket(c);
    expect(d.estado).toBe('vencida');
  });
  it('no incluye dirección, teléfono del cliente ni la solicitud', () => {
    const d = JSON.stringify(datosTicket(base({ adomicilio: true, direccion: 'Calle 1' })));
    expect(d).not.toContain('Calle 1');
    expect(d).not.toContain('5559999999');
    expect(d).not.toContain('Quiero un pastel');
    expect(d).not.toContain('Tres pisos');
    const c = base();
    c.respuesta!.condiciones = undefined;
    expect(datosTicket(c).condiciones).toBe('');
  });
});

describe('dibujarTicket', () => {
  it('dibuja tienda y total; escala a 1440 de ancho', () => {
    const ctx = ctxFalso();
    const canvas = { width: 0, height: 0 } as any;
    dibujarTicket(canvas, datosTicket(base()), null, ctx);
    expect(ctx.textos).toContain('Pastelería Lupita');
    expect(ctx.textos).toContain('$1,500.00');
    expect(ctx.textos).toContain('TOTAL');
    expect(canvas.width).toBe(1440);
  });
  it('dibuja encabezados de columnas y cada renglón; nunca SUBTOTAL', () => {
    const c = base();
    c.respuesta!.conceptos = [
      { concepto: 'Pastel', cantidad: 2, precio: 19.99 },
      { concepto: 'Velas', cantidad: 1, precio: 10 },
    ];
    c.respuesta!.precio = 49.98;
    const ctx = ctxFalso();
    dibujarTicket({} as any, datosTicket(c), null, ctx);
    for (const t of ['Producto', 'Cant.', 'Precio', 'Importe', 'Pastel', 'Velas', '$19.99', '$39.98', '$10.00', 'TOTAL', '$49.98']) expect(ctx.textos).toContain(t);
    expect(ctx.textos).not.toContain('SUBTOTAL');
    const uno = ctxFalso();
    dibujarTicket({} as any, datosTicket(base()), null, uno);
    expect(uno.textos).toContain('Pastel de boda');
  });
  it('no dibuja solicitud, detalle, modalidad ni estado como fila', () => {
    const ctx = ctxFalso();
    dibujarTicket({} as any, datosTicket(base()), null, ctx);
    for (const t of ['Solicitud', 'Detalle', 'Modalidad', 'Estado', 'Servicio']) expect(ctx.textos).not.toContain(t);
  });
  it('el alto crece con más renglones', () => {
    const a = { width: 0, height: 0 } as any;
    const b = { width: 0, height: 0 } as any;
    const c = base();
    c.respuesta!.conceptos = Array.from({ length: 12 }, (_, i) => ({ concepto: `Concepto ${i}`, cantidad: 1, precio: 10 }));
    dibujarTicket(a, datosTicket(base()), null, ctxFalso());
    dibujarTicket(b, datosTicket(c), null, ctxFalso());
    expect(b.height).toBeGreaterThan(a.height);
  });
  it('no lanza con logo null ni con logo presente', () => {
    expect(() => dibujarTicket({} as any, datosTicket(base()), null, ctxFalso())).not.toThrow();
    expect(() => dibujarTicket({} as any, datosTicket(base()), {} as any, ctxFalso())).not.toThrow();
  });
});

describe('datosTicket: etiquetas, unicode y precio', () => {
  it('etiqueta de estado sale de datos.estado', () => {
    expect(datosTicket(base()).estadoEtiqueta).toBe('Cotizada');
    expect(datosTicket(base({ estado: 'aceptada' })).estadoEtiqueta).toBe('Aceptada');
    expect(datosTicket(base({ estado: 'completada' })).estadoEtiqueta).toBe('Completada');
  });
  it('emoji al final no deja surrogate suelto', () => {
    const suelto = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])/;
    const cond = (t: string) => {
      const c = base();
      c.respuesta!.condiciones = t;
      return datosTicket(c).condiciones;
    };
    expect(suelto.test(cond(`${'a'.repeat(88)}😀😀😀`))).toBe(false);
    const e = cond(`${'a'.repeat(88)}😀😀`);
    expect(suelto.test(e)).toBe(false);
    expect(Array.from(e).length).toBe(90);
  });
  it('total enorme: la fuente usada cabe en el ancho útil', () => {
    const usadas: { t: string; font: string }[] = [];
    const base2: any = { font: '', textos: [] };
    const ctx = new Proxy(base2, {
      get: (o, p) => {
        if (p === 'measureText') return (t: string) => ({ width: t.length * parseInt(/(\d+)px/.exec(o.font)?.[1] ?? '10') * 0.6 });
        if (p === 'fillText') return (t: string) => usadas.push({ t, font: o.font });
        return p in o ? o[p] : () => {};
      },
      set: (o, p, v) => ((o[p] = v), true),
    });
    const c = base();
    c.respuesta!.precio = 123456789012345;
    const d = datosTicket(c);
    dibujarTicket({} as any, d, null, ctx as any);
    const f = usadas.find((u) => u.t === d.total)!;
    const px = parseInt(/(\d+)px/.exec(f.font)![1]);
    expect(d.total.length * px * 0.6).toBeLessThanOrEqual(640 - 150);
    expect(px).toBeLessThan(52);
    expect(px).toBeGreaterThanOrEqual(14);
  });
});

describe('logoDeTienda', () => {
  beforeEach(() => limpiarCacheLogos());
  afterEach(() => vi.useRealTimers());
  it('una sola lectura por tienda', async () => {
    const leer = vi.fn().mockResolvedValue({ logoUrl: 'https://x/logo.png' });
    expect(await logoDeTienda('t1', leer)).toBe('https://x/logo.png');
    expect(await logoDeTienda('t1', leer)).toBe('https://x/logo.png');
    expect(leer).toHaveBeenCalledTimes(1);
  });
  it('tienda colgada: devuelve vacío tras el límite', async () => {
    vi.useFakeTimers();
    const p = logoDeTienda('t2', () => new Promise(() => {}), 3000);
    await vi.advanceTimersByTimeAsync(3100);
    expect(await p).toBe('');
  });
});

describe('compartirTicket', () => {
  const blob = new Blob(['x'], { type: 'image/png' });
  const original = { share: (navigator as any).share, canShare: (navigator as any).canShare };
  afterEach(() => {
    (navigator as any).share = original.share;
    (navigator as any).canShare = original.canShare;
  });

  it('comparte con archivo', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    (navigator as any).share = share;
    (navigator as any).canShare = () => true;
    expect(await compartirTicket(blob, base(), 'Lupita')).toBe('compartido');
    expect(share.mock.calls[0][0].files[0].name).toBe('ticket-cotizacion-123456.png');
  });
  it('AbortError -> cancelado', async () => {
    (navigator as any).share = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
    (navigator as any).canShare = () => true;
    expect(await compartirTicket(blob, base(), 'Lupita')).toBe('cancelado');
  });
  it('NotAllowedError -> descarga sin lanzar', async () => {
    (navigator as any).share = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'NotAllowedError' }));
    (navigator as any).canShare = () => true;
    (URL as any).createObjectURL = vi.fn(() => 'blob:fake');
    (URL as any).revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await compartirTicket(blob, base(), 'Lupita')).toBe('descargado');
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });
  it('sin soporte descarga y revoca la URL', async () => {
    vi.useFakeTimers();
    (navigator as any).share = undefined;
    (navigator as any).canShare = undefined;
    const crear = vi.fn(() => 'blob:fake');
    const revocar = vi.fn();
    (URL as any).createObjectURL = crear;
    (URL as any).revokeObjectURL = revocar;
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await compartirTicket(blob, base(), 'Lupita')).toBe('descargado');
    expect(crear).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    vi.runAllTimers();
    expect(revocar).toHaveBeenCalledWith('blob:fake');
    click.mockRestore();
    vi.useRealTimers();
  });
});

describe('BotonTicketCotizacion', () => {
  beforeEach(() => {
    swalMock.fire.mockReset();
    swalMock.fire.mockResolvedValue({ isConfirmed: true });
    limpiarCacheLogos();
    obtenerTienda.mockReset();
    obtenerTienda.mockResolvedValue({ nombreTienda: 'Lupita', telefono: '555', logoUrl: '' });
  });

  it('solo visible en estados permitidos', () => {
    vi.spyOn(ticket, 'generarTicket').mockResolvedValue(new Blob(['x']));
    expect(mount(BotonTicketCotizacion, { props: { cotizacion: base() } }).find('button').exists()).toBe(true);
    expect(mount(BotonTicketCotizacion, { props: { cotizacion: base({ estado: 'pendiente' }) } }).find('button').exists()).toBe(false);
  });

  it('al tocar genera, comparte y avisa si se descargó', async () => {
    const gen = vi.spyOn(ticket, 'generarTicket').mockResolvedValue(new Blob(['x']));
    const comp = vi.spyOn(ticket, 'compartirTicket').mockResolvedValue('descargado');
    const w = mount(BotonTicketCotizacion, { props: { cotizacion: base() } });
    await flushPromises();
    await w.find('button').trigger('click');
    await flushPromises();
    expect(obtenerTienda).toHaveBeenCalledWith('t1');
    expect(gen).toHaveBeenCalledTimes(1); // precargado al montar, no al tocar
    expect(gen).toHaveBeenCalled();
    expect(comp).toHaveBeenCalled();
    expect(swalMock.fire.mock.calls[0][0].text).toContain('Guardamos la imagen del ticket');
    expect(w.find('button').attributes('aria-busy')).toBe('false');
    gen.mockRestore();
    comp.mockRestore();
  });

  it('tienda colgada: se genera sin logo', async () => {
    vi.useFakeTimers();
    obtenerTienda.mockReturnValue(new Promise(() => {}));
    const gen = vi.spyOn(ticket, 'generarTicket').mockResolvedValue(new Blob(['x']));
    mount(BotonTicketCotizacion, { props: { cotizacion: base() } });
    await vi.advanceTimersByTimeAsync(3100);
    expect(gen).toHaveBeenCalledTimes(1);
    expect(gen.mock.calls[0][1]?.logoUrl).toBe('');
    gen.mockRestore();
    vi.useRealTimers();
  });
});
