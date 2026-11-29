/**
 * TIENDA · Editar mi tienda desde el perfil (solo la dueña o dueño):
 *  - el botón y el modal aparecen solo con sesión de esa tienda
 *  - validaciones por pestaña
 *  - guarda en Firebase, refresca el perfil y la sesión, sin tocar la contraseña
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { __reset, __getAt } from './mocks/firebaseDb';
import { routeMock, swalMock } from './setup';

vi.mock('@/composables/useCategorias', () => ({
  obtenerCategorias: vi.fn(async () => [
    { id: 'c1', nombre: 'Alimentos y Bebidas' },
    { id: 'c2', nombre: 'Electrónica' },
  ]),
}));
vi.mock('@/composables/useStorage', () => ({
  uploadStoreLogo: vi.fn(async () => 'https://cdn.test/logo-nuevo.png'),
  uploadStoreBanner: vi.fn(async () => 'https://cdn.test/banner-nuevo.png'),
  uploadStoreGallery: vi.fn(async () => []),
}));

import StoreProfile from '@/modules/store/views/StoreProfile.vue';
import StoreEditModal from '@/modules/store/components/StoreEditModal.vue';

const T = 'tienda-A';
const tienda = () => ({
  nombreTienda: 'Postres Lola',
  categoria: 'Alimentos y Bebidas',
  descripcion: 'Postres artesanales',
  telefono: '3751241116',
  incluyeWhatsapp: true,
  email: 'lola@test.com',
  calle: 'Avila Camacho',
  numero: '189',
  colonia: 'El Crucero',
  cp: '46798',
  municipio: 'Ameca',
  estado: 'Jalisco',
  metodosPago: ['Efectivo'],
  envioDomicilio: true,
  zonasEntrega: ['Centro'],
  horario: { Lunes: { inicio: '09:00', fin: '18:00' } },
  password: 'HASH-SECRETO',
  logoUrl: 'https://cdn.test/logo.png',
  bannerUrl: '',
});

const stubs = { ArrowBack: true, FontAwesomeIcon: true, PageHeader: true, transition: false };
let cleanups: Array<() => void> = [];
afterEach(() => { cleanups.forEach((c) => c()); cleanups = []; localStorage.clear(); });

beforeEach(() => {
  __reset({ tiendas: { [T]: tienda() }, articulos: {}, pedidos: {} });
  routeMock.params = { id: T };
  swalMock.fire.mockReset();
  swalMock.fire.mockResolvedValue({ isConfirmed: true, value: '' });
  (globalThis as any).URL.createObjectURL = () => 'blob:preview';
});

async function montarPerfil() {
  const w = mount(StoreProfile, { global: { stubs } });
  cleanups.push(() => w.unmount());
  await flushPromises();
  await flushPromises();
  return w;
}

describe('StoreProfile · acceso a edición', () => {
  it('un visitante no ve el botón de editar', async () => {
    const w = await montarPerfil();
    expect(w.text()).toContain('Postres Lola');
    expect(w.find('.btn-editar-tienda').exists()).toBe(false);
    expect(w.find('.editar-btn').exists()).toBe(false);
    expect(w.find('.se-modal').exists()).toBe(false);
  });

  it('la dueña o dueño ve el botón y abre el modal con sus datos cargados', async () => {
    localStorage.setItem('tiendas', JSON.stringify({ id: T, nombreTienda: 'Postres Lola', telefono: '3751241116' }));
    const w = await montarPerfil();
    expect(w.find('.btn-editar-tienda').exists()).toBe(true);
    await w.find('.btn-editar-tienda').trigger('click');
    expect(w.find('.se-modal').exists()).toBe(true);
    expect((w.find('.se-modal input[maxlength="60"]').element as HTMLInputElement).value).toBe('Postres Lola');
  });

  it('otra tienda logueada tampoco puede editar esta', async () => {
    localStorage.setItem('tiendas', JSON.stringify({ id: 'otra-tienda' }));
    const w = await montarPerfil();
    expect(w.find('.btn-editar-tienda').exists()).toBe(false);
  });
});

describe('StoreEditModal', () => {
  function montarModal(extra: Record<string, any> = {}) {
    const w = mount(StoreEditModal, { props: { visible: true, tienda: { tiendaId: T, ...tienda(), ...extra } as any } });
    cleanups.push(() => w.unmount());
    return w;
  }
  const campo = (w: any, tab: string, sel: string) => w.findAll('.se-section')[['datos', 'contacto', 'ubicacion', 'ventas', 'horario'].indexOf(tab)].find(sel);

  it('valida y salta a la pestaña con el primer error', async () => {
    const w = montarModal();
    await flushPromises();

    await campo(w, 'contacto', 'input[type=tel]').setValue('123');
    await w.find('form').trigger('submit');
    expect(w.find('.se-error-general').text()).toContain('Revisa los campos');
    expect(w.find('.se-tab.active').text()).toBe('Contacto');
    expect(campo(w, 'contacto', 'small:not(.hint)').text()).toContain('10 dígitos');
    expect(__getAt(`tiendas/${T}/telefono`)).toBe('3751241116'); // no se guardó
    expect(w.emitted('saved')).toBeUndefined();

    // horario incoherente
    await campo(w, 'contacto', 'input[type=tel]').setValue('3751241116');
    const horas = w.findAll('.se-section')[4].findAll('input[type=time]');
    await horas[0].setValue('18:00');
    await horas[1].setValue('09:00');
    await w.find('form').trigger('submit');
    expect(w.find('.se-tab.active').text()).toBe('Horario');
    expect(w.text()).toContain('la apertura debe ser antes del cierre');

    // sin métodos de pago
    await horas[0].setValue('09:00');
    await horas[1].setValue('18:00');
    await w.findAll('.se-section')[3].find('.se-chip input').setValue(false);
    await w.find('form').trigger('submit');
    expect(w.find('.se-tab.active').text()).toBe('Ventas');
    expect(w.text()).toContain('al menos un método de pago');
  });

  it('guarda solo los cambios, sube el logo nuevo y no toca la contraseña', async () => {
    const w = montarModal();
    await flushPromises();

    await campo(w, 'datos', 'input[maxlength="60"]').setValue('Postres Lola Deluxe');
    await campo(w, 'datos', 'textarea').setValue('Postres, pasteles y mesas de dulces');
    await campo(w, 'contacto', 'input[type=email]').setValue('hola@lola.mx');
    // método de pago extra y una zona nueva
    await w.findAll('.se-section')[3].findAll('.se-chip input')[2].setValue(true); // Transferencia
    await w.findAll('.se-section')[3].find('.se-zona-add input').setValue('La Villa');
    await w.findAll('.se-section')[3].find('.se-zona-add button').trigger('click');
    // logo
    const logo = w.findAll('input[type=file]')[1];
    Object.defineProperty(logo.element, 'files', { value: [new File([new Uint8Array(10)], 'logo.png', { type: 'image/png' })], configurable: true });
    await logo.trigger('change');

    await w.find('form').trigger('submit');
    await flushPromises();
    await flushPromises();

    const guardada = __getAt(`tiendas/${T}`) as any;
    expect(guardada).toMatchObject({
      nombreTienda: 'Postres Lola Deluxe',
      descripcion: 'Postres, pasteles y mesas de dulces',
      email: 'hola@lola.mx',
      metodosPago: ['Efectivo', 'Transferencia'],
      zonasEntrega: ['Centro', 'La Villa'],
      logoUrl: 'https://cdn.test/logo-nuevo.png',
      telefono: '3751241116',
    });
    expect(guardada.password).toBe('HASH-SECRETO'); // intacta
    expect(guardada.horario.Lunes).toEqual({ inicio: '09:00', fin: '18:00' });
    expect(guardada.horario.Domingo).toEqual({ inicio: '', fin: '' });

    const emitido = w.emitted('saved')![0][0] as any;
    expect(emitido.nombreTienda).toBe('Postres Lola Deluxe');
    expect(emitido.password).toBeUndefined();
  });

  /**
   * El C.P. sigue a la colonia: en los municipios con catálogo guardado
   * (San Martín de Hidalgo) el código postal se corrige solo al cambiar de
   * localidad, que era justo lo que quedaba mal al mudarse de colonia.
   */
  it('al elegir otra colonia, el C.P. se corrige solo', async () => {
    const w = montarModal({ municipio: 'San Martín de Hidalgo', colonia: 'Ipazoltic', cp: '46770' });
    await flushPromises();

    const colonia = w.findAll('.se-section')[2].findAll('input')[2];
    await colonia.trigger('focus');
    const opcion = w.findAll('.se-autocomplete li').find((li: any) => li.text() === 'Lagunillas');
    await opcion!.trigger('mousedown');
    await flushPromises();

    const vm = w.vm as any;
    expect(vm.form.colonia).toBe('Lagunillas');
    expect(vm.form.cp).toBe('46794');
  });

  it('escribir la colonia completa también corrige el C.P., en cualquier municipio', async () => {
    const w = montarModal({ municipio: 'San Martín de Hidalgo', colonia: 'Ipazoltic', cp: '46770' });
    await flushPromises();
    const vm = w.vm as any;

    await w.findAll('.se-section')[2].findAll('input')[2].setValue('trapiche de abra');
    await flushPromises();
    expect(vm.form.cp).toBe('46776');

    // la tienda de Ameca: el catálogo cubre los 125 municipios de Jalisco
    const otra = montarModal();
    await flushPromises();
    const vmOtra = otra.vm as any;
    await otra.findAll('.se-section')[2].findAll('input')[2].setValue('Ameca Centro');
    await flushPromises();
    expect(vmOtra.form.cp).toBe('46600');
  });

  it('con una colonia que no está en el catálogo, el C.P. se queda como estaba', async () => {
    const w = montarModal(); // Ameca, C.P. 46798
    await flushPromises();
    const vm = w.vm as any;

    await w.findAll('.se-section')[2].findAll('input')[2].setValue('Fraccionamiento nuevo sin padrón');
    await flushPromises();

    expect(vm.form.colonia).toBe('Fraccionamiento nuevo sin padrón');
    expect(vm.form.cp).toBe('46798');
  });

  it('el municipio se elige de la lista (no se escribe): al cambiarlo se cargan sus colonias y se limpia la anterior', async () => {
    __reset({ tiendas: { [T]: tienda() }, articulos: {}, pedidos: {}, municipios: { m1: { id: 'm1', municipio: 'Ameca', estado: 'Jalisco', alcance: true }, m2: { id: 'm2', municipio: 'San Martín de Hidalgo', estado: 'Jalisco', alcance: true } } });
    const w = montarModal({ municipio: 'Ameca', colonia: 'Centro' });
    await flushPromises();
    const select = w.find('[data-testid="editar-municipio"]');
    expect(select.element.tagName).toBe('SELECT');
    expect(w.findAll('[data-testid="editar-municipio"] option').map((o: any) => o.text())).toContain('San Martín de Hidalgo');
    await select.setValue('San Martín de Hidalgo');
    await flushPromises();
    const vm = w.vm as any;
    expect(vm.form.municipio).toBe('San Martín de Hidalgo');
    expect(vm.form.colonia).toBe('');
  });

  it('un municipio guardado que ya no está en la lista se conserva hasta que elija otro', async () => {
    __reset({ tiendas: { [T]: tienda() }, articulos: {}, pedidos: {}, municipios: { m1: { id: 'm1', municipio: 'Ameca', estado: 'Jalisco', alcance: true } } });
    const w = montarModal({ municipio: 'Municipio fuera de lista' });
    await flushPromises();
    const opciones = w.findAll('[data-testid="editar-municipio"] option').map((o: any) => o.text());
    expect(opciones).toContain('Municipio fuera de lista');
    expect((w.find('[data-testid="editar-municipio"]').element as HTMLSelectElement).value).toBe('Municipio fuera de lista');
  });

  it('desactivar envío a domicilio limpia las zonas de entrega', async () => {
    const w = montarModal();
    await flushPromises();
    await w.findAll('.se-section')[3].findAll('.se-check input')[0].setValue(false);
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(__getAt(`tiendas/${T}`)).toMatchObject({ envioDomicilio: false, zonasEntrega: [] });
  });
});

describe('StoreProfile · después de guardar', () => {
  it('refresca el perfil y la sesión de la tienda', async () => {
    localStorage.setItem('tiendas', JSON.stringify({ id: T, nombre: 'Postres Lola', nombreTienda: 'Postres Lola', telefono: '3751241116' }));
    const w = await montarPerfil();
    await w.find('.btn-editar-tienda').trigger('click');
    await w.find('.se-modal input[maxlength="60"]').setValue('Dulces Lola');
    await w.find('.se-modal form').trigger('submit');
    await flushPromises();
    await flushPromises();

    expect(w.find('.se-modal').exists()).toBe(false);
    expect(w.find('.store-name').text()).toBe('Dulces Lola');
    const sesion = JSON.parse(localStorage.getItem('tiendas')!);
    expect(sesion.nombreTienda).toBe('Dulces Lola');
    expect(sesion.nombre).toBe('Dulces Lola');
    expect((swalMock.fire.mock.calls.at(-1)![0] as any).title).toBe('Tienda actualizada');
  });
});
