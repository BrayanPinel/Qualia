import { Link } from 'react-router-dom'
import { listarCampanasVisibles } from '../../../shared/api/campanasVisiblesApi'
import { Badge } from '../../../shared/components/Badge'
import { TablaEsqueleto } from '../../../shared/components/Esqueletos'
import { EstadoError, EstadoVacio } from '../../../shared/components/EstadosVista'
import { Tarjeta } from '../../../shared/components/Tarjeta'
import { useConsulta } from '../../../shared/hooks/useConsulta'
import { nombreIdioma } from '../../../shared/types/campanas.types'
import { formatearNumero } from '../../../shared/utils/formato'
import { obtenerReporteCampana } from '../../desempeno/api/desempenoApi'
import { periodoActual } from '../../desempeno/schemas/filtroDesempeno.schema'
import { nombreMes } from '../utils/periodo'

/** Campañas que se muestran en el inicio; el detalle completo está en Reportes. */
const MAXIMO_CAMPANAS = 8

/** Promedio del mes por campaña (GET reportes/campanas/{id}). AdminEmpresa, Supervisor asignado y Auditor. */
async function cargarPromedios(periodo: string) {
  const campanas = (await listarCampanasVisibles()).filter((c) => c.activa).slice(0, MAXIMO_CAMPANAS)
  const reportes = await Promise.all(campanas.map((c) => obtenerReporteCampana({ campanaId: c.id, periodo })))
  return campanas.map((c, i) => ({ campana: c, reporte: reportes[i] }))
}

/** Cómo va cada campaña este mes: promedio con una barra de 0 a 100, llamadas que cuentan y críticos fallidos. */
export function PromediosCampanas({ titulo }: { titulo: string }) {
  const periodo = periodoActual()
  const { datos, error, recargar } = useConsulta(`inicio-promedios-${periodo}`, () => cargarPromedios(periodo))

  return (
    <Tarjeta
      titulo={titulo}
      descripcion={`${nombreMes(periodo)}. Solo cuentan las evaluaciones oficiales sin disputa abierta.`}
      acciones={
        <Link to="/reportes" className="text-sm font-medium text-oliva hover:underline">
          Ver reportes
        </Link>
      }
      sinRelleno
    >
      {error && <EstadoError mensaje={error} onReintentar={recargar} />}
      {!error && !datos && <TablaEsqueleto texto="Calculando promedios…" filas={3} columnas={3} />}
      {!error && datos && datos.length === 0 && <EstadoVacio titulo="Sin campañas activas" descripcion="Cuando haya campañas activas, aquí verás su promedio del mes." />}
      {!error && datos && datos.length > 0 && (
        <ul className="border-t border-borde">
          {datos.map(({ campana, reporte }) => (
            <li key={campana.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 border-b border-borde px-6 py-4 last:border-b-0 md:grid-cols-[14rem_minmax(0,1fr)_15rem]">
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{campana.nombre}</span>
                <span className="text-meta text-texto-secundario">{nombreIdioma(campana.idioma)}</span>
              </span>
              <div className="col-span-2 row-start-2 flex items-center gap-3 md:col-span-1 md:row-start-auto">
                <div className="h-1.5 flex-1 rounded-full bg-piedra">
                  {reporte.promedio !== null && <div className="h-1.5 rounded-full bg-oliva" style={{ width: `${reporte.promedio}%` }} />}
                </div>
                <span className="w-12 text-right font-titulo text-h3 font-semibold tabular-nums">
                  {reporte.promedio === null ? '—' : formatearNumero(reporte.promedio)}
                </span>
              </div>
              <span className="flex flex-wrap justify-end gap-2 text-meta text-texto-secundario tabular-nums">
                {reporte.llamadasElegibles} {reporte.llamadasElegibles === 1 ? 'llamada' : 'llamadas'}
                {!reporte.muestraSuficiente && <Badge tono="neutro" sinIcono>Muestra insuficiente</Badge>}
                {reporte.criticosFallidos > 0 && (
                  <Badge tono="error" sinIcono>
                    {reporte.criticosFallidos} {reporte.criticosFallidos === 1 ? 'crítico fallido' : 'críticos fallidos'}
                  </Badge>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Tarjeta>
  )
}
