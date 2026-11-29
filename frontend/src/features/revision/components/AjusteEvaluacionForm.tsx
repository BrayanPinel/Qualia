import { useMemo, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { aplicarErroresAlFormulario, extraerMensajeErrorBackend } from '../../../shared/api/extraerMensajeErrorBackend'
import { Boton } from '../../../shared/components/Boton'
import { AlertaFormulario, CampoAreaTexto } from '../../../shared/components/Formulario'
import { IconoMas } from '../../../shared/components/Iconos'
import { Tarjeta } from '../../../shared/components/Tarjeta'
import { TranscripcionSegmentos } from '../../llamadas/components/TranscripcionSegmentos'
import type { EvaluacionDto, SegmentoDto } from '../../llamadas/types/llamada.types'
import { citasPorSegmento } from '../../llamadas/utils/citas'
import { ajustarEvaluacion } from '../api/revisionApi'
import { crearAjusteSchema, type AjusteFormulario } from '../schemas/ajuste.schema'
import { esConflictoDeRevision } from '../utils/conflicto'
import { CamposAjusteCriterio } from './CamposAjusteCriterio'
import type { AgregarEvidencia } from './SelectorEvidencias'

const CAMPOS = ['motivo', 'criterios'] as const

interface PropsAjuste {
  evaluacion: EvaluacionDto
  segmentos: SegmentoDto[]
  /** Criterio que el supervisor estaba mirando: empieza activo. */
  criterioInicial: string
  posicion: number
  onSaltar: (segundos: number) => void
  onAjustada: () => void
  onCancelar: () => void
  onConflicto: (mensaje: string) => void
}

/** Valores iniciales: los vigentes de cada criterio (puntaje, justificación y evidencias). */
function valoresIniciales(evaluacion: EvaluacionDto): AjusteFormulario {
  return {
    motivo: '',
    criterios: evaluacion.criterios.map((c) => ({
      criterioId: c.criterioId,
      puntaje: c.puntajeVigente,
      justificacion: c.justificacion,
      evidencias: c.evidencias.map((e) => ({ segmentoId: e.segmentoId, citaTextual: e.citaTextual })),
    })),
  }
}

/**
 * Ajuste completo del supervisor: motivo y todos los criterios de la rúbrica. El resultado de la IA se conserva.
 * A la derecha queda la transcripción: resalta las citas del criterio activo y cada frase se puede agregar como evidencia.
 */
export function AjusteEvaluacionForm({
  evaluacion,
  segmentos,
  criterioInicial,
  posicion,
  onSaltar,
  onAjustada,
  onCancelar,
  onConflicto,
}: PropsAjuste) {
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [activo, setActivo] = useState(() => Math.max(0, evaluacion.criterios.findIndex((c) => c.criterioId === criterioInicial)))
  const agregadores = useRef<(AgregarEvidencia | null)[]>([])
  const esquema = useMemo(() => crearAjusteSchema(new Map(segmentos.map((s) => [s.id, s.textoRedactado]))), [segmentos])
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm<AjusteFormulario>({ resolver: zodResolver(esquema), mode: 'onChange', defaultValues: valoresIniciales(evaluacion) })

  const evidenciasActivas = useWatch({ control, name: `criterios.${activo}.evidencias` })
  const citas = useMemo(() => citasPorSegmento(evidenciasActivas ?? []), [evidenciasActivas])
  const nombreActivo = evaluacion.criterios[activo]?.nombre ?? ''

  const enviar = async (datos: AjusteFormulario) => {
    setErrorGeneral(null)
    try {
      await ajustarEvaluacion(evaluacion.id, { ...datos, revisionEsperada: evaluacion.revision })
      onAjustada()
    } catch (error) {
      if (esConflictoDeRevision(error)) onConflicto(extraerMensajeErrorBackend(error))
      else setErrorGeneral(aplicarErroresAlFormulario(error, setError, CAMPOS))
    }
  }

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <Tarjeta titulo="Ajuste del supervisor" descripcion={`Incluye los ${evaluacion.criterios.length} criterios de la rúbrica. Revisión esperada: ${evaluacion.revision}.`}>
        <div className="flex flex-col gap-6">
          <AlertaFormulario mensaje={errorGeneral} />
          <CampoAreaTexto
            etiqueta="Motivo del ajuste"
            rows={3}
            ayuda="Queda en el historial de la evaluación. Entre 10 y 2,000 caracteres."
            error={errors.motivo?.message}
            {...register('motivo')}
          />
          {(errors.criterios?.root?.message ?? errors.criterios?.message) && (
            <p className="text-meta font-medium text-error">{errors.criterios?.root?.message ?? errors.criterios?.message}</p>
          )}
          <div className="flex flex-col gap-4">
            {evaluacion.criterios.map((criterio, indice) => (
              <CamposAjusteCriterio
                key={criterio.criterioId}
                indice={indice}
                criterio={criterio}
                control={control}
                register={register}
                errors={errors}
                segmentos={segmentos}
                activo={indice === activo}
                onActivar={() => setActivo(indice)}
                controlAgregar={(handle) => {
                  agregadores.current[indice] = handle
                }}
              />
            ))}
          </div>
          <div className="flex justify-end gap-2 border-t border-borde pt-5">
            <Boton variante="secundario" onClick={onCancelar}>
              Cancelar
            </Boton>
            <Boton type="submit" cargando={isSubmitting} disabled={!isValid}>
              Guardar ajuste
            </Boton>
          </div>
        </div>
      </Tarjeta>

      <Tarjeta
        titulo="Transcripción"
        descripcion={`Resalta las citas de «${nombreActivo}». “Agregar como evidencia” suma la frase a ese criterio; para cambiar de criterio, toca otro a la izquierda.`}
        className="lg:sticky lg:top-6"
      >
        <TranscripcionSegmentos
          segmentos={segmentos}
          citas={citas}
          posicion={posicion}
          onSaltar={onSaltar}
          className="max-h-[32rem] lg:max-h-[calc(100vh-14rem)]"
          accion={(s) =>
            citas.has(s.id) ? null : (
              <button
                type="button"
                onClick={() => agregadores.current[activo]?.agregar(s.id)}
                className="inline-flex w-fit cursor-pointer items-center gap-1 rounded-md text-meta font-medium text-oliva underline-offset-2 hover:underline"
                aria-label={`Agregar el segmento de ${s.hablante} como evidencia de ${nombreActivo}`}
              >
                <IconoMas tamano={14} />
                Agregar como evidencia
              </button>
            )
          }
        />
      </Tarjeta>
    </form>
  )
}
