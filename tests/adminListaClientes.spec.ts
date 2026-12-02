/** Admin › Cuentas › Clientes: muestra la lista completa (con "Ver más") y el buscador la filtra. */
import { describe, it, expect, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { __reset } from './mocks/firebaseDb';
import { guardarSesionAdmin } from '@/utils/sessionAdmin';
import AdminCuentas from '@/modules/admin/views/AdminCuentas.vue';

function usuarios(n: number) {
  const u: Record<string, any> = {};
  for (let i = 1; i <= n; i++) {
    const id = `u-${String(i).padStart(3, '0')}`;
    u[id] = { id, nombre: `Cliente ${String(i).padStart(3, '0')}`, celular: `33${String(10000000 + i)}`, tipo: 'client' };
  }
  return u;
}

async function abrir(n: number) {
  __reset({ admins: {}, usuarios: usuarios(n) });
  guardarSesionAdmin({ id: 'adm-1', nombre: 'Ana', telefono: '3312345678', rol: 'superadmin', inicio: 'x' });
  const w = mount(AdminCuentas, { global: { stubs: { AdminTopbar: true, AdminCuentaModal: true } } });
  await flushPromises();
  await w.findAll('.tab-cuenta')[1].trigger('click');
  await flushPromises();
  return w;
}

describe('lista de clientes del admin', () => {
  beforeEach(() => localStorage.clear());

  it('muestra la lista sin escribir nada, con el total y "Ver más"', async () => {
    const w = await abrir(45);
    expect(w.findAll('li.fila')).toHaveLength(30);
    expect(w.find('[data-testid="total-clientes"]').text()).toContain('45 clientes');
    await w.find('[data-testid="ver-mas-clientes"]').trigger('click');
    expect(w.findAll('li.fila')).toHaveLength(45);
    expect(w.find('[data-testid="ver-mas-clientes"]').exists()).toBe(false);
  });

  it('el buscador filtra la lista y avisa si no hay resultados', async () => {
    const w = await abrir(5);
    await w.find('input.buscar-cliente').setValue('Cliente 003');
    await new Promise((r) => setTimeout(r, 450));
    await flushPromises();
    expect(w.findAll('li.fila')).toHaveLength(1);
    await w.find('input.buscar-cliente').setValue('zzzz');
    await new Promise((r) => setTimeout(r, 450));
    await flushPromises();
    expect(w.text()).toContain('Sin resultados.');
  });

  it('sin clientes lo dice', async () => {
    const w = await abrir(0);
    expect(w.text()).toContain('Todavía no hay clientes registrados.');
  });
});
