// Numeración de documentos por series y años: F-2026-0001, P-2026-0001…

import type { Ajustes, ClaveSerie, Documento } from './tipos'

export const NOMBRE_SERIE: Record<ClaveSerie, string> = {
  factura: 'Facturas',
  rectificativa: 'Facturas rectificativas',
  proforma: 'Facturas proforma',
  presupuesto: 'Presupuestos'
}

export function formatearCodigo(prefijo: string, anio: number, numero: number): string {
  const cuerpo = `${anio}-${String(numero).padStart(4, '0')}`
  const p = prefijo.trim()
  return p ? `${p}-${cuerpo}` : cuerpo
}

/** Número más alto ya usado en una serie y año. */
export function maximoUsado(documentos: Documento[], serie: ClaveSerie, anio: number): number {
  let maximo = 0
  for (const d of documentos) {
    if (d.numeracion && d.numeracion.serie === serie && d.numeracion.anio === anio) {
      maximo = Math.max(maximo, d.numeracion.numero)
    }
  }
  return maximo
}

/**
 * Próximo número de una serie para un año: el que se haya puesto en Datos,
 * pero nunca uno ya usado.
 */
export function proximoNumero(
  ajustes: Ajustes,
  documentos: Documento[],
  serie: ClaveSerie,
  anio: number
): number {
  const configurado = ajustes.series[serie].siguiente[String(anio)] ?? 1
  return Math.max(configurado, maximoUsado(documentos, serie, anio) + 1)
}
