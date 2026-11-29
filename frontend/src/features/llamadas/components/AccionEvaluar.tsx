import { useState } from 'react'
import { extraerMensajeErrorBackend } from '../../../shared/api/extraerMensajeErrorBackend'
import { Boton } from '../../../shared/components/Boton'
import { IconoRecargar } from '../../../shared/components/Iconos'
import { iniciarEvaluacion } from '../api/llamadasApi'
import type { LlamadaDto } from '../types/llamada.types'

interface PropsAccionEvaluar {
  llamada: LlamadaDto
  onIniciada: () => void
  /** Mensaje del backend si no se pudo iniciar (null al reintentar). La vista lo muestra fuera del encabezado. */
  onError: (mensaje: string | null) => void
}

/** "Evaluar" (Disponible) o "Reintentar" (Fallida). Solo el Supervisor asignado puede iniciar la evaluación. */
export function AccionEvaluar({ llamada, onIniciada, onError }: PropsAccionEvaluar) {
  const [enviando, setEnviando] = useState(false)

  if (llamada.estado !== 'Disponible' && llamada.estado !== 'Fallida') return null
  const reintento = llamada.estado === 'Fallida'

  const iniciar = async () => {
    onError(null)
    setEnviando(true)
    try {
      await iniciarEvaluacion(llamada.id)
      onIniciada()
    } catch (e) {
      onError(extraerMensajeErrorBackend(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Boton cargando={enviando} icono={reintento ? <IconoRecargar tamano={18} /> : undefined} onClick={iniciar}>
      {reintento ? 'Reintentar evaluación' : 'Evaluar con IA'}
    </Boton>
  )
}
