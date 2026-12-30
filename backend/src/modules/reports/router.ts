import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { obtenerConfig } from '../../lib/config'
import { stocksTotales } from '../inventory/service'
import { requireAuth, requireRole } from '../../middleware/auth'
import { redondear } from '@minegocio/shared'
import { numObligatorio } from '../../lib/serializers'

export const reportsRouter = Router()

/** Devuelve el rango [inicio, fin) del día pedido (o de hoy) en hora local del servidor. */
function rangoDelDia(fechaISO?: string): { inicio: Date; fin: Date } {
  const base = fechaISO ? new Date(`${fechaISO}T00:00:00`) : new Date()
  const inicio = new Date(base)
  inicio.setHours(0, 0, 0, 0)
  const fin = new Date(inicio)
  fin.setDate(fin.getDate() + 1)
  return { inicio, fin }
}

const queryResumen = z.object({
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'fecha debe tener formato YYYY-MM-DD')
    .optional(),
})

/**
 * GET /reports/summary?fecha=YYYY-MM-DD (solo admin)
 * Ventas del día, total por método de pago, productos más vendidos y stock bajo.
 */
reportsRouter.get(
  '/summary',
  requireAuth,
  requireRole('ADMIN'),
  async (req, res) => {
    const fecha = typeof req.query.fecha === 'string' ? req.query.fecha : undefined
    const chequeo = queryResumen.safeParse({ fecha })
    if (!chequeo.success) {
      return res.status(400).json({ error: 'fecha debe tener formato YYYY-MM-DD' })
    }
    const { inicio, fin } = rangoDelDia(chequeo.data.fecha)
    const config = await obtenerConfig()

    const ventas = await prisma.sale.findMany({
      where: { estado: 'COMPLETADA', fecha: { gte: inicio, lt: fin } },
      include: { items: true },
    })

    const totalVentas = ventas.reduce((suma, v) => suma + numObligatorio(v.total), 0)
    const numeroVentas = ventas.length

    const porMetodoPago = ['EFECTIVO', 'TARJETA', 'TRANSFERENCIA'].map((metodo) => ({
      metodo,
      total: redondear(
        ventas.filter((v) => v.metodoPago === metodo).reduce((s, v) => s + numObligatorio(v.total), 0),
        config.redondeoDecimales,
      ),
      ventas: ventas.filter((v) => v.metodoPago === metodo).length,
    }))

    // Productos más vendidos (unidades e importe) a partir de los items del día
    const porProducto = new Map<
      string,
      { nombre: string; unidades: number; importe: number }
    >()
    for (const venta of ventas) {
      for (const item of venta.items) {
        const previo = porProducto.get(item.productId) ?? {
          nombre: item.nombreProducto,
          unidades: 0,
          importe: 0,
        }
        previo.unidades += item.unidadesTotales
        previo.importe += numObligatorio(item.subtotal)
        porProducto.set(item.productId, previo)
      }
    }
    const topProductos = [...porProducto.entries()]
      .map(([productId, datos]) => ({ productId, ...datos }))
      .sort((a, b) => b.importe - a.importe)
      .slice(0, 5)

    // Stock bajo (umbral por producto o global)
    const [productos, stocks] = await Promise.all([
      prisma.product.findMany({
        where: { activo: true },
        select: { id: true, nombre: true, sku: true, stockMinimoUnidades: true },
      }),
      stocksTotales(),
    ])
    const stockBajo = productos
      .map((p) => {
        const stock = stocks.get(p.id) ?? 0
        const minimo = p.stockMinimoUnidades ?? config.stockBajoUmbralDefault
        return { productId: p.id, sku: p.sku, nombre: p.nombre, stock, stockMinimo: minimo }
      })
      .filter((p) => p.stock < p.stockMinimo)
      .sort((a, b) => a.stock - b.stock)

    res.json({
      fecha: chequeo.data.fecha ?? inicio.toISOString().slice(0, 10),
      totalVentas: redondear(totalVentas, config.redondeoDecimales),
      numeroVentas,
      porMetodoPago,
      topProductos,
      stockBajo,
    })
  },
)
