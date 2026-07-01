import { createIcons, icons } from 'lucide';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://akqjunkcatkuzfohiwhw.supabase.co';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_848uNn193DiZtRe2d4K4OQ_DssRZo0U';
const supabase = createClient(supabaseUrl, supabaseKey);

let selectedItems = [];
let currentGallery = [];
let currentGalleryIdx = 0;
const WHATSAPP_NUMBER = '244923000000';
const isPT = window.location.pathname.includes('/pt/');

document.addEventListener('DOMContentLoaded', () => {
  createIcons({ icons });
  handleTheme();
  loadStoreData();
  setupSearch();
  setupCart();
  setupLightbox();
});

async function loadStoreData() {
  const grid = document.getElementById('portfolio-grid');
  if (!grid) return;

  try {
    const { data: products, error } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !products || products.length === 0) {
      renderProducts(getFallbackData());
    } else {
      renderProducts(products);
      checkPromotions(products);
    }
  } catch (err) {
    renderProducts(getFallbackData());
  }
}

function checkPromotions(products) {
  const now = new Date();
  const activePromos = products.filter(p => {
    if (!p.on_sale || !p.promo_start || !p.promo_end) return false;
    return now >= new Date(p.promo_start) && now <= new Date(p.promo_end);
  });

  if (activePromos.length > 0) {
    const ticker = document.getElementById('promo-ticker');
    const maxDiscount = Math.max(...activePromos.map(p => {
      if (p.price > 0 && p.discount_price > 0) {
        return Math.round(((p.price - p.discount_price) / p.price) * 100);
      }
      return 0;
    }));
    
    document.getElementById('max-discount').textContent = maxDiscount;
    document.getElementById('max-discount-2').textContent = maxDiscount;
    ticker.classList.remove('hidden');
  }
}

function renderProducts(items) {
  const grid = document.getElementById('portfolio-grid');
  grid.innerHTML = '';

  items.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = 'masonry-item group relative overflow-hidden rounded-3xl bg-gray-100 dark:bg-abdel-gray cursor-pointer fade-in-up';
    card.dataset.keywords = (item.keywords || '').toLowerCase();
    
    const title = isPT ? (item.title_pt || item.title) : item.title;
    const isPromo = isItemInPromo(item);
    const priceDisplay = formatPrice(item, isPromo);

    card.innerHTML = `
      <div class="relative overflow-hidden">
        <img src="${item.image_url}" alt="${title}" class="w-full h-auto object-cover transition-transform duration-700 group-hover:scale-105 rounded-3xl main-img">
        
        ${isPromo ? `<div class="absolute top-4 left-4 bg-yellow-400 text-black text-[9px] font-black px-3 py-1 rounded-full z-20 uppercase shadow-lg">Sale</div>` : ''}
        ${item.is_pack ? `<div class="absolute top-4 left-4 bg-black text-white text-[9px] font-black px-3 py-1 rounded-full z-20 uppercase shadow-lg ${isPromo ? 'mt-8' : ''}">Pack</div>` : ''}

        <button class="select-btn absolute top-4 right-4 z-20 bg-white/20 backdrop-blur-md p-2.5 rounded-full opacity-0 group-hover:opacity-100 transition-all hover:bg-white hover:text-black shadow-lg" data-id="${item.id}">
          <i data-lucide="plus" class="w-4 h-4"></i>
        </button>

        <div class="overlay-controls absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent p-6 opacity-0 translate-y-4 transition-all duration-300">
          <div class="flex justify-between items-end mb-4">
            <div class="flex-1 mr-2">
              <h3 class="text-white font-bold text-sm line-clamp-1">${title}</h3>
              <div class="flex items-center gap-2 mt-1">
                ${priceDisplay}
              </div>
            </div>
          </div>
          <button class="order-now-btn w-full bg-white text-black text-[10px] font-bold uppercase py-3 rounded-full hover:scale-105 active:scale-95 transition-transform">
            ${isPT ? 'Encomendar Agora' : 'Order Now'}
          </button>
        </div>
      </div>
    `;

    card.querySelector('.main-img').onclick = () => {
      const gallery = item.is_pack && item.gallery_images ? [item.image_url, ...item.gallery_images] : [item.image_url];
      openLightbox(gallery);
    };

    card.querySelector('.order-now-btn').onclick = (e) => {
      e.stopPropagation();
      sendToWhatsApp([{ title, url: item.image_url, price: isPromo ? item.discount_price : item.price }]);
    };

    card.querySelector('.select-btn').onclick = (e) => {
      e.stopPropagation();
      toggleSelectItem(item, card.querySelector('.select-btn'), isPromo);
    };

    grid.appendChild(card);
  });
  
  createIcons({ icons });
  observeElements();
}

function isItemInPromo(item) {
  if (!item.on_sale || !item.promo_start || !item.promo_end) return false;
  const now = new Date();
  return now >= new Date(item.promo_start) && now <= new Date(item.promo_end);
}

function formatPrice(item, isPromo) {
  if (!item.price || item.price <= 0) return `<span class="text-white/40 text-[10px]">Price on request</span>`;
  
  if (isPromo && item.discount_price > 0) {
    return `
      <span class="text-white font-bold text-xs">$${item.discount_price}</span>
      <span class="text-white/40 text-[9px] line-through">$${item.price}</span>
    `;
  }
  return `<span class="text-white font-bold text-xs">$${item.price}</span>`;
}

function setupLightbox() {
  const modal = document.getElementById('lightbox-modal');
  const closeBtn = document.getElementById('close-lightbox');
  const prevBtn = document.getElementById('prev-img');
  const nextBtn = document.getElementById('next-img');

  closeBtn.onclick = () => modal.classList.add('hidden');
  modal.onclick = (e) => { if(e.target === modal) modal.classList.add('hidden'); };

  prevBtn.onclick = () => navigateGallery(-1);
  nextBtn.onclick = () => navigateGallery(1);

  document.addEventListener('keydown', (e) => {
    if (modal.classList.contains('hidden')) return;
    if (e.key === 'Escape') modal.classList.add('hidden');
    if (e.key === 'ArrowLeft') navigateGallery(-1);
    if (e.key === 'ArrowRight') navigateGallery(1);
  });
}

function openLightbox(gallery) {
  currentGallery = gallery;
  currentGalleryIdx = 0;
  updateLightboxImage();
  
  const modal = document.getElementById('lightbox-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');

  const navBtns = [document.getElementById('prev-img'), document.getElementById('next-img'), document.getElementById('pack-indicator')];
  navBtns.forEach(el => {
    if (gallery.length > 1) el.classList.remove('hidden');
    else el.classList.add('hidden');
  });
}

function navigateGallery(direction) {
  currentGalleryIdx = (currentGalleryIdx + direction + currentGallery.length) % currentGallery.length;
  updateLightboxImage();
}

function updateLightboxImage() {
  const img = document.getElementById('lightbox-img');
  const currentIdxEl = document.getElementById('current-idx');
  const totalIdxEl = document.getElementById('total-idx');
  
  img.src = currentGallery[currentGalleryIdx];
  currentIdxEl.textContent = currentGalleryIdx + 1;
  totalIdxEl.textContent = currentGallery.length;
}

function toggleSelectItem(item, btn, isPromo) {
  const index = selectedItems.findIndex(i => i.id === item.id);
  const title = isPT ? (item.title_pt || item.title) : item.title;
  const price = isPromo ? item.discount_price : item.price;

  if (index === -1) {
    selectedItems.push({ id: item.id, title, url: item.image_url, price });
    btn.classList.add('bg-green-500', 'text-white', 'opacity-100');
    btn.innerHTML = '<i data-lucide="check" class="w-4 h-4"></i>';
  } else {
    selectedItems.splice(index, 1);
    btn.classList.remove('bg-green-500', 'text-white');
    btn.innerHTML = '<i data-lucide="plus" class="w-4 h-4"></i>';
  }
  updateCartUI();
  createIcons({ icons });
}

function updateCartUI() {
  const cart = document.getElementById('floating-cart');
  const count = document.getElementById('cart-count');
  count.textContent = selectedItems.length;
  if (selectedItems.length > 0) cart.classList.remove('translate-y-20', 'opacity-0', 'scale-0');
  else cart.classList.add('translate-y-20', 'opacity-0', 'scale-0');
}

function setupCart() {
  document.getElementById('checkout-whatsapp').onclick = () => sendToWhatsApp(selectedItems);
}

function sendToWhatsApp(items) {
  const intro = isPT ? "Olá Abdel Design! Gostaria de encomendar estes PSDs:" : "Hello Abdel Design! I want to order these PSDs:";
  let total = 0;
  const list = items.map(i => {
    total += Number(i.price || 0);
    return `• ${i.title} ($${i.price || '?'})%0A  Link: ${i.url}`;
  }).join('%0A%0A');
  
  const totalMsg = total > 0 ? `%0A%0A*Total: $${total.toFixed(2)}*` : "";
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${intro}%0A%0A${list}${totalMsg}`;
  window.open(url, '_blank');
}

function setupSearch() {
  const searchInput = document.getElementById('psd-search');
  searchInput?.addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase();
    document.querySelectorAll('.masonry-item').forEach(card => {
      const title = card.querySelector('h3').textContent.toLowerCase();
      const keywords = card.dataset.keywords;
      card.style.display = (title.includes(term) || keywords.includes(term)) ? 'inline-block' : 'none';
    });
  });
}

function handleTheme() {
  const btn = document.getElementById('theme-toggle');
  if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.classList.add('dark');
  }
  btn.onclick = () => {
    document.documentElement.classList.toggle('dark');
    localStorage.theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    setTimeout(() => createIcons({ icons }), 50);
  };
}

function observeElements() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => { if (entry.isIntersecting) entry.target.classList.add('visible'); });
  }, { threshold: 0.1 });
  document.querySelectorAll('.fade-in-up').forEach(el => observer.observe(el));
}

function getFallbackData() {
  return [
    { id: 'f1', title: 'Burger King Flyer', title_pt: 'Flyer Burger King', image_url: 'https://images.unsplash.com/photo-1594179047519-f347310d3322?q=80&w=800', price: 15, keywords: 'burger, food, fastfood' },
    { id: 'f2', title: 'Social Media Pack', title_pt: 'Pack Redes Sociais', image_url: 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?q=80&w=800', price: 45, is_pack: true, keywords: 'pack, social media, instagram' }
  ];
}
