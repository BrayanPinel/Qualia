import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Badge } from '../../../shared/components/Badge'
import { Boton } from '../../../shared/components/Boton'
import { EncabezadoPagina } from '../../../shared/components/EncabezadoPagina'
import { DetalleEsqueleto } from '../../../shared/components/Esqueletos'
import { BadgeOficial } from '../../../shared/components/estadosBadge'
import { EstadoError } from '../../../shared/components/EstadosVista'
import { IconoEditar, IconoFlechaIzq } from '../../../shared/components/Iconos'
import { Tarjeta } from '../../../shared/components/Tarjeta'
import { useConsulta } from '../../../shared/hooks/useConsulta'
import { formatearNumero } from '../../../shared/utils/formato'
import { useSesion } from '../../auth/context/useSesion'
import { LineaTiempoEvidencias, type MarcaEvidencia } from '../../llamadas/components/LineaTiempoEvidencias'
import { ReproductorAudio, type ControlAudio } from '../../llamadas/components/ReproductorAudio'
import { TranscripcionSegmentos, type ControlTranscripcion } from '../../llamadas/components/TranscripcionSegmentos'
import { useCatalogosLlamadas } from '../../llamadas/hooks/useCatalogosLlamadas'
import { ETIQUETA_ESTADO_EVALUACION, type EvaluacionDto, type EvidenciaDto } from '../../llamadas/types/llamada.types'
import { citasPorSegmento } from '../../llamadas/utils/citas'
import { CLASE_ENLACE_ACCION } from '../../llamadas/utils/estilos'
import { idCorto } from '../../llamadas/utils/tiempo'
import { cargarDatosRevision } from '../api/revisionApi'
import { AjusteEvaluacionForm } from './AjusteEvaluacionForm'
import { ConfirmarEvaluacionBoton } from './ConfirmarEvaluacionBoton'
import { ConflictoRevision } from './ConflictoRevision'
import { ListaCriteriosEvaluacion } from '../../llamadas/components/ListaCriteriosEvaluacion'

/** Se abre primero el criterio que no cumple: es el que más conviene revisar. */
const criterioParaEmpezar = (evaluacion: EvaluacionDto) =>
  (evaluacion.criterios.find((c) => !c.cumple) ?? evaluacion.criterios[0])?.criterioId ?? ''

/**
 * /revision/:llamadaId — el Supervisor asignado confirma la propuesta de la IA o la ajusta.
 * Dos columnas: criterios a la izquierda y transcripción a la derecha, con las citas del criterio abierto resaltadas.
 * Arriba, el audio con una marca por evidencia. Se abre por id de llamada (bandeja o detalle de la llamada).
 */
export function RevisionEvaluacionView() {
  const { llamadaId = '' } = useParams()
  const navegar = useNavigate()
  const { sesion } = useSesion()
  const catalogos = useCatalogosLlamadas(sesion?.rol ?? 'Supervisor')
  const [ajustando, setAjustando] = useState(false)
  const [conflicto, setConflicto] = useState<string | null>(null)
  const [elegido, setElegido] = useState<string | null>(null)
  const [posicion, setPosicion] = useState(0)
  const [duracionAudio, setDuracionAudio] = useState<number | null>(null)
  const audio = useRef<ControlAudio>(null)
  const transcripcion = useRef<ControlTranscripcion>(null)
  const { datos, error, recargar } = useConsulta(`revision-${llamadaId}`, () => cargarDatosRevision(llamadaId))

  const volver = (
    <Link to="/revision" className={CLASE_ENLACE_ACCION}>
      <IconoFlechaIzq tamano={18} />
      Volver a la bandeja
    </Link>
  )
  // El router no reinicia el scroll: tras decidir, el detalle de la llamada se muestra desde arriba.
  const terminar = () => {
    navegar(`/llamadas/${llamadaId}`)
    window.scrollTo(0, 0)
  }
  const alConflicto = (mensaje: string) => {
    setConflicto(mensaje)
    setAjustando(false)
  }
  const recargarEvaluacion = () => {
    setConflicto(null)
    recargar()
  }
  const saltarA = (segundos: number) => audio.current?.saltarA(segundos)

  if (error) {
    return (
      <>
        <EncabezadoPagina titulo="Revisión de calidad" acciones={volver} />
        <EstadoError mensaje={error} onReintentar={recargar} />
      </>
    )
  }
  if (!datos) return <DetalleEsqueleto texto="Cargando evaluación…" lineas={5} />

  const { evaluacion, segmentos, llamada } = datos
  const yaConfirmada = evaluacion.estado === 'ConfirmadaPorSupervisor'
  // Si el criterio elegido ya no existe (otra revisión cambió la evaluación), se vuelve al inicial.
  const seleccionado = evaluacion.criterios.some((c) => c.criterioId === elegido) ? (elegido as string) : criterioParaEmpezar(evaluacion)
  const criterio = evaluacion.criterios.find((c) => c.criterioId === seleccionado)
  const citas = citasPorSegmento(criterio?.evidencias ?? [])
  const duracion = duracionAudio ?? llamada.duracionSeg
  const marcas: MarcaEvidencia[] = evaluacion.criterios.flatMap((c) =>
    c.evidencias.map((e) => ({
      clave: `${c.criterioId}-${e.segmentoId}-${e.inicioSeg}`,
      segundos: e.inicioSeg,
      criterio: c.nombre,
      cumple: c.cumple,
      destacada: c.criterioId === seleccionado,
    })),
  )

  const seleccionar = (criterioId: string) => {
    setElegido(criterioId)
    const primera = evaluacion.criterios.find((c) => c.criterioId === criterioId)?.evidencias[0]
    if (primera) transcripcion.current?.mostrarSegmento(primera.segmentoId)
  }
  const irAEvidencia = (evidencia: EvidenciaDto) => {
    transcripcion.current?.mostrarSegmento(evidencia.segmentoId)
    saltarA(evidencia.inicioSeg)
  }

  const nombreAgente = catalogos.nombreAgente?.(llamada.agenteId)
  const contexto = [nombreAgente, catalogos.nombreCampana(llamada.campanaId)].filter(Boolean).join(' · ')

  return (
    <>
      <EncabezadoPagina
        titulo={`Revisión de la llamada ${idCorto(llamadaId)}`}
        descripcion={contexto}
        acciones={
          <>
            {volver}
            <Link to={`/llamadas/${llamadaId}`} className={CLASE_ENLACE_ACCION}>Ver llamada</Link>
          </>
        }
      />
      <div className="flex flex-col gap-6">
        {conflicto && <ConflictoRevision mensaje={conflicto} onRecargar={recargarEvaluacion} />}

        <Tarjeta>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <p className="text-meta text-texto-secundario">Puntaje total</p>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-titulo text-h1 font-bold tabular-nums">{formatearNumero(evaluacion.puntajeTotal)}</span>
                <BadgeOficial requiereRevision={!evaluacion.oficial} />
                <Badge tono="neutro" sinIcono>{ETIQUETA_ESTADO_EVALUACION[evaluacion.estado]}</Badge>
              </div>
              <p className="text-meta text-texto-secundario">
                Revisión {evaluacion.revision} · {evaluacion.modeloUsado}
              </p>
            </div>
            {!ajustando && !conflicto && (
              <div className="flex flex-wrap justify-end gap-2">
                <Boton variante="secundario" icono={<IconoEditar tamano={18} />} onClick={() => setAjustando(true)}>
                  Ajustar evaluación
                </Boton>
                {!yaConfirmada && <ConfirmarEvaluacionBoton evaluacion={evaluacion} onConfirmada={terminar} onConflicto={alConflicto} />}
              </div>
            )}
          </div>
        </Tarjeta>

        <ReproductorAudio llamadaId={llamadaId} control={audio} onTiempo={setPosicion} onDuracion={setDuracionAudio}>
          <LineaTiempoEvidencias duracion={duracion} posicion={posicion} marcas={marcas} onSaltar={saltarA} />
        </ReproductorAudio>

        {ajustando ? (
          <AjusteEvaluacionForm
            key={evaluacion.revision}
            evaluacion={evaluacion}
            segmentos={segmentos}
            criterioInicial={seleccionado}
            posicion={posicion}
            onSaltar={saltarA}
            onAjustada={terminar}
            onCancelar={() => setAjustando(false)}
            onConflicto={alConflicto}
          />
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <ListaCriteriosEvaluacion
              criterios={evaluacion.criterios}
              seleccionado={seleccionado}
              onSeleccionar={seleccionar}
              onEvidencia={irAEvidencia}
            />
            <Tarjeta
              titulo="Transcripción"
              descripcion={criterio ? `Resaltadas, las citas de «${criterio.nombre}». Los datos sensibles llegan enmascarados.` : undefined}
              className="lg:sticky lg:top-6"
            >
              <TranscripcionSegmentos
                segmentos={segmentos}
                citas={citas}
                posicion={posicion}
                onSaltar={saltarA}
                control={transcripcion}
                className="max-h-[32rem] lg:max-h-[calc(100vh-14rem)]"
              />
            </Tarjeta>
          </div>
        )}
      </div>
    </>
  )
}
