// Listas de facturas y de presupuestos.

import { useMemo, useState } from 'react'
import { coincide, euros, fecha, hoy, redondear, trimestreDe } from '@shared/formato'
import type { Documento } from '@shared/tipos'
import { Campo, Segmentado } from '../components/Campos'
import {
  IconoAviso,
  IconoCarpeta,
  IconoFactura,
  IconoFlecha,
  IconoMas,
  IconoPresupuesto,
  IconoTabla
} from '../components/Iconos'
import { Modal } from '../components/Modal'
import { useApp } from '../lib/contexto'
import { estadoDocumento, nombreTipo, ordenarDocumentos, totalDocumento } from '../lib/documentos'
import { datosEmpresaIncompletos } from '../lib/util'

type FiltroFacturas = 'todas' | 'borradores' | 'pendientes' | 'cobradas' | 'proformas' | 'rectificativas'
type FiltroPresupuestos = 'todos' | 'pendiente' | 'aceptado' | 'rechazado' | 'facturado'

function aniosDisponibles(documentos: Documento[]): string[] {
  const anios = new Set(documentos.map((d) => d.fecha.slice(0, 4)))
  anios.add(hoy().slice(0, 4))
  return [...anios].sort().reverse()
}

function AvisoDatosEmpresa() {
  const { datos, ir } = useApp()
  if (!datosEmpresaIncompletos(datos.ajustes.empresa)) return null
  return (
    <div className="banner aviso">
      <IconoAviso />
      <div className="texto">
        <strong>Antes de hacer facturas, rellene los datos de su empresa</strong> (nombre, NIF, dirección…) en la
        pestaña Datos. Son los que salen en las facturas y presupuestos.
      </div>
      <button className="boton" onClick={() => ir({ seccion: 'datos' })}>
        Ir a Datos <IconoFlecha />
      </button>
    </div>
  )
}

function TablaDocumentos({ documentos, todos }: { documentos: Documento[]; todos: Documento[] }) {
  const { ir } = useApp()
  return (
    <table className="tabla">
      <thead>
        <tr>
          <th>Número</th>
          <th>Fecha</th>
          <th>Cliente</th>
          <th className="num">Total</th>
          <th>Estado</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {documentos.map((d) => {
          const estado = estadoDocumento(d, todos)
          const abrir = () => ir({ seccion: d.tipo === 'presupuesto' ? 'presupuestos' : 'facturas', documento: { id: d.id } })
          return (
            <tr key={d.id} className="clic" onClick={abrir}>
              <td>
                <div className="destacado">{d.codigo ?? 'Sin número'}</div>
                {d.tipo !== 'presupuesto' && (d.tipo !== 'factura' || d.esAnticipo) && (
                  <div className="suave pequeno">{nombreTipo(d)}</div>
                )}
              </td>
              <td>{fecha(d.fecha)}</td>
              <td>{d.cliente.nombre}</td>
              <td className="num destacado">{euros(totalDocumento(d))}</td>
              <td>
                <span className={`insignia ${estado.color}`}>{estado.texto}</span>
              </td>
              <td className="num">
                <button
                  className="boton mini"
                  onClick={(e) => {
                    e.stopPropagation()
                    abrir()
                  }}
                >
                  Abrir
                </button>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function VentanaNuevaFactura({ alCerrar }: { alCerrar(): void }) {
  const { ir } = useApp()
  return (
    <Modal alCerrar={alCerrar} ancho etiqueta="Nueva factura">
      <h2>¿Qué tipo de factura quiere hacer?</h2>
      <div className="opciones-grandes">
        <button
          className="opcion-grande"
          data-autofoco
          onClick={() => ir({ seccion: 'facturas', documento: { tipoNuevo: 'factura' } })}
        >
          <strong>
            <IconoFactura /> Factura normal
          </strong>
          <span className="suave">La factura de siempre. Al emitirla lleva su número de factura y ya no se puede cambiar.</span>
        </button>
        <button
          className="opcion-grande"
          onClick={() => ir({ seccion: 'facturas', documento: { tipoNuevo: 'proforma' } })}
        >
          <strong>
            <IconoPresupuesto /> Factura proforma
          </strong>
          <span className="suave">
            Un documento previo sin validez de factura. Se puede cambiar cuando quiera y luego pasarla a factura normal.
          </span>
        </button>
      </div>
      <div className="acciones">
        <button className="boton grande" onClick={alCerrar}>
          Cancelar
        </button>
      </div>
    </Modal>
  )
}

function VentanaListado({ alCerrar }: { alCerrar(): void }) {
  const { datos, llamar, avisar } = useApp()
  const [anio, setAnio] = useState(Number(hoy().slice(0, 4)))
  const [trimestre, setTrimestre] = useState(trimestreDe(hoy()))
  const anios = aniosDisponibles(datos.documentos)

  async function crear() {
    const ruta = await llamar(window.api.listadoTrimestral(anio, trimestre))
    if (ruta) {
      alCerrar()
      await avisar('Listado creado', `Se ha guardado el Excel en:\n${ruta}\n\nSe ha abierto la carpeta para que pueda enviarlo a la gestoría.`, 'exito')
    }
  }

  return (
    <Modal alCerrar={alCerrar} etiqueta="Listado para la gestoría">
      <h2>Listado de facturas para la gestoría</h2>
      <p className="suave">Crea un Excel con todas las facturas emitidas del trimestre (base, IVA y total).</p>
      <div className="rejilla" style={{ marginTop: 14 }}>
        <Campo etiqueta="Año" className="c-4">
          {(id) => (
            <select id={id} className="entrada" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
              {anios.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          )}
        </Campo>
        <div className="campo c-8">
          <span className="etiqueta">Trimestre</span>
          <Segmentado
            etiqueta="Trimestre"
            valor={String(trimestre)}
            alCambiar={(v) => setTrimestre(Number(v))}
            opciones={[
              { valor: '1', texto: '1.º (ene-mar)' },
              { valor: '2', texto: '2.º (abr-jun)' },
              { valor: '3', texto: '3.º (jul-sep)' },
              { valor: '4', texto: '4.º (oct-dic)' }
            ]}
          />
        </div>
      </div>
      <div className="acciones">
        <button className="boton grande" onClick={alCerrar}>
          Cancelar
        </button>
        <button className="boton grande primario" onClick={crear}>
          <IconoTabla /> Crear el Excel
        </button>
      </div>
    </Modal>
  )
}

export function ListaFacturas() {
  const { datos, llamar } = useApp()
  const [busqueda, setBusqueda] = useState('')
  const [anio, setAnio] = useState(hoy().slice(0, 4))
  const [filtro, setFiltro] = useState<FiltroFacturas>('todas')
  const [nueva, setNueva] = useState(false)
  const [listado, setListado] = useState(false)

  const todos = datos.documentos
  const facturas = useMemo(() => todos.filter((d) => d.tipo !== 'presupuesto'), [todos])

  const delAnio = facturas.filter((d) => anio === 'todos' || d.fecha.startsWith(anio))
  const emitidasAnio = delAnio.filter((d) => d.estado === 'emitida' && (d.tipo === 'factura' || d.tipo === 'rectificativa'))
  const facturado = redondear(emitidasAnio.reduce((s, d) => s + totalDocumento(d), 0))
  const pendiente = redondear(
    facturas
      .filter((d) => d.estado === 'emitida' && !d.cobrada && d.tipo === 'factura')
      .reduce((s, d) => s + totalDocumento(d), 0)
  )

  const visibles = delAnio
    .filter((d) => {
      switch (filtro) {
        case 'borradores':
          return d.estado === 'borrador'
        case 'pendientes':
          return d.tipo === 'factura' && d.estado === 'emitida' && !d.cobrada
        case 'cobradas':
          return d.estado === 'emitida' && d.cobrada
        case 'proformas':
          return d.tipo === 'proforma'
        case 'rectificativas':
          return d.tipo === 'rectificativa'
        default:
          return true
      }
    })
    .filter((d) => coincide(`${d.codigo ?? ''} ${d.cliente.nombre} ${d.cliente.nif}`, busqueda))
    .sort(ordenarDocumentos)

  return (
    <div className="pagina">
      <div className="cabecera-pagina">
        <div>
          <h1>Facturas</h1>
          <div className="subtitulo">Facturas normales, proformas y rectificativas</div>
        </div>
        <div className="fila">
          <button className="boton" onClick={() => setListado(true)}>
            <IconoTabla /> Listado para la gestoría
          </button>
          <button className="boton" onClick={() => llamar(window.api.abrirCarpetaDocumentos())}>
            <IconoCarpeta /> Carpeta de PDF
          </button>
          <button className="boton grande primario" onClick={() => setNueva(true)}>
            <IconoMas /> Nueva factura
          </button>
        </div>
      </div>

      <AvisoDatosEmpresa />

      <div className="resumen">
        <div className="dato">
          <div className="suave pequeno">Facturado en {anio === 'todos' ? 'total' : anio}</div>
          <div className="valor">{euros(facturado)}</div>
        </div>
        <div className="dato">
          <div className="suave pequeno">Pendiente de cobro</div>
          <div className="valor" style={{ color: pendiente > 0 ? 'var(--aviso)' : undefined }}>
            {euros(pendiente)}
          </div>
        </div>
      </div>

      <div className="tarjeta">
        <div className="filtros">
          <Campo etiqueta="Buscar" className="buscar">
            {(id) => (
              <input
                id={id}
                className="entrada"
                placeholder="Nombre del cliente, NIF o número de factura"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            )}
          </Campo>
          <Campo etiqueta="Año">
            {(id) => (
              <select id={id} className="entrada" value={anio} onChange={(e) => setAnio(e.target.value)}>
                {aniosDisponibles(facturas).map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
                <option value="todos">Todos</option>
              </select>
            )}
          </Campo>
          <Campo etiqueta="Ver">
            {(id) => (
              <select
                id={id}
                className="entrada"
                value={filtro}
                onChange={(e) => setFiltro(e.target.value as FiltroFacturas)}
              >
                <option value="todas">Todas</option>
                <option value="borradores">Borradores (sin emitir)</option>
                <option value="pendientes">Pendientes de cobro</option>
                <option value="cobradas">Cobradas</option>
                <option value="proformas">Proformas</option>
                <option value="rectificativas">Rectificativas</option>
              </select>
            )}
          </Campo>
        </div>

        {visibles.length > 0 ? (
          <TablaDocumentos documentos={visibles} todos={todos} />
        ) : (
          <div className="vacio">
            {facturas.length === 0 ? (
              <>
                <strong>Todavía no hay facturas</strong>
                Pulse «Nueva factura» para hacer la primera.
              </>
            ) : (
              <>
                <strong>No hay facturas que coincidan</strong>
                Pruebe a cambiar la búsqueda, el año o el filtro.
              </>
            )}
          </div>
        )}
      </div>

      {nueva && <VentanaNuevaFactura alCerrar={() => setNueva(false)} />}
      {listado && <VentanaListado alCerrar={() => setListado(false)} />}
    </div>
  )
}

export function ListaPresupuestos() {
  const { datos, ir } = useApp()
  const [busqueda, setBusqueda] = useState('')
  const [anio, setAnio] = useState(hoy().slice(0, 4))
  const [filtro, setFiltro] = useState<FiltroPresupuestos>('todos')

  const todos = datos.documentos
  const presupuestos = useMemo(() => todos.filter((d) => d.tipo === 'presupuesto'), [todos])
  const visibles = presupuestos
    .filter((d) => anio === 'todos' || d.fecha.startsWith(anio))
    .filter((d) => filtro === 'todos' || d.estado === filtro)
    .filter((d) => coincide(`${d.codigo ?? ''} ${d.cliente.nombre} ${d.cliente.nif}`, busqueda))
    .sort(ordenarDocumentos)

  return (
    <div className="pagina">
      <div className="cabecera-pagina">
        <div>
          <h1>Presupuestos</h1>
          <div className="subtitulo">Cuando el cliente acepte, se pasa a factura con un botón</div>
        </div>
        <button
          className="boton grande primario"
          onClick={() => ir({ seccion: 'presupuestos', documento: { tipoNuevo: 'presupuesto' } })}
        >
          <IconoMas /> Nuevo presupuesto
        </button>
      </div>

      <AvisoDatosEmpresa />

      <div className="tarjeta">
        <div className="filtros">
          <Campo etiqueta="Buscar" className="buscar">
            {(id) => (
              <input
                id={id}
                className="entrada"
                placeholder="Nombre del cliente, NIF o número de presupuesto"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            )}
          </Campo>
          <Campo etiqueta="Año">
            {(id) => (
              <select id={id} className="entrada" value={anio} onChange={(e) => setAnio(e.target.value)}>
                {aniosDisponibles(presupuestos).map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
                <option value="todos">Todos</option>
              </select>
            )}
          </Campo>
          <Campo etiqueta="Ver">
            {(id) => (
              <select
                id={id}
                className="entrada"
                value={filtro}
                onChange={(e) => setFiltro(e.target.value as FiltroPresupuestos)}
              >
                <option value="todos">Todos</option>
                <option value="pendiente">Pendientes</option>
                <option value="aceptado">Aceptados</option>
                <option value="rechazado">Rechazados</option>
                <option value="facturado">Facturados</option>
              </select>
            )}
          </Campo>
        </div>
        {visibles.length > 0 ? (
          <TablaDocumentos documentos={visibles} todos={todos} />
        ) : (
          <div className="vacio">
            {presupuestos.length === 0 ? (
              <>
                <strong>Todavía no hay presupuestos</strong>
                Pulse «Nuevo presupuesto» para hacer el primero.
              </>
            ) : (
              <>
                <strong>No hay presupuestos que coincidan</strong>
                Pruebe a cambiar la búsqueda, el año o el filtro.
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
