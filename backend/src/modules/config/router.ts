import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { obtenerConfig } from '../../lib/config'
import { requireAuth, requireRole } from '../../middleware/auth'
import { validate } from '../../middleware/validate'

export const configRouter = Router()

function configJSON(c: Awaited<ReturnType<typeof obtenerConfig>>) {
  return {
    nombreNegocio: c.nombreNegocio,
    direccion: c.direccion,
    telefono: c.telefono,
    moneda: c.moneda,
    redondeoDecimales: c.redondeoDecimales,
    usarPrecioManual: c.usarPrecioManual,
    stockBajoUmbralDefault: c.stockBajoUmbralDefault,
  }
}

/** GET /config → configuración del negocio (cualquier usuario autenticado). */
configRouter.get('/', requireAuth, async (_req, res) => {
  const config = await obtenerConfig()
  res.json(configJSON(config))
})

const cuerpoConfig = z.object({
  nombreNegocio: z.string().min(1, 'El nombre del negocio es obligatorio').max(120),
  direccion: z.string().max(200).nullable().optional(),
  telefono: z.string().max(40).nullable().optional(),
  moneda: z
    .string()
    .length(3, 'La moneda es un código ISO de 3 letras (NIO, USD, MXN…)')
    .regex(/^[A-Za-z]{3}$/, 'La moneda es un código ISO de 3 letras')
    .transform((v) => v.toUpperCase()),
  redondeoDecimales: z.union([z.literal(0), z.literal(2)], {
    errorMap: () => ({ message: 'El redondeo solo admite 0 o 2 decimales' }),
  }),
  usarPrecioManual: z.boolean(),
  stockBajoUmbralDefault: z.number().int().min(0).max(1_000_000),
})

/** PUT /config → actualizar configuración (solo admin). */
configRouter.put(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  validate(cuerpoConfig),
  async (req, res) => {
    const config = await prisma.configuracion.update({ where: { id: 1 }, data: req.body })
    res.json(configJSON(config))
  },
)
