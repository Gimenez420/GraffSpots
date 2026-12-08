// Build script: reemplaza placeholders con variables de entorno de Vercel
// Uso: node build.js
// Vercel ejecuta esto automáticamente si está en package.json "buildCommand"

const fs = require('fs');
const path = require('path');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://ofxuzfmoxagrgotsxapx.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_ezSl5CVj1comKpLDCYvwuA_SwJk7xm4';

const clientPath = path.join(__dirname, 'supabaseClient.js');
let content = fs.readFileSync(clientPath, 'utf8');

// Reemplazar placeholders
content = content.replace(
  /const SUPABASE_URL = '[^']*'/,
  `const SUPABASE_URL = '${SUPABASE_URL}'`
);
content = content.replace(
  /const SUPABASE_ANON_KEY = '[^']*'/,
  `const SUPABASE_ANON_KEY = '${SUPABASE_ANON_KEY}'`
);

fs.writeFileSync(clientPath, content);
console.log('✅ supabaseClient.js actualizado con variables de entorno');
console.log('URL:', SUPABASE_URL);
console.log('KEY:', SUPABASE_ANON_KEY.substring(0, 20) + '...');