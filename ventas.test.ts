import { beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { app, autenticado, limpiarYFixtures, stock, type Fixtures } from './helpers'
import { prisma } from '../src/lib/prisma'

let f: Fixtures
let adminAuth: string
let vendedorAuth: string

beforeEach(async () => {
  f = await limpiarYFixtures()
  adminAuth = await autenticado(f.admin.email, f.admin.password)
  vendedorAuth = await autenticado(f.vendedor.email, f.vendedor.password)
})

const ventaDocenas = (docenas: number, auth = adminAuth, extra: Record<string, unknown> = {}) =>
  request(app)
    .post('/sales')
    .set('Authorization', auth)
    .send({
      items: [
        {
          productId: f.producto.id,
          presentationId: f.producto.presentaciones.Docena,
          cantidadPresentacion: docenas,
        },
      ],
      metodoPago: 'EFECTIVO',
      ...extra,
    })

describe('POST /sales — criterios de aceptación del MVP', () => {
  it('2 docenas del producto base $10 → 24 uds, tramo ≥24 (×0.85), $8.50/ud, total $204.00', async () => {
    const res = await ventaDocenas(2)
    expect(res.status).toBe(201)
    expect(res.body.folio).toBe('V-000001')
    expect(res.body.total).toBe(204)
    expect(res.body.metodoPago).toBe('EFECTIVO')
    expect(res.body.items).toHaveLength(1)

    const item = res.body.items[0]
    expect(item.cantidadPresentacion).toBe(2)
    expect(item.nombrePresentacion).toBe('Docena')
    expect(item.factorUnidades).toBe(12)
    expect(item.unidadesTotales).toBe(24)
    expect(item.precioBaseUnidad).toBe(10)
    expect(item.multiplicadorAplicado).toBe(0.85)
    expect(item.tramoAplicadoCantidadMinima).toBe(24)
    expect(item.precioUnitarioAplicado).toBe(8.5)
    expect(item.subtotal).toBe(204)
    expect(item.precioManualAplicado).toBe(false)
  })

  it('descuenta 24 unidades del inventario base y registra el movimiento con folio', async () => {
    await ventaDocenas(2)
    expect(await stock(f.producto.id)).toBe(76)

    const movimientos = await prisma.inventoryMovement.findMany({
      where: { productId: f.producto.id, tipo: 'VENTA' },
    })
    expect(movimientos).toHaveLength(1)
    expect(movimientos[0].cantidadUnidades).toBe(-24)
    expect(movimientos[0].referencia).toBe('V-000001')
  })

  it('la venta queda consultable en el historial con su detalle', async () => {
    const venta = (await ventaDocenas(2)).body
    const lista = await request(app).get('/sales').set('Authorization', adminAuth)
    expect(lista.status).toBe(200)
    expect(lista.body).toHaveLength(1)
    expect(lista.body[0].folio).toBe('V-000001')
    expect(lista.body[0].total).toBe(204)

    const detalle = await request(app).get(`/sales/${venta.id}`).set('Authorization', adminAuth)
    expect(detalle.status).toBe(200)
    expect(detalle.body.items[0].nombreProducto).toBe('Producto Demo')
  })
})

describe('POST /sales — stock insuficiente (decisión: permitir solo con confirmación)', () => {
  it('rechaza la venta si el stock no alcanza y NO descuenta nada', async () => {
    // 9 docenas = 108 unidades > 100 disponibles
    const res = await ventaDocenas(9)
    expect(res.status).toBe(409)
    expect(res.body.error).toMatch(/stock insuficiente/i)
    expect(await stock(f.producto.id)).toBe(100) // intacto
  })

  it('permite la venta si se envía permitirStockNegativo: true (confirmación del vendedor)', async () => {
    const res = await ventaDocenas(9, adminAuth, { permitirStockNegativo: true })
    expect(res.status).toBe(201)
    expect(res.body.total).toBe(918) // 108 uds × 8.50
    expect(await stock(f.producto.id)).toBe(-8) // negativo visible como alerta
  })

  it('valida el stock ACUMULADO entre líneas del mismo producto', async () => {
    // 5 docenas (60 uds) + 5 docenas (60 uds) = 120 > 100
    const res = await request(app).post('/sales').set('Authorization', adminAuth).send({
      items: [
        { productId: f.producto.id, presentationId: f.producto.presentaciones.Docena, cantidadPresentacion: 5 },
        { productId: f.producto.id, presentationId: f.producto.presentaciones.Docena, cantidadPresentacion: 5 },
      ],
      metodoPago: 'EFECTIVO',
    })
    expect(res.status).toBe(409)
    expect(await stock(f.producto.id)).toBe(100)
  })
})

describe('POST /sales — reglas de tramos', () => {
  it('los tramos se aplican POR LÍNEA: dos líneas de 1 docena no alcanzan el tramo de 24', async () => {
    const res = await request(app).post('/sales').set('Authorization', adminAuth).send({
      items: [
        { productId: f.producto.id, presentationId: f.producto.presentaciones.Docena, cantidadPresentacion: 1 },
        { productId: f.producto.id, presentationId: f.producto.presentaciones.Docena, cantidadPresentacion: 1 },
      ],
      metodoPago: 'EFECTIVO',
    })
    expect(res.status).toBe(201)
    // Cada línea: 12 uds × (10 × 0.90) = 108 → 108 + 108 = 216 ≠ 204
    expect(res.body.total).toBe(216)
    expect(res.body.items[0].multiplicadorAplicado).toBe(0.9)
    expect(res.body.items[1].multiplicadorAplicado).toBe(0.9)
  })

  it('una caja de 24 (factor 24) equivale al tramo de 2 docenas', async () => {
    const res = await request(app).post('/sales').set('Authorization', adminAuth).send({
      items: [
        { productId: f.producto.id, presentationId: f.producto.presentaciones.Caja, cantidadPresentacion: 1 },
      ],
      metodoPago: 'TARJETA',
    })
    expect(res.body.total).toBe(204)
    expect(res.body.items[0].unidadesTotales).toBe(24)
  })
})

describe('POST /sales — precio manual por unidad (opción elegida: conserva tramos)', () => {
  it('con usarPrecioManual activado, el precio manual reemplaza la base y el tramo sigue aplicándose', async () => {
    await prisma.configuracion.update({ where: { id: 1 }, data: { usarPrecioManual: true } })
    await prisma.presentation.update({
      where: { id: f.producto.presentaciones.Docena },
      data: { precioManual: 9.5 },
    })
    const res = await ventaDocenas(2)
    expect(res.status).toBe(201)
    expect(res.body.items[0].precioManualAplicado).toBe(true)
    expect(res.body.items[0].precioUnitarioAplicado).toBe(8.08) // 9.50 × 0.85 = 8.075 → 8.08
    expect(res.body.total).toBe(193.92) // 24 × 8.08
  })

  it('con la opción desactivada, el precio manual se ignora', async () => {
    await prisma.presentation.update({
      where: { id: f.producto.presentaciones.Docena },
      data: { precioManual: 9.5 },
    })
    const res = await ventaDocenas(2)
    expect(res.body.items[0].precioManualAplicado).toBe(false)
    expect(res.body.total).toBe(204)
  })
})

describe('POST /sales — validación y seguridad', () => {
  it('sin token → 401', async () => {
    const res = await request(app).post('/sales').send({
      items: [{ productId: 'x', presentationId: 'y', cantidadPresentacion: 1 }],
      metodoPago: 'EFECTIVO',
    })
    expect(res.status).toBe(401)
  })

  it('método de pago inválido → 400', async () => {
    const res = await request(app)
      .post('/sales')
      .set('Authorization', adminAuth)
      .send({
        items: [{ productId: f.producto.id, presentationId: f.producto.presentaciones.Unidad, cantidadPresentacion: 1 }],
        metodoPago: 'BITCOIN',
      })
    expect(res.status).toBe(400)
  })

  it('venta sin líneas → 400', async () => {
    const res = await request(app).post('/sales').set('Authorization', adminAuth).send({
      items: [],
      metodoPago: 'EFECTIVO',
    })
    expect(res.status).toBe(400)
  })

  it('cantidad cero o negativa → 400', async () => {
    const res = await request(app).post('/sales').set('Authorization', adminAuth).send({
      items: [{ productId: f.producto.id, presentationId: f.producto.presentaciones.Unidad, cantidadPresentacion: 0 }],
      metodoPago: 'EFECTIVO',
    })
    expect(res.status).toBe(400)
  })

  it('producto inexistente → 404 y no se guarda nada', async () => {
    const res = await request(app).post('/sales').set('Authorization', adminAuth).send({
      items: [{ productId: 'no-existe', presentationId: 'x', cantidadPresentacion: 1 }],
      metodoPago: 'EFECTIVO',
    })
    expect(res.status).toBe(404)
    expect(await prisma.sale.count()).toBe(0)
  })

  it('el vendedor PUEDE registrar ventas', async () => {
    const res = await ventaDocenas(1, vendedorAuth)
    expect(res.status).toBe(201)
  })
})

describe('GET /sales — visibilidad por rol', () => {
  it('el vendedor solo ve SUS ventas', async () => {
    await ventaDocenas(2, adminAuth)
    await ventaDocenas(1, vendedorAuth)

    const comoAdmin = await request(app).get('/sales').set('Authorization', adminAuth)
    const comoVendedor = await request(app).get('/sales').set('Authorization', vendedorAuth)
    expect(comoAdmin.body).toHaveLength(2)
    expect(comoVendedor.body).toHaveLength(1)
    expect(comoVendedor.body[0].vendedor).toBe('Vendedor Test')
  })

  it('el vendedor no puede ver el detalle de una venta ajena', async () => {
    const venta = (await ventaDocenas(2, adminAuth)).body
    const res = await request(app).get(`/sales/${venta.id}`).set('Authorization', vendedorAuth)
    expect(res.status).toBe(403)
  })
})

describe('GET /reports/summary', () => {
  it('resume el día: total, número de ventas, método de pago, top productos (solo admin)', async () => {
    await ventaDocenas(2) // 204 EFECTIVO
    await request(app).post('/sales').set('Authorization', adminAuth).send({
      items: [{ productId: f.producto.id, presentationId: f.producto.presentaciones.Unidad, cantidadPresentacion: 3 }],
      metodoPago: 'TARJETA',
    }) // 3 × 10 = 30

    const res = await request(app).get('/reports/summary').set('Authorization', adminAuth)
    expect(res.status).toBe(200)
    expect(res.body.numeroVentas).toBe(2)
    expect(res.body.totalVentas).toBe(234)
    expect(res.body.porMetodoPago).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ metodo: 'EFECTIVO', total: 204, ventas: 1 }),
        expect.objectContaining({ metodo: 'TARJETA', total: 30, ventas: 1 }),
        expect.objectContaining({ metodo: 'TRANSFERENCIA', total: 0, ventas: 0 }),
      ]),
    )
    expect(res.body.topProductos[0]).toMatchObject({
      nombre: 'Producto Demo',
      unidades: 27,
      importe: 234,
    })
  })

  it('vendedor sin acceso a reportes → 403', async () => {
    const res = await request(app).get('/reports/summary').set('Authorization', vendedorAuth)
    expect(res.status).toBe(403)
  })
})
