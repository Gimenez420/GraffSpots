// Simple build: concatena todos los módulos en un solo archivo IIFE
const fs = require('fs');
const path = require('path');

const modules = [
  'js/utils.js',
  'js/state.js',
  'js/supabase-client.js',
  'js/spots.js',
  'js/storage.js',
  'js/markers.js',
  'js/map.js',
  'js/geolocation.js',
  'js/images.js',
  'js/image-viewer.js',
  'js/ui.js',
  'js/app.js'
];

let code = '(function(){\n"use strict";\n\n';

// Global error handler
code += `window.addEventListener('error', function(e) {
  console.error('Global error:', e.message, e.filename, e.lineno, e.colno);
  var toast = document.getElementById('toast');
  if (toast) {
    toast.textContent = 'Error: ' + e.message;
    toast.classList.add('show', 'error');
  }
});

window.addEventListener('unhandledrejection', function(e) {
  console.error('Unhandled rejection:', e.reason);
  var toast = document.getElementById('toast');
  if (toast) {
    toast.textContent = 'Error: ' + e.reason;
    toast.classList.add('show', 'error');
  }
});

console.log('GraffSpots bundle loaded');
`;

// Funciones que se usan desde HTML inline (onclick/onchange) o en strings generados:
// deben exponerse en window para ser accesibles.
const globalExports = [
  'handleImageSelect',
  'removeImage',
  'openImageModal',
  'closeImageModal'
];

for (const mod of modules) {
  const content = fs.readFileSync(path.join(__dirname, mod), 'utf8');
  // Remove all import/export statements (single and multi-line)
  let cleaned = content
    // Remove import statements (including multi-line)
    .replace(/import\s+[\s\S]*?from\s+['"][^'"]*['"];?\s*/gm, '')
    // Remove export statements
    .replace(/^export\s+/gm, '')
    .replace(/export\s+\{[\s\S]*?\}\s*;?\s*/gm, '')
    // Remove default exports
    .replace(/export\s+default\s+/gm, '');
  code += '// ===== ' + mod + ' =====\n' + cleaned + '\n\n';
}

// Exponer en window las funciones usadas por handlers inline del HTML
code += '// ===== EXPOSICIÓN GLOBAL DE FUNCIONES =====\n';
code += `try {\n${globalExports.map(fn => `  if (typeof ${fn} === 'function') window.${fn} = ${fn};`).join('\n')}\n} catch (e) { console.error('Error exponiendo globales:', e); }\n\n`;

code += '})();\n';

fs.writeFileSync(path.join(__dirname, 'app.bundle.js'), code);
console.log('Build complete: app.bundle.js');