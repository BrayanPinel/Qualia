import type { Ref } from 'react'
import { EstadoCarga, EstadoError, EstadoVacio } from '../../../shared/components/EstadosVista'
import { Tarjeta } from '../../../shared/components/Tarjeta'
import { useConsulta } from '../../../shared/hooks/useConsulta'
import { obtenerTranscripcion } from '../api/llamadasApi'
import { TranscripcionSegmentos, type ControlTranscripcion } from './TranscripcionSegmentos'

interface PropsTranscripcion {
  llamadaId: string
  /** Cambia cuando cambia el estado de la llamada: la transcripción aparece al terminar de transcribir. */
  claveEstado: string
  onSaltar: (segundos: number) => void
  /** Citas del criterio abierto (segmentoId → citas) y su nombre, para la descripción. */
  citas: ReadonlyMap<string, string[]>
  nombreCriterio?: string
  posicion: number
  control: Ref<ControlTranscripcion>
}

/** Transcripción por segmentos (texto ya enmascarado por el backend) con las citas del criterio abierto resaltadas. */
export function TranscripcionCard({ llamadaId, claveEstado, onSaltar, citas, nombreCriterio, posicion, control }: PropsTranscripcion) {
  const { datos, error, cargando, recargar } = useConsulta(`transcripcion-${llamadaId}-${claveEstado}`, () =>
    obtenerTranscripcion(llamadaId),
  )

  return (
    <Tarjeta
      titulo="Transcripción"
      descripcion={nombreCriterio ? `Resaltadas, las citas de «${nombreCriterio}». Los datos sensibles llegan enmascarados.` : 'Los datos sensibles llegan enmascarados.'}
      className="lg:sticky lg:top-6"
    >
      {error && <EstadoError mensaje={error} onReintentar={recargar} />}
      {!error && !datos && cargando && <EstadoCarga texto="Cargando transcripción…" />}
      {!error && datos && datos.length === 0 && (
        <EstadoVacio titulo="Sin transcripción" descripcion="La transcripción aparece cuando la llamada termina de procesarse." />
      )}
      {!error && datos && datos.length > 0 && (
        <TranscripcionSegmentos
          segmentos={datos}
          citas={citas}
          posicion={posicion}
          onSaltar={onSaltar}
          control={control}
          className="max-h-[32rem] lg:max-h-[calc(100vh-14rem)]"
        />
      )}
    </Tarjeta>
  )
}
