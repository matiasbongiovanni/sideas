import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { getPortalContext } from "@/lib/portal/queries"
import { PortalSidebar } from "@/components/dashboard/PortalSidebar"
import { PortalWorkspace } from "@/components/dashboard/PortalWorkspace"

export default async function PortalesLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const ctx = await getPortalContext(user.id)
  if (!ctx) redirect("/login")

  return (
    <div className="flex h-screen w-full bg-slate-50 overflow-hidden font-sans">
      <PortalSidebar profile={ctx.profile} client={ctx.client} endpoints={ctx.endpoints} />
      <PortalWorkspace endpoints={ctx.endpoints} lazy={ctx.profile.role === "staff"} />
      {children}
    </div>
  )
}
