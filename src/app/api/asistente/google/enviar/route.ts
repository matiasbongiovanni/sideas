import { NextRequest, NextResponse, after } from "next/server"
import { requireN8nApiKey } from "@/lib/asistente/auth"
import { enviarGmail } from "@/lib/asistente/google"
import { emitirEvento } from "@/lib/asistente/webhooks"
import { createAdminClient } from "@/lib/supabase/server"

export const maxDuration = 30
const EMAIL = /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/

/** Envía un mail desde el Gmail conectado del usuario y deja constancia en ap_correos. */
export async function POST(req: NextRequest) {
  if (!requireN8nApiKey(req)) return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  const b = await req.json().catch(() => ({}))
  const email = String(b.email ?? "").trim().toLowerCase()
  const para = String(b.para ?? "").trim()
  const asunto = String(b.asunto ?? "").trim().slice(0, 200)
  const cuerpo = String(b.cuerpo ?? "").trim().slice(0, 20000)
  if (!EMAIL.test(email)) return NextResponse.json({ error: "email del usuario inválido" }, { status: 400 })
  if (!EMAIL.test(para)) return NextResponse.json({ error: "destinatario inválido (uno solo)" }, { status: 400 })
  if (!asunto || !cuerpo) return NextResponse.json({ error: "asunto y cuerpo son obligatorios" }, { status: 400 })

  const supabase = await createAdminClient()
  let estado: "enviado" | "fallido" = "enviado"
  let resultado: { id?: string; desde?: string } = {}
  let falla = ""
  try {
    resultado = await enviarGmail(email, para, asunto, cuerpo)
  } catch (e) {
    estado = "fallido"
    falla = e instanceof Error ? e.message : "error"
  }
  if (falla === "NO_CONECTADO") return NextResponse.json({ error: "NO_CONECTADO" }, { status: 409 })

  const { data: contacto } = await supabase.from("ap_contactos").select("id").eq("email", para.toLowerCase()).maybeSingle()
  const { data } = await supabase
    .from("ap_correos")
    .insert({ contacto_id: contacto?.id ?? null, destinatario_email: para, asunto, cuerpo, estado_envio: estado })
    .select()
    .single()
  if (data) after(() => emitirEvento("correo.registrado", data))
  if (estado === "fallido") return NextResponse.json({ error: `No se pudo enviar: ${falla}` }, { status: 502 })
  return NextResponse.json({ ok: true, desde: resultado.desde, id: resultado.id })
}
