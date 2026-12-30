import { useEffect, useState } from 'react'
import { AlertTriangle, BarChart3 } from 'lucide-react'
import { resumenDelDia, type Resumen } from '../api'
import { Badge, Cargando, ErrorBanner, Tarjeta } from '../components/ui'
import { useConfig } from '../context/ConfigContext'
import { ETIQUETA_METODO, formatoMoneda, fechaLocal } from '../lib/format'

export default function ReportesPage() {
  const { config } = useConfig()
  const [fecha, setFecha] = useState(fechaLocal())
  const [resumen, setResumen] = useState<Resumen | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setResumen(null)
    setError(null)
    resumenDelDia(fecha)
      .then(setResumen)
      .catch((e) => setError(e instanceof Error ? e.message : 'No se pudo cargar el resumen'))
  }, [fecha])

  const fm = (v: number) => formatoMoneda(v, config.moneda)
  const maximoMetodo = Math.max(1, ...(resumen?.porMetodoPago.map((m) => m.total) ?? [1]))

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <BarChart3 className="h-5 w-5 text-marca-600" />
        <h1 className="text-xl font-bold">Reportes</h1>
      </div>

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-600">Día del reporte</span>
        <input
          type="date"
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-marca-500"
        />
      </label>

      {error && <ErrorBanner mensaje={error} />}
      {!resumen && !error && <Cargando />}

      {resumen && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Tarjeta>
              <p className="text-xs font-medium text-slate-400">Total vendido</p>
              <p className="tabular mt-1 text-2xl font-bold text-marca-700">{fm(resumen.totalVentas)}</p>
            </Tarjeta>
            <Tarjeta>
              <p className="text-xs font-medium text-slate-400">Ventas</p>
              <p className="tabular mt-1 text-2xl font-bold text-slate-700">{resumen.numeroVentas}</p>
            </Tarjeta>
          </div>

          <Tarjeta>
            <h2 className="mb-3 text-sm font-bold">Total por método de pago</h2>
            <div className="space-y-2.5">
              {resumen.porMetodoPago.map((m) => (
                <div key={m.metodo}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">
                      {ETIQUETA_METODO[m.metodo] ?? m.metodo}{' '}
                      <span className="text-xs text-slate-400">({m.ventas})</span>
                    </span>
                    <span className="tabular font-semibold">{fm(m.total)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-marca-500"
                      style={{ width: `${Math.round((m.total / maximoMetodo) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Tarjeta>

          <Tarjeta>
            <h2 className="mb-3 text-sm font-bold">Productos más vendidos</h2>
            {resumen.topProductos.length === 0 ? (
              <p className="text-sm text-slate-400">Sin ventas en este día.</p>
            ) : (
              <ol className="space-y-2">
                {resumen.topProductos.map((p, i) => (
                  <li key={p.productId} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="mr-1.5 text-xs font-bold text-slate-300">#{i + 1}</span>
                      {p.nombre}
                    </span>
                    <span className="tabular shrink-0 text-slate-500">
                      {p.unidades} uds · <strong className="text-slate-700">{fm(p.importe)}</strong>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Tarjeta>

          <Tarjeta>
            <div className="mb-2 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <h2 className="text-sm font-bold">Inventario bajo</h2>
            </div>
            {resumen.stockBajo.length === 0 ? (
              <p className="text-sm text-emerald-600">✓ Todo por encima del mínimo.</p>
            ) : (
              <ul className="space-y-1.5">
                {resumen.stockBajo.map((p) => (
                  <li key={p.productId} className="flex items-center justify-between text-sm">
                    <span className="truncate pr-2">{p.nombre}</span>
                    <Badge color="ambar">
                      {p.stock} / mín {p.stockMinimo}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        </>
      )}
    </div>
  )
}
