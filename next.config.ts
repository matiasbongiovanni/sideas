import type { NextConfig } from "next"
import createNextIntlPlugin from "next-intl/plugin"

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts")

// Shared across all routes
const commonHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
]

// Marketing, admin, dashboard pages — cannot be embedded anywhere
const publicHeaders = [
  ...commonHeaders,
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // 'unsafe-eval' solo en dev (React Fast Refresh); producción no lo necesita
      process.env.NODE_ENV === "production"
        ? "script-src 'self' 'unsafe-inline'"
        : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https: blob:",
      "font-src 'self' data:",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
      // 'self' covers /portal/* iframes; Maps for the contact section embed
      "frame-src 'self' https://www.google.com",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
]

// Portal proxy routes — must be embeddable in same-origin iframes (dashboard pages)
const portalHeaders = [
  ...commonHeaders,
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https:",
      "frame-ancestors 'self'",
      "object-src 'none'",
      "base-uri 'self'",
    ].join("; "),
  },
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  async headers() {
    return [
      // Portal routes first — more permissive (allows same-origin iframe embedding)
      {
        source: "/portal/(.*)",
        headers: portalHeaders,
      },
      // All other routes — strict (no embedding allowed)
      {
        source: "/((?!portal).*)",
        headers: publicHeaders,
      },
    ]
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  async redirects() {
    return [
      // /es nunca existió en producción con este routing: llevar enlaces externos a /en
      { source: "/es/:path*", destination: "/en/:path*", permanent: true },
      { source: "/quienes-somos", destination: "/en/quienes-somos", permanent: true },
      { source: "/servicios", destination: "/en/servicios", permanent: true },
      { source: "/proyectos", destination: "/en/proyectos", permanent: true },
      { source: "/proyectos/:slug", destination: "/en/proyectos/:slug", permanent: true },
      { source: "/equipo", destination: "/en/equipo", permanent: true },
      { source: "/noticias", destination: "/en/noticias", permanent: true },
      { source: "/noticias/:slug", destination: "/en/noticias/:slug", permanent: true },
    ]
  },
}

export default withNextIntl(nextConfig)
