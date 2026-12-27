// Tablero de Grafana embebido en el portal.
// El navegador nunca habla con Grafana ni recibe cookies suyas: cada pedido sale del
// servidor con autenticación Basic (sin sesión). Solo se deja pasar lo necesario para
// ver UN tablero (el de `base_url`) y las consultas que ese tablero ya define.
import type { PortalCredential, PortalEndpoint } from "@/lib/portal/queries"
import { portalKey } from "@/lib/portal/keys"

type Consulta = Record<string, unknown>
type Tablero = { permitidas: Set<string> }

const TTL_MS = 60_000
const MAX_CUERPO = 64 * 1024
const MAX_CONSULTAS = 20
const memo = new Map<string, { exp: number; val: Tablero }>()

export function uidDeTablero(baseUrl: string): string | null {
  return new URL(baseUrl).pathname.match(/\/d\/([A-Za-z0-9_-]+)/)?.[1] ?? null
}

const claveConsulta = (q: Consulta) => JSON.stringify([q.spreadsheet ?? "", q.range ?? ""])

function responder(status: number, mensaje: string): Response {
  return Response.json({ message: mensaje }, { status, headers: { "cache-control": "no-store" } })
}

const basic = (c: PortalCredential) =>
  "Basic " + Buffer.from(`${c.username}:${c.password}`).toString("base64")

// Pares (hoja, rango) que el tablero consulta: es lo único que se puede pedir.
async function cargarTablero(origin: string, uid: string, cred: PortalCredential): Promise<Tablero | null> {
  const clave = `${origin}:${uid}:${cred.username}`
  const hit = memo.get(clave)
  if (hit && hit.exp > Date.now()) return hit.val

  const res = await fetch(`${origin}/api/dashboards/uid/${uid}`, {
    headers: { authorization: basic(cred), accept: "application/json" },
    redirect: "manual",
  })
  if (!res.ok) return null
  const { dashboard } = (await res.json()) as { dashboard?: { panels?: Panel[] } }

  const permitidas = new Set<string>()
  const recorrer = (paneles: Panel[] = []) => {
    for (const p of paneles) {
      for (const t of p.targets ?? []) if (typeof t.spreadsheet === "string") permitidas.add(claveConsulta(t))
      recorrer(p.panels)
    }
  }
  recorrer(dashboard?.panels)

  const val = { permitidas }
  memo.set(clave, { exp: Date.now() + TTL_MS, val })
  return val
}

type Panel = { targets?: Consulta[]; panels?: Panel[] }

const CAMPOS_CONSULTA = [
  "refId", "datasource", "datasourceId", "spreadsheet", "range",
  "cacheDurationSeconds", "useTimeFilter", "intervalMs", "maxDataPoints",
]

// Devuelve el cuerpo reconstruido solo con campos conocidos, o null si algo no está permitido.
export function sanearConsulta(crudo: string, permitidas: Set<string>): string | null {
  if (crudo.length > MAX_CUERPO) return null
  let cuerpo: { queries?: unknown; from?: unknown; to?: unknown }
  try {
    cuerpo = JSON.parse(crudo)
  } catch {
    return null
  }
  const consultas = cuerpo?.queries
  if (!Array.isArray(consultas) || consultas.length === 0 || consultas.length > MAX_CONSULTAS) return null

  const limpias: Consulta[] = []
  for (const q of consultas as Consulta[]) {
    if (!q || typeof q !== "object") return null
    const ds = q.datasource as { type?: unknown } | undefined
    if (ds?.type !== "grafana-googlesheets-datasource") return null
    if (typeof q.spreadsheet !== "string" || !permitidas.has(claveConsulta(q))) return null
    limpias.push(Object.fromEntries(CAMPOS_CONSULTA.filter((k) => k in q).map((k) => [k, q[k]])))
  }
  const texto = (v: unknown) => (typeof v === "string" ? v.slice(0, 40) : undefined)
  return JSON.stringify({ queries: limpias, from: texto(cuerpo.from), to: texto(cuerpo.to) })
}

// Pedidos que la interfaz hace y que no necesitamos: se contestan vacíos acá, sin
// tocar Grafana, para que no muestre avisos de error.
const RESPUESTAS_VACIAS: Record<string, unknown> = {
  "POST api/frontend-metrics": {},
  "GET api/annotations": [],
  "GET api/prometheus/grafana/api/v1/rules": { status: "success", data: { groups: [] } },
}

export function rutaPermitida(metodo: string, segmentos: string[], uid: string): boolean {
  // Sin saltos de directorio ni separadores escondidos
  if (segmentos.some((s) => s === "" || s === "." || s === ".." || /[\\/%?#]/.test(s))) return false
  const ruta = segmentos.join("/")
  if (metodo === "POST") return ruta === "api/ds/query"
  if (metodo !== "GET" && metodo !== "HEAD") return false
  if (segmentos[0] === "public") return segmentos.length > 1
  if (segmentos[0] === "d") return segmentos[1] === uid && segmentos.length <= 3
  if (ruta === `api/dashboards/uid/${uid}`) return true
  // API nueva de Grafana: solo descubrimiento, preferencias de vista y este tablero
  if (/^apis\/dashboard\.grafana\.app(\/v[0-9a-z]+)?$/.test(ruta)) return true
  if (/^apis\/preferences\.grafana\.app\/v[0-9a-z]+\/namespaces\/[\w-]+\/preferences\/merged$/.test(ruta)) return true
  const dto = ruta.match(/^apis\/dashboard\.grafana\.app\/v[0-9a-z]+\/namespaces\/[\w-]+\/dashboards\/([\w-]+)\/dto$/)
  return dto?.[1] === uid
}

function parchearHtml(html: string, prefijo: string): string {
  return html
    .replace(/<base href="[^"]*"\s*\/?>/, `<base href="${prefijo}/" />`)
    .replace(/"appSubUrl":"[^"]*"/g, `"appSubUrl":"${prefijo}"`)
    .replace(/"appUrl":"[^"]*"/g, `"appUrl":"${prefijo}/"`)
    .replace(/"liveEnabled":true/g, '"liveEnabled":false')
}

export async function grafanaRequest({
  endpoint,
  cred,
  segmentos,
  request,
}: {
  endpoint: PortalEndpoint
  cred: PortalCredential | null
  segmentos: string[]
  request: Request
}): Promise<Response> {
  const base = new URL(endpoint.base_url)
  const uid = uidDeTablero(endpoint.base_url)
  // La credencial solo viaja cifrada
  if (!uid || !cred || base.protocol !== "https:") return responder(502, "Tablero mal configurado")

  const metodo = request.method
  const ruta0 = segmentos.join("/")
  // Feature flags de la interfaz: sin flags remotos, quedan los valores por defecto
  const vacia = /^apis\/features\.grafana\.app\/.+\/ofrep\/v1\/evaluate\/flags$/.test(ruta0)
    ? { flags: [] }
    : RESPUESTAS_VACIAS[`${metodo} ${ruta0}`]
  if (vacia) return Response.json(vacia, { headers: { "cache-control": "no-store" } })
  if (!rutaPermitida(metodo, segmentos, uid)) return responder(403, "No disponible en el portal")

  let cuerpo: string | undefined
  try {
    if (metodo === "POST") {
      // Solo desde las propias páginas de SIDEAS
      const sitio = request.headers.get("sec-fetch-site")
      if (sitio && sitio !== "same-origin") return responder(403, "Origen no permitido")
      const tablero = await cargarTablero(base.origin, uid, cred)
      if (!tablero) return responder(502, "Tablero no disponible")
      const limpio = sanearConsulta(await request.text(), tablero.permitidas)
      if (!limpio) return responder(403, "Consulta no permitida")
      cuerpo = limpio
    }

    const headers: Record<string, string> = { authorization: basic(cred) }
    for (const h of ["accept", "accept-language", "user-agent", "if-none-match", "if-modified-since"]) {
      const v = request.headers.get(h)
      if (v) headers[h] = v
    }
    if (cuerpo) headers["content-type"] = "application/json"

    const query = metodo === "POST" ? "" : new URL(request.url).search
    const ruta = segmentos.map(encodeURIComponent).join("/")
    const res = await fetch(`${base.origin}/${ruta}${query}`, {
      method: metodo,
      headers,
      body: cuerpo,
      redirect: "manual",
    })
    if (res.status === 401 || (res.status >= 300 && res.status < 400 && res.status !== 304)) {
      return responder(502, "Tablero no disponible")
    }

    // Lista blanca: ningún Set-Cookie de Grafana llega al navegador
    const salida = new Headers()
    for (const h of ["content-type", "etag", "last-modified"]) {
      const v = res.headers.get(h)
      if (v) salida.set(h, v)
    }
    salida.set(
      "cache-control",
      segmentos[0] === "public" && res.ok ? "private, max-age=3600" : "no-store"
    )

    if (res.headers.get("content-type")?.includes("text/html")) {
      const html = parchearHtml(await res.text(), `/portal/${portalKey(endpoint)}`)
      salida.delete("etag")
      return new Response(html, { status: res.status, headers: salida })
    }
    return new Response(res.body, { status: res.status, headers: salida })
  } catch {
    return responder(502, "Tablero no disponible")
  }
}
