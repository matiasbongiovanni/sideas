// Helpers sin dependencias de servidor (los usan componentes cliente).
export function portalKey(ep: { type: string; portal_key?: string }): string {
  return ep.portal_key ?? ep.type
}

export function isStaffRole(role: string | null | undefined): boolean {
  return role === "staff"
}
