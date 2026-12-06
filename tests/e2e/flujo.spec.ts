// Recorre el programa como lo usaría una persona: datos, productos, facturas,
// presupuestos con señal, rectificativas y listado para la gestoría.

import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const RAIZ = resolve(__dirname, '../..')
const CAPTURAS = join(RAIZ, 'test-results', 'capturas')
const ANIO = String(new Date().getFullYear())

let app: ElectronApplication
let win: Page
let carpetaDocumentos: string

async function captura(nombre: string) {
  mkdirSync(CAPTURAS, { recursive: true })
  await win.screenshot({ path: join(CAPTURAS, `${nombre}.png`) })
}

async function pestana(nombre: string) {
  await win.getByRole('navigation', { name: 'Secciones' }).getByRole('button', { name: nombre, exact: true }).click()
}

async function emitirFacturaAbierta() {
  await win.getByRole('button', { name: 'Emitir factura' }).click()
  await win.getByRole('button', { name: 'Sí, emitir' }).click()
  await expect(win.getByRole('dialog').getByText('El PDF se ha guardado en')).toBeVisible()
  await win.getByRole('button', { name: 'Cerrar', exact: true }).click()
}

async function elegirProducto(linea: number, texto: string, opcion: string) {
  await win.getByLabel(`Producto o concepto de la línea ${linea}`).fill(texto)
  await win.getByRole('option', { name: new RegExp(opcion) }).click()
}

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  const datos = mkdtempSync(join(tmpdir(), 'romero-factu-datos-'))
  carpetaDocumentos = mkdtempSync(join(tmpdir(), 'romero-factu-documentos-'))
  app = await electron.launch({
    args: [RAIZ, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])],
    env: {
      ...process.env,
      ROMERO_FACTU_DATOS: datos,
      ROMERO_FACTU_DOCUMENTOS: carpetaDocumentos,
      ROMERO_FACTU_PRUEBAS: '1'
    }
  })
  win = await app.firstWindow()
  await win.setViewportSize({ width: 1366, height: 768 })
  // El programa empieza en Presupuestos, la primera pestaña.
  await expect(win.getByRole('heading', { name: 'Presupuestos' })).toBeVisible()
  const pestanas = await win.getByRole('navigation', { name: 'Secciones' }).getByRole('button').allInnerTexts()
  expect(pestanas.map((t) => t.trim())).toEqual(['Presupuestos', 'Facturas', 'Clientes', 'Datos', 'Productos'])
})

test.afterAll(async () => {
  // Se cierra sin preguntar (si una prueba falla puede haber cambios sin guardar).
  await app?.evaluate(({ app: electronApp }) => electronApp.exit(0)).catch(() => undefined)
})

test('rellena los datos de la empresa y el logo', async () => {
  await expect(win.getByText('Antes de hacer facturas, rellene los datos de su empresa')).toBeVisible()
  await captura('01-inicio')
  await pestana('Datos')
  await win.getByLabel('Nombre de la empresa (comercial)').fill('Toldos y Tapicería Romero')
  await win.getByLabel('Nombre y apellidos del titular o razón social').fill('Nombre y Apellidos del Titular')
  await win.getByLabel(/^NIF/).fill('43123456E')
  await expect(win.getByText('Revise el NIF')).toBeVisible()
  await win.getByLabel(/^NIF/).fill('43123456C')
  await expect(win.getByText('Revise el NIF')).toBeHidden()
  await win.getByLabel(/^Dirección/).fill('Carrer de Sant Miquel, 12')
  await win.getByLabel(/^Código postal/).fill('07002')
  await win.getByLabel(/^Población/).fill('Palma')
  await win.getByLabel('Teléfono').fill('971 123 456')
  await win.getByLabel('Correo electrónico').fill('toldos@ejemplo.es')
  await win.locator('input[type=file]').setInputFiles(join(RAIZ, 'resources', 'icono.png'))
  await expect(win.locator('.logo-vista img')).toBeVisible()
  await win.getByLabel('Cuenta bancaria (IBAN)').fill('ES91 2100 0418 4502 0005 1332')
  await win.getByLabel('SWIFT / BIC').fill('caixesbbxxx')
  await win.getByLabel('Texto al pie de los documentos').fill('Inscrito en el Registro de ejemplo. Datos tratados según el RGPD.')

  // No deja salir sin guardar.
  await pestana('Facturas')
  await expect(win.getByText('Hay cambios sin guardar').first()).toBeVisible()
  await win.getByRole('button', { name: 'Volver y seguir' }).click()
  await captura('02-datos')
  await win.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(win.getByRole('status')).toContainText('Datos guardados')
  await expect(win.locator('.marca span')).toHaveText('Toldos y Tapicería Romero')
})

test('añade productos', async () => {
  await pestana('Productos')
  for (const [nombre, unidad, precio] of [
    ['Toldo de brazos extensibles', 'ud', '450'],
    ['Lona acrílica', 'm²', '25'],
    ['Tapizado de silla', 'ud', '40,5']
  ]) {
    await win.getByRole('button', { name: 'Nuevo producto' }).click()
    await win.getByLabel(/^Nombre del producto o trabajo/).fill(nombre)
    await win.getByLabel('Se cobra por').fill(unidad)
    await win.getByLabel(/^Precio sin IVA/).fill(precio)
    await win.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click()
    await expect(win.getByRole('cell', { name: nombre })).toBeVisible()
  }
  await expect(win.getByRole('cell', { name: '49,01 €' })).toBeVisible()
  await captura('03-productos')
})

test('hace una factura con un cliente nuevo y la emite', async () => {
  await pestana('Facturas')
  await win.getByRole('button', { name: 'Nueva factura' }).click()
  await captura('04-tipo-factura')
  await win.getByRole('button', { name: /Factura normal/ }).click()
  await expect(win.getByRole('heading', { name: 'Nueva factura' })).toBeVisible()

  // Sin clientes guardados, empieza en "Cliente nuevo".
  await expect(win.getByRole('radio', { name: 'Cliente nuevo' })).toHaveAttribute('aria-checked', 'true')
  await win.getByLabel(/^Nombre y apellidos o empresa/).fill('Juan Pérez García')
  await win.getByLabel(/^NIF \/ DNI/).fill('12345678Z')
  await win.getByLabel('Dirección').fill('Calle Mayor, 5, 2.º B')
  // El correo electrónico tiene su sitio (antes salía en una casilla muy estrecha).
  const correo = await win.getByLabel('Correo electrónico').boundingBox()
  expect(correo!.width).toBeGreaterThan(300)
  await win.getByLabel('Código postal').fill('07001')
  await win.getByLabel('Población').fill('Palma')

  await elegirProducto(1, 'brazos', 'Toldo de brazos extensibles')
  await expect(win.getByLabel('Cantidad de la línea 1')).toBeFocused()
  await win.getByRole('button', { name: 'Añadir otra línea' }).click()
  await elegirProducto(2, 'lona', 'Lona acrílica')
  await win.getByLabel('Cantidad de la línea 2').fill('6')
  await win.getByLabel('Detalle de la línea 2').fill('Color verde. Medidas 3 × 2 m')
  await win.getByRole('button', { name: 'Añadir otra línea' }).click()
  // Un texto largo se ve entero: la casilla crece hacia abajo.
  const concepto3 = win.getByLabel('Producto o concepto de la línea 3')
  const altoUnaLinea = (await concepto3.boundingBox())!.height
  await concepto3.fill(
    'Instalación del toldo en la terraza, con desmontaje del toldo antiguo y retirada de los restos al punto limpio'
  )
  expect((await concepto3.boundingBox())!.height).toBeGreaterThan(altoUnaLinea + 10)
  await win.getByLabel('Precio sin IVA de la línea 3').fill('60')
  await win.getByLabel('Descuento de la línea 3').fill('50')

  const totales = win.getByLabel('Totales')
  await expect(totales).toContainText('630,00 €')
  await expect(totales).toContainText('132,30 €')
  await expect(totales).toContainText('762,30 €')
  await captura('05-factura-borrador')

  await win.getByRole('button', { name: 'Vista previa' }).click()
  const vista = win.frameLocator('iframe[title="Vista previa del documento"]')
  await expect(vista.getByText('BORRADOR')).toBeVisible()
  await expect(vista.getByText('Juan Pérez García')).toBeVisible()
  await captura('06-vista-previa')
  await win.getByRole('button', { name: 'Cerrar la vista previa' }).click()

  await win.getByRole('button', { name: 'Emitir factura' }).click()
  await expect(win.getByText(`Se le pondrá el número F-${ANIO}-0001`)).toBeVisible()
  await win.getByRole('button', { name: 'Sí, emitir' }).click()
  await expect(win.getByRole('dialog').getByText('El PDF se ha guardado en')).toBeVisible()
  await captura('07-factura-emitida-aviso')
  await win.getByRole('button', { name: 'Cerrar', exact: true }).click()

  await expect(win.getByRole('heading', { name: `Factura F-${ANIO}-0001` })).toBeVisible()
  await expect(win.getByRole('button', { name: 'Modificar factura' })).toBeVisible()
  await captura('08-factura-emitida')

  const pdf = join(carpetaDocumentos, 'Facturas', ANIO, `F-${ANIO}-0001 - Juan Pérez García.pdf`)
  expect(existsSync(pdf)).toBe(true)
  expect(readFileSync(pdf).subarray(0, 4).toString()).toBe('%PDF')

  await win.getByRole('button', { name: 'Marcar como cobrada' }).click()
  await win.getByRole('dialog').getByRole('button', { name: 'Marcar como cobrada' }).click()
  await expect(win.locator('.cabecera-pagina .insignia')).toHaveText('Cobrada')

  // El cliente se ha guardado solo en Clientes.
  await pestana('Clientes')
  await expect(win.getByRole('cell', { name: 'Juan Pérez García' })).toBeVisible()

  // Lo que se escribió a mano sin pulsar «Guardar como producto» no se guarda.
  await pestana('Productos')
  await expect(win.getByRole('row', { name: /Instalación/ })).toHaveCount(0)
})

test('presupuesto con señal y paso a factura', async () => {
  await pestana('Presupuestos')
  await win.getByRole('button', { name: 'Nuevo presupuesto' }).click()
  await expect(win.getByRole('radio', { name: 'Cliente de la lista' })).toHaveAttribute('aria-checked', 'true')
  await win.getByLabel('Buscar el cliente').fill('perez')
  await win.getByRole('option', { name: /Juan Pérez García/ }).click()
  await expect(win.locator('.ficha-cliente')).toContainText('12345678Z')
  await elegirProducto(1, 'toldo', 'Toldo de brazos extensibles')
  await win.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(win.getByRole('heading', { name: `Presupuesto P-${ANIO}-0001` })).toBeVisible()
  await captura('09-presupuesto')

  await win.getByRole('button', { name: 'Cobrar señal' }).click()
  await expect(win.getByText('Se hará una factura de señal de 272,25 €')).toBeVisible()
  await captura('10-senal')
  await win.getByRole('button', { name: 'Hacer la factura de señal' }).click()
  await expect(win.getByRole('heading', { name: 'Factura de señal' })).toBeVisible()
  await emitirFacturaAbierta()
  await expect(win.getByRole('heading', { name: `Factura de señal F-${ANIO}-0002` })).toBeVisible()

  await win.getByRole('button', { name: 'Abrir' }).filter({ hasText: 'Abrir' }).first().click()
  await expect(win.getByRole('heading', { name: `Presupuesto P-${ANIO}-0001` })).toBeVisible()
  await expect(win.locator('.cabecera-pagina .insignia')).toHaveText('Aceptado')
  await win.getByRole('button', { name: 'Pasar a factura' }).click()
  await expect(win.getByLabel('Producto o concepto de la línea 2')).toHaveValue(
    new RegExp(`Señal ya cobrada: factura F-${ANIO}-0002`)
  )
  await expect(win.getByRole('button', { name: 'Guardar como producto' })).toHaveCount(0)
  await expect(win.getByLabel('Totales')).toContainText('272,25 €')
  await captura('11-factura-final-con-senal')
  await emitirFacturaAbierta()
  await expect(win.getByRole('heading', { name: `Factura F-${ANIO}-0003` })).toBeVisible()
})

test('modifica una factura emitida', async () => {
  await pestana('Facturas')
  await win.getByRole('row', { name: new RegExp(`F-${ANIO}-0001`) }).click()
  await expect(win.getByRole('button', { name: 'Hacer rectificativa' })).toHaveCount(0)
  const pdf = join(carpetaDocumentos, 'Facturas', ANIO, `F-${ANIO}-0001 - Juan Pérez García.pdf`)
  const antes = statSync(pdf).mtimeMs

  await win.getByRole('button', { name: 'Modificar factura' }).click()
  await expect(win.getByText(`Está modificando la factura F-${ANIO}-0001.`)).toBeVisible()
  await win.getByLabel('Precio sin IVA de la línea 3').fill('80')
  await expect(win.getByLabel('Totales')).toContainText('774,40 €')
  await captura('12-modificando-factura')
  await win.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(win.getByRole('status')).toContainText(`Factura F-${ANIO}-0001 modificada`)
  await expect(win.getByRole('heading', { name: `Factura F-${ANIO}-0001` })).toBeVisible()
  await expect(win.getByRole('button', { name: 'Modificar factura' })).toBeVisible()
  await expect(win.getByLabel('Totales')).toContainText('774,40 €')
  expect(statSync(pdf).mtimeMs).toBeGreaterThan(antes)

  await pestana('Facturas')
  await expect(win.getByRole('row', { name: new RegExp(`F-${ANIO}-0001`) })).toContainText('774,40 €')
  await captura('13-lista-facturas')
})

test('proforma que pasa a factura, y borrar un borrador', async () => {
  await pestana('Facturas')
  await win.getByRole('button', { name: 'Nueva factura' }).click()
  await win.getByRole('button', { name: /Factura proforma/ }).click()
  await expect(win.getByRole('heading', { name: 'Nueva factura proforma' })).toBeVisible()
  await win.getByLabel('Buscar el cliente').fill('juan')
  await win.getByRole('option', { name: /Juan Pérez García/ }).click()

  // Corregir los datos del cliente desde la propia factura.
  await win.getByRole('button', { name: 'Corregir sus datos' }).click()
  await win.getByRole('dialog').getByLabel('Teléfono').fill('600 111 222')
  await win.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click()
  await expect(win.locator('.ficha-cliente')).toContainText('600 111 222')

  await elegirProducto(1, 'silla', 'Tapizado de silla')
  await win.getByLabel('Cantidad de la línea 1').fill('4')

  // Si se intenta salir sin guardar, avisa.
  await pestana('Clientes')
  await expect(win.getByText('Si sale ahora, se perderán los cambios')).toBeVisible()
  await win.getByRole('button', { name: 'Volver y seguir' }).click()

  await win.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(win.getByRole('heading', { name: `Factura proforma PRO-${ANIO}-0001` })).toBeVisible()
  await win.getByRole('button', { name: 'Pasar a factura' }).click()
  await expect(win.getByRole('heading', { name: 'Factura', exact: true })).toBeVisible()
  await expect(win.getByLabel('Totales')).toContainText('196,02 €')
  await win.getByRole('button', { name: 'Borrar' }).click()
  await win.getByRole('button', { name: 'Sí, borrar' }).click()
  await expect(win.getByRole('heading', { name: 'Facturas', exact: true })).toBeVisible()
  await expect(win.getByRole('row', { name: new RegExp(`PRO-${ANIO}-0001`) })).toContainText('Proforma')
})

test('«Guardar como producto» lo guarda para elegirlo la próxima vez', async () => {
  await pestana('Presupuestos')
  await win.getByRole('button', { name: 'Nuevo presupuesto' }).click()
  await win.getByLabel('Buscar el cliente').fill('juan')
  await win.getByRole('option', { name: /Juan Pérez García/ }).click()
  await win.getByLabel('Producto o concepto de la línea 1').fill('Cambio de lona de toldo')
  await win.getByLabel('Precio sin IVA de la línea 1').fill('120')
  await win.getByRole('button', { name: 'Guardar como producto' }).click()
  await expect(win.getByRole('status')).toContainText('«Cambio de lona de toldo» guardado en Productos')
  await expect(win.getByRole('button', { name: 'Guardar como producto' })).toHaveCount(0)
  // Un trabajo raro que no se quiere guardar: basta con no pulsar el botón.
  await win.getByRole('button', { name: 'Añadir otra línea' }).click()
  await win.getByLabel('Producto o concepto de la línea 2').fill('Arreglo de una sombrilla')
  await win.getByLabel('Precio sin IVA de la línea 2').fill('35')
  await win.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(win.getByRole('heading', { name: new RegExp(`Presupuesto P-${ANIO}-`) })).toBeVisible()

  // En el siguiente presupuesto ya sale en la lista con su precio.
  await pestana('Presupuestos')
  await win.getByRole('button', { name: 'Nuevo presupuesto' }).click()
  await win.getByLabel('Buscar el cliente').fill('juan')
  await win.getByRole('option', { name: /Juan Pérez García/ }).click()
  await win.getByLabel('Producto o concepto de la línea 1').fill('lona de toldo')
  await expect(win.getByRole('option', { name: /Cambio de lona de toldo/ })).toContainText('120,00 €')
  await captura('15-producto-guardado-en-la-lista')
  await win.getByRole('option', { name: /Cambio de lona de toldo/ }).click()
  await expect(win.getByLabel('Precio sin IVA de la línea 1')).toHaveValue('120,00')
  await win.getByRole('button', { name: 'Guardar', exact: true }).click()

  await pestana('Productos')
  await expect(win.getByRole('row', { name: /Cambio de lona de toldo/ })).toBeVisible()
  await expect(win.getByRole('row', { name: /sombrilla/ })).toHaveCount(0)
  await captura('16-productos')
})

test('crea el listado para la gestoría y hace copia de seguridad', async () => {
  await pestana('Facturas')
  await win.getByRole('button', { name: 'Listado para la gestoría' }).click()
  await win.getByRole('button', { name: 'Crear el Excel' }).click()
  await expect(win.getByText('Listado creado')).toBeVisible()
  await win.getByRole('button', { name: 'Entendido' }).click()
  const listados = readdirSync(join(carpetaDocumentos, 'Listados'))
  expect(listados.some((n) => n.endsWith('.xlsx'))).toBe(true)

  await pestana('Datos')
  await win.getByRole('button', { name: 'Hacer una copia ahora' }).click()
  await expect(win.getByText('Copia de seguridad hecha')).toBeVisible()
  await win.getByRole('button', { name: 'Entendido' }).click()

  // La copia de pruebas no busca actualizaciones (solo el programa instalado).
  await win.getByRole('button', { name: 'Buscar actualizaciones' }).click()
  await expect(win.getByText('no busca versiones nuevas')).toBeVisible()
  await win.getByRole('button', { name: 'Entendido' }).click()
})

test('la letra se puede agrandar', async () => {
  await win.getByRole('button', { name: 'Letra más grande' }).click()
  await pestana('Facturas')
  await captura('14-letra-grande')
  await win.getByRole('button', { name: 'Letra más pequeña' }).click()
})
