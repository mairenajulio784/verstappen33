import { Presentation, PriceTier, Product } from '@prisma/client'
import { prisma } from '../../lib/prisma'
import { stockDe } from '../inventory/service'
import { num, numObligatorio } from '../../lib/serializers'
import { ApiError } from '../../middleware/error'

/**
 * Presentaciones y tramos por defecto que se crean con cada producto
 * (configurables después). Coinciden con el ejemplo del MVP.
 */
export const PRESENTACIONES_POR_DEFECTO = [
  { nombre: 'Unidad', factorUnidades: 1, orden: 1 },
  { nombre: 'Media docena', factorUnidades: 6, orden: 2 },
  { nombre: 'Docena', factorUnidades: 12, orden: 3 },
  { nombre: 'Caja', factorUnidades: 24, orden: 4 },
]

export const TRAMOS_POR_DEFECTO = [
  { cantidadMinimaUnidades: 1, multiplicadorPrecio: 1.0 },
  { cantidadMinimaUnidades: 6, multiplicadorPrecio: 0.95 },
  { cantidadMinimaUnidades: 12, multiplicadorPrecio: 0.9 },
  { cantidadMinimaUnidades: 24, multiplicadorPrecio: 0.85 },
]

type ProductoConRelaciones = Product & {
  presentations: Presentation[]
  priceTiers: PriceTier[]
}

export function presentacionJSON(p: Presentation) {
  return {
    id: p.id,
    nombre: p.nombre,
    factorUnidades: p.factorUnidades,
    precioManual: num(p.precioManual),
    activo: p.activo,
    orden: p.orden,
  }
}

export function tramoJSON(t: PriceTier) {
  return {
    id: t.id,
    cantidadMinimaUnidades: t.cantidadMinimaUnidades,
    multiplicadorPrecio: numObligatorio(t.multiplicadorPrecio),
    activo: t.activo,
  }
}

/** Serializa un producto; `soloActivos` filtra presentaciones/tramos inactivos
 *  (para la pantalla de venta solo se ofrecen los activos). */
export function productoJSON(p: ProductoConRelaciones, opts: { soloActivos?: boolean; stock?: number } = {}) {
  const presentaciones = opts.soloActivos ? p.presentations.filter((x) => x.activo) : p.presentations
  const tramos = opts.soloActivos ? p.priceTiers.filter((x) => x.activo) : p.priceTiers
  return {
    id: p.id,
    sku: p.sku,
    nombre: p.nombre,
    codigoBarras: p.codigoBarras,
    unidadBase: p.unidadBase,
    precioBaseUnidad: numObligatorio(p.precioBaseUnidad),
    stockMinimoUnidades: p.stockMinimoUnidades,
    activo: p.activo,
    createdAt: p.createdAt,
    presentaciones: presentaciones.sort((a, b) => a.orden - b.orden).map(presentacionJSON),
    tramos: tramos
      .sort((a, b) => a.cantidadMinimaUnidades - b.cantidadMinimaUnidades)
      .map(tramoJSON),
    ...(opts.stock !== undefined ? { stock: opts.stock } : {}),
  }
}

export interface CrearProductoEntrada {
  sku: string
  nombre: string
  codigoBarras?: string | null
  unidadBase?: string
  precioBaseUnidad: number
  stockMinimoUnidades?: number | null
  activo?: boolean
  presentaciones?: { nombre: string; factorUnidades: number; precioManual?: number | null; orden?: number }[]
  tramos?: { cantidadMinimaUnidades: number; multiplicadorPrecio: number }[]
}

/** Crea el producto con sus presentaciones y tramos (por defecto si no vienen). */
export async function crearProducto(entrada: CrearProductoEntrada) {
  const presentaciones = entrada.presentaciones?.length
    ? entrada.presentaciones
    : PRESENTACIONES_POR_DEFECTO
  const tramos = entrada.tramos?.length ? entrada.tramos : TRAMOS_POR_DEFECTO

  const creado = await prisma.product.create({
    data: {
      sku: entrada.sku,
      nombre: entrada.nombre,
      codigoBarras: entrada.codigoBarras || null,
      unidadBase: entrada.unidadBase || 'pieza',
      precioBaseUnidad: entrada.precioBaseUnidad,
      stockMinimoUnidades: entrada.stockMinimoUnidades ?? null,
      activo: entrada.activo ?? true,
      presentations: { create: presentaciones.map((p, i) => ({ ...p, orden: p.orden ?? i + 1 })) },
      priceTiers: { create: tramos },
    },
    include: { presentations: true, priceTiers: true },
  })
  return productoJSON(creado, { stock: 0 })
}

/** Búsqueda por nombre, SKU o código de barras exacto. */
export async function buscarProductos(q?: string, incluirInactivos = false) {
  const where = {
    ...(incluirInactivos ? {} : { activo: true }),
    ...(q && q.trim()
      ? {
          OR: [
            { nombre: { contains: q.trim(), mode: 'insensitive' as const } },
            { sku: { contains: q.trim(), mode: 'insensitive' as const } },
            { codigoBarras: q.trim() },
          ],
        }
      : {}),
  }
  const productos = await prisma.product.findMany({
    where,
    orderBy: { nombre: 'asc' },
    take: 50,
    include: { presentations: true, priceTiers: true },
  })
  const conStock = await Promise.all(
    productos.map(async (p) => productoJSON(p, { soloActivos: true, stock: await stockDe(prisma, p.id) })),
  )
  return conStock
}

export async function detalleProducto(id: string, soloActivos = true) {
  const producto = await prisma.product.findUnique({
    where: { id },
    include: { presentations: true, priceTiers: true },
  })
  if (!producto || (soloActivos && !producto.activo)) return null
  return productoJSON(producto, { soloActivos, stock: await stockDe(prisma, id) })
}

/** GET /products/barcode/:code — lookup para el escáner. */
export async function porCodigoBarras(codigo: string) {
  const producto = await prisma.product.findUnique({
    where: { codigoBarras: codigo },
    include: { presentations: true, priceTiers: true },
  })
  if (!producto || !producto.activo) return null
  return productoJSON(producto, { soloActivos: true, stock: await stockDe(prisma, producto.id) })
}

/** Garantiza que la presentación pertenece al producto indicado. */
export async function presentacionDelProducto(productId: string, presentationId: string) {
  const presentacion = await prisma.presentation.findUnique({ where: { id: presentationId } })
  if (!presentacion || presentacion.productId !== productId) {
    throw new ApiError(404, 'Presentación no encontrada para ese producto')
  }
  return presentacion
}

/** Garantiza que el tramo pertenece al producto indicado. */
export async function tramoDelProducto(productId: string, tierId: string) {
  const tramo = await prisma.priceTier.findUnique({ where: { id: tierId } })
  if (!tramo || tramo.productId !== productId) {
    throw new ApiError(404, 'Tramo no encontrado para ese producto')
  }
  return tramo
}
