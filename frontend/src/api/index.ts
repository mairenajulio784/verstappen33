/** Tipos y funciones tipadas por recurso (espejo de la API REST). */
import { api } from './client'

export type Rol = 'ADMIN' | 'VENDEDOR'
export type MetodoPago = 'EFECTIVO' | 'TARJETA' | 'TRANSFERENCIA'

export interface Usuario {
  id: string
  nombre: string
  email: string
  rol: Rol
}

export interface Presentacion {
  id: string
  nombre: string
  factorUnidades: number
  precioManual: number | null
  activo: boolean
  orden: number
}

export interface Tramo {
  id: string
  cantidadMinimaUnidades: number
  multiplicadorPrecio: number
  activo: boolean
}

export interface Producto {
  id: string
  sku: string
  nombre: string
  codigoBarras: string | null
  unidadBase: string
  precioBaseUnidad: number
  stockMinimoUnidades: number | null
  activo: boolean
  presentaciones: Presentacion[]
  tramos: Tramo[]
  stock?: number
}

export interface ItemVenta {
  id: string
  productId: string
  presentationId: string
  cantidadPresentacion: number
  unidadesTotales: number
  precioUnitarioAplicado: number
  subtotal: number
  nombreProducto: string
  nombrePresentacion: string
  factorUnidades: number
  precioBaseUnidad: number
  multiplicadorAplicado: number | null
  tramoAplicadoCantidadMinima: number | null
  precioManualAplicado: boolean
}

export interface Venta {
  id: string
  folio: string
  fecha: string
  total: number
  metodoPago: MetodoPago
  estado: string
  vendedor: string
  items: ItemVenta[]
}

export interface VentaResumen {
  id: string
  folio: string
  fecha: string
  total: number
  metodoPago: MetodoPago
  estado: string
  vendedor: string
  lineas: number
  unidades: number
}

export interface ConfiguracionNegocio {
  nombreNegocio: string
  direccion: string | null
  telefono: string | null
  moneda: string
  redondeoDecimales: number
  usarPrecioManual: boolean
  stockBajoUmbralDefault: number
}

export interface FilaInventario {
  productId: string
  sku: string
  nombre: string
  unidadBase: string
  activo: boolean
  stock: number
  stockMinimo: number
  stockBajo: boolean
}

export interface Movimiento {
  id: string
  fecha: string
  tipo: 'VENTA' | 'COMPRA' | 'AJUSTE'
  cantidadUnidades: number
  referencia: string | null
  producto: { sku: string; nombre: string }
  usuario: string | null
}

export interface Resumen {
  fecha: string
  totalVentas: number
  numeroVentas: number
  porMetodoPago: { metodo: MetodoPago; total: number; ventas: number }[]
  topProductos: { productId: string; nombre: string; unidades: number; importe: number }[]
  stockBajo: { productId: string; sku: string; nombre: string; stock: number; stockMinimo: number }[]
}

// ——— Auth ———
export const iniciarSesion = (email: string, password: string) =>
  api<{ token: string; user: Usuario }>('/auth/login', { metodo: 'POST', cuerpo: { email, password } })

export const miUsuario = () => api<{ user: Usuario }>('/auth/me')

// ——— Productos ———
export const listarProductos = (q?: string, incluirInactivos = false) =>
  api<Producto[]>(`/products?q=${encodeURIComponent(q ?? '')}&incluirInactivos=${incluirInactivos}`)

export const detalleProducto = (id: string) => api<Producto>(`/products/${id}`)

export const productoPorCodigo = (codigo: string) =>
  api<Producto>(`/products/barcode/${encodeURIComponent(codigo)}`)

export const crearProducto = (cuerpo: {
  sku: string
  nombre: string
  codigoBarras?: string | null
  unidadBase?: string
  precioBaseUnidad: number
  stockMinimoUnidades?: number | null
  activo?: boolean
}) => api<Producto>('/products', { metodo: 'POST', cuerpo })

export const actualizarProducto = (id: string, cuerpo: Partial<Parameters<typeof crearProducto>[0]>) =>
  api<Producto>(`/products/${id}`, { metodo: 'PUT', cuerpo })

export const guardarPresentacion = (productId: string, p: Partial<Presentacion> & { nombre: string; factorUnidades: number }) =>
  api<Presentacion>(`/products/${productId}/presentations`, { metodo: 'POST', cuerpo: p })

export const editarPresentacion = (productId: string, id: string, cuerpo: Partial<Presentacion>) =>
  api<Presentacion>(`/products/${productId}/presentations/${id}`, { metodo: 'PUT', cuerpo })

export const borrarPresentacion = (productId: string, id: string) =>
  api<{ ok: boolean }>(`/products/${productId}/presentations/${id}`, { metodo: 'DELETE' })

export const guardarTramo = (productId: string, t: { cantidadMinimaUnidades: number; multiplicadorPrecio: number }) =>
  api<Tramo>(`/products/${productId}/price-tiers`, { metodo: 'POST', cuerpo: t })

export const editarTramo = (productId: string, id: string, cuerpo: Partial<Tramo>) =>
  api<Tramo>(`/products/${productId}/price-tiers/${id}`, { metodo: 'PUT', cuerpo })

export const borrarTramo = (productId: string, id: string) =>
  api<{ ok: boolean }>(`/products/${productId}/price-tiers/${id}`, { metodo: 'DELETE' })

// ——— Ventas ———
export const registrarVenta = (cuerpo: {
  items: { productId: string; presentationId: string; cantidadPresentacion: number }[]
  metodoPago: MetodoPago
  permitirStockNegativo?: boolean
}) => api<Venta>('/sales', { metodo: 'POST', cuerpo })

export const listarVentas = (fecha?: string) =>
  api<VentaResumen[]>(`/sales${fecha ? `?fecha=${fecha}` : ''}`)

export const detalleVenta = (id: string) => api<Venta>(`/sales/${id}`)

// ——— Inventario ———
export const inventario = (incluirInactivos = false) =>
  api<FilaInventario[]>(`/inventory?incluirInactivos=${incluirInactivos}`)

export const movimientos = (productId?: string) =>
  api<Movimiento[]>(`/inventory/movements${productId ? `?productId=${productId}` : ''}`)

export const registrarMovimiento = (cuerpo: {
  productId: string
  tipo: 'COMPRA' | 'AJUSTE'
  cantidadUnidades: number
  referencia?: string | null
}) => api<{ id: string; stockResultante: number }>('/inventory/movements', { metodo: 'POST', cuerpo })

// ——— Reportes y configuración ———
export const resumenDelDia = (fecha?: string) =>
  api<Resumen>(`/reports/summary${fecha ? `?fecha=${fecha}` : ''}`)

export const obtenerConfiguracion = () => api<ConfiguracionNegocio>('/config')

export const guardarConfiguracion = (cuerpo: ConfiguracionNegocio) =>
  api<ConfiguracionNegocio>('/config', { metodo: 'PUT', cuerpo })
