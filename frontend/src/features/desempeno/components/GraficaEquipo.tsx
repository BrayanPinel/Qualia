import { Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EstadoCarga, EstadoError } from '../../../shared/components/EstadosVista'
import { useConsulta } from '../../../shared/hooks/useConsulta'
import { formatearNumero } from '../../../shared/utils/formato'
import { listarScorecardsCampana } from '../api/desempenoApi'
import type { FiltroDesempeno } from '../types/desempeno.types'

const COLOR_AGENTE = 'var(--color-serie-agente)'
const COLOR_CAMPANA = 'var(--color-serie-campana)'
const ALTO_FILA = 36

interface Fila {
  agenteId: string
  nombre: string
  promedio: number
  elegibles: number
  criticos: number
}

function Detalle({ active, payload }: { active?: boolean; payload?: { payload: Fila }[] }) {
  const fila = payload?.[0]?.payload
  if (!active || !fila) return null
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-borde bg-superficie px-3 py-2 text-meta shadow-flotante">
      <p className="font-medium">{fila.nombre}</p>
      <p className="tabular-nums">
        Promedio <span className="font-medium">{formatearNumero(fila.promedio)}</span>
      </p>
      <p className="text-texto-secundario tabular-nums">
        {fila.elegibles} {fila.elegibles === 1 ? 'llamada cuenta' : 'llamadas cuentan'}
        {fila.criticos > 0 && ` · ${fila.criticos} ${fila.criticos === 1 ? 'crítico fallido' : 'críticos fallidos'}`}
      </p>
    </div>
  )
}

interface PropsEquipo {
  filtro: FiltroDesempeno
  nombreAgente: (id: string) => string
}

/**
 * Comparación del equipo en el mes: una barra por agente, de mayor a menor, con una raya en el promedio
 * de la campaña. Los agentes sin muestra suficiente se nombran debajo en vez de dibujarse en cero.
 */
export function GraficaEquipo({ filtro, nombreAgente }: PropsEquipo) {
  const { datos, error, recargar } = useConsulta(`grafica-equipo-${filtro.campanaId}-${filtro.periodo}`, () =>
    listarScorecardsCampana(filtro, { pagina: 1, tamanoPagina: 100 }),
  )

  if (error) return <EstadoError mensaje={error} onReintentar={recargar} />
  if (!datos) return <EstadoCarga texto="Comparando al equipo…" />

  const filas: Fila[] = datos.items
    .filter((s) => s.puntajePromedio !== null)
    .map((s) => ({
      agenteId: s.agenteId,
      nombre: nombreAgente(s.agenteId),
      promedio: s.puntajePromedio as number,
      elegibles: s.llamadasElegibles,
      criticos: s.criticosFallidos,
    }))
    .sort((a, b) => b.promedio - a.promedio)
  const sinMuestra = datos.items.filter((s) => s.puntajePromedio === null).map((s) => nombreAgente(s.agenteId))
  const promedioCampana = datos.items.find((s) => s.promedioCampana !== null)?.promedioCampana ?? null

  return (
    <figure className="flex flex-col gap-3">
      {promedioCampana !== null && filas.length > 0 && (
        <figcaption className="flex items-center gap-2 text-meta text-texto-secundario">
          <span aria-hidden="true" className="h-3.5 w-0 border-l-2 border-dashed border-serie-campana" />
          Promedio de la campaña: <span className="font-medium text-carbon tabular-nums">{formatearNumero(promedioCampana)}</span>
        </figcaption>
      )}

      {filas.length > 0 ? (
        <div className="w-full" style={{ height: filas.length * ALTO_FILA + 32 }} aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={filas} layout="vertical" margin={{ top: 4, right: 40, bottom: 0, left: 0 }} barCategoryGap={8}>
              <CartesianGrid horizontal={false} stroke="var(--color-borde)" strokeOpacity={0.6} />
              <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={{ fill: 'var(--color-texto-secundario)', fontSize: 12 }} />
              <YAxis type="category" dataKey="nombre" width={120} tickLine={false} axisLine={false} tick={{ fill: 'var(--color-carbon)', fontSize: 13 }} />
              <Tooltip content={<Detalle />} cursor={{ fill: 'var(--color-alabastro)' }} />
              <Bar dataKey="promedio" fill={COLOR_AGENTE} radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false}>
                <LabelList dataKey="promedio" position="right" offset={10} formatter={(v: unknown) => formatearNumero(Number(v))} fill="var(--color-carbon)" fontSize={12} />
              </Bar>
              {promedioCampana !== null && <ReferenceLine x={promedioCampana} stroke={COLOR_CAMPANA} strokeWidth={2} strokeDasharray="5 4" ifOverflow="extendDomain" />}
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-borde px-4 py-8 text-center text-sm text-texto-secundario">
          Ningún agente alcanza todavía la muestra mínima de llamadas este mes.
        </p>
      )}

      {sinMuestra.length > 0 && (
        <p className="text-meta text-texto-secundario">Sin muestra suficiente: {sinMuestra.join(', ')}.</p>
      )}

      <div className="sr-only">
        <table>
        <caption>Promedio del mes por agente</caption>
        <thead>
          <tr>
            <th scope="col">Agente</th>
            <th scope="col">Promedio</th>
            <th scope="col">Llamadas que cuentan</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.agenteId}>
              <th scope="row">{f.nombre}</th>
              <td>{formatearNumero(f.promedio)}</td>
              <td>{f.elegibles}</td>
            </tr>
          ))}
        </tbody>
        </table>
      </div>
    </figure>
  )
}
