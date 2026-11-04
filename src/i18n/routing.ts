import { defineRouting } from "next-intl/routing"

export const routing = defineRouting({
  locales: ["en"],
  defaultLocale: "en",
  localePrefix: "always",
  pathnames: {
    "/": "/",
    "/quienes-somos": "/quienes-somos",
    "/servicios": "/servicios",
    "/recorrido": "/recorrido",
    "/proyectos": "/proyectos",
    "/proyectos/[slug]": "/proyectos/[slug]",
    "/equipo": "/equipo",
    "/noticias": "/noticias",
    "/noticias/[slug]": "/noticias/[slug]",
  },
})

export type AppLocale = (typeof routing.locales)[number]
