import type { ReactNode } from 'react'

// Skeletons de carga: imitan la forma del contenido para que nada salte cuando llegan los datos.
// Solo para la PRIMERA carga (useConsulta conserva los datos mientras recarga). Aparecen tras 250 ms
// (animate-aparecer): una respuesta rápida no muestra ni un destello. Sin librerías: animate-pulse de Tailwind.

/** Bloque gris con pulso. Decorativo: el texto para lectores de pantalla lo pone el contenedor. */
export function Esqueleto({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-md bg-piedra ${className}`} />
}

/** Contenedor accesible común: anuncia la carga y aplica la aparición retrasada. */
function Contenedor({ texto, className = '', children }: { texto: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" className={`animate-aparecer ${className}`}>
      <span className="sr-only">{texto}</span>
      {children}
    </div>
  )
}

/** Anchos variados para que las filas no parezcan un bloque uniforme. */
const ANCHOS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-5/12', 'w-7/12']

interface PropsTablaEsqueleto {
  texto: string
  filas?: number
  columnas?: number
}

/** Misma geometría que Tabla: encabezado discreto y filas de ~52 px con px-6. */
export function TablaEsqueleto({ texto, filas = 5, columnas = 4 }: PropsTablaEsqueleto) {
  const celdas = Array.from({ length: columnas })
  return (
    <Contenedor texto={texto}>
      <div className="flex gap-6 border-b border-borde px-6 py-3.5">
        {celdas.map((_, c) => (
          <Esqueleto key={c} className="h-3 flex-1 opacity-60" />
        ))}
      </div>
      {Array.from({ length: filas }).map((_, f) => (
        <div key={f} className="flex h-[52px] items-center gap-6 border-b border-borde px-6 last:border-b-0">
          {celdas.map((_, c) => (
            <div key={c} className="flex-1">
              <Esqueleto className={`h-3.5 ${ANCHOS[(f + c) % ANCHOS.length]}`} />
            </div>
          ))}
        </div>
      ))}
    </Contenedor>
  )
}

/** Página de detalle: título, una fila de badges y una tarjeta con líneas de texto. */
export function DetalleEsqueleto({ texto, lineas = 4 }: { texto: string; lineas?: number }) {
  return (
    <Contenedor texto={texto} className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Esqueleto className="h-8 w-2/5" />
        <div className="flex gap-2">
          <Esqueleto className="h-6 w-20" />
          <Esqueleto className="h-6 w-28" />
        </div>
      </div>
      <div className="flex flex-col gap-4 rounded-lg border border-borde bg-superficie p-6">
        <Esqueleto className="h-5 w-1/3" />
        {Array.from({ length: lineas }).map((_, i) => (
          <Esqueleto key={i} className={`h-3.5 ${ANCHOS[i % ANCHOS.length]}`} />
        ))}
      </div>
    </Contenedor>
  )
}
