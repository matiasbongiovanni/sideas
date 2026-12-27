import { NextRequest, NextResponse } from "next/server"
import { requireAdminSession } from "@/lib/news.server"
import { isAdminEmail } from "@/lib/admin"
import {
  callPublishWebhook,
  finishPost,
  getSocialConfig,
  insertPost,
  statusFromResult,
} from "@/lib/social/publish.server"
import {
  IG_MAX_CAPTION,
  IG_MAX_IMAGES,
  LI_MAX_CAPTION,
  type SocialMediaType,
  type SocialPlatform,
} from "@/lib/social/types"

export const maxDuration = 120

const IG_EXT = /\.(jpe?g|png)(\?.*)?$/i

export async function POST(req: NextRequest) {
  const session = await requireAdminSession()
  if (!session || !isAdminEmail(session.user.email)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 })
  }

  let body: { caption?: unknown; platforms?: unknown; media_urls?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 })
  }

  const caption = typeof body.caption === "string" ? body.caption.trim() : ""
  const platforms = (Array.isArray(body.platforms) ? body.platforms : []).filter(
    (p): p is SocialPlatform => p === "instagram" || p === "linkedin"
  )
  const mediaUrls = (Array.isArray(body.media_urls) ? body.media_urls : []).filter(
    (u): u is string => typeof u === "string" && /^https:\/\//.test(u)
  )

  const errors: string[] = []
  if (!caption) errors.push("Escribí el texto del post.")
  if (platforms.length === 0) errors.push("Elegí al menos una red.")

  const cfg = getSocialConfig()
  if (!cfg.webhookOk) errors.push("Falta configurar el webhook de n8n en el servidor.")
  if (platforms.includes("instagram")) {
    if (!cfg.instagramOk) errors.push("Falta SOCIAL_IG_USER_ID en el servidor.")
    if (caption.length > IG_MAX_CAPTION) errors.push(`Instagram admite hasta ${IG_MAX_CAPTION} caracteres.`)
    if (mediaUrls.length === 0) errors.push("Instagram requiere al menos una imagen.")
    if (mediaUrls.length > IG_MAX_IMAGES) errors.push(`Instagram admite hasta ${IG_MAX_IMAGES} imágenes.`)
    if (mediaUrls.some((u) => !IG_EXT.test(u))) errors.push("Instagram solo acepta JPG o PNG (no WebP/GIF).")
  }
  if (platforms.includes("linkedin")) {
    if (!cfg.linkedinOk) errors.push("Falta SOCIAL_LINKEDIN_ORG_URN en el servidor.")
    if (caption.length > LI_MAX_CAPTION) errors.push(`LinkedIn admite hasta ${LI_MAX_CAPTION} caracteres.`)
  }
  if (errors.length) return NextResponse.json({ error: errors.join(" "), errors }, { status: 400 })

  const mediaType: SocialMediaType =
    mediaUrls.length === 0 ? "text" : mediaUrls.length === 1 ? "image" : "carousel"

  const postId = await insertPost({
    caption,
    platforms,
    media_type: mediaType,
    media_urls: mediaUrls,
    creado_por: session.user.email ?? null,
  })

  try {
    const result = await callPublishWebhook({
      post_id: postId ?? crypto.randomUUID(),
      platforms,
      caption,
      media_type: mediaType,
      media_urls: mediaUrls,
    })
    await finishPost(postId, { status: statusFromResult(result), resultado: result })
    return NextResponse.json({ ...result, saved_id: postId })
  } catch (e) {
    const message = e instanceof Error ? e.message : "Error desconocido"
    await finishPost(postId, { status: "error", error: message })
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
