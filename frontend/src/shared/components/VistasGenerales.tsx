import { Link } from 'react-router-dom'

export function NoEncontradaView() {
  return (
    <main className="grid min-h-screen place-items-center bg-alabastro px-4">
      <div className="max-w-md text-center">
        <p className="text-meta font-medium tracking-widest text-texto-secundario uppercase">Error 404</p>
        <h1 className="mt-2 font-titulo text-h1 font-bold">Página no encontrada</h1>
        <p className="mt-3 text-texto-secundario">La dirección no existe o fue movida.</p>
        <Link
          to="/"
          className="mt-8 inline-flex h-11 items-center rounded-lg bg-oliva px-4 text-sm font-medium text-superficie hover:bg-oliva-hover"
        >
          Ir al inicio
        </Link>
      </div>
    </main>
  )
}
