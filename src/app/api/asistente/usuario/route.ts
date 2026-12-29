import { NextRequest, NextResponse } from "next/server"
import { after } from "next/server"
import { requireN8nApiKey } from "@/lib/asistente/auth"
import { emitirEvento } from "@/lib/asistente/webhooks"
import { createAdminClient } from "@/lib/supabase/server"

export const maxDuration = 30

export async function GET(req: NextRequest) {
  if (!requireN8nApiKey(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  }

  const supabase = await createAdminClient()
  const { data, error } = await supabase.from("ap_usuario").select("*").eq("id", "mati").single()

  if (error) {
    console.error("GET /api/asistente/usuario", error)
    return NextResponse.json({ error: "No se pudo leer el perfil" }, { status: 500 })
  }
  return NextResponse.json(data)
}

export async function PATCH(req: NextRequest) {
  if (!requireN8nApiKey(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  }

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 })
  }

  const payload: Record<string, unknown> = { actualizado_en: new Date().toISOString() }
  if (body.nombre) payload.nombre = String(body.nombre)
  if (body.zona_horaria) payload.zona_horaria = String(body.zona_horaria)

  const supabase = await createAdminClient()

  // Las preferencias se suman a las guardadas; una clave en null se borra.
  if (body.preferencias && typeof body.preferencias === "object" && !Array.isArray(body.preferencias)) {
    const { data: actual, error: errorLectura } = await supabase
      .from("ap_usuario")
      .select("preferencias")
      .eq("id", "mati")
      .single()
    if (errorLectura) {
      console.error("PATCH /api/asistente/usuario", errorLectura)
      return NextResponse.json({ error: "No se pudo leer el perfil" }, { status: 500 })
    }
    const mezcla = { ...((actual?.preferencias as Record<string, unknown>) ?? {}), ...body.preferencias }
    payload.preferencias = Object.fromEntries(Object.entries(mezcla).filter(([, v]) => v !== null))
  }
  const { data, error } = await supabase.from("ap_usuario").update(payload).eq("id", "mati").select().single()

  if (error) {
    console.error("PATCH /api/asistente/usuario", error)
    return NextResponse.json({ error: "No se pudo actualizar el perfil" }, { status: 500 })
  }
  after(() => emitirEvento("usuario.actualizado", data))
  return NextResponse.json(data)
}
