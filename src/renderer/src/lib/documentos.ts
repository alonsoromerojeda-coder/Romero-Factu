// Ayudas para enseñar documentos en pantalla.

import { calcularTotales } from '@shared/calculos'
import type { Documento, TipoDocumento } from '@shared/tipos'

export type ColorInsignia = 'gris' | 'azul' | 'verde' | 'naranja' | 'rojo' | 'morado'

export function nombreTipo(doc: Pick<Documento, 'tipo' | 'esAnticipo'>): string {
  switch (doc.tipo) {
    case 'proforma':
      return 'Factura proforma'
    case 'presupuesto':
      return 'Presupuesto'
    case 'rectificativa':
      return 'Factura rectificativa'
    default:
      return doc.esAnticipo ? 'Factura de señal' : 'Factura'
  }
}

export function nombreTipoNuevo(tipo: TipoDocumento): string {
  switch (tipo) {
    case 'proforma':
      return 'Nueva factura proforma'
    case 'presupuesto':
      return 'Nuevo presupuesto'
    case 'rectificativa':
      return 'Nueva factura rectificativa'
    default:
      return 'Nueva factura'
  }
}

export function rectificativasDe(doc: Documento, documentos: Documento[]): Documento[] {
  return documentos.filter((d) => d.tipo === 'rectificativa' && d.rectificaId === doc.id)
}

export function estadoDocumento(doc: Documento, documentos: Documento[]): { texto: string; color: ColorInsignia } {
  switch (doc.tipo) {
    case 'factura':
    case 'rectificativa': {
      if (doc.estado === 'borrador') return { texto: 'Borrador', color: 'gris' }
      if (rectificativasDe(doc, documentos).some((r) => r.estado === 'emitida')) {
        return { texto: 'Rectificada', color: 'morado' }
      }
      if (doc.tipo === 'rectificativa') {
        return doc.cobrada ? { texto: 'Rectificativa (devuelta)', color: 'morado' } : { texto: 'Rectificativa', color: 'morado' }
      }
      return doc.cobrada ? { texto: 'Cobrada', color: 'verde' } : { texto: 'Pendiente de cobro', color: 'naranja' }
    }
    case 'proforma':
      return doc.estado === 'facturado'
        ? { texto: 'Pasada a factura', color: 'verde' }
        : { texto: 'Proforma', color: 'azul' }
    default:
      switch (doc.estado) {
        case 'aceptado':
          return { texto: 'Aceptado', color: 'verde' }
        case 'rechazado':
          return { texto: 'Rechazado', color: 'rojo' }
        case 'facturado':
          return { texto: 'Facturado', color: 'gris' }
        default:
          return { texto: 'Pendiente', color: 'azul' }
      }
  }
}

export function totalDocumento(doc: Documento): number {
  return calcularTotales(doc.lineas).total
}

/** Orden de las listas: borradores primero, luego los más recientes. */
export function ordenarDocumentos(a: Documento, b: Documento): number {
  const borradorA = a.estado === 'borrador' ? 0 : 1
  const borradorB = b.estado === 'borrador' ? 0 : 1
  if (borradorA !== borradorB) return borradorA - borradorB
  if (a.fecha !== b.fecha) return a.fecha < b.fecha ? 1 : -1
  return (b.numeracion?.numero ?? 0) - (a.numeracion?.numero ?? 0) || (a.creado < b.creado ? 1 : -1)
}
