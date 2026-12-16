// ===== MANEJO DE IMÁGENES =====
import { selectedImages, setSelectedImages, pushSelectedImage, spliceSelectedImages } from './state.js';
import { showToast } from './ui.js';

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function handleImageSelect(input) {
  const files = Array.from(input.files);
  if (files.length === 0) return;
  if (selectedImages.length + files.length > 5) {
    showToast('Máximo 5 imágenes por spot', true);
    input.value = '';
    return;
  }
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;
    try {
      const base64 = await fileToBase64(file);
      pushSelectedImage(base64);
      renderImagePreview();
    } catch (e) {
      console.error('Error leyendo imagen:', e);
    }
  }
  input.value = '';
}

export function renderImagePreview() {
  const container = document.getElementById('imagePreview');
  container.innerHTML = selectedImages.map((src, i) => `
    <div class="image-preview-item">
      <img src="${src}" alt="preview">
      <button type="button" onclick="removeImage(${i})">×</button>
    </div>
  `).join('');
}

export function removeImage(index) {
  spliceSelectedImages(index, 1);
  renderImagePreview();
}

export function clearSelectedImages() {
  setSelectedImages([]);
  renderImagePreview();
}

// Exponer en window las funciones usadas por handlers inline del HTML
// (los módulos ES no crean globales automáticamente)
window.handleImageSelect = handleImageSelect;
window.removeImage = removeImage;
