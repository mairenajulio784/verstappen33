import { Minus, Plus } from 'lucide-react'

/** Selector de cantidad +/− táctil. */
export default function Stepper({
  valor,
  onChange,
  min = 1,
  max = 9999,
}: {
  valor: number
  onChange: (n: number) => void
  min?: number
  max?: number
}) {
  return (
    <div className="inline-flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white">
      <button
        type="button"
        aria-label="Restar"
        className="px-3 py-2 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
        disabled={valor <= min}
        onClick={() => onChange(Math.max(min, valor - 1))}
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        className="tabular w-12 border-x border-slate-200 py-2 text-center text-base font-semibold outline-none"
        value={valor}
        inputMode="numeric"
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ''), 10)
          onChange(Number.isNaN(n) ? min : Math.min(max, Math.max(min, n)))
        }}
      />
      <button
        type="button"
        aria-label="Sumar"
        className="px-3 py-2 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
        disabled={valor >= max}
        onClick={() => onChange(Math.min(max, valor + 1))}
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  )
}
