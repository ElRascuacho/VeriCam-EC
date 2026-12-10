-- =============================================================================
-- VeriCam-EC — Inicialización de Supabase (Database + RLS + Storage + Realtime)
-- Ejecutar este script completo en el SQL Editor de Supabase.
-- =============================================================================

-- 1. Tabla principal de alertas e intrusiones selladas en Solana Devnet
create table if not exists public.alertas (
  id uuid default gen_random_uuid() primary key,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  etiqueta text not null,
  confianza real not null,
  imagen_url text not null,
  hash_sha256 text not null,
  tx_signature text not null
);

-- Índice descendente para carga instantánea del historial (< 500 ms)
create index if not exists alertas_created_at_idx
  on public.alertas (created_at desc);

-- 2. Permisos Data API + Row Level Security (RLS)
-- Lectura pública para todos los votantes y suscripciones Realtime;
-- Escritura (INSERT) reservada exclusivamente a la Edge Function 'seal-evidence' (service_role).
grant usage on schema public to anon, authenticated;
grant select on table public.alertas to anon, authenticated;

alter table public.alertas enable row level security;

drop policy if exists "Lectura publica de alertas" on public.alertas;
create policy "Lectura publica de alertas"
  on public.alertas for select
  to anon, authenticated
  using (true);

-- 3. Habilitar Realtime Postgres Changes en public.alertas
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'alertas'
  ) then
    alter publication supabase_realtime add table public.alertas;
  end if;
end
$$;

-- 4. Bucket público de Storage para capturas de evidencia ('evidencias')
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'evidencias',
  'evidencias',
  true,
  5242880, -- Límite de 5 MB por captura
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 5. Políticas de Storage: lectura pública para visualización y auditoría SHA-256 en cliente
-- (La subida de archivos se realiza de forma autenticada desde la Edge Function 'seal-evidence' con service_role)
drop policy if exists "Subida anonima de evidencias" on storage.objects;
drop policy if exists "Lectura publica de evidencias" on storage.objects;
create policy "Lectura publica de evidencias"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'evidencias');
