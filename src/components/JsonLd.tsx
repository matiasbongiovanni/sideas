import { jsonLdString } from "@/lib/seo"

/** Inyecta uno o varios bloques JSON-LD (server component). */
export default function JsonLd({ data }: { data: unknown | unknown[] }) {
  const blocks = Array.isArray(data) ? data : [data]
  return (
    <>
      {blocks.map((b, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdString(b) }}
        />
      ))}
    </>
  )
}
