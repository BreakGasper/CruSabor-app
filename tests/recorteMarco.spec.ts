import { describe, expect, it } from 'vitest';
import { marcoAPixelesReales, marcoInicial, minimoMarco, moverMarco, redimensionarMarco, type Asa } from '@/utils/recorteMarco';

const L = { w: 300, h: 200 };
const M = { x: 100, y: 50, w: 100, h: 100 };

describe('redimensionarMarco', () => {
  const casos: [Asa, number, number, object][] = [
    ['nw', 10, 20, { x: 110, y: 70, w: 90, h: 80 }],
    ['n', 10, 20, { x: 100, y: 70, w: 100, h: 80 }],
    ['ne', 10, 20, { x: 100, y: 70, w: 110, h: 80 }],
    ['e', 10, 20, { x: 100, y: 50, w: 110, h: 100 }],
    ['se', 10, 20, { x: 100, y: 50, w: 110, h: 120 }],
    ['s', 10, 20, { x: 100, y: 50, w: 100, h: 120 }],
    ['sw', 10, 20, { x: 110, y: 50, w: 90, h: 120 }],
    ['w', 10, 20, { x: 110, y: 50, w: 90, h: 100 }],
  ];
  it.each(casos)('asa %s', (asa, dx, dy, esperado) => {
    expect(redimensionarMarco(M, asa, dx, dy, L, 48)).toEqual(esperado);
  });
  it('no sale de la foto', () => {
    expect(redimensionarMarco(M, 'nw', -500, -500, L, 48)).toEqual({ x: 0, y: 0, w: 200, h: 150 });
    expect(redimensionarMarco(M, 'se', 500, 500, L, 48)).toEqual({ x: 100, y: 50, w: 200, h: 150 });
  });
  it('respeta el mínimo', () => {
    expect(redimensionarMarco(M, 'e', -500, 0, L, 48).w).toBe(48);
    expect(redimensionarMarco(M, 'w', 500, 0, L, 48)).toMatchObject({ x: 152, w: 48 });
    expect(redimensionarMarco(M, 'n', 0, 500, L, { w: 48, h: 60 })).toMatchObject({ y: 90, h: 60 });
  });
  it('el mínimo nunca excede la foto', () => {
    const r = redimensionarMarco({ x: 0, y: 0, w: 30, h: 30 }, 'se', -20, -20, { w: 30, h: 30 }, 48);
    expect(r).toEqual({ x: 0, y: 0, w: 30, h: 30 });
  });
});

describe('moverMarco', () => {
  it('mueve y mantiene tamaño', () => {
    expect(moverMarco(M, 10, -10, L)).toEqual({ x: 110, y: 40, w: 100, h: 100 });
  });
  it('no sale de la foto', () => {
    expect(moverMarco(M, 999, 999, L)).toEqual({ x: 200, y: 100, w: 100, h: 100 });
    expect(moverMarco(M, -999, -999, L)).toEqual({ x: 0, y: 0, w: 100, h: 100 });
  });
});

describe('minimoMarco / marcoInicial', () => {
  it('usa 48px o 100px reales, lo mayor, sin pasar de la foto', () => {
    expect(minimoMarco(1, L)).toEqual({ w: 100, h: 100 });
    expect(minimoMarco(0.5, L)).toEqual({ w: 200, h: 200 });
    expect(minimoMarco(10, L)).toEqual({ w: 48, h: 48 });
    expect(minimoMarco(1, { w: 60, h: 300 })).toEqual({ w: 60, h: 100 });
  });
  it('marco inicial cubre la foto', () => {
    expect(marcoInicial(L)).toEqual({ x: 0, y: 0, w: 300, h: 200 });
    expect(marcoInicial(L, 0.5)).toEqual({ x: 75, y: 50, w: 150, h: 100 });
  });
});

describe('marcoAPixelesReales', () => {
  it('escala a la imagen original', () => {
    expect(marcoAPixelesReales({ x: 30, y: 20, w: 150, h: 100 }, L, { w: 3000, h: 2000 })).toEqual({ sx: 300, sy: 200, sw: 1500, sh: 1000 });
  });
  it('marco completo = imagen completa', () => {
    expect(marcoAPixelesReales(marcoInicial(L), L, { w: 4032, h: 3024 })).toEqual({ sx: 0, sy: 0, sw: 4032, sh: 3024 });
  });
  it('redondeos no se salen de la imagen', () => {
    const r = marcoAPixelesReales({ x: 199.9, y: 0, w: 100.4, h: 200 }, L, { w: 1001, h: 777 });
    expect(r.sx + r.sw).toBeLessThanOrEqual(1001);
  });
});
