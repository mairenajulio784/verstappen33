import 'dotenv/config'
import { z } from 'zod'

/**
 * Validación estricta de variables de entorno: si falta algo, el proceso
 * explica qué falta y se detiene. Nada de secretos hardcodeados.
 */
const esquema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL es obligatoria (ver .env.example)')
    .refine((v) => v.startsWith('postgresql://') || v.startsWith('postgres://'), {
      message: 'DATABASE_URL debe ser una cadena postgresql://…',
    }),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET debe tener al menos 16 caracteres. Genera uno con: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  PORT: z.coerce.number().int().positive().default(3000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
})

const parseo = esquema.safeParse(process.env)
if (!parseo.success) {
  console.error('❌ Variables de entorno inválidas o faltantes:')
  for (const problema of parseo.error.issues) {
    console.error(`   • ${problema.path.join('.')}: ${problema.message}`)
  }
  process.exit(1)
}

export const env = {
  ...parseo.data,
  corsOrigins: parseo.data.CORS_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
}
