import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import type { Rol } from '@prisma/client'
import { env } from '../env'
import { ApiError } from './error'
import type { UsuarioAutenticado } from '../types/express'

/** Firma el JWT de sesión. */
export function firmarToken(usuario: UsuarioAutenticado): string {
  return jwt.sign({ sub: usuario.id, rol: usuario.rol, nombre: usuario.nombre }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  })
}

/** Exige un JWT válido en el header Authorization: Bearer … */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const encabezado = req.headers.authorization
  if (!encabezado?.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Falta el token de sesión (Authorization: Bearer …)'))
  }
  try {
    const carga = jwt.verify(encabezado.slice(7), env.JWT_SECRET) as {
      sub: string
      rol: Rol
      nombre: string
    }
    req.usuario = { id: carga.sub, rol: carga.rol, nombre: carga.nombre }
    return next()
  } catch {
    return next(new ApiError(401, 'Token de sesión inválido o expirado. Inicia sesión de nuevo.'))
  }
}

/** Restringe la ruta a ciertos roles. Usar SIEMPRE después de requireAuth. */
export function requireRole(...roles: Rol[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.usuario) return next(new ApiError(401, 'No autenticado'))
    if (!roles.includes(req.usuario.rol)) {
      return next(new ApiError(403, 'No tienes permisos para esta acción'))
    }
    return next()
  }
}
