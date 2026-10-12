// Casillas de formulario con letra grande y etiquetas claras.

import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { numeroParaCampo, parsearNumero } from '@shared/formato'

export function Campo({
  etiqueta,
  obligatorio,
  ayuda,
  alerta,
  className,
  children
}: {
  etiqueta: string
  obligatorio?: boolean
  ayuda?: ReactNode
  alerta?: ReactNode
  className?: string
  children: (id: string) => ReactNode
}) {
  const id = useId()
  return (
    <div className={`campo ${className ?? ''}`}>
      <label htmlFor={id}>
        {etiqueta}
        {obligatorio && <span className="obligatorio"> *</span>}
      </label>
      {children(id)}
      {alerta ? <div className="ayuda alerta">{alerta}</div> : ayuda ? <div className="ayuda">{ayuda}</div> : null}
    </div>
  )
}

type PropsTexto = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  valor: string
  alCambiar(valor: string): void
}

export function EntradaTexto({ valor, alCambiar, className, ...resto }: PropsTexto) {
  return (
    <input
      type="text"
      className={`entrada ${className ?? ''}`}
      value={valor}
      onChange={(e) => alCambiar(e.target.value)}
      autoComplete="off"
      {...resto}
    />
  )
}

export function AreaTexto({
  valor,
  alCambiar,
  id,
  filas = 3,
  placeholder,
  soloLectura
}: {
  valor: string
  alCambiar(valor: string): void
  id?: string
  filas?: number
  placeholder?: string
  soloLectura?: boolean
}) {
  return (
    <textarea
      id={id}
      className="entrada"
      value={valor}
      rows={filas}
      placeholder={placeholder}
      readOnly={soloLectura}
      onChange={(e) => alCambiar(e.target.value)}
    />
  )
}

function textoNumero(valor: number, decimales?: number): string {
  if (decimales === undefined) return numeroParaCampo(valor)
  return valor.toFixed(decimales).replace('.', ',')
}

/**
 * Casilla para números que acepta coma o punto decimal ("12,50").
 * Mientras se escribe no se reformatea; al salir se ve bien formateado.
 */
export function EntradaNumero({
  valor,
  alCambiar,
  decimales,
  id,
  soloLectura,
  placeholder,
  etiquetaAccesible,
  minimo
}: {
  valor: number
  alCambiar(valor: number): void
  decimales?: number
  id?: string
  soloLectura?: boolean
  placeholder?: string
  etiquetaAccesible?: string
  minimo?: number
}) {
  const [texto, setTexto] = useState(textoNumero(valor, decimales))
  const [enfocado, setEnfocado] = useState(false)

  useEffect(() => {
    if (!enfocado) setTexto(textoNumero(valor, decimales))
  }, [valor, enfocado, decimales])

  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      className="entrada numero"
      value={texto}
      readOnly={soloLectura}
      placeholder={placeholder}
      aria-label={etiquetaAccesible}
      autoComplete="off"
      onFocus={(e) => {
        setEnfocado(true)
        e.target.select()
      }}
      onChange={(e) => {
        setTexto(e.target.value)
        const n = parsearNumero(e.target.value)
        if (n !== null) alCambiar(minimo !== undefined ? Math.max(minimo, n) : n)
        else if (e.target.value.trim() === '') alCambiar(0)
      }}
      onBlur={() => {
        setEnfocado(false)
        setTexto(textoNumero(valor, decimales))
      }}
    />
  )
}

/** Varias opciones en fila, de las que se elige una. */
export function Segmentado<T extends string>({
  opciones,
  valor,
  alCambiar,
  etiqueta
}: {
  opciones: { valor: T; texto: string; icono?: ReactNode }[]
  valor: T
  alCambiar(valor: T): void
  etiqueta?: string
}) {
  return (
    <div className="segmentado" role="radiogroup" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={o.valor === valor}
          className={o.valor === valor ? 'activo' : ''}
          onClick={() => alCambiar(o.valor)}
        >
          {o.icono}
          {o.texto}
        </button>
      ))}
    </div>
  )
}
