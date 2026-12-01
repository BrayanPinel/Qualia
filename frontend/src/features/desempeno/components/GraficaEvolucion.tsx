import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { leerErrorDto } from '../../../shared/api/extraerMensajeErrorBackend'
import { EstadoCarga, EstadoError } from '../../../shared/components/EstadosVista'
import { IconoCandado } from '../../../shared/components/Iconos'
import { useConsulta } from '../../../shared/hooks/useConsulta'
import { formatearNumero } from '../../../shared/utils/formato'
import type { HistorialAgenteDto } from '../types/desempeno.types'

// Colores validados de las series (index.css: --color-serie-agente y --color-serie-campana).
const COLOR_AGENTE = 'var(--color-serie-agente)'
const COLOR_CAMPANA = 'var(--color-serie-campana)'

const mesCorto = new Intl.DateTimeFormat('es', { month: 'short', timeZone: 'UTC' })
const mesLargo = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const fecha = (periodo: string) => new Date(`${periodo}-01T00:00:00Z`)
/** "2026-11" → "Noviembre de 2026" (solo la primera letra en mayúscula). */
const nombreMes = (periodo: string) => {
  const texto = mesLargo.format(fecha(periodo))
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

interface Punto {
  periodo: string
  mes: string
  agente: number | null
  campana: number | null
  elegibles: number
}

type Resultado = { historial: HistorialAgenteDto } | { sinFuncion: true }

interface PropsEvolucion {
  clave: string
  consultar: () => Promise<HistorialAgenteDto>
  /** Cómo se nombra al agente en la leyenda: "Tú" o su nombre. */
  nombreAgente: string
}

/** Tooltip con el mes y los dos valores; un mes sin muestra lo dice en vez de mostrar un hueco mudo. */
function Detalle({ active, payload, nombreAgente }: { active?: boolean; payload?: { payload: Punto }[]; nombreAgente: string }) {
  const punto = payload?.[0]?.payload
  if (!active || !punto) return null
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-borde bg-superficie px-3 py-2 text-meta shadow-flotante">
      <p className="font-medium">{nombreMes(punto.periodo)}</p>
      <p className="flex items-center gap-2">
        <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-serie-agente" />
        {nombreAgente}: <span className="font-medium tabular-nums">{punto.agente === null ? 'muestra insuficiente' : formatearNumero(punto.agente)}</span>
      </p>
      <p className="flex items-center gap-2">
        <span aria-hidden="true" className="h-0 w-4 border-t-2 border-dashed border-serie-campana" />
        Campaña: <span className="font-medium tabular-nums">{punto.campana === null ? '—' : formatearNumero(punto.campana)}</span>
      </p>
      <p className="text-texto-secundario tabular-nums">
        {punto.elegibles} {punto.elegibles === 1 ? 'llamada cuenta' : 'llamadas cuentan'}
      </p>
    </div>
  )
}

/**
 * Evolución de los últimos meses: el promedio del agente (línea continua) frente al de la campaña (discontinua).
 * Un mes sin muestra suficiente queda como hueco. Es la función TENDENCIA: sin ella en el plan se muestra el aviso.
 */
export function GraficaEvolucion({ clave, consultar, nombreAgente }: PropsEvolucion) {
  const { datos, error, recargar } = useConsulta<Resultado>(`historial-${clave}`, async () => {
    try {
      return { historial: await consultar() }
    } catch (e) {
      if (leerErrorDto(e)?.codigo === 'FUNCION_NO_INCLUIDA') return { sinFuncion: true }
      throw e
    }
  })

  if (error) return <EstadoError mensaje={error} onReintentar={recargar} />
  if (!datos) return <EstadoCarga texto="Cargando la evolución…" />
  if ('sinFuncion' in datos) {
    return (
      <p className="flex items-start gap-3 rounded-lg border border-dashed border-borde px-4 py-4 text-sm text-texto-secundario">
        <IconoCandado tamano={18} className="mt-0.5 shrink-0" />
        La evolución mensual es parte de la tendencia, incluida en los planes Pro y Enterprise.
      </p>
    )
  }

  const puntos: Punto[] = datos.historial.meses.map((m) => ({
    periodo: m.periodo,
    mes: mesCorto.format(fecha(m.periodo)).replace('.', ''),
    agente: m.puntajePromedio,
    campana: m.promedioCampana,
    elegibles: m.llamadasElegibles,
  }))
  const hayDatos = puntos.some((p) => p.agente !== null || p.campana !== null)

  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-1 text-meta text-texto-secundario">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="h-0.5 w-5 rounded-full bg-serie-agente" />
          {nombreAgente}
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="h-0 w-5 border-t-2 border-dashed border-serie-campana" />
          Promedio de la campaña
        </span>
      </figcaption>

      {hayDatos ? (
        <div className="h-56 w-full" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={puntos} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
              <CartesianGrid vertical={false} stroke="var(--color-borde)" strokeOpacity={0.6} />
              <XAxis dataKey="mes" tickLine={false} axisLine={false} tick={{ fill: 'var(--color-texto-secundario)', fontSize: 12 }} />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={{ fill: 'var(--color-texto-secundario)', fontSize: 12 }} />
              <Tooltip content={<Detalle nombreAgente={nombreAgente} />} cursor={{ stroke: 'var(--color-borde)' }} />
              <Line type="monotone" dataKey="campana" stroke={COLOR_CAMPANA} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 4, strokeWidth: 2, fill: 'var(--color-superficie)' }} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="agente" stroke={COLOR_AGENTE} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: 'var(--color-superficie)' }} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-borde px-4 py-8 text-center text-sm text-texto-secundario">
          Todavía no hay meses con la muestra mínima de llamadas que fija la empresa. La línea aparece cuando la haya.
        </p>
      )}

      {/* La misma información en tabla para lectores de pantalla. */}
      <div className="sr-only">
        <table>
        <caption>{nombreAgente === 'Tú' ? 'Tu promedio mensual' : `Promedio mensual de ${nombreAgente}`} frente a la campaña</caption>
        <thead>
          <tr>
            <th scope="col">Mes</th>
            <th scope="col">{nombreAgente}</th>
            <th scope="col">Campaña</th>
            <th scope="col">Llamadas que cuentan</th>
          </tr>
        </thead>
        <tbody>
          {puntos.map((p) => (
            <tr key={p.periodo}>
              <th scope="row">{nombreMes(p.periodo)}</th>
              <td>{p.agente === null ? 'Muestra insuficiente' : formatearNumero(p.agente)}</td>
              <td>{p.campana === null ? 'Sin dato' : formatearNumero(p.campana)}</td>
              <td>{p.elegibles}</td>
            </tr>
          ))}
        </tbody>
        </table>
      </div>
    </figure>
  )
}
