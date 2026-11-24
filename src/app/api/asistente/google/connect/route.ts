import { NextRequest, NextResponse } from "next/server"
import { requireAsistenteSession } from "@/lib/asistente/auth"
import { firmar, nuevoNonce, urlAutorizacion, verificar } from "@/lib/asistente/google"

/** Inicia OAuth. Con `?t=<token firmado>` (link que manda la Secretaria) o con sesión del dashboard. */
export async function GET(req: NextRequest) {
  const t = new URL(req.url).searchParams.get("t")
  let email: string | null = null
  if (t) {
    email = verificar<{ email?: string; k?: string }>(t)?.email ?? null
  } else {
    email = (await requireAsistenteSession())?.user.email?.toLowerCase() ?? null
  }
  if (!email) return NextResponse.json({ error: "Link inválido o vencido" }, { status: 401 })

  const nonce = nuevoNonce()
  const state = firmar({ email, nonce, k: "state" }, 600)
  const res = NextResponse.redirect(urlAutorizacion(state, email.includes("@") ? email : undefined))
  res.cookies.set("ap_g_nonce", nonce, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/api/asistente/google" })
  return res
}
