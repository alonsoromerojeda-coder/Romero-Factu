// Estado general del programa: datos, pantalla actual, avisos y preguntas.

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import type { DatosApp } from '@shared/api'
import type { Resultado, TipoDocumento } from '@shared/tipos'

export type Seccion = 'facturas' | 'presupuestos' | 'clientes' | 'datos' | 'productos'

export interface Pantalla {
  seccion: Seccion
  /** Documento abierto en el editor (si no hay, se ve la lista). */
  documento?: { id?: string; tipoNuevo?: TipoDocumento; clienteId?: string }
  /** Cambia en cada navegación para que el editor empiece de cero. */
  clave?: number
}

export interface BotonDialogo {
  texto: string
  valor: string
  estilo?: 'primario' | 'peligro' | 'exito'
}

export interface Dialogo {
  titulo: string
  mensaje: ReactNode
  botones: BotonDialogo[]
  tipo?: 'error' | 'aviso' | 'info' | 'exito'
}

interface ContextoApp {
  datos: DatosApp
  setDatos(datos: DatosApp): void
  pantalla: Pantalla
  /** Cambia de pantalla. Si hay cambios sin guardar, pregunta antes. */
  ir(pantalla: Pantalla): Promise<boolean>
  marcarCambios(hay: boolean): void
  /** Llama al proceso principal; si hay error lo enseña y devuelve undefined. */
  llamar<T>(promesa: Promise<Resultado<T>>): Promise<T | undefined>
  preguntar(dialogo: Dialogo): Promise<string | null>
  confirmar(titulo: string, mensaje: ReactNode, si: string, no?: string, peligro?: boolean): Promise<boolean>
  avisar(titulo: string, mensaje: ReactNode, tipo?: Dialogo['tipo']): Promise<void>
  notificar(texto: string): void
}

const Contexto = createContext<ContextoApp | null>(null)

export function useApp(): ContextoApp {
  const valor = useContext(Contexto)
  if (!valor) throw new Error('useApp fuera del proveedor')
  return valor
}

interface DialogoAbierto extends Dialogo {
  responder(valor: string | null): void
}

export function ProveedorApp({
  datosIniciales,
  children,
  renderDialogo,
  renderNotificacion
}: {
  datosIniciales: DatosApp
  children: ReactNode
  renderDialogo(dialogo: DialogoAbierto | null): ReactNode
  renderNotificacion(texto: string | null): ReactNode
}) {
  const [datos, setDatos] = useState(datosIniciales)
  const [pantalla, setPantalla] = useState<Pantalla>({ seccion: 'presupuestos', clave: 0 })
  const [dialogos, setDialogos] = useState<DialogoAbierto[]>([])
  const [notificacion, setNotificacion] = useState<string | null>(null)
  const cambios = useRef(false)
  const temporizador = useRef<number | undefined>(undefined)
  const contador = useRef(0)

  const preguntar = useCallback((dialogo: Dialogo) => {
    return new Promise<string | null>((resolve) => {
      const abierto: DialogoAbierto = {
        ...dialogo,
        responder: (valor) => {
          setDialogos((lista) => lista.filter((d) => d !== abierto))
          resolve(valor)
        }
      }
      setDialogos((lista) => [...lista, abierto])
    })
  }, [])

  const confirmar = useCallback(
    async (titulo: string, mensaje: ReactNode, si: string, no = 'No, volver', peligro = false) => {
      const respuesta = await preguntar({
        titulo,
        mensaje,
        tipo: peligro ? 'aviso' : 'info',
        botones: [
          { texto: no, valor: 'no' },
          { texto: si, valor: 'si', estilo: peligro ? 'peligro' : 'primario' }
        ]
      })
      return respuesta === 'si'
    },
    [preguntar]
  )

  const avisar = useCallback(
    async (titulo: string, mensaje: ReactNode, tipo: Dialogo['tipo'] = 'info') => {
      await preguntar({ titulo, mensaje, tipo, botones: [{ texto: 'Entendido', valor: 'ok', estilo: 'primario' }] })
    },
    [preguntar]
  )

  const llamar = useCallback(
    async <T,>(promesa: Promise<Resultado<T>>): Promise<T | undefined> => {
      let resultado: Resultado<T>
      try {
        resultado = await promesa
      } catch (error) {
        resultado = { ok: false, error: (error as Error).message }
      }
      if (resultado.ok) return resultado.datos
      await avisar('No se ha podido hacer', resultado.error, 'error')
      return undefined
    },
    [avisar]
  )

  const marcarCambios = useCallback((hay: boolean) => {
    if (cambios.current === hay) return
    cambios.current = hay
    window.api.cambiosSinGuardar(hay)
  }, [])

  const ir = useCallback(
    async (destino: Pantalla) => {
      if (cambios.current) {
        const salir = await confirmar(
          'Hay cambios sin guardar',
          'Si sale ahora, se perderán los cambios que no ha guardado.',
          'Salir sin guardar',
          'Volver y seguir',
          true
        )
        if (!salir) return false
        marcarCambios(false)
      }
      contador.current += 1
      setPantalla({ ...destino, clave: contador.current })
      return true
    },
    [confirmar, marcarCambios]
  )

  const notificar = useCallback((texto: string) => {
    setNotificacion(texto)
    window.clearTimeout(temporizador.current)
    temporizador.current = window.setTimeout(() => setNotificacion(null), 3500)
  }, [])

  const valor = useMemo<ContextoApp>(
    () => ({ datos, setDatos, pantalla, ir, marcarCambios, llamar, preguntar, confirmar, avisar, notificar }),
    [datos, pantalla, ir, marcarCambios, llamar, preguntar, confirmar, avisar, notificar]
  )

  return (
    <Contexto.Provider value={valor}>
      {children}
      {renderDialogo(dialogos[dialogos.length - 1] ?? null)}
      {renderNotificacion(notificacion)}
    </Contexto.Provider>
  )
}

export type { DialogoAbierto }
