(function(){
"use strict";

window.addEventListener('error', function(e) {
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
// ===== js/utils.js =====
// ===== UTILS =====
function esc(v) {
  return String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// ===== js/state.js =====
// ===== ESTADO GLOBAL DE LA APP =====
let spots = [];
let markers = new Map();
let filter = 'todos';
let selected = null;
let picked = null;
let pickMarker = null;
let userMarker = null;
let accuracyCircle = null;
let watchId = null;
let centerOnNextFix = true;
let pickAccuracyCircle = null;
let editingId = null;
let selectedImages = [];
let locationPermissionDenied = false;
let locationRequested = false;

function setSpots(newSpots) { spots = newSpots; }
function setFilter(newFilter) { filter = newFilter; }
function setSelected(id) { selected = id; }
function setPicked(latlng) { picked = latlng; }
function setPickMarker(marker) { pickMarker = marker; }
function setUserMarker(marker) { userMarker = marker; }
function setAccuracyCircle(circle) { accuracyCircle = circle; }
function setWatchId(id) { watchId = id; }
function setCenterOnNextFix(val) { centerOnNextFix = val; }
function setPickAccuracyCircle(circle) { pickAccuracyCircle = circle; }
function setEditingId(id) { editingId = id; }
function setSelectedImages(images) { selectedImages = images; }
function pushSelectedImage(img) { selectedImages.push(img); }
function spliceSelectedImages(index, count) { selectedImages.splice(index, count); }
function setLocationPermissionDenied(val) { locationPermissionDenied = val; }
function setLocationRequested(val) { locationRequested = val; }
function getSelectedImages() { return selectedImages; }


// ===== js/supabase-client.js =====
// ===== CLIENTE SUPABASE =====
const SUPABASE_URL = 'https://ofxuzfmoxagrgotsxapx.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ezSl5CVj1comKpLDCYvwuA_SwJk7xm4';

let sbClient = null;

function initSupabase() {
  if (typeof window.supabase === 'undefined') {
    console.error('Supabase SDK no cargado. Verifica la conexión a internet.');
    return null;
  }
  sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return sbClient;
}

{ sbClient };

// ===== js/spots.js =====
// ===== SUPABASE SPOTS CRUD =====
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

async function deleteSpot(id) {
  if (!sbClient) initSupabase();
  const { error } = await sbClient
    .from('spots')
    .delete()
    .eq('id', id);
  if (error) throw new Error(error.message);
  return true;
}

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

// ===== js/storage.js =====
// ===== LOCALSTORAGE: Última ubicación conocida =====
function loadSavedLocation() {
  try {
    const saved = localStorage.getItem('graffspots:lastLocation');
    if (saved) {
      const { lat, lng, timestamp } = JSON.parse(saved);
      if (Date.now() - timestamp < 7 * 24 * 60 * 60 * 1000) return { lat, lng };
    }
  } catch (e) {}
  return null;
}

function saveLocation(lat, lng) {
  try { localStorage.setItem('graffspots:lastLocation', JSON.stringify({ lat, lng, timestamp: Date.now() })); } catch (e) {}
}

// ===== js/markers.js =====
// ===== MARCADORES: Iconos y popups =====
const PIN_IMG_URL = 'https://cdn-icons-png.flaticon.com/512/9171/9171561.png';

function markerIcon(s) {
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

function popupHtml(s) {
  const flags = [];
  if (s.completado) flags.push('<span class="flag completado on">✓ COMPLETADO</span>');
  if (s.mucha_afluencia) flags.push('<span class="flag afluencia on">⚠ AFLUENCIA</span>');
  if (s.policias) flags.push('<span class="flag policias on">👮 POLICÍAS</span>');
  const images = (s.images && s.images.length > 0)
    ? `<div class="popup-images">${s.images.map((src, i) => `<div class="popup-image" data-id="${s.id}"><img src="${src}" alt="foto pieza"></div>`).join('')}</div>`
    : '';
  return `<div class="popup-title">${esc(s.name)}</div><div class="popup-sub">${esc(s.address)}</div><div class="popup-flags">${flags.join('') || '<span style="color:var(--muted)">Sin flags</span>'}</div>${images}<div class="popup-actions"><button class="popup-btn edit" data-id="${s.id}">✎ Editar</button><button class="popup-btn delete" data-id="${s.id}">🗑 Borrar</button></div>`;
}

// ===== js/map.js =====
// ===== MAPA: Leaflet setup, capas, marcadores =====
let map = null;
let streetTiles = null;
let imageryTiles = null;
let imageryLabels = null;
let mapMode = 'satellite';

function initMap() {
  map = L.map('map', { zoomControl: false }).setView([41.3851, 2.1734], 13);
  
  streetTiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, zIndex: 1, attribution: '' });
  imageryTiles = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, zIndex: 1, attribution: '' });
  imageryLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, zIndex: 3, attribution: '' });
  
  imageryTiles.addTo(map);
  imageryLabels.addTo(map);
  
  return map;
}

function getMap() { return map; }

function setMapMode(mode) {
  mapMode = mode;
  const showStreets = mode === 'street';
  if (showStreets) {
    map.removeLayer(imageryLabels);
    map.removeLayer(imageryTiles);
    streetTiles.addTo(map);
  } else {
    map.removeLayer(streetTiles);
    imageryTiles.addTo(map);
    imageryLabels.addTo(map);
  }
  document.getElementById('satelliteMode').classList.toggle('active', !showStreets);
  document.getElementById('streetMode').classList.toggle('active', showStreets);
}

async function loadSpots() {
  try {
    const data = await getSpots();
    spots.length = 0;
    spots.push(...data.map(s => ({
      id: s.id, name: s.name, address: s.address,
      latitude: s.latitude, longitude: s.longitude,
      completado: s.completado, mucha_afluencia: s.mucha_afluencia, policias: s.policias,
      images: s.images, createdAt: s.created_at
    })));
    
    markers.forEach(m => map.removeLayer(m));
    markers.clear();
    
    for (const s of spots) {
      const m = L.marker([s.latitude, s.longitude], { icon: markerIcon(s) })
        .addTo(map)
        .bindPopup(popupHtml(s));
      m.on('click', () => { setSelected(s.id); renderSpotsList(); });
      markers.set(s.id, m);
    }
    renderSpotsList();
  } catch (e) {
    showToast(`Error al cargar spots: ${e.message}`, true);
  }
}

function focusSpot(id) {
  const s = spots.find(x => x.id === id);
  if (!s) return;
  setSelected(id);
  renderSpotsList();
  map.flyTo([s.latitude, s.longitude], 16, { duration: .45 });
  markers.get(id)?.openPopup();
}

function updateSpotMarker(spot) {
  const oldMarker = markers.get(spot.id);
  if (oldMarker) map.removeLayer(oldMarker);
  const newMarker = L.marker([spot.latitude, spot.longitude], { icon: markerIcon(spot) })
    .addTo(map)
    .bindPopup(popupHtml(spot));
  newMarker.on('click', () => { setSelected(spot.id); renderSpotsList(); });
  markers.set(spot.id, newMarker);
}

function removeSpotMarker(id) {
  const m = markers.get(id);
  if (m) map.removeLayer(m);
  markers.delete(id);
}

function flyTo(latlng, zoom = 16) {
  map.flyTo(latlng, zoom, { duration: .45 });
}

function setView(latlng, zoom) {
  map.setView(latlng, zoom);
}

function invalidateSize() {
  map.invalidateSize();
}



// ===== js/geolocation.js =====
// ===== GEOLOCALIZACIÓN: GPS, watchPosition, permisos =====
function updateUserLocation(position) {
  const point = [position.coords.latitude, position.coords.longitude];
  const accuracy = Math.max(15, Math.min(position.coords.accuracy || 50, 1500));
  const map = getMap();
  
  if (!userMarker) {
    setUserMarker(L.circleMarker(point, { radius: 9, color: '#fff', weight: 3, fillColor: '#4387ff', fillOpacity: 1 })
      .addTo(map)
      .bindTooltip('Estás aquí'));
    setAccuracyCircle(L.circle(point, { radius: accuracy, className: 'gps-accuracy', color: '#4387ff', weight: 1, interactive: false })
      .addTo(map));
  } else {
    userMarker.setLatLng(point);
    accuracyCircle.setLatLng(point).setRadius(accuracy);
  }
  saveLocation(position.coords.latitude, position.coords.longitude);
  if (centerOnNextFix) { flyTo(point, 16); setCenterOnNextFix(false); }
  updateLocateButton();
}

function locationError(error) {
  if (error.code === 1) { // PERMISSION_DENIED
    if (watchId !== null) { navigator.geolocation.clearWatch(watchId); setWatchId(null); }
    setLocationPermissionDenied(true);
    updateLocateButton();
    showToast('Permiso de ubicación denegado. Actívalo en ajustes del navegador.', true);
  } else if (!userMarker) {
    showToast('Esperando señal GPS...', false);
  }
}

async function requestLocationPermission() {
  if (!navigator.geolocation) { showToast('Geolocalización no soportada', true); return false; }
  if (locationRequested) return true;
  setLocationRequested(true);
  
  try {
    await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
    });
    setLocationPermissionDenied(false);
    updateLocateButton();
    return true;
  } catch (e) {
    if (e.code === 1) setLocationPermissionDenied(true);
    updateLocateButton();
    return false;
  }
}

function startLocationTracking() {
  if (!navigator.geolocation || watchId !== null) return;
  setCenterOnNextFix(true);
  setWatchId(navigator.geolocation.watchPosition(updateUserLocation, locationError, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }));
}

function stopLocationTracking() {
  if (watchId !== null) { navigator.geolocation.clearWatch(watchId); setWatchId(null); }
}

function refreshLocation() {
  if (!navigator.geolocation) { showToast('Sin geolocalización', true); return; }
  navigator.geolocation.getCurrentPosition(updateUserLocation, locationError, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
  showToast('Obteniendo ubicación precisa...');
}

function applySavedLocation() {
  const savedLoc = loadSavedLocation();
  if (savedLoc) {
    const map = getMap();
    map.setView([savedLoc.lat, savedLoc.lng], 16);
    setCenterOnNextFix(false);
  }
}

// ===== js/images.js =====
// ===== MANEJO DE IMÁGENES =====
const MAX_IMAGES = 5;
const MAX_BASE64_LEN = 1_500_000; // ~1.5MB por imagen en base64 (evita saturar Supabase)

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });
}

// Redimensiona la imagen con canvas para que quepa en móvil (fotos de cámara pesan mucho)
function compressImage(dataUrl, maxDim = 1280, quality = 0.7) {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch (e) {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    } catch (e) {
      resolve(dataUrl);
    }
  });
}

async function handleImageSelect(input) {
  try {
    const files = Array.from(input.files || []);
    if (files.length === 0) return;
    const current = getSelectedImages();
    if (current.length + files.length > MAX_IMAGES) {
      showToast(`Máximo ${MAX_IMAGES} imágenes por spot`, true);
      input.value = '';
      return;
    }
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const raw = await fileToBase64(file);
        const compressed = await compressImage(raw);
        if (compressed.length > MAX_BASE64_LEN) {
          showToast('Imagen demasiado grande, elige una más pequeña', true);
          continue;
        }
        pushSelectedImage(compressed);
        renderImagePreview();
      } catch (e) {
        console.error('Error leyendo imagen:', e);
        showToast('Error al leer una imagen', true);
      }
    }
    input.value = '';
  } catch (e) {
    console.error('handleImageSelect error:', e);
    showToast('Error al añadir fotos: ' + e.message, true);
  }
}

function renderImagePreview() {
  const container = document.getElementById('imagePreview');
  if (!container) return;
  const images = getSelectedImages();
  container.innerHTML = images.map((src, i) => `
    <div class="image-preview-item">
      <img src="${src}" alt="preview">
      <button type="button" data-index="${i}">×</button>
    </div>
  `).join('');
  // Listeners directos (sin depender de handlers inline globales)
  container.querySelectorAll('button[data-index]').forEach(btn => {
    btn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      removeImage(parseInt(btn.dataset.index, 10));
    };
  });
}

function removeImage(index) {
  spliceSelectedImages(index, 1);
  renderImagePreview();
}

function clearSelectedImages() {
  setSelectedImages([]);
  renderImagePreview();
}

{ fileToBase64, compressImage, handleImageSelect, renderImagePreview, removeImage, clearSelectedImages };

// Exposición global para handlers inline del HTML (onchange="handleImageSelect(this)")
if (typeof window !== 'undefined') {
  window.handleImageSelect = handleImageSelect;
  window.removeImage = removeImage;
}


// ===== js/image-viewer.js =====
// ===== IMAGE VIEWER MODAL: Carrusel full-screen =====
let imageModalImages = [];
let imageModalIndex = 0;
let imageModalSpotId = null;

const imageModalBackdrop = document.getElementById('imageModalBackdrop');
const imageCarouselTrack = document.getElementById('carouselTrack');
const imageModalTitle = document.getElementById('imageModalTitle');
const imageCounter = document.getElementById('imageCounter');
const carouselIndicators = document.getElementById('carouselIndicators');
const carouselPrev = document.getElementById('carouselPrev');
const carouselNext = document.getElementById('carouselNext');

function openImageModal(spotId) {
  const spot = spots.find(s => s.id === spotId);
  if (!spot || !spot.images || spot.images.length === 0) return;
  imageModalImages = spot.images;
  imageModalIndex = 0;
  imageModalSpotId = spotId;
  imageModalTitle.textContent = spot.name;
  renderCarousel();
  imageModalBackdrop.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeImageModal() {
  imageModalBackdrop.classList.remove('open');
  document.body.style.overflow = '';
  imageModalImages = [];
  imageModalIndex = 0;
  imageModalSpotId = null;
}

function renderCarousel() {
  imageCarouselTrack.innerHTML = imageModalImages.map(src => `
    <div class="carousel-slide">
      <img src="${src}" alt="Foto del spot" loading="lazy">
    </div>
  `).join('');
  
  carouselIndicators.innerHTML = imageModalImages.map((_, i) => `<button class="carousel-indicator ${i === 0 ? 'active' : ''}" data-index="${i}"></button>`).join('');
  carouselIndicators.querySelectorAll('.carousel-indicator').forEach(btn => {
    btn.onclick = () => goToSlide(parseInt(btn.dataset.index));
  });
  
  updateCarousel();
}

function updateCarousel() {
  const translateX = -imageModalIndex * 100;
  imageCarouselTrack.style.transform = `translateX(${translateX}%)`;
  imageCounter.textContent = `${imageModalIndex + 1} / ${imageModalImages.length}`;
  carouselIndicators.querySelectorAll('.carousel-indicator').forEach((btn, i) => {
    btn.classList.toggle('active', i === imageModalIndex);
  });
  carouselPrev.classList.toggle('hidden', imageModalIndex === 0);
  carouselNext.classList.toggle('hidden', imageModalIndex === imageModalImages.length - 1);
}

function goToSlide(index) {
  if (index < 0 || index >= imageModalImages.length) return;
  imageModalIndex = index;
  updateCarousel();
}

function nextSlide() {
  if (imageModalIndex < imageModalImages.length - 1) {
    imageModalIndex++;
    updateCarousel();
  }
}

function prevSlide() {
  if (imageModalIndex > 0) {
    imageModalIndex--;
    updateCarousel();
  }
}

carouselPrev.onclick = prevSlide;
carouselNext.onclick = nextSlide;
document.getElementById('closeImageModal').onclick = closeImageModal;
imageModalBackdrop.onclick = e => { if (e.target === imageModalBackdrop) closeImageModal(); };

let carouselTouchStartX = 0;
const carouselViewport = document.querySelector('.carousel-viewport');
carouselViewport.addEventListener('touchstart', e => { carouselTouchStartX = e.touches[0].clientX; }, { passive: true });
carouselViewport.addEventListener('touchend', e => {
  const deltaX = e.changedTouches[0].clientX - carouselTouchStartX;
  if (Math.abs(deltaX) > 50) {
    if (deltaX > 0) prevSlide(); else nextSlide();
  }
}, { passive: true });

document.addEventListener('keydown', e => {
  if (!imageModalBackdrop.classList.contains('open')) return;
  if (e.key === 'ArrowLeft') prevSlide();
  else if (e.key === 'ArrowRight') nextSlide();
  else if (e.key === 'Escape') closeImageModal();
});

// ===== js/ui.js =====
// ===== UI: Render, modals, toasts, sidebar, image viewer =====
const list = document.getElementById('spotList');
const backdrop = document.getElementById('modalBackdrop');
const sidebar = document.getElementById('sidebar');

{ esc };

function renderSpotsList() {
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


function focusSpot(id) {
  const s = spots.find(x => x.id === id);
  if (!s) return;
  setSelected(id);
  renderSpotsList();
  flyTo([s.latitude, s.longitude], 16);
  markers.get(id)?.openPopup();
  if (window.innerWidth < 640) toggleSidebar(false);
}

function showToast(message, error = false) {
  const t = document.getElementById('toast');
  t.textContent = message;
  t.classList.toggle('error', error);
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

function openModal() {
  backdrop.classList.add('open');
  setTimeout(() => document.getElementById('spotName').focus(), 50);
}

function closeModal() {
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

let touchStartY = 0;
sidebar.addEventListener('touchstart', e => { touchStartY = e.touches[0].clientY; }, { passive: true });
sidebar.addEventListener('touchmove', e => {
  if (!sidebar.classList.contains('open')) return;
  const delta = e.touches[0].clientY - touchStartY;
  if (delta > 50) toggleSidebar(false);
}, { passive: true });

function maybeOpenSidebar() {
  if (window.innerWidth < 640 && !sidebar.classList.contains('open')) {
    toggleSidebar(true);
  }
}

function openEditModal(id) {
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
  if (window.innerWidth < 640) toggleSidebar(false);
  openModal();
  setView({ lat: s.latitude, lng: s.longitude }, 18);
}

async function deleteSpotConfirm(id) {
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

function setupEventListeners() {
  document.querySelectorAll('.filter-btn').forEach(b => b.onclick = () => {
    document.querySelector('.filter-btn.active')?.classList.remove('active');
    b.classList.add('active');
    filter = b.dataset.filter;
    renderSpotsList();
  });
  var searchEl = document.getElementById('search');
  if (searchEl) searchEl.oninput = renderSpotsList;
  document.getElementById('addBtn').onclick = openModal;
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
  
  getMap().on('click', e => {
    if (window.innerWidth < 640) toggleSidebar(false);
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
      button.disabled = false; // reactivar para poder reintentar sin cerrar el modal
      return; // NO cerrar el modal ni perder los datos introducidos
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

function updateLocateButton() {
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

// ===== js/app.js =====
// ===== ENTRY POINT: GraffSpots =====
async function init() {
  initMap();
  applySavedLocation();
  await loadSpots();
  setupEventListeners();
}

document.addEventListener('DOMContentLoaded', init);

// ===== EXPOSICIÓN GLOBAL DE FUNCIONES =====
try {
  if (typeof handleImageSelect === 'function') window.handleImageSelect = handleImageSelect;
  if (typeof removeImage === 'function') window.removeImage = removeImage;
  if (typeof openImageModal === 'function') window.openImageModal = openImageModal;
  if (typeof closeImageModal === 'function') window.closeImageModal = closeImageModal;
} catch (e) { console.error('Error exponiendo globales:', e); }

})();
