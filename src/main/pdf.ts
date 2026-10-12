// Creación de PDF e impresión a partir del HTML del documento.

import { app, BrowserWindow } from 'electron'
import { promises as fs } from 'node:fs'
import { dirname, join } from 'node:path'

const MM_A_PULGADAS = 1 / 25.4

async function ventanaConHtml(html: string, visible: boolean, titulo = 'Romero Factu'): Promise<{
  ventana: BrowserWindow
  limpiar: () => void
}> {
  const temporal = join(app.getPath('temp'), `romero-factu-${process.pid}-${Date.now()}.html`)
  await fs.writeFile(temporal, html, 'utf8')
  const ventana = new BrowserWindow({
    show: false,
    width: 900,
    height: 1000,
    title: titulo,
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  })
  ventana.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  ventana.webContents.on('will-navigate', (e) => e.preventDefault())
  const limpiar = () => {
    if (!ventana.isDestroyed()) ventana.destroy()
    fs.unlink(temporal).catch(() => undefined)
  }
  try {
    await ventana.loadFile(temporal)
    // Espera a que la fuente y el logo estén cargados antes de imprimir.
    await ventana.webContents.executeJavaScript(
      `Promise.all([document.fonts.ready, ...Array.from(document.images).map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r }))]).then(() => true)`
    )
    if (visible) ventana.show()
    return { ventana, limpiar }
  } catch (error) {
    limpiar()
    throw error
  }
}

/** Convierte el HTML en PDF y lo guarda en `destino`. */
export async function crearPdf(html: string, destino: string): Promise<void> {
  const { ventana, limpiar } = await ventanaConHtml(html, false)
  try {
    const pdf = await ventana.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      margins: {
        top: 14 * MM_A_PULGADAS,
        bottom: 16 * MM_A_PULGADAS,
        left: 14 * MM_A_PULGADAS,
        right: 14 * MM_A_PULGADAS
      },
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate:
        '<div style="width:100%;font-family:Arial,sans-serif;font-size:7pt;color:#9ca3af;' +
        'text-align:right;padding:0 14mm;">Página <span class="pageNumber"></span> de <span class="totalPages"></span></div>'
    })
    await fs.mkdir(dirname(destino), { recursive: true })
    await fs.writeFile(destino, pdf)
  } finally {
    limpiar()
  }
}

/**
 * Enseña el documento en una ventana y abre el cuadro de impresión de Windows.
 * Cuando se imprime o se cancela, la ventana se cierra sola.
 */
export async function imprimirHtml(html: string, titulo: string): Promise<void> {
  const { ventana, limpiar } = await ventanaConHtml(html, true, titulo)
  try {
    await new Promise<void>((resolve, reject) => {
      ventana.webContents.print({ silent: false, printBackground: true }, (ok, motivo) => {
        if (ok || motivo === 'cancelled' || motivo === 'Print job canceled') resolve()
        else reject(new Error(`No se ha podido imprimir (${motivo}).`))
      })
    })
  } finally {
    limpiar()
  }
}
