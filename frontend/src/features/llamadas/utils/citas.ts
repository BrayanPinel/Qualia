// Resaltado de las citas de evidencia dentro del texto de un segmento de la transcripción.

export interface TrozoTexto {
  texto: string
  resaltado: boolean
}

const escapar = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Parte el texto en trozos normales y resaltados según las citas. Igual que el backend al validar
 * (ConstructorEvaluacion.EsCitaValida): sin distinguir mayúsculas y con los espacios colapsados.
 */
export function partirPorCitas(texto: string, citas: readonly string[]): TrozoTexto[] {
  const patrones = citas
    .map((c) => c.trim())
    .filter((c) => c.length > 0)
    .map((c) => c.split(/\s+/).map(escapar).join('\\s+'))
  if (patrones.length === 0) return [{ texto, resaltado: false }]

  const trozos: TrozoTexto[] = []
  const expresion = new RegExp(patrones.join('|'), 'gi')
  let desde = 0
  for (const coincidencia of texto.matchAll(expresion)) {
    const inicio = coincidencia.index
    if (inicio > desde) trozos.push({ texto: texto.slice(desde, inicio), resaltado: false })
    trozos.push({ texto: coincidencia[0], resaltado: true })
    desde = inicio + coincidencia[0].length
  }
  if (desde < texto.length) trozos.push({ texto: texto.slice(desde), resaltado: false })
  return trozos
}

/** Citas agrupadas por segmento: así cada fila de la transcripción sabe qué resaltar. */
export function citasPorSegmento(evidencias: readonly { segmentoId: string; citaTextual: string }[]): Map<string, string[]> {
  const mapa = new Map<string, string[]>()
  for (const e of evidencias) mapa.set(e.segmentoId, [...(mapa.get(e.segmentoId) ?? []), e.citaTextual])
  return mapa
}
