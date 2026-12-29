// El portal solo deja ver un tablero y las consultas que ese tablero define.
import test from "node:test"
import assert from "node:assert/strict"
import { rutaPermitida, sanearConsulta } from "@/lib/portal/grafana"

const UID = "mi-tablero"
const ok = (m: string, r: string) => rutaPermitida(m, r.split("/"), UID)

test("rutas del tablero permitidas", () => {
  assert.ok(ok("GET", `d/${UID}/nombre`))
  assert.ok(ok("GET", "public/build/app.js"))
  assert.ok(ok("POST", "api/ds/query"))
  assert.ok(ok("GET", `api/dashboards/uid/${UID}`))
})

test("todo lo demás queda bloqueado", () => {
  for (const r of [
    "d/otro/x", "api/dashboards/uid/otro", "api/datasources", "api/datasources/uid/a/resources/spreadsheets",
    "api/datasources/proxy/uid/a", "api/user", "api/admin/settings", "logout", "explore", "profile",
    "metrics", "public/../api/user", "public//x",
  ]) assert.equal(ok("GET", r), false, r)
  assert.equal(rutaPermitida("GET", ["public", "..%2Fapi"], UID), false)
  assert.equal(rutaPermitida("GET", ["public", "a/../../api"], UID), false)
  for (const m of ["PUT", "DELETE", "PATCH"]) assert.equal(ok(m, `d/${UID}`), false)
  assert.equal(ok("POST", "api/user/password"), false)
})

const permitidas = new Set([JSON.stringify(["HOJA", "A!A1:B2"])])
const consulta = (extra: object = {}) => ({
  refId: "A", datasource: { type: "grafana-googlesheets-datasource", uid: "x" },
  spreadsheet: "HOJA", range: "A!A1:B2", ...extra,
})
const sanear = (...q: object[]) => sanearConsulta(JSON.stringify({ queries: q, from: "1", to: "2" }), permitidas)

test("acepta la consulta del tablero y descarta campos desconocidos", () => {
  const salida = sanear(consulta({ rawSql: "x" }))
  assert.ok(salida)
  assert.equal(salida!.includes("rawSql"), false)
})

test("rechaza otra hoja, otro rango, otro conector o mezclas", () => {
  assert.equal(sanear(consulta({ spreadsheet: "OTRA" })), null)
  assert.equal(sanear(consulta({ range: "Z!A:Z" })), null)
  assert.equal(sanear(consulta({ range: undefined })), null)
  assert.equal(sanear(consulta({ datasource: { type: "__expr__" } })), null)
  assert.equal(sanear(consulta(), consulta({ spreadsheet: "OTRA" })), null)
  assert.equal(sanearConsulta("no-json", permitidas), null)
  assert.equal(sanearConsulta('{"queries":[]}', permitidas), null)
})
