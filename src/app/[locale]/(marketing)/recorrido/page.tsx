import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import Navbar from "@/features/marketing/components/Navbar"
import Timeline from "@/features/marketing/components/Timeline"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "Recorrido" })
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  }
}

export default function RecorridoPage() {
  return (
    <main className="min-h-screen flex flex-col font-sans bg-[#0F172A]">
      <Navbar />
      <div className="pt-24">
        <Timeline />
      </div>
    </main>
  )
}
