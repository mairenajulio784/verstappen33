import { Prisma, TipoMovimiento } from '@prisma/client'
import { prisma, type Tx } from '../../lib/prisma'
import { obtenerConfig } from '../../lib/config'
import { ApiError } from '../../middleware/error'

/**
 * El stock actual de un producto es la SUMA de sus movimientos (con signo):
 *   stock = Σ compras (+) + Σ ajustes (±) + Σ ventas (−)
 * No hay campo "stock" en Product: así no puede desviarse del historial.
 */
export async function stockDe(cliente: Tx | Prisma.TransactionClient, productId: string): Promise<number> {
  const agregado = await cliente.inventoryMovement.aggregate({
    _sum: { cantidadUnidades: true },
    where: { productId },
  })
  return agregado._sum.cantidadUnidades ?? 0
}

/** Mapa productId → stock, para listar todo el inventario en una consulta. */
export async function stocksTotales(): Promise<Map<string, number>> {
  const grupos = await prisma.inventoryMovement.groupBy({
    by: ['productId'],
    _sum: { cantidadUnidades: true },
  })
  return new Map(grupos.map((g) => [g.productId, g._sum.cantidadUnidades ?? 0]))
}

export interface FilaInventario {
  productId: string
  sku: string
  nombre: string
  unidadBase: string
  activo: boolean
  stock: number
  stockMinimo: number
  stockBajo: boolean
}

/** Inventario completo con alertas de stock bajo (umbral por producto o global). */
export async function inventarioCompleto(incluirInactivos = false): Promise<FilaInventario[]> {
  const config = await obtenerConfig()
  const [productos, stocks] = await Promise.all([
    prisma.product.findMany({
      where: incluirInactivos ? {} : { activo: true },
      orderBy: { nombre: 'asc' },
      select: { id: true, sku: true, nombre: true, unidadBase: true, activo: true, stockMinimoUnidades: true },
    }),
    stocksTotales(),
  ])
  return productos.map((p) => {
    const stock = stocks.get(p.id) ?? 0
    const stockMinimo = p.stockMinimoUnidades ?? config.stockBajoUmbralDefault
    return {
      productId: p.id,
      sku: p.sku,
      nombre: p.nombre,
      unidadBase: p.unidadBase,
      activo: p.activo,
      stock,
      stockMinimo,
      stockBajo: stock < stockMinimo,
    }
  })
}

/** Registra una compra (+) o un ajuste (±). Las ventas SOLO se generan al vender. */
export async function registrarMovimiento(
  usuarioId: string,
  entrada: {
    productId: string
    tipo: TipoMovimiento
    cantidadUnidades: number
    referencia?: string | null
  },
) {
  if (entrada.tipo === 'VENTA') {
    throw new ApiError(409, 'Los movimientos de tipo VENTA se generan automáticamente al registrar una venta')
  }
  if (!Number.isInteger(entrada.cantidadUnidades) || entrada.cantidadUnidades === 0) {
    throw new ApiError(400, 'La cantidad debe ser un entero distinto de cero')
  }
  if (entrada.tipo === 'COMPRA' && entrada.cantidadUnidades < 0) {
    throw new ApiError(400, 'Una compra se registra con cantidad positiva')
  }
  const producto = await prisma.product.findUnique({ where: { id: entrada.productId } })
  if (!producto) throw new ApiError(404, 'Producto no encontrado')

  const movimiento = await prisma.inventoryMovement.create({
    data: {
      productId: entrada.productId,
      tipo: entrada.tipo,
      cantidadUnidades: entrada.cantidadUnidades,
      referencia: entrada.referencia ?? null,
      usuarioId,
    },
    include: { product: { select: { sku: true, nombre: true } } },
  })
  return {
    ...movimiento,
    stockResultante: await stockDe(prisma, entrada.productId),
  }
}
