import { EncabezadoPagina } from '../../../shared/components/EncabezadoPagina'
import { ETIQUETA_ROL } from '../../../shared/types/comunes.types'
import { useSesion } from '../../auth/context/useSesion'
import { InicioAdmin } from './InicioAdmin'
import { InicioAgente } from './InicioAgente'
import { InicioSupervisor } from './InicioSupervisor'
import { PromediosCampanas } from './PromediosCampanas'

const INTRO_POR_ROL = {
  AdminEmpresa: 'El estado de tu empresa: campañas, plan y equipo.',
  Supervisor: 'Lo que espera tu decisión y cómo van tus campañas este mes.',
  Agente: 'Tu promedio del mes, tus disputas y tus últimas llamadas.',
  Auditor: 'Cómo van las campañas de la empresa este mes.',
  PlatformAdmin: 'Gestiona las empresas y sus suscripciones.',
} as const

/**
 * Inicio por rol: lo que hay que hacer y cómo va el mes, con los endpoints existentes.
 * La navegación la resuelve el menú lateral; aquí no se repite.
 */
export function InicioView() {
  const { sesion } = useSesion()
  if (!sesion) return null

  const nombre = sesion.usuario.nombre.split(' ')[0]
  const contexto = [ETIQUETA_ROL[sesion.rol], sesion.codigoEmpresa].filter(Boolean).join(' · ')

  return (
    <>
      <EncabezadoPagina titulo={`Hola, ${nombre}`} descripcion={INTRO_POR_ROL[sesion.rol]} />
      <p className="-mt-3 mb-6 text-meta text-texto-secundario md:-mt-5">{contexto}</p>

      {sesion.rol === 'Supervisor' && <InicioSupervisor />}
      {sesion.rol === 'AdminEmpresa' && <InicioAdmin />}
      {sesion.rol === 'Agente' && <InicioAgente />}
      {sesion.rol === 'Auditor' && <PromediosCampanas titulo="Campañas este mes" />}
    </>
  )
}
