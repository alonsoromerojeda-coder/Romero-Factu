// Casilla de texto que sugiere opciones mientras se escribe.

import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useAlturaAutomatica } from '../lib/alturaAutomatica'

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
  soloLectura,
  multilinea = false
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
  /** Si el texto es largo, se ve en varias líneas (el cuadro crece hacia abajo). */
  multilinea?: boolean
}) {
  const [abierto, setAbierto] = useState(false)
  const [activa, setActiva] = useState(0)
  const entrada = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  useAlturaAutomatica(entrada, valor, multilinea)
  const [posicion, setPosicion] = useState({ arriba: false, alto: 360 })

  /** Si la casilla está abajo en la pantalla, la lista se abre hacia arriba. */
  function abrir() {
    const r = entrada.current?.getBoundingClientRect()
    if (r) {
      const sitioAbajo = window.innerHeight - r.bottom - 100 // la barra de botones de abajo
      const sitioArriba = r.top - 90 // la barra de pestañas de arriba
      const arriba = sitioAbajo < 240 && sitioArriba > sitioAbajo
      setPosicion({ arriba, alto: Math.max(140, Math.min(360, arriba ? sitioArriba : sitioAbajo)) })
    }
    setAbierto(true)
  }

  const visible = abierto && (valor.trim() !== '' || mostrarAlEnfocar)
  const hayOpciones = opciones.length > 0

  function elegir(opcion: T) {
    alElegir(opcion)
    setAbierto(false)
  }

  function tecla(e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    // En el cuadro de varias líneas, Intro no hace un salto de línea.
    if (multilinea && e.key === 'Enter' && !(visible && hayOpciones)) {
      e.preventDefault()
      return
    }
    if (!visible) {
      if (e.key === 'ArrowDown') abrir()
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
      {multilinea ? (
        <textarea
          ref={entrada}
          id={id}
          rows={1}
          className="entrada multilinea"
          value={valor}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoComplete="off"
          aria-label={etiquetaAccesible}
          aria-autocomplete="list"
          aria-expanded={visible}
          readOnly={soloLectura}
          onChange={(e) => {
            alCambiarTexto(e.target.value.replace(/\s*\n\s*/g, ' '))
            abrir()
            setActiva(0)
          }}
          onFocus={abrir}
          onBlur={() => setAbierto(false)}
          onKeyDown={tecla}
        />
      ) : (
        <input
          ref={entrada}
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
            abrir()
            setActiva(0)
          }}
          onFocus={abrir}
          onBlur={() => setAbierto(false)}
          onKeyDown={tecla}
        />
      )}
      {visible && !soloLectura && (hayOpciones || textoSinResultados) && (
        <ul role="listbox" className={posicion.arriba ? 'arriba' : undefined} style={{ maxHeight: posicion.alto }}>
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
