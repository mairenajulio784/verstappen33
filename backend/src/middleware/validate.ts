import type { NextFunction, Request, Response } from 'express'
import type { ZodTypeAny } from 'zod'
import { ApiError } from './error'

/**
 * Valida y SANITIZA el cuerpo o query de la petición con un esquema zod.
 * El resultado parseado (con tipos correctos y transformaciones aplicadas)
 * reemplaza req.body / req.query.
 */
export function validate(esquema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const parseo = esquema.safeParse(req.body)
    if (!parseo.success) {
      const detalles = parseo.error.issues.map((i) => ({
        campo: i.path.join('.') || '(raíz)',
        mensaje: i.message,
      }))
      return next(new ApiError(400, 'Datos inválidos', detalles))
    }
    req.body = parseo.data
    return next()
  }
}
