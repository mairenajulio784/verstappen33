/**
 * Tipos compartidos para la lógica de precios de MiNegocio POS.
 * El backend los usa como autoridad al registrar ventas; el frontend
 * para mostrar la vista previa del carrito con EXACTAMENTE el mismo cálculo.
 */

/** Métodos de pago aceptados en el MVP. */
export type MetodoPago = 'EFECTIVO' | 'TARJETA' | 'TRANSFERENCIA'

/** Tramo de descuento por volumen (por producto). */
export interface TramoPrecio {
  /** Cantidad mínima de UNIDADES base para alcanzar el tramo (ej. 6, 12, 24). */
  cantidadMinimaUnidades: number
  /** Multiplicador aplicado al precio unitario (ej. 0.95 = −5%). */
  multiplicadorPrecio: number
}

/** Presentación de venta de un producto (unidad, media docena, docena, caja…). */
export interface DatosPresentacion {
  id?: string
  nombre: string
  /** Cuántas unidades base contiene una presentación (Unidad = 1, Docena = 12…). */
  factorUnidades: number
  /** Precio manual opcional POR UNIDAD. Solo se usa si la configuración
   *  global `usarPrecioManual` está activada (ver README: prioridad de precios). */
  precioManual?: number | null
}

/** Parámetros para calcular una línea de venta. */
export interface ParametrosLinea {
  precioBaseUnidad: number
  cantidadPresentacion: number
  presentacion: DatosPresentacion
  /** Tramos activos del producto (se ignoran los inactivos). */
  tramos: TramoPrecio[]
  /** Configuración global: activar el uso de precios manuales por presentación. */
  usarPrecioManual: boolean
  /** Configuración global: decimales de redondeo (0 o 2). */
  redondeoDecimales: number
}

/** Resultado determinista del cálculo de una línea. */
export interface ResultadoLinea {
  unidadesTotales: number
  /** Precio por unidad base ya aplicado el tramo y el redondeo. */
  precioUnitarioAplicado: number
  subtotal: number
  /** Multiplicador aplicado (1 si no se alcanzó ningún tramo). */
  multiplicadorAplicado: number
  /** Tramo alcanzado, o null si ninguno aplicó. */
  tramoAplicado: TramoPrecio | null
  /** True si la base usada fue el precio manual de la presentación. */
  precioManualAplicado: boolean
  /** Base realmente usada para la línea (manual o del producto). */
  precioBaseEfectivo: number
}

/** Venta tal como se envía al backend (el cliente nunca envía precios). */
export interface ItemVentaEntrada {
  productId: string
  presentationId: string
  cantidadPresentacion: number
}

/** Configuración del negocio (fila única). */
export interface ConfiguracionNegocio {
  nombreNegocio: string
  direccion?: string | null
  telefono?: string | null
  moneda: string
  redondeoDecimales: number
  usarPrecioManual: boolean
  stockBajoUmbralDefault: number
}
