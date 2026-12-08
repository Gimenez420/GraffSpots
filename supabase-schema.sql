-- Migración: añadir columna images para almacenar URLs de imágenes
-- Ejecuta esto en Supabase SQL Editor (NO borra datos)

-- 1. Añadir columna images (array de text)
alter table public.spots
  add column if not exists images text[] default '{}';

-- 2. Verificar que existe
select column_name, data_type from information_schema.columns
where table_name = 'spots' and column_name = 'images';