// Utilidades de la interfaz.

import type { DatosEmpresa } from '@shared/tipos'

/** true si faltan los datos de la empresa que necesita una factura. */
export function datosEmpresaIncompletos(e: DatosEmpresa): boolean {
  return !(e.titular || e.nombreComercial) || !e.nif || !e.direccion || !e.cp || !e.poblacion
}

/** Lee una imagen y la reduce para usarla como logo (PNG, como mucho 800×400). */
export function prepararLogo(archivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader()
    lector.onerror = () => reject(new Error('No se ha podido leer la imagen.'))
    lector.onload = () => {
      const imagen = new Image()
      imagen.onerror = () => reject(new Error('Ese archivo no es una imagen válida.'))
      imagen.onload = () => {
        const escala = Math.min(1, 800 / imagen.naturalWidth, 400 / imagen.naturalHeight)
        const ancho = Math.max(1, Math.round(imagen.naturalWidth * escala))
        const alto = Math.max(1, Math.round(imagen.naturalHeight * escala))
        const lienzo = document.createElement('canvas')
        lienzo.width = ancho
        lienzo.height = alto
        const ctx = lienzo.getContext('2d')
        if (!ctx) return reject(new Error('No se ha podido preparar la imagen.'))
        ctx.drawImage(imagen, 0, 0, ancho, alto)
        resolve(lienzo.toDataURL('image/png'))
      }
      imagen.src = String(lector.result)
    }
    lector.readAsDataURL(archivo)
  })
}
