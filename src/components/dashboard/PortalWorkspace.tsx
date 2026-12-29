"use client"

import { useCallback, useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { PortalFrame } from "@/components/dashboard/PortalFrame"
import { portalKey } from "@/lib/portal/keys"
import type { PortalEndpoint } from "@/lib/portal/queries"

// Ruta dentro del portal según el tipo. Staff: la clave es `<type>--<slug>`.
function rutaInicial(ep: PortalEndpoint, embebido: boolean): string {
  if (ep.type === "zabbix") return `zabbix.php?action=dashboard.view${embebido ? "&kiosk=1" : ""}`
  // Tablero: la ruta del tablero de Grafana, en modo kiosco (sin menú ni perfil)
  if (ep.type === "tablero") return `${new URL(ep.base_url).pathname.slice(1)}?kiosk`
  return ""
}

export function frameSrc(ep: PortalEndpoint): string {
  return `/portal/${portalKey(ep)}/${rutaInicial(ep, true)}`
}

// Cuántos portales cargan a la vez en la precarga de staff (evita saturar el navegador y los upstream).
const PRELOAD_CONCURRENCY = 4
// Tope de espera del overlay de precarga: pasado esto se muestra todo igual y sigue cargando de fondo.
const OVERLAY_MAX_MS = 25_000
const OVERLAY_FLAG = "sideas_portales_precargados"

// Todos los portales se montan al entrar al dashboard y quedan cargados (el activo se ve, el resto
// tapado), así el cambio de pestaña es instantáneo.
// Con `lazy` (staff, muchos clientes) se precargan TODOS en cola (PRELOAD_CONCURRENCY a la vez, el
// activo primero) detrás de un overlay con progreso que se retira cuando terminan.
export function PortalWorkspace({ endpoints, lazy = false }: { endpoints: PortalEndpoint[]; lazy?: boolean }) {
  const pathname = usePathname()
  const [montados, setMontados] = useState<Set<string>>(new Set())
  const [listos, setListos] = useState<Set<string>>(new Set())
  const [overlayCerrado, setOverlayCerrado] = useState(() => {
    try {
      return typeof window !== "undefined" && sessionStorage.getItem(OVERLAY_FLAG) === "1"
    } catch {
      return false
    }
  })

  const esActivo = (e: PortalEndpoint) =>
    pathname === `/dashboard/${portalKey(e)}` || pathname.startsWith(`/dashboard/${portalKey(e)}/`)

  // Ajuste de estado durante el render (patrón recomendado por React, sin effect):
  // el portal activo se monta siempre; el resto entra a la cola según los lugares libres.
  if (lazy) {
    const next = new Set(montados)
    const activo = endpoints.find(esActivo)
    if (activo) next.add(activo.id)
    let enCarga = [...next].filter((id) => !listos.has(id)).length
    for (const ep of endpoints) {
      if (enCarga >= PRELOAD_CONCURRENCY) break
      if (next.has(ep.id)) continue
      next.add(ep.id)
      enCarga++
    }
    if (next.size !== montados.size) setMontados(next)
  }

  const marcarListo = useCallback((id: string) => {
    setListos((prev) => (prev.has(id) ? prev : new Set(prev).add(id)))
  }, [])

  const total = endpoints.length
  const terminado = listos.size >= total
  const mostrarOverlay = lazy && !overlayCerrado && !terminado

  const cerrarOverlay = useCallback(() => {
    setOverlayCerrado(true)
    try {
      sessionStorage.setItem(OVERLAY_FLAG, "1")
    } catch {}
  }, [])

  // Overlay con tope de tiempo
  useEffect(() => {
    if (!lazy || overlayCerrado) return
    const t = setTimeout(cerrarOverlay, OVERLAY_MAX_MS)
    return () => clearTimeout(t)
  }, [lazy, overlayCerrado, cerrarOverlay])

  // Al terminar la precarga se recuerda para no volver a mostrar el overlay en recargas de la sesión
  useEffect(() => {
    if (!lazy || !terminado) return
    try {
      sessionStorage.setItem(OVERLAY_FLAG, "1")
    } catch {}
  }, [lazy, terminado])

  return (
    <main className="relative flex-1 flex flex-col h-full overflow-hidden">
      {mostrarOverlay && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-white/95 backdrop-blur-sm">
          <div className="h-12 w-12 rounded-full border-4 border-slate-200 border-t-[#4398FF] animate-spin" />
          <div className="text-center">
            <p className="text-lg font-semibold text-slate-800">Preparando tus portales</p>
            <p className="mt-1 text-sm text-slate-500">
              {listos.size} de {total} listos
            </p>
          </div>
          <div className="h-1.5 w-64 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-[#4398FF] transition-all duration-500"
              style={{ width: `${total ? Math.round((listos.size / total) * 100) : 100}%` }}
            />
          </div>
          <button
            onClick={cerrarOverlay}
            className="text-xs font-medium text-slate-400 underline-offset-2 hover:text-slate-600 hover:underline"
          >
            Entrar ahora
          </button>
        </div>
      )}
      {endpoints.map((ep) => {
        const key = portalKey(ep)
        const activo = pathname === `/dashboard/${key}` || pathname.startsWith(`/dashboard/${key}/`)
        if (lazy && !montados.has(ep.id) && !activo) return null
        return (
          <div
            key={ep.id}
            aria-hidden={!activo}
            className={activo ? "flex-1 flex flex-col overflow-hidden" : "invisible absolute h-0 w-0 overflow-hidden pointer-events-none"}
          >
            <header className="h-20 flex items-center justify-between px-8 bg-white border-b border-slate-200/60 shadow-sm z-10 shrink-0">
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-slate-800">
                  {ep.client_name ? `${ep.client_name} · ${ep.label}` : ep.label}
                </h1>
                {ep.type === "zabbix" && (
                  <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" title="Monitoreo activo" />
                )}
              </div>
              <a
                href={`/portal/${key}/${rutaInicial(ep, false)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
              >
                Abrir portal
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            </header>
            <div className="flex-1 p-6 overflow-hidden">
              <PortalFrame
                src={frameSrc(ep)}
                title={ep.client_name ? `${ep.client_name} · ${ep.label}` : ep.label}
                // Grafana tarda más en su primera carga
                timeoutMs={ep.type === "tablero" ? 90_000 : undefined}
                onSettled={() => marcarListo(ep.id)}
              />
            </div>
          </div>
        )
      })}
    </main>
  )
}
