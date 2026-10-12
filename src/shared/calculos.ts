// Cálculo de importes, IVA y totales de un documento.

import { redondear } from './formato'
import type { Linea, ModoSenal } from './tipos'

export interface DesgloseIva {
  iva: number
  base: number
  cuota: number
}

export interface Totales {
  base: number
  cuotaIva: number
  total: number
  desglose: DesgloseIva[]
}

/** Importe de una línea sin IVA: cantidad × precio − descuento, redondeado a céntimos. */
export function importeLinea(linea: Pick<Linea, 'cantidad' | 'precio' | 'descuento'>): number {
  const bruto = (linea.cantidad || 0) * (linea.precio || 0)
  return redondear(bruto * (1 - (linea.descuento || 0) / 100))
}

/** Una línea sin concepto ni importe no cuenta (es la fila vacía del final). */
export function lineaVacia(linea: Linea): boolean {
  return linea.concepto.trim() === '' && linea.detalle.trim() === '' && importeLinea(linea) === 0
}

/**
 * Totales del documento. El IVA se calcula sobre la suma de bases de cada tipo,
 * como se hace en las facturas.
 */
export function calcularTotales(lineas: Linea[]): Totales {
  const basesPorIva = new Map<number, number>()
  for (const linea of lineas) {
    const iva = Number(linea.iva) || 0
    basesPorIva.set(iva, redondear((basesPorIva.get(iva) ?? 0) + importeLinea(linea)))
  }
  const desglose = [...basesPorIva.entries()]
    .map(([iva, base]) => ({ iva, base, cuota: redondear((base * iva) / 100) }))
    .filter((d) => d.base !== 0 || basesPorIva.size === 1)
    .sort((a, b) => b.iva - a.iva)
  const base = redondear(desglose.reduce((s, d) => s + d.base, 0))
  const cuotaIva = redondear(desglose.reduce((s, d) => s + d.cuota, 0))
  return { base, cuotaIva, total: redondear(base + cuotaIva), desglose }
}

/** Total con IVA a partir de una base y un tipo. */
function totalDe(base: number, iva: number): number {
  return redondear(base + redondear((base * iva) / 100))
}

/**
 * Busca la base que, sumándole su IVA, da exactamente el total pedido
 * (por ejemplo, una señal de 500 € con IVA incluido → base 413,22 €).
 */
export function baseDesdeTotal(total: number, iva: number): number {
  const aproximada = redondear(total / (1 + iva / 100))
  let mejor = aproximada
  for (const delta of [0, -0.01, 0.01, -0.02, 0.02]) {
    const candidata = redondear(aproximada + delta)
    if (totalDe(candidata, iva) === redondear(total)) return candidata
    if (Math.abs(totalDe(candidata, iva) - total) < Math.abs(totalDe(mejor, iva) - total)) {
      mejor = candidata
    }
  }
  return mejor
}

/**
 * Bases de la factura de señal, una por cada tipo de IVA del presupuesto.
 * - porcentaje: ese % de cada base.
 * - importe: cantidad cobrada con IVA incluido, repartida en proporción.
 */
export function basesSenal(lineas: Linea[], modo: ModoSenal): DesgloseIva[] {
  const totales = calcularTotales(lineas)
  if (totales.total <= 0) {
    throw new Error('El presupuesto no tiene importe, no se puede calcular la señal.')
  }
  if (!(modo.valor > 0)) {
    throw new Error('Indique cuánto se cobra de señal.')
  }
  if (modo.tipo === 'porcentaje') {
    if (modo.valor > 100) throw new Error('La señal no puede ser más del 100 %.')
    return totales.desglose.map((d) => {
      const base = redondear((d.base * modo.valor) / 100)
      return { iva: d.iva, base, cuota: redondear((base * d.iva) / 100) }
    })
  }
  if (modo.valor > totales.total) {
    throw new Error('La señal no puede ser mayor que el total del presupuesto.')
  }
  const proporcion = modo.valor / totales.total
  const bases = totales.desglose.map((d) => ({ iva: d.iva, base: redondear(d.base * proporcion) }))
  // Ajuste de céntimos para que el total cobrado coincida exactamente.
  if (bases.length === 1) {
    bases[0].base = baseDesdeTotal(modo.valor, bases[0].iva)
  } else {
    const resto = bases.slice(1).reduce((s, b) => s + totalDe(b.base, b.iva), 0)
    bases[0].base = baseDesdeTotal(redondear(modo.valor - resto), bases[0].iva)
  }
  return bases.map((b) => ({ ...b, cuota: redondear((b.base * b.iva) / 100) }))
}
