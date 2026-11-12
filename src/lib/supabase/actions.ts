"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { headers } from "next/headers"
import { rateLimit, getClientIp } from "@/lib/rate-limit"
import { createClient } from "@/lib/supabase/server"
import { isAdminEmail } from "@/lib/admin"
import { isAsistenteEmail } from "@/lib/asistente/allowlist"
import { getPortalContext } from "@/lib/portal/queries"

const PORTAL_EMAIL_DOMAIN = process.env.PORTAL_EMAIL_DOMAIN || "portal.sideasconsultores.com.ar"

function resolvePortalEmail(input: string): string {
    const trimmed = input.trim().toLowerCase()
    if (trimmed.includes("@")) return trimmed
    return `${trimmed}@${PORTAL_EMAIL_DOMAIN}`
}

const MSG_DEMASIADOS = "Demasiados intentos. Esperá unos minutos antes de volver a probar."
const LIMITE_POR_IP = 10
const LIMITE_POR_CUENTA = 5
const VENTANA_MS = 10 * 60 * 1000

function texto(v: FormDataEntryValue | null, max: number): string | null {
    return typeof v === "string" && v.length > 0 && v.length <= max ? v : null
}

// Límite de intentos de login por IP y por cuenta (en memoria, por instancia).
// Devuelve true si hay que frenar el intento.
async function loginBloqueado(cuenta: string): Promise<boolean> {
    const h = await headers()
    const ip = getClientIp({ headers: h } as unknown as Request)
    const porIp = rateLimit(`login:ip:${ip}`, LIMITE_POR_IP, VENTANA_MS)
    const porCuenta = rateLimit(`login:acct:${cuenta.toLowerCase()}`, LIMITE_POR_CUENTA, VENTANA_MS)
    return !porIp.allowed || !porCuenta.allowed
}

export type LoginState = { error: string | null; preload?: ("zabbix" | "inventario")[] }

export async function login(prevState: LoginState, formData: FormData): Promise<LoginState> {
    const supabase = await createClient()

    // Acepta tanto campo "username" (portal) como "email" (compat legacy)
    const rawInput = texto(formData.get("username") || formData.get("email"), 254)
    const password = texto(formData.get("password"), 256)
    if (!rawInput || !password) {
        return { error: "Credenciales incorrectas. Verificá tu usuario y contraseña." }
    }
    const email = resolvePortalEmail(rawInput)
    if (await loginBloqueado(email)) return { error: MSG_DEMASIADOS }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
        return { error: "Credenciales incorrectas. Verificá tu usuario y contraseña." }
    }

    revalidatePath("/", "layout")

    // Devuelve los portales del usuario para que el login los precargue ocultos
    // (con la sesión ya creada) antes de entrar al dashboard.
    const ctx = data.user ? await getPortalContext(data.user.id) : null
    if (!ctx || ctx.endpoints.length === 0) redirect("/dashboard")
    // Staff ve todos los clientes: no se precargan (serían decenas de iframes).
    if (ctx.profile.role === "staff") redirect("/dashboard")
    return { error: null, preload: ctx.endpoints.map((e) => e.type) }
}

export async function logout() {
    const supabase = await createClient()
    await supabase.auth.signOut()
    revalidatePath("/", "layout")
    redirect("/login")
}

export async function adminLogin(prevState: { error: string | null }, formData: FormData) {
    const supabase = await createClient()

    const emailIn = texto(formData.get("email"), 254)
    const passIn = texto(formData.get("password"), 256)
    if (!emailIn || !passIn) {
        return { error: "Credenciales incorrectas. Verificá tu email y contraseña." }
    }
    if (await loginBloqueado(emailIn)) return { error: MSG_DEMASIADOS }

    const { data, error } = await supabase.auth.signInWithPassword({
        email: emailIn.trim().toLowerCase(),
        password: passIn,
    })

    if (error) {
        return { error: "Credenciales incorrectas. Verificá tu email y contraseña." }
    }

    if (!isAdminEmail(data.user.email)) {
        await supabase.auth.signOut()
        return { error: "No tenés permisos para acceder al panel privado de SIDEAS." }
    }

    revalidatePath("/", "layout")
    redirect("/admin")
}

export async function adminLogout() {
    const supabase = await createClient()
    await supabase.auth.signOut()
    revalidatePath("/", "layout")
    redirect("/admin/login")
}

export async function asistenteLogin(prevState: { error: string | null }, formData: FormData) {
    const supabase = await createClient()

    const emailIn = texto(formData.get("email"), 254)
    const passIn = texto(formData.get("password"), 256)
    if (!emailIn || !passIn) {
        return { error: "Credenciales incorrectas. Verificá tu email y contraseña." }
    }
    if (await loginBloqueado(emailIn)) return { error: MSG_DEMASIADOS }

    const { data, error } = await supabase.auth.signInWithPassword({
        email: emailIn.trim().toLowerCase(),
        password: passIn,
    })

    if (error) {
        return { error: "Credenciales incorrectas. Verificá tu email y contraseña." }
    }

    if (!isAsistenteEmail(data.user.email)) {
        await supabase.auth.signOut()
        return { error: "No tenés permisos para acceder al asistente personal." }
    }

    revalidatePath("/", "layout")
    redirect("/asistente")
}

export async function asistenteLogout() {
    const supabase = await createClient()
    await supabase.auth.signOut()
    revalidatePath("/", "layout")
    redirect("/asistente/login")
}

export async function getUser() {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    return user
}
