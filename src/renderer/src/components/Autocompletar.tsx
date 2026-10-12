// Casilla de texto que sugiere opciones mientras se escribe.

import { useState, type KeyboardEvent, type ReactNode } from 'react'

export function Autocompletar<T>({
  valor,
  alCambiarTexto,
  opciones,
  alElegir,
  clave,
  pintar,
  placeholder,
  id,
  autoFocus,
  textoSinResultados,
  mostrarAlEnfocar = false,
  etiquetaAccesible,
  soloLectura
}: {
  valor: string
  alCambiarTexto(texto: string): void
  /** Opciones ya filtradas según el texto. */
  opciones: T[]
  alElegir(opcion: T): void
  clave(opcion: T): string
  pintar(opcion: T): ReactNode
  placeholder?: string
  id?: string
  autoFocus?: boolean
  textoSinResultados?: string
  mostrarAlEnfocar?: boolean
  etiquetaAccesible?: string
  soloLectura?: boolean
}) {
  const [abierto, setAbierto] = useState(false)
  const [activa, setActiva] = useState(0)

  const visible = abierto && (valor.trim() !== '' || mostrarAlEnfocar)
  const hayOpciones = opciones.length > 0

  function elegir(opcion: T) {
    alElegir(opcion)
    setAbierto(false)
  }

  function tecla(e: KeyboardEvent<HTMLInputElement>) {
    if (!visible) {
      if (e.key === 'ArrowDown') setAbierto(true)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiva((a) => Math.min(a + 1, opciones.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiva((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      if (hayOpciones) {
        e.preventDefault()
        elegir(opciones[Math.min(activa, opciones.length - 1)])
      }
    } else if (e.key === 'Escape') {
      e.stopPropagation()
      setAbierto(false)
    }
  }

  return (
    <div className="autocompletar">
      <input
        id={id}
        type="text"
        className="entrada"
        value={valor}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoComplete="off"
        aria-label={etiquetaAccesible}
        aria-autocomplete="list"
        aria-expanded={visible}
        readOnly={soloLectura}
        onChange={(e) => {
          alCambiarTexto(e.target.value)
          setAbierto(true)
          setActiva(0)
        }}
        onFocus={() => setAbierto(true)}
        onBlur={() => setAbierto(false)}
        onKeyDown={tecla}
      />
      {visible && !soloLectura && (hayOpciones || textoSinResultados) && (
        <ul role="listbox">
          {hayOpciones
            ? opciones.map((o, i) => (
                <li
                  key={clave(o)}
                  role="option"
                  aria-selected={i === activa}
                  className={i === activa ? 'activa' : ''}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    elegir(o)
                  }}
                  onMouseEnter={() => setActiva(i)}
                >
                  {pintar(o)}
                </li>
              ))
            : <li className="sin-resultados">{textoSinResultados}</li>}
        </ul>
      )}
    </div>
  )
}
