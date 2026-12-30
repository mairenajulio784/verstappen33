import { Configuracion, Prisma } from '@prisma/client'
import { prisma, type Tx } from './prisma'

/**
 * La configuración es una fila única (id = 1). Este helper la garantiza:
 * si no existe (BD recién migrada), la crea con valores por defecto.
 * Acepta un cliente de transacción para usarse dentro de crearVenta().
 */
export async function obtenerConfig(cliente: Tx | Prisma.TransactionClient = prisma): Promise<Configuracion> {
  const existente = await cliente.configuracion.findUnique({ where: { id: 1 } })
  if (existente) return existente
  return cliente.configuracion.create({
    data: { id: 1, nombreNegocio: 'MiNegocio', moneda: 'NIO', redondeoDecimales: 2 },
  })
}
