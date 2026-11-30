import { Link } from 'react-router-dom'
import { obtenerPlanes } from '../../../shared/api/planesApi'
import { Esqueleto } from '../../../shared/components/Esqueletos'
import { EstadoError } from '../../../shared/components/EstadosVista'
import { IconoCheck } from '../../../shared/components/Iconos'
import { Logo } from '../../../shared/components/Logo'
import { useConsulta } from '../../../shared/hooks/useConsulta'
import { ETIQUETA_FUNCION_PLAN, type CodigoFuncionPlan } from '../../../shared/types/suscripciones.types'
import { formatearNumero, formatearPrecio } from '../../../shared/utils/formato'
import { DemoEvidencia } from './DemoEvidencia'

// Relieve al pasar el mouse, más sutil que el de Boton (1.02 y shadow-flotante): crece 1 % y proyecta una sombra corta.
// Al presionar se hunde un poco. Con "reducir movimiento" no cambia de tamaño (solo color y sombra).
const RELIEVE =
  'transition duration-200 ease-out hover:scale-[1.01] hover:shadow-[0_6px_16px_-10px_rgb(24_24_27/0.22)] active:scale-[0.99] motion-reduce:hover:scale-100 motion-reduce:active:scale-100'
const BOTON_PRIMARIO = `inline-flex items-center justify-center rounded-lg bg-oliva px-5 py-2.5 text-sm font-medium text-superficie hover:bg-oliva-hover ${RELIEVE}`
const BOTON_SECUNDARIO = `inline-flex items-center justify-center rounded-lg border border-borde bg-superficie px-5 py-2.5 text-sm font-medium hover:border-texto-secundario ${RELIEVE}`

const PASOS = [
  {
    titulo: 'Defines la rúbrica',
    texto: 'Criterios, pesos, umbrales y cuáles son críticos. Cada campaña tiene su versión activa y el idioma de sus llamadas.',
  },
  {
    titulo: 'Subes las grabaciones',
    texto: 'Qualia transcribe el audio, separa agente y cliente y enmascara los datos sensibles antes de evaluar.',
  },
  {
    titulo: 'La IA evalúa con citas',
    texto: 'Cada criterio recibe un puntaje y la frase exacta que lo respalda, con el segundo del audio donde se dijo.',
  },
  {
    titulo: 'Supervisión revisa lo dudoso',
    texto: 'Solo las evaluaciones con señales de duda pasan a revisión humana. El resto queda oficial y cuenta para el desempeño.',
  },
]

const ROLES = [
  {
    rol: 'Supervisores',
    texto: 'Una bandeja con lo que espera su decisión. Confirman o ajustan con la transcripción al lado y resuelven disputas.',
  },
  {
    rol: 'Agentes',
    texto: 'Ven por qué obtuvieron cada nota, escuchan el fragmento citado y pueden disputar una evaluación oficial.',
  },
  {
    rol: 'Administración',
    texto: 'Campañas, rúbricas, equipo, consumo de minutos y la evolución del desempeño de cada campaña.',
  },
]

/** De lo básico a lo avanzado, en el orden del catálogo; los códigos desconocidos van al final. */
const ORDEN_FUNCIONES = Object.keys(ETIQUETA_FUNCION_PLAN)
const ordenarFunciones = (funciones: string[]) =>
  [...funciones].sort((a, b) => (ORDEN_FUNCIONES.indexOf(a) + 1 || 99) - (ORDEN_FUNCIONES.indexOf(b) + 1 || 99))

function Planes() {
  const { datos, error, recargar } = useConsulta('landing-planes', obtenerPlanes)

  if (error) return <EstadoError mensaje={error} onReintentar={recargar} />
  if (!datos) {
    return (
      <div role="status" className="grid animate-aparecer gap-6 md:grid-cols-3">
        <span className="sr-only">Cargando planes…</span>
        {[0, 1, 2].map((i) => (
          <Esqueleto key={i} className="h-72" />
        ))}
      </div>
    )
  }

  // El plan del medio se destaca solo si hay tres: es el que incluye la tendencia mensual.
  const destacado = datos.length === 3 ? datos[1].id : null

  return (
    <ul className="grid gap-6 md:grid-cols-3">
      {datos.map((plan) => {
        const esDestacado = plan.id === destacado
        return (
          <li
            key={plan.id}
            className={`flex flex-col gap-5 rounded-lg border bg-superficie p-6 ${esDestacado ? 'border-carbon' : 'border-borde'}`}
          >
            <div className="flex flex-col gap-1">
              <h3 className="font-titulo text-h3 font-semibold">{plan.nombre}</h3>
              <p className="flex items-baseline gap-1.5">
                <span className="font-titulo text-h1 font-bold tabular-nums">{formatearPrecio(plan.precioMensual)}</span>
                <span className="text-sm text-texto-secundario">/ mes</span>
              </p>
              <p className="text-sm text-texto-secundario tabular-nums">
                {formatearNumero(plan.minutosIncluidos)} minutos de audio al mes ·{' '}
                {plan.limiteSupervisores === null ? 'supervisores sin límite' : `hasta ${plan.limiteSupervisores} supervisores`}
              </p>
            </div>
            <ul className="flex flex-1 flex-col gap-2 border-t border-borde pt-4 text-sm">
              {ordenarFunciones(plan.funciones).map((codigo) => (
                <li key={codigo} className="flex items-start gap-2">
                  <IconoCheck tamano={16} className="mt-0.5 shrink-0 text-oliva" />
                  {ETIQUETA_FUNCION_PLAN[codigo as CodigoFuncionPlan] ?? codigo}
                </li>
              ))}
            </ul>
            <Link to={`/registro?plan=${plan.id}`} className={esDestacado ? BOTON_PRIMARIO : BOTON_SECUNDARIO}>
              Empezar con {plan.nombre}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Portada pública ("/" sin sesión). La pieza central es una muestra del producto: una evaluación
 * cuyo puntaje se explica con la frase citada. El resto es sobrio: cómo funciona, para quién y planes reales.
 */
export function LandingView() {
  return (
    <div data-portada className="min-h-screen bg-alabastro text-carbon">
      <header className="border-b border-borde bg-alabastro/90 backdrop-blur-sm">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8" aria-label="Principal">
          <Link to="/" aria-label="Qualia, inicio">
            <Logo tamano="sm" />
          </Link>
          <div className="flex items-center gap-1 sm:gap-6">
            <a href="#como-funciona" className="hidden text-sm text-texto-secundario hover:text-carbon md:inline">
              Cómo funciona
            </a>
            <a href="#planes" className="hidden text-sm text-texto-secundario hover:text-carbon md:inline">
              Planes
            </a>
            <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-piedra">
              Iniciar sesión
            </Link>
            {/* En el celular el registro ya está en la portada; en la barra solo cabe "Iniciar sesión". */}
            <span className="hidden sm:block">
              <Link to="/registro" className={BOTON_PRIMARIO}>
                Registrar empresa
              </Link>
            </span>
          </div>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-20 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:pt-20 lg:pb-28">
          <div className="flex flex-col gap-6">
            <h1 className="animate-entrada font-titulo text-[2.5rem] leading-[1.08] font-bold tracking-tight sm:text-[3.25rem] lg:text-[3.75rem]">
              Cada evaluación, con evidencia.
            </h1>
            <p className="max-w-xl animate-entrada text-lg text-texto-secundario [animation-delay:80ms]">
              Qualia evalúa las llamadas de tu contact center con tu propia rúbrica. Cada nota cita la frase exacta del audio, y
              tus supervisores solo revisan lo que de verdad lo necesita.
            </p>
            <div className="flex animate-entrada flex-wrap gap-3 [animation-delay:160ms]">
              <Link to="/registro" className={BOTON_PRIMARIO}>
                Registrar empresa
              </Link>
              <a href="#como-funciona" className={BOTON_SECUNDARIO}>
                Ver cómo funciona
              </a>
            </div>
            <p className="animate-entrada text-meta text-texto-secundario [animation-delay:160ms]">
              Empieza con una suscripción de prueba. Toca un criterio en el ejemplo para ver su cita.
            </p>
          </div>
          <div className="animate-entrada [animation-delay:240ms]">
            <DemoEvidencia />
          </div>
        </section>

        <section id="como-funciona" className="scroll-mt-8 border-t border-borde bg-superficie">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-8">
            <h2 className="max-w-2xl font-titulo text-h1 font-bold">De la grabación a una nota que se puede discutir con datos</h2>
            <ol className="mt-12 grid gap-10 md:grid-cols-2 lg:grid-cols-4">
              {PASOS.map((paso, i) => (
                <li key={paso.titulo} className="flex flex-col gap-3 border-t-2 border-carbon pt-5">
                  <span className="font-titulo text-h3 font-bold text-texto-secundario tabular-nums">{i + 1}</span>
                  <h3 className="font-titulo text-h3 font-semibold">{paso.titulo}</h3>
                  <p className="text-texto-secundario">{paso.texto}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="border-t border-borde">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
            <div className="flex flex-col gap-4">
              <h2 className="font-titulo text-h1 font-bold">Una sola verdad para todo el equipo</h2>
              <p className="text-texto-secundario">
                La misma evaluación, con la misma evidencia, la ven el agente, su supervisor y la administración. Las discusiones
                pasan de opiniones a citas.
              </p>
            </div>
            <dl className="divide-y divide-borde border-y border-borde">
              {ROLES.map((r) => (
                <div key={r.rol} className="grid gap-2 py-6 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-8">
                  <dt className="font-titulo text-h3 font-semibold">{r.rol}</dt>
                  <dd className="text-texto-secundario">{r.texto}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="planes" className="scroll-mt-8 border-t border-borde bg-piedra/50">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-8">
            <div className="mb-12 flex flex-col gap-3">
              <h2 className="font-titulo text-h1 font-bold">Planes</h2>
              <p className="max-w-2xl text-texto-secundario">
                Precios mensuales en dólares estadounidenses. Todos incluyen la evaluación con evidencia; los superiores suman
                minutos, supervisores y análisis del desempeño.
              </p>
            </div>
            <Planes />
          </div>
        </section>

        <section className="bg-carbon text-alabastro">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-8 md:flex-row md:items-center md:justify-between">
            <p className="max-w-xl font-titulo text-h2 font-bold">Registra tu empresa y evalúa tus primeras llamadas hoy.</p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/registro"
                className={`inline-flex items-center justify-center rounded-lg bg-alabastro px-5 py-2.5 text-sm font-medium text-carbon hover:bg-piedra ${RELIEVE}`}
              >
                Registrar empresa
              </Link>
              <Link
                to="/login"
                className={`inline-flex items-center justify-center rounded-lg border border-sidebar-texto/40 px-5 py-2.5 text-sm font-medium hover:border-alabastro ${RELIEVE}`}
              >
                Iniciar sesión
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-carbon text-sidebar-texto">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-sidebar-activo px-4 py-8 sm:px-8">
          <Logo tono="claro" tamano="sm" />
          <p className="text-meta">Claridad con criterio.</p>
        </div>
      </footer>
    </div>
  )
}
