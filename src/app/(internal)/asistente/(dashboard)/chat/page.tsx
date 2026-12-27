import Link from "next/link"
import { Trash2 } from "lucide-react"
import { requireAsistenteSession } from "@/lib/asistente/auth"
import { getChatPersonas, getChatPersona, getMensajesDePersona } from "@/lib/asistente/chat"
import { crearChatPersona, eliminarChatPersona } from "@/lib/asistente/actions"

export const dynamic = "force-dynamic"

const input =
  "mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#4398FF]"

export default async function ChatPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams
  const personas = await getChatPersonas()
  const session = await requireAsistenteSession()
  const miEmail = session?.user.email?.toLowerCase() ?? ""
  const persona = p
    ? await getChatPersona(p)
    : (personas.find((x) => x.email.toLowerCase() === miEmail) ?? personas[0] ?? null)
  const mensajes = persona ? await getMensajesDePersona(persona) : []

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Chat</h2>
        <p className="text-sm text-slate-500">
          Cargá a una persona con su email y teléfono para ver su conversación con el bot. Web se cruza por email;
          WhatsApp, por teléfono.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          <form action={crearChatPersona} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-slate-400">Agregar persona</h3>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Nombre</span>
              <input name="nombre" required className={input} />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Email</span>
              <input name="email" type="email" required className={input} />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Teléfono</span>
              <input name="telefono" placeholder="+54 9 351 555 1234" className={input} />
            </label>
            <button
              type="submit"
              className="w-full rounded-xl border border-[#4398FF]/30 bg-[#4398FF]/10 px-4 py-2 text-xs font-bold text-[#0B3C78] transition-colors hover:bg-[#4398FF]/20"
            >
              Guardar
            </button>
          </form>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {personas.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">Todavía no cargaste a nadie.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {personas.map((x) => (
                  <li key={x.id}>
                    <Link
                      href={`/asistente/chat?p=${x.id}`}
                      className={`block px-5 py-3 transition-colors hover:bg-slate-50 ${persona?.id === x.id ? "bg-[#4398FF]/10" : ""}`}
                    >
                      <p className="text-sm font-medium text-slate-900">{x.nombre}</p>
                      <p className="text-xs text-slate-500">{x.email}</p>
                      <p className="text-xs text-slate-400">{x.telefono ?? "sin teléfono"}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {!persona ? (
            <p className="text-sm text-slate-500">Elegí una persona para ver su conversación.</p>
          ) : (
            <>
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">{persona.nombre}</h3>
                  <p className="text-xs text-slate-500">
                    {persona.email} · {persona.telefono ?? "sin teléfono"}
                  </p>
                </div>
                <form action={eliminarChatPersona.bind(null, persona.id)}>
                  <button
                    type="submit"
                    title="Quita a la persona de la lista (no borra los mensajes)"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Quitar
                  </button>
                </form>
              </div>

              {mensajes.length === 0 ? (
                <p className="text-sm text-slate-500">Todavía no hay mensajes de esta persona.</p>
              ) : (
                <div className="space-y-3">
                  {mensajes.map((m, i) => {
                    const dia = new Date(m.creado_en).toLocaleDateString("es-AR")
                    const nuevoDia = i === 0 || dia !== new Date(mensajes[i - 1].creado_en).toLocaleDateString("es-AR")
                    const esBot = m.rol === "bot"
                    return (
                      <div key={m.id}>
                        {nuevoDia && (
                          <p className="my-3 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-slate-300">
                            {dia}
                          </p>
                        )}
                        <div className={`flex ${esBot ? "justify-start" : "justify-end"}`}>
                          <div
                            className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${
                              esBot ? "bg-slate-100 text-slate-800" : "bg-[#0B3C78] text-white"
                            }`}
                          >
                            {m.contenido}
                            <p className={`mt-1 text-[10px] ${esBot ? "text-slate-400" : "text-white/60"}`}>
                              {new Date(m.creado_en).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })} ·{" "}
                              {m.canal === "whatsapp" ? "WhatsApp" : "Web"}
                            </p>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
