// ===== MAPA: Leaflet setup, capas, marcadores =====
import { spots, markers, selected, setSelected } from './state.js';
import { markerIcon, popupHtml } from './markers.js';
import { getSpots } from './spots.js';
import { showToast } from './ui.js';

let map = null;
let streetTiles = null;
let imageryTiles = null;
let imageryLabels = null;
let mapMode = 'satellite';

export function initMap() {
  map = L.map('map', { zoomControl: false }).setView([41.3851, 2.1734], 13);
  
  streetTiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, zIndex: 1, attribution: '' });
  imageryTiles = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, zIndex: 1, attribution: '' });
  imageryLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, zIndex: 3, attribution: '' });
  
  imageryTiles.addTo(map);
  imageryLabels.addTo(map);
  
  return map;
}

export function getMap() { return map; }

export function setMapMode(mode) {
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

export async function loadSpots() {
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
      m.on('popupopen', () => {
        // Attach event listeners to popup buttons
        document.querySelectorAll('.popup-btn.edit').forEach(btn => {
          btn.onclick = (e) => { e.stopPropagation(); openEditModal(btn.dataset.id); };
        });
        document.querySelectorAll('.popup-btn.delete').forEach(btn => {
          btn.onclick = (e) => { e.stopPropagation(); deleteSpotConfirm(btn.dataset.id); };
        });
      });
      markers.set(s.id, m);
    }
    renderSpotsList();
  } catch (e) {
    showToast(`Error al cargar spots: ${e.message}`, true);
  }
}

export function focusSpot(id) {
  const s = spots.find(x => x.id === id);
  if (!s) return;
  setSelected(id);
  renderSpotsList();
  map.flyTo([s.latitude, s.longitude], 16, { duration: .45 });
  markers.get(id)?.openPopup();
}

export function updateSpotMarker(spot) {
  const oldMarker = markers.get(spot.id);
  if (oldMarker) map.removeLayer(oldMarker);
  const newMarker = L.marker([spot.latitude, spot.longitude], { icon: markerIcon(spot) })
    .addTo(map)
    .bindPopup(popupHtml(spot));
  newMarker.on('click', () => { setSelected(spot.id); renderSpotsList(); });
  newMarker.on('popupopen', () => {
    document.querySelectorAll('.popup-btn.edit').forEach(btn => {
      btn.onclick = (e) => { e.stopPropagation(); openEditModal(btn.dataset.id); };
    });
    document.querySelectorAll('.popup-btn.delete').forEach(btn => {
      btn.onclick = (e) => { e.stopPropagation(); deleteSpotConfirm(btn.dataset.id); };
    });
  });
  markers.set(spot.id, newMarker);
}

export function removeSpotMarker(id) {
  const m = markers.get(id);
  if (m) map.removeLayer(m);
  markers.delete(id);
}

export function flyTo(latlng, zoom = 16) {
  map.flyTo(latlng, zoom, { duration: .45 });
}

export function setView(latlng, zoom) {
  map.setView(latlng, zoom);
}

export function invalidateSize() {
  map.invalidateSize();
}

import { renderSpotsList } from './ui.js';