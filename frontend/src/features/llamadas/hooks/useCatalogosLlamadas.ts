import { listarCampanasVisibles } from '../../../shared/api/campanasVisiblesApi'
import { useConsulta } from '../../../shared/hooks/useConsulta'
import type { Rol } from '../../../shared/types/comunes.types'
import { listarAgentesDeCampanas, listarAgentesEmpresa } from '../api/llamadasApi'
import type { AgenteOpcion } from '../types/llamada.types'
import { idCorto } from '../utils/tiempo'

/**
 * Campañas visibles y los agentes que el rol puede nombrar: el AdminEmpresa, todos los de la empresa;
 * el Supervisor, los de sus campañas. Con ellos la tabla muestra nombres en lugar de identificadores
 * (LlamadaDto solo trae campanaId y agenteId).
 */
export function useCatalogosLlamadas(rol: Rol) {
  const campanas = useConsulta('llamadas-campanas', listarCampanasVisibles)
  const idsCampanas = (campanas.datos ?? []).map((c) => c.id)
  // La clave incluye las campañas: el Supervisor pide sus agentes cuando ya las conoce.
  const agentes = useConsulta(`llamadas-agentes-${rol}-${idsCampanas.join(',')}`, (): Promise<AgenteOpcion[]> => {
    if (rol === 'AdminEmpresa') return listarAgentesEmpresa()
    if (rol === 'Supervisor' && idsCampanas.length > 0) return listarAgentesDeCampanas(idsCampanas)
    return Promise.resolve([])
  })

  const nombreCampana = (id: string) => campanas.datos?.find((c) => c.id === id)?.nombre ?? idCorto(id)
  const nombreAgente = (id: string) => agentes.datos?.find((a) => a.id === id)?.nombre ?? `Agente ${idCorto(id)}`

  return {
    campanas: campanas.datos ?? [],
    agentes: agentes.datos ?? [],
    nombreCampana,
    /** El Agente solo ve sus llamadas: no necesita la columna. */
    nombreAgente: rol === 'Agente' ? null : nombreAgente,
  }
}
