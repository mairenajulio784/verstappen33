import bcrypt from 'bcryptjs'
import request from 'supertest'
import { crearApp } from '../src/app'
import { prisma } from '../src/lib/prisma'
import {
  PRESENTACIONES_POR_DEFECTO,
  TRAMOS_POR_DEFECTO,
} from '../src/modules/products/service'

/** App Express SIN escuchar: supertest la ejecuta en memoria. */
export const app = crearApp()

export interface Fixtures {
  admin: { id: string; email: string; password: string }
  vendedor: { id: string; email: string; password: string }
  producto: {
    id: string
    sku: string
    nombre: string
    codigoBarras: string
    presentaciones: { Unidad: string; 'Media docena': string; Docena: string; Caja: string }
  }
}

/** Limpia TODAS las tablas y recrea los fixtures mínimos deterministas. */
export async function limpiarYFixtures(): Promise<Fixtures> {
  await prisma.inventoryMovement.deleteMany()
  await prisma.saleItem.deleteMany()
  await prisma.sale.deleteMany()
  await prisma.presentation.deleteMany()
  await prisma.priceTier.deleteMany()
  await prisma.product.deleteMany()
  await prisma.user.deleteMany()
  await prisma.counter.deleteMany()
  await prisma.configuracion.deleteMany()

  const admin = await prisma.user.create({
    data: {
      nombre: 'Admin Test',
      email: 'admin@test.local',
      passwordHash: await bcrypt.hash('admin123', 4),
      rol: 'ADMIN',
    },
  })
  const vendedor = await prisma.user.create({
    data: {
      nombre: 'Vendedor Test',
      email: 'vendedor@test.local',
      passwordHash: await bcrypt.hash('vendedor123', 4),
      rol: 'VENDEDOR',
    },
  })

  await prisma.configuracion.create({
    data: {
      id: 1,
      nombreNegocio: 'Tienda Test',
      moneda: 'NIO',
      redondeoDecimales: 2,
      usarPrecioManual: false,
      stockBajoUmbralDefault: 10,
    },
  })

  // Producto EXACTO de los criterios de aceptación del MVP
  const producto = await prisma.product.create({
    data: {
      sku: 'DEMO-001',
      nombre: 'Producto Demo',
      codigoBarras: '123456789',
      unidadBase: 'pieza',
      precioBaseUnidad: 10,
      presentations: { create: PRESENTACIONES_POR_DEFECTO },
      priceTiers: { create: TRAMOS_POR_DEFECTO },
    },
    include: { presentations: true },
  })
  await prisma.inventoryMovement.create({
    data: {
      productId: producto.id,
      tipo: 'COMPRA',
      cantidadUnidades: 100,
      referencia: 'stock inicial',
    },
  })

  const porNombre = new Map(producto.presentations.map((p) => [p.nombre, p.id]))
  return {
    admin: { id: admin.id, email: 'admin@test.local', password: 'admin123' },
    vendedor: { id: vendedor.id, email: 'vendedor@test.local', password: 'vendedor123' },
    producto: {
      id: producto.id,
      sku: producto.sku,
      nombre: producto.nombre,
      codigoBarras: producto.codigoBarras!,
      presentaciones: {
        Unidad: porNombre.get('Unidad')!,
        'Media docena': porNombre.get('Media docena')!,
        Docena: porNombre.get('Docena')!,
        Caja: porNombre.get('Caja')!,
      },
    },
  }
}

/** Inicia sesión y devuelve el header Authorization listo para usar. */
export async function autenticado(email: string, password: string): Promise<string> {
  const res = await request(app).post('/auth/login').send({ email, password })
  if (res.status !== 200) throw new Error(`No se pudo autenticar ${email}: ${res.status} ${JSON.stringify(res.body)}`)
  return `Bearer ${res.body.token}`
}

/** Stock actual del producto (suma de movimientos). */
export async function stock(productId: string): Promise<number> {
  const agregado = await prisma.inventoryMovement.aggregate({
    _sum: { cantidadUnidades: true },
    where: { productId },
  })
  return agregado._sum.cantidadUnidades ?? 0
}
