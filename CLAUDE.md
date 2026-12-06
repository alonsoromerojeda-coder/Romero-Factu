# Romero Factu

Programa de facturación de escritorio (Windows) para la empresa de toldos y tapicería del
padre del usuario. El padre no se lleva bien con los programas modernos: todo tiene que ser
muy sencillo, en castellano, con letra y botones grandes y sin palabras técnicas.

## Datos del negocio

- Autónomo en Baleares (régimen común): las facturas solo llevan IVA (21 % por defecto),
  sin retención de IRPF ni recargo de equivalencia.
- No hay lista de productos inicial: se escriben en cada presupuesto o factura y se guardan
  solo los que él quiera, con el botón «Guardar como producto» (no guardarlos solos).
- El formato genérico de los PDF está aprobado.
- Verifactu le obliga desde el 1 de julio de 2027 (ver PENDIENTES.md).
- Pestañas en este orden: Presupuestos, Facturas, Clientes, Datos, Productos (el programa
  abre en Presupuestos). En las líneas no se ve la unidad; el concepto ocupa casi todo el
  ancho y crece en varias líneas. Los presupuestos no llevan «Conforme del cliente».
- Las pantallas ocupan todo el ancho de la ventana, con márgenes laterales mínimos (el
  usuario no quiere franjas grises a los lados). Antes de cambiar el aspecto de algo
  visible, enseñarle una captura y esperar su visto bueno.

## Reglas que no hay que romper

- Las facturas emitidas no se borran. A petición del usuario se pueden **modificar**
  («Modificar factura»): conservan su número, la fecha sigue en orden y en el mismo año, y
  se rehace el PDF. Desde la interfaz ya no se hacen rectificativas (el código sigue ahí).
  Antes de que llegue Verifactu (1 de julio de 2027) habrá que volver a bloquearlas y
  corregir con rectificativas: avisar al usuario.
- Las proformas y los presupuestos tienen su propia numeración y no gastan números de
  factura. Las facturas se numeran al emitirse, en orden de fecha, por año.
- Los documentos guardan una copia de los datos del cliente y, al emitir, de la empresa.
- Al desinstalar o actualizar nunca se tocan los datos del usuario.

## Comandos

- `npm test` — pruebas unitarias (vitest).
- `xvfb-run -a npm run test:e2e` — pruebas de punta a punta con Playwright sobre Electron.
- `npm run typecheck` — tipos.
- `npm run dev` — modo desarrollo.
- El instalador de Windows lo genera GitHub Actions (`.github/workflows/instalador.yml`).
  Al publicar una release en GitHub con la etiqueta `X.Y.Z` o `vX.Y.Z` (igual que la versión
  de package.json), el flujo le añade el instalador, `latest.yml` y el `.blockmap`. El instalador se llama siempre `Romero-Factu-Instalador.exe` (sin versión), así
  que el enlace directo no cambia nunca:
  `https://github.com/alonsoromerojeda-coder/Romero-Factu/releases/latest/download/Romero-Factu-Instalador.exe`. Desde el entorno en
  la nube no se pueden subir etiquetas (el proxy de git responde 403): la release la crea el
  usuario en GitHub (Releases → Create a new release, etiqueta vX.Y.Z, rama de trabajo).

## Versiones nuevas (actualizaciones)

El programa se actualiza con un botón (electron-updater, `src/main/actualizaciones.ts`):
mira la última versión publicada en GitHub Releases (repositorio público) y la instala.
Para sacar una versión con cambios:

1. Subir la versión: `npm version X.Y.Z --no-git-tag-version` (nunca publicar sin subirla:
   el programa compara la versión de `package.json` con la de la última release).
2. Commit y push a la rama de trabajo; esperar a que GitHub Actions termine en verde.
3. Pedir al usuario que cree la release `X.Y.Z` en GitHub (desde aquí no se pueden crear
   etiquetas ni releases, ni cambiar la configuración del repositorio). El flujo añade a la
   release el instalador, `latest.yml` y el `.blockmap`. Si hiciera falta repetirlo:
   Actions → Instalador de Windows → Run workflow, con la versión en «etiqueta».
   El usuario publicó la 1.1.0 con la etiqueta `1.1.0` (sin v): seguir ese formato.

En las pruebas, `ROMERO_FACTU_SIMULAR_ACTUALIZACION=9.9.9` simula una versión nueva sin
descargar nada.

## Entorno en la nube

En este entorno en la nube, `npm install` con npm 10 puede fallar con el error
`Cannot read properties of null (reading 'edgesOut')`: usar `npx -y npm@11 install …`.
La descarga del binario de Electron falla a través del proxy: descargar el zip con curl desde
GitHub, comprobar el sha256 con `node_modules/electron/checksums.json`, descomprimirlo en
`node_modules/electron/dist` y crear `node_modules/electron/path.txt` con `electron`.

## Pendientes del usuario

En `PENDIENTES.md` están las cosas que el usuario tiene que pasar (lista de productos,
factura de ejemplo del programa antiguo, etc.). Cuando se termine una tanda de trabajo,
recuérdale los puntos que sigan abiertos.
