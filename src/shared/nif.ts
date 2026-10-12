// Comprobación de NIF, NIE y CIF españoles (solo para avisar de errores al escribir).

const LETRAS_DNI = 'TRWAGMYFPDXBNJZSQVHLCKE'
const LETRAS_CONTROL_CIF = 'JABCDEFGHI'

export type TipoNif = 'DNI' | 'NIE' | 'CIF' | 'desconocido'

export function normalizarNif(nif: string): string {
  let limpio = nif.toUpperCase().replace(/[\s.\-_/]/g, '')
  // NIF-IVA intracomunitario español: ES + NIF
  if (/^ES[0-9A-Z]\d{7}[0-9A-Z]$/.test(limpio)) limpio = limpio.slice(2)
  return limpio
}

function letraDni(numero: number): string {
  return LETRAS_DNI[numero % 23]
}

function controlCif(digitos: string): number {
  let suma = 0
  for (let i = 0; i < digitos.length; i++) {
    const d = Number(digitos[i])
    if (i % 2 === 0) {
      const doble = d * 2
      suma += Math.floor(doble / 10) + (doble % 10)
    } else {
      suma += d
    }
  }
  return (10 - (suma % 10)) % 10
}

export function tipoNif(nif: string): TipoNif {
  const n = normalizarNif(nif)
  if (/^\d{8}[A-Z]$/.test(n)) return 'DNI'
  if (/^[XYZ]\d{7}[A-Z]$/.test(n)) return 'NIE'
  if (/^[ABCDEFGHJKLMNPQRSUVW]\d{7}[0-9A-J]$/.test(n)) return 'CIF'
  return 'desconocido'
}

/** true si el NIF/NIE/CIF español tiene el formato y la letra de control correctos. */
export function nifValido(nif: string): boolean {
  const n = normalizarNif(nif)
  switch (tipoNif(n)) {
    case 'DNI':
      return letraDni(Number(n.slice(0, 8))) === n[8]
    case 'NIE': {
      const numero = Number('XYZ'.indexOf(n[0]) + n.slice(1, 8))
      return letraDni(numero) === n[8]
    }
    case 'CIF': {
      const letra = n[0]
      const control = controlCif(n.slice(1, 8))
      const final = n[8]
      const esLetra = /[A-J]/.test(final)
      const valeLetra = final === LETRAS_CONTROL_CIF[control]
      const valeDigito = final === String(control)
      if ('KLMNPQRSW'.includes(letra)) return esLetra && valeLetra
      if ('ABEH'.includes(letra)) return !esLetra && valeDigito
      return esLetra ? valeLetra : valeDigito
    }
    default:
      return false
  }
}
