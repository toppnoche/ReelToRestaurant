/**
 * EazyDiner ShareReel — Dashboard JavaScript
 * Handles form submission, saved items display, and UI interactions.
 */

const API = {
    share: '/api/reels/share',
    saved: '/api/saved',
    popular: '/api/popular',
    delete: (id) => `/api/saved/${id}`,
};

// ── DOM refs ────────────────────────────────────────────────

const form = document.getElementById('reelForm');
const urlInput = document.getElementById('reelUrl');
const submitBtn = document.getElementById('submitBtn');
const btnText = submitBtn.querySelector('.btn-text');
const btnLoader = submitBtn.querySelector('.btn-loader');
const resultCard = document.getElementById('resultCard');
const errorCard = document.getElementById('errorCard');
const errorMsg = document.getElementById('errorMsg');
const savedGrid = document.getElementById('savedGrid');
const emptyState = document.getElementById('emptyState');
const refreshBtn = document.getElementById('refreshBtn');
const popularSection = document.getElementById('popularSection');
const popularGrid = document.getElementById('popularGrid');

// ── Share a reel ────────────────────────────────────────────

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = urlInput.value.trim();
    if (!url) return;

    setLoading(true);
    hideCards();

    try {
        const res = await fetch(API.share, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reel_url: url, user_id: 1 }),
        });

        const data = await res.json();

        if (!res.ok) {
            throw new Error(data.detail || 'Processing failed');
        }

        showResult(data);
        loadSavedItems();
        loadPopular();
        urlInput.value = '';
    } catch (err) {
        showError(err.message);
    } finally {
        setLoading(false);
    }
});

// ── Load saved items ────────────────────────────────────────

async function loadSavedItems() {
    try {
        const res = await fetch(`${API.saved}?user_id=1`);
        const data = await res.json();
        renderSavedItems(data.saved_items || []);
    } catch (err) {
        console.error('Failed to load saved items:', err);
    }
}

// ── Load popular restaurants ────────────────────────────────

async function loadPopular() {
    try {
        const res = await fetch(`${API.popular}?user_id=1`);
        const data = await res.json();
        renderPopular(data.popular_restaurants || []);
    } catch (err) {
        console.error('Failed to load popular:', err);
    }
}

// ── Delete a saved item ─────────────────────────────────────

async function deleteSaved(id) {
    try {
        await fetch(API.delete(id), { method: 'DELETE' });
        loadSavedItems();
    } catch (err) {
        console.error('Failed to delete:', err);
    }
}

// ── Render helpers ──────────────────────────────────────────

function showResult(data) {
    const rest = data.restaurant || {};
    document.getElementById('resultRestaurant').textContent = rest.name || 'Unknown Restaurant';
    document.getElementById('resultCity').textContent = rest.city ? `📍 ${rest.city}` : '';

    // Show address only if extracted from the reel
    const addr = rest.extracted_address || '';
    document.getElementById('resultAddress').textContent = addr ? `📍 ${addr}` : '';

    const dishesEl = document.getElementById('resultDishes');
    dishesEl.innerHTML = '';
    (data.dishes || []).forEach(d => {
        const tag = document.createElement('span');
        tag.className = 'dish-tag';
        tag.textContent = d;
        dishesEl.appendChild(tag);
    });

    const meta = [];
    if (rest.eazydiner_id) meta.push(`EazyDiner ID: ${rest.eazydiner_id}`);
    if (data.source_signals?.length) meta.push(`Sources: ${data.source_signals.join(', ')}`);
    if (rest.match_confidence) meta.push(`Confidence: ${(rest.match_confidence).toFixed(0)}%`);
    document.getElementById('resultMeta').textContent = meta.join(' · ');

    resultCard.hidden = false;
}

function showError(msg) {
    errorMsg.textContent = `❌ ${msg}`;
    errorCard.hidden = false;
}

function hideCards() {
    resultCard.hidden = true;
    errorCard.hidden = true;
}

function setLoading(on) {
    submitBtn.disabled = on;
    btnText.hidden = on;
    btnLoader.hidden = !on;
}

function renderSavedItems(items) {
    // Clear current grid except empty state
    savedGrid.querySelectorAll('.saved-card').forEach(c => c.remove());

    if (items.length === 0) {
        emptyState.hidden = false;
        return;
    }

    emptyState.hidden = true;

    items.forEach((item, i) => {
        const card = document.createElement('div');
        card.className = 'saved-card';
        card.style.animationDelay = `${i * 0.06}s`;

        const eazyBadge = item.eazydiner_id
            ? `<span class="eazydiner-badge" title="Click to view ID" onclick="this.textContent = this.textContent === '✓ EazyDiner' ? 'ID: ${item.eazydiner_id}' : '✓ EazyDiner'">✓ EazyDiner</span>`
            : '';

        const countBadge = item.save_count > 1
            ? `<span class="count-badge">📌 ${item.save_count}x saved</span>`
            : '';

        const dishesHtml = (item.dishes || [])
            .map(d => `<span class="dish-tag">${escHtml(d)}</span>`)
            .join('');

        card.innerHTML = `
            <div class="restaurant-name">${escHtml(item.restaurant_name || 'Unknown')}${eazyBadge}${countBadge}</div>
            <div class="restaurant-city">
                ${item.city ? '📍 ' + escHtml(item.city) : ''}
            </div>
            <div class="restaurant-address">
                ${item.extracted_address ? '📍 ' + escHtml(item.extracted_address) : ''}
            </div>
            <div class="card-dishes">${dishesHtml}</div>
            <div class="card-footer">
                <span class="creator-tag">${item.creator ? '@' + escHtml(item.creator) : ''} · ${formatDate(item.saved_at)}</span>
                <button class="delete-btn" onclick="deleteSaved(${item.id})" title="Remove">🗑️</button>
            </div>
        `;
        savedGrid.appendChild(card);
    });
}

function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function escHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
}

// ── Refresh button ──────────────────────────────────────────

refreshBtn.addEventListener('click', () => {
    refreshBtn.classList.add('spinning');
    loadSavedItems();
    loadPopular();
    setTimeout(() => refreshBtn.classList.remove('spinning'), 500);
});

// ── Render popular restaurants ──────────────────────────────

function renderPopular(items) {
    popularGrid.innerHTML = '';

    if (items.length === 0) {
        popularSection.hidden = true;
        return;
    }

    popularSection.hidden = false;

    items.forEach((item, i) => {
        const card = document.createElement('div');
        card.className = 'popular-card';
        card.style.animationDelay = `${i * 0.06}s`;

        const eazyBadge = item.eazydiner_id
            ? `<span class="eazydiner-badge" title="Click to view ID" onclick="this.textContent = this.textContent === '✓ EazyDiner' ? 'ID: ${item.eazydiner_id}' : '✓ EazyDiner'">✓ EazyDiner</span>`
            : '';

        const countBadge = `<span class="count-badge">🔥 ${item.save_count}x saved</span>`;

        const dishesHtml = (item.dishes || [])
            .map(d => `<span class="dish-tag">${escHtml(d)}</span>`)
            .join('');

        card.innerHTML = `
            <div class="restaurant-name">${escHtml(item.restaurant_name || 'Unknown')}${eazyBadge}${countBadge}</div>
            <div class="restaurant-city">
                ${item.city ? '📍 ' + escHtml(item.city) : ''}
            </div>
            <div class="restaurant-address">
                ${item.extracted_address ? '📍 ' + escHtml(item.extracted_address) : ''}
            </div>
            <div class="card-dishes">${dishesHtml}</div>
        `;
        popularGrid.appendChild(card);
    });
}

// ── Initial load ────────────────────────────────────────────

loadSavedItems();
loadPopular();
