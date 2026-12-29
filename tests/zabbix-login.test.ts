// Regresión: Zabbix 7.4 manda zbx_session aunque rechace el login.
import test from "node:test"
import assert from "node:assert/strict"
import http from "node:http"
import type { AddressInfo } from "node:net"
import { loginZabbix } from "@/lib/portal/zabbix-auth"
import { proxyRequest } from "@/lib/portal/proxy"

const FORM = `<head></head><form action="index.php"><input id="password"><button name="enter" value="Acceder">`

async function conZabbixFalso(fn: (base: string, posts: () => number) => Promise<void>) {
  let posts = 0
  const srv = http.createServer((q, r) => {
    let body = ""
    q.on("data", (d) => (body += d))
    q.on("end", () => {
      if (q.method === "POST") {
        posts++
        const ok = body.includes("password=buena")
        r.writeHead(ok ? 302 : 200, { "set-cookie": `zbx_session=${ok ? "ok" : "anonima"}`, ...(ok ? { location: "zabbix.php" } : {}) })
        return r.end(ok ? "" : FORM)
      }
      const dentro = (q.headers.cookie ?? "").includes("zbx_session=ok")
      r.writeHead(200, { "content-type": "text/html" })
      r.end(dentro ? "<head></head>panel" : FORM)
    })
  })
  await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok))
  try {
    await fn(`http://127.0.0.1:${(srv.address() as AddressInfo).port}`, () => posts)
  } finally {
    srv.close()
  }
}

const pedir = (base: string, id: string, password: string) =>
  proxyRequest({
    endpoint: { id, client_id: "x", type: "zabbix", label: "x", base_url: base, auth_mode: "shared", enabled: true, sort: 0 },
    upstreamPath: "/index.php",
    request: new Request("https://example.test/portal/zabbix/index.php", { headers: { cookie: "zbx_session=vieja" } }),
    cookie: null,
    userId: "u",
    cred: { username: "u", password },
  })

test("login rechazado no se toma como válido", () =>
  conZabbixFalso(async (base) => {
    await assert.rejects(loginZabbix(base, "u", "mala"), { code: "invalid_credentials" })
    assert.match(await loginZabbix(base, "u", "buena"), /zbx_session=ok/)
  }))

test("sesión vencida en el navegador: vuelve a loguear", () =>
  conZabbixFalso(async (base) => {
    const res = await pedir(base, "a", "buena")
    assert.match(await res.text(), /panel/)
    assert.match(res.headers.get("set-cookie") ?? "", /zbx_session=ok/)
  }))

test("clave mala: un solo intento por minuto", () =>
  conZabbixFalso(async (base, posts) => {
    await pedir(base, "b", "mala")
    await pedir(base, "b", "mala")
    assert.equal(posts(), 1)
  }))
