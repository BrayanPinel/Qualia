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

// Los idiomas viven en shared/ porque también los muestran llamadas e inicio.
export { IDIOMA_PREDETERMINADO, IDIOMAS_TRANSCRIPCION, nombreIdioma } from '../../../shared/types/campanas.types'
