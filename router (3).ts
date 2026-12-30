import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import {
  buscarProductos,
  crearProducto,
  detalleProducto,
  porCodigoBarras,
  presentacionDelProducto,
  tramoDelProducto,
  productoJSON,
  presentacionJSON,
  tramoJSON,
} from './service'
import { requireAuth, requireRole } from '../../middleware/auth'
import { validate } from '../../middleware/validate'
import { ApiError } from '../../middleware/error'

export const productsRouter = Router()
productsRouter.use(requireAuth)

// ——— Esquemas zod ———
const cuerpoProducto = z.object({
  sku: z.string().min(1, 'El SKU es obligatorio').max(40),
  nombre: z.string().min(1, 'El nombre es obligatorio').max(120),
  codigoBarras: z.string().regex(/^[\dA-Za-z-]{4,40}$/, 'Código de barras inválido (4–40 caracteres)').nullable().optional(),
  unidadBase: z.string().min(1).max(20).default('pieza'),
  precioBaseUnidad: z.number().positive('El precio base debe ser mayor que cero').max(1_000_000),
  stockMinimoUnidades: z.number().int().min(0).nullable().optional(),
  activo: z.boolean().optional(),
})

const cuerpoPresentacion = z.object({
  nombre: z.string().min(1, 'El nombre de la presentación es obligatorio').max(40),
  factorUnidades: z.number().int('El factor debe ser entero').positive('El factor debe ser mayor que cero').max(10000),
  precioManual: z.number().positive('El precio manual debe ser mayor que cero').nullable().optional(),
  activo: z.boolean().optional(),
  orden: z.number().int().optional(),
})

const cuerpoTramo = z.object({
  cantidadMinimaUnidades: z.number().int('La cantidad mínima debe ser entera').positive().max(1_000_000),
  multiplicadorPrecio: z.number().positive('El multiplicador debe ser mayor que cero').max(10),
  activo: z.boolean().optional(),
})

/** GET /products?q=…&incluirInactivos=true — buscar por nombre, SKU o código. */
productsRouter.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined
    const incluirInactivos =
      req.query.incluirInactivos === 'true' && req.usuario?.rol === 'ADMIN'
    res.json(await buscarProductos(q, incluirInactivos))
  } catch (err) {
    next(err)
  }
})

/** GET /products/barcode/:code — usado por el escáner del teléfono. */
productsRouter.get('/barcode/:code', async (req, res, next) => {
  try {
    const producto = await porCodigoBarras(req.params.code)
    if (!producto) {
      throw new ApiError(404, `No hay ningún producto activo con el código ${req.params.code}`)
    }
    res.json(producto)
  } catch (err) {
    next(err)
  }
})

/** GET /products/:id — detalle completo (con inactivos, para editar). */
productsRouter.get('/:id', async (req, res, next) => {
  try {
    const soloActivos = req.usuario?.rol !== 'ADMIN'
    const producto = await detalleProducto(req.params.id, soloActivos)
    if (!producto) throw new ApiError(404, 'Producto no encontrado')
    res.json(producto)
  } catch (err) {
    next(err)
  }
})

/** POST /products — crear (solo admin). */
productsRouter.post(
  '/',
  requireRole('ADMIN'),
  validate(cuerpoProducto),
  async (req, res, next) => {
    try {
      res.status(201).json(await crearProducto(req.body))
    } catch (err) {
      next(err)
    }
  },
)

/** PUT /products/:id — actualizar campos y desactivar (solo admin). */
productsRouter.put(
  '/:id',
  requireRole('ADMIN'),
  validate(cuerpoProducto.partial()),
  async (req, res, next) => {
    try {
      const actualizado = await prisma.product.update({
        where: { id: req.params.id },
        data: {
          ...(req.body.sku !== undefined ? { sku: req.body.sku } : {}),
          ...(req.body.nombre !== undefined ? { nombre: req.body.nombre } : {}),
          ...(req.body.codigoBarras !== undefined ? { codigoBarras: req.body.codigoBarras || null } : {}),
          ...(req.body.unidadBase !== undefined ? { unidadBase: req.body.unidadBase } : {}),
          ...(req.body.precioBaseUnidad !== undefined
            ? { precioBaseUnidad: req.body.precioBaseUnidad }
            : {}),
          ...(req.body.stockMinimoUnidades !== undefined
            ? { stockMinimoUnidades: req.body.stockMinimoUnidades }
            : {}),
          ...(req.body.activo !== undefined ? { activo: req.body.activo } : {}),
        },
        include: { presentations: true, priceTiers: true },
      })
      res.json(productoJSON(actualizado, { soloActivos: false }))
    } catch (err) {
      next(err)
    }
  },
)

// ——— Presentaciones ———

/** GET /products/:id/presentations */
productsRouter.get('/:id/presentations', async (req, res, next) => {
  try {
    const producto = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: { presentations: true },
    })
    if (!producto) throw new ApiError(404, 'Producto no encontrado')
    res.json(producto.presentations.sort((a, b) => a.orden - b.orden).map(presentacionJSON))
  } catch (err) {
    next(err)
  }
})

/** POST /products/:id/presentations — crear presentación (solo admin). */
productsRouter.post(
  '/:id/presentations',
  requireRole('ADMIN'),
  validate(cuerpoPresentacion),
  async (req, res, next) => {
    try {
      const producto = await prisma.product.findUnique({ where: { id: req.params.id } })
      if (!producto) throw new ApiError(404, 'Producto no encontrado')
      const creada = await prisma.presentation.create({
        data: { ...req.body, productId: req.params.id, orden: req.body.orden ?? 99 },
      })
      res.status(201).json(presentacionJSON(creada))
    } catch (err) {
      next(err)
    }
  },
)

/** PUT /products/:id/presentations/:pid — editar (solo admin). */
productsRouter.put(
  '/:id/presentations/:pid',
  requireRole('ADMIN'),
  validate(cuerpoPresentacion.partial()),
  async (req, res, next) => {
    try {
      await presentacionDelProducto(req.params.id, req.params.pid)
      const actualizada = await prisma.presentation.update({
        where: { id: req.params.pid },
        data: {
          ...(req.body.nombre !== undefined ? { nombre: req.body.nombre } : {}),
          ...(req.body.factorUnidades !== undefined ? { factorUnidades: req.body.factorUnidades } : {}),
          ...(req.body.precioManual !== undefined
            ? { precioManual: req.body.precioManual ?? null }
            : {}),
          ...(req.body.activo !== undefined ? { activo: req.body.activo } : {}),
          ...(req.body.orden !== undefined ? { orden: req.body.orden } : {}),
        },
      })
      res.json(presentacionJSON(actualizada))
    } catch (err) {
      next(err)
    }
  },
)

/** DELETE /products/:id/presentations/:pid — eliminar (solo admin).
 *  El ticket histórico no se rompe: SaleItem guarda snapshots. */
productsRouter.delete('/:id/presentations/:pid', requireRole('ADMIN'), async (req, res, next) => {
  try {
    await presentacionDelProducto(req.params.id, req.params.pid)
    await prisma.presentation.delete({ where: { id: req.params.pid } })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// ——— Tramos de precio ———

/** GET /products/:id/price-tiers */
productsRouter.get('/:id/price-tiers', async (req, res, next) => {
  try {
    const producto = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: { priceTiers: true },
    })
    if (!producto) throw new ApiError(404, 'Producto no encontrado')
    res.json(
      producto.priceTiers
        .sort((a, b) => a.cantidadMinimaUnidades - b.cantidadMinimaUnidades)
        .map(tramoJSON),
    )
  } catch (err) {
    next(err)
  }
})

/** POST /products/:id/price-tiers — crear tramo (solo admin). */
productsRouter.post(
  '/:id/price-tiers',
  requireRole('ADMIN'),
  validate(cuerpoTramo),
  async (req, res, next) => {
    try {
      const producto = await prisma.product.findUnique({ where: { id: req.params.id } })
      if (!producto) throw new ApiError(404, 'Producto no encontrado')
      const creado = await prisma.priceTier.create({ data: { ...req.body, productId: req.params.id } })
      res.status(201).json(tramoJSON(creado))
    } catch (err) {
      next(err)
    }
  },
)

/** PUT /products/:id/price-tiers/:tid — editar tramo (solo admin). */
productsRouter.put(
  '/:id/price-tiers/:tid',
  requireRole('ADMIN'),
  validate(cuerpoTramo.partial()),
  async (req, res, next) => {
    try {
      await tramoDelProducto(req.params.id, req.params.tid)
      const actualizado = await prisma.priceTier.update({
        where: { id: req.params.tid },
        data: {
          ...(req.body.cantidadMinimaUnidades !== undefined
            ? { cantidadMinimaUnidades: req.body.cantidadMinimaUnidades }
            : {}),
          ...(req.body.multiplicadorPrecio !== undefined
            ? { multiplicadorPrecio: req.body.multiplicadorPrecio }
            : {}),
          ...(req.body.activo !== undefined ? { activo: req.body.activo } : {}),
        },
      })
      res.json(tramoJSON(actualizado))
    } catch (err) {
      next(err)
    }
  },
)

/** DELETE /products/:id/price-tiers/:tid — eliminar tramo (solo admin). */
productsRouter.delete('/:id/price-tiers/:tid', requireRole('ADMIN'), async (req, res, next) => {
  try {
    await tramoDelProducto(req.params.id, req.params.tid)
    await prisma.priceTier.delete({ where: { id: req.params.tid } })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})
