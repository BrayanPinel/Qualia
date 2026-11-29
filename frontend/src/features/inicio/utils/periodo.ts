const mes = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** "2026-11" → "Noviembre de 2026". Los periodos del backend son meses UTC. */
export function nombreMes(periodo: string): string {
  const texto = mes.format(new Date(`${periodo}-01T00:00:00Z`))
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}
