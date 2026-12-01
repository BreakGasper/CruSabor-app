import { ref, onMounted, onBeforeUnmount, type Ref } from 'vue';

/**
 * Reloj compartido que avanza cada minuto.
 *
 * Una sola cuenta regresiva para todas las pantallas y tarjetas que lo usan (en lugar de un temporizador por tarjeta):
 * arranca con el primer componente montado y se detiene cuando se desmonta el último.
 */
const ahora = ref(Date.now());
let usuarios = 0;
let timer: ReturnType<typeof setInterval> | undefined;

export function useRelojMinuto(): Ref<number> {
  onMounted(() => {
    ahora.value = Date.now();
    if (usuarios++ === 0) timer = setInterval(() => (ahora.value = Date.now()), 60_000);
  });
  onBeforeUnmount(() => {
    if (--usuarios <= 0) {
      usuarios = 0;
      if (timer) clearInterval(timer);
      timer = undefined;
    }
  });
  return ahora;
}
