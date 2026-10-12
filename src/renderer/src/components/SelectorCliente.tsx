// Elección del cliente en una factura o presupuesto: de la lista o nuevo.

import { useState } from 'react'
import { coincide, normalizarTexto } from '@shared/formato'
import { normalizarNif } from '@shared/nif'
import type { Cliente, DatosCliente } from '@shared/tipos'
import { useApp } from '../lib/contexto'
import { CamposCliente, FormularioCliente } from '../pages/Clientes'
import { Autocompletar } from './Autocompletar'
import { Campo, Segmentado } from './Campos'
import { IconoClientes, IconoLapiz, IconoMas } from './Iconos'

export type ModoCliente = 'lista' | 'nuevo'

/** Cliente ya guardado con el mismo NIF o, si no hay NIF, con el mismo nombre. */
export function clienteRepetido(clientes: Cliente[], datos: DatosCliente): Cliente | undefined {
  if (datos.nif.trim()) {
    const mismoNif = clientes.find((c) => normalizarNif(c.nif) === normalizarNif(datos.nif))
    if (mismoNif) return mismoNif
  }
  const nombre = normalizarTexto(datos.nombre).replace(/\s+/g, ' ')
  if (nombre.length < 3) return undefined
  return clientes.find((c) => normalizarTexto(c.nombre).replace(/\s+/g, ' ') === nombre)
}

export function SelectorCliente({
  modo,
  clienteId,
  cliente,
  soloLectura,
  alCambiar
}: {
  modo: ModoCliente
  clienteId: string | null
  /** Datos del cliente: los del documento, o los que se escriben si es nuevo. */
  cliente: DatosCliente
  soloLectura: boolean
  alCambiar(cambios: { modo?: ModoCliente; clienteId?: string | null; cliente?: DatosCliente }): void
}) {
  const { datos } = useApp()
  const [busqueda, setBusqueda] = useState('')
  const [corrigiendo, setCorrigiendo] = useState<Cliente | null>(null)

  const elegido = clienteId ? datos.clientes.find((c) => c.id === clienteId) : undefined
  const ficha: DatosCliente | undefined = elegido ?? (clienteId || soloLectura ? cliente : undefined)

  const opciones = datos.clientes
    .filter((c) => coincide(`${c.nombre} ${c.nif} ${c.telefono} ${c.poblacion}`, busqueda))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .slice(0, 8)

  const repetido = modo === 'nuevo' ? clienteRepetido(datos.clientes, cliente) : undefined

  if (soloLectura || (modo === 'lista' && ficha)) {
    const c = ficha ?? cliente
    return (
      <div className="ficha-cliente">
        <div>
          <div className="nombre">{c.nombre}</div>
          {c.nif && <div>NIF: {c.nif}</div>}
          {c.direccion && <div>{c.direccion}</div>}
          {(c.cp || c.poblacion) && (
            <div>
              {[c.cp, c.poblacion].filter(Boolean).join(' ')}
              {c.provincia ? ` (${c.provincia})` : ''}
            </div>
          )}
          {(c.telefono || c.email) && <div className="suave">{[c.telefono, c.email].filter(Boolean).join(' · ')}</div>}
        </div>
        {!soloLectura && (
          <div className="fila">
            {elegido && (
              <button className="boton" onClick={() => setCorrigiendo(elegido)}>
                <IconoLapiz /> Corregir sus datos
              </button>
            )}
            <button
              className="boton"
              onClick={() => {
                setBusqueda('')
                alCambiar({ clienteId: null })
              }}
            >
              <IconoClientes /> Cambiar de cliente
            </button>
          </div>
        )}
        {corrigiendo && (
          <FormularioCliente
            cliente={corrigiendo}
            alCerrar={() => setCorrigiendo(null)}
            alGuardar={(c) => alCambiar({ clienteId: c.id, cliente: c })}
          />
        )}
      </div>
    )
  }

  return (
    <div>
      <Segmentado<ModoCliente>
        etiqueta="Tipo de cliente"
        valor={modo}
        alCambiar={(m) => alCambiar({ modo: m })}
        opciones={[
          { valor: 'lista', texto: 'Cliente de la lista', icono: <IconoClientes /> },
          { valor: 'nuevo', texto: 'Cliente nuevo', icono: <IconoMas /> }
        ]}
      />
      <div style={{ marginTop: 16 }}>
        {modo === 'lista' ? (
          <Campo
            etiqueta="Buscar el cliente"
            ayuda={
              datos.clientes.length === 0
                ? 'Todavía no hay clientes guardados. Pulse «Cliente nuevo» para escribir sus datos.'
                : 'Escriba parte del nombre, el NIF o el teléfono y elíjalo de la lista. ¿No está? Pulse «Cliente nuevo».'
            }
          >
            {(id) => (
              <Autocompletar<Cliente>
                id={id}
                valor={busqueda}
                alCambiarTexto={setBusqueda}
                opciones={opciones}
                mostrarAlEnfocar
                clave={(c) => c.id}
                textoSinResultados="No hay ningún cliente con ese nombre. Pulse «Cliente nuevo»."
                placeholder="Nombre, NIF o teléfono del cliente"
                alElegir={(c) => alCambiar({ clienteId: c.id, cliente: c })}
                pintar={(c) => (
                  <>
                    <span>
                      <strong>{c.nombre}</strong>
                      {c.poblacion ? ` · ${c.poblacion}` : ''}
                    </span>
                    <span className="extra">{c.nif || c.telefono}</span>
                  </>
                )}
              />
            )}
          </Campo>
        ) : (
          <>
            <CamposCliente valor={cliente} alCambiar={(c) => alCambiar({ cliente: { ...cliente, ...c } })} />
            {repetido ? (
              <div className="banner aviso" style={{ marginTop: 14, marginBottom: 0 }}>
                <div className="texto">
                  Ya hay un cliente guardado así: <strong>{repetido.nombre}</strong>
                  {repetido.nif ? ` (NIF ${repetido.nif})` : ''}.
                </div>
                <button className="boton" onClick={() => alCambiar({ modo: 'lista', clienteId: repetido.id, cliente: repetido })}>
                  Usar ese cliente
                </button>
              </div>
            ) : (
              <p className="ayuda" style={{ marginTop: 12 }}>
                Al guardar, este cliente se añadirá solo a la pestaña Clientes.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
