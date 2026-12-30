import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Html5Qrcode } from 'html5-qrcode'
import { calcularPrecioLinea, type ResultadoLinea } from '@minegocio/shared'
import { Camera, Keyboard, ShoppingCart } from 'lucide-react'
import { Badge, Boton, ErrorBanner, Selector, Tarjeta } from '../components/ui'
import Stepper from '../components/Stepper'
import DesgloseLinea from '../components/DesgloseLinea'
import { useCarrito } from '../context/CartContext'
import { useConfig } from '../context/ConfigContext'
import { productoPorCodigo, type Producto } from '../api'

interface ResultadoEscaneo {
  codigo: string
  producto?: Producto
  error?: string
}

export default function EscanearPage() {
  const navigate = useNavigate()
  const { agregar } = useCarrito()
  const { config } = useConfig()

  const [errorCamara, setErrorCamara] = useState<string | null>(null)
  const [resultado, setResultado] = useState<ResultadoEscaneo | null>(null)
  const [presentacionId, setPresentacionId] = useState('')
  const [cantidad, setCantidad] = useState(1)
  const [agregado, setAgregado] = useState<string | null>(null)
  const [codigoManual, setCodigoManual] = useState('')
  const [buscando, setBuscando] = useState(false)

  const ultimoRef = useRef<{ codigo: string; cuando: number }>({ codigo: '', cuando: 0 })
  const escanerRef = useRef<Html5Qrcode | null>(null)

  /** Busca el producto por código de barras (mismo flujo que el escáner). */
  const procesar = useCallback(async (codigo: string) => {
    setBuscando(true)
    setAgregado(null)
    try {
      const producto = await productoPorCodigo(codigo)
      setResultado({ codigo, producto })
      setPresentacionId(producto.presentaciones[0]?.id ?? '')
      setCantidad(1)
    } catch (err) {
      setResultado({ codigo, error: err instanceof Error ? err.message : 'Código no encontrado' })
    } finally {
      setBuscando(false)
    }
  }, [])

  /** Arranca la cámara trasera; ignora el mismo código repetido en <2.5 s. */
  useEffect(() => {
    if (!window.isSecureContext) {
      setErrorCamara(
        'La cámara requiere una conexión segura (HTTPS o localhost). Abre la app desde un dominio con HTTPS o usa la entrada manual de abajo.',
      )
      return
    }
    const escaner = new Html5Qrcode('lector-qr', { verbose: false })
    escanerRef.current = escaner
    escaner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 160 } },
        (texto) => {
          const ahora = Date.now()
          if (ultimoRef.current.codigo === texto && ahora - ultimoRef.current.cuando < 2500) return
          ultimoRef.current = { codigo: texto, cuando: ahora }
          navigator.vibrate?.(80)
          void procesar(texto)
        },
        () => {
          /* errores por frame: se ignoran */
        },
      )
      .catch((err: unknown) => setErrorCamara(traducirErrorCamara(err)))

    return () => {
      const e = escanerRef.current
      if (e) {
        e.stop()
          .then(() => e.clear())
          .catch(() => {})
      }
    }
  }, [procesar])

  const producto = resultado?.producto
  const presentacion = producto?.presentaciones.find((p) => p.id === presentacionId)

  /** Vista previa con la MISMA función compartida que usa el servidor. */
  const calcularVista = (): ResultadoLinea | null => {
    if (!producto || !presentacion) return null
    return calcularPrecioLinea({
      precioBaseUnidad: producto.precioBaseUnidad,
      cantidadPresentacion: cantidad,
      presentacion: {
        id: presentacion.id,
        nombre: presentacion.nombre,
        factorUnidades: presentacion.factorUnidades,
        precioManual: presentacion.precioManual,
      },
      tramos: producto.tramos,
      usarPrecioManual: config.usarPrecioManual,
      redondeoDecimales: config.redondeoDecimales,
    })
  }

  const agregarAlCarrito = () => {
    if (!producto || !presentacion) return
    agregar(producto, presentacion.id, cantidad)
    setAgregado(`${producto.nombre} × ${cantidad} ${presentacion.nombre}`)
    setResultado(null)
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Escanear código</h1>

      {/* Visor de cámara */}
      <Tarjeta className="p-3">
        <div className="overflow-hidden rounded-xl bg-slate-900">
          <div id="lector-qr" className="mx-auto w-full [&_video]:w-full" />
        </div>
        {errorCamara && (
          <div className="mt-3">
            <ErrorBanner mensaje={errorCamara} />
          </div>
        )}
        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
          <Camera className="h-3.5 w-3.5" />
          Apunta a un código EAN/UPC/QR. Mantén ~15 cm de distancia.
        </p>
      </Tarjeta>

      {/* Entrada manual (respaldo siempre disponible) */}
      <Tarjeta>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (codigoManual.trim()) void procesar(codigoManual.trim())
          }}
        >
          <div className="relative flex-1">
            <Keyboard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={codigoManual}
              onChange={(e) => setCodigoManual(e.target.value)}
              placeholder="O escribe el código aquí…"
              inputMode="numeric"
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 outline-none focus:border-marca-500 focus:ring-2 focus:ring-marca-100"
            />
          </div>
          <Boton variante="secundario" type="submit" disabled={buscando}>
            {buscando ? 'Buscando…' : 'Buscar'}
          </Boton>
        </form>
      </Tarjeta>

      {/* Resultado */}
      {resultado?.error && (
        <Tarjeta>
          <ErrorBanner mensaje={`Código ${resultado.codigo}: ${resultado.error}`} />
          <Boton variante="secundario" className="mt-3 w-full" onClick={() => navigate('/vender')}>
            Buscar manualmente por nombre o SKU →
          </Boton>
        </Tarjeta>
      )}

      {producto && presentacion && (
        <Tarjeta className="border-marca-500 ring-2 ring-marca-100">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <p className="font-bold">{producto.nombre}</p>
              <p className="text-xs text-slate-400">
                SKU {producto.sku} · código {resultado?.codigo}
              </p>
            </div>
            <Badge color={producto.stock! <= 0 ? 'rojo' : 'verde'}>
              stock: {producto.stock} {producto.unidadBase}(s)
            </Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Selector
              etiqueta="Presentación"
              value={presentacionId}
              onChange={(e) => setPresentacionId(e.target.value)}
            >
              {producto.presentaciones.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} ({p.factorUnidades} uds)
                </option>
              ))}
            </Selector>
            <div>
              <span className="mb-1 block text-sm font-medium text-slate-600">Cantidad</span>
              <Stepper valor={cantidad} onChange={setCantidad} />
            </div>
          </div>

          <div className="mt-3 rounded-xl bg-slate-50 p-3">
            <DesgloseLinea
              resultado={calcularVista()!}
              cantidadPresentacion={cantidad}
              nombrePresentacion={presentacion.nombre}
              compacto
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Boton onClick={agregarAlCarrito}>Agregar al carrito</Boton>
            <Boton variante="secundario" onClick={() => navigate('/vender')}>
              <ShoppingCart className="h-4 w-4" /> Ver carrito
            </Boton>
          </div>
        </Tarjeta>
      )}

      {agregado && (
        <p className="rounded-xl bg-emerald-50 p-3 text-center text-sm font-semibold text-emerald-700">
          ✓ {agregado} agregado — sigue escaneando
        </p>
      )}
    </div>
  )
}

function traducirErrorCamara(err: unknown): string {
  const nombre = (err as { name?: string })?.name ?? ''
  const mensaje = err instanceof Error ? err.message : String(err)
  if (nombre === 'NotAllowedError')
    return 'Permiso de cámara denegado. Actívalo en los ajustes del navegador (icono 🔒 en la barra de direcciones) y recarga.'
  if (nombre === 'NotFoundError' || nombre === 'DevicesNotFoundError')
    return 'No se encontró ninguna cámara en este dispositivo.'
  if (mensaje.includes('secure context') || mensaje.includes('getUserMedia'))
    return 'La cámara solo funciona con HTTPS o en localhost. Despliega la app con HTTPS o prueba la entrada manual.'
  return `No se pudo iniciar la cámara: ${mensaje}`
}
