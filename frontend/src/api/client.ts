/** Cliente HTTP con JWT. Toda la API habla JSON y español. */

export const LLAVE_AUTH = 'mn_pos_auth'

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? 'http://localhost:3000'

export class ApiError extends Error {
  constructor(
    public status: number,
    mensaje: string,
    public detalles?: unknown,
  ) {
    super(mensaje)
    this.name = 'ApiError'
  }
}

export async function api<T>(ruta: string, opciones: { metodo?: string; cuerpo?: unknown } = {}): Promise<T> {
  const guardado = localStorage.getItem(LLAVE_AUTH)
  const token = guardado ? (JSON.parse(guardado).token as string | null) : null

  const res = await fetch(`${BASE}${ruta}`, {
    method: opciones.metodo ?? 'GET',
    headers: {
      ...(opciones.cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: opciones.cuerpo !== undefined ? JSON.stringify(opciones.cuerpo) : undefined,
  })

  const datos = await res.json().catch(() => null)
  if (!res.ok) {
    // Sesión expirada: salir (excepto cuando el error viene del propio login)
    if (res.status === 401 && token && !ruta.startsWith('/auth/login')) {
      localStorage.removeItem(LLAVE_AUTH)
      window.location.href = '/login'
    }
    throw new ApiError(res.status, datos?.error ?? `Error HTTP ${res.status}`, datos?.detalles)
  }
  return datos as T
}
