// Vista previa del documento tal y como saldrá en el PDF.

import { useEffect } from 'react'
import { IconoCerrar, IconoOjo } from './Iconos'

export function VistaPrevia({ html, titulo, alCerrar }: { html: string; titulo: string; alCerrar(): void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') alCerrar()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [alCerrar])

  return (
    <div className="vista-previa" role="dialog" aria-modal="true" aria-label="Vista previa">
      <div className="barra-vista">
        <IconoOjo />
        <strong style={{ flex: 1 }}>Vista previa · {titulo}</strong>
        <span className="suave pequeno">Así quedará el documento</span>
        <button className="boton grande primario" onClick={alCerrar} autoFocus>
          <IconoCerrar /> Cerrar la vista previa
        </button>
      </div>
      <iframe title="Vista previa del documento" srcDoc={html} sandbox="" />
    </div>
  )
}
