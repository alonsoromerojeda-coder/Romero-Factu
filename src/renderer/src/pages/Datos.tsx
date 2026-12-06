// Pestaña Datos: datos de la empresa, logo, numeración y copias de seguridad.

import { useEffect, useRef, useState } from 'react'
import { fecha, hoy, porcentaje } from '@shared/formato'
import { formatearCodigo, NOMBRE_SERIE, proximoNumero } from '@shared/numeracion'
import type { Ajustes, ClaveSerie, DatosEmpresa, InfoCopias } from '@shared/tipos'
import { FORMAS_PAGO, TIPOS_IVA } from '@shared/valores'
import { AreaTexto, Campo, EntradaNumero, EntradaTexto } from '../components/Campos'
import {
  IconoAviso,
  IconoCarpeta,
  IconoEmpresa,
  IconoEscudo,
  IconoGuardar,
  IconoPapelera,
  IconoRectificar,
  IconoSubir
} from '../components/Iconos'
import { useActualizacion } from '../lib/actualizacion'
import { useApp } from '../lib/contexto'
import { prepararLogo } from '../lib/util'
import { alertaNif } from './Clientes'

const SERIES: ClaveSerie[] = ['factura', 'rectificativa', 'proforma', 'presupuesto']

export function Datos() {
  const { datos, setDatos, llamar, notificar, marcarCambios, confirmar, avisar } = useApp()
  const [ajustes, setAjustes] = useState<Ajustes>(datos.ajustes)
  const [sucio, setSucio] = useState(false)
  const [copias, setCopias] = useState<InfoCopias | null>(null)
  const [version, setVersion] = useState('')
  const actualizacion = useActualizacion()
  const archivoLogo = useRef<HTMLInputElement>(null)
  const anio = Number(hoy().slice(0, 4))

  useEffect(() => {
    llamar(window.api.infoCopias()).then((info) => info && setCopias(info))
    window.api.version().then(setVersion)
  }, [llamar])

  useEffect(() => {
    marcarCambios(sucio)
  }, [sucio, marcarCambios])

  function cambiar(cambios: Partial<Ajustes>) {
    setAjustes((a) => ({ ...a, ...cambios }))
    setSucio(true)
  }

  function cambiarEmpresa(cambios: Partial<DatosEmpresa>) {
    setAjustes((a) => ({ ...a, empresa: { ...a.empresa, ...cambios } }))
    setSucio(true)
  }

  function cambiarSerie(serie: ClaveSerie, cambios: { prefijo?: string; siguiente?: number }) {
    setAjustes((a) => {
      const actual = a.series[serie]
      return {
        ...a,
        series: {
          ...a.series,
          [serie]: {
            prefijo: cambios.prefijo ?? actual.prefijo,
            siguiente:
              cambios.siguiente !== undefined
                ? { ...actual.siguiente, [String(anio)]: cambios.siguiente }
                : actual.siguiente
          }
        }
      }
    })
    setSucio(true)
  }

  async function guardar() {
    const r = await llamar(window.api.guardarAjustes(ajustes))
    if (!r) return
    setDatos(r)
    setAjustes(r.ajustes)
    setSucio(false)
    notificar('Datos guardados')
  }

  function descartar() {
    setAjustes(datos.ajustes)
    setSucio(false)
  }

  async function subirLogo(archivo: File | undefined) {
    if (!archivo) return
    try {
      cambiarEmpresa({ logo: await prepararLogo(archivo) })
    } catch (error) {
      await avisar('No se ha podido usar la imagen', (error as Error).message, 'error')
    }
  }

  async function elegirCarpeta(tipo: 'pdf' | 'copias') {
    const ruta = await llamar(
      window.api.elegirCarpeta(
        tipo === 'pdf' ? 'Carpeta donde guardar los PDF' : 'Carpeta extra para las copias de seguridad'
      )
    )
    if (ruta) cambiar(tipo === 'pdf' ? { carpetaPdf: ruta } : { carpetaCopias: ruta })
  }

  async function hacerCopia() {
    if (sucio) {
      await avisar('Guarde primero', 'Hay cambios sin guardar en esta pestaña. Pulse «Guardar cambios» y luego haga la copia.')
      return
    }
    const r = await llamar(window.api.hacerCopia())
    if (!r) return
    const info = await llamar(window.api.infoCopias())
    if (info) setCopias(info)
    await avisar(
      'Copia de seguridad hecha',
      `Se ha guardado en:\n${r.local}${r.extra ? `\n\nY también en:\n${r.extra}` : ''}${
        r.errorExtra ? `\n\nNo se ha podido copiar en la carpeta extra: ${r.errorExtra}` : ''
      }`,
      r.errorExtra ? 'aviso' : 'exito'
    )
  }

  async function restaurar() {
    const seguro = await confirmar(
      '¿Recuperar una copia de seguridad?',
      'Los datos actuales se sustituirán por los de la copia que elija. Antes se guarda una copia de los datos actuales, por si acaso.',
      'Sí, elegir la copia',
      'No, volver',
      true
    )
    if (!seguro) return
    const r = await llamar(window.api.restaurarCopia())
    if (!r) return
    setDatos(r)
    setAjustes(r.ajustes)
    setSucio(false)
    await avisar('Copia recuperada', 'Se han recuperado los datos de la copia de seguridad.', 'exito')
  }

  const e = ajustes.empresa

  return (
    <div className="pagina">
      <div className="cabecera-pagina">
        <div>
          <h1>Datos</h1>
          <div className="subtitulo">Lo que se pone aquí sale en todas las facturas y presupuestos</div>
        </div>
      </div>

      <div className="tarjeta">
        <h2>
          <IconoEmpresa /> Datos de la empresa
        </h2>
        <div className="rejilla">
          <Campo etiqueta="Nombre de la empresa (comercial)" className="c-6" ayuda="El nombre grande que sale arriba">
            {(id) => (
              <EntradaTexto
                id={id}
                valor={e.nombreComercial}
                alCambiar={(nombreComercial) => cambiarEmpresa({ nombreComercial })}
                placeholder="Por ejemplo: Toldos y Tapicería Romero"
              />
            )}
          </Campo>
          <Campo etiqueta="Nombre y apellidos del titular o razón social" obligatorio className="c-6">
            {(id) => <EntradaTexto id={id} valor={e.titular} alCambiar={(titular) => cambiarEmpresa({ titular })} />}
          </Campo>
          <Campo etiqueta="NIF" obligatorio className="c-4" alerta={alertaNif(e.nif)}>
            {(id) => <EntradaTexto id={id} valor={e.nif} alCambiar={(nif) => cambiarEmpresa({ nif })} />}
          </Campo>
          <Campo etiqueta="Dirección" obligatorio className="c-8">
            {(id) => <EntradaTexto id={id} valor={e.direccion} alCambiar={(direccion) => cambiarEmpresa({ direccion })} />}
          </Campo>
          <Campo etiqueta="Código postal" obligatorio className="c-3">
            {(id) => <EntradaTexto id={id} valor={e.cp} alCambiar={(cp) => cambiarEmpresa({ cp })} inputMode="numeric" />}
          </Campo>
          <Campo etiqueta="Población" obligatorio className="c-5">
            {(id) => <EntradaTexto id={id} valor={e.poblacion} alCambiar={(poblacion) => cambiarEmpresa({ poblacion })} />}
          </Campo>
          <Campo etiqueta="Provincia" className="c-4">
            {(id) => <EntradaTexto id={id} valor={e.provincia} alCambiar={(provincia) => cambiarEmpresa({ provincia })} />}
          </Campo>
          <Campo etiqueta="Teléfono" className="c-4">
            {(id) => <EntradaTexto id={id} valor={e.telefono} alCambiar={(telefono) => cambiarEmpresa({ telefono })} />}
          </Campo>
          <Campo etiqueta="Correo electrónico" className="c-4">
            {(id) => <EntradaTexto id={id} valor={e.email} alCambiar={(email) => cambiarEmpresa({ email })} />}
          </Campo>
          <Campo etiqueta="Página web" className="c-4">
            {(id) => <EntradaTexto id={id} valor={e.web} alCambiar={(web) => cambiarEmpresa({ web })} />}
          </Campo>
        </div>
      </div>

      <div className="tarjeta">
        <h2>
          <IconoSubir /> Logo
        </h2>
        <div className="fila" style={{ alignItems: 'center', gap: 20 }}>
          <div className="logo-vista">
            {e.logo ? <img src={e.logo} alt="Logo de la empresa" /> : <span>Sin logo</span>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button className="boton grande" onClick={() => archivoLogo.current?.click()}>
              <IconoSubir /> {e.logo ? 'Cambiar el logo' : 'Subir el logo'}
            </button>
            {e.logo && (
              <button className="boton peligro" onClick={() => cambiarEmpresa({ logo: null })}>
                <IconoPapelera /> Quitar el logo
              </button>
            )}
            <span className="ayuda">Una imagen PNG o JPG. Saldrá arriba a la izquierda en los documentos.</span>
          </div>
          <input
            ref={archivoLogo}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            style={{ display: 'none' }}
            onChange={(ev) => {
              subirLogo(ev.target.files?.[0])
              ev.target.value = ''
            }}
          />
        </div>
      </div>

      <div className="tarjeta">
        <h2>Cobros</h2>
        <div className="rejilla">
          <Campo etiqueta="Cuenta bancaria (IBAN)" className="c-5" ayuda="Sale en los documentos para que le paguen por transferencia">
            {(id) => (
              <EntradaTexto
                id={id}
                valor={e.iban}
                alCambiar={(iban) => cambiarEmpresa({ iban })}
                placeholder="ES00 0000 0000 0000 0000 0000"
              />
            )}
          </Campo>
          <Campo etiqueta="SWIFT / BIC" className="c-3" ayuda="Código del banco (para pagos desde fuera)">
            {(id) => (
              <EntradaTexto
                id={id}
                valor={e.swift}
                alCambiar={(swift) => cambiarEmpresa({ swift })}
                placeholder="Por ejemplo: CAIXESBBXXX"
              />
            )}
          </Campo>
          <Campo etiqueta="Forma de pago habitual" className="c-4">
            {(id) => (
              <>
                <EntradaTexto
                  id={id}
                  valor={ajustes.formaPagoPorDefecto}
                  alCambiar={(formaPagoPorDefecto) => cambiar({ formaPagoPorDefecto })}
                  list="formas-pago-datos"
                />
                <datalist id="formas-pago-datos">
                  {FORMAS_PAGO.map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
              </>
            )}
          </Campo>
        </div>
      </div>

      <div className="tarjeta">
        <h2>Facturas y presupuestos</h2>
        <div className="rejilla">
          <Campo etiqueta="IVA habitual" className="c-3">
            {(id) => (
              <select
                id={id}
                className="entrada"
                value={ajustes.ivaPorDefecto}
                onChange={(ev) => cambiar({ ivaPorDefecto: Number(ev.target.value) })}
              >
                {TIPOS_IVA.map((i) => (
                  <option key={i} value={i}>
                    {porcentaje(i)}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <Campo etiqueta="Validez de los presupuestos (días)" className="c-5">
            {(id) => (
              <EntradaNumero
                id={id}
                valor={ajustes.validezPresupuestoDias}
                alCambiar={(validezPresupuestoDias) => cambiar({ validezPresupuestoDias: Math.round(validezPresupuestoDias) })}
                minimo={0}
              />
            )}
          </Campo>
          <Campo etiqueta="Señal habitual (%)" className="c-4" ayuda="Lo que se suele cobrar al aceptar un presupuesto">
            {(id) => (
              <EntradaNumero id={id} valor={ajustes.porcentajeSenal} alCambiar={(porcentajeSenal) => cambiar({ porcentajeSenal })} minimo={0} />
            )}
          </Campo>
          <Campo etiqueta="Condiciones de los presupuestos" className="c-12" ayuda="Salen en todos los presupuestos nuevos (se pueden cambiar en cada uno)">
            {(id) => (
              <AreaTexto
                id={id}
                valor={ajustes.condicionesPresupuesto}
                alCambiar={(condicionesPresupuesto) => cambiar({ condicionesPresupuesto })}
                filas={3}
              />
            )}
          </Campo>
          <Campo etiqueta="Texto al pie de los documentos" className="c-12" ayuda="Por ejemplo, el texto de protección de datos. Sale en letra pequeña abajo del todo.">
            {(id) => (
              <AreaTexto id={id} valor={e.textoPie} alCambiar={(textoPie) => cambiarEmpresa({ textoPie })} filas={3} />
            )}
          </Campo>
        </div>
      </div>

      <div className="tarjeta">
        <h2>Numeración ({anio})</h2>
        <p className="suave">
          Los números se ponen solos. Si quiere seguir con la numeración del programa antiguo, ponga aquí el próximo
          número que toca.
        </p>
        <table className="tabla">
          <thead>
            <tr>
              <th>Documento</th>
              <th>Letras delante</th>
              <th>Próximo número</th>
              <th>Así quedará</th>
            </tr>
          </thead>
          <tbody>
            {SERIES.map((serie) => {
              const siguiente = proximoNumero(ajustes, datos.documentos, serie, anio)
              return (
                <tr key={serie}>
                  <td className="destacado">{NOMBRE_SERIE[serie]}</td>
                  <td style={{ width: 160 }}>
                    <EntradaTexto
                      valor={ajustes.series[serie].prefijo}
                      alCambiar={(prefijo) => cambiarSerie(serie, { prefijo: prefijo.toUpperCase() })}
                      aria-label={`Letras delante de ${NOMBRE_SERIE[serie]}`}
                      maxLength={8}
                    />
                  </td>
                  <td style={{ width: 170 }}>
                    <EntradaNumero
                      valor={siguiente}
                      alCambiar={(n) => cambiarSerie(serie, { siguiente: Math.max(1, Math.round(n)) })}
                      etiquetaAccesible={`Próximo número de ${NOMBRE_SERIE[serie]}`}
                    />
                  </td>
                  <td>
                    <span className="insignia gris">{formatearCodigo(ajustes.series[serie].prefijo, anio, siguiente)}</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="tarjeta">
        <h2>
          <IconoEscudo /> Carpetas y copias de seguridad
        </h2>
        <div className="rejilla">
          <div className="campo c-12">
            <span className="etiqueta">Carpeta donde se guardan los PDF</span>
            <div className="fila">
              <code className="entrada" style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
                {ajustes.carpetaPdf ?? 'Documentos › Romero Factu (la de siempre)'}
              </code>
              <button className="boton" onClick={() => elegirCarpeta('pdf')}>
                <IconoCarpeta /> Cambiar
              </button>
              {ajustes.carpetaPdf && (
                <button className="boton" onClick={() => cambiar({ carpetaPdf: null })}>
                  Volver a la de siempre
                </button>
              )}
              <button className="boton" onClick={() => llamar(window.api.abrirCarpetaDocumentos())}>
                Abrir
              </button>
            </div>
          </div>
          <div className="campo c-12">
            <span className="etiqueta">Copias de seguridad</span>
            <p className="suave" style={{ marginBottom: 6 }}>
              El programa hace una copia de todos los datos cada día, al abrirlo y al cerrarlo, y guarda las de los
              últimos 60 días.
              {copias?.ultimaCopia ? ` Última copia: ${fecha(copias.ultimaCopia)}.` : ''}
            </p>
            <div className="fila">
              <button className="boton grande" onClick={hacerCopia}>
                <IconoEscudo /> Hacer una copia ahora
              </button>
              <button className="boton grande" onClick={restaurar}>
                <IconoRectificar /> Recuperar una copia
              </button>
              {copias && (
                <button className="boton enlace" onClick={() => llamar(window.api.abrirCarpeta(copias.carpetaCopias))}>
                  Ver la carpeta de copias
                </button>
              )}
            </div>
          </div>
          <div className="campo c-12">
            <span className="etiqueta">Copia extra en otra carpeta (recomendado)</span>
            <p className="suave" style={{ marginBottom: 6 }}>
              Elija una carpeta de Google Drive, OneDrive o un USB. Así, si el ordenador se estropea, los datos estarán a
              salvo.
            </p>
            <div className="fila">
              <code className="entrada" style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
                {ajustes.carpetaCopias ?? 'Ninguna'}
              </code>
              <button className="boton" onClick={() => elegirCarpeta('copias')}>
                <IconoCarpeta /> Elegir carpeta
              </button>
              {ajustes.carpetaCopias && (
                <button className="boton" onClick={() => cambiar({ carpetaCopias: null })}>
                  Quitar
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="tarjeta">
        <h2>
          <IconoSubir /> Programa
        </h2>
        <div className="fila">
          <span style={{ flex: 1 }}>
            Versión instalada: <strong>{version}</strong>
            {actualizacion.estado?.nueva && (
              <>
                {' '}
                · Hay una versión nueva: <strong>{actualizacion.estado.nueva}</strong>
              </>
            )}
          </span>
          <button
            className="boton grande"
            onClick={() => (actualizacion.estado?.nueva ? actualizacion.actualizar() : actualizacion.buscarAMano())}
          >
            <IconoSubir /> {actualizacion.estado?.nueva ? 'Actualizar ahora' : 'Buscar actualizaciones'}
          </button>
        </div>
      </div>

      {sucio && (
        <div className="guardar-datos">
          <IconoAviso />
          <strong style={{ flex: 1 }}>Hay cambios sin guardar</strong>
          <button className="boton" onClick={descartar}>
            Deshacer cambios
          </button>
          <button className="boton grande primario" onClick={guardar}>
            <IconoGuardar /> Guardar cambios
          </button>
        </div>
      )}
    </div>
  )
}
