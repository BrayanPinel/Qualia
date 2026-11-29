import { apiClient } from '../../../shared/api/apiClient'
import { listarCampanasVisibles } from '../../../shared/api/campanasVisiblesApi'
import { obtenerPlanes } from '../../../shared/api/planesApi'
import { rutaEmpresa } from '../../../shared/api/rutaEmpresa'
import type { CampanaDto } from '../../../shared/types/campanas.types'
import type { PaginaDto, UsuarioDto } from '../../../shared/types/comunes.types'
import type { ConsumoDto, PlanDto, SuscripcionDto } from '../../../shared/types/suscripciones.types'
import { obtenerReporteCampana } from '../../desempeno/api/desempenoApi'
import type { ReporteCampanaDto } from '../../desempeno/types/desempeno.types'
import { listarDisputas } from '../../disputas/api/disputasApi'
import { listarLlamadas } from '../../llamadas/api/llamadasApi'
import { obtenerConsumo, obtenerSuscripcion } from '../../suscripcion/api/suscripcionApi'
import { listarUsuarios } from '../../usuarios/api/usuariosApi'

// Datos del inicio del AdminEmpresa, armados con endpoints existentes (sin endpoint propio).

const TODOS = { pagina: 1, tamanoPagina: 100 }

export interface CampanaInicio {
  campana: CampanaDto
  supervisores: number
  agentes: number
  /** Solo las campañas activas piden su reporte del mes. */
  reporte: ReporteCampanaDto | null
}

/** Cada campaña con su equipo asignado (activos) y su reporte del mes. Activas primero. */
export async function cargarCampanasInicio(periodo: string): Promise<CampanaInicio[]> {
  const campanas = await listarCampanasVisibles()
  const ordenadas = [...campanas].sort((a, b) => Number(b.activa) - Number(a.activa))
  return Promise.all(
    ordenadas.map(async (campana) => {
      const [usuarios, reporte] = await Promise.all([
        apiClient
          .get<PaginaDto<UsuarioDto>>(rutaEmpresa(`/campanas/${campana.id}/usuarios`), { params: TODOS })
          .then((r) => r.data.items.filter((u) => u.activo)),
        campana.activa ? obtenerReporteCampana({ campanaId: campana.id, periodo }) : Promise.resolve(null),
      ])
      return {
        campana,
        supervisores: usuarios.filter((u) => u.rol === 'Supervisor').length,
        agentes: usuarios.filter((u) => u.rol === 'Agente').length,
        reporte,
      }
    }),
  )
}

export interface PlanInicio {
  suscripcion: SuscripcionDto
  plan: PlanDto | undefined
  consumo: ConsumoDto
}

export async function cargarPlanInicio(periodo: string): Promise<PlanInicio> {
  const [suscripcion, planes, consumo] = await Promise.all([obtenerSuscripcion(), obtenerPlanes(), obtenerConsumo(periodo)])
  return { suscripcion, plan: planes.find((p) => p.id === suscripcion.planId), consumo }
}

/** Usuarios activos de la empresa (para el equipo y el límite de supervisores del plan). */
export async function cargarUsuariosActivos(): Promise<UsuarioDto[]> {
  return (await listarUsuarios(TODOS)).items.filter((u) => u.activo)
}

export async function contarPendientesCalidad(): Promise<{ porRevisar: number; disputasAbiertas: number }> {
  const [llamadas, disputas] = await Promise.all([
    listarLlamadas({ pagina: 1, tamanoPagina: 1, requiereRevision: true }),
    listarDisputas({ pagina: 1, tamanoPagina: 1, estado: 'Abierta' }),
  ])
  return { porRevisar: llamadas.total, disputasAbiertas: disputas.total }
}
