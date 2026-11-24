import { NextRequest, NextResponse } from "next/server"
import { requireN8nApiKey } from "@/lib/asistente/auth"
import { getCuenta } from "@/lib/asistente/google"

export async function GET(req: NextRequest) {
  if (!requireN8nApiKey(req)) return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  const email = new URL(req.url).searchParams.get("email") ?? ""
  const c = email ? await getCuenta(email) : null
  return NextResponse.json({ conectado: !!c, google_email: c?.google_email ?? null })
}
