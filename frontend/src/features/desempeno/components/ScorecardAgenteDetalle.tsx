import { EstadoCarga, EstadoError } from '../../../shared/components/EstadosVista'
import { useConsulta } from '../../../shared/hooks/useConsulta'
import { obtenerHistorialAgente, obtenerScorecardAgente } from '../api/desempenoApi'
import type { FiltroDesempeno } from '../types/desempeno.types'
import { GraficaEvolucion } from './GraficaEvolucion'
import { ScorecardDetalle } from './ScorecardDetalle'

interface PropsScorecardAgente {
  agenteId: string
  nombre: string
  filtro: FiltroDesempeno
}

/** Scorecard individual de un agente (GET {e}/agentes/{id}/scorecard) con su evolución mensual. */
export function ScorecardAgenteDetalle({ agenteId, nombre, filtro }: PropsScorecardAgente) {
  const { datos, error, recargar } = useConsulta(`scorecard-${agenteId}-${filtro.campanaId}-${filtro.periodo}`, () =>
    obtenerScorecardAgente(agenteId, filtro),
  )

  if (error) return <EstadoError mensaje={error} onReintentar={recargar} />
  if (!datos) return <EstadoCarga texto="Cargando scorecard…" />
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3" aria-label="Evolución mensual">
        <h3 className="font-medium">Evolución en los últimos meses</h3>
        <GraficaEvolucion
          clave={`${agenteId}-${filtro.campanaId}-${filtro.periodo}`}
          consultar={() => obtenerHistorialAgente(agenteId, filtro)}
          nombreAgente={nombre}
        />
      </section>
      <ScorecardDetalle scorecard={datos} />
    </div>
  )
}
