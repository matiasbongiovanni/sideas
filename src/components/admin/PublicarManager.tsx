"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, Plus, Send } from "lucide-react"
import ImageUploader from "@/components/admin/ImageUploader"
import {
  IG_MAX_CAPTION,
  IG_MAX_IMAGES,
  LI_MAX_CAPTION,
  type SocialPlatform,
  type SocialPostRow,
  type SocialPublishResult,
} from "@/lib/social/types"

interface Props {
  initialPosts: SocialPostRow[]
  config: { webhook: boolean; instagram: boolean; linkedin: boolean }
}

const PLATFORM_LABEL: Record<SocialPlatform, string> = { instagram: "Instagram", linkedin: "LinkedIn" }

const STATUS_STYLE: Record<string, string> = {
  publicado: "bg-emerald-50 text-emerald-700",
  parcial: "bg-amber-50 text-amber-700",
  error: "bg-red-50 text-red-700",
  publicando: "bg-slate-100 text-slate-600",
}

export default function PublicarManager({ initialPosts, config }: Props) {
  const router = useRouter()
  const [caption, setCaption] = useState("")
  const [platforms, setPlatforms] = useState<SocialPlatform[]>(["instagram", "linkedin"])
  const [images, setImages] = useState<string[]>([""])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<SocialPublishResult | null>(null)

  const media = images.filter(Boolean)
  const available: Record<SocialPlatform, boolean> = { instagram: config.instagram, linkedin: config.linkedin }

  const toggle = (p: SocialPlatform) =>
    setPlatforms((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]))

  const igSelected = platforms.includes("instagram")
  const liSelected = platforms.includes("linkedin")
  const limit = igSelected ? IG_MAX_CAPTION : LI_MAX_CAPTION
  const warnings: string[] = []
  if (igSelected && media.length === 0) warnings.push("Instagram requiere al menos una imagen (JPG o PNG).")
  if (igSelected && media.some((u) => !/\.(jpe?g|png)(\?.*)?$/i.test(u)))
    warnings.push("Instagram no acepta WebP ni GIF: subí JPG o PNG.")
  if (liSelected && media.length > 1) warnings.push("LinkedIn publicará solo la primera imagen.")
  if (caption.length > limit) warnings.push(`El texto supera el máximo (${limit}).`)

  const canSend =
    config.webhook && platforms.length > 0 && caption.trim().length > 0 && warnings.length === 0 && !sending

  async function publish() {
    setSending(true)
    setError(null)
    setResult(null)
    try {
      const res = await fetch("/api/admin/social/publish", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caption, platforms, media_urls: media }),
      })
      const json = (await res.json()) as SocialPublishResult & { error?: string }
      if (!res.ok) throw new Error(json.error ?? "No se pudo publicar")
      setResult(json)
      if (json.ok) {
        setCaption("")
        setImages([""])
      }
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido")
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-8">
      {(!config.webhook || !config.instagram || !config.linkedin) && (
        <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Configuración pendiente en el servidor</p>
            <ul className="mt-1 list-disc pl-5">
              {!config.webhook && <li>Webhook de n8n (N8N_SOCIAL_WEBHOOK_URL y N8N_SOCIAL_WEBHOOK_SECRET).</li>}
              {!config.instagram && <li>ID de Instagram Business (SOCIAL_IG_USER_ID).</li>}
              {!config.linkedin && <li>URN de la página de LinkedIn (SOCIAL_LINKEDIN_ORG_URN).</li>}
            </ul>
          </div>
        </div>
      )}

      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm lg:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Nueva publicación</h2>

        <div className="mt-5 flex flex-wrap gap-2">
          {(Object.keys(PLATFORM_LABEL) as SocialPlatform[]).map((p) => {
            const on = platforms.includes(p)
            return (
              <button
                key={p}
                type="button"
                disabled={!available[p]}
                onClick={() => toggle(p)}
                className={[
                  "rounded-full border px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  on ? "border-[#0B3C78] bg-[#0B3C78] text-white" : "border-slate-200 text-slate-600 hover:border-[#0B3C78]",
                ].join(" ")}
              >
                {PLATFORM_LABEL[p]}
              </button>
            )
          })}
        </div>

        <label className="mt-6 block text-sm font-medium text-slate-700" htmlFor="caption">
          Texto
        </label>
        <textarea
          id="caption"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          rows={7}
          className="mt-2 w-full rounded-2xl border border-slate-200 p-4 text-sm text-slate-900 outline-none focus:border-[#4398FF]"
          placeholder="Escribí el texto del post…"
        />
        <p className={`mt-1 text-right text-xs ${caption.length > limit ? "text-red-600" : "text-slate-400"}`}>
          {caption.length} / {limit}
        </p>

        <p className="mt-4 text-sm font-medium text-slate-700">
          Imágenes <span className="font-normal text-slate-400">(1 = post · 2 a {IG_MAX_IMAGES} = carrusel)</span>
        </p>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          {images.map((url, i) => (
            <ImageUploader
              key={i}
              value={url}
              onChange={(v) =>
                setImages((cur) => {
                  const next = cur.map((c, idx) => (idx === i ? v : c))
                  return next.length > 1 ? next.filter((x, idx) => x || idx === next.length - 1) : next
                })
              }
            />
          ))}
        </div>
        {images.length < IG_MAX_IMAGES && images[images.length - 1] && (
          <button
            type="button"
            onClick={() => setImages((cur) => [...cur, ""])}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[#0B3C78] hover:underline"
          >
            <Plus className="h-4 w-4" /> Agregar otra imagen
          </button>
        )}

        {warnings.length > 0 && (
          <ul className="mt-5 space-y-1 text-sm text-amber-700">
            {warnings.map((w) => (
              <li key={w}>• {w}</li>
            ))}
          </ul>
        )}
        {error && <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        {result && (
          <div className="mt-5 space-y-2 rounded-xl border border-slate-200 p-4 text-sm">
            {(Object.entries(result.resultados) as [SocialPlatform, NonNullable<SocialPublishResult["resultados"][SocialPlatform]>][]).map(
              ([p, r]) => (
                <div key={p} className="flex items-center gap-2">
                  {r.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <AlertTriangle className="h-4 w-4 text-red-600" />}
                  <span className="font-medium">{PLATFORM_LABEL[p]}</span>
                  {r.ok ? (
                    (r.permalink || r.url) && (
                      <a href={r.permalink || r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#0B3C78] hover:underline">
                        Ver publicación <ExternalLink className="h-3 w-3" />
                      </a>
                    )
                  ) : (
                    <span className="text-red-700">{r.error || "Falló"}</span>
                  )}
                </div>
              )
            )}
          </div>
        )}

        <button
          type="button"
          onClick={publish}
          disabled={!canSend}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#0B3C78] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1a5290] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {sending ? "Publicando… (puede tardar hasta 1 min)" : "Publicar ahora"}
        </button>
      </section>

      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm lg:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Historial</h2>
        {initialPosts.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Todavía no hay publicaciones registradas.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {initialPosts.map((p) => (
              <li key={p.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm text-slate-900">{p.caption}</p>
                  <p className="text-xs text-slate-400">
                    {new Date(p.creado_en).toLocaleString("es-AR")} · {p.platforms.map((x) => PLATFORM_LABEL[x]).join(" + ")} · {p.media_urls.length} img
                  </p>
                  {p.error && <p className="text-xs text-red-600">{p.error}</p>}
                </div>
                <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[p.status] ?? ""}`}>{p.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
