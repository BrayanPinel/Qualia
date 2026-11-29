// La salida es CampanaDto (shared/types): la usan también llamadas y desempeño como selector.
export type { CampanaDto } from '../../../shared/types/campanas.types'

/** GuardarCampanaDto { nombre, activa, idioma }: el mismo cuerpo para crear (POST) y editar (PUT). */
export interface GuardarCampanaDto {
  nombre: string
  activa: boolean
  idioma: string
}

/** Roles que se pueden asignar a una campaña (UsuarioCampana.RolAsignable). */
export const ROLES_ASIGNABLES = ['Agente', 'Supervisor'] as const

/** Espejo de IdiomasTranscripcion: código que recibe Deepgram y nombre que ve el usuario. */
export const IDIOMAS_TRANSCRIPCION = [
  { codigo: 'es', nombre: 'Español' },
  { codigo: 'es-419', nombre: 'Español (Latinoamérica)' },
  { codigo: 'en', nombre: 'Inglés' },
  { codigo: 'pt-BR', nombre: 'Portugués (Brasil)' },
] as const

export const IDIOMA_PREDETERMINADO = 'es'

export function nombreIdioma(codigo: string): string {
  return IDIOMAS_TRANSCRIPCION.find((i) => i.codigo === codigo)?.nombre ?? codigo
}
