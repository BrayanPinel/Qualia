import { Navigate } from 'react-router-dom'
import { rutaInicioPorRol } from '../../../layouts/navegacion'
import { LandingView } from '../../landing/components/LandingView'
import { useSesion } from '../context/useSesion'

/** "/": con sesión lleva al inicio del rol; sin sesión muestra la portada pública. */
export function RedireccionInicial() {
  const { sesion } = useSesion()
  return sesion ? <Navigate to={rutaInicioPorRol(sesion.rol)} replace /> : <LandingView />
}
