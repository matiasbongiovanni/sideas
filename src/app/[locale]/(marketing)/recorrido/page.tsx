import type { Metadata } from "next"
import { pageMetadata, breadcrumbJsonLd, localizedPath } from "@/lib/seo"
import JsonLd from "@/components/JsonLd"
import { getTranslations } from "next-intl/server"
import { useLocale } from "next-intl"
import Navbar from "@/features/marketing/components/Navbar"
import Timeline from "@/features/marketing/components/Timeline"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "Recorrido" })
  return pageMetadata({
    locale,
    path: "/recorrido",
    title: t("metaTitle"),
    description: t("metaDescription"),
    absoluteTitle: true,
  })
}

export default function RecorridoPage() {
  const locale = useLocale()
  return (
    <main className="min-h-screen flex flex-col font-sans bg-[#0F172A]">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Inicio", path: localizedPath(locale) },
          { name: "Nuestro recorrido", path: localizedPath(locale, "/recorrido") },
        ])}
      />
      <Navbar />
      <h1 className="sr-only">Nuestro recorrido: más de 30 años de SIDEAS Consultores</h1>
      <div className="pt-24">
        <Timeline />
      </div>
    </main>
  )
}
