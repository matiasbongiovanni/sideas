import { redirect } from "next/navigation"
import { after } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getEndpointForRequest, getCredential } from "@/lib/portal/queries"
import { getUpstreamCookie } from "@/lib/portal/proxy"

// El contenido lo renderiza PortalWorkspace en el layout (iframes persistentes).
export default async function Page({ params }: { params: Promise<{ portal: string }> }) {
  const { portal } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")
  const endpoint = await getEndpointForRequest(user.id, portal)
  if (!endpoint) redirect("/dashboard")

  // Calienta la sesión upstream del portal mientras el navegador descarga el HTML:
  // cuando el iframe pida el servicio, el login a Zabbix/OCS ya está hecho (o en curso).
  after(async () => {
    const cred = await getCredential(user.id, endpoint).catch(() => null)
    if (cred) await getUpstreamCookie(endpoint, user.id, cred).catch(() => null)
  })

  return null
}
