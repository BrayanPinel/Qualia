import { Link } from 'react-router-dom'
import { Badge } from '../../../shared/components/Badge'
import { BadgeOficial } from '../../../shared/components/estadosBadge'
import { EstadoCarga, EstadoError } from '../../../shared/components/EstadosVista'
import type { Rol } from '../../../shared/types/comunes.types'
import { formatearNumero } from '../../../shared/utils/formato'
import { DisputarBoton } from '../../disputas/components/DisputarBoton'
import { estaAprobada, NOTA_MINIMA_APROBACION } from '../../disputas/utils/aprobacion'
import { ETIQUETA_ESTADO_EVALUACION, type EvaluacionDto, type EvidenciaDto } from '../types/llamada.types'
import { CLASE_ENLACE_ACCION } from '../utils/estilos'
import { ListaCriteriosEvaluacion } from './ListaCriteriosEvaluacion'

interface PropsEvaluacion {
  llamadaId: string
  rol: Rol
  evaluacion: EvaluacionDto | undefined
  error: string | undefined
  onReintentar: () => void
  criterioSeleccionado: string
  onSeleccionar: (criterioId: string) => void
  onEvidencia: (evidencia: EvidenciaDto) => void
}

/** Evaluación de la llamada: puntaje total, carácter oficial y los criterios, uno abierto con su justificación y evidencias. */
export function EvaluacionLlamadaCard({
  llamadaId,
  rol,
  evaluacion,
  error,
  onReintentar,
  criterioSeleccionado,
  onSeleccionar,
  onEvidencia,
}: PropsEvaluacion) {
  const revisar = evaluacion?.requiereRevision && rol === 'Supervisor' && (
    <Link to={`/revision/${llamadaId}`} className={`${CLASE_ENLACE_ACCION} border border-borde`}>
      Revisar evaluación
    </Link>
  )
  // El Agente puede disputar su evaluación solo cuando ya es oficial y no está aprobada (módulo de disputas).
  const aprobada = evaluacion ? estaAprobada(evaluacion.puntajeTotal, evaluacion.criterios) : false
  const puedeDisputar = evaluacion?.oficial && rol === 'Agente'
  const disputar = puedeDisputar && !aprobada && <DisputarBoton evaluacionId={evaluacion.id} />

  return (
    <section className="flex flex-col gap-4" aria-label="Evaluación">
      <div className="rounded-lg border border-borde bg-superficie px-6 py-5">
        {error && <EstadoError mensaje={error} onReintentar={onReintentar} />}
        {!error && !evaluacion && <EstadoCarga texto="Cargando evaluación…" />}
        {!error && evaluacion && (
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <p className="text-meta text-texto-secundario">Puntaje total</p>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-titulo text-h1 font-bold tabular-nums">{formatearNumero(evaluacion.puntajeTotal)}</span>
                <BadgeOficial requiereRevision={!evaluacion.oficial} />
                <Badge tono="neutro" sinIcono>{ETIQUETA_ESTADO_EVALUACION[evaluacion.estado]}</Badge>
              </div>
              <p className="text-meta text-texto-secundario">
                IA {evaluacion.modoIA === 'Simulado' ? 'simulada' : 'real'} · {evaluacion.modeloUsado} · Revisión {evaluacion.revision}
              </p>
            </div>
            {(revisar || disputar) && <div className="flex flex-wrap gap-2">{revisar || disputar}</div>}
            {puedeDisputar && aprobada && (
              <p className="text-meta text-texto-secundario">
                Evaluación aprobada ({NOTA_MINIMA_APROBACION} o más): no se puede disputar.
              </p>
            )}
          </div>
        )}
      </div>
      {!error && evaluacion && (
        <ListaCriteriosEvaluacion
          criterios={evaluacion.criterios}
          seleccionado={criterioSeleccionado}
          onSeleccionar={onSeleccionar}
          onEvidencia={onEvidencia}
        />
      )}
    </section>
  )
}
