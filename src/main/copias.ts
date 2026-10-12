// Copias de seguridad del archivo de datos: una por día, guardando las últimas 60.

import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { hoy } from '@shared/formato'

const PREFIJO = 'romero-factu-'
const MAXIMO_COPIAS = 60

export interface Copia {
  ruta: string
  nombre: string
  /** Fecha de la copia (AAAA-MM-DD). */
  fecha: string
}

export async function listarCopias(carpeta: string): Promise<Copia[]> {
  let nombres: string[]
  try {
    nombres = await fs.readdir(carpeta)
  } catch {
    return []
  }
  return nombres
    .filter((n) => n.startsWith(PREFIJO) && n.endsWith('.json'))
    .sort()
    .reverse()
    .map((nombre) => ({ ruta: join(carpeta, nombre), nombre, fecha: nombre.slice(PREFIJO.length, PREFIJO.length + 10) }))
}

/** Copia el archivo de datos a la carpeta (sustituye la copia de hoy si ya existe). */
export async function copiarDatos(rutaDatos: string, carpeta: string, ahora: Date = new Date()): Promise<string> {
  await fs.mkdir(carpeta, { recursive: true })
  const destino = join(carpeta, `${PREFIJO}${hoy(ahora)}.json`)
  await fs.copyFile(rutaDatos, destino)
  const copias = await listarCopias(carpeta)
  for (const vieja of copias.slice(MAXIMO_COPIAS)) {
    await fs.unlink(vieja.ruta).catch(() => undefined)
  }
  return destino
}

export interface ResultadoCopias {
  local: string
  extra: string | null
  errorExtra: string | null
}

/** Copia en la carpeta del programa y, si se ha elegido, en la carpeta extra. */
export async function hacerCopias(
  rutaDatos: string,
  carpetaLocal: string,
  carpetaExtra: string | null,
  ahora: Date = new Date()
): Promise<ResultadoCopias> {
  const local = await copiarDatos(rutaDatos, carpetaLocal, ahora)
  if (!carpetaExtra) return { local, extra: null, errorExtra: null }
  try {
    const extra = await copiarDatos(rutaDatos, carpetaExtra, ahora)
    return { local, extra, errorExtra: null }
  } catch (error) {
    return { local, extra: null, errorExtra: (error as Error).message }
  }
}
