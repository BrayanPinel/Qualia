import { useConsulta } from '../../../shared/hooks/useConsulta'
import { listarDisputas } from '../../disputas/api/disputasApi'
import { listarLlamadas } from '../../llamadas/api/llamadasApi'
import { useCatalogosLlamadas } from '../../llamadas/hooks/useCatalogosLlamadas'
import { formatearFechaHora, idCorto } from '../../llamadas/utils/tiempo'
import { BloquePendiente } from './BloquePendiente'
import { PromediosCampanas } from './PromediosCampanas'

const PRIMEROS = 5

/** Inicio del Supervisor: lo que espera su decisión (revisiones y disputas) y cómo van sus campañas este mes. */
export function InicioSupervisor() {
  const catalogos = useCatalogosLlamadas('Supervisor')
  const revision = useConsulta('inicio-por-revisar', () => listarLlamadas({ pagina: 1, tamanoPagina: PRIMEROS, requiereRevision: true }))
  const disputas = useConsulta('inicio-disputas-abiertas', () => listarDisputas({ pagina: 1, tamanoPagina: PRIMEROS, estado: 'Abierta' }))

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <BloquePendiente
          titulo="Revisión de calidad"
          total={revision.datos?.total}
          descripcion={(n) => (n === 1 ? 'llamada espera tu revisión' : 'llamadas esperan tu revisión')}
          sinPendientes="No hay evaluaciones por revisar."
          error={revision.error}
          onReintentar={revision.recargar}
          elementos={revision.datos?.items.map((l) => ({
            clave: l.id,
            ruta: `/revision/${l.id}`,
            principal: catalogos.nombreAgente?.(l.agenteId) ?? `Llamada ${idCorto(l.id)}`,
            secundario: `${catalogos.nombreCampana(l.campanaId)} · ${formatearFechaHora(l.fechaLlamada)}`,
            etiqueta: `Revisar la llamada ${idCorto(l.id)}`,
          }))}
          verTodo={{ ruta: '/revision', texto: 'Ver toda la bandeja' }}
        />
        <BloquePendiente
          titulo="Disputas"
          total={disputas.datos?.total}
          descripcion={(n) => (n === 1 ? 'disputa abierta por resolver' : 'disputas abiertas por resolver')}
          sinPendientes="No hay disputas abiertas."
          error={disputas.error}
          onReintentar={disputas.recargar}
          elementos={disputas.datos?.items.map((d) => ({
            clave: d.id,
            ruta: `/disputas/${d.id}`,
            principal: d.motivo,
            secundario: `Llamada ${idCorto(d.llamadaId)} · ${formatearFechaHora(d.creadaEn)}`,
            etiqueta: `Abrir la disputa de la llamada ${idCorto(d.llamadaId)}`,
          }))}
          verTodo={{ ruta: '/disputas', texto: 'Ver todas las disputas' }}
        />
      </div>
      <PromediosCampanas titulo="Tus campañas este mes" />
    </div>
  )
}
