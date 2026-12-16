-- ============================================================
-- GraffSpots — Esquema + PERMISOS (RLS) para Supabase
-- Ejecuta TODO este archivo en Supabase → SQL Editor → New query → Run
-- (Es seguro: no borra datos, usa "if not exists")
-- ============================================================

-- 1. Tabla spots (si aún no existe)
create table if not exists public.spots (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  latitude double precision not null,
  longitude double precision not null,
  completado boolean default false,
  mucha_afluencia boolean default false,
  policias boolean default false,
  images text[] default '{}',
  created_at timestamptz default now()
);

-- 2. Columna images (por si la tabla ya existía sin ella)
alter table public.spots
  add column if not exists images text[] default '{}';

-- 3. ACTIVAR Row Level Security
alter table public.spots enable row level security;

-- 4. PERMISOS: la app usa la clave anónima/pública (no hay usuarios logueados),
--    así que se otorgan permisos a los roles anon y authenticated.
--    Esto arregla el error "you do not have privileges on table spots"
--    al editar/borrar/publicar spots desde el formulario.

drop policy if exists "spots_select_public" on public.spots;
create policy "spots_select_public"
  on public.spots for select
  to anon, authenticated
  using (true);

drop policy if exists "spots_insert_public" on public.spots;
create policy "spots_insert_public"
  on public.spots for insert
  to anon, authenticated
  with check (true);

drop policy if exists "spots_update_public" on public.spots;
create policy "spots_update_public"
  on public.spots for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "spots_delete_public" on public.spots;
create policy "spots_delete_public"
  on public.spots for delete
  to anon, authenticated
  using (true);

-- 5. Verificación (opcional): debe listar las 4 políticas
select policyname, cmd from pg_policies where tablename = 'spots';
