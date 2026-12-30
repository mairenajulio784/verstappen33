import { Prisma, PrismaClient } from '@prisma/client'

/** Cliente Prisma único para toda la aplicación. */
export const prisma = new PrismaClient()

/** Cliente tipado para usar dentro de transacciones ($transaction). */
export type Tx = Prisma.TransactionClient
