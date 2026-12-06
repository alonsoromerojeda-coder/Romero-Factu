// Ventana principal: barra con las cinco pestañas y la pantalla de cada una.

import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import type { DatosApp } from '@shared/api'
import { IconoCheck, IconoClientes, IconoEmpresa, IconoFactura, IconoPresupuesto, IconoProductos } from './components/Iconos'
import { VentanaDialogo } from './components/Modal'
import { AvisoActualizacion, ProveedorActualizacion } from './lib/actualizacion'
import { ProveedorApp, useApp, type Seccion } from './lib/contexto'
import { Clientes } from './pages/Clientes'
import { Datos } from './pages/Datos'
import { EditorDocumento } from './pages/EditorDocumento'
import { ListaFacturas, ListaPresupuestos } from './pages/ListaDocumentos'
import { Productos } from './pages/Productos'

const PESTANAS: { seccion: Seccion; texto: string; icono: ReactNode }[] = [
  { seccion: 'facturas', texto: 'Facturas', icono: <IconoFactura /> },
  { seccion: 'presupuestos', texto: 'Presupuestos', icono: <IconoPresupuesto /> },
  { seccion: 'clientes', texto: 'Clientes', icono: <IconoClientes /> },
  { seccion: 'datos', texto: 'Datos', icono: <IconoEmpresa /> },
  { seccion: 'productos', texto: 'Productos', icono: <IconoProductos /> }
]

const TAMANOS = [0.9, 1, 1.1, 1.2, 1.35, 1.5]
const CLAVE_TAMANO = 'romero-factu-tamano'

function leerTamano(): number {
  try {
    const guardado = Number(localStorage.getItem(CLAVE_TAMANO))
    return TAMANOS.includes(guardado) ? guardado : 1
  } catch {
    return 1
  }
}

function ControlTamano() {
  const [tamano, setTamano] = useState(leerTamano)

  useEffect(() => {
    window.api.zoom(tamano)
    try {
      localStorage.setItem(CLAVE_TAMANO, String(tamano))
    } catch {
      // Sin almacenamiento local no pasa nada: se queda en el tamaño normal.
    }
  }, [tamano])

  const indice = TAMANOS.indexOf(tamano)
  return (
    <div className="tamano" aria-label="Tamaño de la letra">
      Letra
      <button
        aria-label="Letra más pequeña"
        title="Letra más pequeña"
        disabled={indice <= 0}
        onClick={() => setTamano(TAMANOS[Math.max(0, indice - 1)])}
      >
        A−
      </button>
      <button
        aria-label="Letra más grande"
        title="Letra más grande"
        disabled={indice >= TAMANOS.length - 1}
        onClick={() => setTamano(TAMANOS[Math.min(TAMANOS.length - 1, indice + 1)])}
      >
        A+
      </button>
    </div>
  )
}

function Contenido() {
  const { datos, pantalla, ir } = useApp()
  const empresa = datos.ajustes.empresa
  const nombre = empresa.nombreComercial || empresa.titular || 'Romero Factu'

  let pagina: ReactElement
  const doc = pantalla.documento
  if ((pantalla.seccion === 'facturas' || pantalla.seccion === 'presupuestos') && doc) {
    pagina = (
      <EditorDocumento
        key={pantalla.clave}
        seccion={pantalla.seccion}
        id={doc.id}
        tipoNuevo={doc.tipoNuevo}
        clienteId={doc.clienteId}
      />
    )
  } else {
    switch (pantalla.seccion) {
      case 'presupuestos':
        pagina = <ListaPresupuestos key={pantalla.clave} />
        break
      case 'clientes':
        pagina = <Clientes key={pantalla.clave} />
        break
      case 'datos':
        pagina = <Datos key={pantalla.clave} />
        break
      case 'productos':
        pagina = <Productos key={pantalla.clave} />
        break
      default:
        pagina = <ListaFacturas key={pantalla.clave} />
    }
  }

  return (
    <div className="app">
      <header className="barra">
        <div className="marca" title={nombre}>
          {empresa.logo && <img src={empresa.logo} alt="" />}
          <span>{nombre}</span>
        </div>
        <nav className="pestanas" aria-label="Secciones">
          {PESTANAS.map((p) => (
            <button
              key={p.seccion}
              className={`pestana${pantalla.seccion === p.seccion ? ' activa' : ''}`}
              aria-current={pantalla.seccion === p.seccion ? 'page' : undefined}
              onClick={() => ir({ seccion: p.seccion })}
            >
              {p.icono}
              {p.texto}
            </button>
          ))}
        </nav>
        <ControlTamano />
      </header>
      <main className="contenido">
        <AvisoActualizacion />
        {pagina}
      </main>
    </div>
  )
}

export function App() {
  const [datos, setDatos] = useState<DatosApp | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    window.api
      .cargar()
      .then((r) => (r.ok ? setDatos(r.datos) : setError(r.error)))
      .catch((e: Error) => setError(e.message))
  }, [])

  if (error) {
    return (
      <div className="pagina" style={{ padding: 40 }}>
        <div className="banner peligro">
          <div className="texto">No se han podido cargar los datos: {error}</div>
        </div>
      </div>
    )
  }
  if (!datos) {
    return (
      <div className="vacio" style={{ paddingTop: 120 }}>
        <strong>Abriendo Romero Factu…</strong>
      </div>
    )
  }

  return (
    <ProveedorApp
      datosIniciales={datos}
      renderDialogo={(dialogo) => (dialogo ? <VentanaDialogo key={dialogo.titulo} dialogo={dialogo} /> : null)}
      renderNotificacion={(texto) =>
        texto ? (
          <div className="aviso-flotante" role="status">
            <IconoCheck /> {texto}
          </div>
        ) : null
      }
    >
      <ProveedorActualizacion>
        <Contenido />
      </ProveedorActualizacion>
    </ProveedorApp>
  )
}
