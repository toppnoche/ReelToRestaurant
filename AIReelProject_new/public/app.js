const API_USER_ID = 1;

const saveForm = document.getElementById('saveForm');
const reelUrlInput = document.getElementById('reelUrl');
const message = document.getElementById('message');
const savedList = document.getElementById('savedList');
const popularList = document.getElementById('popularList');
const foodImages = [
  'https://images.unsplash.com/photo-1550547660-d9450f859349',
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c',
  'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38',
  'https://images.unsplash.com/photo-1555939594-58d7cb561ad1',
  'https://images.unsplash.com/photo-1482049016688-2d3e1b311543',
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836',
  'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d',
  'https://images.unsplash.com/photo-1563379926898-05f4575a45d8',
  'https://images.unsplash.com/photo-1525609004556-c46c7d6cf023',
  'https://images.unsplash.com/photo-1512621776951-a57141f2eefd',
  'https://images.unsplash.com/photo-1414235077428-338989a2e8c0',
  'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe',
  'https://images.unsplash.com/photo-1493770348161-369560ae357d',
  'https://images.unsplash.com/photo-1467003909585-2f8a72700288',
  'https://images.unsplash.com/photo-1551183053-bf91a1d81141',
  'https://images.unsplash.com/photo-1476224203421-9ac39bcb3327'
];

// Stateful tracker to guarantee up to 16 completely unique images
const assignedImages = {};
let nextImageIndex = 0;

function setMessage(text, isError = false) {
  message.textContent = text;
  message.style.color = isError ? '#b93d0d' : '#14692a';
}

function ratingFor(item, fallback = 4.2) {
  if (item && item.rating !== undefined && item.rating !== null && !Number.isNaN(Number(item.rating))) {
    return Number(item.rating).toFixed(1);
  }
  const seed = (item.eazydiner_id || item.restaurant_name || '')
    .toString()
    .split('')
    .reduce((a, c) => a + c.charCodeAt(0), 0);
  const score = 4.0 + (seed % 7) / 10;
  return score.toFixed(1) || fallback.toFixed(1);
}

function dealFor(item) {
  const base = 10 + ((item.save_count || 1) * 5);
  const capped = Math.min(base, 35);
  return `${capped}% Off + 25% Off`;
}

function fallbackImageFor(item) {
  const seedStr = (item.eazydiner_id || item.restaurant_name || 'eazyreel').toString();

  // If we already assigned a unique image to this restaurant, reuse it
  if (assignedImages[seedStr]) {
    return assignedImages[seedStr];
  }

  // Otherwise, take the next unique image in the array
  const img = foodImages[nextImageIndex];

  // Save the mapping so "Popular" and "Saved" sections match
  assignedImages[seedStr] = img;

  // Advance the index (wraps around perfectly after 16 unique restaurants)
  nextImageIndex = (nextImageIndex + 1) % foodImages.length;

  return img;
}

function isAllowedCardImage(url) {
  return Boolean(url);
}

function cardImageFor(item) {
  if (isAllowedCardImage(item.image_url)) return item.image_url;
  return fallbackImageFor(item);
}

function dishesText(item) {
  if (!item || !Array.isArray(item.dishes) || !item.dishes.length) return 'Not available';
  return item.dishes.slice(0, 3).join(', ');
}

function renderRestaurantCards(items, { target, allowDelete }) {
  if (!items.length) {
    target.innerHTML = '<p class="empty">No restaurants found yet. Save a reel to populate this list.</p>';
    return;
  }

  target.innerHTML = items
    .map(item => `
      <article class="restaurant-card">
        <div class="image-wrap">
          <img src="${cardImageFor(item)}" alt="${item.restaurant_name}" loading="lazy" />
          <span class="deal-chip">% ${dealFor(item)}</span>
        </div>
        <div class="restaurant-meta">
          <h3 class="restaurant-name">${item.restaurant_name}</h3>
          <span class="rating">★ ${ratingFor(item)}</span>
        </div>
        ${!allowDelete ? `<p class="dish-line"><strong>Popular dishes:</strong> ${dishesText(item)}</p>` : ''}
        ${allowDelete ? `<div class="card-actions"><button class="delete-btn" data-id="${item.id}">Delete</button></div>` : ''}
      </article>
    `)
    .join('');

  if (allowDelete) {
    target.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        await deleteSavedItem(Number(btn.dataset.id));
      });
    });
  }
}

async function fetchSaved() {
  const response = await fetch(`/api/saved?user_id=${API_USER_ID}`);
  if (!response.ok) throw new Error('Failed to load saved restaurants');
  const data = await response.json();
  const items = data.saved_items || [];
  renderRestaurantCards(items, { target: savedList, allowDelete: true });
}

async function fetchPopular() {
  const response = await fetch(`/api/popular?user_id=${API_USER_ID}`);
  if (!response.ok) throw new Error('Failed to load popular restaurants');
  const data = await response.json();
  const items = data.popular_restaurants || [];
  renderRestaurantCards(items, { target: popularList, allowDelete: false });
}

async function deleteSavedItem(id) {
  try {
    const response = await fetch(`/api/saved/${id}?user_id=${API_USER_ID}`, {
      method: 'DELETE'
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.message || 'Delete failed');
    }

    setMessage('Saved item deleted.');
    await Promise.all([fetchSaved(), fetchPopular()]);
  } catch (error) {
    setMessage(error.message, true);
  }
}

saveForm.addEventListener('submit', async event => {
  event.preventDefault();
  const reel_url = reelUrlInput.value.trim();

  if (!reel_url) {
    setMessage('Please enter a reel URL.', true);
    return;
  }

  try {
    setMessage('Extracting reel signals and saving...');
    const response = await fetch('/api/reels/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reel_url })
    });

    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Unable to save reel');

    setMessage(`Saved: ${result.restaurant.name} (${result.reel_id})`);
    reelUrlInput.value = '';
    await Promise.all([fetchSaved(), fetchPopular()]);
  } catch (error) {
    setMessage(error.message, true);
  }
});

Promise.all([fetchSaved(), fetchPopular()]).catch(error => {
  setMessage(error.message, true);
});
