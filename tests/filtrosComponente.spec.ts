import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import FiltrosProductos from '@/modules/home/components/FiltrosProductos.vue';
import { FILTROS_VACIOS } from '@/utils/filtrosProductos';

const categorias = [{ id: 'c1', nombre: 'Hogar' }, { id: 'c2', nombre: 'Fiestas' }];
const montar = (modelValue = { ...FILTROS_VACIOS }) =>
  mount(FiltrosProductos, { props: { modelValue, categorias, total: 7 }, attachTo: document.body });
const ultimo = (w: any) => w.emitted('update:modelValue').at(-1)[0];
const t = (id: string) => `[data-testid="${id}"]`;

describe('FiltrosProductos (componente)', () => {
  it('muestra el total', () => {
    const w = montar();
    expect(w.text()).toContain('7 productos');
    w.unmount();
  });
  it('los menús abren, cierran al elegir, con Escape y al tocar fuera', async () => {
    const w = montar();
    expect(w.find(t('chip-categoria')).attributes('aria-expanded')).toBe('false');
    await w.find(t('chip-categoria')).trigger('click');
    expect(w.find(t('chip-categoria')).attributes('aria-expanded')).toBe('true');
    expect(w.find(t('opcion-categoria-c1')).exists()).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await w.vm.$nextTick();
    expect(w.find(t('opcion-categoria-c1')).exists()).toBe(false);
    await w.find(t('chip-precio')).trigger('click');
    expect(w.find(t('opcion-precio-100a300')).exists()).toBe(true);
    document.body.click();
    await w.vm.$nextTick();
    expect(w.find(t('opcion-precio-100a300')).exists()).toBe(false);
    w.unmount();
  });
  it('elegir categoría o precio emite el modelo y cierra el menú', async () => {
    const w = montar();
    await w.find(t('chip-categoria')).trigger('click');
    await w.find(t('opcion-categoria-c2')).trigger('click');
    expect(ultimo(w)).toEqual({ ...FILTROS_VACIOS, categoriaId: 'c2' });
    expect(w.find(t('opcion-categoria-c2')).exists()).toBe(false);
    await w.find(t('chip-precio')).trigger('click');
    await w.find(t('opcion-precio-300a600')).trigger('click');
    expect(ultimo(w)).toEqual({ ...FILTROS_VACIOS, precio: '300a600' });
    w.unmount();
  });
  it('el chip activo muestra el valor elegido', () => {
    const w = montar({ ...FILTROS_VACIOS, categoriaId: 'c1', precio: '100a300' });
    expect(w.find(t('chip-categoria')).text()).toContain('Categoría: Hogar');
    expect(w.find(t('chip-precio')).text()).toContain('Precio: $100–$300');
    expect(w.find(t('chip-precio')).classes()).toContain('activo');
    w.unmount();
  });
  it('los toggles usan aria-pressed y emiten', async () => {
    const w = montar();
    expect(w.find(t('chip-abierta')).attributes('aria-pressed')).toBe('false');
    await w.find(t('chip-abierta')).trigger('click');
    expect(ultimo(w).abiertaAhora).toBe(true);
    await w.find(t('chip-envio')).trigger('click');
    expect(ultimo(w).conEnvio).toBe(true);
    await w.setProps({ modelValue: { ...FILTROS_VACIOS, abiertaAhora: true } });
    expect(w.find(t('chip-abierta')).attributes('aria-pressed')).toBe('true');
    w.unmount();
  });
  it('Limpiar solo aparece con filtros y los reinicia', async () => {
    const w = montar();
    expect(w.find(t('chip-limpiar')).exists()).toBe(false);
    await w.setProps({ modelValue: { ...FILTROS_VACIOS, conEnvio: true } });
    await w.find(t('chip-limpiar')).trigger('click');
    expect(ultimo(w)).toEqual(FILTROS_VACIOS);
    w.unmount();
  });
  it('muestra "N+" mientras el total no es definitivo', () => {
    const w = mount(FiltrosProductos, { props: { modelValue: { ...FILTROS_VACIOS }, categorias, total: 12, parcial: true } });
    expect(w.text()).toContain('12+ productos');
    w.unmount();
  });
  it('una categoría activa que ya no existe se reinicia y el chip no queda activo', async () => {
    const w = montar({ ...FILTROS_VACIOS, categoriaId: 'c1' });
    await w.setProps({ categorias: [{ id: 'c2', nombre: 'Fiestas' }] });
    expect(w.find(t('chip-categoria')).classes()).not.toContain('activo');
    expect(w.find(t('chip-categoria')).text()).toBe('Categoría ▾');
    expect(ultimo(w).categoriaId).toBeNull();
    w.unmount();
  });
  it('al elegir una opción el foco vuelve al chip que abrió el menú', async () => {
    const w = montar();
    await w.find(t('chip-precio')).trigger('click');
    await w.find(t('opcion-precio-mas600')).trigger('click');
    await w.vm.$nextTick();
    await w.vm.$nextTick();
    expect(document.activeElement).toBe(w.find(t('chip-precio')).element);
    w.unmount();
  });
});
