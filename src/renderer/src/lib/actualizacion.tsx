// Actualizaciones del programa: aviso cuando hay una versión nueva, botón para
// buscarla a mano (pestaña Datos) y ventana con el progreso mientras se instala.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { EstadoActualizacion } from '@shared/api'
import { IconoCerrar, IconoSubir } from '../components/Iconos'
import { Modal } from '../components/Modal'
import { useApp } from './contexto'

type Fase = { tipo: 'descargando'; porcentaje: number } | { tipo: 'reiniciando' } | null

interface ContextoActualizacion {
  /** Resultado de la última búsqueda (null si aún no se ha buscado). */
  estado: EstadoActualizacion | null
  /** Busca una versión nueva y se lo dice al usuario (botón de la pestaña Datos). */
  buscarAMano(): Promise<void>
  /** Descarga e instala la versión nueva. */
  actualizar(): Promise<void>
  /** Se enseña el aviso de versión nueva (hasta que se pulsa «Más tarde»). */
  avisoVisible: boolean
  cerrarAviso(): void
}

const Contexto = createContext<ContextoActualizacion | null>(null)

export function useActualizacion(): ContextoActualizacion {
  const valor = useContext(Contexto)
  if (!valor) throw new Error('useActualizacion fuera del proveedor')
  return valor
}

function VentanaActualizando({ fase }: { fase: NonNullable<Fase> }) {
  return (
    <Modal etiqueta="Actualizando el programa">
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span className="icono-titulo" style={{ color: 'var(--primario)' }}>
          <IconoSubir />
        </span>
        {fase.tipo === 'descargando' ? 'Actualizando el programa…' : 'Versión nueva descargada'}
      </h2>
      {fase.tipo === 'descargando' ? (
        <>
          <p className="mensaje">Descargando la versión nueva. No apague el ordenador.</p>
          <div
            className="barra-progreso"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={fase.porcentaje}
          >
            <div style={{ width: `${fase.porcentaje}%` }} />
          </div>
          <p className="suave" style={{ marginTop: 8, textAlign: 'right' }}>
            {fase.porcentaje} %
          </p>
        </>
      ) : (
        <p className="mensaje">
          El programa se va a cerrar y se volverá a abrir solo en unos segundos, ya actualizado. No se pierde nada.
        </p>
      )}
    </Modal>
  )
}

export function ProveedorActualizacion({ children }: { children: ReactNode }) {
  const { llamar, avisar, preguntar } = useApp()
  const [estado, setEstado] = useState<EstadoActualizacion | null>(null)
  const [fase, setFase] = useState<Fase>(null)
  const [avisoCerrado, setAvisoCerrado] = useState(false)

  // Al abrir el programa se mira, sin molestar, si hay una versión nueva.
  useEffect(() => {
    const temporizador = window.setTimeout(() => {
      window.api
        .buscarActualizacion()
        .then((r) => {
          if (r.ok) setEstado(r.datos)
        })
        .catch(() => undefined)
    }, 2500)
    return () => window.clearTimeout(temporizador)
  }, [])

  useEffect(
    () =>
      window.api.alProgresoActualizacion((porcentaje) => {
        setFase((f) => (f?.tipo === 'descargando' ? { tipo: 'descargando', porcentaje } : f))
      }),
    []
  )

  const actualizar = useCallback(async () => {
    setFase({ tipo: 'descargando', porcentaje: 0 })
    const r = await llamar(window.api.instalarActualizacion())
    setFase(r === undefined ? null : { tipo: 'reiniciando' })
  }, [llamar])

  const buscarAMano = useCallback(async () => {
    const r = await llamar(window.api.buscarActualizacion())
    if (!r) return
    setEstado(r)
    if (r.desactivadas) {
      await avisar('Actualizaciones', 'Esta copia del programa es de pruebas y no busca versiones nuevas.')
      return
    }
    if (!r.nueva) {
      await avisar('Ya tiene la última versión', `Tiene instalada la versión ${r.actual}, que es la última.`, 'exito')
      return
    }
    const respuesta = await preguntar({
      titulo: 'Hay una versión nueva',
      mensaje: `Está disponible la versión ${r.nueva} (ahora tiene la ${r.actual}).\n\nAl actualizar, el programa se cierra y se vuelve a abrir solo. No se pierde nada.`,
      tipo: 'info',
      botones: [
        { texto: 'Más tarde', valor: 'no' },
        { texto: 'Actualizar ahora', valor: 'si', estilo: 'primario' }
      ]
    })
    if (respuesta === 'si') await actualizar()
  }, [llamar, avisar, preguntar, actualizar])

  const avisoVisible = !!estado?.nueva && !avisoCerrado && !fase
  const cerrarAviso = useCallback(() => setAvisoCerrado(true), [])
  const valor = useMemo(
    () => ({ estado, buscarAMano, actualizar, avisoVisible, cerrarAviso }),
    [estado, buscarAMano, actualizar, avisoVisible, cerrarAviso]
  )

  return (
    <Contexto.Provider value={valor}>
      {children}
      {fase && <VentanaActualizando fase={fase} />}
    </Contexto.Provider>
  )
}

/** Aviso de versión nueva, arriba del todo de cada pantalla. */
export function AvisoActualizacion() {
  const { estado, avisoVisible, actualizar, cerrarAviso } = useActualizacion()
  if (!avisoVisible || !estado?.nueva) return null
  return (
    <div className="banner info aviso-actualizacion" role="status">
      <IconoSubir />
      <div className="texto">
        <strong>Hay una versión nueva del programa ({estado.nueva}).</strong> Se instala sola en un momento y no se
        pierde nada.
      </div>
      <button className="boton grande primario" onClick={actualizar}>
        Actualizar ahora
      </button>
      <button className="boton" onClick={cerrarAviso}>
        <IconoCerrar /> Más tarde
      </button>
    </div>
  )
}
