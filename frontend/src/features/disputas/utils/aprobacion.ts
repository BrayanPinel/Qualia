// Espejo de CalculadoraPuntaje.Aprueba: el backend rechaza la disputa de una evaluación aprobada.
export const NOTA_MINIMA_APROBACION = 70

export function estaAprobada(puntajeTotal: number, criterios: readonly { falloCritico: boolean }[]): boolean {
  return puntajeTotal >= NOTA_MINIMA_APROBACION && !criterios.some((c) => c.falloCritico)
}
