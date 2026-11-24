import { NextRequest, NextResponse } from "next/server"
import { requireN8nApiKey } from "@/lib/asistente/auth"
import { firmar } from "@/lib/asistente/google"

/** Para la Secretaria: link de conexión de Google de 30 min para un usuario. */
export async function POST(req: NextRequest) {
  if (!requireN8nApiKey(req)) return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const email = String(body.email ?? "").trim().toLowerCase()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "email inválido" }, { status: 400 })
  const base = process.env.ASISTENTE_PUBLIC_URL || "https://sideasconsultores.com.ar"
  return NextResponse.json({ url: `${base}/api/asistente/google/connect?t=${firmar({ email, k: "link" }, 1800)}` })
}
