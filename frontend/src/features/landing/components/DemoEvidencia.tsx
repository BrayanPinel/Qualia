import { useState } from 'react'
import { BadgeCumplimiento } from '../../../shared/components/estadosBadge'

// Muestra del producto en la portada: una llamada de ejemplo ya evaluada. Al elegir un criterio se resalta
// la frase que cita en la transcripción y su marca en la línea de tiempo. Datos ficticios, sin llamadas a la API.

interface Segmento {
  id: string
  segundo: number
  hablante: 'Agente' | 'Cliente'
  texto: string
}

interface Criterio {
  id: string
  nombre: string
  puntaje: number
  cumple: boolean
  /** Segmento citado y la frase exacta; sin cita, la justificación explica la ausencia. */
  cita: { segmentoId: string; frase: string } | null
  justificacion: string
}

const DURACION = 72

const SEGMENTOS: Segmento[] = [
  { id: 's1', segundo: 0, hablante: 'Agente', texto: 'Buenas tardes, gracias por llamar a Servicios Norte, le atiende Marta.' },
  { id: 's2', segundo: 7, hablante: 'Cliente', texto: 'Hola, me llegó un cobro doble en la factura de este mes.' },
  { id: 's3', segundo: 14, hablante: 'Agente', texto: 'Lo reviso enseguida. Antes necesito verificar su identidad, ¿me confirma su número?' },
  { id: 's4', segundo: 24, hablante: 'Cliente', texto: 'Sí, es [IDENTIDAD].' },
  { id: 's5', segundo: 41, hablante: 'Agente', texto: 'Listo, ya anulé el cargo duplicado; lo verá reflejado en 48 horas.' },
  { id: 's6', segundo: 63, hablante: 'Agente', texto: 'Perfecto. Que tenga buena tarde.' },
]

const CRITERIOS: Criterio[] = [
  {
    id: 'saludo',
    nombre: 'Saludo y presentación',
    puntaje: 94,
    cumple: true,
    cita: { segmentoId: 's1', frase: 'le atiende Marta' },
    justificacion: 'Saluda, agradece la llamada y dice su nombre.',
  },
  {
    id: 'identidad',
    nombre: 'Verificación de identidad',
    puntaje: 100,
    cumple: true,
    cita: { segmentoId: 's3', frase: 'necesito verificar su identidad' },
    justificacion: 'Pide el dato antes de revisar la cuenta.',
  },
  {
    id: 'resolucion',
    nombre: 'Resolución de la consulta',
    puntaje: 88,
    cumple: true,
    cita: { segmentoId: 's5', frase: 'ya anulé el cargo duplicado' },
    justificacion: 'Resuelve el cobro y da un plazo concreto.',
  },
  {
    id: 'cierre',
    nombre: 'Cierre y despedida',
    puntaje: 45,
    cumple: false,
    cita: { segmentoId: 's6', frase: 'Que tenga buena tarde' },
    justificacion: 'Se despide sin ofrecer ayuda adicional.',
  },
]

const minutos = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function TextoConCita({ texto, frase }: { texto: string; frase: string | null }) {
  const inicio = frase ? texto.indexOf(frase) : -1
  if (!frase || inicio < 0) return <>{texto}</>
  return (
    <>
      {texto.slice(0, inicio)}
      <mark className="rounded-sm bg-alerta-fondo px-0.5 text-carbon">{frase}</mark>
      {texto.slice(inicio + frase.length)}
    </>
  )
}

/** Tarjeta interactiva de la portada: criterios, línea de tiempo con marcas y transcripción con la cita resaltada. */
export function DemoEvidencia() {
  const [elegido, setElegido] = useState('identidad')
  const criterio = CRITERIOS.find((c) => c.id === elegido) ?? CRITERIOS[0]
  const segundoCitado = SEGMENTOS.find((s) => s.id === criterio.cita?.segmentoId)?.segundo ?? 0
  const total = Math.round(CRITERIOS.reduce((suma, c) => suma + c.puntaje, 0) / CRITERIOS.length)

  return (
    <div className="overflow-hidden rounded-lg border border-borde bg-superficie shadow-flotante">
      <div className="flex items-center justify-between gap-3 border-b border-borde px-5 py-3">
        <p className="text-meta text-texto-secundario">Llamada de ejemplo · Atención al cliente</p>
        <p className="flex items-baseline gap-1.5">
          <span className="text-meta text-texto-secundario">Puntaje</span>
          <span className="font-titulo text-h3 font-bold tabular-nums">{total}</span>
        </p>
      </div>

      {/* Línea de tiempo: una marca por evidencia; la del criterio elegido, más alta. */}
      <div className="border-b border-borde px-5 py-4">
        <div className="relative h-6" aria-hidden="true">
          <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-borde" />
          <div
            className="absolute top-1/2 left-0 h-0.5 -translate-y-1/2 rounded-full bg-oliva transition-[width] duration-300"
            style={{ width: `${(segundoCitado / DURACION) * 100}%` }}
          />
          {CRITERIOS.filter((c) => c.cita).map((c) => {
            const segundo = SEGMENTOS.find((s) => s.id === c.cita?.segmentoId)?.segundo ?? 0
            const activa = c.id === elegido
            return (
              <span
                key={c.id}
                className={`absolute top-1/2 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[height] duration-200 ${
                  c.cumple ? 'bg-exito' : 'bg-error'
                } ${activa ? 'h-6 ring-2 ring-carbon ring-offset-1' : 'h-3'}`}
                style={{ left: `${Math.max(1, (segundo / DURACION) * 100)}%` }}
              />
            )
          })}
        </div>
        <p className="mt-1 text-right text-meta text-texto-secundario tabular-nums">
          {minutos(segundoCitado)} / {minutos(DURACION)}
        </p>
      </div>

      <div className="grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <ul className="border-b border-borde sm:border-r sm:border-b-0" aria-label="Criterios de la rúbrica">
          {CRITERIOS.map((c) => {
            const activo = c.id === elegido
            return (
              <li key={c.id} className="border-b border-borde last:border-b-0">
                <button
                  type="button"
                  onClick={() => setElegido(c.id)}
                  aria-pressed={activo}
                  className={`flex w-full cursor-pointer flex-col gap-1 border-l-[3px] px-4 py-3 text-left transition-colors ${
                    activo ? 'border-carbon bg-alabastro' : 'border-transparent hover:bg-alabastro'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className={`text-sm ${activo ? 'font-semibold' : 'font-medium'}`}>{c.nombre}</span>
                    <span className="text-sm font-medium tabular-nums">{c.puntaje}</span>
                  </span>
                  <BadgeCumplimiento cumple={c.cumple} />
                </button>
              </li>
            )
          })}
        </ul>

        <div className="flex flex-col gap-1 p-3" aria-live="polite">
          <p className="px-2 pb-1 text-meta text-texto-secundario">{criterio.justificacion}</p>
          <ol className="flex flex-col gap-0.5">
            {SEGMENTOS.map((s) => {
              const citado = s.id === criterio.cita?.segmentoId
              return (
                <li
                  key={s.id}
                  className={`grid grid-cols-[2.5rem_minmax(0,1fr)] gap-2 rounded-md border-l-2 px-2 py-1.5 text-sm transition-colors ${
                    citado ? 'border-oliva bg-piedra' : 'border-transparent'
                  }`}
                >
                  <span className="pt-0.5 text-meta text-texto-secundario tabular-nums">{minutos(s.segundo)}</span>
                  <span>
                    <span className="mr-1.5 font-medium">{s.hablante}</span>
                    <TextoConCita texto={s.texto} frase={citado ? (criterio.cita?.frase ?? null) : null} />
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </div>
  )
}
