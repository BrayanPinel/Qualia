import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IconoFlechaIzq } from '../shared/components/Iconos'
import { Logo } from '../shared/components/Logo'

interface PropsAuthLayout {
  titulo: string
  descripcion: string
  children: ReactNode
  /** Formularios largos (registro) usan una columna más ancha. */
  ancho?: 'normal' | 'amplio'
}

/** Pantallas públicas: panel de marca carbón a la izquierda (escritorio) y formulario sobre alabastro. */
export function AuthLayout({ titulo, descripcion, children, ancho = 'normal' }: PropsAuthLayout) {
  // El router no reinicia el scroll: al llegar desde la portada, el formulario se ve desde arriba.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className="grid min-h-screen bg-alabastro lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="hidden flex-col justify-between bg-carbon p-12 text-alabastro lg:flex">
        <Link to="/" aria-label="Qualia, ir a la portada" className="animate-entrada self-start">
          <Logo tono="claro" tamano="lg" />
        </Link>
        <div className="animate-entrada [animation-delay:120ms]">
          <p className="font-titulo text-h1 font-bold">Cada evaluación, con evidencia.</p>
          <span aria-hidden="true" className="mt-6 block h-1.5 w-20 rounded-full bg-piedra" />
          <p className="mt-6 max-w-sm text-sidebar-texto">
            Rúbricas configurables, evaluación con IA y revisión humana de las excepciones. Cada hallazgo cita la
            transcripción.
          </p>
        </div>
        <p className="text-meta text-sidebar-texto">Claridad con criterio.</p>
      </aside>

      <main className="relative flex items-start justify-center px-4 py-16 sm:px-8 lg:items-center lg:py-16">
        {/* Salida visible a la portada, con el mismo estilo de los "Volver a…" del resto de la app. */}
        <Link
          to="/"
          className="absolute right-4 top-4 inline-flex h-9 animate-entrada items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-carbon hover:bg-piedra sm:right-8 sm:top-6"
        >
          <IconoFlechaIzq tamano={18} />
          Volver al inicio
        </Link>
        <div className={`w-full ${ancho === 'amplio' ? 'max-w-2xl' : 'max-w-md'}`}>
          {/* Entrada escalonada (~0,5 s en total); con "reducir movimiento" aparece todo de inmediato. */}
          <Link to="/" aria-label="Qualia, ir a la portada" className="mb-8 block w-fit animate-entrada lg:hidden">
            <Logo tamano="md" />
          </Link>
          <h1 className="animate-entrada font-titulo text-h2 font-bold [animation-delay:60ms] md:text-h1">{titulo}</h1>
          <p className="mt-2 animate-entrada text-texto-secundario [animation-delay:120ms]">{descripcion}</p>
          <div className="mt-8 animate-entrada [animation-delay:180ms]">{children}</div>
        </div>
      </main>
    </div>
  )
}
