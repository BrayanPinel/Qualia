// CampanaDto { id, empresaId, nombre, activa, rubricaActivaId, idioma }. Lo usan varios módulos como selector de campaña.
export interface CampanaDto {
  id: string
  empresaId: string
  nombre: string
  activa: boolean
  rubricaActivaId: string | null
  /** Código del idioma de las grabaciones que se envía a Deepgram (es, es-419, en, pt-BR). */
  idioma: string
}

/** Espejo de IdiomasTranscripcion: código que recibe Deepgram y nombre que ve el usuario. */
export const IDIOMAS_TRANSCRIPCION = [
  { codigo: 'es', nombre: 'Español' },
  { codigo: 'es-419', nombre: 'Español (Latinoamérica)' },
  { codigo: 'en', nombre: 'Inglés' },
  { codigo: 'pt-BR', nombre: 'Portugués (Brasil)' },
] as const

export const IDIOMA_PREDETERMINADO = 'es'

/** Nombre del idioma para mostrar; un código desconocido se muestra tal cual. */
export function nombreIdioma(codigo: string): string {
  return IDIOMAS_TRANSCRIPCION.find((i) => i.codigo === codigo)?.nombre ?? codigo
}
