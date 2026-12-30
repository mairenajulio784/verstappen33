import { useEffect, useState, type FormEvent } from 'react'
import { Settings } from 'lucide-react'
import { guardarConfiguracion, obtenerConfiguracion, type ConfiguracionNegocio } from '../api'
import { Boton, Campo, ErrorBanner, ExitoBanner, Selector, Tarjeta } from '../components/ui'
import { useConfig } from '../context/ConfigContext'

const MONEDAS = ['NIO', 'USD', 'MXN', 'COP', 'ARS', 'EUR', 'PEN', 'CLP', 'GTQ', 'CRC', 'HNL']

export default function ConfiguracionPage() {
  const { actualizar } = useConfig()
  const [form, setForm] = useState<ConfiguracionNegocio | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [exito, setExito] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    obtenerConfiguracion().then(setForm).catch((e) => setError(e.message))
  }, [])

  if (!form) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold">Configuración</h1>
        {error && <ErrorBanner mensaje={error} />}
        <p className="text-sm text-slate-400">Cargando…</p>
      </div>
    )
  }

  const cambiar = (cambios: Partial<ConfiguracionNegocio>) => setForm({ ...form, ...cambios })

  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setExito(null)
    setGuardando(true)
    try {
      const guardada = await guardarConfiguracion({
        ...form,
        nombreNegocio: form.nombreNegocio.trim(),
        moneda: form.moneda.toUpperCase().trim(),
        direccion: form.direccion?.trim() || null,
        telefono: form.telefono?.trim() || null,
      })
      actualizar(guardada)
      setExito('Configuración guardada ✓')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Settings className="h-5 w-5 text-marca-600" />
        <h1 className="text-xl font-bold">Configuración del negocio</h1>
      </div>

      {error && <ErrorBanner mensaje={error} />}
      {exito && <ExitoBanner>{exito}</ExitoBanner>}

      <Tarjeta>
        <form onSubmit={guardar} className="space-y-3">
          <Campo
            etiqueta="Nombre del negocio"
            required
            value={form.nombreNegocio}
            onChange={(e) => cambiar({ nombreNegocio: e.target.value })}
          />
          <Campo
            etiqueta="Dirección"
            value={form.direccion ?? ''}
            onChange={(e) => cambiar({ direccion: e.target.value })}
            placeholder="Aparece en el ticket"
          />
          <Campo
            etiqueta="Teléfono"
            value={form.telefono ?? ''}
            onChange={(e) => cambiar({ telefono: e.target.value })}
            placeholder="+505 0000 0000"
          />
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-600">Moneda (ISO)</span>
              <input
                list="monedas"
                required
                maxLength={3}
                value={form.moneda}
                onChange={(e) => cambiar({ moneda: e.target.value.toUpperCase() })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 uppercase outline-none focus:border-marca-500"
              />
              <datalist id="monedas">
                {MONEDAS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </label>
            <Selector
              etiqueta="Redondeo"
              value={String(form.redondeoDecimales)}
              onChange={(e) => cambiar({ redondeoDecimales: Number(e.target.value) })}
            >
              <option value="2">2 decimales (con centavos)</option>
              <option value="0">0 decimales (sin centavos)</option>
            </Selector>
          </div>
          <Campo
            etiqueta="Umbral global de stock bajo (unidades)"
            type="number"
            min="0"
            required
            value={form.stockBajoUmbralDefault}
            onChange={(e) => cambiar({ stockBajoUmbralDefault: Number(e.target.value) })}
            ayuda="Se usa cuando un producto no tiene su propio mínimo."
          />

          <label className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
            <input
              type="checkbox"
              checked={form.usarPrecioManual}
              onChange={(e) => cambiar({ usarPrecioManual: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-slate-300"
            />
            <span>
              <strong>Usar precios manuales por presentación</strong>
              <br />
              <span className="text-xs text-slate-500">
                Si una presentación tiene precio manual, ese precio POR UNIDAD reemplaza al precio base del
                producto y los tramos por volumen siguen aplicándose sobre él. Si la opción está apagada,
                los precios manuales se ignoran.
              </span>
            </span>
          </label>

          <Boton type="submit" className="w-full" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar configuración'}
          </Boton>
        </form>
      </Tarjeta>
    </div>
  )
}
