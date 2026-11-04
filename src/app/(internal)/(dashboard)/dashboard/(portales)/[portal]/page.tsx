import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { getEndpointForRequest } from "@/lib/portal/queries"

// El contenido lo renderiza PortalWorkspace en el layout (iframes persistentes).
export default async function Page({ params }: { params: Promise<{ portal: string }> }) {
  const { portal } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")
  if (!(await getEndpointForRequest(user.id, portal))) redirect("/dashboard")

  return null
}
