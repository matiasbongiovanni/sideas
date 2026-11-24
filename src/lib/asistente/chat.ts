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

/** Mensajes de una persona: los que vinieron por su email (web) o por su teléfono (WhatsApp). */
export async function getMensajesDePersona(persona: ChatPersona, limite = 500): Promise<ChatMensaje[]> {
  const filtros: string[] = []
  const email = normalizarEmail(persona.email)
  if (email) filtros.push(`email.eq.${email}`)
  if (persona.telefono_norm) filtros.push(`telefono_norm.eq.${persona.telefono_norm}`)
  if (filtros.length === 0) return []

  const supabase = await createAdminClient()
  const { data, error } = await supabase
    .from("ap_chat_mensajes")
    .select("id, canal, rol, contenido, creado_en")
    .or(filtros.join(","))
    .order("creado_en", { ascending: true })
    .limit(limite)
  if (error) throw error
  return (data ?? []) as ChatMensaje[]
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
