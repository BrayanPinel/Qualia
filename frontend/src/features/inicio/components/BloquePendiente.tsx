import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Esqueleto } from '../../../shared/components/Esqueletos'
import { EstadoError } from '../../../shared/components/EstadosVista'
import { IconoCheck, IconoFlechaDer } from '../../../shared/components/Iconos'

export interface ElementoPendiente {
  clave: string
  ruta: string
  principal: ReactNode
  secundario?: ReactNode
  /** Texto accesible del enlace de la fila. */
  etiqueta: string
}

interface PropsBloquePendiente {
  titulo: string
  /** Total de pendientes; undefined mientras carga. */
  total: number | undefined
  /** Frase bajo el número, en función del total ("llamadas esperan tu revisión"). */
  descripcion: (total: number) => string
  sinPendientes: string
  elementos?: ElementoPendiente[]
  verTodo?: { ruta: string; texto: string }
  error?: string
  onReintentar?: () => void
}

/**
 * Lo que el usuario tiene que hacer: cuántos pendientes hay, los primeros y el acceso a la lista completa.
 * El número manda; si no hay nada pendiente se dice explícitamente.
 */
export function BloquePendiente({ titulo, total, descripcion, sinPendientes, elementos = [], verTodo, error, onReintentar }: PropsBloquePendiente) {
  return (
    <section className="flex min-w-0 flex-col rounded-lg border border-borde bg-superficie" aria-label={titulo}>
      <header className="flex flex-col gap-1 px-6 pt-5 pb-4">
        <h2 className="text-sm font-medium text-texto-secundario">{titulo}</h2>
        {error ? null : total === undefined ? (
          <div role="status" className="flex animate-aparecer flex-col gap-2 pt-1">
            <span className="sr-only">Cargando…</span>
            <Esqueleto className="h-9 w-16" />
            <Esqueleto className="h-3.5 w-1/2" />
          </div>
        ) : total === 0 ? (
          <p className="flex items-center gap-2 pt-1 font-medium">
            <span className="grid size-7 place-items-center rounded-full bg-exito-fondo text-exito">
              <IconoCheck tamano={16} />
            </span>
            {sinPendientes}
          </p>
        ) : (
          <p className="flex items-baseline gap-3">
            <span className="font-titulo text-h1 font-bold tabular-nums">{total}</span>
            <span className="text-sm">{descripcion(total)}</span>
          </p>
        )}
      </header>

      {error && (
        <div className="px-6 pb-5">
          <EstadoError mensaje={error} onReintentar={onReintentar} />
        </div>
      )}

      {!error && elementos.length > 0 && (
        <ul className="border-t border-borde">
          {elementos.map((e) => (
            <li key={e.clave} className="border-b border-borde last:border-b-0">
              <Link
                to={e.ruta}
                aria-label={e.etiqueta}
                className="group flex items-center justify-between gap-3 px-6 py-3 transition-colors hover:bg-alabastro"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{e.principal}</span>
                  {e.secundario && <span className="truncate text-meta text-texto-secundario">{e.secundario}</span>}
                </span>
                <IconoFlechaDer tamano={16} className="shrink-0 text-texto-secundario transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {!error && verTodo && total !== undefined && total > elementos.length && (
        <Link to={verTodo.ruta} className="mt-auto border-t border-borde px-6 py-3 text-sm font-medium text-oliva hover:underline">
          {verTodo.texto}
        </Link>
      )}
    </section>
  )
}
