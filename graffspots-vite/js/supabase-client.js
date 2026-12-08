// ===== CLIENTE SUPABASE =====
const SUPABASE_URL = 'https://ofxuzfmoxagrgotsxapx.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ezSl5CVj1comKpLDCYvwuA_SwJk7xm4';

let sbClient = null;

export function initSupabase() {
  if (typeof window.supabase === 'undefined') {
    console.error('Supabase SDK no cargado. Verifica la conexión a internet.');
    return null;
  }
  sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return sbClient;
}

export { sbClient };