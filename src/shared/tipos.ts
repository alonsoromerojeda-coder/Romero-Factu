// Tipos de datos compartidos entre el proceso principal y la interfaz.

export type TipoDocumento = 'factura' | 'proforma' | 'presupuesto' | 'rectificativa'

/**
 * - Facturas y rectificativas: 'borrador' (se puede cambiar) → 'emitida' (bloqueada).
 * - Presupuestos: 'pendiente' | 'aceptado' | 'rechazado' | 'facturado'.
 * - Proformas: 'pendiente' | 'facturado'.
 */
export type EstadoDocumento =
  | 'borrador'
  | 'emitida'
  | 'pendiente'
  | 'aceptado'
  | 'rechazado'
  | 'facturado'

export type ClaveSerie = 'factura' | 'rectificativa' | 'proforma' | 'presupuesto'

export interface DatosCliente {
  nombre: string
  nif: string
  direccion: string
  cp: string
  poblacion: string
  provincia: string
  telefono: string
  email: string
}

export interface Cliente extends DatosCliente {
  id: string
  notas: string
  creado: string
  actualizado: string
}

export interface Producto {
  id: string
  nombre: string
  descripcion: string
  unidad: string
  /** Precio por unidad, sin IVA. */
  precio: number
  /** Porcentaje de IVA (21, 10, 4, 0). */
  iva: number
  creado: string
  actualizado: string
}

export interface Linea {
  id: string
  productoId: string | null
  concepto: string
  detalle: string
  cantidad: number
  unidad: string
  /** Precio por unidad, sin IVA. */
  precio: number
  /** Descuento en porcentaje. */
  descuento: number
  iva: number
}

export interface DatosEmpresa {
  nombreComercial: string
  /** Nombre y apellidos del autónomo o razón social. */
  titular: string
  nif: string
  direccion: string
  cp: string
  poblacion: string
  provincia: string
  telefono: string
  email: string
  web: string
  iban: string
  /** Código SWIFT/BIC del banco. */
  swift: string
  /** Imagen del logo como data URL (PNG), o null si no hay logo. */
  logo: string | null
  /** Texto legal que aparece al pie de todos los documentos. */
  textoPie: string
}

export interface Serie {
  prefijo: string
  /** Próximo número a usar, por año ("2026": 15). */
  siguiente: Record<string, number>
}

export interface Ajustes {
  empresa: DatosEmpresa
  ivaPorDefecto: number
  formaPagoPorDefecto: string
  validezPresupuestoDias: number
  condicionesPresupuesto: string
  porcentajeSenal: number
  series: Record<ClaveSerie, Serie>
  /** Carpeta donde se guardan los PDF. null = Documentos/Romero Factu. */
  carpetaPdf: string | null
  /** Carpeta extra para copias de seguridad (Google Drive, USB…). */
  carpetaCopias: string | null
}

export interface Numeracion {
  serie: ClaveSerie
  anio: number
  numero: number
}

export interface Documento {
  id: string
  tipo: TipoDocumento
  estado: EstadoDocumento
  /** Se asigna al guardar (presupuestos y proformas) o al emitir (facturas). */
  numeracion: Numeracion | null
  codigo: string | null
  /** Fecha del documento (AAAA-MM-DD). */
  fecha: string
  clienteId: string | null
  /** Copia de los datos del cliente tal y como aparecen en el documento. */
  cliente: DatosCliente
  lineas: Linea[]
  observaciones: string
  formaPago: string
  /** Solo presupuestos. */
  validezDias: number
  condiciones: string
  /** Presupuesto o proforma del que sale esta factura. */
  origenId: string | null
  /** Factura que se ha hecho a partir de este presupuesto o proforma. */
  facturaId: string | null
  /** Solo rectificativas: factura que se rectifica. */
  rectificaId: string | null
  motivoRectificacion: string
  /** Factura de señal (anticipo) de un presupuesto. */
  esAnticipo: boolean
  anticipoDe: string | null
  /** Facturas de señal que se descuentan en esta factura. */
  anticiposDescontados: string[]
  cobrada: boolean
  fechaCobro: string | null
  /** Copia de los datos de la empresa en el momento de emitir (sin logo). */
  emisor: DatosEmpresa | null
  emitidaEn: string | null
  creado: string
  actualizado: string
}

export interface BaseDatos {
  version: number
  ajustes: Ajustes
  clientes: Cliente[]
  productos: Producto[]
  documentos: Documento[]
}

/** Lo que la interfaz envía al guardar un documento. */
export interface DocumentoEntrada {
  id?: string
  tipo: TipoDocumento
  fecha: string
  /** null = cliente nuevo (se crea en Clientes al guardar). */
  clienteId: string | null
  cliente: DatosCliente
  lineas: Linea[]
  observaciones: string
  formaPago: string
  validezDias?: number
  condiciones?: string
  motivoRectificacion?: string
}

export type ModoSenal = { tipo: 'porcentaje'; valor: number } | { tipo: 'importe'; valor: number }

export interface InfoCopias {
  carpetaDatos: string
  carpetaCopias: string
  ultimaCopia: string | null
}

export type Resultado<T> = { ok: true; datos: T } | { ok: false; error: string }
