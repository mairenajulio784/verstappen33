import { Router } from 'express'
import { MetodoPago } from '@prisma/client'
import { z } from 'zod'
import { crearVenta, detalleVenta, listarVentas } from './service'
import { requireAuth } from '../../middleware/auth'
import { validate } from '../../middleware/validate'

export const salesRouter = Router()
salesRouter.use(requireAuth)

const itemVenta = z.object({
  productId: z.string().min(1),
  presentationId: z.string().min(1),
  cantidadPresentacion: z.number().int('La cantidad debe ser entera').positive('La cantidad debe ser mayor que cero').max(100000),
})

const cuerpoVenta = z.object({
  items: z.array(itemVenta).min(1, 'La venta necesita al menos una línea').max(200),
  metodoPago: z.nativeEnum(MetodoPago, {
    errorMap: () => ({ message: 'Método de pago inválido (EFECTIVO, TARJETA o TRANSFERENCIA)' }),
  }),
  permitirStockNegativo: z.boolean().optional(),
})

/**
 * POST /sales — registrar venta (admin y vendedor).
 * El servidor recalcula TODOS los precios: el cuerpo no acepta precios.
 */
salesRouter.post('/', validate(cuerpoVenta), async (req, res, next) => {
  try {
    const venta = await crearVenta(req.body, req.usuario!)
    res.status(201).json(venta)
  } catch (err) {
    next(err)
  }
})

/** GET /sales?fecha=YYYY-MM-DD — historial (vendedor: solo sus ventas). */
salesRouter.get('/', async (req, res, next) => {
  try {
    const fecha = typeof req.query.fecha === 'string' && req.query.fecha ? req.query.fecha : undefined
    res.json(await listarVentas(req.usuario!, fecha))
  } catch (err) {
    next(err)
  }
})

/** GET /sales/:id — detalle/ticket (vendedor: solo sus ventas). */
salesRouter.get('/:id', async (req, res, next) => {
  try {
    res.json(await detalleVenta(req.usuario!, req.params.id))
  } catch (err) {
    next(err)
  }
})
