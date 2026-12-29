import { createAdminClient } from "@/lib/supabase/server"
import type {
  SocialMediaType,
  SocialPlatform,
  SocialPostRow,
  SocialPublishResult,
  SocialStatus,
} from "./types"

export function getSocialConfig() {
  const url = process.env.N8N_SOCIAL_WEBHOOK_URL
  const secret = process.env.N8N_SOCIAL_WEBHOOK_SECRET
  const igUserId = process.env.SOCIAL_IG_USER_ID
  const liOrgUrn = process.env.SOCIAL_LINKEDIN_ORG_URN
  return {
    url,
    secret,
    igUserId,
    liOrgUrn,
    webhookOk: Boolean(url && secret),
    instagramOk: Boolean(igUserId),
    linkedinOk: Boolean(liOrgUrn),
  }
}

export async function callPublishWebhook(payload: {
  post_id: string
  platforms: SocialPlatform[]
  caption: string
  media_type: SocialMediaType
  media_urls: string[]
}): Promise<SocialPublishResult> {
  const cfg = getSocialConfig()
  if (!cfg.url || !cfg.secret) throw new Error("Webhook de n8n no configurado (N8N_SOCIAL_WEBHOOK_URL / N8N_SOCIAL_WEBHOOK_SECRET)")

  const res = await fetch(cfg.url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": cfg.secret },
    body: JSON.stringify({
      ...payload,
      ig_user_id: payload.platforms.includes("instagram") ? cfg.igUserId : undefined,
      linkedin_org_urn: payload.platforms.includes("linkedin") ? cfg.liOrgUrn : undefined,
    }),
    signal: AbortSignal.timeout(90_000),
    cache: "no-store",
  })

  const text = await res.text()
  let json: unknown = null
  try {
    json = JSON.parse(text)
  } catch {
    /* respuesta no JSON */
  }
  if (res.status === 401 || res.status === 403) throw new Error("n8n rechazó la clave del webhook")
  if (res.status === 404) throw new Error("El workflow de n8n no está activo (webhook 404)")
  if (res.status === 400 && json && typeof json === "object" && "errores" in json) {
    throw new Error(`Payload inválido: ${(json as { errores: string[] }).errores.join(", ")}`)
  }
  if (!res.ok || !json || typeof json !== "object" || !("resultados" in json)) {
    throw new Error(`Respuesta inesperada de n8n (HTTP ${res.status})`)
  }
  return json as SocialPublishResult
}

export function statusFromResult(r: SocialPublishResult): SocialStatus {
  if (r.ok) return "publicado"
  return r.parcial ? "parcial" : "error"
}

export async function insertPost(row: {
  caption: string
  platforms: SocialPlatform[]
  media_type: SocialMediaType
  media_urls: string[]
  creado_por: string | null
}): Promise<string | null> {
  try {
    const db = await createAdminClient()
    const { data, error } = await db.from("social_posts").insert(row).select("id").single()
    if (error) throw error
    return data.id as string
  } catch (e) {
    console.error("social_posts insert (¿falta correr social-posts-schema.sql?):", e)
    return null
  }
}

export async function finishPost(
  id: string | null,
  patch: { status: SocialStatus; resultado?: SocialPublishResult | null; error?: string | null }
) {
  if (!id) return
  try {
    const db = await createAdminClient()
    await db
      .from("social_posts")
      .update({ ...patch, actualizado_en: new Date().toISOString() })
      .eq("id", id)
  } catch (e) {
    console.error("social_posts update:", e)
  }
}

export async function listPosts(limit = 20): Promise<SocialPostRow[]> {
  try {
    const db = await createAdminClient()
    const { data, error } = await db
      .from("social_posts")
      .select("*")
      .order("creado_en", { ascending: false })
      .limit(limit)
    if (error) throw error
    return (data ?? []) as SocialPostRow[]
  } catch {
    return []
  }
}
