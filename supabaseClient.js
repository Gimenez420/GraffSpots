// ===== CLIENTE SUPABASE =====
// Configuración: URL y clave anónima del proyecto Supabase
// NOTA: En producción, usar variables de entorno, no hardcodear
const SUPABASE_URL = 'https://ofxuzfmoxagrgotsxapx.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ezSl5CVj1comKpLDCYvwuA_SwJk7xm4';

let sbClient = null; // Instancia singleton del cliente Supabase

// Inicializa el cliente Supabase (lazy initialization)
function initSupabase() {
    if (typeof window.supabase === 'undefined') {
        console.error('Supabase SDK no cargado. Verifica la conexión a internet.');
        return null;
    }
    sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    return sbClient;
}

// Obtiene todos los spots ordenados por fecha (más recientes primero)
async function getSpots() {
    if (!sbClient) initSupabase();
    console.log('[Supabase] Cargando spots...');
    const { data, error } = await sbClient
        .from('spots')
        .select('*')
        .order('created_at', { ascending: false });
    if (error) {
        console.error('[Supabase] Error getSpots:', error);
        throw new Error(error.message);
    }
    console.log('[Supabase] Spots cargados:', data?.length || 0);
    return data || [];
}

// Crea un nuevo spot en la base de datos
async function createSpot(spot) {
    if (!sbClient) initSupabase();
    console.log('[Supabase] Creando spot:', spot);
    const { data, error } = await sbClient
        .from('spots')
        .insert([spot])
        .select()
        .single();
    if (error) {
        console.error('[Supabase] Error createSpot:', error);
        throw new Error(error.message);
    }
    console.log('[Supabase] Spot creado:', data);
    return data;
}

// Elimina un spot por su ID
async function deleteSpot(id) {
    if (!sbClient) initSupabase();
    const { error } = await sbClient
        .from('spots')
        .delete()
        .eq('id', id);
    if (error) throw new Error(error.message);
    return true;
}

// Actualiza un spot existente (nombre, dirección, flags, coordenadas)
async function updateSpot(id, updates) {
    if (!sbClient) initSupabase();
    console.log('[Supabase] Actualizando spot:', id, updates);
    const { data, error } = await sbClient
        .from('spots')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
    if (error) {
        console.error('[Supabase] Error updateSpot:', error);
        throw new Error(error.message);
    }
    console.log('[Supabase] Spot actualizado:', data);
    return data;
}