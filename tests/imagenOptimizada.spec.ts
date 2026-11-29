import { describe, it, expect } from 'vitest';
import { imagenOptimizada } from '@/utils/imagenOptimizada';

const C = 'https://res.cloudinary.com/dswymzhc2/image/upload';

describe('imagenOptimizada', () => {
  it('pide a Cloudinary la imagen reducida y en el mejor formato', () => {
    expect(imagenOptimizada(`${C}/v1773683511/abc.jpg`, 500)).toBe(`${C}/f_auto,q_auto,c_limit,w_500/v1773683511/abc.jpg`);
    expect(imagenOptimizada(`${C}/abc.png`)).toBe(`${C}/f_auto,q_auto,c_limit,w_480/abc.png`);
    expect(imagenOptimizada(`${C}/v1/tiendas/t1/logo.png`, 160)).toBe(`${C}/f_auto,q_auto,c_limit,w_160/v1/tiendas/t1/logo.png`);
  });
  it('no pisa transformaciones que la URL ya trae', () => {
    const ya = `${C}/f_auto,q_auto,w_300/v1/abc.jpg`;
    expect(imagenOptimizada(ya, 500)).toBe(ya);
    const recorte = `${C}/c_fill,h_200,w_200/v1/abc.jpg`;
    expect(imagenOptimizada(recorte)).toBe(recorte);
  });
  it('lo que no es de Cloudinary, vacío o inválido se devuelve igual', () => {
    expect(imagenOptimizada('https://ejemplo.com/image/upload/v1/a.jpg')).toBe('https://ejemplo.com/image/upload/v1/a.jpg');
    expect(imagenOptimizada('https://res.cloudinary.com.malo.mx/image/upload/v1/a.jpg')).toBe('https://res.cloudinary.com.malo.mx/image/upload/v1/a.jpg');
    expect(imagenOptimizada('/assets/local.png')).toBe('/assets/local.png');
    expect(imagenOptimizada('data:image/png;base64,AAAA')).toBe('data:image/png;base64,AAAA');
    expect(imagenOptimizada('')).toBe('');
    expect(imagenOptimizada(null)).toBe('');
    expect(imagenOptimizada(undefined)).toBe('');
  });
  it('el ancho mínimo evita imágenes diminutas por error', () => {
    expect(imagenOptimizada(`${C}/v1/a.jpg`, 5)).toContain('w_40');
  });
});
