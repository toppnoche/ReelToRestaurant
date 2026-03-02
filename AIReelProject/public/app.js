const API_USER_ID = 1;

const saveForm = document.getElementById('saveForm');
const reelUrlInput = document.getElementById('reelUrl');
const message = document.getElementById('message');
const savedList = document.getElementById('savedList');
const popularList = document.getElementById('popularList');
const foodImages = [
  'https://b.zmtcdn.com/data/pictures/2/18289242/2fd5c943d0a52b9ebcbb50c674b8ca8c.jpg',
  'https://images.unsplash.com/photo-1550547660-d9450f859349',
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c',
  'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38',
  'https://images.unsplash.com/photo-1555939594-58d7cb561ad1',
  'https://images.unsplash.com/photo-1482049016688-2d3e1b311543',
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836'
];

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
  const seed = (item.eazydiner_id || item.restaurant_name || 'eazyreel')
    .toString()
    .split('')
    .reduce((a, c) => a + c.charCodeAt(0), 0);
  return foodImages[seed % foodImages.length];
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
          <img src="${item.image_url || fallbackImageFor(item)}" alt="${item.restaurant_name}" loading="lazy" />
          <span class="deal-chip">% ${dealFor(item)}</span>
        </div>
        <div class="restaurant-meta">
          <h3 class="restaurant-name">${item.restaurant_name}</h3>
          <span class="rating">★ ${ratingFor(item)}</span>
          ${item.extracted_address ? `<div class="address-text">📍 ${item.extracted_address}</div>` : ''}
        </div>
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
  // Handle backend response structure (grouped items)
  const items = data.saved_items || [];
  renderRestaurantCards(items, { target: savedList, allowDelete: true });
}

async function fetchPopular() {
  const response = await fetch(`/api/popular?user_id=${API_USER_ID}`);
  if (!response.ok) throw new Error('Failed to load popular restaurants');
  const data = await response.json();
  // Handle backend response structure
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
