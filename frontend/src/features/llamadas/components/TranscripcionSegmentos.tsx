import { useImperativeHandle, useRef } from 'react'
import type { ReactNode, Ref } from 'react'
import type { SegmentoDto } from '../types/llamada.types'
import { partirPorCitas } from '../utils/citas'
import { formatearSegundos } from '../utils/tiempo'

/** Lleva un segmento a la vista dentro de la lista (sin mover la página). */
export interface ControlTranscripcion {
  mostrarSegmento: (segmentoId: string) => void
}

interface PropsTranscripcionSegmentos {
  segmentos: SegmentoDto[]
  /** segmentoId → citas que se resaltan en ese segmento. */
  citas: ReadonlyMap<string, string[]>
  /** Segundo que está sonando: su segmento se marca. */
  posicion?: number
  onSaltar: (segundos: number) => void
  /** Acción opcional por segmento (por ejemplo, agregarlo como evidencia al ajustar). */
  accion?: (segmento: SegmentoDto) => ReactNode
  control?: Ref<ControlTranscripcion>
  className?: string
}

const prefiereMenosMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Transcripción por segmentos con las citas resaltadas. El texto ya llega enmascarado. */
export function TranscripcionSegmentos({ segmentos, citas, posicion, onSaltar, accion, control, className = '' }: PropsTranscripcionSegmentos) {
  const lista = useRef<HTMLOListElement>(null)

  useImperativeHandle(control, () => ({
    mostrarSegmento: (segmentoId: string) => {
      const contenedor = lista.current
      const fila = contenedor?.querySelector<HTMLElement>(`[data-segmento="${segmentoId}"]`)
      if (!contenedor || !fila) return
      const desplazamiento = fila.getBoundingClientRect().top - contenedor.getBoundingClientRect().top
      contenedor.scrollTo({ top: contenedor.scrollTop + desplazamiento - 8, behavior: prefiereMenosMovimiento() ? 'auto' : 'smooth' })
    },
  }))

  return (
    <ol ref={lista} className={`flex flex-col gap-1 overflow-y-auto ${className}`}>
      {segmentos.map((s) => {
        const citasSegmento = citas.get(s.id) ?? []
        const citado = citasSegmento.length > 0
        const sonando = posicion !== undefined && posicion >= s.inicioSeg && posicion < s.finSeg
        return (
          <li
            key={s.id}
            data-segmento={s.id}
            className={`grid grid-cols-[3rem_minmax(0,1fr)] gap-2 rounded-lg border-l-2 px-3 py-2 transition-colors ${
              sonando ? 'border-oliva' : 'border-transparent'
            } ${citado ? 'bg-piedra' : ''}`}
          >
            <button
              type="button"
              onClick={() => onSaltar(s.inicioSeg)}
              className="self-start pt-0.5 text-left text-meta text-texto-secundario tabular-nums underline-offset-2 hover:text-carbon hover:underline"
              aria-label={`Reproducir desde ${formatearSegundos(s.inicioSeg)}`}
            >
              {formatearSegundos(s.inicioSeg)}
            </button>
            <div className="flex flex-col gap-1">
              <p className="text-sm">
                <span className="mr-1.5 font-medium">{s.hablante}</span>
                {partirPorCitas(s.textoRedactado, citasSegmento).map((t, i) =>
                  t.resaltado ? (
                    <mark key={i} className="rounded-sm bg-alerta-fondo px-0.5 text-carbon">
                      {t.texto}
                    </mark>
                  ) : (
                    <span key={i}>{t.texto}</span>
                  ),
                )}
              </p>
              {accion?.(s)}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
