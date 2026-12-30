import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { PackagePlus, Warehouse } from 'lucide-react'
import {
  inventario,
  listarProductos,
  movimientos,
  registrarMovimiento,
  type FilaInventario,
  type Movimiento,
  type Producto,
} from '../api'
import { Badge, Boton, Campo, Cargando, ErrorBanner, Selector, Tarjeta, Vacio } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { formatoFechaHora } from '../lib/format'

const COLOR_TIPO: Record<string, 'marca' | 'verde' | 'ambar'> = {
  VENTA: 'marca',
  COMPRA: 'verde',
  AJUSTE: 'ambar',
}

export default function InventarioPage() {
  const { esAdmin } = useAuth()
  const [filas, setFilas] = useState<FilaInventario[] | null>(null)
  const [movs, setMovs] = useState<Movimiento[] | null>(null)

  const cargar = useCallback(() => {
    inventario().then(setFilas).catch(() => setFilas([]))
    movimientos().then(setMovs).catch(() => setMovs([]))
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Warehouse className="h-5 w-5 text-marca-600" />
        <h1 className="text-xl font-bold">Inventario</h1>
      </div>

      {esAdmin && <FormularioMovimiento onRegistrado={cargar} />}

      {/* Stock por producto */}
      {filas === null ? (
        <Cargando />
      ) : filas.length === 0 ? (
        <Tarjeta>
          <Vacio icono={<Warehouse className="h-10 w-10" />} titulo="Sin productos" />
        </Tarjeta>
      ) : (
        <ul className="space-y-2">
          {filas.map((f) => (
            <li
              key={f.productId}
              className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold">{f.nombre}</p>
                <p className="text-xs text-slate-400">SKU {f.sku}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span
                  className={`tabular text-lg font-bold ${
                    f.stock < 0 ? 'text-rose-600' : f.stockBajo ? 'text-amber-600' : 'text-emerald-600'
                  }`}
                >
                  {f.stock}
                </span>
                {f.stock < 0 && <Badge color="rojo">NEGATIVO</Badge>}
                {f.stock >= 0 && f.stockBajo && <Badge color="ambar">bajo (mín {f.stockMinimo})</Badge>}
                <span className="text-[10px] text-slate-400">
                  {f.unidadBase}(s) · mín {f.stockMinimo}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Movimientos recientes */}
      <h2 className="pt-2 font-bold">Movimientos recientes</h2>
      {movs === null ? (
        <Cargando />
      ) : movs.length === 0 ? (
        <Tarjeta>
          <Vacio titulo="Sin movimientos" />
        </Tarjeta>
      ) : (
        <ul className="space-y-1.5">
          {movs.slice(0, 30).map((m) => (
            <li
              key={m.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{m.producto.nombre}</p>
                <p className="text-xs text-slate-400">
                  {formatoFechaHora(m.fecha)}
                  {m.referencia ? ` · ${m.referencia}` : ''}
                  {m.usuario ? ` · ${m.usuario}` : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge color={COLOR_TIPO[m.tipo]}>{m.tipo}</Badge>
                <span className={`tabular font-bold ${m.cantidadUnidades < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {m.cantidadUnidades > 0 ? '+' : ''}
                  {m.cantidadUnidades}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Registrar compra (+) o ajuste (±). Solo admin. */
function FormularioMovimiento({ onRegistrado }: { onRegistrado: () => void }) {
  const [productos, setProductos] = useState<Producto[]>([])
  const [productId, setProductId] = useState('')
  const [tipo, setTipo] = useState<'COMPRA' | 'AJUSTE'>('COMPRA')
  const [cantidad, setCantidad] = useState('')
  const [referencia, setReferencia] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [exito, setExito] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    listarProductos('', true).then((ps) => {
      setProductos(ps)
      setProductId(ps[0]?.id ?? '')
    })
  }, [])

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setExito(null)
    const n = Number(cantidad)
    if (!Number.isInteger(n) || n === 0) {
      setError('La cantidad debe ser un entero distinto de cero (los ajustes pueden ser negativos)')
      return
    }
    setOcupado(true)
    try {
      const r = await registrarMovimiento({
        productId,
        tipo,
        cantidadUnidades: n,
        referencia: referencia.trim() || null,
      })
      setExito(`Movimiento registrado ✓ Stock resultante: ${r.stockResultante}`)
      setCantidad('')
      setReferencia('')
      onRegistrado()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el movimiento')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Tarjeta>
      <div className="mb-3 flex items-center gap-2">
        <PackagePlus className="h-5 w-5 text-marca-600" />
        <h2 className="font-bold">Registrar compra o ajuste</h2>
      </div>
      {error && <div className="mb-3"><ErrorBanner mensaje={error} /></div>}
      {exito && <div className="mb-3 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">{exito}</div>}
      <form onSubmit={enviar} className="space-y-3">
        <Selector etiqueta="Producto" value={productId} onChange={(e) => setProductId(e.target.value)} required>
          {productos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre} (SKU {p.sku})
            </option>
          ))}
        </Selector>
        <div className="grid grid-cols-2 gap-3">
          <Selector
            etiqueta="Tipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as 'COMPRA' | 'AJUSTE')}
          >
            <option value="COMPRA">Compra (+)</option>
            <option value="AJUSTE">Ajuste (±)</option>
          </Selector>
          <Campo
            etiqueta="Cantidad (uds base)"
            type="number"
            step="1"
            required
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
            placeholder={tipo === 'COMPRA' ? '50' : '-5'}
          />
        </div>
        <Campo
          etiqueta="Referencia (opcional)"
          value={referencia}
          onChange={(e) => setReferencia(e.target.value)}
          placeholder="Factura 123, conteo físico…"
        />
        <Boton type="submit" className="w-full" disabled={ocupado || !productId}>
          {ocupado ? 'Registrando…' : 'Registrar movimiento'}
        </Boton>
      </form>
    </Tarjeta>
  )
}
