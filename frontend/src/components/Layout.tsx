import { NavLink, Outlet, useNavigate } from 'react-router-dom'
// useNavigate se usa en MasPage (más abajo)
import {
  BarChart3,
  History,
  Home,
  LogOut,
  Menu,
  Package,
  ScanBarcode,
  Settings,
  ShoppingCart,
  Store,
  Warehouse,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useConfig } from '../context/ConfigContext'
import { Badge } from './ui'

const NAV = [
  { to: '/', etiqueta: 'Inicio', icono: Home },
  { to: '/vender', etiqueta: 'Vender', icono: ShoppingCart },
  { to: '/escanear', etiqueta: 'Escanear', icono: ScanBarcode },
  { to: '/productos', etiqueta: 'Productos', icono: Package },
  { to: '/mas', etiqueta: 'Más', icono: Menu },
]

const ENLACES_MAS = [
  { to: '/ventas', etiqueta: 'Historial de ventas', icono: History, admin: false },
  { to: '/inventario', etiqueta: 'Inventario', icono: Warehouse, admin: false },
  { to: '/reportes', etiqueta: 'Reportes', icono: BarChart3, admin: true },
  { to: '/configuracion', etiqueta: 'Configuración', icono: Settings, admin: true },
]

export default function Layout() {
  const { usuario, esAdmin } = useAuth()
  const { config } = useConfig()

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col">
      {/* Encabezado */}
      <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-marca-600 text-white">
              <Store className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold leading-tight">{config.nombreNegocio}</p>
              <p className="text-xs leading-tight text-slate-400">MiNegocio POS</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge color={esAdmin ? 'marca' : 'verde'}>{esAdmin ? 'Admin' : 'Vendedor'}</Badge>
            <span className="hidden max-w-24 truncate text-sm text-slate-500 sm:block">{usuario?.nombre}</span>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 pb-24 pt-4">
        <Outlet />
      </main>

      {/* Navegación inferior (mobile-first) */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-20 mx-auto max-w-lg border-t border-slate-200 bg-white/95 backdrop-blur">
        <div className="grid grid-cols-5">
          {NAV.map(({ to, etiqueta, icono: Icono }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition ${
                  isActive ? 'text-marca-600' : 'text-slate-400 hover:text-slate-600'
                }`
              }
            >
              <Icono className="h-5 w-5" />
              {etiqueta}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

/** Página "Más": accesos adicionales según rol + cerrar sesión. */
export function MasPage() {
  const { esAdmin } = useAuth()
  const navigate = useNavigate()
  const { logout } = useAuth()

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Más opciones</h1>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {ENLACES_MAS.filter((e) => !e.admin || esAdmin).map(({ to, etiqueta, icono: Icono }) => (
          <button
            key={to}
            onClick={() => navigate(to)}
            className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Icono className="h-5 w-5 text-marca-600" />
            {etiqueta}
          </button>
        ))}
        <button
          onClick={() => {
            logout()
            navigate('/login')
          }}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
        >
          <LogOut className="h-5 w-5" />
          Cerrar sesión
        </button>
      </div>
    </div>
  )
}
