# GraffSpots

App web para encontrar y compartir spots de grafiti. Migración a **Supabase** (PostgreSQL + API en tiempo real).

## Configuración

1. Crea un proyecto en [Supabase](https://supabase.com)
2. Ejecuta `supabase-schema.sql` en el SQL Editor de Supabase
3. Copia `supabaseClient.js` y edita:
   ```js
   const SUPABASE_URL = 'https://TU_PROYECTO.supabase.co';
   const SUPABASE_ANON_KEY = 'TU_ANON_KEY';
   ```
4. Abre `index.html` directamente en el navegador (no necesita servidor local)

## Estructura

- `index.html` — Frontend (Leaflet + Supabase JS SDK)
- `supabaseClient.js` — Cliente Supabase + funciones CRUD
- `supabase-schema.sql` — Esquema de la tabla `spots` con RLS
- `App_Data/spots.json` — **Ya no se usa** (datos legacy local)

## API Supabase (reemplaza al servidor PowerShell)

| Operación | Antes (local) | Ahora (Supabase) |
|-----------|---------------|------------------|
| Listar | `GET /api/spots` | `supabase.from('spots').select()` |
| Crear | `POST /api/spots` | `supabase.from('spots').insert()` |
| Borrar | `DELETE /api/spots/:id` | `supabase.from('spots').delete()` |

## Notas

- La app funciona **100% client-side** — no necesitas `server.ps1` ni `Abrir GraffSpots.bat`
- Los datos persisten en Supabase y se sincronizan entre dispositivos
- RLS habilitado: por defecto lectura/escritura pública. Para producción, añade autenticación y políticas por usuario.
- Leaflet y mapas siguen cargando desde CDN (requiere internet)