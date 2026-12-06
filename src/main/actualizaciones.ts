// Actualizaciones del programa: busca versiones nuevas publicadas en GitHub (Releases),
// las descarga y las instala reiniciando el programa. Los datos no se tocan.

import { app } from 'electron'
import { autoUpdater, type ProgressInfo } from 'electron-updater'
import type { EstadoActualizacion } from '@shared/api'
import { ErrorUsuario } from './servicios'

/**
 * Para las pruebas automáticas: con ROMERO_FACTU_SIMULAR_ACTUALIZACION=9.9.9 el programa
 * hace como si hubiera esa versión nueva, sin descargar ni instalar nada.
 */
const versionSimulada = process.env.ROMERO_FACTU_SIMULAR_ACTUALIZACION || null

/** Solo el programa instalado busca actualizaciones (no la copia de desarrollo). */
const activas = app.isPackaged && !versionSimulada

if (activas) {
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false
}

function sinConexion(error: unknown): never {
  console.error('Actualizaciones:', error)
  throw new ErrorUsuario(
    'No se ha podido comprobar si hay una versión nueva. Compruebe que el ordenador tiene internet y vuelva a intentarlo.'
  )
}

export async function buscarActualizacion(): Promise<EstadoActualizacion> {
  const actual = app.getVersion()
  if (versionSimulada) return { actual, nueva: versionSimulada, desactivadas: false }
  if (!activas) return { actual, nueva: null, desactivadas: true }
  try {
    const resultado = await autoUpdater.checkForUpdates()
    const nueva = resultado?.isUpdateAvailable ? resultado.updateInfo.version : null
    return { actual, nueva, desactivadas: false }
  } catch (error) {
    sinConexion(error)
  }
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Descarga la versión nueva avisando del porcentaje descargado. */
export async function descargarActualizacion(alProgreso: (porcentaje: number) => void): Promise<void> {
  if (versionSimulada) {
    for (const porcentaje of [0, 25, 50, 75, 100]) {
      alProgreso(porcentaje)
      await esperar(150)
    }
    return
  }
  if (!activas) throw new ErrorUsuario('Esta copia del programa no se puede actualizar.')
  const progreso = (info: ProgressInfo) => alProgreso(Math.round(info.percent))
  autoUpdater.on('download-progress', progreso)
  try {
    let resultado
    try {
      resultado = await autoUpdater.checkForUpdates()
    } catch (error) {
      sinConexion(error)
    }
    if (!resultado?.isUpdateAvailable) throw new ErrorUsuario('Ya tiene la última versión del programa.')
    alProgreso(0)
    try {
      await autoUpdater.downloadUpdate()
    } catch (error) {
      console.error('Actualizaciones:', error)
      throw new ErrorUsuario(
        'No se ha podido descargar la versión nueva. Compruebe que el ordenador tiene internet y vuelva a intentarlo.'
      )
    }
    alProgreso(100)
  } finally {
    autoUpdater.removeListener('download-progress', progreso)
  }
}

/** Cierra el programa, instala la versión descargada sin preguntar y lo vuelve a abrir. */
export function instalarYReiniciar(): void {
  if (!activas) return
  autoUpdater.quitAndInstall(true, true)
}
