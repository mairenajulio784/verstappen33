import type { Prisma } from '@prisma/client'

/**
 * Prisma devuelve Decimal para columnas DECIMAL. JSON.stringify los serializa
 * como texto ("204"). Estos helpers convierten a number ANTES de responder,
 * para que el frontend reciba números.
 */
export function num(valor: Prisma.Decimal | number | null | undefined): number | null {
  if (valor === null || valor === undefined) return null
  return Number(valor)
}

export function numObligatorio(valor: Prisma.Decimal | number): number {
  return Number(valor)
}
