import { Router } from 'express'
import { TipoMovimiento } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { inventarioCompleto, registrarMovimiento } from './service'
import { requireAuth, requireRole } from '../../middleware/auth'
import { validate } from '../../middleware/validate'

export const inventoryRouter = Router()

/** GET /inventory → stock por producto en unidades base + alerta de stock bajo. */
inventoryRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const incluirInactivos = req.query.incluirInactivos === 'true' && req.usuario?.rol === 'ADMIN'
    res.json(await inventarioCompleto(incluirInactivos))
  } catch (err) {
    next(err)
  }
})

/** GET /inventory/movements → últimos movimientos (filtro por producto opcional). */
inventoryRouter.get('/movements', requireAuth, async (req, res, next) => {
  try {
    const productId = typeof req.query.productId === 'string' ? req.query.productId : undefined
    const limite = Math.min(Number(req.query.limit) || 100, 200)
    const movimientos = await prisma.inventoryMovement.findMany({
      where: productId ? { productId } : undefined,
      orderBy: { fecha: 'desc' },
      take: Number.isFinite(limite) ? limite : 100,
      include: {
        product: { select: { sku: true, nombre: true } },
        usuario: { select: { nombre: true } },
      },
    })
    res.json(
      movimientos.map((m) => ({
        id: m.id,
        fecha: m.fecha,
        tipo: m.tipo,
        cantidadUnidades: m.cantidadUnidades,
        referencia: m.referencia,
        producto: m.product,
        usuario: m.usuario?.nombre ?? null,
      })),
    )
  } catch (err) {
    next(err)
  }
})

const cuerpoMovimiento = z.object({
  productId: z.string().min(1),
  tipo: z.nativeEnum(TipoMovimiento, { errorMap: () => ({ message: 'tipo inválido (COMPRA o AJUSTE)' }) }),
  cantidadUnidades: z.number().int('La cantidad debe ser un entero').refine((v) => v !== 0, 'La cantidad no puede ser cero'),
  referencia: z.string().max(120).nullable().optional(),
})

/** POST /inventory/movements → registrar compra o ajuste (solo admin). */
inventoryRouter.post(
  '/movements',
  requireAuth,
  requireRole('ADMIN'),
  validate(cuerpoMovimiento),
  async (req, res, next) => {
    try {
      const movimiento = await registrarMovimiento(req.usuario!.id, req.body)
      res.status(201).json(movimiento)
    } catch (err) {
      next(err)
    }
  },
)
