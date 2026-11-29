import { Link } from 'react-router-dom'
import { listarCampanasVisibles } from '../../../shared/api/campanasVisiblesApi'
import { Badge } from '../../../shared/components/Badge'
import { TablaEsqueleto } from '../../../shared/components/Esqueletos'
import { BadgeOficial } from '../../../shared/components/estadosBadge'
import { EstadoError, EstadoVacio } from '../../../shared/components/EstadosVista'
import { Tarjeta } from '../../../shared/components/Tarjeta'
import { useConsulta } from '../../../shared/hooks/useConsulta'
import { formatearNumero } from '../../../shared/utils/formato'
import { obtenerMiScorecard } from '../../desempeno/api/desempenoApi'
import { periodoActual } from '../../desempeno/schemas/filtroDesempeno.schema'
import { listarDisputas } from '../../disputas/api/disputasApi'
import { listarLlamadas } from '../../llamadas/api/llamadasApi'
import { formatearFechaHora, idCorto } from '../../llamadas/utils/tiempo'
import { nombreMes } from '../utils/periodo'
import { BloquePendiente } from './BloquePendiente'

async function cargarMiMes(periodo: string) {
  const campanas = (await listarCampanasVisibles()).filter((c) => c.activa)
  const scorecards = await Promise.all(campanas.map((c) => obtenerMiScorecard({ campanaId: c.id, periodo })))
  return campanas.map((c, i) => ({ campana: c, scorecard: scorecards[i] }))
}

/** Barra de 0 a 100 con el puntaje del agente y una raya en el promedio de la campaña. */
function Comparacion({ propio, campana }: { propio: number; campana: number | null }) {
  return (
    <div
      className="relative h-2 rounded-full bg-piedra"
      role="img"
      aria-label={`Tu promedio ${formatearNumero(propio)}${campana === null ? '' : `; promedio de la campaña ${formatearNumero(campana)}`}`}
    >
      <div className="h-2 rounded-full bg-oliva" style={{ width: `${propio}%` }} />
      {campana !== null && <div className="absolute -top-1 h-4 w-0.5 rounded-full bg-carbon" style={{ left: `${campana}%` }} />}
    </div>
  )
}

/** Tu promedio del mes en cada campaña frente al de la campaña. */
function MiMes() {
  const periodo = periodoActual()
  const { datos, error, recargar } = useConsulta(`inicio-mi-mes-${periodo}`, () => cargarMiMes(periodo))

  return (
    <Tarjeta
      titulo="Tu mes"
      descripcion={`${nombreMes(periodo)}. Solo cuentan las evaluaciones oficiales sin disputa abierta.`}
      acciones={
        <Link to="/desempeno" className="text-sm font-medium text-oliva hover:underline">
          Ver mi desempeño
        </Link>
      }
      sinRelleno
    >
      {error && <EstadoError mensaje={error} onReintentar={recargar} />}
      {!error && !datos && <TablaEsqueleto texto="Calculando tu promedio…" filas={2} columnas={3} />}
      {!error && datos && datos.length === 0 && <EstadoVacio titulo="Sin campañas asignadas" descripcion="Cuando te asignen a una campaña, aquí verás tu promedio del mes." />}
      {!error && datos && datos.length > 0 && (
        <ul className="border-t border-borde">
          {datos.map(({ campana, scorecard: s }) => {
            const diferencia = s.puntajePromedio !== null && s.promedioCampana !== null ? s.puntajePromedio - s.promedioCampana : null
            return (
              <li key={campana.id} className="flex flex-col gap-3 border-b border-borde px-6 py-4 last:border-b-0">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <span className="font-medium">{campana.nombre}</span>
                  <span className="text-meta text-texto-secundario tabular-nums">
                    {s.llamadasElegibles} {s.llamadasElegibles === 1 ? 'llamada cuenta' : 'llamadas cuentan'}
                  </span>
                </div>
                {s.puntajePromedio === null ? (
                  <p className="text-sm text-texto-secundario">
                    {s.llamadasElegibles === 0
                      ? 'Todavía no tienes evaluaciones oficiales este mes.'
                      : 'Tu promedio aparece cuando alcances la muestra mínima de llamadas que fija la empresa.'}
                    {s.promedioCampana !== null && ` Promedio de la campaña: ${formatearNumero(s.promedioCampana)}.`}
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-titulo text-h1 font-bold tabular-nums">{formatearNumero(s.puntajePromedio)}</span>
                      {s.promedioCampana !== null && (
                        <span className="text-sm text-texto-secundario tabular-nums">
                          Campaña {formatearNumero(s.promedioCampana)}
                          {diferencia !== null && diferencia !== 0 && ` · ${diferencia > 0 ? '+' : '−'}${formatearNumero(Math.abs(diferencia))} ${diferencia > 0 ? 'sobre' : 'bajo'} el promedio`}
                        </span>
                      )}
                    </p>
                    <Comparacion propio={s.puntajePromedio} campana={s.promedioCampana} />
                    <div className="flex flex-wrap gap-2">
                      {!s.muestraSuficiente && <Badge tono="neutro" sinIcono>Muestra insuficiente</Badge>}
                      {s.criticosFallidos > 0 && (
                        <Badge tono="error" sinIcono>
                          {s.criticosFallidos} {s.criticosFallidos === 1 ? 'crítico fallido' : 'críticos fallidos'}
                        </Badge>
                      )}
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Tarjeta>
  )
}

/** Inicio del Agente: su mes frente a la campaña, sus disputas y sus últimas llamadas. */
export function InicioAgente() {
  const disputas = useConsulta('inicio-mis-disputas', () => listarDisputas({ pagina: 1, tamanoPagina: 5, estado: 'Abierta' }))
  const llamadas = useConsulta('inicio-mis-llamadas', () => listarLlamadas({ pagina: 1, tamanoPagina: 5 }))

  return (
    <div className="flex flex-col gap-6">
      <MiMes />
      <div className="grid gap-6 lg:grid-cols-2">
        <BloquePendiente
          titulo="Tus disputas"
          total={disputas.datos?.total}
          descripcion={(n) => (n === 1 ? 'disputa abierta: tu supervisor la está revisando' : 'disputas abiertas: tu supervisor las está revisando')}
          sinPendientes="No tienes disputas abiertas."
          error={disputas.error}
          onReintentar={disputas.recargar}
          elementos={disputas.datos?.items.map((d) => ({
            clave: d.id,
            ruta: `/disputas/${d.id}`,
            principal: d.motivo,
            secundario: `Llamada ${idCorto(d.llamadaId)} · ${formatearFechaHora(d.creadaEn)}`,
            etiqueta: `Abrir la disputa de la llamada ${idCorto(d.llamadaId)}`,
          }))}
          verTodo={{ ruta: '/disputas', texto: 'Ver todas tus disputas' }}
        />
        <BloquePendiente
          titulo="Tus últimas llamadas"
          total={llamadas.datos?.total}
          descripcion={(n) => (n === 1 ? 'llamada registrada' : 'llamadas registradas')}
          sinPendientes="Todavía no tienes llamadas registradas."
          error={llamadas.error}
          onReintentar={llamadas.recargar}
          elementos={llamadas.datos?.items.map((l) => ({
            clave: l.id,
            ruta: `/llamadas/${l.id}`,
            principal: `Llamada ${idCorto(l.id)} · ${formatearFechaHora(l.fechaLlamada)}`,
            secundario:
              l.requiereRevision === null ? 'Sin evaluación todavía' : <BadgeOficial requiereRevision={l.requiereRevision} />,
            etiqueta: `Abrir la llamada ${idCorto(l.id)}`,
          }))}
          verTodo={{ ruta: '/llamadas', texto: 'Ver todas tus llamadas' }}
        />
      </div>
    </div>
  )
}
