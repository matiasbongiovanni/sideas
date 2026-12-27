import type { TeamMember } from "@/features/marketing/types"

const equipoEs: TeamMember[] = [
  {
    id: "roberto-acevedo",
    name: "Roberto Acevedo",
    role: "CEO & Fundador",
    photo: "/equipo/roberto-acevedo.png",
    linkedinUrl: "https://www.linkedin.com/in/betoacevedo/",
  },
  {
    id: "celia-lombardo",
    name: "Celia Lombardo",
    role: "Dirección de desarrollo",
    photo: "/equipo/celia-lombardo.png",
    linkedinUrl: "https://www.linkedin.com/in/celia-lombardo-049098251/",
  },
  {
    id: "ivan-calderon",
    name: "Ivan Calderon",
    role: "Dirección de infraestructura, seguridad y redes",
    photo: "/equipo/ivan-calderon.jpeg",
    linkedinUrl: "https://www.linkedin.com/in/iv%C3%A1n-calder%C3%B3n-b0886a13/",
  },
  {
    id: "andrea-garcia",
    name: "Andrea Garcia",
    role: "Dirección de administración y finanzas",
    photo: "/equipo/andrea-garcia.png",
    linkedinUrl: "https://www.linkedin.com/in/andrea-garcia-4877a7247/",
  },
  {
    id: "rodolfo-abba",
    name: "Rodolfo Abbá",
    role: "Dirección de soporte",
    photo: "/equipo/rodolfo-abba.png",
    linkedinUrl: "https://www.linkedin.com/in/rodolfo-gabriel-abb%C3%A1-26137265/",
  },
  {
    id: "walter-casari",
    name: "Walter Casari",
    role: "Departamento de infraestructura",
    photo: "/equipo/walter-casari.png",
  },
  {
    id: "gabriel-rios",
    name: "Gabriel Angel Rios",
    role: "Departamento de infraestructura",
    photo: "/equipo/gabrielrios.jpeg",
    linkedinUrl: "https://www.linkedin.com/in/gabriel-angel-rios-235636184/",
  },
  {
    id: "matias-bongiovanni",
    name: "Matias Bongiovanni",
    role: "Departamento de desarrollo e IA",
    photo: "/equipo/matias-bongiovanni.jpeg",
    linkedinUrl: "https://www.linkedin.com/in/matibongiovanni/",
  },
  {
    id: "lucia-parodi",
    name: "Luciana Parodi",
    role: "Departamento de capacitación",
    photo: "/equipo/lucia-parodi.jpeg",
    linkedinUrl: "https://www.linkedin.com/in/luparodi",
  },
  {
    id: "luna-casari",
    name: "Luna Casari",
    role: "Departamento de RRHH",
    photo: "/equipo/luna-casari.jpeg",
    linkedinUrl: "https://www.linkedin.com/in/luna-casari",
  },
  {
    id: "maria-casari",
    name: "María Casari",
    role: "Departamento de soporte",
    photo: "/equipo/maria-casari.jpeg",
    linkedinUrl: "https://www.linkedin.com/in/maria-silvia-casari-997b4816/",
  },
]

export function getEquipo(_locale: string): TeamMember[] {
  return equipoEs
}

// Organigrama por niveles (orden de la dirección). José Martinengo no se muestra.
const NIVELES: string[][] = [
  ["roberto-acevedo"],
  ["celia-lombardo", "ivan-calderon", "andrea-garcia"],
  ["rodolfo-abba", "walter-casari", "gabriel-rios", "matias-bongiovanni"],
  ["lucia-parodi", "luna-casari", "maria-casari"],
]

export function getEquipoPorNiveles(locale: string): TeamMember[][] {
  const todos = getEquipo(locale)
  return NIVELES.map((ids) =>
    ids.map((id) => todos.find((m) => m.id === id)).filter((m): m is TeamMember => Boolean(m))
  )
}
