// ===== MARCADORES: Iconos y popups =====
import { esc } from './utils.js';

const PIN_IMG_URL = 'https://cdn-icons-png.flaticon.com/512/9171/9171561.png';

export function markerIcon(s) {
  let cls = '';
  if (s.completado) cls = 'completado';
  else if (s.policias) cls = 'policias';
  else if (s.mucha_afluencia) cls = 'afluencia';
  return L.divIcon({
    className: '',
    html: `<div class="pin-icon ${cls}" style="width:36px;height:48px;display:flex;align-items:flex-end;justify-content:center;">
      <img src="${PIN_IMG_URL}" alt="pin" style="width:32px;height:32px;filter:drop-shadow(0 2px 4px #0008);">
    </div>`,
    iconSize: [36, 48], iconAnchor: [18, 48], popupAnchor: [0, -42]
  });
}

export function popupHtml(s) {
  const flags = [];
  if (s.completado) flags.push('<span class="flag completado on">✓ COMPLETADO</span>');
  if (s.mucha_afluencia) flags.push('<span class="flag afluencia on">⚠ AFLUENCIA</span>');
  if (s.policias) flags.push('<span class="flag policias on">👮 POLICÍAS</span>');
  const images = (s.images && s.images.length > 0)
    ? `<div class="popup-images">${s.images.map((src, i) => `<div class="popup-image" onclick="openImageModal('${s.id}')"><img src="${src}" alt="foto pieza"></div>`).join('')}</div>`
    : '';
  return `<div class="popup-title">${esc(s.name)}</div><div class="popup-sub">${esc(s.address)}</div><div class="popup-flags">${flags.join('') || '<span style="color:var(--muted)">Sin flags</span>'}</div>${images}<div class="popup-actions"><button class="popup-btn edit" data-id="${s.id}">✎ Editar</button><button class="popup-btn delete" data-id="${s.id}">🗑 Borrar</button></div>`;
}