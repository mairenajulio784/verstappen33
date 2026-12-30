import { MetodoPago, Prisma, Sale, SaleItem } from '@prisma/client'
import { calcularPrecioLinea, redondear } from '@minegocio/shared'
import type { ItemVentaEntrada } from '@minegocio/shared'
import { prisma } from '../../lib/prisma'
import { obtenerConfig } from '../../lib/config'
import { stockDe } from '../inventory/service'
import { num, numObligatorio } from '../../lib/serializers'
import { ApiError } from '../../middleware/error'
import type { UsuarioAutenticado } from '../../types/express'

type VentaConItems = Sale & { items: SaleItem[]; usuario: { nombre: string } }

/** Serializa la venta con sus items (Decimal → number). */
export function ventaCompletaJSON(v: VentaConItems) {
  return {
    id: v.id,
    folio: v.folio,
    fecha: v.fecha,
    total: numObligatorio(v.total),
    metodoPago: v.metodoPago,
    estado: v.estado,
    vendedor: v.usuario.nombre,
    items: v.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      presentationId: i.presentationId,
      cantidadPresentacion: i.cantidadPresentacion,
      unidadesTotales: i.unidadesTotales,
      precioUnitarioAplicado: numObligatorio(i.precioUnitarioAplicado),
      subtotal: numObligatorio(i.subtotal),
      nombreProducto: i.nombreProducto,
      nombrePresentacion: i.nombrePresentacion,
      factorUnidades: i.factorUnidadesSnapshot,
      precioBaseUnidad: numObligatorio(i.precioBaseUnidadSnapshot),
      multiplicadorAplicado: num(i.multiplicadorAplicado),
      tramoAplicadoCantidadMinima: i.tramoAplicadoCantidadMinima,
      precioManualAplicado: i.precioManualAplicado,
    })),
  }
}

/** Folio secuencial atómico: V-000001, V-000002… (dentro de la transacción). */
async function siguienteFolio(tx: Prisma.TransactionClient): Promise<string> {
  const contador = await tx.counter.upsert({
    where: { id: 'venta' },
    update: { value: { increment: 1 } },
    create: { id: 'venta', value: 1 },
  })
  return `V-${String(contador.value).padStart(6, '0')}`
}

export interface CrearVentaEntrada {
  items: ItemVentaEntrada[]
  metodoPago: MetodoPago
  /** Solo con true el vendedor confirma expresamente vender aunque falte stock. */
  permitirStockNegativo?: boolean
}

/**
 * Registra una venta de forma ATÓMICA:
 *   1. Carga configuración y genera folio.
 *   2. Por cada línea: carga producto + presentaciones/tramos ACTIVOS,
 *      recalcula el precio con la MISMA función compartida que ve el cliente
 *      (el cliente jamás define precios) y valida stock acumulado.
 *   3. Crea Sale + SaleItems (con snapshots) y los movimientos de inventario.
 * Si cualquier línea falla, NADA se guarda (rollback).
 */
export async function crearVenta(entrada: CrearVentaEntrada, usuario: UsuarioAutenticado) {
  if (!entrada.items.length) throw new ApiError(400, 'La venta no tiene líneas')

  return prisma.$transaction(async (tx) => {
    const config = await obtenerConfig(tx)
    const folio = await siguienteFolio(tx)

    let total = 0
    const itemsCrear: Prisma.SaleItemUncheckedCreateWithoutSaleInput[] = []
    const movimientos: Prisma.InventoryMovementCreateManyInput[] = []
    const stockEnVenta = new Map<string, number>()

    for (const linea of entrada.items) {
      const producto = await tx.product.findUnique({
        where: { id: linea.productId },
        include: {
          presentations: { where: { activo: true } },
          priceTiers: { where: { activo: true } },
        },
      })
      if (!producto || !producto.activo) {
        throw new ApiError(404, `Producto no encontrado o inactivo: ${linea.productId}`)
      }
      const presentacion = producto.presentations.find((p) => p.id === linea.presentationId)
      if (!presentacion) {
        throw new ApiError(404, `Presentación inexistente o inactiva para "${producto.nombre}"`)
      }

      // ——— Cálculo AUTORITATIVO (misma función compartida que el frontend) ———
      const calculo = calcularPrecioLinea({
        precioBaseUnidad: numObligatorio(producto.precioBaseUnidad),
        cantidadPresentacion: linea.cantidadPresentacion,
        presentacion: {
          id: presentacion.id,
          nombre: presentacion.nombre,
          factorUnidades: presentacion.factorUnidades,
          precioManual: num(presentacion.precioManual),
        },
        tramos: producto.priceTiers.map((t) => ({
          cantidadMinimaUnidades: t.cantidadMinimaUnidades,
          multiplicadorPrecio: numObligatorio(t.multiplicadorPrecio),
        })),
        usarPrecioManual: config.usarPrecioManual,
        redondeoDecimales: config.redondeoDecimales,
      })

      // ——— Validación de stock acumulado en esta venta ———
      let stockActual = stockEnVenta.get(producto.id)
      if (stockActual === undefined) {
        stockActual = await stockDe(tx, producto.id)
      }
      const stockResultante = stockActual - calculo.unidadesTotales
      if (stockResultante < 0 && entrada.permitirStockNegativo !== true) {
        throw new ApiError(409, `Stock insuficiente de "${producto.nombre}": hay ${stockActual} ${producto.unidadBase}(s) y esta venta descuenta ${calculo.unidadesTotales}. Puedes confirmar la venta sin stock suficiente si lo deseas.`)
      }
      stockEnVenta.set(producto.id, stockResultante)

      total = redondear(total + calculo.subtotal, config.redondeoDecimales)

      itemsCrear.push({
        productId: producto.id,
        presentationId: presentacion.id,
        cantidadPresentacion: linea.cantidadPresentacion,
        unidadesTotales: calculo.unidadesTotales,
        precioUnitarioAplicado: calculo.precioUnitarioAplicado,
        subtotal: calculo.subtotal,
        nombreProducto: producto.nombre,
        nombrePresentacion: presentacion.nombre,
        factorUnidadesSnapshot: presentacion.factorUnidades,
        precioBaseUnidadSnapshot: numObligatorio(producto.precioBaseUnidad),
        multiplicadorAplicado: calculo.multiplicadorAplicado,
        tramoAplicadoCantidadMinima: calculo.tramoAplicado
          ? calculo.tramoAplicado.cantidadMinimaUnidades
          : null,
        precioManualAplicado: calculo.precioManualAplicado,
      })

      movimientos.push({
        productId: producto.id,
        tipo: 'VENTA',
        cantidadUnidades: -calculo.unidadesTotales,
        referencia: folio,
        usuarioId: usuario.id,
      })
    }

    const venta = await tx.sale.create({
      data: {
        folio,
        usuarioId: usuario.id,
        total,
        metodoPago: entrada.metodoPago,
        items: { create: itemsCrear },
      },
      include: { items: true, usuario: { select: { nombre: true } } },
    })

    await tx.inventoryMovement.createMany({ data: movimientos })

    return ventaCompletaJSON(venta)
  })
}

/** Lista de ventas con filtro por día. Vendedor: solo las suyas. */
export async function listarVentas(usuario: UsuarioAutenticado, fechaISO?: string) {
  const where: Prisma.SaleWhereInput = { estado: 'COMPLETADA' }
  if (usuario.rol === 'VENDEDOR') where.usuarioId = usuario.id
  if (fechaISO) {
    const inicio = new Date(`${fechaISO}T00:00:00`)
    if (Number.isNaN(inicio.getTime())) throw new ApiError(400, 'fecha inválida (YYYY-MM-DD)')
    const fin = new Date(inicio)
    fin.setDate(fin.getDate() + 1)
    where.fecha = { gte: inicio, lt: fin }
  }
  const ventas = await prisma.sale.findMany({
    where,
    orderBy: { fecha: 'desc' },
    take: 200,
    include: { items: true, usuario: { select: { nombre: true } } },
  })
  return ventas.map((v) => ({
    id: v.id,
    folio: v.folio,
    fecha: v.fecha,
    total: numObligatorio(v.total),
    metodoPago: v.metodoPago,
    estado: v.estado,
    vendedor: v.usuario.nombre,
    lineas: v.items.length,
    unidades: v.items.reduce((s, i) => s + i.unidadesTotales, 0),
  }))
}

export async function detalleVenta(usuario: UsuarioAutenticado, id: string) {
  const venta = await prisma.sale.findUnique({
    where: { id },
    include: { items: true, usuario: { select: { nombre: true } } },
  })
  if (!venta) throw new ApiError(404, 'Venta no encontrada')
  if (usuario.rol === 'VENDEDOR' && venta.usuarioId !== usuario.id) {
    throw new ApiError(403, 'Solo puedes ver tus propias ventas')
  }
  return ventaCompletaJSON(venta)
}
