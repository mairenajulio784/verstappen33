import type { NextFunction, Request, Response } from 'express'
import { Prisma } from '@prisma/client'
import { ErrorPrecio } from '@minegocio/shared'

/** Error de la aplicación con código HTTP. */
export class ApiError extends Error {
  status: number
  detalles?: unknown

  constructor(status: number, mensaje: string, detalles?: unknown) {
    super(mensaje)
    this.status = status
    this.detalles = detalles
  }
}

/** Manejador central: nunca filtra trazas al cliente. */
export function manejadorErrores(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.message, detalles: err.detalles })
  }

  if (err instanceof ErrorPrecio) {
    return res.status(400).json({ error: err.message })
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res
        .status(409)
        .json({ error: 'Ya existe un registro con ese valor único (SKU, código de barras, email…)' })
    }
    if (err.code === 'P2025') {
      return res.status(404).json({ error: 'Registro no encontrado' })
    }
  }

  if (err instanceof SyntaxError && 'body' in (err as object)) {
    return res.status(400).json({ error: 'Cuerpo JSON malformado' })
  }

  console.error('💥 Error no controlado:', err)
  return res.status(500).json({ error: 'Error interno del servidor' })
}
