import type { Rol } from '@prisma/client'

export interface UsuarioAutenticado {
  id: string
  nombre: string
  /** El payload del JWT no incluye email; solo el login lo conoce. */
  email?: string
  rol: Rol
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      usuario?: UsuarioAutenticado
    }
  }
}

export {}
