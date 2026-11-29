import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { __reiniciarInstalarApp, esModoApp, plataforma, useInstalarApp } from '@/composables/useInstalarApp';
import InstalarApp from '@/components/InstalarApp.vue';

const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const UA_IPHONE_FB = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/450.0]';
const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
const UA_PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

function ponerUA(ua: string) {
  Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true });
}
function avisoDelNavegador(resultado: 'accepted' | 'dismissed' = 'accepted') {
  const e: any = new Event('beforeinstallprompt', { cancelable: true });
  e.prompt = vi.fn(async () => {});
  e.userChoice = Promise.resolve({ outcome: resultado });
  window.dispatchEvent(e);
  return e;
}

beforeEach(() => {
  localStorage.clear();
  __reiniciarInstalarApp();
  ponerUA(UA_PC);
  (window as any).matchMedia = undefined;
  delete (navigator as any).standalone;
});
afterEach(() => vi.useRealTimers());

describe('plataforma', () => {
  it('distingue iPhone, navegador interno de iPhone, Android y computadora', () => {
    expect(plataforma(UA_IPHONE)).toBe('ios');
    expect(plataforma(UA_IPHONE_FB)).toBe('ios-navegador-interno');
    expect(plataforma(UA_ANDROID)).toBe('android');
    expect(plataforma(UA_PC)).toBe('otra');
  });
});

describe('useInstalarApp', () => {
  it('en computadora sin aviso del navegador no se ofrece; en el teléfono sí', () => {
    expect(useInstalarApp().puedeOfrecer.value).toBe(false);
    ponerUA(UA_ANDROID);
    expect(useInstalarApp().puedeOfrecer.value).toBe(true);
  });

  it('si el navegador avisa que se puede instalar, se ofrece aunque sea computadora', () => {
    const app = useInstalarApp();
    expect(app.puedeOfrecer.value).toBe(false);
    avisoDelNavegador();
    expect(app.puedeOfrecer.value).toBe(true);
  });

  it('ya instalada (abierta como app) no se ofrece', () => {
    ponerUA(UA_ANDROID);
    (window as any).matchMedia = () => ({ matches: true });
    expect(esModoApp()).toBe(true);
    expect(useInstalarApp().puedeOfrecer.value).toBe(false);
    (window as any).matchMedia = undefined;
    (navigator as any).standalone = true; // iPhone
    expect(esModoApp()).toBe(true);
  });

  it('Instalar abre el cuadro del navegador y, si acepta, queda instalada y no se vuelve a ofrecer', async () => {
    ponerUA(UA_ANDROID);
    const app = useInstalarApp();
    const e = avisoDelNavegador('accepted');
    expect(await app.instalar()).toBe('aceptada');
    expect(e.prompt).toHaveBeenCalledOnce();
    expect(app.instalada.value).toBe(true);
    expect(app.puedeOfrecer.value).toBe(false);
    expect(localStorage.getItem('instalar-app-instalada')).toBe('1');
  });

  it('si rechaza el cuadro del navegador no se insiste con los pasos', async () => {
    ponerUA(UA_ANDROID);
    const app = useInstalarApp();
    avisoDelNavegador('dismissed');
    expect(await app.instalar()).toBe('rechazada');
    expect(app.instrucciones.value).toBe(false);
  });

  it('sin aviso del navegador (iPhone) muestra los pasos manuales', async () => {
    ponerUA(UA_IPHONE);
    const app = useInstalarApp();
    expect(await app.instalar()).toBe('instrucciones');
    expect(app.instrucciones.value).toBe(true);
    app.cerrarInstrucciones();
    expect(app.instrucciones.value).toBe(false);
  });

  it('«Ahora no» oculta el aviso 14 días y vuelve después', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-29T10:00:00Z'));
    ponerUA(UA_ANDROID);
    const app = useInstalarApp();
    expect(app.mostrarAviso.value).toBe(true);
    app.posponer();
    expect(app.mostrarAviso.value).toBe(false);
    expect(app.puedeOfrecer.value).toBe(true); // el menú lateral sigue ofreciéndolo
    vi.setSystemTime(new Date('2026-12-14T10:00:00Z'));
    expect(useInstalarApp().mostrarAviso.value).toBe(true); // en la visita siguiente ya vuelve a salir
  });

  it('el evento `appinstalled` marca la app como instalada', () => {
    ponerUA(UA_ANDROID);
    const app = useInstalarApp();
    window.dispatchEvent(new Event('appinstalled'));
    expect(app.instalada.value).toBe(true);
    expect(app.puedeOfrecer.value).toBe(false);
  });
});

describe('InstalarApp (aviso)', () => {
  it('aparece unos segundos después de entrar y se puede instalar', async () => {
    vi.useFakeTimers();
    ponerUA(UA_ANDROID);
    const w = mount(InstalarApp, { global: { stubs: { LogoCrustore: true, Transition: false } } });
    expect(w.find('[data-testid="aviso-instalar"]').exists()).toBe(false); // no tapa la portada al entrar
    vi.advanceTimersByTime(4100);
    await nextTick();
    expect(w.find('[data-testid="aviso-instalar"]').exists()).toBe(true);
    const e = avisoDelNavegador('accepted');
    await w.find('[data-testid="instalar"]').trigger('click');
    await vi.advanceTimersByTimeAsync(10);
    expect(e.prompt).toHaveBeenCalled();
    expect(w.find('[data-testid="aviso-instalar"]').exists()).toBe(false);
    w.unmount();
  });

  it('«Ahora no» lo oculta y lo recuerda', async () => {
    vi.useFakeTimers();
    ponerUA(UA_ANDROID);
    const w = mount(InstalarApp, { global: { stubs: { LogoCrustore: true, Transition: false } } });
    vi.advanceTimersByTime(4100);
    await nextTick();
    await w.find('[data-testid="ahora-no"]').trigger('click');
    expect(w.find('[data-testid="aviso-instalar"]').exists()).toBe(false);
    expect(Number(localStorage.getItem('instalar-app-pospuesto'))).toBeGreaterThan(Date.now());
    w.unmount();
  });

  it('en iPhone muestra los pasos: Compartir › Agregar a inicio', async () => {
    vi.useFakeTimers();
    ponerUA(UA_IPHONE);
    const w = mount(InstalarApp, { global: { stubs: { LogoCrustore: true, Transition: false } } });
    vi.advanceTimersByTime(4100);
    await nextTick();
    await w.find('[data-testid="instalar"]').trigger('click');
    await vi.advanceTimersByTimeAsync(10);
    const pasos = w.find('[data-testid="pasos-ios"]');
    expect(pasos.exists()).toBe(true);
    expect(pasos.text()).toContain('Compartir');
    expect(pasos.text()).toContain('Agregar a inicio');
    w.unmount();
  });

  it('dentro de Facebook/Instagram pide abrir en Safari', async () => {
    vi.useFakeTimers();
    ponerUA(UA_IPHONE_FB);
    const w = mount(InstalarApp, { global: { stubs: { LogoCrustore: true, Transition: false } } });
    vi.advanceTimersByTime(4100);
    await nextTick();
    await w.find('[data-testid="instalar"]').trigger('click');
    await vi.advanceTimersByTimeAsync(10);
    expect(w.find('[data-testid="instrucciones-instalar"]').text()).toContain('Safari');
    w.unmount();
  });

  it('en Android sin aviso del navegador muestra los pasos del menú ⋮', async () => {
    vi.useFakeTimers();
    ponerUA(UA_ANDROID);
    const w = mount(InstalarApp, { global: { stubs: { LogoCrustore: true, Transition: false } } });
    vi.advanceTimersByTime(4100);
    await nextTick();
    await w.find('[data-testid="instalar"]').trigger('click');
    await vi.advanceTimersByTimeAsync(10);
    expect(w.find('[data-testid="pasos-android"]').text()).toContain('Instalar app');
    w.unmount();
  });
});
