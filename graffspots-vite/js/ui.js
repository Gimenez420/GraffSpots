// ===== UI: Render, modals, toasts, sidebar, image viewer =====
import { 
  spots, markers, filter, selected, picked, pickMarker, pickAccuracyCircle, editingId, selectedImages,
  setPicked, setPickMarker, setPickAccuracyCircle, setEditingId, setSelectedImages,
  setSelected, setFilter,
  locationPermissionDenied, userMarker, setUserMarker, setCenterOnNextFix, centerOnNextFix
} from './state.js';
import { getMap, flyTo, setView, loadSpots, updateSpotMarker, removeSpotMarker, setMapMode } from './map.js';
import { createSpot, updateSpot, deleteSpot } from './spots.js';
import { startLocationTracking, refreshLocation, requestLocationPermission } from './geolocation.js';
import { fileToBase64, handleImageSelect, renderImagePreview, removeImage, clearSelectedImages } from './images.js';
import { openImageModal, closeImageModal } from './image-viewer.js';
import { markerIcon, popupHtml } from './markers.js';
import { esc } from './utils.js';

const list = document.getElementById('spotList');
const backdrop = document.getElementById('modalBackdrop');
const sidebar = document.getElementById('sidebar');

export { esc };

export function renderSpotsList() {
  var searchEl = document.getElementById('search');
  const q = searchEl ? searchEl.value.toLowerCase() : '';
  let shown = spots.filter(s => `${s.name} ${s.address}`.toLowerCase().includes(q));
  if (filter !== 'todos') {
    if (filter === 'completado') shown = shown.filter(s => s.completado);
    else if (filter === 'afluencia') shown = shown.filter(s => s.mucha_afluencia);
    else if (filter === 'policias') shown = shown.filter(s => s.policias);
    else if (filter === 'pendientes') shown = shown.filter(s => !s.completado);
  }
  document.getElementById('resultCount').textContent = `${String(shown.length).padStart(2, '0')} spots`;
  document.querySelector('.count').textContent = String(spots.length).padStart(2, '0');
  
  list.innerHTML = shown.map(s => `
    <article class="spot-card ${s.id === selected ? 'selected' : ''}" data-id="${s.id}">
      <div class="spot-title">${esc(s.name)}</div>
      <div class="spot-meta">⌖ &nbsp;${esc(s.address)}</div>
      <div class="spot-flags">
        ${s.completado ? '<span class="flag completado on">✓ COMPLETADO</span>' : ''}
        ${s.mucha_afluencia ? '<span class="flag afluencia on">⚠ AFLUENCIA</span>' : ''}
        ${s.policias ? '<span class="flag policias on">👮 POLICÍAS</span>' : ''}
      </div>
      ${(s.images && s.images.length > 0) ? `
        <div class="spot-images">
          ${s.images.map(src => `<div class="spot-image" data-id="${s.id}"><img src="${src}" alt="foto pieza"></div>`).join('')}
        </div>` : ''}
      <div class="spot-actions">
        <button class="spot-btn edit" data-id="${s.id}" title="Editar">✎</button>
        <button class="spot-btn delete" data-id="${s.id}" title="Borrar">🗑</button>
      </div>
    </article>
  `).join('') || '<div style="padding:20px;color:#999;font-size:12px">No hay spots con esa búsqueda.</div>';
  
  list.querySelectorAll('.spot-card').forEach(el => el.onclick = e => {
    if (!e.target.closest('.spot-btn') && !e.target.closest('.spot-image')) {
      focusSpot(el.dataset.id);
      maybeOpenSidebar();
    }
  });
  list.querySelectorAll('.spot-btn.edit').forEach(b => b.onclick = e => { e.stopPropagation(); openEditModal(b.dataset.id); });
  list.querySelectorAll('.spot-btn.delete').forEach(b => b.onclick = e => { e.stopPropagation(); deleteSpotConfirm(b.dataset.id); });
}

export function focusSpot(id) {
  const s = spots.find(x => x.id === id);
  if (!s) return;
  setSelected(id);
  renderSpotsList();
  flyTo([s.latitude, s.longitude], 16);
  markers.get(id)?.openPopup();
}

export function showToast(message, error = false) {
  const t = document.getElementById('toast');
  t.textContent = message;
  t.classList.toggle('error', error);
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

export function openModal() {
  backdrop.classList.add('open');
  setTimeout(() => document.getElementById('spotName').focus(), 50);
}

export function closeModal() {
  backdrop.classList.remove('open');
  clearSelectedImages();
  if (pickMarker) { getMap().removeLayer(pickMarker); setPickMarker(null); }
  if (pickAccuracyCircle) { getMap().removeLayer(pickAccuracyCircle); setPickAccuracyCircle(null); }
  setPicked(null);
  setEditingId(null);
}

function toggleSidebar(open) {
  if (open === undefined) open = !sidebar.classList.contains('open');
  sidebar.classList.toggle('open', open);
  if (open) {
    document.addEventListener('click', closeSidebarOnBackdrop, { passive: true });
  } else {
    document.removeEventListener('click', closeSidebarOnBackdrop);
  }
}

function closeSidebarOnBackdrop(e) {
  if (!sidebar.classList.contains('open')) return;
  if (e.target.closest('.sidebar') || e.target.closest('.add-cta')) return;
  toggleSidebar(false);
}

export function maybeOpenSidebar() {
  if (window.innerWidth < 640 && !sidebar.classList.contains('open')) {
    toggleSidebar(true);
  }
}

export function openEditModal(id) {
  const s = spots.find(x => x.id === id);
  if (!s) return;
  setEditingId(id);
  setPicked({ lat: s.latitude, lng: s.longitude });
  document.getElementById('spotName').value = s.name;
  document.getElementById('spotAddress').value = s.address;
  document.getElementById('spotCompletado').checked = s.completado;
  document.getElementById('spotAfluencia').checked = s.mucha_afluencia;
  document.getElementById('spotPolicias').checked = s.policias;
  setSelectedImages(s.images ? [...s.images] : []);
  renderImagePreview();
  document.getElementById('coords').textContent = `Ubicación: ${s.latitude.toFixed(5)}, ${s.longitude.toFixed(5)} · arrastra el pin para ajustar`;
  document.getElementById('submitSpot').disabled = false;
  document.getElementById('submitSpot').textContent = '✎ &nbsp; Guardar cambios';
  if (pickMarker) pickMarker.setLatLng({ lat: s.latitude, lng: s.longitude });
  else {
    setPickMarker(L.marker({ lat: s.latitude, lng: s.longitude }, { draggable: true }).addTo(getMap()));
    pickMarker.on('dragend', () => {
      const pos = pickMarker.getLatLng();
      setPicked(pos);
      document.getElementById('coords').textContent = `Ubicación: ${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)} · arrastra el pin para ajustar`;
    });
  }
  openModal();
  setView({ lat: s.latitude, lng: s.longitude }, 18);
}

export async function deleteSpotConfirm(id) {
  if (!confirm('¿Borrar este spot? No se puede deshacer.')) return;
  try {
    await deleteSpot(id);
    spots.splice(spots.findIndex(s => s.id === id), 1);
    removeSpotMarker(id);
    if (selected === id) setSelected(null);
    renderSpotsList();
    showToast('Spot borrado');
  } catch (err) {
    showToast(err.message, true);
  }
}

export function setupEventListeners() {
  document.querySelectorAll('.filter-btn').forEach(b => b.onclick = () => {
    document.querySelector('.filter-btn.active')?.classList.remove('active');
    b.classList.add('active');
    setFilter(b.dataset.filter);
    renderSpotsList();
  });
  var searchEl = document.getElementById('search');
  if (searchEl) searchEl.oninput = renderSpotsList;
  
  // Add button - use user's current location
  document.getElementById('addBtn').onclick = () => {
    if (!userMarker) {
      showToast('Esperando ubicación...', false);
      return;
    }
    const pos = userMarker.getLatLng();
    setPicked(pos);
    document.getElementById('coords').textContent = `Ubicación: ${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)} · tu ubicación actual`;
    document.getElementById('submitSpot').disabled = false;
    if (pickMarker) pickMarker.setLatLng(pos);
    else {
      setPickMarker(L.marker(pos, { draggable: true }).addTo(getMap()));
      pickMarker.on('dragend', () => {
        const p = pickMarker.getLatLng();
        setPicked(p);
        updatePickAccuracyCircle();
        document.getElementById('coords').textContent = `Ubicación: ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;
      });
    }
    updatePickAccuracyCircle();
    openModal();
  };
  
  document.getElementById('closeModal').onclick = closeModal;
  document.getElementById('cancelModal').onclick = closeModal;
  backdrop.onclick = e => { if (e.target === backdrop) closeModal(); };

  // Delegación para botones dentro de popups de Leaflet (Editar/Borrar/fotos)
  document.addEventListener('click', e => {
    const pEdit = e.target.closest('.popup-btn.edit');
    if (pEdit) { openEditModal(pEdit.dataset.id); return; }
    const pDel = e.target.closest('.popup-btn.delete');
    if (pDel) { deleteSpotConfirm(pDel.dataset.id); return; }
    const pImg = e.target.closest('.popup-image');
    if (pImg) { openImageModal(pImg.dataset.id); return; }
  });
  
  // Map click - only for picking location when not using addBtn
  getMap().on('click', e => {
    setPicked(e.latlng);
    document.getElementById('coords').textContent = `Ubicación: ${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)} · puedes cambiarla haciendo clic en otro punto`;
    document.getElementById('submitSpot').disabled = false;
    if (pickMarker) pickMarker.setLatLng(e.latlng);
    else {
      setPickMarker(L.marker(e.latlng, { draggable: true }).addTo(getMap()));
      pickMarker.on('dragend', () => {
        const pos = pickMarker.getLatLng();
        setPicked(pos);
        updatePickAccuracyCircle();
        document.getElementById('coords').textContent = `Ubicación: ${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}`;
      });
    }
    updatePickAccuracyCircle();
    if (!backdrop.classList.contains('open')) openModal();
  });
  
  document.getElementById('spotForm').onsubmit = async e => {
    e.preventDefault();
    if (!picked) return;
    const button = document.getElementById('submitSpot');
    button.disabled = true;
    try {
      const spot = {
        name: document.getElementById('spotName').value,
        address: document.getElementById('spotAddress').value,
        completado: document.getElementById('spotCompletado').checked,
        mucha_afluencia: document.getElementById('spotAfluencia').checked,
        policias: document.getElementById('spotPolicias').checked,
        latitude: picked.lat,
        longitude: picked.lng,
        images: selectedImages
      };
      let result;
      if (editingId) {
        result = await updateSpot(editingId, spot);
        const idx = spots.findIndex(s => s.id === editingId);
        if (idx !== -1) spots[idx] = { ...spots[idx], ...result };
        updateSpotMarker(result);
        showToast('Spot actualizado ✳');
      } else {
        result = await createSpot(spot);
        spots.unshift({ id: result.id, name: result.name, address: result.address, latitude: result.latitude, longitude: result.longitude, completado: result.completado, mucha_afluencia: result.mucha_afluencia, policias: result.policias, images: result.images, createdAt: result.created_at });
        const marker = L.marker([result.latitude, result.longitude], { icon: markerIcon(result) }).addTo(getMap()).bindPopup(popupHtml(result));
        marker.on('click', () => { setSelected(result.id); renderSpotsList(); });
        marker.on('popupopen', () => {
          document.querySelectorAll('.popup-btn.edit').forEach(btn => {
            btn.onclick = (e) => { e.stopPropagation(); openEditModal(btn.dataset.id); };
          });
          document.querySelectorAll('.popup-btn.delete').forEach(btn => {
            btn.onclick = (e) => { e.stopPropagation(); deleteSpotConfirm(btn.dataset.id); };
          });
        });
        markers.set(result.id, marker);
        showToast('Spot guardado en Supabase ✳');
      }
      setSelected(result.id);
      renderSpotsList();
      closeModal();
      e.target.reset();
      setEditingId(null);
      document.getElementById('coords').textContent = 'Aún no has marcado una ubicación en el mapa.';
      document.getElementById('submitSpot').textContent = '＋ &nbsp; Publicar spot';
    } catch (err) {
      console.error('[Submit spot] Error:', err);
      const msg = String(err.message || '');
      if (/permission denied|row-level security/i.test(msg)) {
        showToast('Sin permisos en Supabase: aplica el SQL de permisos (supabase-schema.sql) en Supabase → SQL Editor', true);
      } else if (/too large|row is too big|payload/i.test(msg)) {
        showToast('Las fotos pesan demasiado. Usa menos imágenes o más pequeñas.', true);
      } else {
        showToast(msg, true);
      }
      button.disabled = false;
      return;
    } finally {
      button.disabled = !picked;
    }
  };
  
  document.getElementById('satelliteMode').onclick = () => setMapMode('satellite');
  document.getElementById('streetMode').onclick = () => setMapMode('street');
  
  document.getElementById('locate').onclick = async () => {
    if (locationPermissionDenied) {
      showToast('Ve a Ajustes > Chrome > Ubicación > Permitir', true);
      return;
    }
    if (userMarker) {
      refreshLocation();
      flyTo(userMarker.getLatLng(), 18);
    } else {
      const ok = await requestLocationPermission();
      if (ok) {
        startLocationTracking();
        setTimeout(() => { if (userMarker) flyTo(userMarker.getLatLng(), 18); }, 2000);
      }
    }
  };
  
  updateLocateButton();
}

export function updateLocateButton() {
  var btn = document.getElementById('locate');
  if (!btn) return;
  if (locationPermissionDenied) {
    btn.style.background = '#2d1015';
    btn.style.borderColor = 'var(--red)';
    btn.textContent = '📍';
    btn.title = 'Permiso denegado - Activa en ajustes';
  } else if (userMarker) {
    btn.style.background = '';
    btn.style.borderColor = '';
    btn.textContent = '◎';
    btn.title = 'Centrar en mi ubicación';
  } else {
    btn.style.background = '';
    btn.style.borderColor = '';
    btn.textContent = '◎';
    btn.title = 'Obtener mi ubicación';
  }
}

function updatePickAccuracyCircle() {
  if (!picked) return;
  const pink = '#ff6bd6';
  const map = getMap();
  if (pickAccuracyCircle) pickAccuracyCircle.setLatLng(picked);
  else setPickAccuracyCircle(L.circle(picked, { radius: 5, color: pink, weight: 1, fillColor: pink, fillOpacity: 0.15, interactive: false }).addTo(map));
}

// Sidebar drag functionality
let sidebarDragStartY = 0;
let sidebarStartTransform = 0;

function initSidebarDrag() {
  const sidebar = document.getElementById('sidebar');
  const handle = sidebar.querySelector('::before') || sidebar;
  
  // Use the sidebar itself as drag handle (the top area)
  sidebar.addEventListener('touchstart', (e) => {
    if (e.target.closest('.spot-list, .filters, .spot-card, .filter-btn')) return;
    sidebarDragStartY = e.touches[0].clientY;
    const transform = sidebar.style.transform;
    sidebarStartTransform = transform ? parseFloat(transform.replace('translateY(', '').replace('px)', '').replace('%)', '')) : (sidebar.offsetHeight - 60);
    sidebar.classList.add('dragging');
  }, { passive: true });
  
  sidebar.addEventListener('touchmove', (e) => {
    if (sidebarDragStartY === 0) return;
    const deltaY = e.touches[0].clientY - sidebarDragStartY;
    const newTransform = sidebarStartTransform + deltaY;
    const minTransform = 0; // fully open
    const maxTransform = sidebar.offsetHeight - 60; // peek height (60px visible)
    const clamped = Math.max(minTransform, Math.min(maxTransform, newTransform));
    sidebar.style.transform = `translateY(${clamped}px)`;
  }, { passive: true });
  
  sidebar.addEventListener('touchend', () => {
    if (sidebarDragStartY === 0) return;
    const currentTransform = parseFloat(sidebar.style.transform.replace('translateY(', '').replace('px)', ''));
    const threshold = sidebar.offsetHeight * 0.3;
    if (currentTransform < threshold) {
      sidebar.style.transform = 'translateY(0)';
      sidebar.classList.add('open');
    } else {
      const peekTransform = sidebar.offsetHeight - 60;
      sidebar.style.transform = `translateY(${peekTransform}px)`;
      sidebar.classList.remove('open');
    }
    sidebar.classList.remove('dragging');
    sidebarDragStartY = 0;
  });
  
  // Also allow drag on the drag handle (the ::before pseudo-element area)
  // We'll use a small area at the top of the sidebar
  const handleArea = document.createElement('div');
  handleArea.style.cssText = 'position:absolute;top:0;left:0;right:0;height:40px;z-index:10';
  sidebar.insertBefore(handleArea, sidebar.firstChild);
  handleArea.addEventListener('touchstart', (e) => {
    sidebarDragStartY = e.touches[0].clientY;
    const transform = sidebar.style.transform;
    sidebarStartTransform = transform ? parseFloat(transform.replace('translateY(', '').replace('px)', '').replace('%)', '')) : 0;
    if (transform.includes('%')) sidebarStartTransform = sidebarStartTransform / 100 * window.innerHeight;
    sidebar.classList.add('dragging');
  }, { passive: true });
}

// Initialize sidebar drag on DOMContentLoaded
document.addEventListener('DOMContentLoaded', initSidebarDrag);