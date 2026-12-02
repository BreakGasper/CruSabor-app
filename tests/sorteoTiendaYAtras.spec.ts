import { describe, it, expect, afterEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { atrasBloqueado } from '@/router/guardSesion';
import { textoCompartirCodigo } from '@/composables/dialogoSorteo';
import PestanaMenuLateral from '@/components/PestanaMenuLateral.vue';

afterEach(() => localStorage.clear());

describe('«Atrás» con la sesión de la tienda', () => {
  const desdePerfil = { path: '/store/profile', params: {} } as any;
  it('no la saca de su pantalla principal', () => {
    localStorage.setItem('tiendas', JSON.stringify({ id: 'T1', nombreTienda: 'X' }));
    expect(atrasBloqueado({ path: '/store/login' }, desdePerfil, true)).toBe(true);
    expect(atrasBloqueado({ path: '/' }, desdePerfil, true)).toBe(true);
  });
  it('no bloquea los botones de la app ni las pantallas de la tienda', () => {
    localStorage.setItem('tiendas', JSON.stringify({ id: 'T1', nombreTienda: 'X' }));
    expect(atrasBloqueado({ path: '/' }, desdePerfil, false)).toBe(false);
    expect(atrasBloqueado({ path: '/store/articles/T1' }, desdePerfil, true)).toBe(false);
    expect(atrasBloqueado({ path: '/' }, { path: '/store/profile/OTRA', params: { id: 'OTRA' } } as any, true)).toBe(false);
  });
  it('sin sesión de tienda, Atrás funciona normal', () => {
    expect(atrasBloqueado({ path: '/' }, desdePerfil, true)).toBe(false);
  });
});

describe('código del sorteo para compartir', () => {
  it('incluye título, premio, tienda y código', () => {
    const t = textoCompartirCodigo({ titulo: 'Gran sorteo', premio: 'Una bici' }, 'Lola', 'LOLA-7K3Q', 'https://x.mx');
    expect(t).toContain('Gran sorteo');
    expect(t).toContain('Una bici');
    expect(t).toContain('LOLA-7K3Q');
    expect(t).toContain('https://x.mx');
  });
});

describe('pestaña lateral del menú', () => {
  it('no se ve si no corresponde', () => {
    expect(mount(PestanaMenuLateral, { props: { visible: false } }).find('[data-testid="pestana-menu"]').exists()).toBe(false);
  });
  it('abre con un toque', async () => {
    const w = mount(PestanaMenuLateral, { props: { visible: true } });
    await w.get('[data-testid="pestana-menu"]').trigger('click');
    expect(w.emitted('abrir')).toHaveLength(1);
  });
  it('abre al deslizar a la derecha, una sola vez', async () => {
    const w = mount(PestanaMenuLateral, { props: { visible: true } });
    const b = w.get('[data-testid="pestana-menu"]');
    const ev = (t: string, x = 0) => b.element.dispatchEvent(new MouseEvent(t, { clientX: x, bubbles: true }));
    ev('pointerdown', 5);
    ev('pointermove', 20);
    expect(w.emitted('abrir')).toBeUndefined();
    ev('pointermove', 60);
    ev('pointermove', 90);
    ev('pointerup');
    await b.trigger('click');
    expect(w.emitted('abrir')).toHaveLength(1);
  });
});

import MenuTienda from '@/modules/store/components/MenuTienda.vue';
describe('ocultar el menú deslizando a la izquierda', () => {
  const montar = () => mount(MenuTienda, { props: { abierto: true, esDueno: false, nombreTienda: 'X', cuenta: [], actualId: '' } as any, attachTo: document.body });
  const toque = (el: Element, t: string, x: number, y = 100) => {
    const ev: any = new Event(t, { bubbles: true });
    const pt = [{ clientX: x, clientY: y }];
    ev.touches = t === 'touchstart' ? pt : [];
    ev.changedTouches = pt;
    el.dispatchEvent(ev);
  };
  it('un deslizamiento largo a la izquierda cierra', () => {
    const w = montar();
    const o = document.body.querySelector('.mt-overlay')!;
    toque(o, 'touchstart', 200);
    toque(o, 'touchend', 80);
    expect(w.emitted('cerrar')).toHaveLength(1);
    w.unmount();
  });
  it('a la derecha o casi vertical no cierra', () => {
    const w = montar();
    const o = document.body.querySelector('.mt-overlay')!;
    toque(o, 'touchstart', 100);
    toque(o, 'touchend', 220);
    toque(o, 'touchstart', 200, 50);
    toque(o, 'touchend', 130, 300);
    expect(w.emitted('cerrar')).toBeUndefined();
    w.unmount();
  });
});

describe('pestaña del menú: color mientras se presiona', () => {
  const ev = (el: Element, t: string, x = 0) => el.dispatchEvent(new MouseEvent(t, { clientX: x, bubbles: true }));
  it('cambia al presionar y regresa al soltar o cancelar', async () => {
    const w = mount(PestanaMenuLateral, { props: { visible: true } });
    const b = w.get('[data-testid="pestana-menu"]');
    expect(b.classes()).not.toContain('presionada');
    ev(b.element, 'pointerdown', 40);
    await w.vm.$nextTick();
    expect(b.classes()).toContain('presionada');
    ev(b.element, 'pointerup');
    await w.vm.$nextTick();
    expect(b.classes()).not.toContain('presionada');
    ev(b.element, 'pointerdown', 40);
    await w.vm.$nextTick();
    expect(b.classes()).toContain('presionada');
    ev(b.element, 'pointercancel');
    await w.vm.$nextTick();
    expect(b.classes()).not.toContain('presionada');
  });
  it('si el deslizamiento abre el menú y la pestaña se oculta, al volver aparece con el color original', async () => {
    const w = mount(PestanaMenuLateral, { props: { visible: true } });
    ev(w.get('[data-testid="pestana-menu"]').element, 'pointerdown', 40);
    await w.setProps({ visible: false });
    await w.setProps({ visible: true });
    expect(w.get('[data-testid="pestana-menu"]').classes()).not.toContain('presionada');
  });
});
