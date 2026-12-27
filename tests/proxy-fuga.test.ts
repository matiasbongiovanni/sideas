// Regresión: el proxy del portal no debe reenviar la sesión de SIDEAS al destino.
// Correr: npm run test:proxy
import test from "node:test"
import assert from "node:assert/strict"
import http from "node:http"
import type { AddressInfo } from "node:net"
import { proxyRequest } from "@/lib/portal/proxy"

async function enviarAlEco(tipo: "zabbix" | "inventario", cookie: string, cookieServidor: string | null) {
  const srv = http.createServer((q, r) => {
    r.setHeader("content-type", "application/json")
    r.end(JSON.stringify(q.headers))
  })
  await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok))
  const { port } = srv.address() as AddressInfo
  try {
    const res = await proxyRequest({
      endpoint: { id: "x", client_id: "x", type: tipo, label: "x", base_url: `http://127.0.0.1:${port}`, auth_mode: "shared", enabled: true, sort: 0 },
      upstreamPath: "/",
      request: new Request("https://example.test/portal/x/", {
        headers: { cookie, authorization: "Bearer FALSO", "x-vercel-oidc-token": "FALSO", "x-requested-with": "XMLHttpRequest" },
      }),
      cookie: cookieServidor,
      userId: "u",
      cred: null,
    })
    return (await res.json()) as Record<string, string>
  } finally {
    srv.close()
  }
}

const SIDEAS = "sb-x-auth-token=SECRETO; sb-x-auth-token.1=SECRETO2; __vercel_jwt=SECRETO3"

for (const [tipo, propia] of [["zabbix", "zbx_session=z"], ["inventario", "PHPSESSID=p; VERS=1"]] as const) {
  test(`${tipo}: solo salen las cookies del destino`, async () => {
    const h = await enviarAlEco(tipo, `${SIDEAS}; ${propia}`, null)
    assert.equal(h.cookie, propia)
    assert.equal(h.authorization, undefined)
    assert.equal(h["x-vercel-oidc-token"], undefined)
    assert.equal(h["x-requested-with"], "XMLHttpRequest")
  })

  test(`${tipo}: sin sesión en el navegador se usa la del servidor`, async () => {
    const h = await enviarAlEco(tipo, SIDEAS, propia)
    assert.equal(h.cookie, propia)
  })
}
