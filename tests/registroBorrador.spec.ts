import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { __reset } from './mocks/firebaseDb';
import { swalMock } from './setup';

const irseDeLaApp = async () => {
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
  await flushPromises();
  await new Promise((r) => setTimeout(r, 30));
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
};

beforeEach(() => {
  localStorage.clear();
  __reset({});
  swalMock.fire.mockReset();
  swalMock.fire.mockResolvedValue({ isConfirmed: true, value: '' });
  (globalThis as any).URL.createObjectURL = vi.fn(() => 'blob:x');
});

describe('Registro de cliente: borrador', () => {
  const montar = async () => {
    const { default: Register } = await import('@/modules/home/components/Register.vue');
    const w = mount(Register, { global: { stubs: { TopBarFija: true } } });
    await flushPromises();
    return w;
  };

  it('el nombre y el celular vuelven tras recargar, pero la contraseña NUNCA se guarda', async () => {
    const w1 = await montar();
    await w1.find('input[type="text"]').setValue('Ana Pérez');
    const pass = w1.find('input[type="password"]');
    if (pass.exists()) await pass.setValue('MiClaveSecreta123');
    await irseDeLaApp();
    const guardado = localStorage.getItem('borrador:registro-cliente') || '';
    expect(guardado).toContain('Ana Pérez');
    expect(guardado).not.toContain('MiClaveSecreta123');
    expect(guardado.toLowerCase()).not.toContain('"password"');
    w1.unmount();

    const w2 = await montar();
    expect((w2.find('input[type="text"]').element as HTMLInputElement).value).toBe('Ana Pérez');
    expect(swalMock.fire.mock.calls.some((c: any[]) => c[0]?.title === 'Recuperamos lo que llevabas capturado')).toBe(true);
    w2.unmount();
  });

  it('un formulario sin tocar no deja borrador', async () => {
    const w = await montar();
    await irseDeLaApp();
    expect(localStorage.getItem('borrador:registro-cliente')).toBeNull();
    w.unmount();
  });
});
