// Iconos sencillos dibujados a mano (SVG), sin dependencias.

import type { ReactNode } from 'react'

function Icono({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const IconoFactura = () => (
  <Icono>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
    <path d="M9 13h6M9 17h6M9 9h2" />
  </Icono>
)

export const IconoPresupuesto = () => (
  <Icono>
    <rect x="8" y="2" width="8" height="4" rx="1" />
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    <path d="M9 12h6M9 16h4" />
  </Icono>
)

export const IconoClientes = () => (
  <Icono>
    <circle cx="9" cy="8" r="4" />
    <path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1" />
    <path d="M16 3.5a4 4 0 0 1 0 7.5" />
    <path d="M19 14.5a6 6 0 0 1 3 5.5v1" />
  </Icono>
)

export const IconoEmpresa = () => (
  <Icono>
    <rect x="4" y="3" width="16" height="18" rx="2" />
    <path d="M9 21v-4h6v4" />
    <path d="M8 7h2M14 7h2M8 11h2M14 11h2" />
  </Icono>
)

export const IconoProductos = () => (
  <Icono>
    <path d="M21 8l-9-5-9 5 9 5 9-5z" />
    <path d="M3 8v8l9 5 9-5V8" />
    <path d="M12 13v8" />
  </Icono>
)

export const IconoMas = () => (
  <Icono>
    <path d="M12 5v14M5 12h14" />
  </Icono>
)

export const IconoVolver = () => (
  <Icono>
    <path d="M19 12H5M12 19l-7-7 7-7" />
  </Icono>
)

export const IconoGuardar = () => (
  <Icono>
    <path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
    <path d="M7 3v5h8" />
    <path d="M7 21v-7h10v7" />
  </Icono>
)

export const IconoPdf = () => (
  <Icono>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
    <path d="M12 11v6M9 14l3 3 3-3" />
  </Icono>
)

export const IconoImprimir = () => (
  <Icono>
    <path d="M6 9V3h12v6" />
    <rect x="3" y="9" width="18" height="8" rx="2" />
    <path d="M6 14h12v7H6z" />
  </Icono>
)

export const IconoOjo = () => (
  <Icono>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </Icono>
)

export const IconoPapelera = () => (
  <Icono>
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6M14 11v6" />
  </Icono>
)

export const IconoCopiar = () => (
  <Icono>
    <rect x="9" y="9" width="12" height="12" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </Icono>
)

export const IconoBuscar = () => (
  <Icono>
    <circle cx="11" cy="11" r="7" />
    <path d="M21 21l-4.3-4.3" />
  </Icono>
)

export const IconoCheck = () => (
  <Icono>
    <path d="M20 6L9 17l-5-5" />
  </Icono>
)

export const IconoAviso = () => (
  <Icono>
    <path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
    <path d="M12 9v4M12 17h.01" />
  </Icono>
)

export const IconoInfo = () => (
  <Icono>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4M12 8h.01" />
  </Icono>
)

export const IconoCarpeta = () => (
  <Icono>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </Icono>
)

export const IconoBillete = () => (
  <Icono>
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M6 12h.01M18 12h.01" />
  </Icono>
)

export const IconoFlecha = () => (
  <Icono>
    <path d="M5 12h14M12 5l7 7-7 7" />
  </Icono>
)

export const IconoRectificar = () => (
  <Icono>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </Icono>
)

export const IconoTabla = () => (
  <Icono>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M3 9h18M3 15h18M9 3v18" />
  </Icono>
)

export const IconoEscudo = () => (
  <Icono>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </Icono>
)

export const IconoSubir = () => (
  <Icono>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="M17 8l-5-5-5 5" />
    <path d="M12 3v12" />
  </Icono>
)

export const IconoCerrar = () => (
  <Icono>
    <path d="M18 6L6 18M6 6l12 12" />
  </Icono>
)

export const IconoLapiz = () => (
  <Icono>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
  </Icono>
)

export const IconoEmitir = () => (
  <Icono>
    <circle cx="12" cy="12" r="10" />
    <path d="M8 12l3 3 5-6" />
  </Icono>
)

export const IconoCobrado = () => (
  <Icono>
    <circle cx="12" cy="12" r="9" />
    <path d="M15 9.5a3.5 3.5 0 1 0 0 5" />
    <path d="M7.5 11h5M7.5 13h5" />
  </Icono>
)
