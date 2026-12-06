import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { Almacen, normalizarBaseDatos } from '../../src/main/almacen'
import { hacerCopias, listarCopias } from '../../src/main/copias'
import { escribirListado, filasListado } from '../../src/main/excel'
import { htmlDocumento } from '../../src/main/plantilla'
import * as s from '../../src/main/servicios'
import { baseDatosVacia, clienteVacio } from '@shared/valores'

function carpetaTemporal(): string {
  return mkdtempSync(join(tmpdir(), 'romero-factu-test-'))
}

describe('almacén de datos', () => {
  it('guarda en disco y vuelve a cargar', async () => {
    const ruta = join(carpetaTemporal(), 'datos', 'romero-factu.json')
    const almacen = Almacen.abrir(ruta)
    await almacen.modificar((d) => s.guardarCliente(d, { nombre: 'Ana' }))
    expect(existsSync(ruta)).toBe(true)
    const otra = Almacen.abrir(ruta)
    expect(otra.leer((d) => d.clientes.map((c) => c.nombre))).toEqual(['Ana'])
  })

  it('si un cambio falla, los datos no cambian', async () => {
    const ruta = join(carpetaTemporal(), 'romero-factu.json')
    const almacen = Almacen.abrir(ruta)
    await almacen.modificar((d) => s.guardarCliente(d, { nombre: 'Ana' }))
    await expect(
      almacen.modificar((d) => {
        s.guardarCliente(d, { nombre: 'Luis' })
        throw new s.ErrorUsuario('fallo')
      })
    ).rejects.toThrow('fallo')
    expect(almacen.leer((d) => d.clientes.length)).toBe(1)
    // Y se pueden seguir haciendo cambios después del fallo.
    await almacen.modificar((d) => s.guardarCliente(d, { nombre: 'Eva' }))
    expect(Almacen.abrir(ruta).leer((d) => d.clientes.length)).toBe(2)
  })

  it('recupera la versión anterior si el archivo está dañado', async () => {
    const ruta = join(carpetaTemporal(), 'romero-factu.json')
    const almacen = Almacen.abrir(ruta)
    await almacen.modificar((d) => s.guardarCliente(d, { nombre: 'Ana' }))
    await almacen.modificar((d) => s.guardarCliente(d, { nombre: 'Luis' }))
    writeFileSync(ruta, '{ esto no es json')
    const recuperado = Almacen.abrir(ruta)
    expect(recuperado.leer((d) => d.clientes.map((c) => c.nombre))).toEqual(['Ana'])
    expect(readdirSync(join(ruta, '..')).some((n) => n.includes('.danado-'))).toBe(true)
  })

  it('completa los campos que falten en datos antiguos', () => {
    const d = normalizarBaseDatos({ version: 1, ajustes: { ivaPorDefecto: 10 }, documentos: [{ id: 'a', tipo: 'factura' }] })
    expect(d.ajustes.ivaPorDefecto).toBe(10)
    expect(d.ajustes.series.factura.prefijo).toBe('F')
    expect(d.documentos[0].anticiposDescontados).toEqual([])
    expect(() => normalizarBaseDatos({ version: 99, ajustes: {}, documentos: [] })).toThrow(/más nueva/)
    expect(() => normalizarBaseDatos('hola')).toThrow()
  })
})

describe('copias de seguridad', () => {
  it('hace una copia por día y guarda como mucho 60', async () => {
    const carpeta = carpetaTemporal()
    const datos = join(carpeta, 'datos.json')
    writeFileSync(datos, JSON.stringify(baseDatosVacia()))
    for (let dia = 0; dia < 65; dia++) {
      await hacerCopias(datos, join(carpeta, 'copias'), join(carpeta, 'drive'), new Date(2026, 0, 1 + dia))
    }
    const copias = await listarCopias(join(carpeta, 'copias'))
    expect(copias).toHaveLength(60)
    expect(copias[0].fecha).toBe('2026-03-06')
    expect(await listarCopias(join(carpeta, 'drive'))).toHaveLength(60)
  })
})

describe('plantilla y listado', () => {
  function datosDePrueba() {
    const d = baseDatosVacia()
    Object.assign(d.ajustes.empresa, {
      nombreComercial: 'Toldos Romero',
      titular: 'Titular de Ejemplo',
      nif: '43000000R',
      direccion: 'Calle Mayor 1',
      cp: '07001',
      poblacion: 'Palma',
      iban: 'ES12 3456',
      swift: 'CAIXESBBXXX'
    })
    const doc = s.guardarDocumento(d, {
      tipo: 'factura',
      fecha: '2026-10-12',
      clienteId: null,
      cliente: { ...clienteVacio(), nombre: 'Ferretería <Pepe> & Hijos', nif: 'B12345678' },
      lineas: [
        { id: '', productoId: null, concepto: 'Lona', detalle: 'Color verde\n3 × 2 m', cantidad: 6, unidad: 'm²', precio: 25, descuento: 0, iva: 21 }
      ],
      observaciones: '',
      formaPago: 'Transferencia bancaria'
    }, new Date(2026, 9, 12))
    return { d, doc }
  }

  it('escapa los textos y muestra los totales', () => {
    const { d, doc } = datosDePrueba()
    const html = htmlDocumento(doc, d.ajustes.empresa, { logo: null, fuentes: null })
    expect(html).toContain('Ferretería &lt;Pepe&gt; &amp; Hijos')
    expect(html).not.toContain('<Pepe>')
    expect(html).toContain('150,00 €')
    expect(html).toContain('181,50 €')
    expect(html).toContain('BORRADOR')
    expect(html).toContain('6 m²')
    expect(html).toContain('SWIFT/BIC:</span> CAIXESBBXXX')
    const presupuesto = s.guardarDocumento(
      d,
      { ...doc, id: undefined, tipo: 'presupuesto', clienteId: doc.clienteId, condiciones: 'Pago a 30 días' },
      new Date(2026, 9, 12)
    )
    const htmlPresupuesto = htmlDocumento(presupuesto, d.ajustes.empresa, { logo: null, fuentes: null })
    expect(htmlPresupuesto).toContain('Pago a 30 días')
    expect(htmlPresupuesto).not.toContain('Conforme del cliente')
    s.emitirFactura(d, doc.id, new Date(2026, 9, 12))
    const emitida = htmlDocumento(doc, doc.emisor!, { logo: null, fuentes: null })
    expect(emitida).toContain('F-2026-0001')
    expect(emitida).not.toContain('BORRADOR')
  })

  it('crea el Excel del trimestre', async () => {
    const { d, doc } = datosDePrueba()
    s.emitirFactura(d, doc.id, new Date(2026, 9, 12))
    const filas = filasListado(d.documentos, 2026, 4)
    expect(filas).toHaveLength(1)
    expect(filas[0]).toMatchObject({ codigo: 'F-2026-0001', base: 150, cuota: 31.5, total: 181.5 })
    expect(filasListado(d.documentos, 2026, 3)).toHaveLength(0)
    const ruta = join(carpetaTemporal(), 'listado.xlsx')
    await escribirListado(ruta, filas, 2026, 4)
    expect(readFileSync(ruta).subarray(0, 2).toString()).toBe('PK')
  })
})
