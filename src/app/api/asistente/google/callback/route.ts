import { NextRequest } from "next/server"
import { canjearCodigo, guardarCuenta, verificar } from "@/lib/asistente/google"

const pagina = (titulo: string, msg: string, ok: boolean) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title>
<body style="font-family:system-ui;max-width:420px;margin:15vh auto;padding:0 20px;text-align:center;color:#0f172a">
<div style="font-size:48px">${ok ? "✅" : "⚠️"}</div><h1 style="font-size:20px">${titulo}</h1><p style="color:#475569">${msg}</p></body>`,
    { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  )

export async function GET(req: NextRequest) {
  const q = new URL(req.url).searchParams
  if (q.get("error")) return pagina("No se conectó", "Cancelaste la autorización o Google la rechazó. Podés volver a pedir el link por WhatsApp.", false)
  const st = verificar<{ email?: string; nonce?: string }>(q.get("state"))
  const nonce = req.cookies.get("ap_g_nonce")?.value
  const code = q.get("code")
  if (!st?.email || !st.nonce || st.nonce !== nonce || !code) {
    return pagina("Link inválido", "El link venció o se abrió en otro navegador. Pedí uno nuevo a la Secretaria.", false)
  }
  try {
    const c = await canjearCodigo(code)
    if (!c.scope.includes("gmail.send")) return pagina("Falta el permiso", "No se otorgó el permiso para enviar correos. Volvé a intentar y dejá tildado ese permiso.", false)
    await guardarCuenta(st.email, c)
    const r = pagina("Gmail conectado", `Listo${c.googleEmail ? `: ${c.googleEmail}` : ""}. Ya podés pedirle a la Secretaria que envíe mails por vos, y tu calendario se sincroniza en el panel. Cerrá esta ventana y volvé a WhatsApp.`, true)
    r.headers.append("Set-Cookie", "ap_g_nonce=; Max-Age=0; Path=/api/asistente/google; Secure; HttpOnly; SameSite=Lax")
    return r
  } catch (e) {
    console.error("google callback", e)
    return pagina("Error al conectar", "No se pudo completar la conexión. Probá de nuevo en unos minutos.", false)
  }
}
