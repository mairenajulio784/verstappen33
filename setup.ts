/**
 * Setup de vitest: corre ANTES de cada archivo de pruebas.
 * 1. Apunta DATABASE_URL/JWT_SECRET a una base de PRUEBAS (minegocio_test).
 * 2. Sincroniza el esquema con `prisma db push` (la crea si no existe el esquema;
 *    la BASE minegocio_test debe existir — ver README § Pruebas).
 */
import { execSync } from 'node:child_process'

process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://minegocio:minegocio@localhost:5432/minegocio_test?schema=public'
process.env.JWT_SECRET = 'secreto-solo-para-pruebas-automatizadas'
process.env.JWT_EXPIRES_IN = '1h'
process.env.PORT = '3999' // las pruebas no escuchan puertos (supertest en memoria)
process.env.CORS_ORIGIN = 'http://localhost:5173'

execSync('npx prisma db push --skip-generate', {
  stdio: 'pipe',
  env: { ...process.env },
})
