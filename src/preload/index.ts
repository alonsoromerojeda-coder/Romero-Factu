// Puente seguro entre la interfaz y el proceso principal.

import { contextBridge, ipcRenderer, webFrame } from 'electron'
import type { ApiRomero } from '@shared/api'

function invocar<T>(nombre: string, ...args: unknown[]): Promise<T> {
  return ipcRenderer.invoke(`romero:${nombre}`, ...args)
}

const api: ApiRomero = {
  cargar: () => invocar('cargar'),
  guardarAjustes: (ajustes) => invocar('guardarAjustes', ajustes),

  guardarCliente: (cliente) => invocar('guardarCliente', cliente),
  borrarCliente: (id) => invocar('borrarCliente', id),

  guardarProducto: (producto) => invocar('guardarProducto', producto),
  borrarProducto: (id) => invocar('borrarProducto', id),

  guardarDocumento: (entrada) => invocar('guardarDocumento', entrada),
  borrarDocumento: (id) => invocar('borrarDocumento', id),
  problemasParaEmitir: (id) => invocar('problemasParaEmitir', id),
  emitirFactura: (id) => invocar('emitirFactura', id),
  duplicarDocumento: (id) => invocar('duplicarDocumento', id),
  crearRectificativa: (id) => invocar('crearRectificativa', id),
  crearFacturaSenal: (presupuestoId, modo) => invocar('crearFacturaSenal', presupuestoId, modo),
  pasarAFactura: (id) => invocar('pasarAFactura', id),
  marcarCobrada: (id, cobrada, fecha) => invocar('marcarCobrada', id, cobrada, fecha),
  cambiarEstadoPresupuesto: (id, estado) => invocar('cambiarEstadoPresupuesto', id, estado),

  vistaPrevia: (documento) => invocar('vistaPrevia', documento),
  guardarPdf: (id) => invocar('guardarPdf', id),
  abrirPdf: (id) => invocar('abrirPdf', id),
  imprimir: (id) => invocar('imprimir', id),
  mostrarEnCarpeta: (id) => invocar('mostrarEnCarpeta', id),
  abrirCarpetaDocumentos: () => invocar('abrirCarpetaDocumentos'),
  listadoTrimestral: (anio, trimestre) => invocar('listadoTrimestral', anio, trimestre),

  infoCopias: () => invocar('infoCopias'),
  hacerCopia: () => invocar('hacerCopia'),
  restaurarCopia: () => invocar('restaurarCopia'),
  elegirCarpeta: (titulo) => invocar('elegirCarpeta', titulo),
  abrirCarpeta: (ruta) => invocar('abrirCarpeta', ruta),

  buscarActualizacion: () => invocar('buscarActualizacion'),
  instalarActualizacion: () => invocar('instalarActualizacion'),
  alProgresoActualizacion: (fn) => {
    const escuchar = (_evento: unknown, porcentaje: number) => fn(porcentaje)
    ipcRenderer.on('romero:progresoActualizacion', escuchar)
    return () => {
      ipcRenderer.removeListener('romero:progresoActualizacion', escuchar)
    }
  },

  version: () => ipcRenderer.invoke('romero:version'),
  zoom: (factor) => webFrame.setZoomFactor(factor),
  cambiosSinGuardar: (hay) => ipcRenderer.send('romero:cambiosSinGuardar', hay)
}

contextBridge.exposeInMainWorld('api', api)
