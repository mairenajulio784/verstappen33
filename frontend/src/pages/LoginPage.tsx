import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Store } from 'lucide-react'
import { Boton, Campo, ErrorBanner } from '../components/ui'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const { login, usuario, cargando } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  if (!cargando && usuario) return <Navigate to="/" replace />

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setEnviando(true)
    try {
      await login(email.trim(), password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-marca-600 to-marca-700 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-white">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
            <Store className="h-9 w-9" />
          </span>
          <h1 className="text-2xl font-bold">MiNegocio POS</h1>
          <p className="text-sm text-white/80">Punto de venta e inventario</p>
        </div>

        <form
          onSubmit={enviar}
          className="space-y-4 rounded-2xl bg-white p-6 shadow-xl"
        >
          {error && <ErrorBanner mensaje={error} />}
          <Campo
            etiqueta="Correo electrónico"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@minegocio.com"
          />
          <Campo
            etiqueta="Contraseña"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          <Boton type="submit" className="w-full py-3" disabled={enviando}>
            {enviando ? 'Ingresando…' : 'Ingresar'}
          </Boton>
          <p className="text-center text-xs text-slate-400">
            Demo: admin@minegocio.com / admin123 · vendedor@minegocio.com / vendedor123
            <br />
            (cámbialas en producción, ver README)
          </p>
        </form>
      </div>
    </div>
  )
}
