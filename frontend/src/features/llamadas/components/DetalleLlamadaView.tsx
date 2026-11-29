import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EncabezadoPagina } from '../../../shared/components/EncabezadoPagina'
import { EstadoCarga, EstadoError } from '../../../shared/components/EstadosVista'
import { AlertaFormulario } from '../../../shared/components/Formulario'
import { IconoFlechaIzq } from '../../../shared/components/Iconos'
import { useConsulta } from '../../../shared/hooks/useConsulta'
import { useSesion } from '../../auth/context/useSesion'
import { obtenerEvaluacion } from '../api/llamadasApi'
import { useCatalogosLlamadas } from '../hooks/useCatalogosLlamadas'
import { useSeguimientoLlamada } from '../hooks/useSeguimientoLlamada'
import type { EvaluacionDto, EvidenciaDto } from '../types/llamada.types'
import { citasPorSegmento } from '../utils/citas'
import { CLASE_ENLACE_ACCION } from '../utils/estilos'
import { idCorto } from '../utils/tiempo'
import { AccionEvaluar } from './AccionEvaluar'
import { EvaluacionLlamadaCard } from './EvaluacionLlamadaCard'
import { LineaTiempoEvidencias, type MarcaEvidencia } from './LineaTiempoEvidencias'
import { ReproductorAudio, type ControlAudio } from './ReproductorAudio'
import { ResumenLlamadaCard } from './ResumenLlamadaCard'
import { TranscripcionCard } from './TranscripcionCard'
import type { ControlTranscripcion } from './TranscripcionSegmentos'

/** Se abre primero el criterio que no cumple: es el que más conviene mirar. */
const criterioParaEmpezar = (evaluacion: EvaluacionDto) =>
  (evaluacion.criterios.find((c) => !c.cumple) ?? evaluacion.criterios[0])?.criterioId ?? ''

/**
 * Detalle de una llamada: estado en vivo y, arriba, el audio con una marca por evidencia.
 * Debajo, en dos columnas, la evaluación por criterio y la transcripción con las citas del criterio abierto resaltadas.
 */
export function DetalleLlamadaView() {
  const { id = '' } = useParams()
  const { sesion } = useSesion()
  const rol = sesion?.rol ?? 'Agente'
  const catalogos = useCatalogosLlamadas(rol)
  const { datos: llamada, error, recargar, enProceso } = useSeguimientoLlamada(id)
  const audio = useRef<ControlAudio>(null)
  const transcripcion = useRef<ControlTranscripcion>(null)
  const [elegido, setElegido] = useState<string | null>(null)
  const [posicion, setPosicion] = useState(0)
  const [duracionAudio, setDuracionAudio] = useState<number | null>(null)
  // El error de "Evaluar con IA" va sobre el contenido, no en el encabezado, para no desacomodarlo.
  const [errorEvaluar, setErrorEvaluar] = useState<string | null>(null)

  const tieneEvaluacion = llamada?.requiereRevision != null
  // La clave incluye el estado: la evaluación se pide cuando la IA termina (y se vuelve a pedir si cambia).
  const evaluacion = useConsulta(`evaluacion-${id}-${llamada?.estado ?? ''}-${tieneEvaluacion}`, () =>
    tieneEvaluacion ? obtenerEvaluacion(id) : Promise.resolve(null),
  )

  const saltarA = (segundos: number) => audio.current?.saltarA(segundos)
  const volver = (
    <Link to="/llamadas" className={CLASE_ENLACE_ACCION}>
      <IconoFlechaIzq tamano={18} />
      Volver a llamadas
    </Link>
  )

  if (error) {
    return (
      <>
        <EncabezadoPagina titulo="Detalle de llamada" acciones={volver} />
        <EstadoError mensaje={error} onReintentar={recargar} />
      </>
    )
  }
  if (!llamada) return <EstadoCarga texto="Cargando llamada…" />

  const datosEvaluacion = evaluacion.datos ?? undefined
  const seleccionado =
    datosEvaluacion && datosEvaluacion.criterios.some((c) => c.criterioId === elegido)
      ? (elegido as string)
      : datosEvaluacion
        ? criterioParaEmpezar(datosEvaluacion)
        : ''
  const criterio = datosEvaluacion?.criterios.find((c) => c.criterioId === seleccionado)
  const marcas: MarcaEvidencia[] = (datosEvaluacion?.criterios ?? []).flatMap((c) =>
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
    const primera = datosEvaluacion?.criterios.find((c) => c.criterioId === criterioId)?.evidencias[0]
    if (primera) transcripcion.current?.mostrarSegmento(primera.segmentoId)
  }
  const irAEvidencia = (evidencia: EvidenciaDto) => {
    transcripcion.current?.mostrarSegmento(evidencia.segmentoId)
    saltarA(evidencia.inicioSeg)
  }

  const acciones = (
    <>
      {volver}
      {rol === 'Supervisor' && <AccionEvaluar llamada={llamada} onIniciada={recargar} onError={setErrorEvaluar} />}
    </>
  )

  return (
    <>
      <EncabezadoPagina titulo={`Llamada ${idCorto(llamada.id)}`} acciones={acciones} />
      <div className="flex flex-col gap-6">
        <AlertaFormulario mensaje={errorEvaluar} />
        <ResumenLlamadaCard
          llamada={llamada}
          nombreCampana={catalogos.nombreCampana(llamada.campanaId)}
          nombreAgente={catalogos.nombreAgente?.(llamada.agenteId) ?? null}
          enProceso={enProceso}
        />
        <ReproductorAudio llamadaId={llamada.id} control={audio} onTiempo={setPosicion} onDuracion={setDuracionAudio}>
          {marcas.length > 0 && (
            <LineaTiempoEvidencias duracion={duracionAudio ?? llamada.duracionSeg} posicion={posicion} marcas={marcas} onSaltar={saltarA} />
          )}
        </ReproductorAudio>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          {tieneEvaluacion ? (
            <EvaluacionLlamadaCard
              llamadaId={llamada.id}
              rol={rol}
              evaluacion={datosEvaluacion}
              error={evaluacion.error}
              onReintentar={evaluacion.recargar}
              criterioSeleccionado={seleccionado}
              onSeleccionar={seleccionar}
              onEvidencia={irAEvidencia}
            />
          ) : (
            <p className="rounded-lg border border-dashed border-borde px-6 py-10 text-center text-sm text-texto-secundario">
              La evaluación aparece cuando la IA termina de procesar la llamada.
            </p>
          )}
          <TranscripcionCard
            llamadaId={llamada.id}
            claveEstado={llamada.estado}
            onSaltar={saltarA}
            citas={citasPorSegmento(criterio?.evidencias ?? [])}
            nombreCriterio={criterio?.nombre}
            posicion={posicion}
            control={transcripcion}
          />
        </div>
      </div>
    </>
  )
}
