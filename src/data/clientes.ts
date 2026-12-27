import type { Client } from "@/features/marketing/types"

export const clientes: Client[] = [
  { id: "ingenia", name: "INGENIA S.A.", logo: "/partners/ingenia.png", ratio: 1.85, escala: 1.6 },
  { id: "credicor", name: "CREDICOR", logo: "/partners/credicor.webp", ratio: 2 },
  { id: "usina-creativa", name: "Usina Creativa", logo: "/partners/usinacreativa.webp", wide: true, ratio: 5.7 },
  { id: "megamusic", name: "MegaMusic", logo: "/partners/megamusic.webp", ratio: 1 },
  { id: "proaudio", name: "ProAudio", logo: "/partners/proaudio.webp", ratio: 2.62 },
  { id: "punto-musicos", name: "Punto Músicos", logo: "/partners/puntosmusicos.webp", ratio: 4.15 },
  { id: "olmos-music", name: "Olmos Music", logo: "/partners/olmosmusic.webp", ratio: 8.19 },
]