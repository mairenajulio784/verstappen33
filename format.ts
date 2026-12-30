/** Formato de moneda y fechas en español (locale es-NI por defecto). */
export function formatoMoneda(valor: number, moneda: string): string {
  try {
    return new Intl.NumberFormat('es-NI', { style: 'currency', currency: moneda }).format(valor)
  } catch {
    return `$${valor.toFixed(2)}`
  }
}

export function formatoFechaHora(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleString('es-NI', { dateStyle: 'short', timeStyle: 'short' })
}

export function formatoFecha(iso: string): string {
  return new Date(iso).toLocaleDateString('es-NI', { dateStyle: 'medium' })
}

/** YYYY-MM-DD local (para inputs type=date y filtros de la API). */
export function fechaLocal(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const ETIQUETA_METODO: Record<string, string> = {
  EFECTIVO: 'Efectivo',
  TARJETA: 'Tarjeta',
  TRANSFERENCIA: 'Transferencia',
}
