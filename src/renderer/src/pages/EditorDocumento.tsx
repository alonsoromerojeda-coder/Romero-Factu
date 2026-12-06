// Editor de facturas, proformas, presupuestos y rectificativas.

import { useEffect, useState } from 'react'
import { basesSenal, calcularTotales, lineaVacia } from '@shared/calculos'
import { anioDe, esFechaValida, euros, fecha, hoy, redondear, sumarDias } from '@shared/formato'
import { normalizarNif } from '@shared/nif'
import { formatearCodigo, proximoNumero } from '@shared/numeracion'
import type {
  Ajustes,
  Cliente,
  DatosCliente,
  Documento,
  DocumentoEntrada,
  EstadoDocumento,
  Linea,
  ModoSenal,
  TipoDocumento
} from '@shared/tipos'
import { clienteVacio, FORMAS_PAGO, lineaNueva } from '@shared/valores'
import { AreaTexto, Campo, EntradaNumero, EntradaTexto, Segmentado } from '../components/Campos'
import { EditorLineas, Totales } from '../components/EditorLineas'
import {
  IconoBillete,
  IconoCarpeta,
  IconoCerrar,
  IconoCobrado,
  IconoCopiar,
  IconoEmitir,
  IconoFactura,
  IconoFlecha,
  IconoGuardar,
  IconoImprimir,
  IconoInfo,
  IconoLapiz,
  IconoOjo,
  IconoPapelera,
  IconoPdf,
  IconoPresupuesto,
  IconoVolver
} from '../components/Iconos'
import { Modal } from '../components/Modal'
import { clienteRepetido, SelectorCliente, type ModoCliente } from '../components/SelectorCliente'
import { VistaPrevia } from '../components/VistaPrevia'
import { useApp, type Seccion } from '../lib/contexto'
import { estadoDocumento, nombreTipo, nombreTipoNuevo, totalDocumento } from '../lib/documentos'

interface Formulario {
  tipo: TipoDocumento
  fecha: string
  modoCliente: ModoCliente
  clienteId: string | null
  cliente: DatosCliente
  lineas: Linea[]
  observaciones: string
  formaPago: string
  validezDias: number
  condiciones: string
  motivoRectificacion: string
}

function datosDeCliente(c: DatosCliente): DatosCliente {
  const { nombre, nif, direccion, cp, poblacion, provincia, telefono, email } = c
  return { nombre, nif, direccion, cp, poblacion, provincia, telefono, email }
}

function formularioDesde(doc: Documento, iva: number): Formulario {
  return {
    tipo: doc.tipo,
    fecha: doc.fecha,
    modoCliente: doc.clienteId || !doc.cliente.nombre ? 'lista' : 'nuevo',
    clienteId: doc.clienteId,
    cliente: datosDeCliente(doc.cliente),
    lineas: doc.lineas.length > 0 ? doc.lineas.map((l) => ({ ...l })) : [lineaNueva(iva)],
    observaciones: doc.observaciones,
    formaPago: doc.formaPago,
    validezDias: doc.validezDias,
    condiciones: doc.condiciones,
    motivoRectificacion: doc.motivoRectificacion
  }
}

function formularioNuevo(tipo: TipoDocumento, ajustes: Ajustes, cliente: Cliente | undefined, hayClientes: boolean): Formulario {
  return {
    tipo,
    fecha: hoy(),
    modoCliente: cliente || hayClientes ? 'lista' : 'nuevo',
    clienteId: cliente?.id ?? null,
    cliente: cliente ? datosDeCliente(cliente) : clienteVacio(),
    lineas: [lineaNueva(ajustes.ivaPorDefecto)],
    observaciones: '',
    formaPago: ajustes.formaPagoPorDefecto,
    validezDias: tipo === 'presupuesto' ? ajustes.validezPresupuestoDias : 0,
    condiciones: tipo === 'presupuesto' ? ajustes.condicionesPresupuesto : '',
    motivoRectificacion: ''
  }
}

/** Documento "de mentira" con lo que hay en pantalla, para la vista previa. */
function documentoParaVista(
  form: Formulario,
  guardado: Documento | null,
  clientes: Cliente[],
  modificando: boolean
): Documento {
  const elegido = form.modoCliente === 'lista' && form.clienteId ? clientes.find((c) => c.id === form.clienteId) : undefined
  const ahora = new Date().toISOString()
  const base: Documento = guardado ?? {
    id: 'vista-previa',
    tipo: form.tipo,
    estado: form.tipo === 'factura' || form.tipo === 'rectificativa' ? 'borrador' : 'pendiente',
    numeracion: null,
    codigo: null,
    fecha: form.fecha,
    clienteId: null,
    cliente: clienteVacio(),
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
    creado: ahora,
    actualizado: ahora
  }
  if (guardado?.estado === 'emitida' && !modificando) return guardado
  return {
    ...base,
    tipo: form.tipo,
    fecha: form.fecha,
    cliente: elegido ? datosDeCliente(elegido) : form.cliente,
    lineas: form.lineas.filter((l) => !lineaVacia(l)),
    observaciones: form.observaciones,
    formaPago: form.formaPago,
    validezDias: form.validezDias,
    condiciones: form.condiciones,
    motivoRectificacion: form.motivoRectificacion
  }
}

function VentanaSenal({
  presupuesto,
  porcentajeHabitual,
  alCerrar,
  alCrear
}: {
  presupuesto: Documento
  porcentajeHabitual: number
  alCerrar(): void
  alCrear(modo: ModoSenal): void
}) {
  const total = totalDocumento(presupuesto)
  const [tipo, setTipo] = useState<ModoSenal['tipo']>('porcentaje')
  const [pct, setPct] = useState(porcentajeHabitual)
  const [importe, setImporte] = useState(redondear((total * porcentajeHabitual) / 100))
  const modo: ModoSenal = tipo === 'porcentaje' ? { tipo, valor: pct } : { tipo, valor: importe }

  let resultado: string
  let valido = true
  try {
    const bases = basesSenal(presupuesto.lineas, modo)
    const cobrar = redondear(bases.reduce((s, b) => s + b.base + b.cuota, 0))
    resultado = `Se hará una factura de señal de ${euros(cobrar)} (IVA incluido).`
  } catch (error) {
    resultado = (error as Error).message
    valido = false
  }

  return (
    <Modal alCerrar={alCerrar} etiqueta="Cobrar señal">
      <h2>Cobrar una señal</h2>
      <p>
        Presupuesto <strong>{presupuesto.codigo}</strong> de {presupuesto.cliente.nombre}. Total:{' '}
        <strong>{euros(total)}</strong>
      </p>
      <Segmentado<ModoSenal['tipo']>
        etiqueta="Cómo se indica la señal"
        valor={tipo}
        alCambiar={setTipo}
        opciones={[
          { valor: 'porcentaje', texto: 'Un porcentaje' },
          { valor: 'importe', texto: 'Una cantidad en euros' }
        ]}
      />
      <div style={{ marginTop: 14, maxWidth: 300 }}>
        {tipo === 'porcentaje' ? (
          <Campo etiqueta="Porcentaje del total (%)">
            {(id) => <EntradaNumero id={id} valor={pct} alCambiar={setPct} minimo={0} />}
          </Campo>
        ) : (
          <Campo etiqueta="Cantidad cobrada, con IVA incluido (€)">
            {(id) => <EntradaNumero id={id} valor={importe} alCambiar={setImporte} decimales={2} minimo={0} />}
          </Campo>
        )}
      </div>
      <div className={`banner ${valido ? 'info' : 'peligro'}`} style={{ marginTop: 16, marginBottom: 0 }}>
        <IconoInfo />
        <div className="texto">
          {resultado}
          {valido && ' Cuando haga la factura final, la señal se descontará sola.'}
        </div>
      </div>
      <div className="acciones">
        <button className="boton grande" onClick={alCerrar}>
          Cancelar
        </button>
        <button className="boton grande primario" disabled={!valido} onClick={() => alCrear(modo)}>
          <IconoBillete /> Hacer la factura de señal
        </button>
      </div>
    </Modal>
  )
}

function VentanaCobro({ alCerrar, alAceptar }: { alCerrar(): void; alAceptar(fecha: string): void }) {
  const [dia, setDia] = useState(hoy())
  return (
    <Modal alCerrar={alCerrar} etiqueta="Marcar como cobrada">
      <h2>Marcar como cobrada</h2>
      <div style={{ maxWidth: 280 }}>
        <Campo etiqueta="¿Qué día se cobró?">
          {(id) => <input id={id} type="date" className="entrada" value={dia} onChange={(e) => setDia(e.target.value)} />}
        </Campo>
      </div>
      <div className="acciones">
        <button className="boton grande" onClick={alCerrar}>
          Cancelar
        </button>
        <button className="boton grande exito" disabled={!esFechaValida(dia)} onClick={() => alAceptar(dia)}>
          <IconoCobrado /> Marcar como cobrada
        </button>
      </div>
    </Modal>
  )
}

export function EditorDocumento({
  seccion,
  id,
  tipoNuevo,
  clienteId
}: {
  seccion: Seccion
  id?: string
  tipoNuevo?: TipoDocumento
  clienteId?: string
}) {
  const { datos, setDatos, llamar, ir, notificar, confirmar, avisar, preguntar, marcarCambios } = useApp()
  const iva = datos.ajustes.ivaPorDefecto
  const [docId, setDocId] = useState<string | null>(id ?? null)
  const [form, setForm] = useState<Formulario>(() => {
    const doc = id ? datos.documentos.find((d) => d.id === id) : undefined
    if (doc) return formularioDesde(doc, iva)
    const cliente = clienteId ? datos.clientes.find((c) => c.id === clienteId) : undefined
    return formularioNuevo(tipoNuevo ?? 'factura', datos.ajustes, cliente, datos.clientes.length > 0)
  })
  const [sucio, setSucio] = useState(false)
  const [ultimaAnadida, setUltimaAnadida] = useState<string | null>(null)
  const [htmlVista, setHtmlVista] = useState<string | null>(null)
  const [ventana, setVentana] = useState<'senal' | 'cobro' | null>(null)
  const [ocupado, setOcupado] = useState(false)
  /** Modificando una factura ya emitida (lo pidió el usuario en vez de hacer rectificativas). */
  const [modificando, setModificando] = useState(false)

  const guardado = docId ? (datos.documentos.find((d) => d.id === docId) ?? null) : null

  useEffect(() => {
    marcarCambios(sucio)
  }, [sucio, marcarCambios])
  useEffect(() => () => marcarCambios(false), [marcarCambios])

  if (docId && !guardado) {
    return (
      <div className="pagina">
        <div className="banner aviso">
          <div className="texto">Este documento ya no existe.</div>
          <button className="boton" onClick={() => ir({ seccion })}>
            <IconoVolver /> Volver a la lista
          </button>
        </div>
      </div>
    )
  }

  const emitida = guardado?.estado === 'emitida'
  const soloLectura = emitida && !modificando
  const esFactura = form.tipo === 'factura' || form.tipo === 'rectificativa'
  const nombre = guardado ? nombreTipo(guardado) : nombreTipo({ tipo: form.tipo, esAnticipo: false })
  const estado = guardado ? estadoDocumento(guardado, datos.documentos) : null
  const docs = datos.documentos
  const buscarDoc = (x: string | null) => (x ? docs.find((d) => d.id === x) : undefined)

  // --- Cambios en el formulario ---------------------------------------------

  function cambiar(cambios: Partial<Formulario>) {
    setForm((f) => ({ ...f, ...cambios }))
    setSucio(true)
  }

  function cambiarLinea(lineaId: string, cambios: Partial<Linea>) {
    setForm((f) => ({ ...f, lineas: f.lineas.map((l) => (l.id === lineaId ? { ...l, ...cambios } : l)) }))
    setSucio(true)
  }

  function anadirLinea() {
    const nueva = lineaNueva(iva)
    setForm((f) => ({ ...f, lineas: [...f.lineas, nueva] }))
    setUltimaAnadida(nueva.id)
    setSucio(true)
  }

  function quitarLinea(lineaId: string) {
    setForm((f) => {
      const resto = f.lineas.filter((l) => l.id !== lineaId)
      return { ...f, lineas: resto.length > 0 ? resto : [lineaNueva(iva)] }
    })
    setSucio(true)
  }

  async function guardarProducto(linea: Linea) {
    const r = await llamar(
      window.api.guardarProducto({
        nombre: linea.concepto,
        descripcion: linea.detalle,
        unidad: linea.unidad,
        precio: linea.precio,
        iva: linea.iva
      })
    )
    if (!r) return
    setDatos(r.datos)
    cambiarLinea(linea.id, { productoId: r.producto.id })
    notificar(`«${r.producto.nombre}» guardado en Productos`)
  }

  // --- Acciones -------------------------------------------------------------

  /** Guarda el documento. Devuelve el documento guardado o null si no se ha podido. */
  async function guardar(silencioso = false): Promise<Documento | null> {
    if (soloLectura && guardado) return guardado
    if (form.modoCliente === 'lista' && !form.clienteId) {
      await avisar(
        'Falta el cliente',
        'Busque el cliente en la lista y elíjalo, o pulse «Cliente nuevo» para escribir sus datos.',
        'aviso'
      )
      return null
    }
    if (form.modoCliente === 'nuevo' && !form.cliente.nombre.trim()) {
      await avisar('Falta el nombre del cliente', 'Escriba el nombre del cliente nuevo.', 'aviso')
      return null
    }
    if (!esFechaValida(form.fecha)) {
      await avisar('Falta la fecha', 'Ponga la fecha del documento.', 'aviso')
      return null
    }
    let clienteElegido = form.modoCliente === 'lista' ? form.clienteId : null
    if (form.modoCliente === 'nuevo') {
      const existente = clienteRepetido(datos.clientes, form.cliente)
      if (existente) {
        const mismoNif = !!form.cliente.nif.trim() && normalizarNif(existente.nif) === normalizarNif(form.cliente.nif)
        if (mismoNif) {
          const usar = await confirmar(
            'Este cliente ya existe',
            `Ya hay un cliente con el NIF ${form.cliente.nif}: ${existente.nombre}.\n¿Usar ese cliente?`,
            'Sí, usar ese cliente'
          )
          if (!usar) return null
          clienteElegido = existente.id
        } else {
          const respuesta = await preguntar({
            titulo: '¿Es el mismo cliente?',
            mensaje: `Ya hay un cliente llamado «${existente.nombre}»${existente.nif ? ` (NIF ${existente.nif})` : ''}.\n¿Es el mismo?`,
            tipo: 'info',
            botones: [
              { texto: 'Volver', valor: 'cancelar' },
              { texto: 'No, es otro cliente', valor: 'otro' },
              { texto: 'Sí, usar ese cliente', valor: 'mismo', estilo: 'primario' }
            ]
          })
          if (respuesta === 'mismo') clienteElegido = existente.id
          else if (respuesta !== 'otro') return null
        }
      }
    }
    const entrada: DocumentoEntrada = {
      id: docId ?? undefined,
      tipo: form.tipo,
      fecha: form.fecha,
      clienteId: clienteElegido,
      cliente: form.cliente,
      lineas: form.lineas,
      observaciones: form.observaciones,
      formaPago: form.formaPago,
      validezDias: form.validezDias,
      condiciones: form.condiciones,
      motivoRectificacion: form.motivoRectificacion
    }
    const r = await llamar(window.api.guardarDocumento(entrada))
    if (!r) return null
    setDatos(r.datos)
    setDocId(r.documento.id)
    setForm(formularioDesde(r.documento, iva))
    setSucio(false)
    marcarCambios(false)
    if (r.documento.estado === 'emitida') {
      setModificando(false)
      if (r.aviso) await avisar('Factura modificada', r.aviso, 'aviso')
      else notificar(`Factura ${r.documento.codigo} modificada · PDF actualizado`)
    } else if (!silencioso) {
      notificar(r.documento.codigo ? `${nombreTipo(r.documento)} ${r.documento.codigo} guardado` : 'Borrador guardado')
    }
    return r.documento
  }

  async function conBloqueo(accion: () => Promise<void>) {
    if (ocupado) return
    setOcupado(true)
    try {
      await accion()
    } finally {
      setOcupado(false)
    }
  }

  async function vistaPrevia() {
    const html = await llamar(window.api.vistaPrevia(documentoParaVista(form, guardado, datos.clientes, modificando)))
    if (html) setHtmlVista(html)
  }

  async function ofrecerPdf(doc: Documento, titulo: string, ruta: string) {
    const accion = await preguntar({
      titulo,
      mensaje: `El PDF se ha guardado en:\n${ruta}`,
      tipo: 'exito',
      botones: [
        { texto: 'Cerrar', valor: 'cerrar' },
        { texto: 'Imprimir', valor: 'imprimir' },
        { texto: 'Abrir el PDF', valor: 'abrir', estilo: 'primario' }
      ]
    })
    if (accion === 'abrir') await llamar(window.api.abrirPdf(doc.id))
    if (accion === 'imprimir') await llamar(window.api.imprimir(doc.id))
  }

  async function emitir() {
    const doc = await guardar(true)
    if (!doc) return
    const problemas = await llamar(window.api.problemasParaEmitir(doc.id))
    if (!problemas) return
    if (problemas.length > 0) {
      await avisar('Falta algo para poder emitir la factura', problemas.map((p) => `• ${p}`).join('\n'), 'aviso')
      return
    }
    const serie = doc.tipo === 'rectificativa' ? 'rectificativa' : 'factura'
    const anio = anioDe(doc.fecha)
    const codigo = formatearCodigo(
      datos.ajustes.series[serie].prefijo,
      anio,
      proximoNumero(datos.ajustes, datos.documentos, serie, anio)
    )
    const seguro = await confirmar(
      '¿Emitir la factura?',
      `Se le pondrá el número ${codigo} y se guardará el PDF.\n\nUna vez emitida ya no se podrá cambiar.`,
      'Sí, emitir',
      'No, todavía no'
    )
    if (!seguro) return
    const r = await llamar(window.api.emitirFactura(doc.id))
    if (!r) return
    setDatos(r.datos)
    setForm(formularioDesde(r.documento, iva))
    if (r.pdf) {
      await ofrecerPdf(r.documento, `Factura ${r.documento.codigo} emitida`, r.pdf)
    } else {
      await avisar(
        `Factura ${r.documento.codigo} emitida`,
        `La factura está emitida, pero no se ha podido crear el PDF: ${r.errorPdf}\nPuede intentarlo con «Abrir PDF».`,
        'aviso'
      )
    }
  }

  async function crearPdf() {
    const doc = await guardar(true)
    if (!doc) return
    const ruta = await llamar(window.api.guardarPdf(doc.id))
    if (ruta) await ofrecerPdf(doc, 'PDF creado', ruta)
  }

  async function imprimir() {
    const doc = sucio || !guardado ? await guardar(true) : guardado
    if (doc) await llamar(window.api.imprimir(doc.id))
  }

  async function pasarAFactura() {
    const doc = sucio || !guardado ? await guardar(true) : guardado
    if (!doc) return
    const r = await llamar(window.api.pasarAFactura(doc.id))
    if (!r) return
    setDatos(r.datos)
    notificar('Se ha creado la factura. Revísela y pulse «Emitir factura».')
    ir({ seccion: 'facturas', documento: { id: r.documento.id } })
  }

  async function crearSenal(modo: ModoSenal) {
    if (!guardado) return
    const r = await llamar(window.api.crearFacturaSenal(guardado.id, modo))
    setVentana(null)
    if (!r) return
    setDatos(r.datos)
    notificar('Se ha creado la factura de señal. Revísela y pulse «Emitir factura».')
    ir({ seccion: 'facturas', documento: { id: r.documento.id } })
  }

  async function abrirSenal() {
    const doc = sucio || !guardado ? await guardar(true) : guardado
    if (doc) setVentana('senal')
  }

  async function duplicar() {
    if (!guardado) return
    const r = await llamar(window.api.duplicarDocumento(guardado.id))
    if (!r) return
    setDatos(r.datos)
    notificar('Se ha hecho una copia. Cambie lo que necesite.')
    ir({ seccion, documento: { id: r.documento.id } })
  }

  async function cancelarModificacion() {
    if (sucio) {
      const descartar = await confirmar(
        '¿Descartar los cambios?',
        'La factura se quedará como estaba.',
        'Sí, descartar los cambios',
        'No, seguir modificando',
        true
      )
      if (!descartar) return
    }
    if (guardado) setForm(formularioDesde(guardado, iva))
    setSucio(false)
    marcarCambios(false)
    setModificando(false)
  }

  async function borrar() {
    if (!docId || !guardado) {
      marcarCambios(false)
      setSucio(false)
      ir({ seccion })
      return
    }
    const seguro = await confirmar(
      guardado.estado === 'borrador' ? '¿Borrar este borrador?' : `¿Borrar ${nombre.toLowerCase()} ${guardado.codigo ?? ''}?`,
      'Se borrará y no se podrá recuperar.',
      'Sí, borrar',
      'No, volver',
      true
    )
    if (!seguro) return
    const r = await llamar(window.api.borrarDocumento(docId))
    if (!r) return
    setDatos(r)
    marcarCambios(false)
    setSucio(false)
    notificar('Documento borrado')
    ir({ seccion })
  }

  async function marcarCobrada(cobrada: boolean, dia: string | null) {
    if (!guardado) return
    const r = await llamar(window.api.marcarCobrada(guardado.id, cobrada, dia))
    setVentana(null)
    if (!r) return
    setDatos(r.datos)
    notificar(cobrada ? 'Marcada como cobrada' : 'Marcada como pendiente de cobro')
  }

  async function cambiarEstado(nuevo: EstadoDocumento) {
    if (!guardado) return
    const r = await llamar(window.api.cambiarEstadoPresupuesto(guardado.id, nuevo))
    if (!r) return
    setDatos(r.datos)
    notificar('Estado cambiado')
  }

  // --- Relaciones con otros documentos -----------------------------------------

  const enlaces: { texto: string; doc: Documento }[] = []
  if (guardado) {
    const origen = buscarDoc(guardado.origenId)
    if (origen) enlaces.push({ texto: `Sale de ${nombreTipo(origen).toLowerCase()} ${origen.codigo}`, doc: origen })
    const factura = buscarDoc(guardado.facturaId)
    if (factura) enlaces.push({ texto: `Pasado a factura: ${factura.codigo ?? 'borrador sin emitir'}`, doc: factura })
    const presupuestoSenal = buscarDoc(guardado.anticipoDe)
    if (presupuestoSenal) enlaces.push({ texto: `Señal del presupuesto ${presupuestoSenal.codigo}`, doc: presupuestoSenal })
    for (const s of docs.filter((d) => d.anticipoDe === guardado.id)) {
      enlaces.push({
        texto: `Factura de señal ${s.codigo ?? '(borrador sin emitir)'}: ${euros(totalDocumento(s))}`,
        doc: s
      })
    }
    const rectificada = buscarDoc(guardado.rectificaId)
    if (rectificada) {
      enlaces.push({ texto: `Rectifica la factura ${rectificada.codigo} del ${fecha(rectificada.fecha)}`, doc: rectificada })
    }
    for (const r of docs.filter((d) => d.rectificaId === guardado.id)) {
      enlaces.push({ texto: `Rectificativa ${r.codigo ?? '(borrador sin emitir)'}`, doc: r })
    }
  }

  const titulo = guardado
    ? `${nombre} ${guardado.codigo ?? ''}`.trim()
    : nombreTipoNuevo(form.tipo)
  const lineasConImporte = form.lineas.filter((l) => !lineaVacia(l))
  const total = calcularTotales(form.lineas).total
  const presupuestoFacturado = guardado?.tipo !== 'factura' && !!buscarDoc(guardado?.facturaId ?? null)

  // --- Pantalla -------------------------------------------------------------

  return (
    <div className="pagina">
      <div className="cabecera-pagina">
        <div className="titulos">
          <button className="boton" onClick={() => ir({ seccion })}>
            <IconoVolver /> Volver
          </button>
          <h1>{titulo}</h1>
          {guardado?.estado === 'borrador' && <span className="insignia gris">Borrador sin emitir</span>}
          {estado && guardado?.estado !== 'borrador' && <span className={`insignia ${estado.color}`}>{estado.texto}</span>}
        </div>
        <div className="fila">
          {guardado?.tipo === 'presupuesto' && !presupuestoFacturado && (
            <Segmentado<EstadoDocumento>
              etiqueta="Estado del presupuesto"
              valor={guardado.estado}
              alCambiar={cambiarEstado}
              opciones={[
                { valor: 'pendiente', texto: 'Pendiente' },
                { valor: 'aceptado', texto: 'Aceptado' },
                { valor: 'rechazado', texto: 'Rechazado' }
              ]}
            />
          )}
          {guardado && !soloLectura && !esFactura && (
            <button className="boton" onClick={() => conBloqueo(duplicar)}>
              <IconoCopiar /> Duplicar
            </button>
          )}
          {guardado && !emitida && (
            <button className="boton peligro" onClick={() => conBloqueo(borrar)}>
              <IconoPapelera /> Borrar
            </button>
          )}
        </div>
      </div>

      {soloLectura && (
        <div className="banner info">
          <IconoInfo />
          <div className="texto">
            Esta factura se emitió el {fecha(guardado?.emitidaEn?.slice(0, 10))}. Si hay algún error, pulse «Modificar
            factura».
          </div>
        </div>
      )}
      {modificando && (
        <div className="banner aviso">
          <IconoLapiz />
          <div className="texto">
            <strong>Está modificando la factura {guardado?.codigo}.</strong> Conserva su número. Al pulsar «Guardar
            cambios» se vuelve a hacer el PDF con los cambios.
          </div>
        </div>
      )}
      {!emitida && esFactura && (
        <div className="banner info">
          <IconoInfo />
          <div className="texto">
            {form.tipo === 'rectificativa'
              ? 'Rectificativa en borrador. Los importes en negativo anulan la factura original; si solo hay que corregir una parte, cambie las líneas. Escriba el motivo y pulse «Emitir factura».'
              : 'Factura en borrador: puede cambiar todo lo que quiera. Cuando esté bien, pulse «Emitir factura».'}
          </div>
        </div>
      )}

      {enlaces.length > 0 && (
        <div className="tarjeta relaciones">
          {enlaces.map((e) => (
            <div key={e.doc.id} className="fila separada">
              <span>{e.texto}</span>
              <button
                className="boton mini"
                onClick={() =>
                  ir({ seccion: e.doc.tipo === 'presupuesto' ? 'presupuestos' : 'facturas', documento: { id: e.doc.id } })
                }
              >
                Abrir <IconoFlecha />
              </button>
            </div>
          ))}
        </div>
      )}

      {!guardado && (form.tipo === 'factura' || form.tipo === 'proforma') && (
        <div className="tarjeta">
          <h2>
            <span className="paso">1</span> Tipo de factura
          </h2>
          <Segmentado<TipoDocumento>
            etiqueta="Tipo de factura"
            valor={form.tipo}
            alCambiar={(tipo) => cambiar({ tipo })}
            opciones={[
              { valor: 'factura', texto: 'Factura normal', icono: <IconoFactura /> },
              { valor: 'proforma', texto: 'Factura proforma', icono: <IconoPresupuesto /> }
            ]}
          />
        </div>
      )}

      <div className="tarjeta">
        <h2>
          <span className="paso">{!guardado && (form.tipo === 'factura' || form.tipo === 'proforma') ? 2 : 1}</span> Cliente
        </h2>
        <SelectorCliente
          modo={form.modoCliente}
          clienteId={form.clienteId}
          cliente={form.cliente}
          soloLectura={soloLectura}
          alCambiar={(c) =>
            cambiar({
              ...(c.modo ? { modoCliente: c.modo } : {}),
              ...(c.clienteId !== undefined ? { clienteId: c.clienteId } : {}),
              ...(c.cliente ? { cliente: datosDeCliente(c.cliente) } : {})
            })
          }
        />
      </div>

      <div className="tarjeta">
        <h2>
          <span className="paso">{!guardado && (form.tipo === 'factura' || form.tipo === 'proforma') ? 3 : 2}</span>{' '}
          Productos y trabajos
        </h2>
        <div className="rejilla" style={{ marginBottom: 16 }}>
          <Campo etiqueta="Fecha" className="c-3">
            {(fid) => (
              <input
                id={fid}
                type="date"
                className="entrada"
                value={form.fecha}
                readOnly={soloLectura}
                onChange={(e) => cambiar({ fecha: e.target.value })}
              />
            )}
          </Campo>
          {form.tipo === 'presupuesto' && (
            <Campo
              etiqueta="Validez (días)"
              className="c-3"
              ayuda={
                form.validezDias > 0 && esFechaValida(form.fecha)
                  ? `Válido hasta el ${fecha(sumarDias(form.fecha, form.validezDias))}`
                  : 'Sin fecha de validez'
              }
            >
              {(vid) => (
                <EntradaNumero
                  id={vid}
                  valor={form.validezDias}
                  minimo={0}
                  alCambiar={(v) => cambiar({ validezDias: Math.round(v) })}
                />
              )}
            </Campo>
          )}
        </div>
        <EditorLineas
          lineas={soloLectura ? (guardado?.lineas ?? []) : form.lineas}
          productos={datos.productos}
          soloLectura={soloLectura}
          ultimaAnadida={ultimaAnadida}
          alCambiar={cambiarLinea}
          alAnadir={anadirLinea}
          alQuitar={quitarLinea}
          alGuardarProducto={guardarProducto}
        />
        <div className="pie-lineas">
          <div className="suave pequeno" style={{ maxWidth: 520 }}>
            {!soloLectura &&
              'Escriba el producto o trabajo. Si lo tiene guardado, elíjalo de la lista y se pondrá solo el precio. Si es uno que va a repetir, pulse «Guardar como producto» para tenerlo la próxima vez.'}
          </div>
          <Totales lineas={soloLectura ? (guardado?.lineas ?? []) : form.lineas} />
        </div>
      </div>

      <div className="tarjeta">
        <h2>
          <span className="paso">{!guardado && (form.tipo === 'factura' || form.tipo === 'proforma') ? 4 : 3}</span> Otros
          datos
        </h2>
        <div className="rejilla">
          {form.tipo === 'rectificativa' && (
            <Campo etiqueta="Motivo de la rectificación (si quiere)" className="c-12">
              {(mid) => (
                <AreaTexto
                  id={mid}
                  valor={form.motivoRectificacion}
                  soloLectura={soloLectura}
                  alCambiar={(motivoRectificacion) => cambiar({ motivoRectificacion })}
                  filas={2}
                  placeholder="Por ejemplo: error en el precio, devolución, datos del cliente equivocados…"
                />
              )}
            </Campo>
          )}
          <Campo etiqueta="Forma de pago" className="c-6">
            {(pid) => (
              <>
                <EntradaTexto
                  id={pid}
                  valor={form.formaPago}
                  readOnly={soloLectura}
                  alCambiar={(formaPago) => cambiar({ formaPago })}
                  list="formas-pago"
                />
                <datalist id="formas-pago">
                  {FORMAS_PAGO.map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
              </>
            )}
          </Campo>
          <Campo etiqueta="Observaciones (salen en el documento)" className="c-12">
            {(oid) => (
              <AreaTexto
                id={oid}
                valor={form.observaciones}
                soloLectura={soloLectura}
                alCambiar={(observaciones) => cambiar({ observaciones })}
                filas={2}
              />
            )}
          </Campo>
          {form.tipo === 'presupuesto' && (
            <Campo etiqueta="Condiciones del presupuesto" className="c-12">
              {(cid) => (
                <AreaTexto id={cid} valor={form.condiciones} alCambiar={(condiciones) => cambiar({ condiciones })} filas={3} />
              )}
            </Campo>
          )}
        </div>
      </div>

      <div className="barra-acciones">
        {soloLectura && guardado ? (
          <>
            <button
              className="boton grande primario"
              onClick={() => conBloqueo(async () => void (await llamar(window.api.abrirPdf(guardado.id))))}
            >
              <IconoPdf /> Abrir PDF
            </button>
            <button className="boton grande" onClick={() => conBloqueo(imprimir)}>
              <IconoImprimir /> Imprimir
            </button>
            <button className="boton" onClick={() => llamar(window.api.mostrarEnCarpeta(guardado.id))}>
              <IconoCarpeta /> Ver carpeta
            </button>
            <span className="espacio" />
            {guardado.cobrada ? (
              <button className="boton" onClick={() => conBloqueo(() => marcarCobrada(false, null))}>
                <IconoCobrado /> Cobrada el {fecha(guardado.fechaCobro)} · Desmarcar
              </button>
            ) : (
              <button className="boton grande exito" onClick={() => setVentana('cobro')}>
                <IconoCobrado /> Marcar como cobrada
              </button>
            )}
            {guardado.tipo === 'factura' && (
              <button className="boton" onClick={() => conBloqueo(duplicar)}>
                <IconoCopiar /> Duplicar
              </button>
            )}
            <button className="boton" onClick={() => setModificando(true)}>
              <IconoLapiz /> Modificar factura
            </button>
          </>
        ) : modificando ? (
          <>
            <button className="boton grande" onClick={() => conBloqueo(vistaPrevia)}>
              <IconoOjo /> Vista previa
            </button>
            <button className="boton grande" onClick={() => conBloqueo(cancelarModificacion)}>
              <IconoCerrar /> Cancelar
            </button>
            <span className="espacio" />
            <span className="suave">
              Total: <strong style={{ color: 'var(--texto)', fontSize: '1.15rem' }}>{euros(total)}</strong>
            </span>
            <button
              className="boton grande exito"
              disabled={lineasConImporte.length === 0}
              onClick={() => conBloqueo(async () => void (await guardar()))}
            >
              <IconoGuardar /> Guardar cambios
            </button>
          </>
        ) : (
          <>
            <button className="boton grande" onClick={() => conBloqueo(vistaPrevia)}>
              <IconoOjo /> Vista previa
            </button>
            <button className="boton grande" onClick={() => conBloqueo(async () => void (await guardar()))}>
              <IconoGuardar /> {esFactura ? 'Guardar borrador' : 'Guardar'}
            </button>
            {!esFactura && (
              <button className="boton" onClick={() => conBloqueo(crearPdf)}>
                <IconoPdf /> PDF e imprimir
              </button>
            )}
            <span className="espacio" />
            {form.tipo === 'presupuesto' && guardado && !presupuestoFacturado && (
              <button className="boton grande" onClick={() => conBloqueo(abrirSenal)}>
                <IconoBillete /> Cobrar señal
              </button>
            )}
            {!esFactura && guardado && (
              <button className="boton grande primario" onClick={() => conBloqueo(pasarAFactura)}>
                <IconoFactura /> {presupuestoFacturado ? 'Ver la factura' : 'Pasar a factura'}
              </button>
            )}
            {esFactura && (
              <>
                <span className="suave">
                  Total: <strong style={{ color: 'var(--texto)', fontSize: '1.15rem' }}>{euros(total)}</strong>
                </span>
                <button
                  className="boton grande exito"
                  disabled={lineasConImporte.length === 0}
                  onClick={() => conBloqueo(emitir)}
                  title={lineasConImporte.length === 0 ? 'Añada al menos una línea' : undefined}
                >
                  <IconoEmitir /> Emitir factura
                </button>
              </>
            )}
          </>
        )}
      </div>

      {htmlVista && <VistaPrevia html={htmlVista} titulo={titulo} alCerrar={() => setHtmlVista(null)} />}
      {ventana === 'senal' && guardado && (
        <VentanaSenal
          presupuesto={guardado}
          porcentajeHabitual={datos.ajustes.porcentajeSenal}
          alCerrar={() => setVentana(null)}
          alCrear={(modo) => conBloqueo(() => crearSenal(modo))}
        />
      )}
      {ventana === 'cobro' && (
        <VentanaCobro alCerrar={() => setVentana(null)} alAceptar={(dia) => conBloqueo(() => marcarCobrada(true, dia))} />
      )}
    </div>
  )
}
