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
