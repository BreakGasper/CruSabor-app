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
  it('título, folio, tienda y precio', () => {
    expect(datosTicket(base()).titulo).toBe('COTIZACIÓN');
    expect(datosTicket(base({ estado: 'aceptada' })).titulo).toBe('COTIZACIÓN ACEPTADA');
    expect(datosTicket(base({ estado: 'completada' })).titulo).toBe('SERVICIO COMPLETADO');
    const d = datosTicket(base(), { nombreTienda: 'Otra', telefono: '111' });
    expect(d.folio).toBe('123456');
    expect(d.tienda).toBe('Otra');
    expect(d.telefonoTienda).toBe('111');
    expect(d.precio).toBe('$1,500.00');
    expect(d.pie).toBe('Este ticket no es un comprobante fiscal');
  });
  it('recorta textos largos', () => {
    const d = datosTicket(base({ descripcion: 'x'.repeat(400) }));
    expect(d.solicitud.length).toBe(160);
    expect(d.solicitud.endsWith('…')).toBe(true);
  });
  it('sin conceptos: filas vacías (no hay tabla)', () => {
    expect(datosTicket(base()).filas).toEqual([]);
  });
  it('con conceptos: una fila por concepto; el total es respuesta.precio y no hay subtotal', () => {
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
    expect(d.precio).toBe('$89.98');
  });
  it('conceptos con huecos o basura se normalizan; sin renglones válidos: sin tabla', () => {
    const c = base();
    c.respuesta!.conceptos = [null, { concepto: 'Velas', cantidad: 'x', precio: 10 }, { concepto: 5, cantidad: 1, precio: 1 }] as any;
    expect(datosTicket(c).filas).toEqual([{ producto: 'Velas', cantidad: '0', precio: '$10.00', importe: '$0.00' }]);
    c.respuesta!.conceptos = [null, 3, { cantidad: 1 }] as any;
    expect(datosTicket(c).filas).toEqual([]);
  });
  it('vigencia y vencida', () => {
    expect(datosTicket(base()).vigencia).toMatch(/^Vigente hasta .*2999/);
    const c = base();
    c.respuesta!.venceEl = '2020-01-01';
    const d = datosTicket(c);
    expect(d.estado).toBe('vencida');
  });
  it('domicilio vs local y sin descripción/condiciones', () => {
    expect(datosTicket(base()).modalidad).toBe('En el local');
    expect(datosTicket(base({ adomicilio: true, direccion: 'Calle 1' })).modalidad).toBe('A domicilio');
    expect(JSON.stringify(datosTicket(base({ adomicilio: true, direccion: 'Calle 1' })))).not.toContain('Calle 1');
    expect(JSON.stringify(datosTicket(base()))).not.toContain('5559999999');
    const c = base();
    c.respuesta!.descripcion = undefined;
    c.respuesta!.condiciones = undefined;
    const d = datosTicket(c);
    expect(d.descripcion).toBe('');
    expect(d.condiciones).toBe('');
  });
});

describe('dibujarTicket', () => {
  const conConceptos = () => {
    const c = base();
    c.respuesta!.conceptos = [
      { concepto: 'Pastel', cantidad: 2, precio: 19.99 },
      { concepto: 'Velas', cantidad: 1, precio: 10 },
    ];
    c.respuesta!.precio = 49.98;
    return c;
  };
  it('dibuja tienda y precio; escala a 1440 de ancho', () => {
    const ctx = ctxFalso();
    const canvas = { width: 0, height: 0 } as any;
    dibujarTicket(canvas, datosTicket(base()), null, ctx);
    expect(ctx.textos).toContain('Pastelería Lupita');
    expect(ctx.textos).toContain('$1,500.00');
    expect(ctx.textos).toContain('TOTAL');
    expect(canvas.width).toBe(1440);
  });
  it('dibuja filas, solicitud, detalle y condiciones', () => {
    const ctx = ctxFalso();
    dibujarTicket({} as any, datosTicket(base()), null, ctx);
    for (const t of ['Folio', 'Fecha', 'Cliente', 'Servicio', 'Modalidad', 'Estado', 'Solicitud', 'Detalle', 'Condiciones', 'En el local', 'Cotizada']) expect(ctx.textos).toContain(t);
  });
  it('sin conceptos no hay tabla', () => {
    const ctx = ctxFalso();
    dibujarTicket({} as any, datosTicket(base()), null, ctx);
    for (const t of ['Conceptos', 'Producto', 'Cant.', 'Importe', 'SUBTOTAL']) expect(ctx.textos).not.toContain(t);
  });
  it('con conceptos aparece la tabla, cada renglón y el total; nunca SUBTOTAL', () => {
    const ctx = ctxFalso();
    dibujarTicket({} as any, datosTicket(conConceptos()), null, ctx);
    for (const t of ['Conceptos', 'Producto', 'Cant.', 'Precio', 'Importe', 'Pastel', 'Velas', '$19.99', '$39.98', '$10.00', 'TOTAL', '$49.98', 'Solicitud']) expect(ctx.textos).toContain(t);
    expect(ctx.textos).not.toContain('SUBTOTAL');
  });
  it('el alto crece con más texto y con más renglones', () => {
    const a = { width: 0, height: 0 } as any;
    const b = { width: 0, height: 0 } as any;
    const d = { width: 0, height: 0 } as any;
    const e = { width: 0, height: 0 } as any;
    dibujarTicket(a, datosTicket(base({ descripcion: 'corto' })), null, ctxFalso());
    dibujarTicket(b, datosTicket(base({ descripcion: 'palabra '.repeat(40) })), null, ctxFalso());
    expect(b.height).toBeGreaterThan(a.height);
    const c = base();
    c.respuesta!.conceptos = Array.from({ length: 12 }, (_, i) => ({ concepto: `Concepto ${i}`, cantidad: 1, precio: 10 }));
    dibujarTicket(d, datosTicket(base()), null, ctxFalso());
    dibujarTicket(e, datosTicket(c), null, ctxFalso());
    expect(e.height).toBeGreaterThan(d.height);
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
    const d = datosTicket(base({ descripcion: `${'a'.repeat(158)}😀😀😀` }));
    expect(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(d.solicitud)).toBe(false);
    const e = datosTicket(base({ descripcion: `${'a'.repeat(158)}😀😀` }));
    expect(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(e.solicitud)).toBe(false);
    expect(Array.from(e.solicitud).length).toBe(160);
  });
  it('precio enorme: la fuente usada cabe en el ancho útil', () => {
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
    const f = usadas.find((u) => u.t === d.precio)!;
    const px = parseInt(/(\d+)px/.exec(f.font)![1]);
    expect(d.precio.length * px * 0.6).toBeLessThanOrEqual(624);
    expect(px).toBeLessThan(72);
  });
  it('cifras de la tabla se reducen sin bajar de 14 px', () => {
    const usadas: { t: string; font: string }[] = [];
    const base2: any = { font: '' };
    const ctx = new Proxy(base2, {
      get: (o, p) => {
        if (p === 'measureText') return (t: string) => ({ width: t.length * parseInt(/(\d+)px/.exec(o.font)?.[1] ?? '10') * 0.6 });
        if (p === 'fillText') return (t: string) => usadas.push({ t, font: o.font });
        return p in o ? o[p] : () => {};
      },
      set: (o, p, v) => ((o[p] = v), true),
    });
    const c = base();
    c.respuesta!.conceptos = [{ concepto: 'Obra', cantidad: 1, precio: 123456789012 }];
    c.respuesta!.precio = 123456789012;
    const d = datosTicket(c);
    dibujarTicket({} as any, d, null, ctx as any);
    const f = usadas.find((u) => u.t === d.filas[0].precio)!;
    const px = parseInt(/(\d+)px/.exec(f.font)![1]);
    expect(px).toBeLessThan(20);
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
