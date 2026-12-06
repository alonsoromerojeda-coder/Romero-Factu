import { beforeEach, describe, expect, it } from 'vitest'
import { calcularTotales } from '@shared/calculos'
import type { BaseDatos, DocumentoEntrada, Linea } from '@shared/tipos'
import { baseDatosVacia, clienteVacio } from '@shared/valores'
import * as s from '../../src/main/servicios'

const AHORA = new Date(2026, 9, 12, 10, 0)

function linea(concepto: string, precio: number, cantidad = 1): Linea {
  return { id: '', productoId: null, concepto, detalle: '', cantidad, unidad: 'ud', precio, descuento: 0, iva: 21 }
}

function entrada(tipo: DocumentoEntrada['tipo'], extra: Partial<DocumentoEntrada> = {}): DocumentoEntrada {
  return {
    tipo,
    fecha: '2026-10-12',
    clienteId: null,
    cliente: { ...clienteVacio(), nombre: 'Juan Pérez', nif: '12345678Z' },
    lineas: [linea('Toldo de brazos', 800), linea('Motor', 200)],
    observaciones: '',
    formaPago: 'Transferencia bancaria',
    ...extra
  }
}

let d: BaseDatos

beforeEach(() => {
  d = baseDatosVacia()
  d.ajustes.empresa = {
    ...d.ajustes.empresa,
    titular: 'Titular de Ejemplo',
    nif: '43000000R',
    direccion: 'Calle Mayor 1',
    cp: '07001',
    poblacion: 'Palma'
  }
})

describe('clientes', () => {
  it('un cliente nuevo en una factura se guarda en Clientes', () => {
    const doc = s.guardarDocumento(d, entrada('factura'), AHORA)
    expect(d.clientes).toHaveLength(1)
    expect(doc.clienteId).toBe(d.clientes[0].id)
    expect(d.clientes[0].nombre).toBe('Juan Pérez')
  })

  it('no duplica clientes con el mismo NIF', () => {
    s.guardarDocumento(d, entrada('factura'), AHORA)
    s.guardarDocumento(d, entrada('presupuesto', { cliente: { ...clienteVacio(), nombre: 'J. Pérez', nif: '12345678-z' } }), AHORA)
    expect(d.clientes).toHaveLength(1)
    expect(() => s.guardarCliente(d, { nombre: 'Otro', nif: '12345678Z' })).toThrow(/Ya hay un cliente/)
  })

  it('al corregir un cliente se actualizan sus documentos sin emitir, no los emitidos', () => {
    const emitida = s.guardarDocumento(d, entrada('factura'), AHORA)
    s.emitirFactura(d, emitida.id, AHORA)
    const presupuesto = s.guardarDocumento(d, entrada('presupuesto', { clienteId: emitida.clienteId }), AHORA)
    s.guardarCliente(d, { ...d.clientes[0], direccion: 'Calle Nueva 5' }, AHORA)
    expect(presupuesto.cliente.direccion).toBe('Calle Nueva 5')
    expect(emitida.cliente.direccion).toBe('')
  })

  it('pide los datos del cliente', () => {
    expect(() => s.guardarDocumento(d, entrada('factura', { cliente: clienteVacio() }), AHORA)).toThrow(/cliente/)
  })
})

describe('numeración', () => {
  it('los presupuestos y proformas se numeran al guardar; las facturas al emitir', () => {
    const p1 = s.guardarDocumento(d, entrada('presupuesto'), AHORA)
    const p2 = s.guardarDocumento(d, entrada('presupuesto'), AHORA)
    const pro = s.guardarDocumento(d, entrada('proforma'), AHORA)
    const f = s.guardarDocumento(d, entrada('factura'), AHORA)
    expect([p1.codigo, p2.codigo, pro.codigo]).toEqual(['P-2026-0001', 'P-2026-0002', 'PRO-2026-0001'])
    expect(f.codigo).toBeNull()
    s.emitirFactura(d, f.id, AHORA)
    expect(f.codigo).toBe('F-2026-0001')
  })

  it('las proformas no gastan números de factura', () => {
    s.guardarDocumento(d, entrada('proforma'), AHORA)
    const f = s.guardarDocumento(d, entrada('factura'), AHORA)
    s.emitirFactura(d, f.id, AHORA)
    expect(f.codigo).toBe('F-2026-0001')
  })

  it('sigue la numeración que se ponga en Datos y no deja repetir números', () => {
    d.ajustes.series.factura.siguiente['2026'] = 145
    const f = s.guardarDocumento(d, entrada('factura'), AHORA)
    s.emitirFactura(d, f.id, AHORA)
    expect(f.codigo).toBe('F-2026-0145')
    const ajustes = structuredClone(d.ajustes)
    ajustes.series.factura.siguiente['2026'] = 100
    expect(() => s.guardarAjustes(d, ajustes)).toThrow(/ya existe el F-2026-0145/)
  })

  it('empieza de 1 cada año', () => {
    const f1 = s.guardarDocumento(d, entrada('factura', { fecha: '2026-12-30' }), AHORA)
    s.emitirFactura(d, f1.id, new Date(2027, 0, 2))
    const f2 = s.guardarDocumento(d, entrada('factura', { fecha: '2027-01-02' }), AHORA)
    s.emitirFactura(d, f2.id, new Date(2027, 0, 2))
    expect(f2.codigo).toBe('F-2027-0001')
  })

  it('no deja emitir con fecha anterior a la última factura', () => {
    const f1 = s.guardarDocumento(d, entrada('factura', { fecha: '2026-10-12' }), AHORA)
    s.emitirFactura(d, f1.id, AHORA)
    const f2 = s.guardarDocumento(d, entrada('factura', { fecha: '2026-10-01' }), AHORA)
    expect(() => s.emitirFactura(d, f2.id, AHORA)).toThrow(/orden de fecha/)
    expect(f2.codigo).toBeNull()
  })
})

describe('emitir facturas', () => {
  it('una factura emitida se puede modificar conservando su número, pero no borrar', () => {
    const f = s.guardarDocumento(d, entrada('factura'), AHORA)
    s.emitirFactura(d, f.id, AHORA)
    expect(f.estado).toBe('emitida')
    expect(f.emisor?.nif).toBe('43000000R')
    const modificada = s.guardarDocumento(
      d,
      { ...entrada('factura', { lineas: [linea('Toldo de brazos', 900)] }), id: f.id },
      AHORA
    )
    expect(modificada.codigo).toBe('F-2026-0001')
    expect(modificada.estado).toBe('emitida')
    expect(calcularTotales(modificada.lineas).total).toBe(1089)
    // Tiene que seguir siendo una factura válida.
    expect(() =>
      s.guardarDocumento(d, { ...entrada('factura', { lineas: [] }), id: f.id }, AHORA)
    ).toThrow(/ninguna línea/)
    expect(() => s.borrarDocumento(d, f.id)).toThrow(/Modificar factura/)
  })

  it('al modificar una factura, la fecha sigue en orden y en el mismo año', () => {
    const f1 = s.guardarDocumento(d, entrada('factura', { fecha: '2026-10-01' }), AHORA)
    s.emitirFactura(d, f1.id, AHORA)
    const f2 = s.guardarDocumento(d, entrada('factura', { fecha: '2026-10-10' }), AHORA)
    s.emitirFactura(d, f2.id, AHORA)
    const cambiarFecha = (id: string, fechaNueva: string) =>
      s.guardarDocumento(d, { ...entrada('factura', { fecha: fechaNueva }), id }, AHORA)
    expect(() => cambiarFecha(f1.id, '2026-10-11')).toThrow(/posterior a la de la factura F-2026-0002/)
    expect(() => cambiarFecha(f2.id, '2026-09-30')).toThrow(/anterior a la de la factura F-2026-0001/)
    expect(() => cambiarFecha(f1.id, '2025-12-31')).toThrow(/año 2026/)
    expect(cambiarFecha(f1.id, '2026-10-05').fecha).toBe('2026-10-05')
  })

  it('pide los datos de la empresa y el NIF del cliente', () => {
    d.ajustes.empresa.nif = ''
    const f = s.guardarDocumento(d, entrada('factura', { cliente: { ...clienteVacio(), nombre: 'Sin NIF' } }), AHORA)
    const problemas = s.problemasParaEmitir(d, f, AHORA)
    expect(problemas.join(' ')).toMatch(/el NIF/)
    expect(problemas.join(' ')).toMatch(/NIF del cliente/)
    expect(() => s.emitirFactura(d, f.id, AHORA)).toThrow()
  })

  it('quita las líneas vacías al guardar', () => {
    const f = s.guardarDocumento(
      d,
      entrada('factura', { lineas: [linea('Lona', 50), { ...linea('', 0), cantidad: 1 }] }),
      AHORA
    )
    expect(f.lineas).toHaveLength(1)
  })
})

describe('rectificativas', () => {
  it('anula la factura original con importes en negativo', () => {
    const f = s.guardarDocumento(d, entrada('factura'), AHORA)
    s.emitirFactura(d, f.id, AHORA)
    const r = s.crearRectificativa(d, f.id, AHORA)
    expect(r.tipo).toBe('rectificativa')
    expect(calcularTotales(r.lineas).total).toBe(-calcularTotales(f.lineas).total)
    expect(s.crearRectificativa(d, f.id, AHORA).id).toBe(r.id)
    // El motivo no es obligatorio.
    s.emitirFactura(d, r.id, AHORA)
    expect(r.codigo).toBe('R-2026-0001')
  })

  it('no se pueden rectificar borradores', () => {
    const f = s.guardarDocumento(d, entrada('factura'), AHORA)
    expect(() => s.crearRectificativa(d, f.id, AHORA)).toThrow()
  })
})

describe('presupuesto → señal → factura', () => {
  it('cobra la señal y la descuenta al pasar a factura', () => {
    const p = s.guardarDocumento(d, entrada('presupuesto'), AHORA)
    expect(calcularTotales(p.lineas).total).toBe(1210)

    const senal = s.crearFacturaSenal(d, p.id, { tipo: 'porcentaje', valor: 50 }, AHORA)
    expect(senal.esAnticipo).toBe(true)
    expect(calcularTotales(senal.lineas).total).toBe(605)
    expect(p.estado).toBe('aceptado')

    expect(() => s.pasarAFactura(d, p.id, AHORA)).toThrow(/sin emitir/)
    s.emitirFactura(d, senal.id, AHORA)

    const final = s.pasarAFactura(d, p.id, AHORA)
    expect(final.tipo).toBe('factura')
    expect(final.origenId).toBe(p.id)
    expect(final.anticiposDescontados).toEqual([senal.id])
    expect(calcularTotales(final.lineas).total).toBe(605)
    expect(p.estado).toBe('facturado')
    expect(s.pasarAFactura(d, p.id, AHORA).id).toBe(final.id)

    s.emitirFactura(d, final.id, AHORA)
    expect([senal.codigo, final.codigo]).toEqual(['F-2026-0001', 'F-2026-0002'])
  })

  it('si se borra el borrador de la factura, el presupuesto vuelve a estar aceptado', () => {
    const p = s.guardarDocumento(d, entrada('presupuesto'), AHORA)
    const f = s.pasarAFactura(d, p.id, AHORA)
    s.borrarDocumento(d, f.id)
    expect(p.estado).toBe('aceptado')
    expect(p.facturaId).toBeNull()
  })

  it('una proforma pasa a factura con los mismos datos', () => {
    const pro = s.guardarDocumento(d, entrada('proforma'), AHORA)
    const f = s.pasarAFactura(d, pro.id, AHORA)
    expect(f.lineas.map((l) => l.concepto)).toEqual(['Toldo de brazos', 'Motor'])
    expect(pro.estado).toBe('facturado')
  })

  it('no deja borrar un presupuesto con señales emitidas', () => {
    const p = s.guardarDocumento(d, entrada('presupuesto'), AHORA)
    const senal = s.crearFacturaSenal(d, p.id, { tipo: 'importe', valor: 300 }, AHORA)
    s.emitirFactura(d, senal.id, AHORA)
    expect(calcularTotales(senal.lineas).total).toBe(300)
    expect(() => s.borrarDocumento(d, p.id)).toThrow(/señal/)
  })
})

describe('productos y cobros', () => {
  it('guarda productos y evita nombres repetidos', () => {
    s.guardarProducto(d, { nombre: 'Lona acrílica', precio: 25, unidad: 'm²', iva: 21 }, AHORA)
    expect(() => s.guardarProducto(d, { nombre: 'lona  ACRÍLICA', precio: 30 }, AHORA)).toThrow(/Ya hay un producto/)
    expect(() => s.guardarProducto(d, { nombre: 'Sin precio', precio: Number.NaN }, AHORA)).toThrow(/precio/)
  })

  it('marca facturas como cobradas', () => {
    const f = s.guardarDocumento(d, entrada('factura'), AHORA)
    expect(() => s.marcarCobrada(d, f.id, true, null, AHORA)).toThrow()
    s.emitirFactura(d, f.id, AHORA)
    s.marcarCobrada(d, f.id, true, null, AHORA)
    expect(f.cobrada).toBe(true)
    expect(f.fechaCobro).toBe('2026-10-12')
  })
})
