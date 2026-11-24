-- Sección Chat del Asistente: personas que prueban el bot + historial de conversaciones.
-- Acceso solo vía service role desde el servidor (RLS deny-all, sin policies).

create table if not exists ap_chat_personas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  email text not null,
  telefono text,
  telefono_norm text, -- últimos 10 dígitos, para cruzar WhatsApp (+54 9 ...) con lo cargado a mano
  creado_en timestamptz not null default now()
);
create unique index if not exists uq_ap_chat_personas_email on ap_chat_personas (lower(email));
create index if not exists idx_ap_chat_personas_tel on ap_chat_personas (telefono_norm);

create table if not exists ap_chat_mensajes (
  id uuid primary key default gen_random_uuid(),
  canal text not null default 'web' check (canal in ('web', 'whatsapp')),
  rol text not null check (rol in ('usuario', 'bot')),
  contenido text not null,
  email text,          -- minúsculas; null si el mensaje vino por WhatsApp
  telefono_norm text,  -- últimos 10 dígitos; null si vino por web
  session_id text,
  creado_en timestamptz not null default now()
);
create index if not exists idx_ap_chat_msj_email on ap_chat_mensajes (email, creado_en);
create index if not exists idx_ap_chat_msj_tel on ap_chat_mensajes (telefono_norm, creado_en);

alter table ap_chat_personas enable row level security;
alter table ap_chat_mensajes enable row level security;
