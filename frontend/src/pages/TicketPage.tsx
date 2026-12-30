import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Printer, ShoppingCart } from 'lucide-react'
import { detalleVenta, type Venta } from '../api'
import { Boton, Cargando, ErrorBanner, ExitoBanner } from '../components/ui'
import { useConfig } from '../context/ConfigContext'
import { ETIQUETA_METODO, formatoFechaHora, formatoMoneda } from '../lib/format'

/** Ticket de la venta (también sirve como detalle del historial). */
export default function TicketPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { config } = useConfig()
  const [venta, setVenta] = useState<Venta | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    detalleVenta(id)
      .then(setVenta)
      .catch((e) => setError(e instanceof Error ? e.message : 'No se pudo cargar la venta'))
  }, [id])

  if (error) return <ErrorBanner mensaje={error} />
  if (!venta) return <Cargando texto="Cargando venta…" />

  const fm = (v: number) => formatoMoneda(v, config.moneda)

  return (
    <div className="space-y-4">
      {params.get('nueva') === '1' && (
        <ExitoBanner>✓ Venta {venta.folio} registrada correctamente</ExitoBanner>
      )}

      {/* ——— Ticket (este bloque es el que se imprime) ——— */}
      <div className="ticket mx-auto w-full max-w-sm rounded-2xl border border-dashed border-slate-300 bg-white p-5 font-mono text-sm shadow-sm">
        <div className="mb-3 text-center">
          <p className="text-base font-bold uppercase">{config.nombreNegocio}</p>
          {config.direccion && <p className="text-xs text-slate-500">{config.direccion}</p>}
          {config.telefono && <p className="text-xs text-slate-500">Tel: {config.telefono}</p>}
        </div>

        <div className="border-t border-dashed border-slate-300 py-2 text-xs">
          <div className="flex justify-between">
            <span>Folio</span>
            <span className="font-bold">{venta.folio}</span>
          </div>
          <div className="flex justify-between">
            <span>Fecha</span>
            <span>{formatoFechaHora(venta.fecha)}</span>
          </div>
          <div className="flex justify-between">
            <span>Atendió</span>
            <span>{venta.vendedor}</span>
          </div>
        </div>

        <div className="border-t border-dashed border-slate-300 py-2">
          {venta.items.map((item) => (
            <div key={item.id} className="mb-2">
              <p className="font-semibold">{item.nombreProducto}</p>
              <div className="flex justify-between text-xs">
                <span>
                  {item.cantidadPresentacion} × {item.nombrePresentacion} = {item.unidadesTotales} uds
                </span>
                <span className="tabular">{fm(item.precioUnitarioAplicado)}/ud</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">
                  {item.precioManualAplicado
                    ? 'precio manual'
                    : item.tramoAplicadoCantidadMinima
                      ? `tramo ≥${item.tramoAplicadoCantidadMinima} ×${item.multiplicadorAplicado?.toFixed(2)}`
                      : 'sin tramo'}
                </span>
                <span className="tabular font-bold">{fm(item.subtotal)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-1 border-t border-dashed border-slate-300 py-2">
          <div className="flex justify-between text-base font-bold">
            <span>TOTAL</span>
            <span className="tabular">{fm(venta.total)}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span>Método de pago</span>
            <span>{ETIQUETA_METODO[venta.metodoPago] ?? venta.metodoPago}</span>
          </div>
        </div>

        <p className="mt-3 text-center text-[10px] text-slate-400">¡Gracias por su compra!</p>
      </div>

      <div className="no-print grid grid-cols-3 gap-2">
        <Boton variante="secundario" onClick={() => navigate('/ventas')}>
          Historial
        </Boton>
        <Boton onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Imprimir
        </Boton>
        <Link to="/vender">
          <Boton variante="secundario" className="w-full">
            <ShoppingCart className="h-4 w-4" /> Vender
          </Boton>
        </Link>
      </div>
    </div>
  )
}
