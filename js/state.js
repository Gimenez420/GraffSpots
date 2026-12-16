// ===== ESTADO GLOBAL DE LA APP =====
export let spots = [];
export let markers = new Map();
export let filter = 'todos';
export let selected = null;
export let picked = null;
export let pickMarker = null;
export let userMarker = null;
export let accuracyCircle = null;
export let watchId = null;
export let centerOnNextFix = true;
export let pickAccuracyCircle = null;
export let editingId = null;
export let selectedImages = [];
export let locationPermissionDenied = false;
export let locationRequested = false;

export function setSpots(newSpots) { spots = newSpots; }
export function setFilter(newFilter) { filter = newFilter; }
export function setSelected(id) { selected = id; }
export function setPicked(latlng) { picked = latlng; }
export function setPickMarker(marker) { pickMarker = marker; }
export function setUserMarker(marker) { userMarker = marker; }
export function setAccuracyCircle(circle) { accuracyCircle = circle; }
export function setWatchId(id) { watchId = id; }
export function setCenterOnNextFix(val) { centerOnNextFix = val; }
export function setPickAccuracyCircle(circle) { pickAccuracyCircle = circle; }
export function setEditingId(id) { editingId = id; }
export function setSelectedImages(images) { selectedImages = images; }
export function pushSelectedImage(img) { selectedImages.push(img); }
export function spliceSelectedImages(index, count) { selectedImages.splice(index, count); }
export function setLocationPermissionDenied(val) { locationPermissionDenied = val; }
export function setLocationRequested(val) { locationRequested = val; }
export function getSelectedImages() { return selectedImages; }
