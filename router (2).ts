import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { requireAuth, firmarToken } from '../../middleware/auth'
import { validate } from '../../middleware/validate'
import { ApiError } from '../../middleware/error'

export const authRouter = Router()

const cuerpoLogin = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(1, 'La contraseña es obligatoria'),
})

/** POST /auth/login → { token, user } */
authRouter.post('/login', validate(cuerpoLogin), async (req, res, next) => {
  try {
    const { email, password } = req.body
    const usuario = await prisma.user.findUnique({ where: { email: email.toLowerCase() } })
    if (!usuario || !(await bcrypt.compare(password, usuario.passwordHash))) {
      // Mensaje genérico: no revelar si el email existe.
      throw new ApiError(401, 'Email o contraseña incorrectos')
    }
    if (!usuario.activo) throw new ApiError(403, 'Tu usuario está desactivado. Contacta al administrador.')

    const user = { id: usuario.id, nombre: usuario.nombre, email: usuario.email, rol: usuario.rol }
    res.json({ token: firmarToken(user), user })
  } catch (err) {
    next(err)
  }
})

/** GET /auth/me → datos del usuario en sesión */
authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const usuario = await prisma.user.findUnique({
      where: { id: req.usuario!.id },
      select: { id: true, nombre: true, email: true, rol: true, activo: true },
    })
    if (!usuario || !usuario.activo) throw new ApiError(401, 'Usuario no válido')
    res.json({ user: usuario })
  } catch (err) {
    next(err)
  }
})
