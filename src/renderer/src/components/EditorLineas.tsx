// Tabla de productos y trabajos de un documento.

import { Fragment, useRef } from 'react'
import { calcularTotales, importeLinea } from '@shared/calculos'
import { cantidad, coincide, euros, normalizarTexto, porcentaje } from '@shared/formato'
import type { Linea, Producto } from '@shared/tipos'
import { TIPOS_IVA, UNIDADES } from '@shared/valores'
import { Autocompletar } from './Autocompletar'
import { EntradaNumero } from './Campos'
import { IconoMas, IconoPapelera } from './Iconos'

function FilaLinea({
  linea,
  numero,
  productos,
  alCambiar,
  alQuitar,
  alGuardarProducto,
  enfocar
}: {
  linea: Linea
  numero: number
  productos: Producto[]
  alCambiar(cambios: Partial<Linea>): void
  alQuitar(): void
  alGuardarProducto(): void
  enfocar: boolean
}) {
  const filaRef = useRef<HTMLTableRowElement>(null)
  const sugerencias = linea.concepto.trim()
    ? productos.filter((p) => coincide(`${p.nombre} ${p.descripcion}`, linea.concepto)).slice(0, 8)
    : []
  const existeProducto =
    !!linea.productoId ||
    productos.some((p) => normalizarTexto(p.nombre) === normalizarTexto(linea.concepto))
  // Las líneas de señal las pone el programa: no tiene sentido guardarlas como producto.
  const puedeGuardarProducto =
    !existeProducto && linea.concepto.trim() !== '' && linea.precio > 0 && !/^señal/i.test(linea.concepto.trim())

  return (
    <tr ref={filaRef}>
      <td>
        <Autocompletar<Producto>
          valor={linea.concepto}
          alCambiarTexto={(concepto) => alCambiar({ concepto, productoId: null })}
          opciones={sugerencias}
          clave={(p) => p.id}
          autoFocus={enfocar}
          etiquetaAccesible={`Producto o concepto de la línea ${numero}`}
          placeholder="Escriba el producto o trabajo"
          alElegir={(p) => {
            alCambiar({
              productoId: p.id,
              concepto: p.nombre,
              detalle: p.descripcion,
              unidad: p.unidad,
              precio: p.precio,
              iva: p.iva
            })
            // Tras elegir el producto, el cursor pasa a la cantidad.
            setTimeout(() => filaRef.current?.querySelector<HTMLInputElement>('.col-cantidad input')?.focus(), 0)
          }}
          pintar={(p) => (
            <>
              <span>
                <strong>{p.nombre}</strong>
              </span>
              <span className="extra">
                {euros(p.precio)}
                {p.unidad && p.unidad !== 'ud' ? ` / ${p.unidad}` : ''}
              </span>
            </>
          )}
        />
        <textarea
          className="entrada detalle"
          rows={Math.max(1, linea.detalle.split('\n').length)}
          value={linea.detalle}
          placeholder="Detalle (opcional): medidas, color, modelo…"
          aria-label={`Detalle de la línea ${numero}`}
          onChange={(e) => alCambiar({ detalle: e.target.value })}
        />
        {puedeGuardarProducto && (
          <button className="boton enlace mini" onClick={alGuardarProducto}>
            <IconoMas /> Guardar como producto
          </button>
        )}
      </td>
      <td className="col-cantidad">
        <EntradaNumero
          valor={linea.cantidad}
          alCambiar={(c) => alCambiar({ cantidad: c })}
          etiquetaAccesible={`Cantidad de la línea ${numero}`}
        />
      </td>
      <td className="col-unidad">
        <input
          className="entrada"
          value={linea.unidad}
          list="lista-unidades-lineas"
          aria-label={`Unidad de la línea ${numero}`}
          onChange={(e) => alCambiar({ unidad: e.target.value })}
        />
      </td>
      <td className="col-precio">
        <EntradaNumero
          valor={linea.precio}
          decimales={2}
          alCambiar={(precio) => alCambiar({ precio })}
          etiquetaAccesible={`Precio sin IVA de la línea ${numero}`}
        />
      </td>
      <td className="col-dto">
        <EntradaNumero
          valor={linea.descuento}
          minimo={0}
          alCambiar={(descuento) => alCambiar({ descuento: Math.min(100, descuento) })}
          etiquetaAccesible={`Descuento de la línea ${numero}`}
        />
      </td>
      <td className="col-iva">
        <select
          className="entrada"
          value={linea.iva}
          aria-label={`IVA de la línea ${numero}`}
          onChange={(e) => alCambiar({ iva: Number(e.target.value) })}
        >
          {[...new Set([...TIPOS_IVA, linea.iva])].map((i) => (
            <option key={i} value={i}>
              {porcentaje(i)}
            </option>
          ))}
        </select>
      </td>
      <td className="col-importe importe">{euros(importeLinea(linea))}</td>
      <td className="col-quitar">
        <button className="boton-icono" title="Quitar esta línea" aria-label={`Quitar la línea ${numero}`} onClick={alQuitar}>
          <IconoPapelera />
        </button>
      </td>
    </tr>
  )
}

export function EditorLineas({
  lineas,
  productos,
  soloLectura,
  alCambiar,
  alAnadir,
  alQuitar,
  alGuardarProducto,
  ultimaAnadida
}: {
  lineas: Linea[]
  productos: Producto[]
  soloLectura: boolean
  alCambiar(id: string, cambios: Partial<Linea>): void
  alAnadir(): void
  alQuitar(id: string): void
  alGuardarProducto(linea: Linea): void
  ultimaAnadida: string | null
}) {
  if (soloLectura) {
    const hayDescuento = lineas.some((l) => l.descuento)
    return (
      <table className="tabla">
        <thead>
          <tr>
            <th>Producto o trabajo</th>
            <th className="num">Cantidad</th>
            <th className="num">Precio sin IVA</th>
            {hayDescuento && <th className="num">Dto.</th>}
            <th className="num">IVA</th>
            <th className="num">Importe</th>
          </tr>
        </thead>
        <tbody>
          {lineas.map((l) => (
            <tr key={l.id}>
              <td>
                <div className="destacado">{l.concepto}</div>
                {l.detalle && (
                  <div className="suave pequeno" style={{ whiteSpace: 'pre-line' }}>
                    {l.detalle}
                  </div>
                )}
              </td>
              <td className="num">
                {cantidad(l.cantidad)} {l.unidad !== 'ud' ? l.unidad : ''}
              </td>
              <td className="num">{euros(l.precio)}</td>
              {hayDescuento && <td className="num">{l.descuento ? porcentaje(l.descuento) : ''}</td>}
              <td className="num">{porcentaje(l.iva)}</td>
              <td className="num destacado">{euros(importeLinea(l))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  return (
    <>
      <datalist id="lista-unidades-lineas">
        {UNIDADES.map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>
      <table className="lineas">
        <thead>
          <tr>
            <th>Producto o trabajo</th>
            <th className="col-cantidad">Cantidad</th>
            <th className="col-unidad">Unidad</th>
            <th className="col-precio">Precio sin IVA</th>
            <th className="col-dto">Dto. %</th>
            <th className="col-iva">IVA</th>
            <th className="col-importe num">Importe</th>
            <th className="col-quitar"></th>
          </tr>
        </thead>
        <tbody>
          {lineas.map((l, i) => (
            <FilaLinea
              key={l.id}
              linea={l}
              numero={i + 1}
              productos={productos}
              enfocar={l.id === ultimaAnadida}
              alCambiar={(c) => alCambiar(l.id, c)}
              alQuitar={() => alQuitar(l.id)}
              alGuardarProducto={() => alGuardarProducto(l)}
            />
          ))}
        </tbody>
      </table>
      <button className="boton grande" style={{ marginTop: 10 }} onClick={alAnadir}>
        <IconoMas /> Añadir otra línea
      </button>
    </>
  )
}

export function Totales({ lineas }: { lineas: Linea[] }) {
  const t = calcularTotales(lineas)
  const varios = t.desglose.length > 1
  return (
    <div className="totales" aria-label="Totales">
      {varios ? (
        t.desglose.map((d) => (
          <Fragment key={d.iva}>
            <div className="linea-total">
              <span>Base imponible ({porcentaje(d.iva)})</span>
              <strong>{euros(d.base)}</strong>
            </div>
            <div className="linea-total">
              <span>IVA {porcentaje(d.iva)}</span>
              <strong>{euros(d.cuota)}</strong>
            </div>
          </Fragment>
        ))
      ) : (
        <>
          <div className="linea-total">
            <span>Base imponible</span>
            <strong>{euros(t.base)}</strong>
          </div>
          <div className="linea-total">
            <span>IVA {porcentaje(t.desglose[0]?.iva ?? 21)}</span>
            <strong>{euros(t.cuotaIva)}</strong>
          </div>
        </>
      )}
      <div className="linea-total final">
        <span>TOTAL</span>
        <span>{euros(t.total)}</span>
      </div>
    </div>
  )
}
