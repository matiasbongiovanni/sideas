// Qué puede salir del navegador hacia un sistema de destino (Zabbix, OCS).
// Lista blanca: el navegador manda también la sesión de SIDEAS (cookies `sb-*`) y la
// plataforma agrega headers propios (p. ej. `x-vercel-oidc-token`). Nada de eso debe salir.

const HEADERS_PERMITIDOS = new Set([
  "accept",
  "accept-language",
  "cache-control",
  "content-length",
  "content-type",
  "if-modified-since",
  "if-none-match",
  "origin",
  "pragma",
  "range",
  "referer",
  "user-agent",
  "x-requested-with",
])

// Cookies propias de cada sistema. Un tipo desconocido no recibe ninguna.
const COOKIES_PERMITIDAS: Record<string, RegExp> = {
  inventario: /^(PHPSESSID|VERS|LANG|.+_col)$/,
  zabbix: /^(zbx_.+|tab)$/,
}

export function filtrarCookies(header: string | null, tipo: string): string {
  const permitida = COOKIES_PERMITIDAS[tipo]
  if (!header || !permitida) return ""
  return header
    .split(";")
    .map((c) => c.trim())
    .filter((c) => c.includes("=") && permitida.test(c.slice(0, c.indexOf("="))))
    .join("; ")
}

export function headersHaciaDestino(entrantes: Headers, tipo: string): Record<string, string> {
  const salida: Record<string, string> = {}
  entrantes.forEach((valor, nombre) => {
    if (HEADERS_PERMITIDOS.has(nombre)) salida[nombre] = valor
  })
  const cookie = filtrarCookies(entrantes.get("cookie"), tipo)
  if (cookie) salida.cookie = cookie
  return salida
}
