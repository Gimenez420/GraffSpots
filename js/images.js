// ===== MANEJO DE IMÁGENES =====
import { pushSelectedImage, spliceSelectedImages, setSelectedImages, getSelectedImages } from './state.js';
import { showToast } from './ui.js';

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

export { fileToBase64, compressImage, handleImageSelect, renderImagePreview, removeImage, clearSelectedImages };

// Exposición global para handlers inline del HTML (onchange="handleImageSelect(this)")
if (typeof window !== 'undefined') {
  window.handleImageSelect = handleImageSelect;
  window.removeImage = removeImage;
}
