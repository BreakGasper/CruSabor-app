/** Escapa texto de usuarios antes de meterlo en un `html:` de SweetAlert (evita inyectar etiquetas) */
export const escaparHtml = (t: unknown): string => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
