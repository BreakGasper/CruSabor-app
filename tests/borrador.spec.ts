import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { guardarBorrador, leerBorrador, borrarBorrador, hayBorrador } from '@/utils/borrador';
import { __reset } from './mocks/firebaseDb';
import { routeMock, swalMock } from './setup';

beforeEach(() => localStorage.clear());

describe('borrador (utilidad)', () => {
  it('guarda y recupera los datos', async () => {
    await guardarBorrador('f1', { nombre: 'Pastel', paso: 2 });
    expect(hayBorrador('f1')).toBe(true);
    const b = await leerBorrador('f1');
    expect(b?.datos).toEqual({ nombre: 'Pastel', paso: 2 });
    expect(Object.keys(b!.archivos)).toEqual([]);
  });

  it('guarda y recupera las fotos elegidas', async () => {
    const foto = new File([new Uint8Array([1, 2, 3, 4])], 'mochila.jpg', { type: 'image/jpeg' });
    await guardarBorrador('f2', { x: 1 }, { principal: foto });
    const b = await leerBorrador('f2');
    expect(b?.archivos.principal?.name).toBe('mochila.jpg');
    expect(b?.archivos.principal?.type).toBe('image/jpeg');
    expect(b?.archivos.principal?.size).toBe(4);
  });

  it('al guardar de nuevo se quitan las fotos que ya no están', async () => {
    const f = (n: string) => new File(['x'], n, { type: 'image/png' });
    await guardarBorrador('f3', {}, { principal: f('a.png'), v0: f('b.png') });
    await guardarBorrador('f3', {}, { principal: f('a.png') });
    const b = await leerBorrador('f3');
    expect(Object.keys(b!.archivos)).toEqual(['principal']);
  });

  it('borrar elimina datos y fotos', async () => {
    await guardarBorrador('f4', { a: 1 }, { principal: new File(['x'], 'a.png', { type: 'image/png' }) });
    await borrarBorrador('f4');
    expect(hayBorrador('f4')).toBe(false);
    expect(await leerBorrador('f4')).toBeNull();
  });

  it('un borrador viejo caduca solo', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-11-01T10:00:00Z'));
      await guardarBorrador('f5', { a: 1 });
      vi.setSystemTime(new Date('2026-11-10T10:00:00Z')); // 9 días después
      expect(await leerBorrador('f5')).toBeNull();
      expect(hayBorrador('f5')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('un borrador dañado se ignora sin romper nada', async () => {
    localStorage.setItem('borrador:f6', '{no es json');
    expect(await leerBorrador('f6')).toBeNull();
  });

  it('no hay borrador de lo que nunca se guardó', async () => {
    expect(await leerBorrador('nunca')).toBeNull();
  });
});

describe('Registrar artículo: lo capturado sobrevive a salir de la app', () => {
  const stubs = {
    ArrowBack: true,
    Dialog: { template: '<div class="dlg" v-if="visible"><slot /></div>', props: ['visible'] },
    Button: { template: '<button class="dlg-ok" @click="$emit(\'click\')">{{ label }}</button>', props: ['label'] },
  };
  const montar = async () => {
    const { default: ProductForm } = await import('@/modules/store/components/ProductForm.vue');
    const w = mount(ProductForm, { props: { tiendaId: 'T1', tiendaNombre: 'Lola' }, global: { stubs } });
    await flushPromises();
    return w;
  };
  const alIrseDeLaApp = async () => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await flushPromises();
    await new Promise((r) => setTimeout(r, 30));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  };

  beforeEach(() => {
    __reset({ articulos: {}, categorias: {}, tiendas: { T1: { nombreTienda: 'Lola', estatus: 'activa', membresia: { plan: 'mensual', vigenteHasta: '2099-12-31' } } } });
    routeMock.params = {};
    swalMock.fire.mockReset();
    swalMock.fire.mockResolvedValue({ isConfirmed: true, value: '' });
    (globalThis as any).URL.createObjectURL = () => 'blob:preview';
  });

  it('al volver (la página se recargó) el formulario sigue como se dejó, con aviso', async () => {
    const w1 = await montar();
    await w1.find('input[placeholder="Nombre del artículo"]').setValue('Pastel de chocolate');
    await w1.find('textarea').setValue('Con betún');
    await alIrseDeLaApp(); // el navegador puede descartar la pestaña aquí
    w1.unmount();

    const w2 = await montar(); // la app se abre de nuevo
    expect((w2.find('input[placeholder="Nombre del artículo"]').element as HTMLInputElement).value).toBe('Pastel de chocolate');
    expect((w2.find('textarea').element as HTMLTextAreaElement).value).toBe('Con betún');
    expect(swalMock.fire.mock.calls.some((c: any[]) => c[0]?.title === 'Recuperamos lo que llevabas capturado')).toBe(true);
    w2.unmount();
  });

  it('un formulario sin tocar no deja borrador', async () => {
    const w1 = await montar();
    await alIrseDeLaApp();
    w1.unmount();
    expect(hayBorrador('articulo-nuevo:T1')).toBe(false);
  });

  it('al salir a propósito («Sí, salir») el borrador se borra y no vuelve', async () => {
    const { routerMock } = await import('./setup');
    routerMock.back.mockClear();
    const { default: TopBarFija } = await import('@/components/TopBarFija.vue');
    const w1 = await montar();
    await w1.find('input[placeholder="Nombre del artículo"]').setValue('Algo');
    await alIrseDeLaApp();
    expect(hayBorrador('articulo-nuevo:T1')).toBe(true);
    w1.findComponent(TopBarFija).vm.$emit('back'); // la flecha de la cabecera; el aviso se confirma
    await flushPromises();
    expect(routerMock.back).toHaveBeenCalled();
    expect(hayBorrador('articulo-nuevo:T1')).toBe(false);
    w1.unmount();
  });

  it('cada tienda tiene su propio borrador', async () => {
    const w1 = await montar();
    await w1.find('input[placeholder="Nombre del artículo"]').setValue('De la tienda 1');
    await alIrseDeLaApp();
    expect(hayBorrador('articulo-nuevo:T1')).toBe(true);
    expect(hayBorrador('articulo-nuevo:T2')).toBe(false);
    w1.unmount();
  });
});
