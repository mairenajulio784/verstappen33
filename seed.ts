/**
 * Seed de MiNegocio POS — idempotente (puedes correrlo varias veces).
 *
 * Crea:
 *  - Configuración del negocio (solo si no existe)
 *  - Usuarios demo: admin@minegocio.com / admin123 y vendedor@minegocio.com / vendedor123
 *    ⚠️ CAMBIA estas contraseñas antes de usar la app en producción (ver README).
 *  - 4 productos de ejemplo con presentaciones, tramos y stock inicial.
 *    Incluye el producto exacto de los criterios de aceptación del MVP.
 */
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import {
  PRESENTACIONES_POR_DEFECTO,
  TRAMOS_POR_DEFECTO,
} from '../src/modules/products/service'

const prisma = new PrismaClient()

/** Calcula el dígito verificador EAN-13 para un código de 12 dígitos. */
function conCheckEAN13(base12: string): string {
  const digitos = base12.split('').map(Number)
  let suma = 0
  for (let i = 0; i < 12; i++) {
    suma += digitos[i] * (i % 2 === 0 ? 1 : 3)
  }
  return `${base12}${(10 - (suma % 10)) % 10}`
}

const usuarios = [
  {
    nombre: 'Administrador',
    email: 'admin@minegocio.com',
    password: 'admin123',
    rol: 'ADMIN' as const,
  },
  {
    nombre: 'Vendedora Demo',
    email: 'vendedor@minegocio.com',
    password: 'vendedor123',
    rol: 'VENDEDOR' as const,
  },
]

const productos = [
  {
    sku: 'DEMO-001',
    nombre: 'Producto Demo (aceptación)',
    codigoBarras: '123456789',
    unidadBase: 'pieza',
    precioBaseUnidad: 10,
    stockMinimoUnidades: 10,
    stockInicial: 100,
    presentaciones: PRESENTACIONES_POR_DEFECTO,
    tramos: TRAMOS_POR_DEFECTO,
  },
  {
    sku: 'BEB-001',
    nombre: 'Coca-Cola 600 ml',
    codigoBarras: conCheckEAN13('200000000001'), // prefijo 2 = uso interno
    unidadBase: 'pieza',
    precioBaseUnidad: 18,
    stockMinimoUnidades: 12,
    stockInicial: 72,
    presentaciones: PRESENTACIONES_POR_DEFECTO,
    tramos: TRAMOS_POR_DEFECTO,
  },
  {
    sku: 'HUE-001',
    nombre: 'Huevo de gallina (unidad)',
    codigoBarras: conCheckEAN13('200000000002'),
    unidadBase: 'unidad',
    precioBaseUnidad: 3.5,
    stockMinimoUnidades: 30,
    stockInicial: 240,
    presentaciones: [
      { nombre: 'Unidad', factorUnidades: 1, orden: 1 },
      { nombre: 'Media docena', factorUnidades: 6, orden: 2 },
      { nombre: 'Docena', factorUnidades: 12, orden: 3 },
      { nombre: 'Caja 30', factorUnidades: 30, orden: 4 },
    ],
    tramos: TRAMOS_POR_DEFECTO,
  },
  {
    sku: 'ARR-001',
    nombre: 'Arroz rojo 1 lb',
    codigoBarras: conCheckEAN13('200000000003'),
    unidadBase: 'libra',
    precioBaseUnidad: 14,
    stockMinimoUnidades: null, // usa el umbral global (10)
    stockInicial: 8, // ¡intencionalmente bajo para demostrar la alerta!
    presentaciones: [
      { nombre: 'Unidad', factorUnidades: 1, orden: 1 },
      { nombre: 'Docena', factorUnidades: 12, orden: 2 },
      { nombre: 'Caja 25', factorUnidades: 25, orden: 3 },
    ],
    tramos: [
      { cantidadMinimaUnidades: 1, multiplicadorPrecio: 1.0 },
      { cantidadMinimaUnidades: 12, multiplicadorPrecio: 0.95 },
      { cantidadMinimaUnidades: 25, multiplicadorPrecio: 0.9 },
    ],
  },
]

async function main() {
  console.log('🌱 Sembrando MiNegocio POS…')

  // 1. Configuración (solo si no existe, para no pisar cambios del usuario)
  await prisma.configuracion.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      nombreNegocio: 'MiNegocio',
      direccion: 'Managua, Nicaragua',
      telefono: '+505 0000 0000',
      moneda: 'NIO',
      redondeoDecimales: 2,
      usarPrecioManual: false,
      stockBajoUmbralDefault: 10,
    },
  })
  console.log('   ✔ Configuración del negocio')

  // 2. Usuarios (la contraseña demo se restablece en cada seed)
  for (const u of usuarios) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { nombre: u.nombre, rol: u.rol, activo: true, passwordHash: await bcrypt.hash(u.password, 10) },
      create: { nombre: u.nombre, email: u.email, rol: u.rol, passwordHash: await bcrypt.hash(u.password, 10) },
    })
  }
  console.log('   ✔ Usuarios: admin@minegocio.com / vendedor@minegocio.com')

  // 3. Productos con presentaciones, tramos y stock inicial
  for (const p of productos) {
    const existente = await prisma.product.findUnique({ where: { sku: p.sku } })
    if (existente) {
      console.log(`   ↷ ${p.sku} ya existe, se omite`)
      continue
    }
    const creado = await prisma.product.create({
      data: {
        sku: p.sku,
        nombre: p.nombre,
        codigoBarras: p.codigoBarras,
        unidadBase: p.unidadBase,
        precioBaseUnidad: p.precioBaseUnidad,
        stockMinimoUnidades: p.stockMinimoUnidades,
        presentations: { create: p.presentaciones },
        priceTiers: { create: p.tramos },
      },
    })
    await prisma.inventoryMovement.create({
      data: {
        productId: creado.id,
        tipo: 'COMPRA',
        cantidadUnidades: p.stockInicial,
        referencia: 'Stock inicial (seed)',
      },
    })
    console.log(`   ✔ ${p.sku} — ${p.nombre} (stock inicial ${p.stockInicial})`)
  }

  console.log('🌱 Seed completado.')
}

main()
  .catch((e) => {
    console.error('❌ Error en el seed:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
