const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'saves.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

const nameLeft = [
  'Masala', 'Saffron', 'Curry', 'Urban', 'Royal', 'Spice', 'Tandoor', 'Mughal', 'Bombay', 'Coastal',
  'Charcoal', 'Biryani', 'Cinnamon', 'Pepper', 'Blue', 'Golden', 'Copper', 'Olive', 'Flame', 'Nawab'
];
const nameRight = [
  'Cafe', 'Kitchen', 'Table', 'House', 'Bistro', 'Junction', 'Lounge', 'Courtyard', 'Social', 'Republic',
  'Grill', 'Dhaba', 'Studio', 'Barrel', 'Plaza', 'Garden', 'Hub', 'Stories', 'Fork', 'Feast'
];
const cityPool = [
  { city: 'Delhi NCR', locality: 'Cyber Hub, Gurugram', state: 'Haryana' },
  { city: 'Mumbai', locality: 'Bandra West', state: 'Maharashtra' },
  { city: 'Bengaluru', locality: 'Indiranagar', state: 'Karnataka' },
  { city: 'Hyderabad', locality: 'Jubilee Hills', state: 'Telangana' },
  { city: 'Pune', locality: 'Koregaon Park', state: 'Maharashtra' },
  { city: 'Chennai', locality: 'Nungambakkam', state: 'Tamil Nadu' },
  { city: 'Kolkata', locality: 'Park Street', state: 'West Bengal' },
  { city: 'Jaipur', locality: 'C-Scheme', state: 'Rajasthan' }
];
const dishPool = [
  'Butter Chicken', 'Dal Makhani', 'Paneer Tikka', 'Chicken Biryani', 'Mutton Rogan Josh',
  'Dum Aloo', 'Prawn Ghee Roast', 'Neer Dosa', 'Truffle Kulcha', 'Tandoori Broccoli',
  'Malai Kofta', 'Lasooni Palak', 'Afghani Chicken', 'Seekh Kebab', 'Tiramisu'
];
const creatorPool = [
  'Karan Malik', 'Ananya Vlogs', 'FoodRadar', 'PlateDiary', 'HungryNomad',
  'ReelBites', 'CityFoodie', 'TableTalks', 'BiteStories', 'ForkFinder'
];
const imageTags = [
  'north-indian-restaurant', 'modern-indian-restaurant', 'fine-dining-restaurant',
  'casual-dining-restaurant', 'seafood-restaurant', 'biryani-restaurant'
];
const foodImagePools = {
  chole_bhature: [
    'https://images.unsplash.com/photo-1626132647523-66f5bf380027',
    'https://images.unsplash.com/photo-1585937421612-70a008356fbe',
    'https://images.unsplash.com/photo-1596797038530-2c107aa8e1fa'
  ],
  garlic_bread: [
    'https://images.unsplash.com/photo-1573140247632-f8fd74997d5c',
    'https://images.unsplash.com/photo-1608198093002-ad4e005484ec',
    'https://images.unsplash.com/photo-1627308595229-7830a5c91f9f'
  ],
  pizza: [
    'https://images.unsplash.com/photo-1513104890138-7c749659a591',
    'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38',
    'https://images.unsplash.com/photo-1593560708920-61dd98c46a4e'
  ],
  burger: [
    'https://images.unsplash.com/photo-1550547660-d9450f859349',
    'https://images.unsplash.com/photo-1568901346375-23c9450c58cd',
    'https://images.unsplash.com/photo-1572802419224-296b0aeee0d9'
  ],
  sandwich: [
    'https://images.unsplash.com/photo-1550507992-eb63ffee0847',
    'https://images.unsplash.com/photo-1626074353765-517a681e40be',
    'https://images.unsplash.com/photo-1539252554453-80ab65ce3586'
  ],
  biryani: [
    'https://images.unsplash.com/photo-1631515243349-e0cb75fb8d3a',
    'https://images.unsplash.com/photo-1642821373181-696a54913e93',
    'https://images.unsplash.com/photo-1701579231305-d84d8af9a3fd'
  ],
  dessert: [
    'https://images.unsplash.com/photo-1488477181946-6428a0291777',
    'https://images.unsplash.com/photo-1563729784474-d77dbb933a9e',
    'https://images.unsplash.com/photo-1551024601-bec78aea704b'
  ],
  default: [
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836',
    'https://images.unsplash.com/photo-1482049016688-2d3e1b311543',
    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c'
  ]
};
const knownBrands = [
  'Subway', 'McDonald\'s', 'KFC', 'Domino\'s', 'Pizza Hut', 'Burger King', 'Starbucks',
  'Haldiram\'s', 'Bikanervala', 'Barbeque Nation', 'Wow Momo', 'Taco Bell', 'CCD', 'Social'
];
const brandAliasMap = {
  'Subway': ['subway'],
  'McDonald\'s': ['mcdonalds', 'mcdonald'],
  'KFC': ['kfc'],
  'Domino\'s': ['dominos', 'domino'],
  'Pizza Hut': ['pizza hut', 'pizzahut'],
  'Burger King': ['burger king', 'burgerking'],
  'Starbucks': ['starbucks'],
  'Haldiram\'s': ['haldiram', 'haldirams', 'haldiram\'s'],
  'Bikanervala': ['bikanervala', 'bikanerwala'],
  'Barbeque Nation': ['barbeque nation', 'bbq nation'],
  'Wow Momo': ['wow momo', 'wowmomo'],
  'Taco Bell': ['taco bell', 'tacobell'],
  'CCD': ['ccd', 'cafe coffee day', 'café coffee day'],
  'Social': ['social']
};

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
  const checksum = reelUrl.split('').reduce((sum, c, i) => sum + c.charCodeAt(0) * (i + 1), 0);
  const left = nameLeft[checksum % nameLeft.length];
  const right = nameRight[Math.floor(checksum / 3) % nameRight.length];
  const location = cityPool[Math.floor(checksum / 5) % cityPool.length];
  const dish1 = dishPool[Math.floor(checksum / 7) % dishPool.length];
  const dish2 = dishPool[Math.floor(checksum / 11 + 3) % dishPool.length];
  const creator = creatorPool[Math.floor(checksum / 13) % creatorPool.length];
  const imageTag = imageTags[Math.floor(checksum / 17) % imageTags.length];
  const rating = (3.9 + (checksum % 9) * 0.1).toFixed(1);

  return {
    name: `${left} ${right}`,
    city: location.city,
    extracted_address: `${location.locality}`,
    eazydiner_address: `Shop ${10 + (checksum % 90)}, ${location.locality}, ${location.city}, ${location.state}`,
    eazydiner_id: 600000 + (checksum % 350000),
    rating: Number(rating),
    match_confidence: 75 + (checksum % 20),
    dishes: dish1 === dish2 ? [dish1, 'Paneer Tikka'] : [dish1, dish2],
    creator,
    image_tag: imageTag
  };
}

function hashString(value) {
  return value
    .split('')
    .reduce((sum, c, i) => sum + c.charCodeAt(0) * (i + 1), 0);
}

function normalizeForMatch(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractBrandFromText(text) {
  const norm = normalizeForMatch(text);
  if (!norm) return null;

  for (const [canonical, aliases] of Object.entries(brandAliasMap)) {
    for (const alias of aliases) {
      if (norm.includes(normalizeForMatch(alias))) {
        return canonical;
      }
    }
  }
  return null;
}

function isLikelyCreatorHandle(name) {
  if (!name) return false;
  const n = String(name).trim();
  if (!n) return false;
  const lower = n.toLowerCase();
  if (lower.includes('instagram') || lower.includes('reel') || lower.includes('shorts')) return true;
  if (lower.includes('_') || lower.includes('@')) return true;

  const words = lower.split(/\s+/).filter(Boolean);
  const restaurantTerms = ['cafe', 'café', 'kitchen', 'grill', 'bistro', 'dhaba', 'restaurant', 'house', 'table', 'social', 'lounge'];
  const hasRestaurantWord = words.some(w => restaurantTerms.includes(w));
  const hasKnownBrand = Boolean(extractBrandFromText(lower));
  if (!hasRestaurantWord && !hasKnownBrand && words.length <= 3) return true;
  return false;
}

function fallbackRestaurantNameFromFood(foodMention, defaultName) {
  switch (foodMention) {
    case 'chole_bhature':
      return 'Haldiram\'s';
    case 'pizza':
      return 'La Pinoz Pizza';
    case 'burger':
      return 'Burger Hub';
    case 'sandwich':
      return 'Subway';
    case 'biryani':
      return 'Biryani House';
    case 'garlic_bread':
      return 'Pizza Bistro';
    default:
      return defaultName;
  }
}

function sanitizeRestaurantName(candidateName, foodMention, defaultName) {
  const brand = extractBrandFromText(candidateName || '');
  if (brand) return brand;
  if (!candidateName) return fallbackRestaurantNameFromFood(foodMention, defaultName);
  if (isLikelyCreatorHandle(candidateName)) {
    return fallbackRestaurantNameFromFood(foodMention, defaultName);
  }
  return candidateName;
}

function cleanCandidateRestaurantName(text) {
  if (!text) return null;
  const originalText = String(text);
  const brandFromRaw = extractBrandFromText(originalText);
  if (brandFromRaw) return brandFromRaw;

  let candidate = originalText
    .replace(/[|].*$/g, ' ')
    .replace(/[#@][\w-]+/g, ' ')
    .replace(/\bon instagram\b/gi, ' ')
    .replace(/\b(instagram|photos|videos|video|official|account)\b/gi, ' ')
    .replace(/\b(shorts?|reels?|vlog|review|rating|foodie|viral|visit|must try|street food|episode)\b/gi, ' ')
    .replace(/[^\w\s&'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!candidate || candidate.length < 3) return null;

  const brandFromCandidate = extractBrandFromText(candidate);
  if (brandFromCandidate) return brandFromCandidate;

  const originalLower = originalText.toLowerCase();
  const isLikelyInstagramBoilerplate = originalLower.includes('instagram');
  const words = candidate.split(' ').filter(Boolean);
  if (isLikelyInstagramBoilerplate && words.length <= 2) {
    // Usually creator handle/name from Instagram meta, not restaurant.
    return null;
  }

  const brandMatch = knownBrands.find(b => candidate.toLowerCase().includes(b.toLowerCase()));
  if (brandMatch) return brandMatch;

  const leadingPhrase = candidate.match(/\b([A-Z][a-zA-Z'&-]+(?:\s+[A-Z][a-zA-Z'&-]+){0,3})\b/);
  if (leadingPhrase && leadingPhrase[1] && leadingPhrase[1].length >= 3) {
    candidate = leadingPhrase[1].trim();
  } else {
    const words = candidate.split(' ').slice(0, 3);
    candidate = words.join(' ');
  }

  if (candidate.length > 40) candidate = candidate.slice(0, 40).trim();
  return candidate || null;
}

async function extractRestaurantNameFromUrl(reelUrl) {
  const youtubeCandidates = [reelUrl];
  try {
    const parsed = new URL(reelUrl);
    const host = parsed.hostname.toLowerCase();
    const segments = parsed.pathname.split('/').filter(Boolean);

    if ((host.includes('youtube.com') || host.includes('m.youtube.com')) && segments[0] === 'shorts' && segments[1]) {
      youtubeCandidates.push(`https://www.youtube.com/watch?v=${segments[1]}`);
    }
    if (host === 'youtu.be' && segments[0]) {
      youtubeCandidates.push(`https://www.youtube.com/watch?v=${segments[0]}`);
    }
  } catch {
    // keep default candidate only
  }

  for (const candidateUrl of youtubeCandidates) {
    const youtubeOembed = await fetchJsonWithTimeout(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(candidateUrl)}&format=json`
    );
    const titleYt = youtubeOembed && typeof youtubeOembed.title === 'string' ? youtubeOembed.title : '';
    const brandInTitle = extractBrandFromText(titleYt);
    if (brandInTitle) return brandInTitle;
    const extractedYt = cleanCandidateRestaurantName(titleYt);
    if (extractedYt && !isLikelyCreatorHandle(extractedYt)) return extractedYt;
  }

  const noEmbed = await fetchJsonWithTimeout(
    `https://noembed.com/embed?url=${encodeURIComponent(reelUrl)}`
  );
  const titleA = noEmbed && typeof noEmbed.title === 'string' ? noEmbed.title : '';
  const descA = noEmbed && typeof noEmbed.description === 'string' ? noEmbed.description : '';
  const authorA = noEmbed && typeof noEmbed.author_name === 'string' ? noEmbed.author_name : '';
  const brandA = extractBrandFromText(`${titleA} ${descA}`);
  if (brandA) return brandA;
  const extractedA = cleanCandidateRestaurantName(titleA);
  if (extractedA && !isLikelyCreatorHandle(extractedA)) return extractedA;
  const extractedAuthorA = cleanCandidateRestaurantName(authorA);
  if (extractedAuthorA && !isLikelyCreatorHandle(extractedAuthorA)) return extractedAuthorA;

  const microlink = await fetchJsonWithTimeout(
    `https://api.microlink.io/?url=${encodeURIComponent(reelUrl)}&meta=true&screenshot=false`
  );
  const titleB =
    microlink &&
    microlink.status === 'success' &&
    microlink.data &&
    microlink.data.title
      ? String(microlink.data.title)
      : '';
  const descB =
    microlink &&
    microlink.status === 'success' &&
    microlink.data &&
    microlink.data.description
      ? String(microlink.data.description)
      : '';
  const authorB =
    microlink &&
    microlink.status === 'success' &&
    microlink.data &&
    microlink.data.author
      ? String(microlink.data.author)
      : '';
  const brandB = extractBrandFromText(`${titleB} ${descB}`);
  if (brandB) return brandB;
  const extractedB = cleanCandidateRestaurantName(titleB);
  if (extractedB && !isLikelyCreatorHandle(extractedB)) return extractedB;
  const extractedAuthorB = cleanCandidateRestaurantName(authorB);
  if (extractedAuthorB && !isLikelyCreatorHandle(extractedAuthorB)) return extractedAuthorB;

  const html = await fetchTextWithTimeout(reelUrl, 4000);
  if (html) {
    const candidates = [];
    const descriptionMatches = html.match(/name=["']description["'][^>]*content=["']([^"']+)["']/i);
    if (descriptionMatches && descriptionMatches[1]) candidates.push(descriptionMatches[1]);
    const ogMatch = html.match(/property=["']og:title["'][^>]*content=["']([^"']+)["']/i);
    if (ogMatch && ogMatch[1]) candidates.push(ogMatch[1]);
    const ogDesc = html.match(/property=["']og:description["'][^>]*content=["']([^"']+)["']/i);
    if (ogDesc && ogDesc[1]) candidates.push(ogDesc[1]);
    const twMatch = html.match(/name=["']twitter:title["'][^>]*content=["']([^"']+)["']/i);
    if (twMatch && twMatch[1]) candidates.push(twMatch[1]);
    const twDesc = html.match(/name=["']twitter:description["'][^>]*content=["']([^"']+)["']/i);
    if (twDesc && twDesc[1]) candidates.push(twDesc[1]);
    const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleTag && titleTag[1]) candidates.push(titleTag[1]);

    for (const raw of candidates) {
      const brand = extractBrandFromText(raw);
      if (brand) return brand;
      const extracted = cleanCandidateRestaurantName(raw);
      if (extracted && !isLikelyCreatorHandle(extracted)) return extracted;
    }
  }

  return null;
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

function inferFoodKeyword(text) {
  const value = String(text || '').toLowerCase();
  if (value.includes('chole bhature') || value.includes('chole bhatura') || value.includes('bhature')) return 'chole_bhature';
  if (value.includes('garlic bread') || value.includes('cheese bread')) return 'garlic_bread';
  if (value.includes('pizza')) return 'pizza';
  if (value.includes('burger')) return 'burger';
  if (value.includes('subway') || value.includes('sandwich') || value.includes('roll')) return 'sandwich';
  if (value.includes('biryani') || value.includes('pulao') || value.includes('rice')) return 'biryani';
  if (value.includes('cake') || value.includes('dessert') || value.includes('tiramisu') || value.includes('ice cream')) return 'dessert';
  return 'default';
}

async function fetchTextWithTimeout(url, timeoutMs = 3500) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal, redirect: 'follow' });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function generateRestaurantImageUrl(restaurantName, city, reelId, imageTag = 'restaurant-food') {
  const uniqueSeed = `${Date.now()}-${Math.floor(Math.random() * 100000)}-${reelId}`;
  const keyword = inferFoodKeyword(`${restaurantName} ${imageTag}`);
  const pool = foodImagePools[keyword] || foodImagePools.default;
  const index = hashString(`${restaurantName}|${city}|${reelId}`) % pool.length;
  const base = pool[index];
  if (base) {
    return `${base}?auto=format&fit=crop&w=1200&q=80&v=${encodeURIComponent(uniqueSeed)}`;
  }

  const query = encodeURIComponent(`${restaurantName} ${city} ${keyword} restaurant food`);
  return `https://source.unsplash.com/random/900x600/?${query}&sig=${encodeURIComponent(uniqueSeed)}`;
}

function isScreenshotLikeUrl(url) {
  if (!url) return true;
  const lowered = String(url).toLowerCase();
  return (
    lowered.includes('youtube.com') ||
    lowered.includes('youtu.be') ||
    lowered.includes('ytimg.com') ||
    lowered.includes('googlevideo.com') ||
    lowered.includes('i.ytimg.com')
  );
}

async function extractFoodMentionFromUrl(reelUrl) {
  const candidates = [];
  const yt = await fetchJsonWithTimeout(
    `https://www.youtube.com/oembed?url=${encodeURIComponent(reelUrl)}&format=json`
  );
  if (yt && yt.title) candidates.push(String(yt.title));

  const noEmbed = await fetchJsonWithTimeout(
    `https://noembed.com/embed?url=${encodeURIComponent(reelUrl)}`
  );
  if (noEmbed && noEmbed.title) candidates.push(String(noEmbed.title));

  const microlink = await fetchJsonWithTimeout(
    `https://api.microlink.io/?url=${encodeURIComponent(reelUrl)}&meta=true&screenshot=false`
  );
  if (microlink && microlink.status === 'success' && microlink.data && microlink.data.title) {
    candidates.push(String(microlink.data.title));
  }

  for (const text of candidates) {
    const keyword = inferFoodKeyword(text);
    if (keyword !== 'default') return keyword;
  }

  // Fallback: infer from URL/search text itself for short links with weak metadata
  const fromUrl = inferFoodKeyword(reelUrl);
  if (fromUrl !== 'default') return fromUrl;

  return null;
}

async function extractImageFromReelUrl(reelUrl, reelId) {
  const uniqueSeed = `${Date.now()}-${Math.floor(Math.random() * 100000)}-${reelId}`;

  const youtubeOembed = await fetchJsonWithTimeout(
    `https://www.youtube.com/oembed?url=${encodeURIComponent(reelUrl)}&format=json`
  );
  if (youtubeOembed && youtubeOembed.thumbnail_url) {
    return `${youtubeOembed.thumbnail_url}${youtubeOembed.thumbnail_url.includes('?') ? '&' : '?'}v=${encodeURIComponent(uniqueSeed)}`;
  }

  const noEmbed = await fetchJsonWithTimeout(
    `https://noembed.com/embed?url=${encodeURIComponent(reelUrl)}`
  );
  if (noEmbed && noEmbed.thumbnail_url) {
    return `${noEmbed.thumbnail_url}${noEmbed.thumbnail_url.includes('?') ? '&' : '?'}v=${encodeURIComponent(uniqueSeed)}`;
  }

  const microlink = await fetchJsonWithTimeout(
    `https://api.microlink.io/?url=${encodeURIComponent(reelUrl)}&meta=true&screenshot=false`
  );
  if (microlink && microlink.status === 'success' && microlink.data) {
    if (microlink.data.image && microlink.data.image.url) {
      return microlink.data.image.url;
    }
  }

  return null;
}

function isUnwantedThumbnail(url) {
  if (!url) return true;
  const lowered = String(url).toLowerCase();
  if (
    lowered.includes('youtube.com') ||
    lowered.includes('youtu.be') ||
    lowered.includes('ytimg.com') ||
    lowered.includes('googlevideo.com') ||
    lowered.includes('ggpht.com')
  ) {
    return true;
  }

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const allowedHosts = [
      'cdn.dummyjson.com',
      'images.unsplash.com',
      'source.unsplash.com',
      'www.themealdb.com',
      'foodish-api.com',
      'b.zmtcdn.com'
    ];
    return !allowedHosts.some(allowed => host === allowed || host.endsWith(`.${allowed}`));
  } catch {
    return true;
  }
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
      let extractedName = await extractRestaurantNameFromUrl(reelUrl);
      if (isLikelyCreatorHandle(extractedName)) {
        extractedName = null;
      }

      const foodMentionForName = await extractFoodMentionFromUrl(reelUrl);
      const isInstagramUrl = reelUrl.toLowerCase().includes('instagram.com');

      const finalName = sanitizeRestaurantName(extractedName, foodMentionForName, chosen.name);

      if (finalName && finalName !== chosen.name) {
        chosen.name = finalName;
        chosen.eazydiner_id = 700000 + (hashString(`${chosen.name}|${chosen.city}`) % 250000);
      } else if (isInstagramUrl && isLikelyCreatorHandle(chosen.name)) {
        // Avoid showing creator-only names for Instagram fallback path.
        chosen.name = `${chosen.name} Restaurant`;
        chosen.eazydiner_id = 700000 + (hashString(`${chosen.name}|${chosen.city}`) % 250000);
      }
      const records = readData();
      const nextId = records.length ? Math.max(...records.map(x => x.id)) + 1 : 1;
      const reelId = buildReelId(reelUrl);
      const now = new Date().toISOString();
      const extractedImageUrl = await extractImageFromReelUrl(reelUrl, reelId);
      const foodMention = foodMentionForName;
      let imageTagForReel = chosen.image_tag;
      if (foodMention && foodMention !== 'default') {
        imageTagForReel = `${foodMention} food`;
      }
      const imageUrl = extractedImageUrl || await generateRestaurantImageUrl(
        `${chosen.name} ${chosen.dishes[0]}`,
        chosen.city,
        reelId,
        imageTagForReel
      );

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
    const popular = mapToDeduped(records).filter(x => x.save_count >= 2);
    const items = popular.map(x => ({
      restaurant_name: x.restaurant_name,
      city: x.city,
      eazydiner_address: x.eazydiner_address,
      rating: x.rating,
      save_count: x.save_count,
      dishes: x.dishes,
      image_url: x.image_url
    }));
    sendJson(res, 200, items);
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
