import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { ApiError, LLAVE_AUTH } from '../api/client'
import { iniciarSesion, miUsuario, type Usuario } from '../api'

interface Sesion {
  token: string
  user: Usuario
}

interface AuthState {
  usuario: Usuario | null
  cargando: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  esAdmin: boolean
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [cargando, setCargando] = useState(true)

  // Restaurar sesión guardada (validándola contra el servidor)
  useEffect(() => {
    const guardado = localStorage.getItem(LLAVE_AUTH)
    if (!guardado) {
      setCargando(false)
      return
    }
    try {
      const sesion: Sesion = JSON.parse(guardado)
      localStorage.setItem(LLAVE_AUTH, JSON.stringify(sesion)) // por si el token cambió
      setUsuario(sesion.user)
      miUsuario()
        .then((r) => setUsuario(r.user))
        .catch((err) => {
          // Sin conexión (error de red): se MANTIENE la sesión guardada para
          // poder usar la PWA offline. Solo se expulsa si el token fue
          // rechazado de verdad por el servidor (401/403).
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            localStorage.removeItem(LLAVE_AUTH)
            setUsuario(null)
          }
        })
        .finally(() => setCargando(false))
    } catch {
      localStorage.removeItem(LLAVE_AUTH)
      setCargando(false)
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const r = await iniciarSesion(email, password)
    localStorage.setItem(LLAVE_AUTH, JSON.stringify({ token: r.token, user: r.user }))
    setUsuario(r.user)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(LLAVE_AUTH)
    setUsuario(null)
  }, [])

  return (
    <AuthContext.Provider
      value={{ usuario, cargando, login, logout, esAdmin: usuario?.rol === 'ADMIN' }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
