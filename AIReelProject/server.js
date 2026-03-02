const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'saves.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

const restaurantsSeed = [
  {
    name: 'Masala Cafe',
    city: 'Delhi NCR',
    extracted_address: '4th Floor, Ardee Mall, Sector 52, Gurgaon',
    eazydiner_address: '4th Floor, Ardee Mall, Ardee City, Sector 52, Gurugram, Haryana',
    eazydiner_id: 663231,
    rating: 4.2,
    match_confidence: 79.0,
    dishes: ['Butter Chicken', 'Dal Makhani'],
    creator: 'Karan Malik',
    image_tag: 'north-indian-restaurant'
  },
  {
    name: 'Coastal Spice House',
    city: 'Mumbai',
    extracted_address: 'Linking Road, Bandra West',
    eazydiner_address: 'Shop 8, Linking Road, Bandra West, Mumbai, Maharashtra',
    eazydiner_id: 774102,
    rating: 4.2,
    match_confidence: 83.0,
    dishes: ['Prawn Ghee Roast', 'Neer Dosa'],
    creator: 'Ananya Vlogs',
    image_tag: 'seafood-restaurant'
  },
  {
    name: 'The Charcoal Table',
    city: 'Bengaluru',
    extracted_address: '100 Feet Road, Indiranagar',
    eazydiner_address: '12, 100 Feet Road, Indiranagar, Bengaluru, Karnataka',
    eazydiner_id: 921004,
    rating: 4.2,
    match_confidence: 88.0,
    dishes: ['Smoked Lamb Chops', 'Truffle Kulcha'],
    creator: 'FoodRadar',
    image_tag: 'fine-dining-restaurant'
  }
];

function ensureDataFile() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, '[]', 'utf8');
  }
}

function readData() {
  ensureDataFile();
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeData(records) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(records, null, 2), 'utf8');
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(payload));
}

function sendStatic(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentTypes = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml'
  };

  fs.readFile(filePath, (err, data) => {
    if (err) {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }
    res.writeHead(200, {
      'Content-Type': contentTypes[ext] || 'application/octet-stream',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(data);
  });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 1e6) {
        reject(new Error('Payload too large'));
        req.socket.destroy();
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
  });
}

function buildReelId(reelUrl) {
  try {
    const parsed = new URL(reelUrl);
    const chunks = parsed.pathname.split('/').filter(Boolean);
    const reelToken = chunks[chunks.length - 1] || 'DUN9D_AEkP4';
    return reelToken.slice(0, 12);
  } catch {
    return 'DUN9D_AEkP4';
  }
}

function pickRestaurant(reelUrl) {
  const checksum = reelUrl.split('').reduce((sum, c) => sum + c.charCodeAt(0), 0);
  return restaurantsSeed[checksum % restaurantsSeed.length];
}

async function fetchJsonWithTimeout(url, timeoutMs = 3500) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function generateRestaurantImageUrl(restaurantName, city, reelId, imageTag = 'restaurant-food') {
  const uniqueSeed = `${Date.now()}-${Math.floor(Math.random() * 100000)}-${reelId}`;
  const randomRecipeId = Math.floor(Math.random() * 50) + 1;
  const dummyRecipe = await fetchJsonWithTimeout(`https://dummyjson.com/recipes/${randomRecipeId}`);
  if (dummyRecipe && dummyRecipe.image) {
    return `${dummyRecipe.image}?v=${encodeURIComponent(uniqueSeed)}`;
  }

  const mealDb = await fetchJsonWithTimeout('https://www.themealdb.com/api/json/v1/1/random.php');
  if (mealDb && Array.isArray(mealDb.meals) && mealDb.meals[0] && mealDb.meals[0].strMealThumb) {
    return `${mealDb.meals[0].strMealThumb}?v=${encodeURIComponent(uniqueSeed)}`;
  }

  const foodish = await fetchJsonWithTimeout('https://foodish-api.com/api/');
  if (foodish && foodish.image) {
    return `${foodish.image}?v=${encodeURIComponent(uniqueSeed)}`;
  }

  const query = encodeURIComponent(`${restaurantName} ${city} restaurant food ${imageTag}`);
  return `https://source.unsplash.com/random/900x600/?${query}&sig=${encodeURIComponent(uniqueSeed)}`;
}

async function extractImageFromReelUrl(reelUrl, reelId) {
  const uniqueSeed = `${Date.now()}-${Math.floor(Math.random() * 100000)}-${reelId}`;

  const noEmbed = await fetchJsonWithTimeout(
    `https://noembed.com/embed?url=${encodeURIComponent(reelUrl)}`
  );
  if (noEmbed && noEmbed.thumbnail_url) {
    return `${noEmbed.thumbnail_url}${noEmbed.thumbnail_url.includes('?') ? '&' : '?'}v=${encodeURIComponent(uniqueSeed)}`;
  }

  const microlink = await fetchJsonWithTimeout(
    `https://api.microlink.io/?url=${encodeURIComponent(reelUrl)}&screenshot=true&meta=false`
  );
  if (microlink && microlink.status === 'success' && microlink.data) {
    if (microlink.data.screenshot && microlink.data.screenshot.url) {
      return microlink.data.screenshot.url;
    }
    if (microlink.data.image && microlink.data.image.url) {
      return microlink.data.image.url;
    }
  }

  return null;
}

function mapToDeduped(records) {
  const grouped = new Map();

  records.forEach(item => {
    const key = item.eazydiner_id || `${item.restaurant_name}|${item.city}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        id: item.id,
        restaurant_name: item.restaurant_name,
        city: item.city,
        eazydiner_address: item.eazydiner_address,
        extracted_address: item.extracted_address,
        eazydiner_id: item.eazydiner_id,
        rating: item.rating ?? 4.2,
        save_count: 0,
        dishes: new Set(),
        creator: item.creator,
        saved_at: item.saved_at,
        image_url: item.image_url || 'https://cdn.dummyjson.com/recipe-images/1.webp'
      });
    }

    const current = grouped.get(key);
    current.save_count += 1;
    item.dishes.forEach(d => current.dishes.add(d));

    if (new Date(item.saved_at).getTime() > new Date(current.saved_at).getTime()) {
      current.saved_at = item.saved_at;
      current.id = item.id;
      current.creator = item.creator;
      current.extracted_address = item.extracted_address;
      current.eazydiner_address = item.eazydiner_address;
      current.image_url = item.image_url || current.image_url;
      current.rating = item.rating ?? current.rating;
    }
  });

  return Array.from(grouped.values())
    .map(item => ({
      ...item,
      dishes: Array.from(item.dishes)
    }))
    .sort((a, b) => new Date(b.saved_at).getTime() - new Date(a.saved_at).getTime());
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method;

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  if (method === 'POST' && pathname === '/api/reels/share') {
    try {
      const body = await parseBody(req);
      const reelUrl = (body.reel_url || '').trim();

      if (!reelUrl) {
        sendJson(res, 400, { error: 'reel_url is required' });
        return;
      }

      const chosen = pickRestaurant(reelUrl);
      const records = readData();
      const nextId = records.length ? Math.max(...records.map(x => x.id)) + 1 : 1;
      const reelId = buildReelId(reelUrl);
      const now = new Date().toISOString();
      const extractedImageUrl = await extractImageFromReelUrl(reelUrl, reelId);
      const imageUrl =
        extractedImageUrl ||
        await generateRestaurantImageUrl(chosen.name, chosen.city, reelId, chosen.image_tag);

      const newRecord = {
        id: nextId,
        reel_id: reelId,
        reel_url: reelUrl,
        restaurant_name: chosen.name,
        city: chosen.city,
        extracted_address: chosen.extracted_address,
        eazydiner_address: chosen.eazydiner_address,
        eazydiner_id: chosen.eazydiner_id,
        rating: chosen.rating,
        match_confidence: chosen.match_confidence,
        dishes: chosen.dishes,
        creator: chosen.creator,
        image_url: imageUrl,
        source_signals: ['caption', 'video'],
        saved_at: now,
        user_id: Number(urlObj.searchParams.get('user_id') || '1')
      };

      records.push(newRecord);
      writeData(records);

      sendJson(res, 201, {
        status: 'completed',
        reel_id: reelId,
        restaurant: {
          name: chosen.name,
          city: chosen.city,
          extracted_address: chosen.extracted_address,
          eazydiner_address: chosen.eazydiner_address,
          eazydiner_id: chosen.eazydiner_id,
          rating: chosen.rating,
          match_confidence: chosen.match_confidence,
          image_url: imageUrl
        },
        dishes: chosen.dishes,
        source_signals: ['caption', 'video']
      });
      return;
    } catch (error) {
      sendJson(res, 400, { error: error.message });
      return;
    }
  }

  if (method === 'GET' && pathname === '/api/saved') {
    const userId = Number(urlObj.searchParams.get('user_id') || '1');
    const records = readData().filter(x => x.user_id === userId);
    const deduped = mapToDeduped(records);
    sendJson(res, 200, deduped);
    return;
  }

  if (method === 'GET' && pathname === '/api/popular') {
    const userId = Number(urlObj.searchParams.get('user_id') || '1');
    const records = readData().filter(x => x.user_id === userId);
    const popular = mapToDeduped(records)
      .filter(x => x.save_count >= 2)
      .map(x => ({
        restaurant_name: x.restaurant_name,
        city: x.city,
        eazydiner_address: x.eazydiner_address,
        rating: x.rating,
        save_count: x.save_count,
        dishes: x.dishes,
        image_url: x.image_url
      }));
    sendJson(res, 200, popular);
    return;
  }

  if (method === 'DELETE' && pathname.startsWith('/api/saved/')) {
    const id = Number(pathname.split('/').pop());
    if (Number.isNaN(id)) {
      sendJson(res, 400, { error: 'Invalid id' });
      return;
    }

    const userId = Number(urlObj.searchParams.get('user_id') || '1');
    const records = readData();
    const target = records.find(x => x.id === id && x.user_id === userId);

    if (!target) {
      sendJson(res, 404, { status: 'error', message: 'Saved item not found' });
      return;
    }

    const filtered = records.filter(x => !(x.eazydiner_id === target.eazydiner_id && x.user_id === userId));
    writeData(filtered);

    sendJson(res, 200, {
      status: 'success',
      message: 'Saved item deleted'
    });
    return;
  }

  sendJson(res, 404, { error: 'API route not found' });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host}`);

  if (urlObj.pathname.startsWith('/api/')) {
    await handleApi(req, res, urlObj);
    return;
  }

  let filePath = path.join(PUBLIC_DIR, urlObj.pathname === '/' ? 'index.html' : urlObj.pathname);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  if (!path.extname(filePath)) {
    filePath = `${filePath}.html`;
  }

  sendStatic(res, filePath);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`EazyReel server running at http://127.0.0.1:${PORT}`);
});
