import type { Metadata } from "next"
import { redirect } from "next/navigation"
import PublicarManager from "@/components/admin/PublicarManager"
import { requireAdminSession } from "@/lib/news.server"
import { getSocialConfig, listPosts } from "@/lib/social/publish.server"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Publicar contenido",
  robots: { index: false, follow: false },
}

export default async function PublicarPage() {
  const session = await requireAdminSession()
  if (!session) redirect("/admin/login")

  const cfg = getSocialConfig()
  const posts = await listPosts(20)

  return (
    <PublicarManager
      initialPosts={posts}
      config={{ webhook: cfg.webhookOk, instagram: cfg.instagramOk, linkedin: cfg.linkedinOk }}
    />
  )
}
