import type { ResultadoLinea } from '@minegocio/shared'
import { formatoMoneda } from '../lib/format'
import { useConfig } from '../context/ConfigContext'

/**
 * Desglose de una línea de venta/escaneo:
 * presentación · cantidad · unidades totales · tramo aplicado · precio unitario · subtotal.
 */
export default function DesgloseLinea({
  resultado,
  cantidadPresentacion,
  nombrePresentacion,
  compacto = false,
}: {
  resultado: ResultadoLinea
  cantidadPresentacion: number
  nombrePresentacion: string
  compacto?: boolean
}) {
  const { config } = useConfig()
  const fm = (v: number) => formatoMoneda(v, config.moneda)

  return (
    <dl className={`grid gap-x-3 gap-y-1 text-sm ${compacto ? '' : 'sm:grid-cols-2'}`}>
      <div className="flex justify-between">
        <dt className="text-slate-400">Presentación</dt>
        <dd className="font-medium">
          {cantidadPresentacion} × {nombrePresentacion}
        </dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-slate-400">Unidades totales</dt>
        <dd className="tabular font-medium">{resultado.unidadesTotales}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-slate-400">Tramo aplicado</dt>
        <dd className="font-medium">
          {resultado.tramoAplicado ? (
            <>
              ≥ {resultado.tramoAplicado.cantidadMinimaUnidades} uds ×{' '}
              {resultado.multiplicadorAplicado.toFixed(2)}
            </>
          ) : (
            <span className="text-slate-400">sin tramo (× {resultado.multiplicadorAplicado.toFixed(2)})</span>
          )}
        </dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-slate-400">Precio unitario</dt>
        <dd className="tabular font-medium">
          {fm(resultado.precioUnitarioAplicado)}
          {resultado.precioManualAplicado && (
            <span className="ml-1 rounded bg-amber-100 px-1 text-[10px] font-bold text-amber-700">MANUAL</span>
          )}
        </dd>
      </div>
      <div className="flex justify-between border-t border-dashed border-slate-200 pt-1 sm:col-span-2">
        <dt className="font-semibold">Subtotal</dt>
        <dd className="tabular text-base font-bold text-marca-700">{fm(resultado.subtotal)}</dd>
      </div>
    </dl>
  )
}
