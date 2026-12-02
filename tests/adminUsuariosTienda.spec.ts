import { describe, it, expect, beforeEach } from 'vitest';
import { filtrarUsuariosTienda, buscarUsuariosTienda, restablecerPasswordTienda } from '@/composables/useAdminUsuariosTienda';
import { validatePasswordHash } from '@/composables/usePassword';

const dbMock: any = await import('./mocks/firebaseDb');

describe('usuarios de tiendas (admin)', () => {
  beforeEach(() => {
    dbMock.__reset({
      tiendas: {
        a: { nombreTienda: 'Piñatas', telefono: '5512345678', email: 'p@x.com', password: 'old' },
        b: { nombreTienda: 'Dulces', telefono: '5512345678', password: 'old' },
        c: { nombreTienda: 'Zapatos', telefono: '5599999999', password: 'keep' },
      },
    });
  });

  it('filtra por nombre, celular y correo', () => {
    const l = [
      { id: '1', nombreTienda: 'Piñatas', telefono: '5512345678', email: 'p@x.com' },
      { id: '2', nombreTienda: 'Zapatos', telefono: '5599999999', email: '' },
    ];
    expect(filtrarUsuariosTienda(l, 'piñ')).toHaveLength(1);
    expect(filtrarUsuariosTienda(l, '55-9999')).toHaveLength(1);
    expect(filtrarUsuariosTienda(l, 'p@x')).toHaveLength(1);
    expect(filtrarUsuariosTienda(l, '')).toHaveLength(2);
  });

  it('lista todas las tiendas ordenadas', async () => {
    const r = await buscarUsuariosTienda('');
    expect(r.map((t) => t.nombreTienda)).toEqual(['Dulces', 'Piñatas', 'Zapatos']);
  });

  it('restablece la contraseña de todas las tiendas del mismo celular', async () => {
    const n = await restablecerPasswordTienda('55 1234 5678', 'nueva123');
    expect(n).toBe(2);
    const t = dbMock.__getAt('tiendas');
    expect(await validatePasswordHash('nueva123', t.a.password)).toBe(true);
    expect(await validatePasswordHash('nueva123', t.b.password)).toBe(true);
    expect(t.c.password).toBe('keep');
  });

  it('rechaza contraseñas fuera de 6 a 10', async () => {
    await expect(restablecerPasswordTienda('5512345678', '123')).rejects.toThrow();
    await expect(restablecerPasswordTienda('5512345678', '12345678901')).rejects.toThrow();
  });
});
