// ===== IMAGE VIEWER MODAL: Carrusel full-screen =====
import { spots } from './state.js';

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

export function openImageModal(spotId) {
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

export function closeImageModal() {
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
// Exponer en window para los onclick inline del HTML
window.openImageModal = openImageModal;
window.closeImageModal = closeImageModal;
