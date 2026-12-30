import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Package, ScanBarcode, ShoppingCart, Warehouse } from 'lucide-react'
import { Badge, Tarjeta } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useConfig } from '../context/ConfigContext'
import { formatoMoneda, fechaLocal } from '../lib/format'
import { inventario, listarVentas, resumenDelDia, type Resumen } from '../api'

export default function DashboardPage() {
  const { usuario, esAdmin } = useAuth()
  const { config } = useConfig()
  const [resumen, setResumen] = useState<Resumen | null>(null)
  const [misVentas, setMisVentas] = useState<{ total: number; numero: number } | null>(null)

  useEffect(() => {
    if (esAdmin) {
      resumenDelDia().then(setResumen).catch(() => setResumen(null))
    } else {
      // El vendedor ve SUS ventas de hoy (calculado de su propio historial)
      listarVentas(fechaLocal())
        .then((ventas) =>
          setMisVentas({ total: ventas.reduce((s, v) => s + v.total, 0), numero: ventas.length }),
        )
        .catch(() => setMisVentas(null))
    }
  }, [esAdmin])

  const atajos = [
    { to: '/vender', etiqueta: 'Nueva venta', icono: ShoppingCart },
    { to: '/escanear', etiqueta: 'Escanear', icono: ScanBarcode },
    { to: '/productos', etiqueta: 'Productos', icono: Package },
    { to: '/inventario', etiqueta: 'Inventario', icono: Warehouse },
  ]

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Hola, {usuario?.nombre.split(' ')[0]} 👋</h1>
        <p className="text-sm text-slate-400">Resumen de hoy</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Tarjeta>
          <p className="text-xs font-medium text-slate-400">Vendido hoy</p>
          <p className="tabular mt-1 text-2xl font-bold text-marca-700">
            {formatoMoneda(
              esAdmin ? (resumen?.totalVentas ?? 0) : (misVentas?.total ?? 0),
              config.moneda,
            )}
          </p>
        </Tarjeta>
        <Tarjeta>
          <p className="text-xs font-medium text-slate-400">Ventas de hoy</p>
          <p className="tabular mt-1 text-2xl font-bold text-slate-700">
            {esAdmin ? (resumen?.numeroVentas ?? 0) : (misVentas?.numero ?? 0)}
          </p>
        </Tarjeta>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {atajos.map(({ to, etiqueta, icono: Icono }) => (
          <Link
            key={to}
            to={to}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm active:bg-slate-50"
          >
            <Icono className="h-6 w-6 text-marca-600" />
            <span className="text-[11px] font-semibold leading-tight text-slate-600">{etiqueta}</span>
          </Link>
        ))}
      </div>

      <Tarjeta>
        <div className="mb-2 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <h2 className="text-sm font-bold">Alerta de stock bajo</h2>
        </div>
        <StockBajo />
      </Tarjeta>
    </div>
  )
}

function StockBajo() {
  const [filas, setFilas] = useState<{ nombre: string; stock: number; stockMinimo: number }[] | null>(null)

  useEffect(() => {
    inventario()
      .then((inv) => setFilas(inv.filter((f) => f.stockBajo)))
      .catch(() => setFilas([]))
  }, [])

  if (filas === null) return <p className="text-sm text-slate-400">Consultando…</p>
  if (filas.length === 0)
    return <p className="text-sm text-emerald-600">✓ Todo el inventario está por encima del mínimo.</p>
  return (
    <ul className="space-y-1.5">
      {filas.map((f) => (
        <li key={f.nombre} className="flex items-center justify-between text-sm">
          <span className="truncate pr-2">{f.nombre}</span>
          <Badge color="ambar">
            {f.stock} / mín {f.stockMinimo}
          </Badge>
        </li>
      ))}
    </ul>
  )
}
