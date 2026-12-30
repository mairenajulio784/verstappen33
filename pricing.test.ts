import { describe, expect, it } from 'vitest'
import {
  ErrorPrecio,
  calcularPrecioLinea,
  redondear,
  seleccionarTramo,
} from '../src'
import type { ParametrosLinea, TramoPrecio } from '../src'

/**
 * Producto de aceptación: precio base 10.00, presentaciones 1/6/12/24,
 * tramos ≥1 ×1.00, ≥6 ×0.95, ≥12 ×0.90, ≥24 ×0.85.
 */
const TRAMOS_DEMO: TramoPrecio[] = [
  { cantidadMinimaUnidades: 1, multiplicadorPrecio: 1.0 },
  { cantidadMinimaUnidades: 6, multiplicadorPrecio: 0.95 },
  { cantidadMinimaUnidades: 12, multiplicadorPrecio: 0.9 },
  { cantidadMinimaUnidades: 24, multiplicadorPrecio: 0.85 },
]

function linea(overrides: Partial<ParametrosLinea> = {}): ParametrosLinea {
  return {
    precioBaseUnidad: 10,
    cantidadPresentacion: 1,
    presentacion: { nombre: 'Unidad', factorUnidades: 1 },
    tramos: TRAMOS_DEMO,
    usarPrecioManual: false,
    redondeoDecimales: 2,
    ...overrides,
  }
}

describe('redondear', () => {
  it('redondea a 2 decimales, mitad hacia arriba', () => {
    expect(redondear(8.075, 2)).toBe(8.08) // 9.50 × 0.85 produce este caso binario
    expect(redondear(2.675, 2)).toBe(2.68) // clásico error binario de coma flotante
    expect(redondear(1.005, 2)).toBe(1.01)
    expect(redondear(204.0, 2)).toBe(204)
  })

  it('redondea a 0 decimales (monedas sin centavos)', () => {
    expect(redondear(8.5, 0)).toBe(9)
    expect(redondear(8.49, 0)).toBe(8)
  })

  it('maneja negativos simétricamente', () => {
    expect(redondear(-8.075, 2)).toBe(-8.08)
  })
})

describe('seleccionarTramo (modo volumen, por línea)', () => {
  it('elige el mayor umbral alcanzado', () => {
    expect(seleccionarTramo(24, TRAMOS_DEMO)?.multiplicadorPrecio).toBe(0.85)
    expect(seleccionarTramo(23, TRAMOS_DEMO)?.multiplicadorPrecio).toBe(0.9)
    expect(seleccionarTramo(12, TRAMOS_DEMO)?.multiplicadorPrecio).toBe(0.9)
    expect(seleccionarTramo(11, TRAMOS_DEMO)?.multiplicadorPrecio).toBe(0.95)
    expect(seleccionarTramo(6, TRAMOS_DEMO)?.multiplicadorPrecio).toBe(0.95)
    expect(seleccionarTramo(5, TRAMOS_DEMO)?.multiplicadorPrecio).toBe(1.0)
    expect(seleccionarTramo(1, TRAMOS_DEMO)?.multiplicadorPrecio).toBe(1.0)
  })

  it('devuelve null si ningún tramo alcanza', () => {
    const tramosDesde6 = [TRAMOS_DEMO[1], TRAMOS_DEMO[2], TRAMOS_DEMO[3]]
    expect(seleccionarTramo(3, tramosDesde6)).toBeNull()
  })
})

describe('calcularPrecioLinea — caso de aceptación del MVP', () => {
  it('2 docenas de base $10 → 24 uds, tramo ≥24 (×0.85), $8.50/ud, subtotal $204.00', () => {
    const r = calcularPrecioLinea(
      linea({ cantidadPresentacion: 2, presentacion: { nombre: 'Docena', factorUnidades: 12 } }),
    )
    expect(r.unidadesTotales).toBe(24)
    expect(r.tramoAplicado?.cantidadMinimaUnidades).toBe(24)
    expect(r.multiplicadorAplicado).toBe(0.85)
    expect(r.precioUnitarioAplicado).toBe(8.5)
    expect(r.subtotal).toBe(204)
    expect(r.precioManualAplicado).toBe(false)
  })

  it('una caja de 24 unidades llega al mismo resultado que 2 docenas', () => {
    const r = calcularPrecioLinea(
      linea({ cantidadPresentacion: 1, presentacion: { nombre: 'Caja', factorUnidades: 24 } }),
    )
    expect(r.unidadesTotales).toBe(24)
    expect(r.precioUnitarioAplicado).toBe(8.5)
    expect(r.subtotal).toBe(204)
  })

  it('los tramos se evalúan POR LÍNEA: dos líneas de 1 docena NO alcanzan el tramo de 24', () => {
    const docena = calcularPrecioLinea(
      linea({ cantidadPresentacion: 1, presentacion: { nombre: 'Docena', factorUnidades: 12 } }),
    )
    expect(docena.unidadesTotales).toBe(12)
    expect(docena.multiplicadorAplicado).toBe(0.9)
    expect(docena.precioUnitarioAplicado).toBe(9)
    expect(docena.subtotal).toBe(108)
    // Dos líneas separadas de 1 docena: 108 + 108 = 216 ≠ 204 (el carrito suma líneas)
  })

  it('una media docena (6 uds) alcanza el tramo ≥6', () => {
    const r = calcularPrecioLinea(
      linea({ cantidadPresentacion: 1, presentacion: { nombre: 'Media docena', factorUnidades: 6 } }),
    )
    expect(r.multiplicadorAplicado).toBe(0.95)
    expect(r.precioUnitarioAplicado).toBe(9.5)
    expect(r.subtotal).toBe(57)
  })

  it('una caja configurable de 36 unidades usa el tramo ≥24', () => {
    const r = calcularPrecioLinea(
      linea({ cantidadPresentacion: 1, presentacion: { nombre: 'Caja', factorUnidades: 36 } }),
    )
    expect(r.unidadesTotales).toBe(36)
    expect(r.precioUnitarioAplicado).toBe(8.5)
    expect(r.subtotal).toBe(306)
  })
})

describe('calcularPrecioLinea — casos generales', () => {
  it('sin tramos configurados aplica multiplicador 1.00', () => {
    const r = calcularPrecioLinea(linea({ tramos: [], cantidadPresentacion: 3 }))
    expect(r.multiplicadorAplicado).toBe(1)
    expect(r.subtotal).toBe(30)
    expect(r.tramoAplicado).toBeNull()
  })

  it('aplica redondeo configurado (base 9.99, ×0.95 → 9.49; 6 uds → 56.94)', () => {
    const r = calcularPrecioLinea(
      linea({
        precioBaseUnidad: 9.99,
        cantidadPresentacion: 1,
        presentacion: { nombre: 'Media docena', factorUnidades: 6 },
      }),
    )
    expect(r.precioUnitarioAplicado).toBe(9.49)
    expect(r.subtotal).toBe(56.94)
  })

  it('redondeo a 0 decimales cuando la moneda no usa centavos', () => {
    const r = calcularPrecioLinea(
      linea({
        precioBaseUnidad: 10,
        cantidadPresentacion: 1,
        presentacion: { nombre: 'Media docena', factorUnidades: 6 },
        redondeoDecimales: 0,
      }),
    )
    expect(r.precioUnitarioAplicado).toBe(10) // 9.5 → 10 (half-up)
    expect(r.subtotal).toBe(60)
  })

  it('rechaza entradas inválidas', () => {
    expect(() => calcularPrecioLinea(linea({ cantidadPresentacion: 0 }))).toThrow(ErrorPrecio)
    expect(() => calcularPrecioLinea(linea({ cantidadPresentacion: -2 }))).toThrow(ErrorPrecio)
    expect(() =>
      calcularPrecioLinea(linea({ presentacion: { nombre: 'X', factorUnidades: 0 } })),
    ).toThrow(ErrorPrecio)
    expect(() => calcularPrecioLinea(linea({ precioBaseUnidad: -5 }))).toThrow(ErrorPrecio)
  })
})

describe('precio manual (por unidad, conserva tramos) — decisión del negocio', () => {
  it('con config activada, el precio manual reemplaza a la base y los tramos siguen aplicándose', () => {
    const r = calcularPrecioLinea(
      linea({
        cantidadPresentacion: 2,
        presentacion: { nombre: 'Docena', factorUnidades: 12, precioManual: 9.5 },
        usarPrecioManual: true,
      }),
    )
    // 9.50 × 0.85 = 8.075 → 8.08 ; 24 × 8.08 = 193.92
    expect(r.precioManualAplicado).toBe(true)
    expect(r.precioBaseEfectivo).toBe(9.5)
    expect(r.multiplicadorAplicado).toBe(0.85)
    expect(r.precioUnitarioAplicado).toBe(8.08)
    expect(r.subtotal).toBe(193.92)
  })

  it('si la configuración está desactivada, el precio manual se IGNORA', () => {
    const r = calcularPrecioLinea(
      linea({
        cantidadPresentacion: 2,
        presentacion: { nombre: 'Docena', factorUnidades: 12, precioManual: 9.5 },
        usarPrecioManual: false,
      }),
    )
    expect(r.precioManualAplicado).toBe(false)
    expect(r.precioBaseEfectivo).toBe(10)
    expect(r.precioUnitarioAplicado).toBe(8.5)
    expect(r.subtotal).toBe(204)
  })

  it('un precio manual de 0 o negativo se ignora aunque la config esté activa', () => {
    const r = calcularPrecioLinea(
      linea({
        cantidadPresentacion: 2,
        presentacion: { nombre: 'Docena', factorUnidades: 12, precioManual: 0 },
        usarPrecioManual: true,
      }),
    )
    expect(r.precioManualAplicado).toBe(false)
    expect(r.subtotal).toBe(204)
  })

  it('con precio manual y sin tramo alcanzado usa multiplicador 1.00', () => {
    const r = calcularPrecioLinea(
      linea({
        cantidadPresentacion: 2,
        presentacion: { nombre: 'Unidad', factorUnidades: 1, precioManual: 7 },
        usarPrecioManual: true,
      }),
    )
    expect(r.precioUnitarioAplicado).toBe(7)
    expect(r.subtotal).toBe(14)
  })
})
