-- SIDEAS · exigir AAL2 (2FA verificado) en lecturas hechas con sesión de usuario.
-- Proyecto: pamdsyjbfykbmwawlgxj
--
-- PASO 0 — correr PRIMERO y comparar con la lista de abajo (supabase/ no refleja prod):
--   select schemaname, tablename, policyname, permissive, roles, cmd
--   from pg_policies
--   where schemaname = 'public'
--     and ('authenticated' = any(roles) or 'public' = any(roles))
--   order by tablename, policyname;
--
-- Según portal-schema.sql, las únicas tablas con políticas para `authenticated` son
-- las 3 de abajo. Las demás (portal_credentials, ap_*) tienen RLS activo sin políticas
-- (deny-all) y solo se leen con service role, que no pasa por RLS.
-- Si el PASO 0 muestra otras tablas, agregarlas acá antes de correr.

-- Una política RESTRICTIVE se combina con AND con las permisivas existentes:
-- no abre acceso, solo lo cierra si el JWT no es aal2.

create policy "portal_clients: exige aal2"
  on public.portal_clients
  as restrictive
  for select
  to authenticated
  using ((auth.jwt() ->> 'aal') = 'aal2');

create policy "portal_profiles: exige aal2"
  on public.portal_profiles
  as restrictive
  for select
  to authenticated
  using ((auth.jwt() ->> 'aal') = 'aal2');

create policy "portal_endpoints: exige aal2"
  on public.portal_endpoints
  as restrictive
  for select
  to authenticated
  using ((auth.jwt() ->> 'aal') = 'aal2');

-- ROLLBACK:
--   drop policy "portal_clients: exige aal2"   on public.portal_clients;
--   drop policy "portal_profiles: exige aal2"  on public.portal_profiles;
--   drop policy "portal_endpoints: exige aal2" on public.portal_endpoints;
