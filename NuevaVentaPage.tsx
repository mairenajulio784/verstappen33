import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, ShoppingCart, Trash2, X } from 'lucide-react'
import { ApiError } from '../api/client'
import { registrarVenta, listarProductos, type MetodoPago, type Producto } from '../api'
import { Boton, Cargando, ErrorBanner, Selector, Tarjeta, Vacio } from '../components/ui'
import Stepper from '../components/Stepper'
import DesgloseLinea from '../components/DesgloseLinea'
import { useCarrito } from '../context/CartContext'
import { useConfig } from '../context/ConfigContext'
import { formatoMoneda } from '../lib/format'

const METODOS: { valor: MetodoPago; etiqueta: string }[] = [
  { valor: 'EFECTIVO', etiqueta: 'Efectivo' },
  { valor: 'TARJETA', etiqueta: 'Tarjeta' },
  { valor: 'TRANSFERENCIA', etiqueta: 'Transferencia' },
]

export default function NuevaVentaPage() {
  const navigate = useNavigate()
  const { config } = useConfig()
  const { lineas, setCantidad, setPresentacion, quitar, vaciar, calcular, total } = useCarrito()

  const [metodoPago, setMetodoPago] = useState<MetodoPago>('EFECTIVO')
  const [cobrando, setCobrando] = useState(false)
  const [errorStock, setErrorStock] = useState<string | null>(null)

  const resultados = useMemo(() => lineas.map((l) => calcular(l)), [lineas, calcular])
  const totalVenta = total(resultados)

  const cobrar = async (permitirStockNegativo = false) => {
    setCobrando(true)
    setErrorStock(null)
    try {
      const venta = await registrarVenta({
        items: lineas.map((l) => ({
          productId: l.productId,
          presentationId: l.presentationId,
          cantidadPresentacion: l.cantidad,
        })),
        metodoPago,
        permitirStockNegativo,
      })
      vaciar()
      navigate(`/ventas/${venta.id}?nueva=1`)
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrorStock(err.message)
      } else {
        setErrorStock(err instanceof Error ? err.message : 'No se pudo registrar la venta')
      }
    } finally {
      setCobrando(false)
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Nueva venta</h1>

      <BuscadorProductos />

      {/* Carrito */}
      {lineas.length === 0 ? (
        <Tarjeta>
          <Vacio
            icono={<ShoppingCart className="h-10 w-10" />}
            titulo="El carrito está vacío"
            texto="Busca un producto arriba o escanea su código de barras."
          />
        </Tarjeta>
      ) : (
        <>
          <div className="space-y-3">
            {lineas.map((linea, i) => {
              const presentacion = linea.presentaciones.find((p) => p.id === linea.presentationId)
              return (
                <Tarjeta key={`${linea.productId}-${linea.presentationId}`}>
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-bold">{linea.producto.nombre}</p>
                      <p className="text-xs text-slate-400">SKU {linea.producto.sku}</p>
                    </div>
                    <button
                      onClick={() => quitar(i)}
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                      aria-label="Quitar línea"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Selector
                      value={linea.presentationId}
                      onChange={(e) => setPresentacion(i, e.target.value)}
                    >
                      {linea.presentaciones.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} ({p.factorUnidades} uds)
                        </option>
                      ))}
                    </Selector>
                    <div className="flex items-end">
                      <Stepper valor={linea.cantidad} onChange={(n) => setCantidad(i, n)} />
                    </div>
                  </div>
                  <div className="mt-3 rounded-xl bg-slate-50 p-3">
                    <DesgloseLinea
                      resultado={resultados[i]}
                      cantidadPresentacion={linea.cantidad}
                      nombrePresentacion={presentacion?.nombre ?? ''}
                      compacto
                    />
                  </div>
                </Tarjeta>
              )
            })}
          </div>

          {/* Método de pago + total */}
          <Tarjeta>
            <p className="mb-2 text-sm font-medium text-slate-600">Método de pago</p>
            <div className="mb-4 grid grid-cols-3 gap-2">
              {METODOS.map((m) => (
                <button
                  key={m.valor}
                  onClick={() => setMetodoPago(m.valor)}
                  className={`rounded-xl border px-2 py-2.5 text-sm font-semibold transition ${
                    metodoPago === m.valor
                      ? 'border-marca-600 bg-marca-600 text-white'
                      : 'border-slate-300 bg-white text-slate-600'
                  }`}
                >
                  {m.etiqueta}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-3">
              <span className="font-semibold text-slate-500">Total</span>
              <span className="tabular text-2xl font-bold text-marca-700">
                {formatoMoneda(totalVenta, config.moneda)}
              </span>
            </div>
          </Tarjeta>

          {errorStock && (
            <Tarjeta className="border-amber-300">
              <ErrorBanner mensaje={errorStock} />
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Boton onClick={() => cobrar(true)} disabled={cobrando}>
                  Vender de todos modos
                </Boton>
                <Boton variante="secundario" onClick={() => setErrorStock(null)}>
                  Cancelar
                </Boton>
              </div>
            </Tarjeta>
          )}

          {!errorStock && (
            <Boton className="w-full py-4 text-base" onClick={() => cobrar(false)} disabled={cobrando}>
              {cobrando ? 'Registrando…' : `Cobrar ${formatoMoneda(totalVenta, config.moneda)}`}
            </Boton>
          )}
        </>
      )}
    </div>
  )
}

/** Buscador con vista previa de presentaciones y desglose por producto. */
function BuscadorProductos() {
  const { agregar } = useCarrito()
  const { config } = useConfig()
  const [q, setQ] = useState('')
  const [productos, setProductos] = useState<Producto[] | null>(null)
  const [abierto, setAbierto] = useState<string | null>(null)
  const [presentacionId, setPresentacionId] = useState('')
  const [cantidad, setCantidad] = useState(1)
  const debounce = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => {
    clearTimeout(debounce.current)
    debounce.current = setTimeout(() => {
      listarProductos(q)
        .then(setProductos)
        .catch(() => setProductos([]))
    }, 300)
    return () => clearTimeout(debounce.current)
  }, [q])

  const abrir = (p: Producto) => {
    if (abierto === p.id) {
      setAbierto(null)
      return
    }
    setAbierto(p.id)
    setPresentacionId(p.presentaciones[0]?.id ?? '')
    setCantidad(1)
  }

  const agregarProducto = (p: Producto) => {
    if (!presentacionId) return
    agregar(p, presentacionId, cantidad)
    setAbierto(null)
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar producto por nombre, SKU o código…"
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 outline-none focus:border-marca-500 focus:ring-2 focus:ring-marca-100"
        />
      </div>

      {productos === null ? (
        <Cargando />
      ) : (
        <ul className="space-y-2">
          {productos.slice(0, 10).map((p) => {
            const expandido = abierto === p.id
            const presentacion = p.presentaciones.find((x) => x.id === presentacionId)
            return (
              <li key={p.id} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <button
                  onClick={() => abrir(p)}
                  className="flex w-full items-center justify-between gap-2 p-3 text-left"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{p.nombre}</p>
                    <p className="text-xs text-slate-400">
                      {formatoMoneda(p.precioBaseUnidad, config.moneda)} / {p.unidadBase} · stock {p.stock ?? '—'}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-marca-50 px-2.5 py-1 text-xs font-bold text-marca-700">
                    {expandido ? <X className="h-4 w-4" /> : 'Elegir'}
                  </span>
                </button>
                {expandido && presentacion && (
                  <div className="border-t border-slate-100 p-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Selector value={presentacionId} onChange={(e) => setPresentacionId(e.target.value)}>
                        {p.presentaciones.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.nombre} ({x.factorUnidades} uds)
                          </option>
                        ))}
                      </Selector>
                      <div className="flex items-end">
                        <Stepper valor={cantidad} onChange={setCantidad} />
                      </div>
                    </div>
                    <div className="mt-2 rounded-xl bg-slate-50 p-3">
                      <DesglosePreview
                        producto={p}
                        presentacion={presentacion}
                        cantidad={cantidad}
                      />
                    </div>
                    <Boton className="mt-2 w-full" onClick={() => agregarProducto(p)}>
                      Agregar al carrito
                    </Boton>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function DesglosePreview({
  producto,
  presentacion,
  cantidad,
}: {
  producto: Producto
  presentacion: { id: string; nombre: string; factorUnidades: number; precioManual: number | null }
  cantidad: number
}) {
  const { calcular } = useCarrito()
  const resultado = calcular({
    productId: producto.id,
    presentationId: presentacion.id,
    cantidad,
    producto: {
      nombre: producto.nombre,
      sku: producto.sku,
      unidadBase: producto.unidadBase,
      precioBaseUnidad: producto.precioBaseUnidad,
      codigoBarras: producto.codigoBarras,
    },
    presentaciones: producto.presentaciones,
    tramos: producto.tramos,
  })
  return (
    <DesgloseLinea
      resultado={resultado}
      cantidadPresentacion={cantidad}
      nombrePresentacion={presentacion.nombre}
      compacto
    />
  )
}
