// ===== GEOLOCALIZACIÓN: GPS, watchPosition, permisos =====
import { 
  userMarker, accuracyCircle, watchId, centerOnNextFix,
  setUserMarker, setAccuracyCircle, setWatchId, setCenterOnNextFix,
  locationPermissionDenied, locationRequested,
  setLocationPermissionDenied, setLocationRequested
} from './state.js';
import { getMap, flyTo } from './map.js';
import { showToast, updateLocateButton } from './ui.js';
import { saveLocation, loadSavedLocation } from './storage.js';

export function updateUserLocation(position) {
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

export function locationError(error) {
  if (error.code === 1) { // PERMISSION_DENIED
    if (watchId !== null) { navigator.geolocation.clearWatch(watchId); setWatchId(null); }
    setLocationPermissionDenied(true);
    updateLocateButton();
    showToast('Permiso de ubicación denegado. Actívalo en ajustes del navegador.', true);
  } else if (!userMarker) {
    showToast('Esperando señal GPS...', false);
  }
}

export async function requestLocationPermission() {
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

export function startLocationTracking() {
  if (!navigator.geolocation || watchId !== null) return;
  setCenterOnNextFix(true);
  setWatchId(navigator.geolocation.watchPosition(updateUserLocation, locationError, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }));
}

export function stopLocationTracking() {
  if (watchId !== null) { navigator.geolocation.clearWatch(watchId); setWatchId(null); }
}

export function refreshLocation() {
  if (!navigator.geolocation) { showToast('Sin geolocalización', true); return; }
  navigator.geolocation.getCurrentPosition(updateUserLocation, locationError, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
  showToast('Obteniendo ubicación precisa...');
}

export function applySavedLocation() {
  const savedLoc = loadSavedLocation();
  if (savedLoc) {
    const map = getMap();
    map.setView([savedLoc.lat, savedLoc.lng], 16);
    setCenterOnNextFix(false);
  }
}