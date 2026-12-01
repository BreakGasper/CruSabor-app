import { describe, it, expect } from "vitest";
import { fechaArticulo } from "@/composables/useArticulos";

describe("orden de productos por fecha", () => {
  it("ordena nuevos primero y viejos primero", () => {
    const l = [
      { fecha_hora: "2024-01-01T10:00:00Z" },
      { fecha_hora: "2025-06-01T10:00:00Z" },
      { fecha_hora: "2023-03-01T10:00:00Z" },
    ];
    const nuevos = [...l].sort((a, b) => -1 * (fechaArticulo(a) - fechaArticulo(b)));
    const viejos = [...l].sort((a, b) => fechaArticulo(a) - fechaArticulo(b));
    expect(nuevos[0].fecha_hora).toContain("2025");
    expect(viejos[0].fecha_hora).toContain("2023");
  });
});
