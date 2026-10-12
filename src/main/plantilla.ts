// Diseño del documento (factura, proforma, presupuesto o rectificativa) en HTML.
// El mismo HTML sirve para la vista previa y para crear el PDF.

import { calcularTotales, importeLinea } from '@shared/calculos'
import { cantidad, euros, fecha, porcentaje, sumarDias } from '@shared/formato'
import type { DatosEmpresa, Documento } from '@shared/tipos'

export interface OpcionesPlantilla {
  /** Logo como data URL. */
  logo: string | null
  /** Fuente Inter (woff2) como data URL, por grosor (400, 600, 700, 800). */
  fuentes: Record<number, string> | null
  /** Factura rectificada (solo para rectificativas). */
  rectificada?: { codigo: string | null; fecha: string } | null
}

function esc(valor: string | number | null | undefined): string {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function tituloDocumento(doc: Documento): string {
  switch (doc.tipo) {
    case 'proforma':
      return 'Factura proforma'
    case 'presupuesto':
      return 'Presupuesto'
    case 'rectificativa':
      return 'Factura rectificativa'
    default:
      return 'Factura'
  }
}

function lineasDireccion(direccion: string, cp: string, poblacion: string, provincia: string): string[] {
  const localidad = [cp, poblacion].filter(Boolean).join(' ')
  const conProvincia =
    provincia && provincia.toLowerCase() !== poblacion.toLowerCase()
      ? [localidad, `(${provincia})`].filter(Boolean).join(' ')
      : localidad
  return [direccion, conProvincia].filter(Boolean)
}

function estilos(fuentes: Record<number, string> | null): string {
  const fontFace = Object.entries(fuentes ?? {})
    .map(
      ([peso, url]) =>
        `@font-face { font-family: 'InterDoc'; src: url(${url}) format('woff2'); font-weight: ${peso}; font-style: normal; }`
    )
    .join('\n')
  return `
${fontFace}
@page { size: A4; margin: 14mm 14mm 16mm 14mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  font-family: 'InterDoc', 'Segoe UI', Arial, Helvetica, sans-serif;
  font-size: 9.5pt; line-height: 1.4; color: #1f2937;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
:root { --acento: #1e3a5f; --suave: #eef2f7; --borde: #d6dde6; --gris: #6b7280; }
.pagina { position: relative; }
@media screen {
  body { background: #d9dee5; padding: 20px 0; }
  .pagina { width: 210mm; min-height: 297mm; margin: 0 auto; padding: 14mm; background: #fff;
    box-shadow: 0 2px 14px rgba(0,0,0,.18); }
}
.cabecera { display: flex; justify-content: space-between; align-items: flex-start; gap: 10mm; }
.emisor { max-width: 58%; }
.logo { display: block; max-width: 62mm; max-height: 28mm; object-fit: contain; margin-bottom: 4mm; }
.emisor .nombre { font-size: 13pt; font-weight: 700; color: #111827; line-height: 1.25; }
.emisor .titular { font-weight: 600; }
.emisor .dato { color: #4b5563; }
.titulo { text-align: right; min-width: 62mm; }
.titulo h1 { margin: 0 0 3mm; font-size: 19pt; font-weight: 800; letter-spacing: .03em;
  text-transform: uppercase; color: var(--acento); line-height: 1.1; }
.titulo table { margin-left: auto; border-collapse: separate; border-spacing: 0; }
.titulo td { padding: .6mm 0 .6mm 5mm; text-align: right; }
.titulo td.etiqueta { color: var(--gris); }
.titulo td.valor { font-weight: 700; color: #111827; }
.fila-cliente { display: flex; justify-content: flex-end; margin-top: 7mm; }
.cliente { width: 92mm; border: .3mm solid var(--borde); border-radius: 2mm; padding: 3.5mm 4.5mm; }
.cliente .etiqueta { font-size: 7.5pt; font-weight: 700; letter-spacing: .08em; color: var(--gris);
  text-transform: uppercase; margin-bottom: 1mm; }
.cliente .nombre { font-size: 11pt; font-weight: 700; color: #111827; }
.aviso { margin-top: 5mm; padding: 3mm 4mm; background: var(--suave); border-left: 1mm solid var(--acento);
  border-radius: 1mm; }
table.lineas { width: 100%; margin-top: 7mm; border-collapse: separate; border-spacing: 0; }
table.lineas thead th { background: var(--acento); color: #fff; font-weight: 600; font-size: 8.5pt;
  text-align: left; padding: 2.2mm 2.5mm; }
table.lineas thead th { box-shadow: .8px 0 0 var(--acento); }
table.lineas thead th:first-child { border-radius: 1.2mm 0 0 1.2mm; }
table.lineas thead th:last-child { border-radius: 0 1.2mm 1.2mm 0; box-shadow: none; }
table.lineas td { padding: 2.4mm 2.5mm; border-bottom: .25mm solid var(--borde); vertical-align: top; }
table.lineas tr { break-inside: avoid; page-break-inside: avoid; }
.num { text-align: right !important; white-space: nowrap; }
.concepto { font-weight: 600; color: #111827; }
.detalle { color: var(--gris); font-size: 8.5pt; white-space: pre-line; margin-top: .6mm; }
.pie-tabla { display: flex; justify-content: space-between; gap: 10mm; margin-top: 6mm;
  break-inside: avoid; page-break-inside: avoid; }
.info { flex: 1; }
.info .bloque { margin-bottom: 3mm; }
.info .etiqueta { font-weight: 700; color: #111827; }
.texto { white-space: pre-line; }
table.totales { border-collapse: separate; border-spacing: 0; min-width: 72mm; }
table.totales td { padding: 1.6mm 3mm; }
table.totales td.importe { text-align: right; white-space: nowrap; }
table.totales tr.total td { background: var(--acento); color: #fff; font-weight: 800; font-size: 12pt;
  padding: 2.8mm 3mm; }
table.totales tr.total td:first-child { border-radius: 1.2mm 0 0 1.2mm; box-shadow: .8px 0 0 var(--acento); }
table.totales tr.total td:last-child { border-radius: 0 1.2mm 1.2mm 0; }
.firma { margin-top: 10mm; display: flex; justify-content: flex-end; break-inside: avoid; page-break-inside: avoid; }
.firma div { width: 80mm; border-top: .3mm solid #9ca3af; padding-top: 2mm; text-align: center; color: var(--gris); }
.nota { margin-top: 6mm; color: var(--gris); font-style: italic; }
.pie { margin-top: 10mm; padding-top: 3mm; border-top: .25mm solid var(--borde); color: var(--gris);
  font-size: 7.5pt; white-space: pre-line; break-inside: avoid; page-break-inside: avoid; }
.marca-agua { position: fixed; top: 38%; left: 0; right: 0; text-align: center; font-size: 72pt;
  font-weight: 800; color: rgba(30, 58, 95, .07); transform: rotate(-28deg); pointer-events: none; }
`
}

/** HTML completo del documento, listo para enseñar o imprimir. */
export function htmlDocumento(doc: Documento, empresa: DatosEmpresa, opciones: OpcionesPlantilla): string {
  const titulo = tituloDocumento(doc)
  const lineas = doc.lineas
  const totales = calcularTotales(lineas)
  const hayDescuento = lineas.some((l) => l.descuento)
  const variosIva = new Set(lineas.map((l) => l.iva)).size > 1
  const esFactura = doc.tipo === 'factura' || doc.tipo === 'rectificativa'
  const sinEmitir = esFactura && doc.estado !== 'emitida'

  const nombreEmpresa = empresa.nombreComercial || empresa.titular
  const datosEmisor = [
    empresa.nombreComercial && empresa.titular && empresa.titular !== empresa.nombreComercial
      ? `<div class="titular">${esc(empresa.titular)}</div>`
      : '',
    empresa.nif ? `<div class="dato">NIF: ${esc(empresa.nif)}</div>` : '',
    ...lineasDireccion(empresa.direccion, empresa.cp, empresa.poblacion, empresa.provincia).map(
      (l) => `<div class="dato">${esc(l)}</div>`
    ),
    [empresa.telefono && `Tel. ${empresa.telefono}`, empresa.email].filter(Boolean).length
      ? `<div class="dato">${esc([empresa.telefono && `Tel. ${empresa.telefono}`, empresa.email].filter(Boolean).join(' · '))}</div>`
      : '',
    empresa.web ? `<div class="dato">${esc(empresa.web)}</div>` : ''
  ].join('')

  const c = doc.cliente
  const datosCliente = [
    `<div class="nombre">${esc(c.nombre)}</div>`,
    c.nif ? `<div>NIF: ${esc(c.nif)}</div>` : '',
    ...lineasDireccion(c.direccion, c.cp, c.poblacion, c.provincia).map((l) => `<div>${esc(l)}</div>`),
    [c.telefono && `Tel. ${c.telefono}`, c.email].filter(Boolean).length
      ? `<div>${esc([c.telefono && `Tel. ${c.telefono}`, c.email].filter(Boolean).join(' · '))}</div>`
      : ''
  ].join('')

  const filasDatos = [
    ['Número', doc.codigo ?? (sinEmitir ? 'Sin emitir' : '—')],
    ['Fecha', fecha(doc.fecha)]
  ]
  if (doc.tipo === 'presupuesto' && doc.validezDias > 0) {
    filasDatos.push(['Válido hasta', fecha(sumarDias(doc.fecha, doc.validezDias))])
  }

  const avisoRectificativa =
    doc.tipo === 'rectificativa'
      ? `<div class="aviso"><strong>Rectifica la factura ${esc(opciones.rectificada?.codigo ?? '')}</strong>` +
        (opciones.rectificada ? ` de fecha ${esc(fecha(opciones.rectificada.fecha))}` : '') +
        (doc.motivoRectificacion ? `.<br>Motivo: ${esc(doc.motivoRectificacion)}` : '') +
        `</div>`
      : ''

  const cabeceraTabla = [
    '<th>Concepto</th>',
    '<th class="num">Cantidad</th>',
    '<th class="num">Precio</th>',
    hayDescuento ? '<th class="num">Dto.</th>' : '',
    variosIva ? '<th class="num">IVA</th>' : '',
    '<th class="num">Importe</th>'
  ].join('')

  const filas = lineas
    .map((l) => {
      const unidad = l.unidad && l.unidad !== 'ud' ? ` ${esc(l.unidad)}` : ''
      return `<tr>
  <td><div class="concepto">${esc(l.concepto)}</div>${l.detalle ? `<div class="detalle">${esc(l.detalle)}</div>` : ''}</td>
  <td class="num">${esc(cantidad(l.cantidad))}${unidad}</td>
  <td class="num">${esc(euros(l.precio))}</td>
  ${hayDescuento ? `<td class="num">${l.descuento ? esc(porcentaje(l.descuento)) : ''}</td>` : ''}
  ${variosIva ? `<td class="num">${esc(porcentaje(l.iva))}</td>` : ''}
  <td class="num">${esc(euros(importeLinea(l)))}</td>
</tr>`
    })
    .join('\n')

  const filasTotales = [
    ...(totales.desglose.length > 1
      ? totales.desglose.flatMap((d) => [
          `<tr><td>Base imponible (${esc(porcentaje(d.iva))})</td><td class="importe">${esc(euros(d.base))}</td></tr>`,
          `<tr><td>IVA ${esc(porcentaje(d.iva))}</td><td class="importe">${esc(euros(d.cuota))}</td></tr>`
        ])
      : [
          `<tr><td>Base imponible</td><td class="importe">${esc(euros(totales.base))}</td></tr>`,
          ...totales.desglose.map(
            (d) => `<tr><td>IVA ${esc(porcentaje(d.iva))}</td><td class="importe">${esc(euros(d.cuota))}</td></tr>`
          )
        ]),
    `<tr class="total"><td>TOTAL</td><td class="importe">${esc(euros(totales.total))}</td></tr>`
  ].join('')

  const bloquesInfo = [
    doc.formaPago ? `<div class="bloque"><span class="etiqueta">Forma de pago:</span> ${esc(doc.formaPago)}</div>` : '',
    empresa.iban ? `<div class="bloque"><span class="etiqueta">IBAN:</span> ${esc(empresa.iban)}</div>` : '',
    doc.observaciones
      ? `<div class="bloque"><div class="etiqueta">Observaciones</div><div class="texto">${esc(doc.observaciones)}</div></div>`
      : ''
  ].join('')

  const condiciones =
    doc.tipo === 'presupuesto' && doc.condiciones
      ? `<div class="aviso"><div class="etiqueta"><strong>Condiciones</strong></div><div class="texto">${esc(doc.condiciones)}</div></div>`
      : ''
  const firma =
    doc.tipo === 'presupuesto' ? `<div class="firma"><div>Conforme del cliente (fecha y firma)</div></div>` : ''
  const notaProforma =
    doc.tipo === 'proforma' ? `<div class="nota">Este documento es una factura proforma y no tiene validez como factura.</div>` : ''
  const pie = empresa.textoPie ? `<div class="pie">${esc(empresa.textoPie)}</div>` : ''
  const marcaAgua = sinEmitir ? `<div class="marca-agua">BORRADOR</div>` : ''

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${esc(titulo)} ${esc(doc.codigo ?? '')}</title>
<style>${estilos(opciones.fuentes)}</style>
</head>
<body>
<div class="pagina">
${marcaAgua}
<div class="cabecera">
  <div class="emisor">
    ${opciones.logo ? `<img class="logo" src="${esc(opciones.logo)}" alt="">` : ''}
    <div class="nombre">${esc(nombreEmpresa)}</div>
    ${datosEmisor}
  </div>
  <div class="titulo">
    <h1>${esc(titulo)}</h1>
    <table>${filasDatos.map(([e, v]) => `<tr><td class="etiqueta">${esc(e)}</td><td class="valor">${esc(v)}</td></tr>`).join('')}</table>
  </div>
</div>
<div class="fila-cliente"><div class="cliente"><div class="etiqueta">Cliente</div>${datosCliente}</div></div>
${avisoRectificativa}
<table class="lineas">
<thead><tr>${cabeceraTabla}</tr></thead>
<tbody>
${filas}
</tbody>
</table>
<div class="pie-tabla">
  <div class="info">${bloquesInfo}</div>
  <table class="totales">${filasTotales}</table>
</div>
${condiciones}
${firma}
${notaProforma}
${pie}
</div>
</body>
</html>`
}
