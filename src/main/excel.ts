// Listado de facturas por trimestre en Excel, para la gestoría.

import writeXlsxFile from 'write-excel-file/node'
import type { Row } from 'write-excel-file/node'
import { calcularTotales } from '@shared/calculos'
import { redondear, trimestreDe } from '@shared/formato'
import type { Documento } from '@shared/tipos'

export interface FilaListado {
  fecha: string
  codigo: string
  tipo: string
  cliente: string
  nif: string
  base: number
  iva: number
  cuota: number
  total: number
  cobrada: boolean
}

/** Una fila por factura y tipo de IVA, ordenadas por serie y número. */
export function filasListado(documentos: Documento[], anio: number, trimestre: number): FilaListado[] {
  const facturas = documentos
    .filter(
      (d) =>
        d.estado === 'emitida' &&
        (d.tipo === 'factura' || d.tipo === 'rectificativa') &&
        Number(d.fecha.slice(0, 4)) === anio &&
        trimestreDe(d.fecha) === trimestre
    )
    .sort(
      (a, b) =>
        (a.tipo === b.tipo ? 0 : a.tipo === 'factura' ? -1 : 1) ||
        (a.numeracion?.numero ?? 0) - (b.numeracion?.numero ?? 0)
    )
  return facturas.flatMap((d) =>
    calcularTotales(d.lineas).desglose.map((g) => ({
      fecha: d.fecha,
      codigo: d.codigo ?? '',
      tipo: d.tipo === 'rectificativa' ? 'Rectificativa' : d.esAnticipo ? 'Señal' : 'Factura',
      cliente: d.cliente.nombre,
      nif: d.cliente.nif,
      base: g.base,
      iva: g.iva,
      cuota: g.cuota,
      total: redondear(g.base + g.cuota),
      cobrada: d.cobrada
    }))
  )
}

const EUROS = '#,##0.00 "€"'

export async function escribirListado(
  ruta: string,
  filas: FilaListado[],
  anio: number,
  trimestre: number
): Promise<void> {
  const negrita = { fontWeight: 'bold' as const }
  const cabecera: Row = [
    'Fecha',
    'Número',
    'Tipo',
    'Cliente',
    'NIF',
    'Base imponible',
    '% IVA',
    'Cuota IVA',
    'Total',
    'Cobrada'
  ].map((titulo) => ({ value: titulo, ...negrita, backgroundColor: '#DCE3EC' }))

  const cuerpo: Row[] = filas.map((f) => {
    const [a, m, d] = f.fecha.split('-').map(Number)
    return [
      { value: new Date(Date.UTC(a, m - 1, d)), type: Date, format: 'dd/mm/yyyy' },
      f.codigo,
      f.tipo,
      f.cliente,
      f.nif,
      { value: f.base, type: Number, format: EUROS },
      { value: f.iva, type: Number },
      { value: f.cuota, type: Number, format: EUROS },
      { value: f.total, type: Number, format: EUROS },
      f.cobrada ? 'Sí' : 'No'
    ]
  })

  const suma = (campo: 'base' | 'cuota' | 'total') => redondear(filas.reduce((s, f) => s + f[campo], 0))
  const totales: Row = [
    { value: 'TOTAL', ...negrita },
    null,
    null,
    null,
    null,
    { value: suma('base'), type: Number, format: EUROS, ...negrita },
    null,
    { value: suma('cuota'), type: Number, format: EUROS, ...negrita },
    { value: suma('total'), type: Number, format: EUROS, ...negrita },
    null
  ]

  await writeXlsxFile([cabecera, ...cuerpo, [], totales], {
    sheet: `${trimestre}T ${anio}`,
    columns: [
      { width: 12 },
      { width: 16 },
      { width: 14 },
      { width: 36 },
      { width: 14 },
      { width: 16 },
      { width: 8 },
      { width: 14 },
      { width: 16 },
      { width: 10 }
    ],
    stickyRowsCount: 1
  }).toFile(ruta)
}
