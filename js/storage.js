// ===== LOCALSTORAGE: Última ubicación conocida =====
export function loadSavedLocation() {
  try {
    const saved = localStorage.getItem('graffspots:lastLocation');
    if (saved) {
      const { lat, lng, timestamp } = JSON.parse(saved);
      if (Date.now() - timestamp < 7 * 24 * 60 * 60 * 1000) return { lat, lng };
    }
  } catch (e) {}
  return null;
}

export function saveLocation(lat, lng) {
  try { localStorage.setItem('graffspots:lastLocation', JSON.stringify({ lat, lng, timestamp: Date.now() })); } catch (e) {}
}