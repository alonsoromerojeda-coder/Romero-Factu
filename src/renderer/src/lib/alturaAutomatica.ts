// Casillas de texto que crecen hacia abajo para que se lea todo lo escrito.

import { useLayoutEffect, type RefObject } from 'react'

export function ajustarAltura(el: HTMLTextAreaElement | null): void {
  if (!el) return
  el.style.height = 'auto'
  // scrollHeight no cuenta el borde: se suma para que no aparezca barra de desplazamiento.
  el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`
}

/** Ajusta la altura del cuadro al texto cada vez que cambia el texto o el ancho. */
export function useAlturaAutomatica(ref: RefObject<HTMLTextAreaElement | null>, valor: string, activo = true): void {
  useLayoutEffect(() => {
    if (activo) ajustarAltura(ref.current)
  }, [ref, valor, activo])

  useLayoutEffect(() => {
    const el = ref.current
    if (!activo || !el || typeof ResizeObserver === 'undefined') return
    let ancho = el.clientWidth
    const observador = new ResizeObserver(() => {
      if (el.clientWidth !== ancho) {
        ancho = el.clientWidth
        ajustarAltura(el)
      }
    })
    observador.observe(el)
    return () => observador.disconnect()
  }, [ref, activo])
}
