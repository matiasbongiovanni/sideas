import { getEventos } from "@/lib/asistente/queries"
import { requireAsistenteSession } from "@/lib/asistente/auth"
import { emailsConectados, listarEventosGoogle, tieneCalendario } from "@/lib/asistente/google"

export const dynamic = "force-dynamic"

type Item = {
  id: string
  titulo: string
  descripcion: string | null
  ubicacion: string | null
  inicio: string
  fin: string
  todoElDia: boolean
  origen: string
}

function agruparPorDia(eventos: Item[]) {
  const grupos = new Map<string, Item[]>()
  for (const evento of eventos) {
    const clave = new Date(evento.inicio).toLocaleDateString("es-AR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "America/Argentina/Buenos_Aires",
    })
    const lista = grupos.get(clave) ?? []
    lista.push(evento)
    grupos.set(clave, lista)
  }
  return grupos
}

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" })

export default async function CalendarioPage() {
  const ahora = new Date()
  const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1)
  const finMes = new Date(ahora.getFullYear(), ahora.getMonth() + 2, 0, 23, 59, 59)
  const desde = inicioMes.toISOString()
  const hasta = finMes.toISOString()

  const session = await requireAsistenteSession()
  const miEmail = session?.user.email?.toLowerCase() ?? ""

  const locales = await getEventos(desde, hasta)
  const items: Item[] = locales.map((e) => ({ ...e, todoElDia: false, origen: "Secretaria" }))

  const errores: string[] = []
  let conectadas: Array<{ email: string; scope: string }> = []
  try {
    conectadas = await emailsConectados()
  } catch {
    errores.push("No se pudo leer las cuentas de Google conectadas.")
  }

  const resultados = await Promise.allSettled(conectadas.map((c) => listarEventosGoogle(c.email, desde, hasta)))
  resultados.forEach((r, i) => {
    if (r.status === "fulfilled") {
      for (const e of r.value) items.push({ ...e, origen: `Google · ${e.cuenta}` })
    } else {
      errores.push(`${conectadas[i].email}: ${r.reason instanceof Error ? r.reason.message : "error de sincronización"}`)
    }
  })

  items.sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime())
  const grupos = agruparPorDia(items)

  const mia = conectadas.find((c) => c.email === miEmail)
  const faltaConectar = !mia || !tieneCalendario(mia.scope)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Calendario</h2>
        <p className="text-sm text-slate-500">
          Eventos de la Secretaria + Google Calendar de cada usuario conectado — mes actual y próximo.
        </p>
      </div>

      {faltaConectar && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4398FF]/30 bg-[#4398FF]/10 p-4">
          <p className="text-sm text-[#0B3C78]">
            {mia ? "Tu Google está conectado sin permiso de calendario." : "Todavía no conectaste tu Google."} Conectalo para
            ver tus eventos acá.
          </p>
          <a
            href="/api/asistente/google/connect"
            className="rounded-xl border border-[#4398FF]/40 bg-white px-4 py-2 text-xs font-bold text-[#0B3C78] hover:bg-slate-50"
          >
            {mia ? "Reconectar Google" : "Conectar Google"}
          </a>
        </div>
      )}

      {errores.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {errores.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>
      )}

      {grupos.size === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No hay eventos programados en este rango.
        </div>
      ) : (
        <div className="space-y-6">
          {Array.from(grupos.entries()).map(([dia, eventosDelDia]) => (
            <div key={dia}>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-slate-400">{dia}</h3>
              <div className="space-y-2">
                {eventosDelDia.map((evento) => (
                  <div key={`${evento.origen}-${evento.id}`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{evento.titulo}</p>
                        {evento.descripcion && <p className="mt-1 line-clamp-2 text-sm text-slate-600">{evento.descripcion}</p>}
                        {evento.ubicacion && <p className="mt-1 text-xs text-slate-400">{evento.ubicacion}</p>}
                        <p className="mt-1 text-[11px] text-slate-400">{evento.origen}</p>
                      </div>
                      <p className="shrink-0 text-xs font-medium text-slate-500">
                        {evento.todoElDia ? "Todo el día" : `${hora(evento.inicio)} – ${hora(evento.fin)}`}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
