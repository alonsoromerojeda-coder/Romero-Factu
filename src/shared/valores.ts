// Valores por defecto y objetos vacíos.

import type { Ajustes, BaseDatos, DatosCliente, DatosEmpresa, Linea } from './tipos'

export const VERSION_DATOS = 1

export const TIPOS_IVA = [21, 10, 4, 0]

export const UNIDADES = ['ud', 'm', 'm²', 'ml', 'h', 'kg', 'rollo', 'juego']

export const FORMAS_PAGO = [
  'Transferencia bancaria',
  'Efectivo',
  'Tarjeta',
  'Bizum',
  'Domiciliación bancaria',
  'Pagaré'
]

export function empresaVacia(): DatosEmpresa {
  return {
    nombreComercial: '',
    titular: '',
    nif: '',
    direccion: '',
    cp: '',
    poblacion: '',
    provincia: 'Illes Balears',
    telefono: '',
    email: '',
    web: '',
    iban: '',
    swift: '',
    logo: null,
    textoPie: ''
  }
}

export function ajustesPorDefecto(): Ajustes {
  return {
    empresa: empresaVacia(),
    ivaPorDefecto: 21,
    formaPagoPorDefecto: 'Transferencia bancaria',
    validezPresupuestoDias: 30,
    condicionesPresupuesto:
      'Los trabajos no incluidos en este presupuesto se facturarán aparte.',
    porcentajeSenal: 50,
    series: {
      factura: { prefijo: 'F', siguiente: {} },
      rectificativa: { prefijo: 'R', siguiente: {} },
      proforma: { prefijo: 'PRO', siguiente: {} },
      presupuesto: { prefijo: 'P', siguiente: {} }
    },
    carpetaPdf: null,
    carpetaCopias: null
  }
}

export function baseDatosVacia(): BaseDatos {
  return {
    version: VERSION_DATOS,
    ajustes: ajustesPorDefecto(),
    clientes: [],
    productos: [],
    documentos: []
  }
}

export function clienteVacio(): DatosCliente {
  return {
    nombre: '',
    nif: '',
    direccion: '',
    cp: '',
    poblacion: '',
    provincia: '',
    telefono: '',
    email: ''
  }
}

let contador = 0

/** Identificador único (sirve en el proceso principal y en la interfaz). */
export function nuevoId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID()
  contador += 1
  return `${Date.now().toString(36)}-${contador}-${Math.random().toString(36).slice(2, 10)}`
}

export function lineaNueva(iva: number): Linea {
  return {
    id: nuevoId(),
    productoId: null,
    concepto: '',
    detalle: '',
    cantidad: 1,
    unidad: 'ud',
    precio: 0,
    descuento: 0,
    iva
  }
}
