import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { History } from 'lucide-react'
import { listarVentas, type VentaResumen } from '../api'
import { Badge, Cargando, Tarjeta, Vacio } from '../components/ui'
import { useConfig } from '../context/ConfigContext'
import { ETIQUETA_METODO, formatoFechaHora, formatoMoneda, fechaLocal } from '../lib/format'

export default function VentasPage() {
  const navigate = useNavigate()
  const { config } = useConfig()
  const [fecha, setFecha] = useState(fechaLocal())
  const [todas, setTodas] = useState(false)
  const [ventas, setVentas] = useState<VentaResumen[] | null>(null)

  useEffect(() => {
    setVentas(null)
    listarVentas(todas ? undefined : fecha)
      .then(setVentas)
      .catch(() => setVentas([]))
  }, [fecha, todas])

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Historial de ventas</h1>

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex-1">
          <span className="mb-1 block text-sm font-medium text-slate-600">Día</span>
          <input
            type="date"
            value={fecha}
            onChange={(e) => {
              setFecha(e.target.value)
              setTodas(false)
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-marca-500"
          />
        </label>
        <button
          onClick={() => setTodas(!todas)}
          className={`rounded-xl border px-3 py-2.5 text-sm font-semibold ${
            todas ? 'border-marca-600 bg-marca-600 text-white' : 'border-slate-300 bg-white text-slate-600'
          }`}
        >
          Todas
        </button>
      </div>

      {ventas === null ? (
        <Cargando />
      ) : ventas.length === 0 ? (
        <Tarjeta>
          <Vacio
            icono={<History className="h-10 w-10" />}
            titulo="Sin ventas"
            texto={todas ? 'Aún no hay ventas registradas.' : 'No hay ventas en el día seleccionado.'}
          />
        </Tarjeta>
      ) : (
        <ul className="space-y-2">
          {ventas.map((v) => (
            <li key={v.id}>
              <button
                onClick={() => navigate(`/ventas/${v.id}`)}
                className="flex w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm active:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="font-bold">{v.folio}</p>
                  <p className="text-xs text-slate-400">
                    {formatoFechaHora(v.fecha)} · {v.vendedor} · {v.lineas} línea(s), {v.unidades} uds
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="tabular font-bold text-marca-700">{formatoMoneda(v.total, config.moneda)}</span>
                  <Badge color="gris">{ETIQUETA_METODO[v.metodoPago] ?? v.metodoPago}</Badge>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
