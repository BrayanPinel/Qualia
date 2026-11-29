import { formatearSegundos } from '../utils/tiempo'

/** Una evidencia en la línea de tiempo: dónde está, de qué criterio es y si ese criterio cumple. */
export interface MarcaEvidencia {
  clave: string
  segundos: number
  criterio: string
  cumple: boolean
  /** Pertenece al criterio que se está mirando: se dibuja más alta. */
  destacada: boolean
}

interface PropsLineaTiempo {
  duracion: number
  posicion: number
  marcas: MarcaEvidencia[]
  onSaltar: (segundos: number) => void
}

/**
 * Línea de tiempo del audio con una marca por evidencia (verde si el criterio cumple, roja si no).
 * Cada marca es un botón: el audio salta a ese segundo. La compartirán la revisión y el detalle de la llamada.
 */
export function LineaTiempoEvidencias({ duracion, posicion, marcas, onSaltar }: PropsLineaTiempo) {
  if (duracion <= 0) return null
  const porcentaje = (segundos: number) => `${Math.min(100, Math.max(0, (segundos / duracion) * 100))}%`

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <div className="relative h-7 flex-1">
          <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-borde" />
          <div className="absolute top-1/2 left-0 h-0.5 -translate-y-1/2 rounded-full bg-oliva" style={{ width: porcentaje(posicion) }} />
          {marcas.map((m) => (
            <button
              key={m.clave}
              type="button"
              onClick={() => onSaltar(m.segundos)}
              title={`${m.criterio} · ${formatearSegundos(m.segundos)}`}
              aria-label={`Escuchar evidencia de ${m.criterio} en ${formatearSegundos(m.segundos)} (${m.cumple ? 'cumple' : 'no cumple'})`}
              className="group absolute top-1/2 flex h-7 w-4 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm"
              style={{ left: porcentaje(m.segundos) }}
            >
              <span
                className={`block w-1 rounded-full transition-[height] duration-150 ${m.cumple ? 'bg-exito' : 'bg-error'} ${
                  m.destacada ? 'h-6 ring-2 ring-carbon ring-offset-1' : 'h-3.5 group-hover:h-5'
                }`}
              />
            </button>
          ))}
        </div>
        <span className="shrink-0 text-meta text-texto-secundario tabular-nums">
          {formatearSegundos(posicion)} / {formatearSegundos(duracion)}
        </span>
      </div>
      <p className="text-meta text-texto-secundario">
        Cada marca es una evidencia: verde si su criterio cumple, roja si no. Al elegirla, el audio salta a ese segundo.
      </p>
    </div>
  )
}
