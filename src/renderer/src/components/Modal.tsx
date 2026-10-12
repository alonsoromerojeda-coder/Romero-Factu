import { useEffect, useRef, type ReactNode } from 'react'
import type { DialogoAbierto } from '../lib/contexto'
import { IconoAviso, IconoCheck, IconoInfo } from './Iconos'

/** Ventana flotante. Se cierra con la tecla Esc si se indica `alCerrar`. */
export function Modal({
  children,
  alCerrar,
  ancho = false,
  etiqueta
}: {
  children: ReactNode
  alCerrar?: () => void
  ancho?: boolean
  etiqueta?: string
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null
    // Pone el foco en el primer campo o en el botón principal.
    const elemento = ref.current
    const primero =
      elemento?.querySelector<HTMLElement>('[data-autofoco]') ??
      elemento?.querySelector<HTMLElement>('input, textarea, select') ??
      elemento?.querySelector<HTMLElement>('.boton.primario, .boton.exito, .boton.peligro, button')
    primero?.focus()
    return () => previo?.focus?.()
  }, [])

  useEffect(() => {
    if (!alCerrar) return
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        alCerrar()
      }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [alCerrar])

  return (
    <div className="modal-fondo">
      <div className={`modal${ancho ? ' ancho' : ''}`} role="dialog" aria-modal="true" aria-label={etiqueta} ref={ref}>
        {children}
      </div>
    </div>
  )
}

const ICONO_TIPO = {
  error: <IconoAviso />,
  aviso: <IconoAviso />,
  info: <IconoInfo />,
  exito: <IconoCheck />
}

const COLOR_TIPO = {
  error: 'var(--peligro)',
  aviso: 'var(--aviso)',
  info: 'var(--primario)',
  exito: 'var(--exito)'
}

/** Pregunta o aviso con botones. */
export function VentanaDialogo({ dialogo }: { dialogo: DialogoAbierto }) {
  const tipo = dialogo.tipo ?? 'info'
  const cancelar = dialogo.botones.find((b) => b.valor === 'no' || b.valor === 'cancelar')
  // En las preguntas peligrosas (borrar…), el botón seleccionado es el de volver.
  const peligrosa = dialogo.botones.some((b) => b.estilo === 'peligro')
  const enfocado = peligrosa
    ? cancelar
    : (dialogo.botones.find((b) => b.estilo === 'primario' || b.estilo === 'exito') ?? dialogo.botones[0])
  return (
    <Modal alCerrar={() => dialogo.responder(cancelar ? cancelar.valor : null)} etiqueta={dialogo.titulo}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span className="icono-titulo" style={{ color: COLOR_TIPO[tipo] }}>
          {ICONO_TIPO[tipo]}
        </span>
        {dialogo.titulo}
      </h2>
      <div className="mensaje">{dialogo.mensaje}</div>
      <div className="acciones">
        {dialogo.botones.map((b) => (
          <button
            key={b.valor}
            className={`boton grande ${b.estilo ?? ''}`}
            onClick={() => dialogo.responder(b.valor)}
            data-autofoco={b === enfocado ? '' : undefined}
          >
            {b.texto}
          </button>
        ))}
      </div>
    </Modal>
  )
}
