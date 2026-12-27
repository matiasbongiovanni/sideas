import type { Metadata } from "next"
import { METADATA_BASE_URL, SOCIAL_LINKS } from "@/lib/constants"
import { getServicios } from "@/data/servicios"
import type { FAQItem } from "@/data/faq"

/**
 * Datos verificables del repo (footer, data/equipo, data/servicios).
 * NO agregar dirección, ratings ni redes que no estén publicadas en el sitio.
 */
export const ORG_ID = `${METADATA_BASE_URL}/#organization`
export const WEBSITE_ID = `${METADATA_BASE_URL}/#website`

export const SITE_NAME = "SIDEAS Consultores"
export const DEFAULT_LOCALE = "en" // locale técnico del routing; el contenido es español

/** Escapa `<` para que el JSON-LD no pueda cerrar el <script> (guía de Next.js). */
export function jsonLdString(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c")
}

export function absoluteUrl(path = "/") {
  return `${METADATA_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`
}

export function localizedPath(locale: string, path = "") {
  return `/${locale}${path === "/" ? "" : path}`
}

export const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": ["Organization", "ProfessionalService"],
  "@id": ORG_ID,
  name: SITE_NAME,
  alternateName: "SIDEAS",
  url: METADATA_BASE_URL,
  logo: absoluteUrl("/sideas_azul.png"),
  image: absoluteUrl("/og-image.png"),
  slogan: "Soluciones que transforman",
  foundingDate: "1997",
  description:
    "Empresa de servicios IT de Córdoba, Argentina: DataCenter, soporte técnico 24/7, telefonía VoIP, redes MikroTik y Cisco, monitoreo con Zabbix, Google Workspace e identidad digital.",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Córdoba",
    addressRegion: "Córdoba",
    addressCountry: "AR",
  },
  areaServed: [
    { "@type": "AdministrativeArea", name: "Córdoba, Argentina" },
    { "@type": "Country", name: "Argentina" },
  ],
  founder: { "@type": "Person", name: "Roberto Acevedo", jobTitle: "CEO & Fundador" },
  telephone: "+54 9 3513 88-0050",
  email: "hola.sideas.ia@gmail.com",
  contactPoint: [
    {
      "@type": "ContactPoint",
      contactType: "customer support",
      telephone: "+54 9 3513 88-0050",
      email: "hola.sideas.ia@gmail.com",
      areaServed: "AR",
      availableLanguage: "es",
    },
  ],
  knowsAbout: [
    "Infraestructura IT",
    "DataCenter",
    "Soporte técnico 24/7",
    "Telefonía IP / VoIP",
    "MikroTik",
    "Cisco",
    "Zabbix",
    "Google Workspace",
    "Ciberseguridad",
    "Backup y recuperación",
  ],
  sameAs: [SOCIAL_LINKS.linkedin, SOCIAL_LINKS.facebook, SOCIAL_LINKS.instagram],
}

export const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  url: METADATA_BASE_URL,
  name: SITE_NAME,
  inLanguage: "es-AR",
  publisher: { "@id": ORG_ID },
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absoluteUrl(it.path),
    })),
  }
}

export function faqJsonLd(items: FAQItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  }
}

/** Un Service por cada servicio real de src/data/servicios.ts. */
export function servicesJsonLd(locale: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Servicios IT de SIDEAS Consultores",
    itemListElement: getServicios(locale).map((s, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Service",
        "@id": `${absoluteUrl(localizedPath(locale, "/servicios"))}#${s.id}`,
        name: s.name,
        description: s.description,
        serviceType: s.name,
        provider: { "@id": ORG_ID },
        areaServed: { "@type": "Country", name: "Argentina" },
      },
    })),
  }
}

export function articleJsonLd(opts: {
  locale: string
  slug: string
  title: string
  description?: string | null
  image?: string | null
  author?: string | null
  publishedAt?: string | null
  updatedAt?: string | null
}) {
  const url = absoluteUrl(localizedPath(opts.locale, `/noticias/${opts.slug}`))
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    mainEntityOfPage: url,
    headline: opts.title.slice(0, 110),
    description: opts.description ?? undefined,
    image: opts.image ? [opts.image] : undefined,
    datePublished: opts.publishedAt ?? undefined,
    dateModified: opts.updatedAt ?? opts.publishedAt ?? undefined,
    inLanguage: "es-AR",
    author: opts.author
      ? { "@type": "Person", name: opts.author }
      : { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
  }
}

/**
 * Metadata de página con canonical + OG/Twitter coherentes.
 * `absoluteTitle`: el título ya trae el sufijo de marca (evita "X | SIDEAS | SIDEAS").
 */
export function pageMetadata(opts: {
  locale: string
  path: string
  title: string
  description?: string | null
  absoluteTitle?: boolean
  type?: "website" | "article"
  image?: string | null
  publishedTime?: string | null
  modifiedTime?: string | null
}): Metadata {
  const url = localizedPath(opts.locale, opts.path)
  const description = opts.description ?? undefined
  const title = opts.absoluteTitle ? { absolute: opts.title } : opts.title
  const fullTitle = opts.absoluteTitle ? opts.title : `${opts.title} | ${SITE_NAME}`
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      locale: "es_AR",
      type: opts.type ?? "website",
      images: [{ url: opts.image || "/og-image.png", width: 1200, height: 630 }],
      ...(opts.type === "article"
        ? {
            publishedTime: opts.publishedTime ?? undefined,
            modifiedTime: opts.modifiedTime ?? undefined,
          }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [opts.image || "/og-image.png"],
    },
  }
}
