import { beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { app, autenticado, limpiarYFixtures, type Fixtures } from './helpers'

let f: Fixtures
let adminAuth: string
let vendedorAuth: string

beforeEach(async () => {
  f = await limpiarYFixtures()
  adminAuth = await autenticado(f.admin.email, f.admin.password)
  vendedorAuth = await autenticado(f.vendedor.email, f.vendedor.password)
})

describe('POST /auth/login', () => {
  it('autentica con credenciales correctas y devuelve token + usuario', async () => {
    const res = await request(app).post('/auth/login').send({
      email: 'admin@test.local',
      password: 'admin123',
    })
    expect(res.status).toBe(200)
    expect(res.body.token).toBeTruthy()
    expect(res.body.user).toMatchObject({ email: 'admin@test.local', rol: 'ADMIN' })
  })

  it('rechaza contraseña incorrecta con mensaje genérico', async () => {
    const res = await request(app).post('/auth/login').send({
      email: 'admin@test.local',
      password: 'incorrecta',
    })
    expect(res.status).toBe(401)
    expect(res.body.error).toMatch(/email o contraseña/i)
  })

  it('rechaza email malformado → 400', async () => {
    const res = await request(app).post('/auth/login').send({ email: 'no-es-email', password: 'x' })
    expect(res.status).toBe(400)
  })
})

describe('GET /auth/me', () => {
  it('devuelve el usuario del token', async () => {
    const res = await request(app).get('/auth/me').set('Authorization', adminAuth)
    expect(res.status).toBe(200)
    expect(res.body.user.rol).toBe('ADMIN')
  })

  it('sin token → 401', async () => {
    const res = await request(app).get('/auth/me')
    expect(res.status).toBe(401)
  })
})

describe('GET /products/barcode/:code — flujo del escáner', () => {
  it('encuentra el producto por código de barras con presentaciones y tramos activos', async () => {
    const res = await request(app).get('/products/barcode/123456789').set('Authorization', vendedorAuth)
    expect(res.status).toBe(200)
    expect(res.body.nombre).toBe('Producto Demo')
    expect(res.body.precioBaseUnidad).toBe(10)
    expect(res.body.presentaciones).toHaveLength(4)
    expect(res.body.tramos).toHaveLength(4)
    expect(res.body.stock).toBe(100)
  })

  it('código no registrado → 404 con mensaje claro (criterio 7 del MVP)', async () => {
    const res = await request(app).get('/products/barcode/0000000000000').set('Authorization', vendedorAuth)
    expect(res.status).toBe(404)
    expect(res.body.error).toMatch(/no hay ningún producto/i)
  })
})

describe('GET /products — búsqueda', () => {
  it('busca por nombre (insensible a mayúsculas)', async () => {
    const res = await request(app).get('/products?q=DEMO').set('Authorization', adminAuth)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].sku).toBe('DEMO-001')
  })

  it('busca por SKU y por código de barras exacto', async () => {
    expect((await request(app).get('/products?q=demo-001').set('Authorization', adminAuth)).body).toHaveLength(1)
    expect((await request(app).get('/products?q=123456789').set('Authorization', adminAuth)).body).toHaveLength(1)
  })
})

describe('POST /products (admin)', () => {
  const nuevo = {
    sku: 'NUEVO-001',
    nombre: 'Producto Nuevo',
    codigoBarras: '987654321',
    precioBaseUnidad: 25,
  }

  it('crea el producto con presentaciones y tramos POR DEFECTO', async () => {
    const res = await request(app).post('/products').set('Authorization', adminAuth).send(nuevo)
    expect(res.status).toBe(201)
    expect(res.body.presentaciones.map((p: { nombre: string }) => p.nombre)).toEqual([
      'Unidad',
      'Media docena',
      'Docena',
      'Caja',
    ])
    expect(res.body.presentaciones.find((p: { nombre: string }) => p.nombre === 'Caja').factorUnidades).toBe(24)
    expect(res.body.tramos.map((t: { cantidadMinimaUnidades: number }) => t.cantidadMinimaUnidades)).toEqual([
      1, 6, 12, 24,
    ])
  })

  it('el vendedor NO puede crear productos → 403', async () => {
    const res = await request(app).post('/products').set('Authorization', vendedorAuth).send(nuevo)
    expect(res.status).toBe(403)
  })

  it('SKU duplicado → 409', async () => {
    await request(app).post('/products').set('Authorization', adminAuth).send(nuevo)
    const res = await request(app).post('/products').set('Authorization', adminAuth).send(nuevo)
    expect(res.status).toBe(409)
  })

  it('precio inválido → 400', async () => {
    const res = await request(app)
      .post('/products')
      .set('Authorization', adminAuth)
      .send({ ...nuevo, sku: 'NUEVO-2', precioBaseUnidad: -5 })
    expect(res.status).toBe(400)
  })
})

describe('PUT /products/:id (admin)', () => {
  it('actualiza precio y desactiva el producto', async () => {
    const res1 = await request(app)
      .put(`/products/${f.producto.id}`)
      .set('Authorization', adminAuth)
      .send({ precioBaseUnidad: 12.5 })
    expect(res1.status).toBe(200)
    expect(res1.body.precioBaseUnidad).toBe(12.5)

    const res2 = await request(app)
      .put(`/products/${f.producto.id}`)
      .set('Authorization', adminAuth)
      .send({ activo: false })
    expect(res2.body.activo).toBe(false)

    // Desactivado: el escáner ya no lo encuentra
    const res3 = await request(app).get('/products/barcode/123456789').set('Authorization', adminAuth)
    expect(res3.status).toBe(404)
  })
})

describe('Presentaciones y tramos', () => {
  it('crea, edita y elimina presentaciones', async () => {
    const creada = await request(app)
      .post(`/products/${f.producto.id}/presentations`)
      .set('Authorization', adminAuth)
      .send({ nombre: 'Caja 36', factorUnidades: 36 })
    expect(creada.status).toBe(201)
    expect(creada.body.factorUnidades).toBe(36)

    const editada = await request(app)
      .put(`/products/${f.producto.id}/presentations/${creada.body.id}`)
      .set('Authorization', adminAuth)
      .send({ factorUnidades: 48, precioManual: 8 })
    expect(editada.body.factorUnidades).toBe(48)
    expect(editada.body.precioManual).toBe(8)

    const borrada = await request(app)
      .delete(`/products/${f.producto.id}/presentations/${creada.body.id}`)
      .set('Authorization', adminAuth)
    expect(borrada.body.ok).toBe(true)

    const lista = await request(app)
      .get(`/products/${f.producto.id}/presentations`)
      .set('Authorization', adminAuth)
    expect(lista.body.find((p: { nombre: string }) => p.nombre === 'Caja 36')).toBeUndefined()
  })

  it('crea y edita tramos de precio', async () => {
    const creado = await request(app)
      .post(`/products/${f.producto.id}/price-tiers`)
      .set('Authorization', adminAuth)
      .send({ cantidadMinimaUnidades: 48, multiplicadorPrecio: 0.8 })
    expect(creado.status).toBe(201)

    const editado = await request(app)
      .put(`/products/${f.producto.id}/price-tiers/${creado.body.id}`)
      .set('Authorization', adminAuth)
      .send({ activo: false })
    expect(editado.body.activo).toBe(false)

    // El admin ve TODOS los tramos (5, incluido el inactivo) en el detalle,
    // pero la vista de venta (barcode) solo muestra los 4 activos.
    const detalle = await request(app).get(`/products/${f.producto.id}`).set('Authorization', adminAuth)
    expect(detalle.body.tramos).toHaveLength(5)
    const vistaVenta = await request(app).get('/products/barcode/123456789').set('Authorization', adminAuth)
    expect(vistaVenta.body.tramos).toHaveLength(4)
  })

  it('el vendedor no puede editar presentaciones → 403', async () => {
    const res = await request(app)
      .post(`/products/${f.producto.id}/presentations`)
      .set('Authorization', vendedorAuth)
      .send({ nombre: 'X', factorUnidades: 1 })
    expect(res.status).toBe(403)
  })
})

describe('Inventario', () => {
  it('GET /inventory muestra stock y alerta de stock bajo', async () => {
    const res = await request(app).get('/inventory').set('Authorization', vendedorAuth)
    expect(res.status).toBe(200)
    const fila = res.body.find((i: { sku: string }) => i.sku === 'DEMO-001')
    expect(fila.stock).toBe(100)
    expect(fila.stockBajo).toBe(false)
  })

  it('POST /inventory/movements registra compra (+) y ajuste (±)', async () => {
    const compra = await request(app).post('/inventory/movements').set('Authorization', adminAuth).send({
      productId: f.producto.id,
      tipo: 'COMPRA',
      cantidadUnidades: 50,
      referencia: 'proveedor X',
    })
    expect(compra.status).toBe(201)
    expect(compra.body.stockResultante).toBe(150)

    const ajuste = await request(app).post('/inventory/movements').set('Authorization', adminAuth).send({
      productId: f.producto.id,
      tipo: 'AJUSTE',
      cantidadUnidades: -5,
      referencia: 'conteo físico',
    })
    expect(ajuste.body.stockResultante).toBe(145)

    const inventario = await request(app).get('/inventory').set('Authorization', adminAuth)
    expect(inventario.body.find((i: { sku: string }) => i.sku === 'DEMO-001').stock).toBe(145)
  })

  it('rechaza movimientos VENTA manuales → 409', async () => {
    const res = await request(app).post('/inventory/movements').set('Authorization', adminAuth).send({
      productId: f.producto.id,
      tipo: 'VENTA',
      cantidadUnidades: -3,
    })
    expect(res.status).toBe(409)
  })

  it('el vendedor no puede registrar movimientos → 403', async () => {
    const res = await request(app).post('/inventory/movements').set('Authorization', vendedorAuth).send({
      productId: f.producto.id,
      tipo: 'COMPRA',
      cantidadUnidades: 10,
    })
    expect(res.status).toBe(403)
  })

  it('GET /inventory/movements lista el historial', async () => {
    const res = await request(app)
      .get(`/inventory/movements?productId=${f.producto.id}`)
      .set('Authorization', adminAuth)
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0]).toMatchObject({ tipo: 'COMPRA', cantidadUnidades: 100 })
  })
})

describe('Configuración', () => {
  it('GET /config la devuelve para cualquier usuario autenticado', async () => {
    const res = await request(app).get('/config').set('Authorization', vendedorAuth)
    expect(res.status).toBe(200)
    expect(res.body.moneda).toBe('NIO')
    expect(res.body.usarPrecioManual).toBe(false)
  })

  it('PUT /config (admin) actualiza valores', async () => {
    const res = await request(app).put('/config').set('Authorization', adminAuth).send({
      nombreNegocio: 'Tienda Doña María',
      direccion: 'Del parque 2c al sur',
      telefono: '88887777',
      moneda: 'NIO',
      redondeoDecimales: 2,
      usarPrecioManual: true,
      stockBajoUmbralDefault: 15,
    })
    expect(res.status).toBe(200)
    expect(res.body.nombreNegocio).toBe('Tienda Doña María')
    expect(res.body.usarPrecioManual).toBe(true)
  })

  it('PUT /config con moneda inválida → 400; vendedor → 403', async () => {
    const mal = await request(app).put('/config').set('Authorization', adminAuth).send({
      nombreNegocio: 'X',
      moneda: 'CORDOBAS',
      redondeoDecimales: 2,
      usarPrecioManual: false,
      stockBajoUmbralDefault: 10,
    })
    expect(mal.status).toBe(400)

    const prohibido = await request(app).put('/config').set('Authorization', vendedorAuth).send({})
    expect(prohibido.status).toBe(403)
  })
})

describe('GET /health', () => {
  it('responde ok sin autenticación (para Render/Railway)', async () => {
    const res = await request(app).get('/health')
    expect(res.status).toBe(200)
    expect(res.body.ok).toBe(true)
  })
})
