"use client"

import { usePathname } from "next/navigation"
import { PortalFrame } from "@/components/dashboard/PortalFrame"
import type { PortalEndpoint } from "@/lib/portal/queries"

export const FRAME_SRC: Record<PortalEndpoint["type"], string> = {
  zabbix: "/portal/zabbix/zabbix.php?action=dashboard.view&kiosk=1",
  inventario: "/portal/inventario/",
}

const OPEN_HREF: Record<PortalEndpoint["type"], string> = {
  zabbix: "/portal/zabbix/zabbix.php?action=dashboard.view",
  inventario: "/portal/inventario/",
}

// Todos los portales se montan al entrar al dashboard; el activo se ve y el resto
// queda tapado (hidden) pero ya cargado, así el cambio de pestaña es instantáneo.
export function PortalWorkspace({ endpoints }: { endpoints: PortalEndpoint[] }) {
  const pathname = usePathname()

  return (
    <main className="flex-1 flex flex-col h-full overflow-hidden">
      {endpoints.map((ep) => {
        const activo = pathname === `/dashboard/${ep.type}` || pathname.startsWith(`/dashboard/${ep.type}/`)
        return (
          <div
            key={ep.id}
            aria-hidden={!activo}
            className={activo ? "flex-1 flex flex-col overflow-hidden" : "invisible absolute h-0 w-0 overflow-hidden pointer-events-none"}
          >
            <header className="h-20 flex items-center justify-between px-8 bg-white border-b border-slate-200/60 shadow-sm z-10 shrink-0">
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-slate-800">{ep.label}</h1>
                {ep.type === "zabbix" && (
                  <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" title="Monitoreo activo" />
                )}
              </div>
              <a
                href={OPEN_HREF[ep.type]}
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
              <PortalFrame src={FRAME_SRC[ep.type]} title={ep.label} />
            </div>
          </div>
        )
      })}
    </main>
  )
}
