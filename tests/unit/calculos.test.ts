import { describe, expect, it } from 'vitest'
import { baseDesdeTotal, basesSenal, calcularTotales, importeLinea } from '@shared/calculos'
import { euros, fecha, hoy, parsearNumero, redondear, sumarDias, trimestreDe } from '@shared/formato'
import { nifValido, tipoNif } from '@shared/nif'
import type { Linea } from '@shared/tipos'

function linea(precio: number, cantidad = 1, iva = 21, descuento = 0): Linea {
  return { id: 'x', productoId: null, concepto: 'X', detalle: '', cantidad, unidad: 'ud', precio, descuento, iva }
}

describe('redondeo y formato', () => {
  it('redondea a céntimos sin errores de coma flotante', () => {
    expect(redondear(1.005)).toBe(1.01)
    expect(redondear(1234.565)).toBe(1234.57)
    expect(redondear(0.285)).toBe(0.29)
    expect(redondear(-1.005)).toBe(-1.01)
    expect(redondear(2.675)).toBe(2.68)
    expect(redondear(-0.001)).toBe(0)
  })

  it('formatea importes al estilo español', () => {
    expect(euros(1234.5)).toBe('1.234,50 €')
    expect(euros(0)).toBe('0,00 €')
    expect(euros(-210)).toBe('-210,00 €')
    expect(euros(1234567.891)).toBe('1.234.567,89 €')
  })

  it('entiende números con coma o punto', () => {
    expect(parsearNumero('12,5')).toBe(12.5)
    expect(parsearNumero('1.234,56')).toBe(1234.56)
    expect(parsearNumero('12.5')).toBe(12.5)
    expect(parsearNumero(' 300 € ')).toBe(300)
    expect(parsearNumero('-3,2')).toBe(-3.2)
    expect(parsearNumero('')).toBeNull()
    expect(parsearNumero('abc')).toBeNull()
    expect(parsearNumero('1,2,3')).toBeNull()
  })

  it('maneja fechas locales', () => {
    expect(hoy(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(fecha('2026-10-12')).toBe('12/10/2026')
    expect(sumarDias('2026-12-15', 30)).toBe('2027-01-14')
    expect(trimestreDe('2026-03-31')).toBe(1)
    expect(trimestreDe('2026-04-01')).toBe(2)
    expect(trimestreDe('2026-12-31')).toBe(4)
  })
})

describe('importes de líneas y totales', () => {
  it('calcula cantidad × precio con descuento', () => {
    expect(importeLinea(linea(25, 3.5))).toBe(87.5)
    expect(importeLinea(linea(100, 2, 21, 10))).toBe(180)
    expect(importeLinea(linea(33.333, 3))).toBe(100)
  })

  it('calcula base, IVA y total', () => {
    const t = calcularTotales([linea(100), linea(50, 2)])
    expect(t.base).toBe(200)
    expect(t.cuotaIva).toBe(42)
    expect(t.total).toBe(242)
    expect(t.desglose).toEqual([{ iva: 21, base: 200, cuota: 42 }])
  })

  it('desglosa varios tipos de IVA', () => {
    const t = calcularTotales([linea(100, 1, 21), linea(100, 1, 10)])
    expect(t.desglose).toEqual([
      { iva: 21, base: 100, cuota: 21 },
      { iva: 10, base: 100, cuota: 10 }
    ])
    expect(t.total).toBe(231)
  })

  it('una rectificativa en negativo da exactamente el total contrario', () => {
    const lineas = [linea(19.99, 3), linea(0.05, 7)]
    const negativas = lineas.map((l) => ({ ...l, cantidad: -l.cantidad }))
    expect(calcularTotales(negativas).total).toBe(-calcularTotales(lineas).total)
  })
})

describe('señal (anticipo)', () => {
  it('calcula un porcentaje del presupuesto', () => {
    const bases = basesSenal([linea(1000)], { tipo: 'porcentaje', valor: 50 })
    expect(bases).toEqual([{ iva: 21, base: 500, cuota: 105 }])
  })

  it('a partir de un importe con IVA incluido da ese total exacto', () => {
    const [b] = basesSenal([linea(1000)], { tipo: 'importe', valor: 500 })
    expect(b.base).toBe(413.22)
    expect(redondear(b.base + b.cuota)).toBe(500)
    for (const total of [1, 99.99, 123.45, 777.77, 1000]) {
      const base = baseDesdeTotal(total, 21)
      expect(Math.abs(redondear(base + redondear(base * 0.21)) - total)).toBeLessThanOrEqual(0.01)
    }
  })

  it('no deja cobrar más que el total', () => {
    expect(() => basesSenal([linea(100)], { tipo: 'importe', valor: 500 })).toThrow()
    expect(() => basesSenal([linea(100)], { tipo: 'porcentaje', valor: 120 })).toThrow()
    expect(() => basesSenal([], { tipo: 'porcentaje', valor: 50 })).toThrow()
  })
})

describe('NIF', () => {
  it('reconoce DNI, NIE y CIF válidos', () => {
    expect(nifValido('12345678Z')).toBe(true)
    expect(nifValido('12.345.678-z')).toBe(true)
    expect(nifValido('X1234567L')).toBe(true)
    expect(nifValido('A82018474')).toBe(true)
    expect(nifValido('ESA82018474')).toBe(true)
    expect(tipoNif('B12345678')).toBe('CIF')
  })

  it('detecta letras de control incorrectas', () => {
    expect(nifValido('12345678A')).toBe(false)
    expect(nifValido('X1234567A')).toBe(false)
    expect(nifValido('A82018475')).toBe(false)
    expect(nifValido('hola')).toBe(false)
  })
})
