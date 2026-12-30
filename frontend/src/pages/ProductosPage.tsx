import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Package, Plus, Search } from 'lucide-react'
import { Badge, Cargando, Tarjeta, Vacio } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useConfig } from '../context/ConfigContext'
import { formatoMoneda } from '../lib/format'
import { listarProductos, type Producto } from '../api'

export default function ProductosPage() {
  const { esAdmin } = useAuth()
  const { config } = useConfig()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [productos, setProductos] = useState<Producto[] | null>(null)
  const [verInactivos, setVerInactivos] = useState(false)
  const debounce = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => {
    clearTimeout(debounce.current)
    debounce.current = setTimeout(() => {
      listarProductos(q, verInactivos && esAdmin)
        .then(setProductos)
        .catch(() => setProductos([]))
    }, 300)
    return () => clearTimeout(debounce.current)
  }, [q, verInactivos, esAdmin])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Productos</h1>
        {esAdmin && (
          <Link
            to="/productos/nuevo"
            className="inline-flex items-center gap-1.5 rounded-xl bg-marca-600 px-3 py-2 text-sm font-semibold text-white shadow-sm active:bg-marca-700"
          >
            <Plus className="h-4 w-4" /> Nuevo
          </Link>
        )}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por nombre, SKU o código de barras…"
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 outline-none focus:border-marca-500 focus:ring-2 focus:ring-marca-100"
        />
      </div>

      {esAdmin && (
        <label className="flex items-center gap-2 text-sm text-slate-500">
          <input
            type="checkbox"
            checked={verInactivos}
            onChange={(e) => setVerInactivos(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
          Incluir desactivados
        </label>
      )}

      {productos === null ? (
        <Cargando />
      ) : productos.length === 0 ? (
        <Tarjeta>
          <Vacio
            icono={<Package className="h-10 w-10" />}
            titulo="Sin productos"
            texto={q ? 'Ningún producto coincide con la búsqueda.' : 'Crea tu primer producto con el botón "Nuevo".'}
          />
        </Tarjeta>
      ) : (
        <ul className="space-y-2">
          {productos.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => esAdmin && navigate(`/productos/${p.id}`)}
                className={`w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm ${
                  esAdmin ? 'active:bg-slate-50' : 'cursor-default'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{p.nombre}</p>
                    <p className="text-xs text-slate-400">
                      SKU {p.sku}
                      {p.codigoBarras ? ` · ${p.codigoBarras}` : ''} · {p.presentaciones.length} presentaciones
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="tabular font-bold text-marca-700">
                      {formatoMoneda(p.precioBaseUnidad, config.moneda)}
                    </span>
                    {p.stock !== undefined && (
                      <Badge color={p.stock <= 0 ? 'rojo' : p.stock < (p.stockMinimoUnidades ?? config.stockBajoUmbralDefault) ? 'ambar' : 'verde'}>
                        {p.stock} {p.unidadBase}(s)
                      </Badge>
                    )}
                    {!p.activo && <Badge color="gris">Inactivo</Badge>}
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
