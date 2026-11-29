import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../../../shared/components/Badge'
import { Esqueleto, TablaEsqueleto } from '../../../shared/components/Esqueletos'
import { BadgeEstadoSuscripcion } from '../../../shared/components/estadosBadge'
import { EstadoError, EstadoVacio } from '../../../shared/components/EstadosVista'
import { IconoAlerta, IconoFlechaDer } from '../../../shared/components/Iconos'
import { useConsulta } from '../../../shared/hooks/useConsulta'
import type { Rol } from '../../../shared/types/comunes.types'
import { formatearFecha, formatearNumero } from '../../../shared/utils/formato'
import { periodoActual } from '../../desempeno/schemas/filtroDesempeno.schema'
import {
  cargarCampanasInicio,
  cargarPlanInicio,
  cargarUsuariosActivos,
  contarPendientesCalidad,
  type CampanaInicio,
  type PlanInicio,
} from '../api/inicioAdminApi'

const DIAS_AVISO_VENCIMIENTO = 7
const USO_AVISO_MINUTOS = 0.9

interface Aviso {
  clave: string
  texto: string
  ruta: string
  accion: string
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

/** Lo que impide trabajar: campañas que no pueden evaluar o revisar, y una suscripción o minutos al límite. */
function calcularAvisos(campanas: CampanaInicio[] | undefined, plan: PlanInicio | undefined): Aviso[] {
  const avisos: Aviso[] = []
  for (const { campana, supervisores } of campanas ?? []) {
    if (!campana.activa) continue
    if (campana.rubricaActivaId === null) {
      avisos.push({ clave: `rubrica-${campana.id}`, texto: `${campana.nombre} no tiene rúbrica activa: sus llamadas no se pueden evaluar.`, ruta: `/campanas/${campana.id}`, accion: 'Publicar rúbrica' })
    }
    if (supervisores === 0) {
      avisos.push({ clave: `supervisor-${campana.id}`, texto: `${campana.nombre} no tiene supervisor: sus evaluaciones no se pueden revisar.`, ruta: `/campanas/${campana.id}`, accion: 'Asignar' })
    }
  }
  if (plan) {
    const { suscripcion, consumo } = plan
    const dias = Math.ceil((new Date(suscripcion.fechaVencimiento).getTime() - Date.now()) / 86_400_000)
    if (suscripcion.estado === 'EnMora' || suscripcion.estado === 'Vencida') {
      avisos.push({ clave: 'suscripcion', texto: `La suscripción está ${suscripcion.estado === 'EnMora' ? 'en mora' : 'vencida'}.`, ruta: '/suscripcion', accion: 'Ver suscripción' })
    } else if (dias >= 0 && dias <= DIAS_AVISO_VENCIMIENTO) {
      avisos.push({ clave: 'vencimiento', texto: `La suscripción vence en ${plural(dias, 'día', 'días')}.`, ruta: '/suscripcion', accion: 'Ver suscripción' })
    }
    const usados = consumo.minutosFacturables + consumo.minutosReservados
    if (consumo.minutosContratados > 0 && usados / consumo.minutosContratados >= USO_AVISO_MINUTOS) {
      avisos.push({ clave: 'minutos', texto: `Ya se usó el ${Math.round((usados / consumo.minutosContratados) * 100)} % de los minutos del mes.`, ruta: '/suscripcion', accion: 'Ver consumo' })
    }
  }
  return avisos
}

function Avisos({ avisos }: { avisos: Aviso[] }) {
  if (avisos.length === 0) return null
  return (
    <ul className="flex animate-desplegar flex-col overflow-hidden rounded-lg border border-alerta/30 bg-alerta-fondo text-alerta" aria-label="Requiere atención">
      {avisos.map((a) => (
        <li key={a.clave} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-alerta/20 px-4 py-3 text-sm last:border-b-0">
          <IconoAlerta tamano={18} className="shrink-0" />
          <span className="min-w-0 flex-1">{a.texto}</span>
          <Link to={a.ruta} className="font-medium underline-offset-2 hover:underline">
            {a.accion}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Barra fina de 0 a 100 %. */
function Barra({ porcentaje, etiqueta }: { porcentaje: number; etiqueta: string }) {
  const valor = Math.min(100, Math.max(0, porcentaje))
  return (
    <div role="progressbar" aria-label={etiqueta} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(valor)} className="h-1.5 rounded-full bg-piedra">
      <div className="h-1.5 rounded-full bg-oliva" style={{ width: `${valor}%` }} />
    </div>
  )
}

function FilaCampana({ campana, supervisores, agentes, reporte }: CampanaInicio) {
  const activa = campana.activa
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 border-t border-borde px-6 py-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_4rem]">
      <div className="flex min-w-0 flex-col gap-1.5">
        <Link to={`/campanas/${campana.id}`} className="truncate font-medium hover:underline">
          {campana.nombre}
          {!activa && <span className="font-normal text-texto-secundario"> (inactiva)</span>}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {campana.rubricaActivaId ? (
            <Badge tono="exito" sinIcono>Rúbrica activa</Badge>
          ) : (
            <Badge tono={activa ? 'alerta' : 'neutro'} sinIcono>Sin rúbrica</Badge>
          )}
          {activa && supervisores === 0 && <Badge tono="alerta" sinIcono>Sin supervisor</Badge>}
          <span className="text-meta text-texto-secundario">
            {supervisores > 0 && `${plural(supervisores, 'supervisor', 'supervisores')} · `}
            {plural(agentes, 'agente', 'agentes')}
          </span>
        </div>
      </div>

      <div className="col-span-2 row-start-2 flex flex-col gap-1.5 md:col-span-1 md:row-start-auto">
        {!activa ? (
          <span className="text-meta text-texto-secundario">No recibe llamadas.</span>
        ) : (
          <>
            <Barra porcentaje={reporte?.promedio ?? 0} etiqueta={`Promedio del mes de ${campana.nombre}`} />
            <span className="text-meta text-texto-secundario tabular-nums">
              {reporte && reporte.llamadasElegibles > 0 ? plural(reporte.llamadasElegibles, 'llamada', 'llamadas') : 'Sin llamadas que cuenten este mes'}
              {reporte && !reporte.muestraSuficiente && reporte.llamadasElegibles > 0 && ' · muestra insuficiente'}
              {reporte && reporte.criticosFallidos > 0 && ` · ${plural(reporte.criticosFallidos, 'crítico fallido', 'críticos fallidos')}`}
            </span>
          </>
        )}
      </div>

      <span className={`text-right font-titulo text-h3 font-semibold tabular-nums ${reporte?.promedio == null ? 'text-texto-secundario' : ''}`}>
        {activa ? (reporte?.promedio == null ? '—' : formatearNumero(reporte.promedio)) : ''}
      </span>
    </li>
  )
}

function Campanas({ datos, error, onReintentar }: { datos?: CampanaInicio[]; error?: string; onReintentar: () => void }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-lg border border-borde bg-superficie" aria-label="Campañas">
      <header className="flex items-baseline justify-between gap-3 px-6 pt-5 pb-4">
        <h2 className="font-titulo text-h3 font-semibold">Campañas</h2>
        <span className="text-meta text-texto-secundario">Promedio del mes</span>
      </header>
      {error && <EstadoError mensaje={error} onReintentar={onReintentar} />}
      {!error && !datos && <TablaEsqueleto texto="Cargando campañas…" filas={3} columnas={3} />}
      {!error && datos && datos.length === 0 && (
        <EstadoVacio titulo="Crea tu primera campaña" descripcion="Una campaña agrupa agentes y supervisores y se evalúa con su rúbrica." />
      )}
      {!error && datos && datos.length > 0 && (
        <ul>
          {datos.map((c) => (
            <FilaCampana key={c.campana.id} {...c} />
          ))}
        </ul>
      )}
      <Link to="/campanas" className="flex items-center justify-between border-t border-borde px-6 py-3 text-sm font-medium text-oliva hover:bg-alabastro">
        Gestionar campañas
        <IconoFlechaDer tamano={16} />
      </Link>
    </section>
  )
}

function Panel({ titulo, extra, children }: { titulo: ReactNode; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-borde bg-superficie px-5 py-4">
      <header className="flex items-center justify-between gap-3">
        <h2 className="font-medium">{titulo}</h2>
        {extra}
      </header>
      {children}
    </section>
  )
}

function Medidor({ etiqueta, valor, total }: { etiqueta: string; valor: number; total: number | null }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-sm">
        <span>{etiqueta}</span>
        <span className="tabular-nums">{total === null ? `${formatearNumero(valor)} · sin límite` : `${formatearNumero(valor)} de ${formatearNumero(total)}`}</span>
      </div>
      {total !== null && <Barra porcentaje={total > 0 ? (valor / total) * 100 : 0} etiqueta={`${etiqueta}: ${valor} de ${total}`} />}
    </div>
  )
}

const ROLES_EQUIPO: { rol: Rol; uno: string; varios: string }[] = [
  { rol: 'Agente', uno: 'agente', varios: 'agentes' },
  { rol: 'Supervisor', uno: 'supervisor', varios: 'supervisores' },
  { rol: 'Auditor', uno: 'auditor', varios: 'auditores' },
  { rol: 'AdminEmpresa', uno: 'administrador', varios: 'administradores' },
]

function CargandoPanel() {
  return (
    <div role="status" className="flex animate-aparecer flex-col gap-3">
      <span className="sr-only">Cargando…</span>
      <Esqueleto className="h-3.5 w-2/3" />
      <Esqueleto className="h-1.5 w-full" />
      <Esqueleto className="h-3.5 w-1/2" />
    </div>
  )
}

/**
 * Inicio del AdminEmpresa: el estado de su empresa. Arriba, solo si hay algo que impide trabajar, los avisos;
 * a la izquierda las campañas (rúbrica, equipo y promedio del mes) y a la derecha el plan, el equipo y la calidad.
 */
export function InicioAdmin() {
  const periodo = periodoActual()
  const campanas = useConsulta(`inicio-admin-campanas-${periodo}`, () => cargarCampanasInicio(periodo))
  const plan = useConsulta(`inicio-admin-plan-${periodo}`, () => cargarPlanInicio(periodo))
  const usuarios = useConsulta('inicio-admin-usuarios', cargarUsuariosActivos)
  const calidad = useConsulta('inicio-admin-calidad', contarPendientesCalidad)

  const supervisoresActivos = usuarios.datos?.filter((u) => u.rol === 'Supervisor').length ?? 0
  const consumo = plan.datos?.consumo

  return (
    <div className="flex flex-col gap-6">
      <Avisos avisos={calcularAvisos(campanas.datos, plan.datos)} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <Campanas datos={campanas.datos} error={campanas.error} onReintentar={campanas.recargar} />

        <div className="flex min-w-0 flex-col gap-6">
          <Panel
            titulo={plan.datos?.plan ? `Plan ${plan.datos.plan.nombre}` : 'Plan'}
            extra={plan.datos && <BadgeEstadoSuscripcion estado={plan.datos.suscripcion.estado} />}
          >
            {plan.error && <EstadoError mensaje={plan.error} onReintentar={plan.recargar} />}
            {!plan.error && !plan.datos && <CargandoPanel />}
            {!plan.error && plan.datos && consumo && (
              <>
                <Medidor etiqueta="Minutos del mes" valor={Math.round(consumo.minutosFacturables + consumo.minutosReservados)} total={consumo.minutosContratados} />
                <Medidor etiqueta="Supervisores" valor={supervisoresActivos} total={plan.datos.plan?.limiteSupervisores ?? null} />
                <p className="text-meta text-texto-secundario tabular-nums">
                  Vence el {formatearFecha(plan.datos.suscripcion.fechaVencimiento)} · {formatearNumero(Math.floor(consumo.minutosDisponibles))} min disponibles
                </p>
                <Link to="/suscripcion" className="text-sm font-medium text-oliva hover:underline">
                  Ver suscripción
                </Link>
              </>
            )}
          </Panel>

          <Panel titulo="Equipo" extra={usuarios.datos && <span className="text-meta text-texto-secundario">{plural(usuarios.datos.length, 'usuario activo', 'usuarios activos')}</span>}>
            {usuarios.error && <EstadoError mensaje={usuarios.error} onReintentar={usuarios.recargar} />}
            {!usuarios.error && !usuarios.datos && <CargandoPanel />}
            {!usuarios.error && usuarios.datos && (
              <>
                <dl className="grid grid-cols-2 gap-3">
                  {ROLES_EQUIPO.map(({ rol, uno, varios }) => {
                    const n = usuarios.datos?.filter((u) => u.rol === rol).length ?? 0
                    return (
                      <div key={rol} className="flex items-baseline gap-2">
                        <dd className="font-titulo text-h3 font-semibold tabular-nums">{n}</dd>
                        <dt className="text-sm text-texto-secundario">{n === 1 ? uno : varios}</dt>
                      </div>
                    )
                  })}
                </dl>
                <Link to="/usuarios" className="text-sm font-medium text-oliva hover:underline">
                  Gestionar usuarios
                </Link>
              </>
            )}
          </Panel>

          <Panel titulo="Calidad">
            {calidad.error && <EstadoError mensaje={calidad.error} onReintentar={calidad.recargar} />}
            {!calidad.error && !calidad.datos && <CargandoPanel />}
            {!calidad.error && calidad.datos && (
              <div className="flex flex-col text-sm">
                <Link to="/llamadas" className="flex justify-between border-b border-borde py-2 hover:text-oliva">
                  <span>Evaluaciones por revisar</span>
                  <span className="font-medium tabular-nums">{calidad.datos.porRevisar}</span>
                </Link>
                <Link to="/disputas" className="flex justify-between py-2 hover:text-oliva">
                  <span>Disputas abiertas</span>
                  <span className="font-medium tabular-nums">{calidad.datos.disputasAbiertas}</span>
                </Link>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  )
}
