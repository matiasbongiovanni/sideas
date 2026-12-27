import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { createAdminClient } from "@/lib/supabase/server"
import { decryptSecret, encryptSecret } from "@/lib/portal/crypto"

const SITE = process.env.ASISTENTE_PUBLIC_URL || "https://sideasconsultores.com.ar"
export const GOOGLE_REDIRECT_URI = `${SITE}/api/asistente/google/callback`
const SCOPES = [
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/calendar.readonly",
  "openid",
  "email",
]

function cfg() {
  const id = process.env.GOOGLE_OAUTH_CLIENT_ID
  const secret = process.env.GOOGLE_OAUTH_CLIENT_SECRET
  if (!id || !secret) throw new Error("Faltan GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET")
  return { id, secret }
}

function firmaKey() {
  const k = process.env.ASISTENTE_WEBHOOK_SECRET || process.env.ASISTENTE_N8N_API_KEY
  if (!k) throw new Error("Falta ASISTENTE_WEBHOOK_SECRET")
  return k
}

const b64u = (b: Buffer | string) => Buffer.from(b).toString("base64url")

/** Token firmado: <payload b64url>.<hmac>. Sirve para el link de conexión y para el `state` de OAuth. */
export function firmar(payload: Record<string, unknown>, ttlSeg: number): string {
  const body = b64u(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeg }))
  const sig = createHmac("sha256", firmaKey()).update(body).digest("base64url")
  return `${body}.${sig}`
}

export function verificar<T extends Record<string, unknown>>(token: string | null | undefined): T | null {
  if (!token) return null
  const [body, sig] = token.split(".")
  if (!body || !sig) return null
  const esperado = createHmac("sha256", firmaKey()).update(body).digest("base64url")
  const a = Buffer.from(sig)
  const b = Buffer.from(esperado)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { exp: number }
    return p.exp > Date.now() / 1000 ? p : null
  } catch {
    return null
  }
}

export const nuevoNonce = () => randomBytes(16).toString("hex")

export function urlAutorizacion(state: string, loginHint?: string) {
  const { id } = cfg()
  const p = new URLSearchParams({
    client_id: id,
    redirect_uri: GOOGLE_REDIRECT_URI,
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  })
  if (loginHint) p.set("login_hint", loginHint)
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`
}

async function tokenEndpoint(params: Record<string, string>) {
  const { id, secret } = cfg()
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: secret, ...params }),
  })
  const j = (await r.json()) as Record<string, string>
  if (!r.ok) throw new Error(`Google token: ${j.error_description || j.error || r.status}`)
  return j
}

export async function canjearCodigo(code: string) {
  const j = await tokenEndpoint({ code, grant_type: "authorization_code", redirect_uri: GOOGLE_REDIRECT_URI })
  if (!j.refresh_token) throw new Error("Google no devolvió refresh_token (revocá el acceso y reintentá)")
  let googleEmail = ""
  try {
    googleEmail = JSON.parse(Buffer.from(j.id_token.split(".")[1], "base64url").toString("utf8")).email ?? ""
  } catch {
    /* sin email en el id_token */
  }
  return { refreshToken: j.refresh_token, scope: j.scope, googleEmail }
}

export async function guardarCuenta(email: string, c: { refreshToken: string; scope: string; googleEmail: string }) {
  const supabase = await createAdminClient()
  const { error } = await supabase.from("ap_google_cuentas").upsert({
    email: email.trim().toLowerCase(),
    google_email: c.googleEmail,
    refresh_token_enc: encryptSecret(c.refreshToken),
    scope: c.scope,
    actualizado_en: new Date().toISOString(),
  })
  if (error) throw error
}

export async function getCuenta(email: string) {
  const supabase = await createAdminClient()
  const { data } = await supabase
    .from("ap_google_cuentas")
    .select("google_email, refresh_token_enc, scope")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle()
  return data
}

export async function desconectar(email: string) {
  const supabase = await createAdminClient()
  await supabase.from("ap_google_cuentas").delete().eq("email", email.trim().toLowerCase())
}

const encabezado = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString("base64")}?=`)
const limpio = (s: string) => s.replace(/[\r\n]+/g, " ").trim()

export async function enviarGmail(email: string, para: string, asunto: string, cuerpo: string) {
  const cuenta = await getCuenta(email)
  if (!cuenta) throw new Error("NO_CONECTADO")
  const t = await tokenEndpoint({ grant_type: "refresh_token", refresh_token: decryptSecret(cuenta.refresh_token_enc) })
  const mime = [
    `From: ${limpio(cuenta.google_email)}`,
    `To: ${limpio(para)}`,
    `Subject: ${encabezado(limpio(asunto))}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(cuerpo, "utf8").toString("base64").replace(/(.{76})/g, "$1\r\n"),
  ].join("\r\n")
  const r = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${t.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: b64u(mime) }),
  })
  const j = (await r.json()) as { id?: string; error?: { message?: string } }
  if (!r.ok) throw new Error(j.error?.message || `Gmail ${r.status}`)
  return { id: j.id, desde: cuenta.google_email }
}

export type EventoGoogle = {
  id: string
  titulo: string
  descripcion: string | null
  inicio: string
  fin: string
  ubicacion: string | null
  todoElDia: boolean
  cuenta: string
}

export const tieneCalendario = (scope: string | null | undefined) => !!scope?.includes("calendar")

/** Eventos del calendario principal de la cuenta de Google conectada. [] si no hay cuenta o falta el permiso. */
export async function listarEventosGoogle(email: string, desde: string, hasta: string): Promise<EventoGoogle[]> {
  const cuenta = await getCuenta(email)
  if (!cuenta || !tieneCalendario(cuenta.scope)) return []
  const t = await tokenEndpoint({ grant_type: "refresh_token", refresh_token: decryptSecret(cuenta.refresh_token_enc) })
  const out: EventoGoogle[] = []
  let pageToken = ""
  for (let i = 0; i < 5; i += 1) {
    const q = new URLSearchParams({ timeMin: desde, timeMax: hasta, singleEvents: "true", orderBy: "startTime", maxResults: "250" })
    if (pageToken) q.set("pageToken", pageToken)
    const r = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${q}`, {
      headers: { Authorization: `Bearer ${t.access_token}` },
      cache: "no-store",
    })
    const j = (await r.json()) as {
      items?: Array<{
        id: string
        status?: string
        summary?: string
        description?: string
        location?: string
        start?: { dateTime?: string; date?: string }
        end?: { dateTime?: string; date?: string }
      }>
      nextPageToken?: string
      error?: { message?: string }
    }
    if (!r.ok) throw new Error(j.error?.message || `Calendar ${r.status}`)
    for (const e of j.items ?? []) {
      if (e.status === "cancelled") continue
      const inicio = e.start?.dateTime ?? (e.start?.date ? `${e.start.date}T00:00:00-03:00` : null)
      const fin = e.end?.dateTime ?? (e.end?.date ? `${e.end.date}T00:00:00-03:00` : inicio)
      if (!inicio || !fin) continue
      out.push({
        id: e.id,
        titulo: e.summary || "(sin título)",
        descripcion: e.description ?? null,
        inicio,
        fin,
        ubicacion: e.location ?? null,
        todoElDia: !e.start?.dateTime,
        cuenta: cuenta.google_email,
      })
    }
    if (!j.nextPageToken) break
    pageToken = j.nextPageToken
  }
  return out
}

export async function emailsConectados(): Promise<Array<{ email: string; scope: string }>> {
  const supabase = await createAdminClient()
  const { data } = await supabase.from("ap_google_cuentas").select("email, scope")
  return (data ?? []) as Array<{ email: string; scope: string }>
}
