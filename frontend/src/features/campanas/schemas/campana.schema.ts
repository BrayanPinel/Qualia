import { z } from 'zod'
import { nombreEntre3y100 } from '../../../shared/schemas/camposComunes'
import { IDIOMAS_TRANSCRIPCION } from '../types/campana.types'

// Espejo de GuardarCampanaValidator.

const CODIGOS_IDIOMA: readonly string[] = IDIOMAS_TRANSCRIPCION.map((i) => i.codigo)

export const guardarCampanaSchema = z.object({
  nombre: nombreEntre3y100('El nombre es obligatorio.'),
  activa: z.boolean({ error: 'Indique si la campaña está activa.' }),
  idioma: z.string().refine((valor) => CODIGOS_IDIOMA.includes(valor), `El idioma debe ser uno de: ${CODIGOS_IDIOMA.join(', ')}.`),
})

export type GuardarCampanaFormulario = z.infer<typeof guardarCampanaSchema>

/** Selector de la persona a asignar: el backend recibe el id en la ruta. */
export const asignarUsuarioSchema = z.object({
  usuarioId: z.string().min(1, 'Seleccione a la persona que quiere asignar.'),
})

export type AsignarUsuarioFormulario = z.infer<typeof asignarUsuarioSchema>
