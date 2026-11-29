import { Badge } from '../../../shared/components/Badge'
import { BadgeCumplimiento } from '../../../shared/components/estadosBadge'
import { formatearNumero } from '../../../shared/utils/formato'
import type { EvidenciaDto, ResultadoCriterioDto } from '../../llamadas/types/llamada.types'
import { formatearSegundos } from '../../llamadas/utils/tiempo'

interface PropsListaCriterios {
  criterios: ResultadoCriterioDto[]
  seleccionado: string
  onSeleccionar: (criterioId: string) => void
  onEvidencia: (evidencia: EvidenciaDto) => void
}

/** Puntaje frente al umbral: la barra se llena con el puntaje y una raya marca el umbral. */
function BarraUmbral({ puntaje, umbral, cumple }: { puntaje: number; umbral: number; cumple: boolean }) {
  return (
    <div
      className="relative h-1.5 rounded-full bg-borde"
      role="img"
      aria-label={`Puntaje ${formatearNumero(puntaje)} de 100; umbral ${formatearNumero(umbral)}`}
    >
      <div className={`h-1.5 rounded-full ${cumple ? 'bg-exito' : 'bg-error'}`} style={{ width: `${puntaje}%` }} />
      <div className="absolute -top-1 h-3.5 w-0.5 rounded-full bg-carbon" style={{ left: `${umbral}%` }} />
    </div>
  )
}

/**
 * Criterios de la propuesta, uno abierto a la vez: al abrirlo se ven su justificación y sus evidencias,
 * y la transcripción resalta lo que cita.
 */
export function ListaCriteriosRevision({ criterios, seleccionado, onSeleccionar, onEvidencia }: PropsListaCriterios) {
  return (
    <ul className="overflow-hidden rounded-lg border border-borde bg-superficie">
      {criterios.map((c) => {
        const abierto = c.criterioId === seleccionado
        return (
          <li key={c.criterioId} className={`border-b border-borde last:border-b-0 ${abierto ? 'bg-alabastro' : ''}`}>
            <button
              type="button"
              onClick={() => onSeleccionar(c.criterioId)}
              aria-expanded={abierto}
              className={`flex w-full cursor-pointer items-center justify-between gap-3 border-l-[3px] px-4 py-3 text-left transition-colors ${
                abierto ? 'border-carbon' : 'border-transparent hover:bg-alabastro'
              }`}
            >
              <span className="flex flex-wrap items-center gap-2">
                <span className={abierto ? 'font-semibold' : 'font-medium'}>{c.nombre}</span>
                {c.falloCritico && <Badge tono="error" sinIcono>Falla crítica</Badge>}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="font-medium tabular-nums">{formatearNumero(c.puntajeVigente)}</span>
                <BadgeCumplimiento cumple={c.cumple} />
              </span>
            </button>

            {abierto && (
              <div className="flex animate-desplegar flex-col gap-3 border-l-[3px] border-carbon px-4 pb-4">
                <p className="text-meta text-texto-secundario tabular-nums">
                  Peso {formatearNumero(c.peso)} % · Umbral {formatearNumero(c.umbralCumplimiento)} · IA {formatearNumero(c.puntajeIA)}
                  {c.puntajeHumano !== null && ` · Supervisor ${formatearNumero(c.puntajeHumano)}`}
                </p>
                <BarraUmbral puntaje={c.puntajeVigente} umbral={c.umbralCumplimiento} cumple={c.cumple} />
                <p className="text-sm">{c.justificacion}</p>

                <div className="flex flex-col gap-2">
                  <p className="text-meta font-medium text-texto-secundario">
                    {c.evidencias.length > 0 ? `Evidencias (${c.evidencias.length})` : 'Sin evidencias: la justificación explica la ausencia.'}
                  </p>
                  {c.evidencias.length > 0 && (
                    <ul className="flex flex-col gap-1.5">
                      {c.evidencias.map((e) => (
                        <li key={`${e.segmentoId}-${e.inicioSeg}`}>
                          <button
                            type="button"
                            onClick={() => onEvidencia(e)}
                            className="flex w-full cursor-pointer gap-2 rounded-lg border border-borde bg-superficie px-3 py-2 text-left text-sm transition-colors hover:border-texto-secundario"
                            aria-label={`Escuchar evidencia en ${formatearSegundos(e.inicioSeg)}: ${e.citaTextual}`}
                          >
                            <span className="shrink-0 text-meta text-texto-secundario tabular-nums">{formatearSegundos(e.inicioSeg)}</span>
                            <span>“{e.citaTextual}”</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
