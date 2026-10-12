// Guarda todos los datos en un único archivo JSON, de forma segura:
// cada cambio se escribe primero en un archivo temporal y luego se sustituye,
// y se conserva la versión anterior por si algo falla a mitad.

import { promises as fs, existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs'
import { dirname } from 'node:path'
import type { BaseDatos, Documento } from '@shared/tipos'
import { ajustesPorDefecto, baseDatosVacia, empresaVacia, VERSION_DATOS } from '@shared/valores'

export class ErrorDatos extends Error {}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

/** Completa los campos que falten (por ejemplo, datos guardados con una versión anterior). */
export function normalizarBaseDatos(bruto: unknown): BaseDatos {
  if (!esObjeto(bruto) || !Array.isArray(bruto.documentos) || !esObjeto(bruto.ajustes)) {
    throw new ErrorDatos('El archivo no tiene el formato de Romero Factu.')
  }
  const version = Number(bruto.version) || 1
  if (version > VERSION_DATOS) {
    throw new ErrorDatos('Estos datos son de una versión más nueva del programa. Actualice Romero Factu.')
  }
  const base = baseDatosVacia()
  const defecto = ajustesPorDefecto()
  const ajustes = bruto.ajustes as Partial<BaseDatos['ajustes']>
  const series = { ...defecto.series }
  for (const clave of Object.keys(series) as (keyof typeof series)[]) {
    const s = ajustes.series?.[clave]
    if (s) series[clave] = { prefijo: s.prefijo ?? series[clave].prefijo, siguiente: { ...(s.siguiente ?? {}) } }
  }
  base.ajustes = {
    ...defecto,
    ...ajustes,
    empresa: { ...empresaVacia(), ...(ajustes.empresa ?? {}) },
    series
  }
  base.clientes = Array.isArray(bruto.clientes) ? (bruto.clientes as BaseDatos['clientes']) : []
  base.productos = Array.isArray(bruto.productos) ? (bruto.productos as BaseDatos['productos']) : []
  base.documentos = (bruto.documentos as Partial<Documento>[]).map((d) => ({
    numeracion: null,
    codigo: null,
    clienteId: null,
    lineas: [],
    observaciones: '',
    formaPago: '',
    validezDias: 0,
    condiciones: '',
    origenId: null,
    facturaId: null,
    rectificaId: null,
    motivoRectificacion: '',
    esAnticipo: false,
    anticipoDe: null,
    anticiposDescontados: [],
    cobrada: false,
    fechaCobro: null,
    emisor: null,
    emitidaEn: null,
    ...d
  })) as Documento[]
  base.version = VERSION_DATOS
  return base
}

export function leerArchivoDatos(ruta: string): BaseDatos {
  const texto = readFileSync(ruta, 'utf8')
  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch {
    throw new ErrorDatos('El archivo de datos está dañado.')
  }
  return normalizarBaseDatos(bruto)
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Sustituye un archivo de forma atómica, reintentando si Windows lo tiene bloqueado un momento. */
export async function escribirAtomico(ruta: string, contenido: string): Promise<void> {
  const temporal = `${ruta}.tmp`
  const manejador = await fs.open(temporal, 'w')
  try {
    await manejador.writeFile(contenido, 'utf8')
    await manejador.sync()
  } finally {
    await manejador.close()
  }
  for (let intento = 0; ; intento++) {
    try {
      await fs.rename(temporal, ruta)
      return
    } catch (error) {
      const codigo = (error as NodeJS.ErrnoException).code
      if (intento < 10 && (codigo === 'EPERM' || codigo === 'EBUSY' || codigo === 'EACCES')) {
        await esperar(100 * (intento + 1))
        continue
      }
      throw error
    }
  }
}

export class Almacen {
  private datos: BaseDatos
  private cola: Promise<unknown> = Promise.resolve()
  readonly rutaAnterior: string

  private constructor(
    readonly ruta: string,
    datos: BaseDatos
  ) {
    this.datos = datos
    this.rutaAnterior = `${ruta}.anterior`
  }

  /**
   * Abre el archivo de datos. Si no existe, empieza con los datos vacíos.
   * Si está dañado, intenta recuperar la versión anterior.
   */
  static abrir(ruta: string): Almacen {
    mkdirSync(dirname(ruta), { recursive: true })
    const anterior = `${ruta}.anterior`
    if (existsSync(ruta)) {
      try {
        return new Almacen(ruta, leerArchivoDatos(ruta))
      } catch (error) {
        if (!existsSync(anterior)) throw error
        const recuperados = leerArchivoDatos(anterior)
        // Se aparta el archivo dañado para que no sustituya a la copia buena.
        renameSync(ruta, `${ruta}.danado-${Date.now()}`)
        return new Almacen(ruta, recuperados)
      }
    }
    if (existsSync(anterior)) return new Almacen(ruta, leerArchivoDatos(anterior))
    return new Almacen(ruta, baseDatosVacia())
  }

  /** Lectura de los datos (no se deben modificar fuera de `modificar`). */
  leer<T>(fn: (d: BaseDatos) => T): T {
    return fn(this.datos)
  }

  /**
   * Aplica un cambio sobre una copia de los datos y lo guarda en disco.
   * Si algo falla, los datos se quedan como estaban.
   */
  modificar<T>(fn: (d: BaseDatos) => T): Promise<T> {
    const trabajo = this.cola.then(async () => {
      const copia = structuredClone(this.datos)
      const resultado = fn(copia)
      await this.escribir(copia)
      this.datos = copia
      return resultado
    })
    this.cola = trabajo.catch(() => undefined)
    return trabajo
  }

  /** Sustituye todos los datos (al restaurar una copia de seguridad). */
  reemplazar(nuevos: BaseDatos): Promise<void> {
    return this.modificar((d) => {
      Object.assign(d, structuredClone(nuevos))
    })
  }

  private async escribir(datos: BaseDatos): Promise<void> {
    if (existsSync(this.ruta)) {
      await fs.copyFile(this.ruta, this.rutaAnterior).catch(() => undefined)
    }
    await escribirAtomico(this.ruta, JSON.stringify(datos, null, 1))
  }

  /** Espera a que terminen de guardarse los cambios pendientes. */
  esperar(): Promise<void> {
    return this.cola.then(() => undefined)
  }

  /** Guarda el estado actual aunque no haya cambios (primer arranque). */
  guardarYa(): Promise<void> {
    return this.modificar(() => undefined)
  }
}
