# Romero Factu

Programa de facturación sencillo para una empresa de toldos y tapicería. Funciona en
Windows como un programa normal: icono en el escritorio, sin contraseñas y sin necesidad
de internet.

Tiene cinco pestañas:

| Pestaña | Para qué sirve |
| --- | --- |
| **Presupuestos** | Presupuestos con validez y condiciones. Con un botón se cobra la señal y con otro se pasan a factura (la señal se descuenta sola). |
| **Facturas** | Facturas normales y proformas. Se rellenan, se revisan y al pulsar «Emitir factura» se les pone número y se crea el PDF. Si luego hay un error, «Modificar factura» (conserva el número y rehace el PDF). |
| **Clientes** | Lista de clientes. Los clientes nuevos de las facturas y presupuestos se añaden aquí solos. |
| **Datos** | Datos de la empresa y logo (salen en todos los documentos), IBAN, numeración y copias de seguridad. |
| **Productos** | Productos y trabajos con su precio. Al escribir el nombre en un presupuesto o una factura salen en una lista para elegirlos. Los nuevos se guardan con el botón «Guardar como producto» (los raros, simplemente no se guardan). |

## Instalarlo en el ordenador de tu padre

Solo hace falta **un archivo**: el instalador. No hay que instalar nada más (ni internet).

**Enlace directo** (cuando haya una versión publicada en *Releases*, ver abajo):
https://github.com/alonsoromerojeda-coder/Romero-Factu/releases/latest/download/Romero-Factu-Instalador.exe

1. Abre el enlace en el ordenador de tu padre: se descarga `Romero-Factu-Instalador.exe`.
   Si el repositorio es privado, primero pide iniciar sesión en GitHub.
2. Si el navegador avisa de que el archivo «no se descarga habitualmente», elige
   **Conservar** (en Edge: «…» → Conservar → Mostrar más → Conservar de todos modos).
3. Ábrelo. Windows avisará de que es un programa desconocido (el instalador no está
   firmado): pulsa **Más información → Ejecutar de todas formas**.
4. Se instala solo, crea el icono **Romero Factu** en el escritorio y se abre.

## Actualizaciones (botón «Actualizar ahora»)

Desde la versión 1.1.0 el programa se actualiza solo con un botón:

- Al abrirlo, si hay una versión nueva publicada, sale arriba el aviso **«Hay una versión
  nueva del programa»** con el botón **Actualizar ahora**. Se descarga, el programa se
  cierra y se vuelve a abrir ya actualizado. Antes hace una copia de seguridad y no se
  pierde nada.
- También se puede mirar a mano en **Datos → Programa → Buscar actualizaciones**.
- Si está editando un documento sin guardar, primero pide guardarlo.

Para que funcione:

1. El repositorio tiene que ser **público** (el programa no guarda ninguna contraseña de
   GitHub). *Settings → General → Danger Zone → Change visibility → Make public*.
2. Cada versión nueva se **publica en Releases** con la etiqueta igual a la versión de
   `package.json` (por ejemplo `1.1.1`), como se explica arriba. En cuanto está publicada
   (unos 5 minutos, lo que tarda GitHub en añadir los archivos), el programa de tu padre la
   ve.

La primera vez hay que instalar a mano una versión que ya tenga el botón (1.1.0 o
posterior); a partir de ahí, todo con el botón.

**Publicar una versión en Releases.** En GitHub: **Releases → Create a new release** → en
*Choose a tag* escribe la versión de `package.json` (por ejemplo `1.2.0`; con o sin una v
delante) → **Publish release**. A los pocos minutos GitHub añade el instalador y los archivos
de actualización, y el enlace directo de arriba empieza a funcionar. Si la versión no es la
de `package.json`, no se añade nada (la ejecución en *Actions* sale en rojo y lo explica). Para que funcione sin iniciar sesión, el repositorio tiene que
ser público (*Settings → General → Danger Zone → Change visibility*).

**Sin Releases.** Cada cambio en GitHub también genera el instalador en la pestaña
**Actions** (última ejecución con ✓ verde → *Artifacts* → **Romero-Factu-Instalador**). Es
un .zip, pide iniciar sesión en GitHub y se borra a los 90 días.

## Dónde se guardan los datos

- **Datos del programa** (clientes, productos, facturas…): `%APPDATA%\Romero Factu\datos\romero-factu.json`.
- **Copias de seguridad automáticas**: `%APPDATA%\Romero Factu\copias\`. Se hace una cada
  día, al abrir y al cerrar el programa, y se guardan las de los últimos 60 días.
- **Copia extra (recomendado)**: en *Datos → Carpetas y copias de seguridad* se puede elegir
  una carpeta de Google Drive, OneDrive o un USB donde también se copian.
- **PDF de facturas y presupuestos**: `Documentos\Romero Factu\Facturas\2026\…` (la carpeta se
  puede cambiar en *Datos*).
- **Listados para la gestoría** (Excel por trimestre): `Documentos\Romero Factu\Listados\`.

Desinstalar el programa **no** borra los datos.

## Guía rápida (para imprimir)

**Hacer una factura**
1. Pestaña *Facturas* → **Nueva factura** → elegir **Factura normal** o **Factura proforma**.
2. Cliente: buscarlo en la lista o pulsar **Cliente nuevo** y escribir sus datos.
3. Escribir el producto. Si ya estaba guardado, elegirlo de la lista: el precio se pone solo.
   Si es nuevo y se va a repetir, pulsar **Guardar como producto**. Poner la cantidad.
4. **Vista previa** para ver cómo queda. Se puede cambiar todo.
5. **Emitir factura**: se le pone el número y se guarda el PDF.
   Si luego hay un error: abrir la factura, pulsar **Modificar factura**, cambiar lo que
   haga falta y **Guardar cambios** (conserva el número y rehace el PDF).

**Hacer un presupuesto**
1. Pestaña *Presupuestos* → **Nuevo presupuesto**, igual que una factura → **Guardar**.
2. **PDF e imprimir** para dárselo al cliente.
3. Si el cliente paga una señal: **Cobrar señal** → se hace la factura de la señal → emitirla.
4. Cuando se termina el trabajo: **Pasar a factura** → revisar → **Emitir factura**.

**Si la letra se ve pequeña**: botones **A−** y **A+** arriba a la derecha.

## Para programar

Hecho con Electron, React y TypeScript.

```bash
npm install          # instalar dependencias
npm run dev          # abrir el programa en modo desarrollo
npm test             # pruebas de la lógica (cálculos, numeración, señales…)
npm run test:e2e     # pruebas del programa completo (en Linux: xvfb-run -a npm run test:e2e)
npm run typecheck    # comprobar tipos
npm run dist:win     # generar el instalador (necesita Windows; en GitHub se hace solo)
```

Estructura:

- `src/shared/` — tipos, cálculos de importes e IVA, numeración, NIF, formato español.
- `src/main/` — proceso principal: guardado de datos (`almacen.ts`), operaciones
  (`servicios.ts`), plantilla del PDF (`plantilla.ts`), PDF e impresión, Excel y copias.
- `src/preload/` — puente seguro entre la interfaz y el proceso principal.
- `src/renderer/` — la interfaz (React).
- `tests/unit/` y `tests/e2e/` — pruebas.

Lo que falta por hacer y lo que hay que pasar está en [PENDIENTES.md](PENDIENTES.md).
