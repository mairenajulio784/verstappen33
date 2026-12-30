/**
 * LÓGICA DE PRECIOS DE MiNEGOCIO POS — función pura y determinista.
 *
 * Reglas (ver README § "Lógica de precios"):
 *
 *  1. unidades_totales = cantidad_presentacion × factor_unidades   (por LÍNEA)
 *  2. Base de la línea:
 *       a) Si la configuración global `usarPrecioManual` está activada Y la
 *          presentación tiene `precioManual`, la base es ESE precio por unidad
 *          (reemplaza al precio base del producto) y los tramos SIGUEN
 *          aplicándose sobre él.  ← decisión del usuario (opción B)
 *       b) En cualquier otro caso, la base es `precioBaseUnidad` del producto.
 *  3. Tramo (modo volumen): se toma el tramo ACTIVO con la mayor
 *     `cantidadMinimaUnidades` que sea ≤ `unidades_totales` de ESA línea
 *     (no se acumula entre líneas ni entre productos). El multiplicador del
 *     tramo se aplica a TODAS las unidades de la línea. Si ningún tramo
 *     aplica, el multiplicador es 1.00.
 *  4. precio_unitario_aplicado = redondear(base × multiplicador)
 *     subtotal                = redondear(unidades_totales × precio_unitario)
 *     (redondeo "half-up" — mitad hacia arriba — con corrección de error binario)
 */

import type { ParametrosLinea, ResultadoLinea, TramoPrecio } from './types'

/** Error de dominio para entradas inválidas (se mapea a HTTP 400 en el backend). */
export class ErrorPrecio extends Error {
  constructor(mensaje: string) {
    super(mensaje)
    this.name = 'ErrorPrecio'
  }
}

/**
 * Redondeo determinista "mitad hacia arriba" (half-up).
 * Corrige el error binario de coma flotante (ej. 8.075 * 100 = 807.4999…)
 * sumando un épsilon de 1e-9 sobre el valor escalado. Es seguro para dinero
 * porque los productos exactos de precios (≤2 decimales) y multiplicadores
 * (≤4 decimales) escalados nunca caen a menos de 1e-9 del punto medio.
 */
export function redondear(valor: number, decimales: number): number {
  if (!Number.isFinite(valor)) throw new ErrorPrecio('Valor no finito al redondear')
  if (!Number.isInteger(decimales) || decimales < 0 || decimales > 6) {
    throw new ErrorPrecio('decimales debe ser entero entre 0 y 6')
  }
  const escala = 10 ** decimales
  const escalado = valor * escala
  const abs = Math.abs(escalado)
  // |escalado| + épsilon evita que 807.4999999999 (por error binario) baje a 807
  const redondeadoAbs = Math.round(abs + 1e-9)
  return (Math.sign(escalado) * redondeadoAbs) / escala
}

/** Valida y normaliza los tramos activos. Lanza ErrorPrecio si hay datos inválidos. */
export function tramosValidos(tramos: TramoPrecio[]): TramoPrecio[] {
  return tramos.filter((t) => {
    if (!Number.isFinite(t.cantidadMinimaUnidades) || t.cantidadMinimaUnidades <= 0) {
      throw new ErrorPrecio('cantidadMinimaUnidades debe ser un número positivo')
    }
    if (!Number.isFinite(t.multiplicadorPrecio) || t.multiplicadorPrecio <= 0) {
      throw new ErrorPrecio('multiplicadorPrecio debe ser un número positivo')
    }
    return true
  })
}

/**
 * Selecciona el tramo alcanzado para una cantidad de unidades:
 * el de mayor umbral que sea ≤ unidades. Devuelve null si ninguno aplica.
 */
export function seleccionarTramo(unidades: number, tramos: TramoPrecio[]): TramoPrecio | null {
  let mejor: TramoPrecio | null = null
  for (const tramo of tramosValidos(tramos)) {
    if (unidades >= tramo.cantidadMinimaUnidades) {
      if (mejor === null || tramo.cantidadMinimaUnidades > mejor.cantidadMinimaUnidades) {
        mejor = tramo
      }
    }
  }
  return mejor
}

/** ¿La línea usará el precio manual de la presentación? */
export function usaPrecioManual(params: ParametrosLinea): boolean {
  const manual = params.presentacion.precioManual
  return (
    params.usarPrecioManual === true &&
    manual !== null &&
    manual !== undefined &&
    Number.isFinite(manual) &&
    manual > 0
  )
}

/**
 * Cálculo de precio de una línea de venta. Determinista y puro:
 * misma entrada → misma salida, en backend y frontend.
 */
export function calcularPrecioLinea(params: ParametrosLinea): ResultadoLinea {
  const {
    precioBaseUnidad,
    cantidadPresentacion,
    presentacion,
    tramos,
    redondeoDecimales,
  } = params

  // ——— Validaciones defensivas (el backend también valida con zod antes) ———
  if (!Number.isFinite(precioBaseUnidad) || precioBaseUnidad <= 0) {
    throw new ErrorPrecio('precioBaseUnidad debe ser un número positivo')
  }
  if (!Number.isInteger(cantidadPresentacion) || cantidadPresentacion <= 0) {
    throw new ErrorPrecio('cantidadPresentacion debe ser un entero positivo')
  }
  if (!Number.isInteger(presentacion.factorUnidades) || presentacion.factorUnidades <= 0) {
    throw new ErrorPrecio('factorUnidades debe ser un entero positivo')
  }
  if (!Number.isInteger(redondeoDecimales) || redondeoDecimales < 0) {
    throw new ErrorPrecio('redondeoDecimales debe ser un entero ≥ 0')
  }

  // ——— 1. Unidades totales de la línea ———
  const unidadesTotales = cantidadPresentacion * presentacion.factorUnidades

  // ——— 2. Base: precio manual (por unidad) o precio base del producto ———
  const conManual = usaPrecioManual(params)
  const precioBaseEfectivo = conManual ? (presentacion.precioManual as number) : precioBaseUnidad

  // ——— 3. Tramo alcanzado (modo volumen, por línea) ———
  const tramoAplicado = seleccionarTramo(unidadesTotales, tramos)
  const multiplicadorAplicado = tramoAplicado ? tramoAplicado.multiplicadorPrecio : 1

  // ——— 4. Precio unitario y subtotal, con redondeo configurado ———
  const precioUnitarioAplicado = redondear(precioBaseEfectivo * multiplicadorAplicado, redondeoDecimales)
  const subtotal = redondear(unidadesTotales * precioUnitarioAplicado, redondeoDecimales)

  return {
    unidadesTotales,
    precioUnitarioAplicado,
    subtotal,
    multiplicadorAplicado,
    tramoAplicado,
    precioManualAplicado: conManual,
    precioBaseEfectivo,
  }
}
