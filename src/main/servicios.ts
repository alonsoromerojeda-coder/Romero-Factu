// Operaciones del programa sobre la base de datos.
// No dependen de Electron, así que se pueden probar con tests normales.

import { basesSenal, calcularTotales, importeLinea, lineaVacia } from '@shared/calculos'
import {
  anioDe,
  esFechaValida,
  euros,
  fecha,
  hoy,
  normalizarTexto,
  porcentaje,
  sumarDias
} from '@shared/formato'
import { normalizarNif } from '@shared/nif'
import { formatearCodigo, maximoUsado, NOMBRE_SERIE, proximoNumero } from '@shared/numeracion'
import type {
  Ajustes,
  BaseDatos,
  ClaveSerie,
  Cliente,
  DatosCliente,
  DatosEmpresa,
  Documento,
  DocumentoEntrada,
  EstadoDocumento,
  Linea,
  ModoSenal,
  Producto,
  TipoDocumento
} from '@shared/tipos'
import { nuevoId } from '@shared/valores'

/** Error con un mensaje pensado para enseñárselo al usuario tal cual. */
export class ErrorUsuario extends Error {}

const TIPOS: TipoDocumento[] = ['factura', 'proforma', 'presupuesto', 'rectificativa']

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : ''
}

function numero(valor: unknown, porDefecto = 0): number {
  const n = typeof valor === 'number' ? valor : Number(valor)
  return Number.isFinite(n) ? n : porDefecto
}

function buscar<T extends { id: string }>(lista: T[], id: string | null | undefined): T | undefined {
  return id ? lista.find((x) => x.id === id) : undefined
}

function documento(d: BaseDatos, id: string): Documento {
  const doc = buscar(d.documentos, id)
  if (!doc) throw new ErrorUsuario('Ese documento ya no existe.')
  return doc
}

function datosCliente(c: Partial<DatosCliente>): DatosCliente {
  return {
    nombre: texto(c.nombre),
    nif: texto(c.nif).toUpperCase(),
    direccion: texto(c.direccion),
    cp: texto(c.cp),
    poblacion: texto(c.poblacion),
    provincia: texto(c.provincia),
    telefono: texto(c.telefono),
    email: texto(c.email)
  }
}

function copiarDatosCliente(c: DatosCliente): DatosCliente {
  return datosCliente(c)
}

function esFacturaEmitida(doc: Documento): boolean {
  return doc.estado === 'emitida'
}

// ---------------------------------------------------------------------------
// Clientes
// ---------------------------------------------------------------------------

export function clienteConNif(d: BaseDatos, nif: string, excepto?: string): Cliente | undefined {
  const buscado = normalizarNif(nif)
  if (!buscado) return undefined
  return d.clientes.find((c) => c.id !== excepto && normalizarNif(c.nif) === buscado)
}

export function guardarCliente(
  d: BaseDatos,
  entrada: Partial<Cliente>,
  ahora: Date = new Date()
): Cliente {
  const datos = datosCliente(entrada)
  if (!datos.nombre) throw new ErrorUsuario('Escriba el nombre del cliente.')
  const repetido = clienteConNif(d, datos.nif, entrada.id)
  if (repetido) {
    throw new ErrorUsuario(`Ya hay un cliente con el NIF ${datos.nif}: ${repetido.nombre}.`)
  }
  const marca = ahora.toISOString()
  if (entrada.id) {
    const existente = buscar(d.clientes, entrada.id)
    if (!existente) throw new ErrorUsuario('Ese cliente ya no existe.')
    Object.assign(existente, datos, { notas: texto(entrada.notas), actualizado: marca })
    // Los documentos que aún se pueden cambiar recogen los datos corregidos.
    for (const doc of d.documentos) {
      if (doc.clienteId === existente.id && !esFacturaEmitida(doc)) {
        doc.cliente = copiarDatosCliente(existente)
      }
    }
    return existente
  }
  const nuevo: Cliente = {
    id: nuevoId(),
    ...datos,
    notas: texto(entrada.notas),
    creado: marca,
    actualizado: marca
  }
  d.clientes.push(nuevo)
  return nuevo
}

export function borrarCliente(d: BaseDatos, id: string): void {
  d.clientes = d.clientes.filter((c) => c.id !== id)
  for (const doc of d.documentos) {
    if (doc.clienteId === id) doc.clienteId = null
  }
}

// ---------------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------------

export function guardarProducto(
  d: BaseDatos,
  entrada: Partial<Producto>,
  ahora: Date = new Date()
): Producto {
  const nombre = texto(entrada.nombre)
  if (!nombre) throw new ErrorUsuario('Escriba el nombre del producto.')
  const precio = numero(entrada.precio, NaN)
  if (!Number.isFinite(precio)) throw new ErrorUsuario('Escriba el precio del producto.')
  const iva = numero(entrada.iva, 21)
  if (iva < 0 || iva > 100) throw new ErrorUsuario('El IVA tiene que estar entre 0 y 100.')
  const clave = normalizarTexto(nombre).replace(/\s+/g, ' ')
  const repetido = d.productos.find(
    (p) => p.id !== entrada.id && normalizarTexto(p.nombre).replace(/\s+/g, ' ') === clave
  )
  if (repetido) throw new ErrorUsuario(`Ya hay un producto llamado «${repetido.nombre}».`)

  const datos = {
    nombre,
    descripcion: texto(entrada.descripcion),
    unidad: texto(entrada.unidad) || 'ud',
    precio,
    iva
  }
  const marca = ahora.toISOString()
  if (entrada.id) {
    const existente = buscar(d.productos, entrada.id)
    if (!existente) throw new ErrorUsuario('Ese producto ya no existe.')
    Object.assign(existente, datos, { actualizado: marca })
    return existente
  }
  const nuevo: Producto = { id: nuevoId(), ...datos, creado: marca, actualizado: marca }
  d.productos.push(nuevo)
  return nuevo
}

export function borrarProducto(d: BaseDatos, id: string): void {
  d.productos = d.productos.filter((p) => p.id !== id)
}

// ---------------------------------------------------------------------------
// Ajustes
// ---------------------------------------------------------------------------

function limpiarEmpresa(e: Partial<DatosEmpresa>): DatosEmpresa {
  return {
    nombreComercial: texto(e.nombreComercial),
    titular: texto(e.titular),
    nif: texto(e.nif).toUpperCase(),
    direccion: texto(e.direccion),
    cp: texto(e.cp),
    poblacion: texto(e.poblacion),
    provincia: texto(e.provincia),
    telefono: texto(e.telefono),
    email: texto(e.email),
    web: texto(e.web),
    iban: texto(e.iban).toUpperCase(),
    swift: texto(e.swift).toUpperCase(),
    logo: typeof e.logo === 'string' && e.logo.startsWith('data:image/') ? e.logo : null,
    textoPie: typeof e.textoPie === 'string' ? e.textoPie.trim() : ''
  }
}

export function guardarAjustes(d: BaseDatos, entrada: Ajustes): Ajustes {
  const iva = numero(entrada.ivaPorDefecto, NaN)
  if (!(iva >= 0 && iva <= 100)) throw new ErrorUsuario('El IVA por defecto tiene que estar entre 0 y 100.')
  const validez = Math.round(numero(entrada.validezPresupuestoDias, NaN))
  if (!(validez >= 0)) throw new ErrorUsuario('La validez de los presupuestos tiene que ser un número de días.')
  const senal = numero(entrada.porcentajeSenal, NaN)
  if (!(senal > 0 && senal <= 100)) throw new ErrorUsuario('La señal por defecto tiene que estar entre 1 y 100 %.')

  const series = {} as Ajustes['series']
  for (const clave of Object.keys(d.ajustes.series) as ClaveSerie[]) {
    const serie = entrada.series?.[clave] ?? d.ajustes.series[clave]
    const prefijo = texto(serie.prefijo).toUpperCase()
    if (!/^[A-Z0-9]{0,8}$/.test(prefijo)) {
      throw new ErrorUsuario(
        `El prefijo de ${NOMBRE_SERIE[clave]} solo puede tener letras y números (máximo 8).`
      )
    }
    const siguiente: Record<string, number> = {}
    for (const [anio, valor] of Object.entries(serie.siguiente ?? {})) {
      const n = Math.round(numero(valor, NaN))
      if (!(n >= 1)) {
        throw new ErrorUsuario(`El próximo número de ${NOMBRE_SERIE[clave]} tiene que ser 1 o más.`)
      }
      const usado = maximoUsado(d.documentos, clave, Number(anio))
      if (n <= usado) {
        const codigo = formatearCodigo(prefijo, Number(anio), usado)
        throw new ErrorUsuario(
          `El próximo número de ${NOMBRE_SERIE[clave]} no puede ser ${n}: ya existe el ${codigo}.`
        )
      }
      siguiente[anio] = n
    }
    series[clave] = { prefijo, siguiente }
  }

  d.ajustes = {
    empresa: limpiarEmpresa(entrada.empresa ?? d.ajustes.empresa),
    ivaPorDefecto: iva,
    formaPagoPorDefecto: texto(entrada.formaPagoPorDefecto),
    validezPresupuestoDias: validez,
    condicionesPresupuesto:
      typeof entrada.condicionesPresupuesto === 'string' ? entrada.condicionesPresupuesto.trim() : '',
    porcentajeSenal: senal,
    series,
    carpetaPdf: texto(entrada.carpetaPdf) || null,
    carpetaCopias: texto(entrada.carpetaCopias) || null
  }
  return d.ajustes
}

/** Datos de la empresa que una factura necesita sí o sí. */
export function datosEmpresaQueFaltan(e: DatosEmpresa): string[] {
  const faltan: string[] = []
  if (!e.titular && !e.nombreComercial) faltan.push('el nombre o razón social')
  if (!e.nif) faltan.push('el NIF')
  if (!e.direccion) faltan.push('la dirección')
  if (!e.cp) faltan.push('el código postal')
  if (!e.poblacion) faltan.push('la población')
  return faltan
}

// ---------------------------------------------------------------------------
// Documentos
// ---------------------------------------------------------------------------

function estadoInicial(tipo: TipoDocumento): EstadoDocumento {
  return tipo === 'factura' || tipo === 'rectificativa' ? 'borrador' : 'pendiente'
}

function documentoNuevo(d: BaseDatos, tipo: TipoDocumento, ahora: Date): Documento {
  const marca = ahora.toISOString()
  return {
    id: nuevoId(),
    tipo,
    estado: estadoInicial(tipo),
    numeracion: null,
    codigo: null,
    fecha: hoy(ahora),
    clienteId: null,
    cliente: datosCliente({}),
    lineas: [],
    observaciones: '',
    formaPago: d.ajustes.formaPagoPorDefecto,
    validezDias: tipo === 'presupuesto' ? d.ajustes.validezPresupuestoDias : 0,
    condiciones: tipo === 'presupuesto' ? d.ajustes.condicionesPresupuesto : '',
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
    creado: marca,
    actualizado: marca
  }
}

function asignarNumero(d: BaseDatos, doc: Documento, serie: ClaveSerie): void {
  const anio = anioDe(doc.fecha)
  const n = proximoNumero(d.ajustes, d.documentos, serie, anio)
  doc.numeracion = { serie, anio, numero: n }
  doc.codigo = formatearCodigo(d.ajustes.series[serie].prefijo, anio, n)
  d.ajustes.series[serie].siguiente[String(anio)] = n + 1
}

function limpiarLinea(l: Partial<Linea>): Linea {
  const descuento = numero(l.descuento)
  return {
    id: texto(l.id) || nuevoId(),
    productoId: texto(l.productoId) || null,
    concepto: texto(l.concepto),
    detalle: typeof l.detalle === 'string' ? l.detalle.trim() : '',
    cantidad: numero(l.cantidad),
    unidad: texto(l.unidad) || 'ud',
    precio: numero(l.precio),
    descuento: Math.min(100, Math.max(0, descuento)),
    iva: Math.min(100, Math.max(0, numero(l.iva, 21)))
  }
}

function copiarLineas(lineas: Linea[], signo = 1): Linea[] {
  return lineas.map((l) => ({ ...l, id: nuevoId(), cantidad: l.cantidad * signo }))
}

/** Vincula el documento con un cliente de la lista o crea el cliente nuevo. */
function resolverCliente(
  d: BaseDatos,
  doc: Documento,
  clienteId: string | null,
  datos: DatosCliente,
  ahora: Date
): void {
  const existente = buscar(d.clientes, clienteId)
  if (existente) {
    doc.clienteId = existente.id
    doc.cliente = copiarDatosCliente(existente)
    return
  }
  const limpio = datosCliente(datos)
  if (!limpio.nombre) {
    throw new ErrorUsuario('Elija un cliente de la lista o escriba los datos del cliente nuevo.')
  }
  const mismoNif = clienteConNif(d, limpio.nif)
  const cliente = mismoNif ?? guardarCliente(d, limpio, ahora)
  doc.clienteId = cliente.id
  doc.cliente = copiarDatosCliente(cliente)
}

export function guardarDocumento(
  d: BaseDatos,
  entrada: DocumentoEntrada,
  ahora: Date = new Date()
): Documento {
  if (!TIPOS.includes(entrada.tipo)) throw new ErrorUsuario('Tipo de documento desconocido.')
  if (!esFechaValida(entrada.fecha)) throw new ErrorUsuario('La fecha no es correcta.')

  let doc: Documento
  const esNuevo = !entrada.id
  if (entrada.id) {
    doc = documento(d, entrada.id)
    if (doc.tipo !== entrada.tipo) throw new ErrorUsuario('No se puede cambiar el tipo de un documento ya guardado.')
    // Las facturas emitidas se pueden modificar (conservan su número), pero la fecha tiene
    // que seguir en orden con las demás facturas de la serie.
    if (esFacturaEmitida(doc)) comprobarFechaDeFacturaEmitida(d, doc, entrada.fecha)
  } else {
    if (entrada.tipo === 'rectificativa') {
      throw new ErrorUsuario('Las rectificativas se hacen desde la factura que se quiere corregir.')
    }
    doc = documentoNuevo(d, entrada.tipo, ahora)
  }

  resolverCliente(d, doc, entrada.clienteId, entrada.cliente, ahora)
  doc.fecha = entrada.fecha
  doc.lineas = (entrada.lineas ?? []).map(limpiarLinea).filter((l) => !lineaVacia(l))
  doc.observaciones = typeof entrada.observaciones === 'string' ? entrada.observaciones.trim() : ''
  doc.formaPago = texto(entrada.formaPago)
  if (doc.tipo === 'presupuesto') {
    doc.validezDias = Math.max(0, Math.round(numero(entrada.validezDias, d.ajustes.validezPresupuestoDias)))
    doc.condiciones = typeof entrada.condiciones === 'string' ? entrada.condiciones.trim() : ''
  }
  if (doc.tipo === 'rectificativa') {
    doc.motivoRectificacion = texto(entrada.motivoRectificacion)
  }
  doc.actualizado = ahora.toISOString()

  if (esFacturaEmitida(doc)) {
    const problemas = problemasDeFactura(d, doc, ahora)
    if (problemas.length > 0) throw new ErrorUsuario(problemas.join('\n'))
    doc.emisor = { ...d.ajustes.empresa, logo: null }
  }

  if (esNuevo) {
    if (doc.tipo === 'presupuesto' || doc.tipo === 'proforma') asignarNumero(d, doc, doc.tipo)
    d.documentos.push(doc)
  }
  return doc
}

function ultimaEmitida(d: BaseDatos, serie: ClaveSerie, anio: number): Documento | undefined {
  let ultima: Documento | undefined
  for (const doc of d.documentos) {
    const n = doc.numeracion
    if (doc.estado === 'emitida' && n && n.serie === serie && n.anio === anio) {
      if (!ultima || n.numero > (ultima.numeracion?.numero ?? 0)) ultima = doc
    }
  }
  return ultima
}

/** Facturas emitidas justo antes y justo después de esta, en su serie y año. */
function facturasVecinas(d: BaseDatos, doc: Documento): { anterior?: Documento; siguiente?: Documento } {
  const n = doc.numeracion
  if (!n) return {}
  let anterior: Documento | undefined
  let siguiente: Documento | undefined
  for (const x of d.documentos) {
    const m = x.numeracion
    if (x === doc || x.estado !== 'emitida' || !m || m.serie !== n.serie || m.anio !== n.anio) continue
    if (m.numero < n.numero && (!anterior || m.numero > (anterior.numeracion?.numero ?? 0))) anterior = x
    if (m.numero > n.numero && (!siguiente || m.numero < (siguiente.numeracion?.numero ?? Infinity))) siguiente = x
  }
  return { anterior, siguiente }
}

/** Al modificar una factura emitida, su fecha no puede cambiar de año ni desordenarse. */
function comprobarFechaDeFacturaEmitida(d: BaseDatos, doc: Documento, nuevaFecha: string): void {
  const anio = doc.numeracion?.anio
  if (anio && anioDe(nuevaFecha) !== anio) {
    throw new ErrorUsuario(`La fecha tiene que ser del año ${anio}, como el número de la factura (${doc.codigo}).`)
  }
  const { anterior, siguiente } = facturasVecinas(d, doc)
  if (anterior && nuevaFecha < anterior.fecha) {
    throw new ErrorUsuario(
      `La fecha no puede ser anterior a la de la factura ${anterior.codigo} (${fecha(anterior.fecha)}): las facturas tienen que ir en orden de fecha.`
    )
  }
  if (siguiente && nuevaFecha > siguiente.fecha) {
    throw new ErrorUsuario(
      `La fecha no puede ser posterior a la de la factura ${siguiente.codigo} (${fecha(siguiente.fecha)}): las facturas tienen que ir en orden de fecha.`
    )
  }
}

/** Lo que una factura necesita para ser válida (cliente, líneas, datos de la empresa…). */
function problemasDeFactura(d: BaseDatos, doc: Documento, ahora: Date): string[] {
  const problemas: string[] = []
  const faltan = datosEmpresaQueFaltan(d.ajustes.empresa)
  if (faltan.length > 0) {
    problemas.push(`Faltan datos de la empresa en la pestaña Datos: ${faltan.join(', ')}.`)
  }
  if (!doc.cliente.nombre) problemas.push('Falta el nombre del cliente.')
  if (!doc.cliente.nif) problemas.push('Falta el NIF del cliente (en una factura es obligatorio).')
  const lineas = doc.lineas.filter((l) => !lineaVacia(l))
  if (lineas.length === 0) problemas.push('La factura no tiene ninguna línea.')
  if (lineas.some((l) => !l.concepto)) problemas.push('Hay una línea sin concepto.')
  const totales = calcularTotales(lineas)
  if (doc.tipo === 'factura' && totales.total < 0) {
    problemas.push('El total de la factura no puede ser negativo.')
  }
  if (doc.fecha > sumarDias(hoy(ahora), 60)) {
    problemas.push(`La fecha ${fecha(doc.fecha)} está muy lejos en el futuro. Revísela.`)
  }
  return problemas
}

/** Comprueba que la factura se puede emitir. Devuelve la lista de problemas. */
export function problemasParaEmitir(d: BaseDatos, doc: Documento, ahora: Date = new Date()): string[] {
  const problemas = problemasDeFactura(d, doc, ahora)
  if (doc.tipo === 'rectificativa') {
    const original = buscar(d.documentos, doc.rectificaId)
    if (!original || original.estado !== 'emitida') {
      problemas.push('No se encuentra la factura que se rectifica.')
    } else if (doc.fecha < original.fecha) {
      problemas.push('La rectificativa no puede tener una fecha anterior a la de la factura que corrige.')
    }
  }
  const ultima = ultimaEmitida(d, doc.tipo === 'rectificativa' ? 'rectificativa' : 'factura', anioDe(doc.fecha))
  if (ultima && doc.fecha < ultima.fecha) {
    problemas.push(
      `La fecha (${fecha(doc.fecha)}) es anterior a la de la última factura emitida, ` +
        `${ultima.codigo} (${fecha(ultima.fecha)}). Las facturas tienen que ir en orden de fecha.`
    )
  }
  return problemas
}

export function emitirFactura(d: BaseDatos, id: string, ahora: Date = new Date()): Documento {
  const doc = documento(d, id)
  if (doc.tipo !== 'factura' && doc.tipo !== 'rectificativa') {
    throw new ErrorUsuario('Solo se emiten las facturas. Los presupuestos y proformas se guardan sin más.')
  }
  if (doc.estado === 'emitida') throw new ErrorUsuario('Esta factura ya está emitida.')
  const problemas = problemasParaEmitir(d, doc, ahora)
  if (problemas.length > 0) throw new ErrorUsuario(problemas.join('\n'))

  asignarNumero(d, doc, doc.tipo === 'rectificativa' ? 'rectificativa' : 'factura')
  doc.lineas = doc.lineas.filter((l) => !lineaVacia(l))
  doc.estado = 'emitida'
  doc.emitidaEn = ahora.toISOString()
  doc.emisor = { ...d.ajustes.empresa, logo: null }
  doc.actualizado = ahora.toISOString()
  return doc
}

export function borrarDocumento(d: BaseDatos, id: string): void {
  const doc = buscar(d.documentos, id)
  if (!doc) return
  if (esFacturaEmitida(doc)) {
    throw new ErrorUsuario(
      'Una factura emitida no se puede borrar. Si hay algún error, pulse «Modificar factura».'
    )
  }
  if (doc.tipo === 'presupuesto') {
    const senales = d.documentos.filter((x) => x.anticipoDe === doc.id && x.estado === 'emitida')
    if (senales.length > 0) {
      throw new ErrorUsuario(
        `Este presupuesto no se puede borrar porque tiene facturas de señal emitidas (${senales
          .map((s) => s.codigo)
          .join(', ')}).`
      )
    }
  }
  const origen = buscar(d.documentos, doc.origenId)
  if (origen && origen.facturaId === doc.id) {
    origen.facturaId = null
    origen.estado = origen.tipo === 'presupuesto' ? 'aceptado' : 'pendiente'
  }
  d.documentos = d.documentos.filter((x) => x.id !== id)
}

export function duplicarDocumento(d: BaseDatos, id: string, ahora: Date = new Date()): Documento {
  const original = documento(d, id)
  if (original.tipo === 'rectificativa') {
    throw new ErrorUsuario('Las facturas rectificativas no se pueden duplicar.')
  }
  const doc = documentoNuevo(d, original.tipo, ahora)
  doc.clienteId = buscar(d.clientes, original.clienteId) ? original.clienteId : null
  doc.cliente = copiarDatosCliente(original.cliente)
  doc.lineas = copiarLineas(original.lineas)
  doc.observaciones = original.observaciones
  doc.formaPago = original.formaPago
  if (doc.tipo === 'presupuesto') {
    doc.validezDias = original.validezDias
    doc.condiciones = original.condiciones
  }
  if (doc.tipo === 'presupuesto' || doc.tipo === 'proforma') asignarNumero(d, doc, doc.tipo)
  d.documentos.push(doc)
  return doc
}

export function crearRectificativa(d: BaseDatos, id: string, ahora: Date = new Date()): Documento {
  const original = documento(d, id)
  if (original.tipo !== 'factura' || original.estado !== 'emitida') {
    throw new ErrorUsuario('Solo se pueden rectificar facturas ya emitidas.')
  }
  const borrador = d.documentos.find(
    (x) => x.tipo === 'rectificativa' && x.rectificaId === original.id && x.estado === 'borrador'
  )
  if (borrador) return borrador

  const doc = documentoNuevo(d, 'rectificativa', ahora)
  doc.clienteId = buscar(d.clientes, original.clienteId) ? original.clienteId : null
  doc.cliente = copiarDatosCliente(original.cliente)
  doc.lineas = copiarLineas(original.lineas, -1)
  doc.formaPago = original.formaPago
  doc.rectificaId = original.id
  if (doc.fecha < original.fecha) doc.fecha = original.fecha
  d.documentos.push(doc)
  return doc
}

export function crearFacturaSenal(
  d: BaseDatos,
  presupuestoId: string,
  modo: ModoSenal,
  ahora: Date = new Date()
): Documento {
  const p = documento(d, presupuestoId)
  if (p.tipo !== 'presupuesto') throw new ErrorUsuario('La señal se cobra a partir de un presupuesto.')
  if (p.estado === 'facturado') throw new ErrorUsuario('Este presupuesto ya está pasado a factura.')
  const bases = basesSenal(p.lineas, modo)
  const total = calcularTotales(p.lineas).total
  const detalle =
    modo.tipo === 'porcentaje'
      ? `${porcentaje(modo.valor)} del presupuesto (total ${euros(total)})`
      : `${euros(modo.valor)} (IVA incluido) a cuenta de un total de ${euros(total)}`

  const doc = documentoNuevo(d, 'factura', ahora)
  doc.clienteId = buscar(d.clientes, p.clienteId) ? p.clienteId : null
  doc.cliente = copiarDatosCliente(p.cliente)
  doc.esAnticipo = true
  doc.anticipoDe = p.id
  doc.formaPago = p.formaPago || d.ajustes.formaPagoPorDefecto
  doc.lineas = bases.map((b) => ({
    id: nuevoId(),
    productoId: null,
    concepto:
      `Señal a cuenta del presupuesto ${p.codigo ?? ''}`.trim() +
      (bases.length > 1 ? ` (IVA ${porcentaje(b.iva)})` : ''),
    detalle,
    cantidad: 1,
    unidad: 'ud',
    precio: b.base,
    descuento: 0,
    iva: b.iva
  }))
  if (p.estado === 'pendiente' || p.estado === 'rechazado') p.estado = 'aceptado'
  d.documentos.push(doc)
  return doc
}

/** Facturas de señal de un presupuesto que todavía no se han descontado. */
export function senalesPendientesDeDescontar(d: BaseDatos, presupuestoId: string): Documento[] {
  const descontadas = new Set(d.documentos.flatMap((x) => x.anticiposDescontados))
  const anuladas = new Set(
    d.documentos.filter((x) => x.tipo === 'rectificativa' && x.estado === 'emitida').map((x) => x.rectificaId)
  )
  return d.documentos.filter(
    (x) =>
      x.esAnticipo &&
      x.anticipoDe === presupuestoId &&
      x.estado === 'emitida' &&
      !descontadas.has(x.id) &&
      !anuladas.has(x.id)
  )
}

export function pasarAFactura(d: BaseDatos, origenId: string, ahora: Date = new Date()): Documento {
  const origen = documento(d, origenId)
  if (origen.tipo !== 'presupuesto' && origen.tipo !== 'proforma') {
    throw new ErrorUsuario('Solo se pueden pasar a factura los presupuestos y las proformas.')
  }
  const yaHecha = buscar(d.documentos, origen.facturaId)
  if (yaHecha) return yaHecha
  if (origen.lineas.length === 0) throw new ErrorUsuario('El documento no tiene ninguna línea.')

  const senalSinEmitir = d.documentos.find(
    (x) => x.esAnticipo && x.anticipoDe === origen.id && x.estado === 'borrador'
  )
  if (senalSinEmitir) {
    throw new ErrorUsuario(
      'Hay una factura de señal de este presupuesto sin emitir. Emítala (o bórrela) antes de pasar el presupuesto a factura.'
    )
  }

  const doc = documentoNuevo(d, 'factura', ahora)
  doc.clienteId = buscar(d.clientes, origen.clienteId) ? origen.clienteId : null
  doc.cliente = copiarDatosCliente(origen.cliente)
  doc.lineas = copiarLineas(origen.lineas)
  doc.observaciones = origen.observaciones
  doc.formaPago = origen.formaPago
  doc.origenId = origen.id

  const senales = origen.tipo === 'presupuesto' ? senalesPendientesDeDescontar(d, origen.id) : []
  for (const senal of senales) {
    for (const l of senal.lineas) {
      doc.lineas.push({
        id: nuevoId(),
        productoId: null,
        concepto: `Señal ya cobrada: factura ${senal.codigo} del ${fecha(senal.fecha)}`,
        detalle: '',
        cantidad: 1,
        unidad: 'ud',
        precio: -importeLinea(l),
        descuento: 0,
        iva: l.iva
      })
    }
  }
  doc.anticiposDescontados = senales.map((s) => s.id)

  origen.facturaId = doc.id
  origen.estado = 'facturado'
  d.documentos.push(doc)
  return doc
}

export function marcarCobrada(
  d: BaseDatos,
  id: string,
  cobrada: boolean,
  fechaCobro: string | null,
  ahora: Date = new Date()
): Documento {
  const doc = documento(d, id)
  if (doc.estado !== 'emitida') throw new ErrorUsuario('Solo se marcan como cobradas las facturas emitidas.')
  if (cobrada && fechaCobro && !esFechaValida(fechaCobro)) throw new ErrorUsuario('La fecha de cobro no es correcta.')
  doc.cobrada = cobrada
  doc.fechaCobro = cobrada ? fechaCobro || hoy(ahora) : null
  doc.actualizado = ahora.toISOString()
  return doc
}

export function cambiarEstadoPresupuesto(
  d: BaseDatos,
  id: string,
  estado: EstadoDocumento,
  ahora: Date = new Date()
): Documento {
  const doc = documento(d, id)
  if (doc.tipo !== 'presupuesto') throw new ErrorUsuario('Solo los presupuestos cambian de estado así.')
  if (!['pendiente', 'aceptado', 'rechazado'].includes(estado)) throw new ErrorUsuario('Estado no válido.')
  if (doc.estado === 'facturado' && buscar(d.documentos, doc.facturaId)) {
    throw new ErrorUsuario('Este presupuesto ya está pasado a factura.')
  }
  doc.estado = estado
  doc.actualizado = ahora.toISOString()
  return doc
}
