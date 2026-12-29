export type SocialPlatform = "instagram" | "linkedin"
export type SocialMediaType = "text" | "image" | "carousel"
export type SocialStatus = "publicando" | "publicado" | "parcial" | "error"

export interface SocialPlatformResult {
  ok: boolean
  id?: string
  urn?: string
  permalink?: string
  url?: string
  error?: string
}

export interface SocialPublishResult {
  ok: boolean
  parcial?: boolean
  post_id: string
  resultados: Partial<Record<SocialPlatform, SocialPlatformResult>>
}

export interface SocialPostRow {
  id: string
  caption: string
  platforms: SocialPlatform[]
  media_type: SocialMediaType
  media_urls: string[]
  status: SocialStatus
  resultado: SocialPublishResult | null
  error: string | null
  creado_por: string | null
  creado_en: string
}

export const IG_MAX_CAPTION = 2200
export const LI_MAX_CAPTION = 3000
export const IG_MAX_IMAGES = 10
