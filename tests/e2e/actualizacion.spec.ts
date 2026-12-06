// El aviso de versión nueva y el botón «Actualizar ahora» (con una actualización simulada:
// en las pruebas no se descarga ni se instala nada de verdad).

import { _electron as electron, expect, test } from '@playwright/test'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const RAIZ = resolve(__dirname, '../..')
const CAPTURAS = join(RAIZ, 'test-results', 'capturas')

test('avisa de la versión nueva y la instala con un botón', async () => {
  const datos = mkdtempSync(join(tmpdir(), 'romero-factu-actualizacion-'))
  const app = await electron.launch({
    args: [RAIZ, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])],
    env: {
      ...process.env,
      ROMERO_FACTU_DATOS: datos,
      ROMERO_FACTU_DOCUMENTOS: join(datos, 'docs'),
      ROMERO_FACTU_PRUEBAS: '1',
      ROMERO_FACTU_SIMULAR_ACTUALIZACION: '9.9.9'
    }
  })
  try {
    const win = await app.firstWindow()
    await win.setViewportSize({ width: 1366, height: 768 })
    const aviso = win.getByText('Hay una versión nueva del programa (9.9.9).')
    await expect(aviso).toBeVisible({ timeout: 15_000 })
    mkdirSync(CAPTURAS, { recursive: true })
    await win.screenshot({ path: join(CAPTURAS, '20-aviso-actualizacion.png') })

    // Con un documento a medias no se actualiza (se perdería lo escrito).
    await win.getByRole('navigation', { name: 'Secciones' }).getByRole('button', { name: 'Facturas', exact: true }).click()
    await win.getByRole('button', { name: 'Nueva factura' }).click()
    await win.getByRole('button', { name: /Factura normal/ }).click()
    await win.getByLabel(/^Nombre y apellidos o empresa/).fill('Cliente a medias')
    await win.getByRole('button', { name: 'Actualizar ahora' }).click()
    await expect(win.getByText('Antes de actualizar, guarde el documento')).toBeVisible()
    await win.getByRole('button', { name: 'Entendido' }).click()

    // «Más tarde» quita el aviso; desde Datos se puede actualizar igualmente.
    await win.getByRole('button', { name: 'Volver' }).click()
    await win.getByRole('button', { name: 'Salir sin guardar' }).click()
    await win.getByRole('button', { name: 'Más tarde' }).click()
    await expect(aviso).toBeHidden()
    await win.getByRole('navigation', { name: 'Secciones' }).getByRole('button', { name: 'Datos', exact: true }).click()
    await expect(win.getByText('Hay una versión nueva: 9.9.9')).toBeVisible()
    await win.getByRole('button', { name: 'Actualizar ahora' }).click()
    await expect(win.getByRole('progressbar')).toBeVisible()
    await win.screenshot({ path: join(CAPTURAS, '21-actualizando.png') })
    await expect(win.getByText('El programa se va a cerrar y se volverá a abrir solo')).toBeVisible()
    await win.screenshot({ path: join(CAPTURAS, '22-actualizacion-descargada.png') })
  } finally {
    await app.evaluate(({ app: electronApp }) => electronApp.exit(0)).catch(() => undefined)
  }
})
