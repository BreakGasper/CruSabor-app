import { describe, it, expect, vi } from 'vitest';
import {
  precioDeArticulo,
  textoPrecio,
  textoEstado,
  enlaceCorto,
  nombreArchivoEstado,
} from '@/modules/store/utils/imagenEstado';
import { compartirEnEstado, ramaEstado, type DepsEstado } from '@/composables/useCompartirEstado';

const archivo = new File(['x'], 'estado-taco.jpg', { type: 'image/jpeg' });

describe('imagenEstado (puras)', () => {
  it('precio propio o menor de las variantes', () => {
    expect(precioDeArticulo({ precio: 50 })).toBe(50);
    expect(precioDeArticulo({ precio: 0, variantes: [{ precio: 90 }, { precio: 40 }] })).toBe(40);
    expect(precioDeArticulo({})).toBeNull();
  });
  it('texto con precio en pesos', () => {
    expect(textoPrecio('Taco', 1200)).toBe('Taco — $1,200');
    expect(textoPrecio('Taco', null)).toBe('Taco');
    expect(textoEstado('Taco', 35.5, 'https://x.mx/producto/1')).toBe('Taco — $35.5\nhttps://x.mx/producto/1');
  });
  it('enlace corto y nombre de archivo', () => {
    expect(enlaceCorto('https://x.mx/producto/1/')).toBe('x.mx/producto/1');
    expect(nombreArchivoEstado('Pastel de Chocolate Ñandú!')).toBe('estado-pastel-de-chocolate-nandu.jpg');
    expect(nombreArchivoEstado('')).toBe('estado-articulo.jpg');
  });
});

describe('compartirEnEstado', () => {
  const armar = (nav: any): DepsEstado => ({
    generar: vi.fn(async () => archivo),
    nav,
    descargar: vi.fn(),
    copiar: vi.fn(async () => true),
    avisar: vi.fn(),
  });
  const art = { articuloId: 'a1', nombre: 'Taco', precio: 35 };

  it('ramaEstado según soporte', () => {
    expect(ramaEstado(archivo, { share: vi.fn(), canShare: () => true })).toBe('compartir');
    expect(ramaEstado(archivo, { share: vi.fn(), canShare: () => false })).toBe('descargar');
    expect(ramaEstado(archivo, {})).toBe('descargar');
  });
  it('comparte el archivo con texto nombre — precio + enlace', async () => {
    const share = vi.fn(async () => {});
    const d = armar({ share, canShare: () => true });
    expect(await compartirEnEstado(art, {}, d)).toBe('compartido');
    const arg = (share.mock.calls[0] as any[])[0];
    expect(arg.files).toEqual([archivo]);
    expect(arg.text).toMatch(/^Taco — \$35\n.*\/producto\/a1$/);
    expect(d.descargar).not.toHaveBeenCalled();
  });
  it('cancelar es silencio', async () => {
    const share = vi.fn(async () => {
      throw Object.assign(new Error('x'), { name: 'AbortError' });
    });
    const d = armar({ share, canShare: () => true });
    expect(await compartirEnEstado(art, {}, d)).toBe('cancelado');
    expect(d.avisar).not.toHaveBeenCalled();
    expect(d.descargar).not.toHaveBeenCalled();
  });
  it('sin soporte: descarga, copia el enlace y avisa', async () => {
    const d = armar({});
    expect(await compartirEnEstado(art, {}, d)).toBe('descargado');
    expect(d.descargar).toHaveBeenCalledWith(archivo);
    expect(d.copiar).toHaveBeenCalled();
    expect(d.avisar).toHaveBeenCalled();
  });
  it('si falla la generación avisa y no comparte', async () => {
    const d = armar({ share: vi.fn(), canShare: () => true });
    d.generar = vi.fn(async () => {
      throw new Error('boom');
    });
    expect(await compartirEnEstado(art, {}, d)).toBe('error');
    expect(d.nav.share).not.toHaveBeenCalled();
  });
});
