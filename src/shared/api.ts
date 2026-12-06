// Funciones que la interfaz puede pedir al proceso principal (ver src/preload).

import type {
  Ajustes,
  Cliente,
  Documento,
  DocumentoEntrada,
  EstadoDocumento,
  InfoCopias,
  ModoSenal,
  Producto,
  Resultado
} from './tipos'

export interface DatosApp {
  ajustes: Ajustes
  clientes: Cliente[]
  productos: Producto[]
  documentos: Documento[]
}

export interface ConDocumento {
  documento: Documento
  datos: DatosApp
  /** Aviso para el usuario aunque todo se haya guardado (por ejemplo, si no se pudo rehacer el PDF). */
  aviso?: string | null
}

export interface ResultadoEmision extends ConDocumento {
  pdf: string | null
  errorPdf: string | null
}

export interface EstadoActualizacion {
  /** Versión instalada. */
  actual: string
  /** Versión nueva que se puede instalar, o null si ya tiene la última. */
  nueva: string | null
  /** true en la copia de desarrollo o de pruebas, que no busca actualizaciones. */
  desactivadas: boolean
}

export interface ResultadoCopia {
  local: string
  extra: string | null
  errorExtra: string | null
}

export interface ApiRomero {
  cargar(): Promise<Resultado<DatosApp>>
  guardarAjustes(ajustes: Ajustes): Promise<Resultado<DatosApp>>

  guardarCliente(cliente: Partial<Cliente>): Promise<Resultado<{ cliente: Cliente; datos: DatosApp }>>
  borrarCliente(id: string): Promise<Resultado<DatosApp>>

  guardarProducto(producto: Partial<Producto>): Promise<Resultado<{ producto: Producto; datos: DatosApp }>>
  borrarProducto(id: string): Promise<Resultado<DatosApp>>

  guardarDocumento(entrada: DocumentoEntrada): Promise<Resultado<ConDocumento>>
  borrarDocumento(id: string): Promise<Resultado<DatosApp>>
  problemasParaEmitir(id: string): Promise<Resultado<string[]>>
  emitirFactura(id: string): Promise<Resultado<ResultadoEmision>>
  duplicarDocumento(id: string): Promise<Resultado<ConDocumento>>
  crearRectificativa(id: string): Promise<Resultado<ConDocumento>>
  crearFacturaSenal(presupuestoId: string, modo: ModoSenal): Promise<Resultado<ConDocumento>>
  pasarAFactura(id: string): Promise<Resultado<ConDocumento>>
  marcarCobrada(id: string, cobrada: boolean, fecha: string | null): Promise<Resultado<ConDocumento>>
  cambiarEstadoPresupuesto(id: string, estado: EstadoDocumento): Promise<Resultado<ConDocumento>>

  /** HTML del documento para la vista previa (vale también para borradores sin guardar). */
  vistaPrevia(documento: Documento): Promise<Resultado<string>>
  /** Crea (o vuelve a crear) el PDF de un documento guardado y devuelve su ruta. */
  guardarPdf(id: string): Promise<Resultado<string>>
  abrirPdf(id: string): Promise<Resultado<string>>
  imprimir(id: string): Promise<Resultado<null>>
  mostrarEnCarpeta(id: string): Promise<Resultado<null>>
  abrirCarpetaDocumentos(): Promise<Resultado<string>>
  listadoTrimestral(anio: number, trimestre: number): Promise<Resultado<string>>

  infoCopias(): Promise<Resultado<InfoCopias>>
  hacerCopia(): Promise<Resultado<ResultadoCopia>>
  /** Pide un archivo de copia y lo restaura. null si se cancela. */
  restaurarCopia(): Promise<Resultado<DatosApp | null>>
  elegirCarpeta(titulo: string): Promise<Resultado<string | null>>
  abrirCarpeta(ruta: string): Promise<Resultado<null>>

  /** Mira en internet si hay una versión nueva del programa. */
  buscarActualizacion(): Promise<Resultado<EstadoActualizacion>>
  /**
   * Descarga la versión nueva, hace copia de seguridad y reinicia el programa para
   * instalarla. Mientras descarga avisa con `alProgresoActualizacion`.
   */
  instalarActualizacion(): Promise<Resultado<null>>
  /** Avisa del porcentaje descargado de la actualización. Devuelve la función para dejar de escuchar. */
  alProgresoActualizacion(fn: (porcentaje: number) => void): () => void

  version(): Promise<string>
  /** Tamaño de todo (letra incluida): 1 = normal. */
  zoom(factor: number): void
  /** Avisa al proceso principal de que hay cambios sin guardar (para avisar al cerrar). */
  cambiosSinGuardar(hay: boolean): void
}
