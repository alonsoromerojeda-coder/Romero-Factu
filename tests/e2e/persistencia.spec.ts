// Los datos se guardan en disco, se conservan al cerrar y se pueden recuperar de una copia.

import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test'
import { existsSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const RAIZ = resolve(__dirname, '../..')

async function abrir(datos: string): Promise<ElectronApplication> {
  return electron.launch({
    args: [RAIZ, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])],
    env: { ...process.env, ROMERO_FACTU_DATOS: datos, ROMERO_FACTU_DOCUMENTOS: join(datos, 'docs'), ROMERO_FACTU_PRUEBAS: '1' }
  })
}

test('los datos se conservan al cerrar y se pueden recuperar de una copia de seguridad', async () => {
  const datos = mkdtempSync(join(tmpdir(), 'romero-factu-persistencia-'))

  let app = await abrir(datos)
  let win = await app.firstWindow()
  await win.getByRole('navigation', { name: 'Secciones' }).getByRole('button', { name: 'Clientes', exact: true }).click()
  await win.getByRole('button', { name: 'Nuevo cliente' }).click()
  await win.getByLabel(/^Nombre y apellidos o empresa/).fill('María López')
  await win.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click()
  await expect(win.getByRole('cell', { name: 'María López' })).toBeVisible()
  await app.close()

  // Al cerrar se ha hecho la copia de seguridad del día.
  const copias = readdirSync(join(datos, 'copias')).filter((n) => n.startsWith('romero-factu-'))
  expect(copias).toHaveLength(1)
  const copia = join(datos, 'copias', copias[0])

  app = await abrir(datos)
  win = await app.firstWindow()
  await win.getByRole('navigation', { name: 'Secciones' }).getByRole('button', { name: 'Clientes', exact: true }).click()
  await expect(win.getByRole('cell', { name: 'María López' })).toBeVisible()

  // Se añade otro cliente y luego se recupera la copia (que solo tiene a María).
  await win.getByRole('button', { name: 'Nuevo cliente' }).click()
  await win.getByLabel(/^Nombre y apellidos o empresa/).fill('Pedro Sastre')
  await win.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click()
  await expect(win.getByRole('cell', { name: 'Pedro Sastre' })).toBeVisible()

  await app.evaluate(({ dialog }, ruta) => {
    dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [ruta] })) as typeof dialog.showOpenDialog
  }, copia)
  await win.getByRole('navigation', { name: 'Secciones' }).getByRole('button', { name: 'Datos', exact: true }).click()
  await win.getByRole('button', { name: 'Recuperar una copia' }).click()
  await win.getByRole('button', { name: 'Sí, elegir la copia' }).click()
  await expect(win.getByText('Copia recuperada')).toBeVisible()
  await win.getByRole('button', { name: 'Entendido' }).click()
  await win.getByRole('navigation', { name: 'Secciones' }).getByRole('button', { name: 'Clientes', exact: true }).click()
  await expect(win.getByRole('cell', { name: 'María López' })).toBeVisible()
  await expect(win.getByRole('cell', { name: 'Pedro Sastre' })).toHaveCount(0)

  // Antes de recuperar, se guardó una copia de los datos que había.
  expect(readdirSync(join(datos, 'copias')).some((n) => n.startsWith('antes-de-restaurar-'))).toBe(true)
  expect(existsSync(join(datos, 'datos', 'romero-factu.json'))).toBe(true)
  await app.close()
})
