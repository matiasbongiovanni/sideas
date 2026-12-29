import { NextRequest, NextResponse } from "next/server"
import { requireN8nApiKey } from "@/lib/asistente/auth"
import { registrarMensajeChat } from "@/lib/asistente/chat"

export const maxDuration = 15

/**
 * Para n8n (canal WhatsApp): deja constancia de un mensaje del bot.
 * POST { telefono, respuesta?: texto del bot (se guarda como 2º mensaje), rol: "usuario" | "bot", contenido, canal?: "whatsapp" | "web", email?, session_id? }
 */
export async function POST(req: NextRequest) {
  if (!requireN8nApiKey(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  }

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 })
  }

  const rol = body.rol === "bot" ? "bot" : body.rol === "usuario" ? "usuario" : null
  const contenido = String(body.contenido ?? "").trim()
  const telefono = body.telefono ? String(body.telefono) : null
  const email = body.email ? String(body.email) : null
  if (!rol || !contenido || (!telefono && !email)) {
    return NextResponse.json({ error: "rol, contenido y telefono o email son obligatorios" }, { status: 400 })
  }

  await registrarMensajeChat({
    canal: body.canal === "web" ? "web" : "whatsapp",
    rol,
    contenido,
    telefono,
    email,
    sessionId: body.session_id ? String(body.session_id) : null,
  })
  const respuesta = String(body.respuesta ?? "").trim()
  if (respuesta) {
    await registrarMensajeChat({
      canal: body.canal === "web" ? "web" : "whatsapp",
      rol: "bot",
      contenido: respuesta,
      telefono,
      email,
      sessionId: body.session_id ? String(body.session_id) : null,
    })
  }
  return NextResponse.json({ ok: true })
}
