// ===== SUPABASE SPOTS CRUD =====
import { sbClient, initSupabase } from './supabase-client.js';

export async function getSpots() {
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

export async function createSpot(spot) {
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

export async function deleteSpot(id) {
  if (!sbClient) initSupabase();
  const { error } = await sbClient
    .from('spots')
    .delete()
    .eq('id', id);
  if (error) throw new Error(error.message);
  return true;
}

export async function updateSpot(id, updates) {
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