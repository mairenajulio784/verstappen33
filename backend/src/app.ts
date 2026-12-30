import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { env } from './env'
import { manejadorErrores } from './middleware/error'
import { authRouter } from './modules/auth/router'
import { productsRouter } from './modules/products/router'
import { salesRouter } from './modules/sales/router'
import { inventoryRouter } from './modules/inventory/router'
import { reportsRouter } from './modules/reports/router'
import { configRouter } from './modules/config/router'

/** Ensambla la app Express sin escuchar (permite supertest). */
export function crearApp() {
  const app = express()

  app.use(helmet())
  app.use(
    cors({
      origin: env.corsOrigins,
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
    }),
  )
  app.use(express.json({ limit: '1mb' }))

  // Ruta raíz amigable: al abrir la URL de la API (ej. en Render) confirma que vive.
  app.get('/', (_req, res) =>
    res.json({ ok: true, servicio: 'minegocio-pos-api', mensaje: 'API de MiNegocio POS funcionando ✓' }),
  )

  app.get('/health', (_req, res) => res.json({ ok: true, servicio: 'minegocio-pos-api' }))

  app.use('/auth', authRouter)
  app.use('/products', productsRouter)
  app.use('/sales', salesRouter)
  app.use('/inventory', inventoryRouter)
  app.use('/reports', reportsRouter)
  app.use('/config', configRouter)

  app.use((_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }))
  app.use(manejadorErrores)
  return app
}
