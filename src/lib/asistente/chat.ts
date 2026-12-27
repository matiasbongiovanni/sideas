import { createAdminClient } from "@/lib/supabase/server"

export type ChatPersona = {
  id: string
  nombre: string
  email: string
  telefono: string | null
  telefono_norm: string | null
  creado_en: string
}

export type ChatMensaje = {
  id: string
  canal: "web" | "whatsapp"
  rol: "usuario" | "bot"
  contenido: string
  creado_en: string
}

/** Últimos 10 dígitos: iguala "+54 9 351 555-1234" con "3515551234". */
export function normalizarTelefono(valor: string | null | undefined): string | null {
  const digitos = (valor ?? "").replace(/\D/g, "")
  if (digitos.length < 8) return null
  return digitos.slice(-10)
}

export function normalizarEmail(valor: string | null | undefined): string | null {
  const email = (valor ?? "").trim().toLowerCase()
  return email.includes("@") ? email : null
}

export async function getChatPersonas(): Promise<ChatPersona[]> {
  const supabase = await createAdminClient()
  const { data, error } = await supabase.from("ap_chat_personas").select("*").order("creado_en", { ascending: false })
  if (error) throw error
  return (data ?? []) as ChatPersona[]
}

export async function getChatPersona(id: string): Promise<ChatPersona | null> {
  const supabase = await createAdminClient()
  const { data } = await supabase.from("ap_chat_personas").select("*").eq("id", id).maybeSingle()
  return (data as ChatPersona | null) ?? null
}

type KapsoMsg = {
  id: string
  type?: string
  timestamp?: string
  text?: { body?: string }
  kapso?: { direction?: string; phone_number?: string; content?: string | null }
}

/** WhatsApp desde Kapso (fuente de verdad del canal). Lanza si no hay config o Kapso falla. */
async function getMensajesKapso(telefonoNorm: string, limite: number): Promise<ChatMensaje[]> {
  const key = process.env.KAPSO_API_KEY
  const pnid = process.env.KAPSO_PHONE_NUMBER_ID
  if (!key || !pnid) throw new Error("Kapso no configurado")
  const out: ChatMensaje[] = []
  let after = ""
  for (let pagina = 0; pagina < 5 && out.length < limite; pagina += 1) {
    const q = new URLSearchParams({ phone_number_id: pnid, conversation_phone_number: telefonoNorm, per_page: "100" })
    if (after) q.set("after", after)
    const r = await fetch(`https://api.kapso.ai/platform/v1/whatsapp/messages?${q}`, {
      headers: { "X-API-Key": key },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    })
    if (!r.ok) throw new Error(`Kapso ${r.status}`)
    const j = (await r.json()) as { data?: KapsoMsg[]; paging?: { cursors?: { after?: string | null }; next?: string | null } }
    for (const m of j.data ?? []) {
      const tel = normalizarTelefono(m.kapso?.phone_number)
      if (tel && tel !== telefonoNorm) continue
      const texto = m.text?.body ?? m.kapso?.content ?? (m.type ? `[${m.type}]` : "")
      if (!texto) continue
      out.push({
        id: m.id,
        canal: "whatsapp",
        rol: m.kapso?.direction === "outbound" ? "bot" : "usuario",
        contenido: texto,
        creado_en: new Date(Number(m.timestamp ?? 0) * 1000).toISOString(),
      })
    }
    after = j.paging?.next ? (j.paging.cursors?.after ?? "") : ""
    if (!after) break
  }
  return out
}

/** Mensajes de una persona: web (por su email, en base) + WhatsApp (de Kapso; si falla, lo guardado en base). */
export async function getMensajesDePersona(persona: ChatPersona, limite = 500): Promise<ChatMensaje[]> {
  const email = normalizarEmail(persona.email)
  const supabase = await createAdminClient()
  let query = supabase.from("ap_chat_mensajes").select("id, canal, rol, contenido, creado_en")
  const filtros: string[] = []
  if (email) filtros.push(`email.eq.${email}`)
  if (persona.telefono_norm) filtros.push(`telefono_norm.eq.${persona.telefono_norm}`)
  if (filtros.length === 0) return []
  query = query.or(filtros.join(","))
  const { data, error } = await query.order("creado_en", { ascending: true }).limit(limite)
  if (error) throw error
  let mensajes = (data ?? []) as ChatMensaje[]

  if (persona.telefono_norm) {
    try {
      const wa = await getMensajesKapso(persona.telefono_norm, limite)
      mensajes = [...mensajes.filter((m) => m.canal !== "whatsapp"), ...wa]
    } catch (e) {
      console.error("[asistente/chat] Kapso no disponible, uso lo guardado", e)
    }
  }
  return mensajes.sort((a, b) => a.creado_en.localeCompare(b.creado_en)).slice(-limite)
}

/** Guarda un mensaje. Nunca debe romper el chat: los errores se tragan. */
export async function registrarMensajeChat(input: {
  canal: "web" | "whatsapp"
  rol: "usuario" | "bot"
  contenido: string
  email?: string | null
  telefono?: string | null
  sessionId?: string | null
}) {
  try {
    const supabase = await createAdminClient()
    await supabase.from("ap_chat_mensajes").insert({
      canal: input.canal,
      rol: input.rol,
      contenido: input.contenido.slice(0, 8000),
      email: normalizarEmail(input.email),
      telefono_norm: normalizarTelefono(input.telefono),
      session_id: input.sessionId ?? null,
    })
  } catch (error) {
    console.error("[asistente/chat] no se pudo registrar el mensaje", error)
  }
}
