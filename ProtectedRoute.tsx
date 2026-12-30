import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Cargando } from './ui'
import { useAuth } from '../context/AuthContext'

/**
 * Ruta protegida. `soloAdmin` restringe por rol.
 * Mientras se restaura la sesión se muestra un estado de carga.
 */
export default function ProtectedRoute({
  children,
  soloAdmin = false,
}: {
  children: ReactNode
  soloAdmin?: boolean
}) {
  const { usuario, cargando, esAdmin } = useAuth()
  const ubicacion = useLocation()

  if (cargando) return <Cargando texto="Restaurando sesión…" />
  if (!usuario) return <Navigate to="/login" replace state={{ desde: ubicacion }} />
  if (soloAdmin && !esAdmin) return <Navigate to="/" replace />
  return <>{children}</>
}
