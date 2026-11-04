-- Rol 'staff' en portal_profiles: ve los portales de TODOS los clientes con portales habilitados.
-- Beto (racevedo). Revertir: update portal_profiles set role = 'portal' where username = 'racevedo';
update portal_profiles set role = 'staff' where username = 'racevedo';
