import { createAdminClient } from "@/lib/supabase/server"
import { decryptSecret } from "@/lib/portal/crypto"
import { isStaffRole } from "@/lib/portal/keys"
export { portalKey, isStaffRole } from "@/lib/portal/keys"

export type PortalEndpoint = {
  id: string
  client_id: string
  type: "inventario" | "zabbix" | "tablero"
  label: string
  base_url: string
  auth_mode: "per_user" | "shared" | "none"
  enabled: boolean
  sort: number
  // Solo en la vista staff: clave de ruta única (`<type>--<slug>`) y cliente dueño.
  portal_key?: string
  client_name?: string
}

export type PortalProfile = {
  user_id: string
  client_id: string
  username: string
  full_name: string
  role: string
}

export type PortalClient = {
  id: string
  name: string
  slug: string
}

export type PortalContext = {
  profile: PortalProfile
  client: PortalClient
  endpoints: PortalEndpoint[]
}

export type PortalCredential = {
  username: string
  password: string
}

// Caché en memoria por proceso: el proxy resuelve endpoint + credencial en CADA
// request (HTML, JS, CSS, imágenes) y eso eran 4-5 consultas a Supabase por asset.
const TTL_MS = 60_000
const memo = new Map<string, { exp: number; val: unknown }>()

async function memoizar<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = memo.get(key)
  if (hit && hit.exp > Date.now()) return hit.val as T
  const val = await fn()
  if (val !== null && val !== undefined) memo.set(key, { exp: Date.now() + TTL_MS, val })
  return val
}

export async function getPortalContext(userId: string): Promise<PortalContext | null> {
  const supabase = await createAdminClient()

  const { data: profile } = await supabase
    .from("portal_profiles")
    .select("*")
    .eq("user_id", userId)
    .single()

  if (!profile) return null

  const { data: client } = await supabase
    .from("portal_clients")
    .select("*")
    .eq("id", profile.client_id)
    .single()

  if (!client) return null

  if (isStaffRole(profile.role)) {
    return {
      profile: profile as PortalProfile,
      client: client as PortalClient,
      endpoints: await getAllClientEndpoints(),
    }
  }

  const { data: endpoints } = await supabase
    .from("portal_endpoints")
    .select("*")
    .eq("client_id", profile.client_id)
    .eq("enabled", true)
    .order("sort")

  return {
    profile: profile as PortalProfile,
    client: client as PortalClient,
    endpoints: (endpoints ?? []) as PortalEndpoint[],
  }
}

// Vista staff: todos los portales habilitados de todos los clientes (los clientes
// sin portales habilitados no aparecen). Orden: cliente por nombre, luego sort.
function getAllClientEndpoints(): Promise<PortalEndpoint[]> {
  return memoizar("all-endpoints", cargarAllClientEndpoints)
}

async function cargarAllClientEndpoints(): Promise<PortalEndpoint[]> {
  const supabase = await createAdminClient()
  const { data } = await supabase
    .from("portal_endpoints")
    .select("*, portal_clients(name, slug)")
    .eq("enabled", true)

  type Row = PortalEndpoint & { portal_clients: { name: string; slug: string } | null }
  return ((data ?? []) as Row[])
    .filter((r) => r.portal_clients)
    .map(({ portal_clients, ...ep }) => ({
      ...ep,
      portal_key: `${ep.type}--${portal_clients!.slug}`,
      client_name: portal_clients!.name,
    }))
    .sort((a, b) => a.client_name!.localeCompare(b.client_name!) || a.sort - b.sort)
}

export function getEndpointForRequest(
  userId: string,
  key: string
): Promise<PortalEndpoint | null> {
  return memoizar(`ep:${userId}:${key}`, () => cargarEndpointForRequest(userId, key))
}

async function cargarEndpointForRequest(
  userId: string,
  key: string
): Promise<PortalEndpoint | null> {
  const supabase = await createAdminClient()

  // Verificar que el usuario tiene un profile
  const { data: profile } = await supabase
    .from("portal_profiles")
    .select("client_id, role")
    .eq("user_id", userId)
    .single()

  if (!profile) return null

  if (isStaffRole(profile.role)) {
    const all = await getAllClientEndpoints()
    return all.find((e) => e.portal_key === key) ?? null
  }

  const type = key

  const { data: endpoint } = await supabase
    .from("portal_endpoints")
    .select("*")
    .eq("client_id", profile.client_id)
    .eq("type", type)
    .eq("enabled", true)
    .single()

  return (endpoint as PortalEndpoint) ?? null
}

export function getCredential(
  userId: string,
  endpoint: PortalEndpoint
): Promise<PortalCredential | null> {
  if (endpoint.auth_mode === "none") return Promise.resolve(null)
  return memoizar(`cred:${userId}:${endpoint.id}`, () => cargarCredential(userId, endpoint))
}

async function cargarCredential(
  userId: string,
  endpoint: PortalEndpoint
): Promise<PortalCredential | null> {

  const supabase = await createAdminClient()

  let query = supabase
    .from("portal_credentials")
    .select("username, password_enc")
    .eq("endpoint_id", endpoint.id)

  if (endpoint.auth_mode === "per_user") {
    query = query.eq("user_id", userId)
  } else {
    // shared — user_id IS NULL
    query = query.is("user_id", null)
  }

  let { data } = await query.maybeSingle()

  // Staff: no tiene credencial propia en los portales de otros clientes; usa la
  // primera disponible del endpoint (acceso de soporte a todo el parque).
  if (!data && endpoint.auth_mode === "per_user" && (await isStaff(userId))) {
    const res = await supabase
      .from("portal_credentials")
      .select("username, password_enc")
      .eq("endpoint_id", endpoint.id)
      .order("created_at")
      .limit(1)
    data = res.data?.[0] ?? null
  }
  if (!data) return null

  return {
    username: data.username,
    password: decryptSecret(data.password_enc),
  }
}

async function isStaff(userId: string): Promise<boolean> {
  const supabase = await createAdminClient()
  const { data } = await supabase
    .from("portal_profiles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle()
  return isStaffRole(data?.role)
}
