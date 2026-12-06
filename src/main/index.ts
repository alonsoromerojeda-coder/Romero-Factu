// Proceso principal: abre la ventana, guarda los datos y crea los PDF.

import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron'
import { copyFileSync, existsSync, promises as fs, readFileSync, renameSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import type { ApiRomero, DatosApp } from '@shared/api'
import { anioDe, nombreArchivoSeguro } from '@shared/formato'
import type { Ajustes, BaseDatos, Documento } from '@shared/tipos'
import { buscarActualizacion, descargarActualizacion, instalarYReiniciar } from './actualizaciones'
import { Almacen, ErrorDatos, leerArchivoDatos } from './almacen'
import { hacerCopias, listarCopias } from './copias'
import { escribirListado, filasListado } from './excel'
import { crearPdf, imprimirHtml } from './pdf'
import { htmlDocumento, tituloDocumento } from './plantilla'
import * as s from './servicios'

// Fechas y cuadros de diálogo en español.
app.commandLine.appendSwitch('lang', 'es-ES')

// En las pruebas automáticas se usa una carpeta de datos aparte, y en desarrollo
// otra distinta para no tocar nunca los datos de verdad.
if (process.env.ROMERO_FACTU_DATOS) {
  app.setPath('userData', process.env.ROMERO_FACTU_DATOS)
} else if (!app.isPackaged) {
  app.setPath('userData', join(app.getPath('appData'), 'Romero Factu (desarrollo)'))
}

const CARPETA_DATOS = app.getPath('userData')
const RUTA_DATOS = join(CARPETA_DATOS, 'datos', 'romero-factu.json')
const CARPETA_COPIAS = join(CARPETA_DATOS, 'copias')

let almacen: Almacen
let ventana: BrowserWindow | null = null
let hayCambiosSinGuardar = false
let copiaAlSalirHecha = false

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

function datosApp(): DatosApp {
  return almacen.leer((d) => ({
    ajustes: d.ajustes,
    clientes: d.clientes,
    productos: d.productos,
    documentos: d.documentos
  }))
}

function carpetaDocumentos(ajustes: Ajustes): string {
  return (
    ajustes.carpetaPdf ||
    process.env.ROMERO_FACTU_DOCUMENTOS ||
    join(app.getPath('documents'), 'Romero Factu')
  )
}

let fuentesCache: Record<number, string> | null | undefined
/** Fuente de los documentos (Inter), incrustada para que el PDF salga igual en cualquier ordenador. */
function fuentes(): Record<number, string> | null {
  if (fuentesCache === undefined) {
    try {
      const resultado: Record<number, string> = {}
      for (const peso of [400, 600, 700, 800]) {
        const ruta = join(app.getAppPath(), 'resources', 'fuentes', `inter-latin-${peso}.woff2`)
        resultado[peso] = `data:font/woff2;base64,${readFileSync(ruta).toString('base64')}`
      }
      fuentesCache = resultado
    } catch {
      fuentesCache = null
    }
  }
  return fuentesCache
}

function buscarDocumento(id: string): Documento {
  const doc = almacen.leer((d) => d.documentos.find((x) => x.id === id))
  if (!doc) throw new s.ErrorUsuario('Ese documento ya no existe.')
  return doc
}

function htmlDe(doc: Documento, d: Pick<BaseDatos, 'ajustes' | 'documentos'>): string {
  const empresa = doc.emisor ?? d.ajustes.empresa
  const original = doc.rectificaId ? d.documentos.find((x) => x.id === doc.rectificaId) : undefined
  return htmlDocumento(doc, empresa, {
    logo: d.ajustes.empresa.logo,
    fuentes: fuentes(),
    rectificada: original ? { codigo: original.codigo, fecha: original.fecha } : null
  })
}

function rutaPdf(doc: Documento, ajustes: Ajustes): string | null {
  if (!doc.codigo) return null
  const subcarpeta =
    doc.tipo === 'presupuesto' ? 'Presupuestos' : doc.tipo === 'proforma' ? 'Proformas' : 'Facturas'
  const anio = doc.numeracion?.anio ?? anioDe(doc.fecha)
  const nombre = nombreArchivoSeguro(`${doc.codigo} - ${doc.cliente.nombre}`) || doc.codigo
  return join(carpetaDocumentos(ajustes), subcarpeta, String(anio), `${nombre}.pdf`)
}

function mensajeArchivoOcupado(error: unknown): never {
  const codigo = (error as NodeJS.ErrnoException).code
  if (codigo === 'EBUSY' || codigo === 'EPERM' || codigo === 'EACCES') {
    throw new s.ErrorUsuario(
      'No se puede escribir el archivo porque está abierto en otro programa. Ciérrelo y vuelva a intentarlo.'
    )
  }
  throw error
}

/** Crea el PDF del documento (sustituyendo al anterior) y devuelve la ruta. */
async function generarPdf(id: string): Promise<string> {
  const doc = buscarDocumento(id)
  const { ajustes, documentos } = datosApp()
  const ruta = rutaPdf(doc, ajustes)
  if (!ruta) {
    throw new s.ErrorUsuario(
      doc.tipo === 'factura' || doc.tipo === 'rectificativa'
        ? 'Primero hay que emitir la factura.'
        : 'Primero hay que guardar el documento.'
    )
  }
  try {
    await crearPdf(htmlDe(doc, { ajustes, documentos }), ruta)
  } catch (error) {
    mensajeArchivoOcupado(error)
  }
  // Si el cliente ha cambiado de nombre, se borra el PDF con el nombre antiguo.
  const carpeta = dirname(ruta)
  for (const archivo of await fs.readdir(carpeta)) {
    if (archivo.startsWith(`${doc.codigo} - `) && archivo !== basename(ruta) && archivo.endsWith('.pdf')) {
      await fs.unlink(join(carpeta, archivo)).catch(() => undefined)
    }
  }
  return ruta
}

/**
 * Ruta del PDF; lo crea si no existe. Los presupuestos y proformas se rehacen siempre, y las
 * facturas emitidas si se han modificado después de crear el PDF.
 */
async function pdfActualizado(id: string): Promise<string> {
  const doc = buscarDocumento(id)
  const ruta = rutaPdf(doc, datosApp().ajustes)
  if (ruta && doc.estado === 'emitida' && existsSync(ruta) && statSync(ruta).mtimeMs >= Date.parse(doc.actualizado)) {
    return ruta
  }
  return generarPdf(id)
}

async function abrirRuta(ruta: string): Promise<void> {
  const error = await shell.openPath(ruta)
  if (error) throw new s.ErrorUsuario(`No se ha podido abrir: ${error}`)
}

async function copiasDeSeguridad() {
  await almacen.esperar()
  return hacerCopias(RUTA_DATOS, CARPETA_COPIAS, datosApp().ajustes.carpetaCopias)
}

/** Igual que `copiasDeSeguridad`, pero sin esperar más de unos segundos (al cerrar). */
function copiasAlCerrar(): Promise<unknown> {
  const limite = new Promise((resolve) => setTimeout(resolve, 15_000))
  return Promise.race([copiasDeSeguridad(), limite])
}

// ---------------------------------------------------------------------------
// Funciones que pide la interfaz
// ---------------------------------------------------------------------------

/** Lo que devuelve cada función cuando va bien (sin el envoltorio `Resultado`). */
type DatosDe<T> =
  T extends Promise<infer U> ? (Extract<U, { ok: true }> extends { datos: infer D } ? D : never) : never

type Manejadores = {
  [K in Exclude<keyof ApiRomero, 'version' | 'zoom' | 'cambiosSinGuardar' | 'alProgresoActualizacion'>]: (
    ...args: Parameters<ApiRomero[K]>
  ) => DatosDe<ReturnType<ApiRomero[K]>> | Promise<DatosDe<ReturnType<ApiRomero[K]>>>
}

function abrirDialogo(opciones: Electron.OpenDialogOptions) {
  return ventana ? dialog.showOpenDialog(ventana, opciones) : dialog.showOpenDialog(opciones)
}

const manejadores: Manejadores = {
  cargar: () => datosApp(),
  guardarAjustes: async (ajustes) => {
    await almacen.modificar((d) => s.guardarAjustes(d, ajustes))
    return datosApp()
  },

  guardarCliente: async (cliente) => {
    const guardado = await almacen.modificar((d) => s.guardarCliente(d, cliente))
    return { cliente: guardado, datos: datosApp() }
  },
  borrarCliente: async (id) => {
    await almacen.modificar((d) => s.borrarCliente(d, id))
    return datosApp()
  },

  guardarProducto: async (producto) => {
    const guardado = await almacen.modificar((d) => s.guardarProducto(d, producto))
    return { producto: guardado, datos: datosApp() }
  },
  borrarProducto: async (id) => {
    await almacen.modificar((d) => s.borrarProducto(d, id))
    return datosApp()
  },

  guardarDocumento: async (entrada) => {
    const documento = await almacen.modificar((d) => s.guardarDocumento(d, entrada))
    let aviso: string | null = null
    // Si se ha modificado una factura ya emitida, se rehace su PDF con los cambios.
    if (documento.estado === 'emitida') {
      try {
        await generarPdf(documento.id)
      } catch (error) {
        aviso = `Los cambios están guardados, pero no se ha podido rehacer el PDF: ${(error as Error).message}`
      }
    }
    return { documento, datos: datosApp(), aviso }
  },
  borrarDocumento: async (id) => {
    await almacen.modificar((d) => s.borrarDocumento(d, id))
    return datosApp()
  },
  problemasParaEmitir: (id) => almacen.leer((d) => s.problemasParaEmitir(d, buscarDocumento(id))),
  emitirFactura: async (id) => {
    const documento = await almacen.modificar((d) => s.emitirFactura(d, id))
    let pdf: string | null = null
    let errorPdf: string | null = null
    try {
      pdf = await generarPdf(id)
    } catch (error) {
      errorPdf = (error as Error).message
    }
    return { documento, datos: datosApp(), pdf, errorPdf }
  },
  duplicarDocumento: async (id) => {
    const documento = await almacen.modificar((d) => s.duplicarDocumento(d, id))
    return { documento, datos: datosApp() }
  },
  crearRectificativa: async (id) => {
    const documento = await almacen.modificar((d) => s.crearRectificativa(d, id))
    return { documento, datos: datosApp() }
  },
  crearFacturaSenal: async (presupuestoId, modo) => {
    const documento = await almacen.modificar((d) => s.crearFacturaSenal(d, presupuestoId, modo))
    return { documento, datos: datosApp() }
  },
  pasarAFactura: async (id) => {
    const documento = await almacen.modificar((d) => s.pasarAFactura(d, id))
    return { documento, datos: datosApp() }
  },
  marcarCobrada: async (id, cobrada, fecha) => {
    const documento = await almacen.modificar((d) => s.marcarCobrada(d, id, cobrada, fecha))
    return { documento, datos: datosApp() }
  },
  cambiarEstadoPresupuesto: async (id, estado) => {
    const documento = await almacen.modificar((d) => s.cambiarEstadoPresupuesto(d, id, estado))
    return { documento, datos: datosApp() }
  },

  vistaPrevia: (documento) => htmlDe(documento, datosApp()),
  guardarPdf: (id) => generarPdf(id),
  abrirPdf: async (id) => {
    const ruta = await pdfActualizado(id)
    await abrirRuta(ruta)
    return ruta
  },
  imprimir: async (id) => {
    const doc = buscarDocumento(id)
    await imprimirHtml(htmlDe(doc, datosApp()), `${tituloDocumento(doc)} ${doc.codigo ?? ''}`)
    return null
  },
  mostrarEnCarpeta: async (id) => {
    shell.showItemInFolder(await pdfActualizado(id))
    return null
  },
  abrirCarpetaDocumentos: async () => {
    const carpeta = carpetaDocumentos(datosApp().ajustes)
    await fs.mkdir(carpeta, { recursive: true })
    await abrirRuta(carpeta)
    return carpeta
  },
  listadoTrimestral: async (anio, trimestre) => {
    const filas = filasListado(datosApp().documentos, anio, trimestre)
    if (filas.length === 0) {
      throw new s.ErrorUsuario(`No hay facturas emitidas en el ${trimestre}.º trimestre de ${anio}.`)
    }
    const ruta = join(carpetaDocumentos(datosApp().ajustes), 'Listados', `Facturas ${trimestre}T ${anio}.xlsx`)
    await fs.mkdir(dirname(ruta), { recursive: true })
    try {
      await escribirListado(ruta, filas, anio, trimestre)
    } catch (error) {
      mensajeArchivoOcupado(error)
    }
    shell.showItemInFolder(ruta)
    return ruta
  },

  infoCopias: async () => {
    const copias = await listarCopias(CARPETA_COPIAS)
    return { carpetaDatos: CARPETA_DATOS, carpetaCopias: CARPETA_COPIAS, ultimaCopia: copias[0]?.fecha ?? null }
  },
  hacerCopia: () => copiasDeSeguridad(),
  restaurarCopia: async () => {
    const eleccion = await abrirDialogo({
      title: 'Elija la copia de seguridad que quiere recuperar',
      defaultPath: CARPETA_COPIAS,
      filters: [{ name: 'Copias de Romero Factu', extensions: ['json'] }],
      properties: ['openFile']
    })
    if (eleccion.canceled || eleccion.filePaths.length === 0) return null
    let datos: BaseDatos
    try {
      datos = leerArchivoDatos(eleccion.filePaths[0])
    } catch (error) {
      throw new s.ErrorUsuario(`Ese archivo no es una copia válida: ${(error as Error).message}`)
    }
    // Antes de sustituir, se guarda una copia de los datos actuales.
    await almacen.esperar()
    await fs.mkdir(CARPETA_COPIAS, { recursive: true })
    const marca = new Date().toISOString().replace(/[:.]/g, '-')
    await fs.copyFile(RUTA_DATOS, join(CARPETA_COPIAS, `antes-de-restaurar-${marca}.json`))
    await almacen.reemplazar(datos)
    return datosApp()
  },
  elegirCarpeta: async (titulo) => {
    const eleccion = await abrirDialogo({
      title: titulo,
      properties: ['openDirectory', 'createDirectory']
    })
    return eleccion.canceled ? null : (eleccion.filePaths[0] ?? null)
  },
  abrirCarpeta: async (ruta) => {
    await fs.mkdir(ruta, { recursive: true })
    await abrirRuta(ruta)
    return null
  },

  buscarActualizacion: () => buscarActualizacion(),
  instalarActualizacion: async () => {
    if (hayCambiosSinGuardar) {
      throw new s.ErrorUsuario(
        'Antes de actualizar, guarde el documento que está editando (o salga de él sin guardar).'
      )
    }
    await descargarActualizacion((porcentaje) => {
      ventana?.webContents.send('romero:progresoActualizacion', porcentaje)
    })
    // Antes de cerrar para instalar, copia de seguridad del trabajo del día.
    await copiasDeSeguridad().catch((error) => console.error('Copia de seguridad:', error))
    copiaAlSalirHecha = true
    // Un momento para que se vea el aviso de que el programa se va a reiniciar.
    setTimeout(instalarYReiniciar, 2000)
    return null
  }
}

function registrarManejadores(): void {
  for (const [nombre, fn] of Object.entries(manejadores)) {
    ipcMain.handle(`romero:${nombre}`, async (_evento, ...args: unknown[]) => {
      try {
        const datos = await (fn as (...a: unknown[]) => unknown)(...args)
        return { ok: true, datos }
      } catch (error) {
        if (error instanceof s.ErrorUsuario || error instanceof ErrorDatos) {
          return { ok: false, error: error.message }
        }
        console.error(`[${nombre}]`, error)
        return { ok: false, error: `Ha ocurrido un error inesperado: ${(error as Error).message}` }
      }
    })
  }
  ipcMain.handle('romero:version', () => app.getVersion())
  ipcMain.on('romero:cambiosSinGuardar', (_evento, valor: unknown) => {
    hayCambiosSinGuardar = valor === true
  })
}

// ---------------------------------------------------------------------------
// Ventana y arranque
// ---------------------------------------------------------------------------

function crearVentana(): void {
  ventana = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: 'Romero Factu',
    backgroundColor: '#f3f5f8',
    autoHideMenuBar: true,
    icon: join(app.getAppPath(), 'resources', 'icono.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  })

  ventana.once('ready-to-show', () => {
    if (!process.env.ROMERO_FACTU_PRUEBAS) ventana?.maximize()
    ventana?.show()
  })

  // Los enlaces externos se abren en el navegador, nunca dentro del programa.
  ventana.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('mailto:')) shell.openExternal(url)
    return { action: 'deny' }
  })
  ventana.webContents.on('will-navigate', (evento) => evento.preventDefault())

  ventana.on('close', (evento) => {
    if (!hayCambiosSinGuardar || !ventana) return
    const respuesta = dialog.showMessageBoxSync(ventana, {
      type: 'warning',
      title: 'Cambios sin guardar',
      message: 'Hay cambios sin guardar.',
      detail: 'Si sale ahora, se perderán los cambios del documento que está editando.',
      buttons: ['Volver al programa', 'Salir sin guardar'],
      defaultId: 0,
      cancelId: 0,
      noLink: true
    })
    if (respuesta === 0) evento.preventDefault()
  })
  ventana.on('closed', () => {
    ventana = null
  })

  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    ventana.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    ventana.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

/** Abre los datos; si están dañados, ofrece recuperar una copia de seguridad. */
function abrirAlmacen(): Almacen | null {
  try {
    return Almacen.abrir(RUTA_DATOS)
  } catch (error) {
    const respuesta = dialog.showMessageBoxSync({
      type: 'error',
      title: 'Romero Factu',
      message: 'No se han podido leer los datos del programa.',
      detail: `${(error as Error).message}\n\nPuede recuperar una copia de seguridad (se hace una cada día).`,
      buttons: ['Recuperar una copia de seguridad', 'Salir'],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    })
    if (respuesta !== 0) return null
    const eleccion = dialog.showOpenDialogSync({
      title: 'Elija la copia de seguridad',
      defaultPath: CARPETA_COPIAS,
      filters: [{ name: 'Copias de Romero Factu', extensions: ['json'] }],
      properties: ['openFile']
    })
    if (!eleccion?.[0]) return null
    try {
      leerArchivoDatos(eleccion[0])
    } catch (e) {
      dialog.showErrorBox('Romero Factu', `Esa copia tampoco se puede leer: ${(e as Error).message}`)
      return null
    }
    if (existsSync(RUTA_DATOS)) renameSync(RUTA_DATOS, `${RUTA_DATOS}.danado-${Date.now()}`)
    copyFileSync(eleccion[0], RUTA_DATOS)
    return Almacen.abrir(RUTA_DATOS)
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!ventana) return
    if (ventana.isMinimized()) ventana.restore()
    ventana.focus()
  })

  app.whenReady().then(async () => {
    if (app.isPackaged) Menu.setApplicationMenu(null)
    const abierto = abrirAlmacen()
    if (!abierto) {
      app.quit()
      return
    }
    almacen = abierto
    if (!existsSync(RUTA_DATOS)) await almacen.guardarYa()
    registrarManejadores()
    crearVentana()
    // Copia de seguridad del día al abrir el programa.
    copiasDeSeguridad().catch((error) => console.error('Copia de seguridad:', error))
  })

  // Al cerrar, se hace otra copia con el trabajo del día.
  app.on('before-quit', (evento) => {
    if (copiaAlSalirHecha || !almacen) return
    evento.preventDefault()
    copiaAlSalirHecha = true
    copiasAlCerrar()
      .catch((error) => console.error('Copia de seguridad:', error))
      .finally(() => app.quit())
  })

  app.on('window-all-closed', () => {
    app.quit()
  })
}
