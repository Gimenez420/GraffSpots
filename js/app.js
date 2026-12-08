// ===== ENTRY POINT: GraffSpots =====
import { initMap } from './map.js';
import { loadSpots } from './map.js';
import { setupEventListeners } from './ui.js';
import { applySavedLocation } from './geolocation.js';

async function init() {
  initMap();
  applySavedLocation();
  await loadSpots();
  setupEventListeners();
}

document.addEventListener('DOMContentLoaded', init);