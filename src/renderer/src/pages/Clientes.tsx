// Pestaña Clientes y ficha de cliente.

import { useMemo, useState } from 'react'
import { coincide } from '@shared/formato'
import { nifValido } from '@shared/nif'
import type { Cliente } from '@shared/tipos'
import { clienteVacio } from '@shared/valores'
import { AreaTexto, Campo, EntradaTexto } from '../components/Campos'
import { IconoFactura, IconoGuardar, IconoMas, IconoPapelera, IconoPresupuesto } from '../components/Iconos'
import { Modal } from '../components/Modal'
import { useApp } from '../lib/contexto'

type DatosFormulario = Omit<Cliente, 'creado' | 'actualizado' | 'id'> & { id?: string }

export function alertaNif(nif: string): string | undefined {
  if (!nif.trim()) return undefined
  return nifValido(nif) ? undefined : 'Revise el NIF: la letra o los números no cuadran (si es extranjero, ignore este aviso).'
}

/** Casillas con los datos de un cliente (se usan aquí y en el editor de facturas). */
export function CamposCliente({
  valor,
  alCambiar,
  autoFocus
}: {
  valor: Omit<DatosFormulario, 'notas' | 'id'>
  alCambiar(cambios: Partial<DatosFormulario>): void
  autoFocus?: boolean
}) {
  return (
    <div className="rejilla">
      <Campo etiqueta="Nombre y apellidos o empresa" obligatorio className="c-8">
        {(id) => (
          <EntradaTexto id={id} valor={valor.nombre} alCambiar={(nombre) => alCambiar({ nombre })} autoFocus={autoFocus} />
        )}
      </Campo>
      <Campo etiqueta="NIF / DNI" className="c-4" ayuda="Obligatorio en las facturas" alerta={alertaNif(valor.nif)}>
        {(id) => <EntradaTexto id={id} valor={valor.nif} alCambiar={(nif) => alCambiar({ nif })} />}
      </Campo>
      <Campo etiqueta="Dirección" className="c-12">
        {(id) => (
          <EntradaTexto
            id={id}
            valor={valor.direccion}
            alCambiar={(direccion) => alCambiar({ direccion })}
            placeholder="Calle, número, piso…"
          />
        )}
      </Campo>
      <Campo etiqueta="Código postal" className="c-3">
        {(id) => <EntradaTexto id={id} valor={valor.cp} alCambiar={(cp) => alCambiar({ cp })} inputMode="numeric" />}
      </Campo>
      <Campo etiqueta="Población" className="c-5">
        {(id) => <EntradaTexto id={id} valor={valor.poblacion} alCambiar={(poblacion) => alCambiar({ poblacion })} />}
      </Campo>
      <Campo etiqueta="Provincia" className="c-4">
        {(id) => <EntradaTexto id={id} valor={valor.provincia} alCambiar={(provincia) => alCambiar({ provincia })} />}
      </Campo>
      <Campo etiqueta="Teléfono" className="c-5">
        {(id) => (
          <EntradaTexto id={id} valor={valor.telefono} alCambiar={(telefono) => alCambiar({ telefono })} inputMode="tel" />
        )}
      </Campo>
      <Campo etiqueta="Correo electrónico" className="c-7">
        {(id) => (
          <EntradaTexto id={id} valor={valor.email} alCambiar={(email) => alCambiar({ email })} inputMode="email" />
        )}
      </Campo>
    </div>
  )
}

export function FormularioCliente({
  cliente,
  alCerrar,
  alGuardar,
  conAccesos = false
}: {
  cliente: Cliente | null
  alCerrar(): void
  alGuardar?(cliente: Cliente): void
  conAccesos?: boolean
}) {
  const { setDatos, llamar, confirmar, notificar, ir, datos } = useApp()
  const [valor, setValor] = useState<DatosFormulario>(cliente ?? { ...clienteVacio(), notas: '' })
  const documentos = cliente ? datos.documentos.filter((d) => d.clienteId === cliente.id).length : 0

  async function guardar() {
    const r = await llamar(window.api.guardarCliente(valor))
    if (!r) return null
    setDatos(r.datos)
    notificar('Cliente guardado')
    alGuardar?.(r.cliente)
    return r.cliente
  }

  async function borrar() {
    if (!cliente) return
    const seguro = await confirmar(
      '¿Borrar este cliente?',
      documentos > 0
        ? `«${cliente.nombre}» tiene ${documentos} documento(s). Las facturas y presupuestos ya hechos no cambian, pero el cliente desaparecerá de la lista.`
        : `Se borrará «${cliente.nombre}» de la lista de clientes.`,
      'Sí, borrar',
      'No, volver',
      true
    )
    if (!seguro) return
    const r = await llamar(window.api.borrarCliente(cliente.id))
    if (r) {
      setDatos(r)
      notificar('Cliente borrado')
      alCerrar()
    }
  }

  async function hacer(tipo: 'factura' | 'presupuesto') {
    const guardado = await guardar()
    if (!guardado) return
    alCerrar()
    ir({ seccion: tipo === 'factura' ? 'facturas' : 'presupuestos', documento: { tipoNuevo: tipo, clienteId: guardado.id } })
  }

  return (
    <Modal alCerrar={alCerrar} ancho etiqueta={cliente ? 'Datos del cliente' : 'Nuevo cliente'}>
      <h2>{cliente ? 'Datos del cliente' : 'Nuevo cliente'}</h2>
      <CamposCliente valor={valor} alCambiar={(c) => setValor((v) => ({ ...v, ...c }))} autoFocus />
      <div style={{ marginTop: 14 }}>
        <Campo etiqueta="Notas (no salen en las facturas)">
          {(id) => <AreaTexto id={id} valor={valor.notas} alCambiar={(notas) => setValor((v) => ({ ...v, notas }))} filas={2} />}
        </Campo>
      </div>
      <div className="acciones">
        {cliente && (
          <button className="boton grande peligro" onClick={borrar}>
            <IconoPapelera /> Borrar
          </button>
        )}
        <span className="espacio" />
        {conAccesos && (
          <>
            <button className="boton grande" onClick={() => hacer('presupuesto')}>
              <IconoPresupuesto /> Hacer presupuesto
            </button>
            <button className="boton grande" onClick={() => hacer('factura')}>
              <IconoFactura /> Hacer factura
            </button>
          </>
        )}
        <button className="boton grande" onClick={alCerrar}>
          Cancelar
        </button>
        <button
          className="boton grande primario"
          onClick={async () => {
            if (await guardar()) alCerrar()
          }}
        >
          <IconoGuardar /> Guardar
        </button>
      </div>
    </Modal>
  )
}

export function Clientes() {
  const { datos } = useApp()
  const [busqueda, setBusqueda] = useState('')
  const [abierto, setAbierto] = useState<Cliente | 'nuevo' | null>(null)

  const documentosPorCliente = useMemo(() => {
    const cuenta = new Map<string, number>()
    for (const d of datos.documentos) {
      if (d.clienteId) cuenta.set(d.clienteId, (cuenta.get(d.clienteId) ?? 0) + 1)
    }
    return cuenta
  }, [datos.documentos])

  const visibles = datos.clientes
    .filter((c) => coincide(`${c.nombre} ${c.nif} ${c.telefono} ${c.poblacion} ${c.email}`, busqueda))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))

  return (
    <div className="pagina">
      <div className="cabecera-pagina">
        <div>
          <h1>Clientes</h1>
          <div className="subtitulo">Los clientes nuevos de las facturas y presupuestos se añaden aquí solos</div>
        </div>
        <button className="boton grande primario" onClick={() => setAbierto('nuevo')}>
          <IconoMas /> Nuevo cliente
        </button>
      </div>
      <div className="tarjeta">
        <div className="filtros">
          <Campo etiqueta="Buscar" className="buscar">
            {(id) => (
              <input
                id={id}
                className="entrada"
                placeholder="Nombre, NIF, teléfono o población"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            )}
          </Campo>
        </div>
        {visibles.length > 0 ? (
          <table className="tabla">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>NIF</th>
                <th>Teléfono</th>
                <th>Población</th>
                <th className="num">Documentos</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((c) => (
                <tr key={c.id} className="clic" onClick={() => setAbierto(c)}>
                  <td className="destacado">{c.nombre}</td>
                  <td>{c.nif}</td>
                  <td>{c.telefono}</td>
                  <td>{c.poblacion}</td>
                  <td className="num">{documentosPorCliente.get(c.id) ?? 0}</td>
                  <td className="num">
                    <button className="boton mini">Abrir</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="vacio">
            {datos.clientes.length === 0 ? (
              <>
                <strong>Todavía no hay clientes</strong>
                Se añaden solos al hacer facturas o presupuestos, o con el botón «Nuevo cliente».
              </>
            ) : (
              <>
                <strong>No hay clientes que coincidan</strong>
                Pruebe a escribir otra cosa.
              </>
            )}
          </div>
        )}
      </div>
      {abierto && (
        <FormularioCliente
          cliente={abierto === 'nuevo' ? null : abierto}
          alCerrar={() => setAbierto(null)}
          conAccesos
        />
      )}
    </div>
  )
}
