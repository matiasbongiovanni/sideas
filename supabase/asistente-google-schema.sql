-- Cuentas de Google conectadas por usuario de la Secretaria (envío de mails con su propio Gmail, scope gmail.send).
-- Acceso solo vía service role desde el servidor (RLS deny-all). El refresh token va cifrado (AES-256-GCM, PORTAL_CRED_SECRET).
create table if not exists ap_google_cuentas (
  email text primary key,                 -- identidad del usuario en la Secretaria (minúsculas)
  google_email text not null,             -- cuenta de Google que autorizó (de la que salen los mails)
  refresh_token_enc text not null,
  scope text not null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

alter table ap_google_cuentas enable row level security;
