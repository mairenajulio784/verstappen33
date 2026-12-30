import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { obtenerConfiguracion, type ConfiguracionNegocio } from '../api'
import { useAuth } from './AuthContext'

const LLAVE_CONFIG = 'mn_pos_config'
const CONFIG_DEFECTO: ConfiguracionNegocio = {
  nombreNegocio: 'MiNegocio',
  direccion: null,
  telefono: null,
  moneda: 'NIO',
  redondeoDecimales: 2,
  usarPrecioManual: false,
  stockBajoUmbralDefault: 10,
}

interface ConfigState {
  config: ConfiguracionNegocio
  actualizar: (c: ConfiguracionNegocio) => void
}

const ConfigContext = createContext<ConfigState | null>(null)

export function ConfigProvider({ children }: { children: ReactNode }) {
  const { usuario } = useAuth()
  const [config, setConfig] = useState<ConfiguracionNegocio>(() => {
    try {
      const guardada = localStorage.getItem(LLAVE_CONFIG)
      return guardada ? { ...CONFIG_DEFECTO, ...JSON.parse(guardada) } : CONFIG_DEFECTO
    } catch {
      return CONFIG_DEFECTO
    }
  })

  const cargar = useCallback(async () => {
    try {
      const c = await obtenerConfiguracion()
      setConfig(c)
      localStorage.setItem(LLAVE_CONFIG, JSON.stringify(c))
    } catch {
      /* sin conexión: se usa la última configuración guardada (PWA) */
    }
  }, [])

  useEffect(() => {
    if (usuario) void cargar()
  }, [usuario?.id, cargar])

  const actualizar = useCallback((c: ConfiguracionNegocio) => {
    setConfig(c)
    localStorage.setItem(LLAVE_CONFIG, JSON.stringify(c))
  }, [])

  return <ConfigContext.Provider value={{ config, actualizar }}>{children}</ConfigContext.Provider>
}

export function useConfig(): ConfigState {
  const ctx = useContext(ConfigContext)
  if (!ctx) throw new Error('useConfig debe usarse dentro de ConfigProvider')
  return ctx
}
