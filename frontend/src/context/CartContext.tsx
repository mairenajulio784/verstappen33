import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { calcularPrecioLinea, type ResultadoLinea } from '@minegocio/shared'
import type { Presentacion, Producto, Tramo } from '../api'
import { useConfig } from './ConfigContext'

/**
 * Línea del carrito: guarda una FOTO del producto (presentaciones y tramos
 * activos al momento de agregarlo) para poder recalcular la vista previa con
 * la MISMA función compartida que usa el servidor. El total final siempre lo
 * recalcula el backend al registrar la venta.
 */
export interface LineaCarrito {
  productId: string
  presentationId: string
  cantidad: number
  producto: {
    nombre: string
    sku: string
    unidadBase: string
    precioBaseUnidad: number
    codigoBarras: string | null
  }
  presentaciones: Presentacion[]
  tramos: Tramo[]
}

const LLAVE_CARRITO = 'mn_pos_carrito'

interface CarritoState {
  lineas: LineaCarrito[]
  agregar: (producto: Producto, presentationId: string, cantidad: number) => void
  setCantidad: (indice: number, cantidad: number) => void
  setPresentacion: (indice: number, presentationId: string) => void
  quitar: (indice: number) => void
  vaciar: () => void
  calcular: (linea: LineaCarrito) => ResultadoLinea
  total: (lineasCalculadas: ResultadoLinea[]) => number
}

const CarritoContext = createContext<CarritoState | null>(null)

export function CarritoProvider({ children }: { children: ReactNode }) {
  const { config } = useConfig()
  const [lineas, setLineas] = useState<LineaCarrito[]>(() => {
    try {
      const guardado = localStorage.getItem(LLAVE_CARRITO)
      return guardado ? (JSON.parse(guardado) as LineaCarrito[]) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem(LLAVE_CARRITO, JSON.stringify(lineas))
  }, [lineas])

  const agregar = useCallback((producto: Producto, presentationId: string, cantidad: number) => {
    setLineas((prev) => {
      // Si ya existe la misma línea (producto + presentación), suma cantidades
      const indice = prev.findIndex(
        (l) => l.productId === producto.id && l.presentationId === presentationId,
      )
      if (indice >= 0) {
        const copia = [...prev]
        copia[indice] = { ...copia[indice], cantidad: copia[indice].cantidad + cantidad }
        return copia
      }
      return [
        ...prev,
        {
          productId: producto.id,
          presentationId,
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
        },
      ]
    })
  }, [])

  const setCantidad = useCallback((indice: number, cantidad: number) => {
    setLineas((prev) =>
      prev.map((l, i) => (i === indice ? { ...l, cantidad: Math.max(1, Math.round(cantidad)) } : l)),
    )
  }, [])

  const setPresentacion = useCallback((indice: number, presentationId: string) => {
    setLineas((prev) => prev.map((l, i) => (i === indice ? { ...l, presentationId } : l)))
  }, [])

  const quitar = useCallback((indice: number) => {
    setLineas((prev) => prev.filter((_, i) => i !== indice))
  }, [])

  const vaciar = useCallback(() => setLineas([]), [])

  /** Vista previa con la MISMA función del servidor (paquete compartido). */
  const calcular = useCallback(
    (linea: LineaCarrito): ResultadoLinea => {
      const presentacion =
        linea.presentaciones.find((p) => p.id === linea.presentationId) ?? linea.presentaciones[0]
      return calcularPrecioLinea({
        precioBaseUnidad: linea.producto.precioBaseUnidad,
        cantidadPresentacion: linea.cantidad,
        presentacion: {
          id: presentacion.id,
          nombre: presentacion.nombre,
          factorUnidades: presentacion.factorUnidades,
          precioManual: presentacion.precioManual,
        },
        tramos: linea.tramos,
        usarPrecioManual: config.usarPrecioManual,
        redondeoDecimales: config.redondeoDecimales,
      })
    },
    [config.usarPrecioManual, config.redondeoDecimales],
  )

  const total = useCallback(
    (resultados: ResultadoLinea[]) =>
      Number(resultados.reduce((suma, r) => suma + r.subtotal, 0).toFixed(config.redondeoDecimales)),
    [config.redondeoDecimales],
  )

  const value = useMemo(
    () => ({ lineas, agregar, setCantidad, setPresentacion, quitar, vaciar, calcular, total }),
    [lineas, agregar, setCantidad, setPresentacion, quitar, vaciar, calcular, total],
  )

  return <CarritoContext.Provider value={value}>{children}</CarritoContext.Provider>
}

export function useCarrito(): CarritoState {
  const ctx = useContext(CarritoContext)
  if (!ctx) throw new Error('useCarrito debe usarse dentro de CarritoProvider')
  return ctx
}
