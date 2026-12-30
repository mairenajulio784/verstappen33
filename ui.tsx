import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'

type VarianteBoton = 'primario' | 'secundario' | 'peligro' | 'fantasma'

const ESTILOS: Record<VarianteBoton, string> = {
  primario: 'bg-marca-600 text-white hover:bg-marca-700 active:bg-marca-700 shadow-sm',
  secundario: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50',
  peligro: 'bg-rose-600 text-white hover:bg-rose-700',
  fantasma: 'text-marca-600 hover:bg-marca-50',
}

export function Boton({
  variante = 'primario',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: VarianteBoton }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 disabled:pointer-events-none ${ESTILOS[variante]} ${className}`}
      {...props}
    />
  )
}

export function Campo({
  etiqueta,
  ayuda,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; ayuda?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-600">{etiqueta}</span>
      <input
        className={`w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base outline-none focus:border-marca-500 focus:ring-2 focus:ring-marca-100 ${className}`}
        {...props}
      />
      {ayuda && <span className="mt-1 block text-xs text-slate-400">{ayuda}</span>}
    </label>
  )
}

export function Selector({
  etiqueta,
  children,
  className = '',
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { etiqueta?: string }) {
  return (
    <label className="block">
      {etiqueta && <span className="mb-1 block text-sm font-medium text-slate-600">{etiqueta}</span>}
      <select
        className={`w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base outline-none focus:border-marca-500 focus:ring-2 focus:ring-marca-100 ${className}`}
        {...props}
      >
        {children}
      </select>
    </label>
  )
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${className}`}>{children}</div>
  )
}

export function Badge({
  children,
  color = 'gris',
}: {
  children: ReactNode
  color?: 'gris' | 'verde' | 'rojo' | 'ambar' | 'marca'
}) {
  const colores = {
    gris: 'bg-slate-100 text-slate-600',
    verde: 'bg-emerald-100 text-emerald-700',
    rojo: 'bg-rose-100 text-rose-700',
    ambar: 'bg-amber-100 text-amber-700',
    marca: 'bg-marca-100 text-marca-700',
  }
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${colores[color]}`}>
      {children}
    </span>
  )
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-slate-400">
      <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
      </svg>
      <span className="text-sm">{texto}</span>
    </div>
  )
}

export function Vacio({ icono, titulo, texto }: { icono?: ReactNode; titulo: string; texto?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      {icono && <div className="text-slate-300">{icono}</div>}
      <p className="font-medium text-slate-500">{titulo}</p>
      {texto && <p className="max-w-xs text-sm text-slate-400">{texto}</p>}
    </div>
  )
}

export function ErrorBanner({ mensaje, children }: { mensaje: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
      <p className="font-medium">{mensaje}</p>
      {children}
    </div>
  )
}

export function ExitoBanner({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
      {children}
    </div>
  )
}
