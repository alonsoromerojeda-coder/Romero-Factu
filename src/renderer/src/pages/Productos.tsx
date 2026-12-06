// Pestaña Productos y ficha de producto.

import { useState } from 'react'
import { coincide, euros, porcentaje, redondear } from '@shared/formato'
import type { Producto } from '@shared/tipos'
import { TIPOS_IVA, UNIDADES } from '@shared/valores'
import { AreaTexto, Campo, EntradaNumero, EntradaTexto } from '../components/Campos'
import { IconoGuardar, IconoMas, IconoPapelera } from '../components/Iconos'
import { Modal } from '../components/Modal'
import { useApp } from '../lib/contexto'

type DatosProducto = Omit<Producto, 'id' | 'creado' | 'actualizado'> & { id?: string }

export function nombreUnidad(unidad: string): string {
  return unidad === 'ud' ? 'unidad' : unidad
}

export function FormularioProducto({
  producto,
  alCerrar
}: {
  producto: Producto | null
  alCerrar(): void
}) {
  const { datos, setDatos, llamar, confirmar, notificar } = useApp()
  const [valor, setValor] = useState<DatosProducto>(
    producto ?? { nombre: '', descripcion: '', unidad: 'ud', precio: 0, iva: datos.ajustes.ivaPorDefecto }
  )
  const cambiar = (c: Partial<DatosProducto>) => setValor((v) => ({ ...v, ...c }))

  async function guardar() {
    const r = await llamar(window.api.guardarProducto(valor))
    if (!r) return
    setDatos(r.datos)
    notificar('Producto guardado')
    alCerrar()
  }

  async function borrar() {
    if (!producto) return
    const seguro = await confirmar(
      '¿Borrar este producto?',
      `Se borrará «${producto.nombre}» de la lista. Las facturas y presupuestos ya hechos no cambian.`,
      'Sí, borrar',
      'No, volver',
      true
    )
    if (!seguro) return
    const r = await llamar(window.api.borrarProducto(producto.id))
    if (r) {
      setDatos(r)
      notificar('Producto borrado')
      alCerrar()
    }
  }

  return (
    <Modal alCerrar={alCerrar} ancho etiqueta={producto ? 'Producto' : 'Nuevo producto'}>
      <h2>{producto ? 'Producto' : 'Nuevo producto'}</h2>
      <div className="rejilla">
        <Campo etiqueta="Nombre del producto o trabajo" obligatorio className="c-12">
          {(id) => (
            <EntradaTexto
              id={id}
              valor={valor.nombre}
              alCambiar={(nombre) => cambiar({ nombre })}
              placeholder="Por ejemplo: Toldo de brazos extensibles"
              autoFocus
            />
          )}
        </Campo>
        <Campo etiqueta="Descripción (sale debajo del nombre en la factura)" className="c-12">
          {(id) => (
            <AreaTexto
              id={id}
              valor={valor.descripcion}
              alCambiar={(descripcion) => cambiar({ descripcion })}
              filas={2}
              placeholder="Opcional: medidas, materiales, colores…"
            />
          )}
        </Campo>
        <Campo etiqueta="Se cobra por" className="c-3" ayuda="unidad, metro, m², hora…">
          {(id) => (
            <>
              <EntradaTexto
                id={id}
                valor={valor.unidad}
                alCambiar={(unidad) => cambiar({ unidad })}
                list="lista-unidades"
              />
              <datalist id="lista-unidades">
                {UNIDADES.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </>
          )}
        </Campo>
        <Campo etiqueta="Precio sin IVA (€)" obligatorio className="c-3">
          {(id) => <EntradaNumero id={id} valor={valor.precio} alCambiar={(precio) => cambiar({ precio })} decimales={2} />}
        </Campo>
        <Campo etiqueta="IVA" className="c-3">
          {(id) => (
            <select id={id} className="entrada" value={valor.iva} onChange={(e) => cambiar({ iva: Number(e.target.value) })}>
              {TIPOS_IVA.map((i) => (
                <option key={i} value={i}>
                  {porcentaje(i)}
                </option>
              ))}
            </select>
          )}
        </Campo>
        <div className="campo c-3">
          <span className="etiqueta">Precio con IVA</span>
          <div className="entrada numero" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
            {euros(redondear(valor.precio * (1 + valor.iva / 100)))}
          </div>
        </div>
      </div>
      <div className="acciones">
        {producto && (
          <button className="boton grande peligro" onClick={borrar}>
            <IconoPapelera /> Borrar
          </button>
        )}
        <span className="espacio" />
        <button className="boton grande" onClick={alCerrar}>
          Cancelar
        </button>
        <button className="boton grande primario" onClick={guardar}>
          <IconoGuardar /> Guardar
        </button>
      </div>
    </Modal>
  )
}

export function Productos() {
  const { datos } = useApp()
  const [busqueda, setBusqueda] = useState('')
  const [abierto, setAbierto] = useState<Producto | 'nuevo' | null>(null)

  const visibles = datos.productos
    .filter((p) => coincide(`${p.nombre} ${p.descripcion}`, busqueda))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))

  return (
    <div className="pagina">
      <div className="cabecera-pagina">
        <div>
          <h1>Productos</h1>
          <div className="subtitulo">
            Al escribir su nombre en un presupuesto o una factura, se rellenan solos el precio y los datos
          </div>
        </div>
        <button className="boton grande primario" onClick={() => setAbierto('nuevo')}>
          <IconoMas /> Nuevo producto
        </button>
      </div>
      <div className="tarjeta">
        <div className="filtros">
          <Campo etiqueta="Buscar" className="buscar">
            {(id) => (
              <input
                id={id}
                className="entrada"
                placeholder="Nombre o descripción del producto"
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
                <th>Producto</th>
                <th>Se cobra por</th>
                <th className="num">Precio sin IVA</th>
                <th className="num">IVA</th>
                <th className="num">Precio con IVA</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((p) => (
                <tr key={p.id} className="clic" onClick={() => setAbierto(p)}>
                  <td>
                    <div className="destacado">{p.nombre}</div>
                    {p.descripcion && <div className="suave pequeno">{p.descripcion}</div>}
                  </td>
                  <td>{nombreUnidad(p.unidad)}</td>
                  <td className="num destacado">{euros(p.precio)}</td>
                  <td className="num">{porcentaje(p.iva)}</td>
                  <td className="num">{euros(redondear(p.precio * (1 + p.iva / 100)))}</td>
                  <td className="num">
                    <button className="boton mini">Abrir</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="vacio">
            {datos.productos.length === 0 ? (
              <>
                <strong>Todavía no hay productos</strong>
                Añádalos con «Nuevo producto», o desde un presupuesto o una factura con el botón «Guardar como
                producto».
              </>
            ) : (
              <>
                <strong>No hay productos que coincidan</strong>
                Pruebe a escribir otra cosa.
              </>
            )}
          </div>
        )}
      </div>
      {abierto && <FormularioProducto producto={abierto === 'nuevo' ? null : abierto} alCerrar={() => setAbierto(null)} />}
    </div>
  )
}
