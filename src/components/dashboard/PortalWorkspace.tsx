"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { PortalFrame } from "@/components/dashboard/PortalFrame"
import { portalKey } from "@/lib/portal/keys"
import type { PortalEndpoint } from "@/lib/portal/queries"

export const FRAME_SRC: Record<PortalEndpoint["type"], string> = {
  zabbix: "/portal/zabbix/zabbix.php?action=dashboard.view&kiosk=1",
  inventario: "/portal/inventario/",
}

const OPEN_PATH: Record<PortalEndpoint["type"], string> = {
  zabbix: "zabbix.php?action=dashboard.view",
  inventario: "",
}

// Staff: la clave es `<type>--<slug>`, así que el src se arma con la clave.
export function frameSrc(ep: PortalEndpoint): string {
  const sufijo = ep.type === "zabbix" ? "zabbix.php?action=dashboard.view&kiosk=1" : ""
  return `/portal/${portalKey(ep)}/${sufijo}`
}

// Se monta primero solo el portal activo, así el servicio aparece sin competir con otros.
// Cuando termina de cargar, los demás portales del usuario se montan de a uno en segundo plano
// (quedan tapados pero ya cargados, el cambio de pestaña es instantáneo).
// Con `lazy` (staff, muchos clientes) cada portal se monta recién al visitarlo y después queda cargado.
export function PortalWorkspace({ endpoints, lazy = false }: { endpoints: PortalEndpoint[]; lazy?: boolean }) {
  const pathname = usePathname()
  const [visitados, setVisitados] = useState<Set<string>>(new Set())

  // Ajuste de estado durante el render (patrón recomendado por React, sin effect)
  const actual = endpoints.find((e) => pathname === `/dashboard/${portalKey(e)}` || pathname.startsWith(`/dashboard/${portalKey(e)}/`))
  if (actual && !visitados.has(actual.id)) setVisitados(new Set(visitados).add(actual.id))

  const [activoListo, setActivoListo] = useState(false)
  useEffect(() => {
    if (lazy || !activoListo) return
    const timers = endpoints.map((ep, i) =>
      setTimeout(() => setVisitados((v) => (v.has(ep.id) ? v : new Set(v).add(ep.id))), 800 * (i + 1))
    )
    return () => timers.forEach(clearTimeout)
  }, [lazy, activoListo, endpoints])

  return (
    <main className="flex-1 flex flex-col h-full overflow-hidden">
      {endpoints.map((ep) => {
        const key = portalKey(ep)
        const activo = pathname === `/dashboard/${key}` || pathname.startsWith(`/dashboard/${key}/`)
        if (!visitados.has(ep.id) && !activo) return null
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
                href={`/portal/${key}/${OPEN_PATH[ep.type]}`}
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
                onReady={activo ? () => setActivoListo(true) : undefined}
              />
            </div>
          </div>
        )
      })}
    </main>
  )
}
