import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Trash2 } from 'lucide-react'
import { Boton, Campo, Cargando, ErrorBanner, ExitoBanner, Tarjeta } from '../components/ui'
import { useConfig } from '../context/ConfigContext'
import { formatoMoneda } from '../lib/format'
import {
  actualizarProducto,
  borrarPresentacion,
  borrarTramo,
  crearProducto,
  detalleProducto,
  editarPresentacion,
  editarTramo,
  guardarPresentacion,
  guardarTramo,
  type Presentacion,
  type Producto,
  type Tramo,
} from '../api'

/** Pantalla de creación/edición de producto con presentaciones y tramos. */
export default function ProductoFormPage() {
  const { id } = useParams()
  const esNuevo = !id
  const navigate = useNavigate()
  const { config } = useConfig()

  const [producto, setProducto] = useState<Producto | null | undefined>(esNuevo ? null : undefined)
  const [error, setError] = useState<string | null>(null)
  const [exito, setExito] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  // Campos del formulario
  const [sku, setSku] = useState('')
  const [nombre, setNombre] = useState('')
  const [codigoBarras, setCodigoBarras] = useState('')
  const [unidadBase, setUnidadBase] = useState('pieza')
  const [precioBaseUnidad, setPrecioBaseUnidad] = useState('')
  const [stockMinimo, setStockMinimo] = useState('')
  const [activo, setActivo] = useState(true)

  const [presentaciones, setPresentaciones] = useState<Presentacion[]>([])
  const [tramos, setTramos] = useState<Tramo[]>([])

  useEffect(() => {
    if (!id) return
    detalleProducto(id)
      .then((p) => {
        setProducto(p)
        setSku(p.sku)
        setNombre(p.nombre)
        setCodigoBarras(p.codigoBarras ?? '')
        setUnidadBase(p.unidadBase)
        setPrecioBaseUnidad(String(p.precioBaseUnidad))
        setStockMinimo(p.stockMinimoUnidades === null ? '' : String(p.stockMinimoUnidades))
        setActivo(p.activo)
        setPresentaciones(p.presentaciones)
        setTramos(p.tramos)
      })
      .catch((e) => {
        setProducto(null)
        setError(e instanceof Error ? e.message : 'No se pudo cargar el producto')
      })
  }, [id])

  if (!esNuevo && producto === undefined) return <Cargando />
  if (!esNuevo && producto === null) return <ErrorBanner mensaje={error ?? 'Producto no encontrado'} />

  const guardarPrincipal = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setExito(null)
    setGuardando(true)
    try {
      const cuerpo = {
        sku: sku.trim(),
        nombre: nombre.trim(),
        codigoBarras: codigoBarras.trim() || null,
        unidadBase: unidadBase.trim() || 'pieza',
        precioBaseUnidad: Number(precioBaseUnidad),
        stockMinimoUnidades: stockMinimo.trim() === '' ? null : Number(stockMinimo),
        activo,
      }
      if (esNuevo) {
        const creado = await crearProducto(cuerpo)
        navigate(`/productos/${creado.id}`, { replace: true })
      } else {
        const actualizado = await actualizarProducto(id!, cuerpo)
        setProducto(actualizado)
        setExito('Producto actualizado ✓')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={() => navigate('/productos')} className="rounded-lg p-1.5 hover:bg-slate-200">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-bold">{esNuevo ? 'Nuevo producto' : 'Editar producto'}</h1>
      </div>

      {error && <ErrorBanner mensaje={error} />}
      {exito && <ExitoBanner>{exito}</ExitoBanner>}

      <Tarjeta>
        <form onSubmit={guardarPrincipal} className="space-y-3">
          <Campo etiqueta="SKU *" required value={sku} onChange={(e) => setSku(e.target.value)} placeholder="BEB-001" />
          <Campo
            etiqueta="Nombre *"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Coca-Cola 600 ml"
          />
          <Campo
            etiqueta="Código de barras"
            value={codigoBarras}
            onChange={(e) => setCodigoBarras(e.target.value)}
            placeholder="Escanea o escribe el EAN"
            ayuda="Único. Déjalo vacío si el producto no tiene código."
            inputMode="numeric"
          />
          <div className="grid grid-cols-2 gap-3">
            <Campo
              etiqueta={`Precio base por ${unidadBase || 'unidad'} *`}
              required
              type="number"
              step="0.01"
              min="0.01"
              value={precioBaseUnidad}
              onChange={(e) => setPrecioBaseUnidad(e.target.value)}
              placeholder="10.00"
            />
            <Campo
              etiqueta="Unidad base"
              value={unidadBase}
              onChange={(e) => setUnidadBase(e.target.value)}
              placeholder="pieza"
            />
          </div>
          <Campo
            etiqueta="Stock mínimo (alerta)"
            type="number"
            min="0"
            value={stockMinimo}
            onChange={(e) => setStockMinimo(e.target.value)}
            placeholder={`vacío = umbral global (${config.stockBajoUmbralDefault})`}
          />
          {!esNuevo && (
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={activo}
                onChange={(e) => setActivo(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Producto activo (visible para vender)
            </label>
          )}
          <Boton type="submit" className="w-full" disabled={guardando}>
            {guardando ? 'Guardando…' : esNuevo ? 'Crear producto' : 'Guardar cambios'}
          </Boton>
          {esNuevo && (
            <p className="text-center text-xs text-slate-400">
              Se crean por defecto las presentaciones Unidad/Media docena/Docena/Caja (1/6/12/24) y los tramos
              ≥1 ×1.00, ≥6 ×0.95, ≥12 ×0.90, ≥24 ×0.85. Edítalas después de crear.
            </p>
          )}
        </form>
      </Tarjeta>

      {!esNuevo && (
        <>
          <PresentacionesEditor
            productId={id!}
            presentaciones={presentaciones}
            onChange={setPresentaciones}
            onError={setError}
          />
          <TramosEditor
            productId={id!}
            tramos={tramos}
            onChange={setTramos}
            onError={setError}
          />
          {producto && (
            <Tarjeta className="text-sm text-slate-500">
              <p>
                Stock actual: <strong className="tabular">{producto.stock ?? '—'}</strong> {producto.unidadBase}(s) ·
               Precio base: <strong>{formatoMoneda(producto.precioBaseUnidad, config.moneda)}</strong>
              </p>
            </Tarjeta>
          )}
        </>
      )}
    </div>
  )
}

// ——— Editor de presentaciones (sync: crea/edita/borra via API) ———

function PresentacionesEditor({
  productId,
  presentaciones,
  onChange,
  onError,
}: {
  productId: string
  presentaciones: Presentacion[]
  onChange: (p: Presentacion[]) => void
  onError: (m: string) => void
}) {
  const [fila, setFila] = useState({ nombre: '', factor: '' })
  const [ocupado, setOcupado] = useState(false)

  const actualizar = async (p: Presentacion, cambios: Partial<Presentacion>) => {
    setOcupado(true)
    try {
      const editada = await editarPresentacion(productId, p.id, cambios)
      onChange(presentaciones.map((x) => (x.id === p.id ? editada : x)))
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Error al editar presentación')
    } finally {
      setOcupado(false)
    }
  }

  const crear = async () => {
    const factor = Number(fila.factor)
    if (!fila.nombre.trim() || !Number.isInteger(factor) || factor <= 0) {
      onError('Presentación nueva: nombre y factor entero > 0 son obligatorios')
      return
    }
    setOcupado(true)
    try {
      const creada = await guardarPresentacion(productId, {
        nombre: fila.nombre.trim(),
        factorUnidades: factor,
        precioManual: null,
      })
      onChange([...presentaciones, creada])
      setFila({ nombre: '', factor: '' })
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Error al crear presentación')
    } finally {
      setOcupado(false)
    }
  }

  const borrar = async (p: Presentacion) => {
    if (!confirm(`¿Eliminar la presentación "${p.nombre}"? Los tickets antiguos no se afectan.`)) return
    setOcupado(true)
    try {
      await borrarPresentacion(productId, p.id)
      onChange(presentaciones.filter((x) => x.id !== p.id))
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Error al eliminar presentación')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Tarjeta>
      <h2 className="mb-3 font-bold">Presentaciones</h2>
      <div className="space-y-2">
        {presentaciones.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-2">
            <input
              className="min-w-24 flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
              defaultValue={p.nombre}
              onBlur={(e) => e.target.value !== p.nombre && actualizar(p, { nombre: e.target.value.trim() })}
              disabled={ocupado}
            />
            <div className="flex items-center gap-1">
              <input
                className="tabular w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-center text-sm"
                type="number"
                min="1"
                defaultValue={p.factorUnidades}
                onBlur={(e) => {
                  const n = Number(e.target.value)
                  if (Number.isInteger(n) && n > 0 && n !== p.factorUnidades) actualizar(p, { factorUnidades: n })
                  else e.target.value = String(p.factorUnidades)
                }}
                disabled={ocupado}
                title="Factor en unidades base"
              />
              <span className="text-xs text-slate-400">uds</span>
            </div>
            <input
              className="tabular w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-center text-sm"
              type="number"
              step="0.01"
              min="0"
              placeholder="manual"
              defaultValue={p.precioManual ?? ''}
              onBlur={(e) => {
                const v = e.target.value.trim()
                const n = v === '' ? null : Number(v)
                if (n !== p.precioManual) actualizar(p, { precioManual: n && n > 0 ? n : null })
              }}
              disabled={ocupado}
              title="Precio manual por unidad (solo si está activado en Configuración)"
            />
            <label className="flex items-center gap-1 text-xs text-slate-500">
              <input
                type="checkbox"
                checked={p.activo}
                onChange={(e) => actualizar(p, { activo: e.target.checked })}
                disabled={ocupado}
              />
              activa
            </label>
            <button onClick={() => borrar(p)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50" title="Eliminar">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <div className="flex gap-2 border-t border-dashed border-slate-200 pt-2">
          <input
            className="flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
            placeholder="Nombre (ej. Caja 30)"
            value={fila.nombre}
            onChange={(e) => setFila({ ...fila, nombre: e.target.value })}
          />
          <input
            className="tabular w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-center text-sm"
            placeholder="factor"
            type="number"
            min="1"
            value={fila.factor}
            onChange={(e) => setFila({ ...fila, factor: e.target.value })}
          />
          <Boton variante="secundario" onClick={crear} disabled={ocupado} className="px-3 py-1.5 text-xs">
            Agregar
          </Boton>
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Los cambios de nombre/factor/precio manual se guardan al salir del campo.
      </p>
    </Tarjeta>
  )
}

// ——— Editor de tramos de precio por volumen ———

function TramosEditor({
  productId,
  tramos,
  onChange,
  onError,
}: {
  productId: string
  tramos: Tramo[]
  onChange: (t: Tramo[]) => void
  onError: (m: string) => void
}) {
  const [fila, setFila] = useState({ min: '', mult: '' })
  const [ocupado, setOcupado] = useState(false)

  const actualizar = async (t: Tramo, cambios: Partial<Tramo>) => {
    setOcupado(true)
    try {
      const editado = await editarTramo(productId, t.id, cambios)
      onChange(tramos.map((x) => (x.id === t.id ? editado : x)))
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Error al editar tramo')
    } finally {
      setOcupado(false)
    }
  }

  const crear = async () => {
    const min = Number(fila.min)
    const mult = Number(fila.mult)
    if (!Number.isInteger(min) || min <= 0 || !(mult > 0)) {
      onError('Tramo nuevo: cantidad mínima entera > 0 y multiplicador > 0 son obligatorios')
      return
    }
    setOcupado(true)
    try {
      const creado = await guardarTramo(productId, { cantidadMinimaUnidades: min, multiplicadorPrecio: mult })
      onChange([...tramos, creado])
      setFila({ min: '', mult: '' })
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Error al crear tramo')
    } finally {
      setOcupado(false)
    }
  }

  const borrar = async (t: Tramo) => {
    if (!confirm(`¿Eliminar el tramo ≥ ${t.cantidadMinimaUnidades} uds?`)) return
    setOcupado(true)
    try {
      await borrarTramo(productId, t.id)
      onChange(tramos.filter((x) => x.id !== t.id))
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Error al eliminar tramo')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Tarjeta>
      <h2 className="mb-3 font-bold">Tramos de precio por volumen</h2>
      <p className="mb-3 text-xs text-slate-400">
        El tramo alcanzado se aplica a TODAS las unidades de la línea (modo volumen), evaluado por línea.
      </p>
      <div className="space-y-2">
        {tramos.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-2">
            <span className="text-sm text-slate-400">≥</span>
            <input
              className="tabular w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-center text-sm"
              type="number"
              min="1"
              defaultValue={t.cantidadMinimaUnidades}
              onBlur={(e) => {
                const n = Number(e.target.value)
                if (Number.isInteger(n) && n > 0 && n !== t.cantidadMinimaUnidades)
                  actualizar(t, { cantidadMinimaUnidades: n })
                else e.target.value = String(t.cantidadMinimaUnidades)
              }}
              disabled={ocupado}
            />
            <span className="text-sm text-slate-400">uds ×</span>
            <input
              className="tabular w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-center text-sm"
              type="number"
              step="0.01"
              min="0.01"
              defaultValue={t.multiplicadorPrecio}
              onBlur={(e) => {
                const n = Number(e.target.value)
                if (n > 0 && n !== t.multiplicadorPrecio) actualizar(t, { multiplicadorPrecio: n })
                else e.target.value = String(t.multiplicadorPrecio)
              }}
              disabled={ocupado}
            />
            <label className="flex items-center gap-1 text-xs text-slate-500">
              <input
                type="checkbox"
                checked={t.activo}
                onChange={(e) => actualizar(t, { activo: e.target.checked })}
                disabled={ocupado}
              />
              activo
            </label>
            <button onClick={() => borrar(t)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <div className="flex gap-2 border-t border-dashed border-slate-200 pt-2">
          <input
            className="tabular w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-center text-sm"
            placeholder="≥ uds"
            type="number"
            min="1"
            value={fila.min}
            onChange={(e) => setFila({ ...fila, min: e.target.value })}
          />
          <input
            className="tabular w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-center text-sm"
            placeholder="× mult"
            type="number"
            step="0.01"
            min="0.01"
            value={fila.mult}
            onChange={(e) => setFila({ ...fila, mult: e.target.value })}
          />
          <Boton variante="secundario" onClick={crear} disabled={ocupado} className="px-3 py-1.5 text-xs">
            Agregar
          </Boton>
        </div>
      </div>
    </Tarjeta>
  )
}
