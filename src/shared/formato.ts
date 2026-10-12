// Formato de números, importes y fechas al estilo español.

const formatoImporte = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: 'always'
})

const formatoCantidad = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3,
  useGrouping: 'always'
})

/**
 * Redondeo comercial (la mitad se aleja del cero), sin los errores típicos de
 * los decimales en coma flotante (1,005 → 1,01).
 */
export function redondear(valor: number, decimales = 2): number {
  if (!Number.isFinite(valor)) return 0
  const factor = 10 ** decimales
  const signo = valor < 0 ? -1 : 1
  const escalado = Number((Math.abs(valor) * factor).toPrecision(15))
  const resultado = (signo * Math.round(escalado)) / factor
  return resultado === 0 ? 0 : resultado
}

/** 1234.5 → "1.234,50 €" */
export function euros(valor: number): string {
  return `${formatoImporte.format(redondear(valor))} €`
}

/** 1234.5 → "1.234,50" */
export function importe(valor: number): string {
  return formatoImporte.format(redondear(valor))
}

/** 2.5 → "2,5"; 3 → "3" */
export function cantidad(valor: number): string {
  return formatoCantidad.format(valor)
}

/** 21 → "21 %" ; 10.5 → "10,5 %" */
export function porcentaje(valor: number): string {
  return `${formatoCantidad.format(valor)} %`
}

/** Número para mostrar dentro de una casilla editable: 1234.5 → "1234,5". */
export function numeroParaCampo(valor: number): string {
  if (!Number.isFinite(valor)) return ''
  return String(redondear(valor, 4)).replace('.', ',')
}

/**
 * Convierte lo que escribe el usuario en un número. Acepta coma o punto
 * decimal: "12,5" → 12.5, "1.234,56" → 1234.56, "12.5" → 12.5.
 * Devuelve null si no es un número.
 */
export function parsearNumero(texto: string): number | null {
  let limpio = texto.trim().replace(/\s|€|%/g, '')
  if (limpio === '' || limpio === '-' || limpio === ',' || limpio === '.') return null
  if (limpio.includes(',')) {
    limpio = limpio.replace(/\./g, '').replace(',', '.')
  }
  if (!/^-?\d*\.?\d*$/.test(limpio)) return null
  const n = Number(limpio)
  return Number.isFinite(n) ? n : null
}

function dosCifras(n: number): string {
  return String(n).padStart(2, '0')
}

/** Fecha de hoy en hora local, como "AAAA-MM-DD". */
export function hoy(ahora: Date = new Date()): string {
  return `${ahora.getFullYear()}-${dosCifras(ahora.getMonth() + 1)}-${dosCifras(ahora.getDate())}`
}

/** "2026-10-12" → "12/10/2026" */
export function fecha(iso: string | null | undefined): string {
  if (!iso) return ''
  const [a, m, d] = iso.slice(0, 10).split('-')
  if (!a || !m || !d) return iso
  return `${d}/${m}/${a}`
}

export function anioDe(iso: string): number {
  return Number(iso.slice(0, 4))
}

/** Suma días a una fecha "AAAA-MM-DD". */
export function sumarDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split('-').map(Number)
  const resultado = new Date(a, m - 1, d + dias)
  return hoy(resultado)
}

export function esFechaValida(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false
  const [a, m, d] = iso.split('-').map(Number)
  const f = new Date(a, m - 1, d)
  return f.getFullYear() === a && f.getMonth() === m - 1 && f.getDate() === d
}

/** Trimestre (1-4) de una fecha "AAAA-MM-DD". */
export function trimestreDe(iso: string): number {
  return Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1
}

/** Quita tildes y pasa a minúsculas, para buscar sin importar acentos. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

/** ¿Contiene el texto todas las palabras buscadas? (sin importar tildes ni orden) */
export function coincide(texto: string, busqueda: string): boolean {
  const palabras = normalizarTexto(busqueda).split(/\s+/).filter(Boolean)
  if (palabras.length === 0) return true
  const objetivo = normalizarTexto(texto)
  return palabras.every((p) => objetivo.includes(p))
}

/** Nombre de archivo seguro para Windows. */
export function nombreArchivoSeguro(texto: string): string {
  return texto
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, 80)
}
