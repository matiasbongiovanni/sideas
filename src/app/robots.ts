import type { MetadataRoute } from "next"
import { METADATA_BASE_URL } from "@/lib/constants"

// Zona privada: nunca debe rastrearse ni citarse
const PRIVATE_PATHS = [
  "/login",
  "/dashboard",
  "/admin",
  "/portal",
  "/asistente",
  "/api",
  "/2fa",
  "/recuperar-contraseña",
]

// Bots de búsqueda / respuesta de IA: permitidos a propósito (GEO/AEO).
// Para bloquear el ENTRENAMIENTO sin perder citas, mover GPTBot / Google-Extended / CCBot a disallow "/".
const AI_BOTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "Bingbot",
]

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS },
      { userAgent: AI_BOTS, allow: "/", disallow: PRIVATE_PATHS },
    ],
    sitemap: `${METADATA_BASE_URL}/sitemap.xml`,
    host: METADATA_BASE_URL,
  }
}
