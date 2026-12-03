import { describe, it, expect, beforeEach } from 'vitest';
import { cerrarSesionAdminYPerfiles } from '@/composables/cambioPerfil';
import { sessionAdmin, guardarSesionAdmin } from '@/utils/sessionAdmin';

describe('salir como administrador', () => {
  beforeEach(() => localStorage.clear());

  it('cierra también el perfil de tienda y de cliente que abrió desde el panel', () => {
    guardarSesionAdmin({ id: 'a1', nombre: 'Admin', telefono: '5512345678', rol: 'superadmin', inicio: new Date().toISOString() });
    localStorage.setItem('tiendas', JSON.stringify({ id: 't1', nombreTienda: 'Tienda' }));
    localStorage.setItem('usuario', JSON.stringify({ id: 'u1' }));
    cerrarSesionAdminYPerfiles();
    expect(localStorage.getItem('admin')).toBeNull();
    expect(localStorage.getItem('tiendas')).toBeNull();
    expect(localStorage.getItem('usuario')).toBeNull();
    expect(sessionAdmin.value).toBeNull();
  });
});
