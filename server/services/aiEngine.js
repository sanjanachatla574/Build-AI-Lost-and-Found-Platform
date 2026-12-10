import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import jpeg from 'jpeg-js';

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'is', 'was', 'are', 'were', 'be', 'been', 'it', 'its', 'this', 'that',
  'my', 'i', 'lost', 'found', 'item', 'near', 'around', 'very', 'some', 'has', 'have',
  'had', 'inside', 'outside', 'slightly', 'small', 'large', 'looks', 'like', 'about',
]);

const COLOR_PALETTE = [
  { name: 'Black', r: 25, g: 25, b: 28 },
  { name: 'Charcoal Grey', r: 75, g: 82, b: 92 },
  { name: 'Silver / Light Grey', r: 195, g: 200, b: 208 },
  { name: 'White', r: 245, g: 246, b: 248 },
  { name: 'Navy Blue', r: 20, g: 45, b: 90 },
  { name: 'Blue', r: 45, g: 110, b: 210 },
  { name: 'Teal / Cyan', r: 15, g: 148, b: 136 },
  { name: 'Green', r: 34, g: 150, b: 85 },
  { name: 'Red', r: 205, g: 45, b: 55 },
  { name: 'Orange', r: 242, g: 115, b: 32 },
  { name: 'Yellow / Gold', r: 230, g: 185, b: 45 },
  { name: 'Brown / Tan', r: 145, g: 95, b: 55 },
  { name: 'Purple', r: 125, g: 65, b: 175 },
  { name: 'Pink', r: 230, g: 115, b: 165 },
];

const RELATED_CATEGORIES = [
  ['Electronics', 'Eyewear & Accessories'],
  ['Wallets & Bags', 'Documents & IDs'],
  ['Keys & Access Cards', 'Wallets & Bags'],
  ['Jewelry & Watches', 'Eyewear & Accessories'],
  ['Clothing', 'Wallets & Bags'],
  ['Sports & Gear', 'Clothing'],
];

const KNOWN_BRANDS = [
  'apple', 'iphone', 'ipad', 'airpods', 'macbook', 'samsung', 'galaxy', 'sony', 'bose',
  'jbl', 'dell', 'hp', 'lenovo', 'asus', 'garmin', 'fitbit', 'rolex', 'casio', 'seiko',
  'fossil', 'ray-ban', 'rayban', 'oakley', 'coach', 'gucci', 'louis vuitton', 'nike',
  'adidas', 'north face', 'patagonia', 'herschel', 'jansport', 'samsonite', 'hydroflask',
  'yeti', 'nintendo', 'switch', 'kindle', 'canon', 'nikon', 'gopro', 'toyota', 'honda',
  'bmw', 'tesla', 'mercedes', 'keyfob', 'visa', 'mastercard', 'passport',
];

export function getActiveAIMode() {
  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()) {
    return {
      mode: 'openai',
      label: `OpenAI Live AI (${process.env.OPENAI_VISION_MODEL || 'gpt-4o-mini'})`,
      isLiveAI: true,
    };
  }
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
    return {
      mode: 'gemini',
      label: `Google Gemini Live AI (${process.env.GEMINI_MODEL || 'gemini-2.0-flash'})`,
      isLiveAI: true,
    };
  }
  return {
    mode: 'demo_heuristic',
    label: 'Demo Mode (Local Heuristic Vision & NLP)',
    isLiveAI: false,
  };
}

function nearestColorName(r, g, b) {
  let best = COLOR_PALETTE[0].name;
  let bestDist = Infinity;
  for (const c of COLOR_PALETTE) {
    const dr = r - c.r;
    const dg = g - c.g;
    const db = b - c.b;
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = c.name;
    }
  }
  return best;
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function analyzePixelBuffer(rgbaData, width, height) {
  const colorCounts = new Map();
  const histogram = new Array(14).fill(0);
  let brightnessSum = 0;
  let brightnessSqSum = 0;
  let totalSampled = 0;

  // Focus slightly more on center region (object foreground) while sampling full image
  const stepX = Math.max(1, Math.floor(width / 32));
  const stepY = Math.max(1, Math.floor(height / 32));

  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      const idx = (y * width + x) * 4;
      const r = rgbaData[idx];
      const g = rgbaData[idx + 1];
      const b = rgbaData[idx + 2];
      const a = rgbaData[idx + 3];
      if (a < 30) continue;

      // Skip near-pure white background pixels if on outer 15% border
      const isBorder = x < width * 0.12 || x > width * 0.88 || y < height * 0.12 || y > height * 0.88;
      if (isBorder && r > 240 && g > 240 && b > 240) continue;

      const weight = isBorder ? 1 : 2;
      const colorName = nearestColorName(r, g, b);
      colorCounts.set(colorName, (colorCounts.get(colorName) || 0) + weight);

      const paletteIdx = COLOR_PALETTE.findIndex((p) => p.name === colorName);
      if (paletteIdx >= 0) histogram[paletteIdx] += weight;

      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      brightnessSum += lum;
      brightnessSqSum += lum * lum;
      totalSampled += 1;
    }
  }

  const totalHist = histogram.reduce((s, v) => s + v, 0) || 1;
  const normalizedHistogram = histogram.map((v) => Number((v / totalHist).toFixed(4)));

  const sortedColors = [...colorCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([name, count]) => ({ name, share: Number((count / totalHist).toFixed(2)) }));

  const avgBrightness = totalSampled ? Number((brightnessSum / totalSampled).toFixed(3)) : 0.5;
  const variance = totalSampled
    ? Math.max(0, brightnessSqSum / totalSampled - avgBrightness * avgBrightness)
    : 0.05;

  return {
    width,
    height,
    aspectRatio: Number((width / Math.max(1, height)).toFixed(2)),
    dominantColors: sortedColors.map((c) => c.name),
    colorBreakdown: sortedColors,
    colorHistogram: normalizedHistogram,
    avgBrightness,
    contrastScore: Number(Math.sqrt(variance).toFixed(3)),
  };
}

export function extractLocalImageFeatures(photoUrl, textContext = '') {
  const tokens = tokenizeText(textContext);
  const detectedBrands = KNOWN_BRANDS.filter((b) => textContext.toLowerCase().includes(b));
  const colorMentions = COLOR_PALETTE.map((c) => c.name.split('/')[0].trim().toLowerCase()).filter((cname) =>
    tokens.some((t) => cname.includes(t) || t.includes(cname))
  );

  const fallback = {
    hasPhoto: false,
    dominantColors: colorMentions.length ? colorMentions.map(capitalizeWords) : ['Unknown'],
    colorHistogram: new Array(14).fill(0),
    aspectRatio: 1,
    avgBrightness: 0.5,
    contrastScore: 0.1,
    detectedBrands,
    detectedTags: tokens.slice(0, 12),
    visualSummary: colorMentions.length
      ? `Text-inferred tones: ${colorMentions.join(', ')}`
      : 'No photograph uploaded; relying on text & metadata features.',
  };

  if (!photoUrl) return fallback;

  const cleanRel = photoUrl.startsWith('/') ? photoUrl.slice(1) : photoUrl;
  const absPath = path.resolve(process.cwd(), cleanRel);
  if (!fs.existsSync(absPath)) return fallback;

  try {
    const ext = path.extname(absPath).toLowerCase();
    const buf = fs.readFileSync(absPath);

    if (ext === '.png') {
      const png = PNG.sync.read(buf);
      const px = analyzePixelBuffer(png.data, png.width, png.height);
      return {
        hasPhoto: true,
        ...px,
        detectedBrands,
        detectedTags: tokens.slice(0, 12),
        visualSummary: `Extracted ${px.dominantColors.slice(0, 3).join(', ')} tones (${px.width}x${px.height}px, aspect ${px.aspectRatio}).`,
      };
    }

    if (ext === '.jpg' || ext === '.jpeg') {
      const raw = jpeg.decode(buf, { useTArray: true });
      const px = analyzePixelBuffer(raw.data, raw.width, raw.height);
      return {
        hasPhoto: true,
        ...px,
        detectedBrands,
        detectedTags: tokens.slice(0, 12),
        visualSummary: `Extracted ${px.dominantColors.slice(0, 3).join(', ')} tones (${px.width}x${px.height}px, aspect ${px.aspectRatio}).`,
      };
    }

    if (ext === '.svg') {
      const svgText = buf.toString('utf8');
      const hexMatches = svgText.match(/#[0-9a-fA-F]{3,6}\b/g) || [];
      const counts = new Map();
      const histogram = new Array(14).fill(0);
      for (const hex of hexMatches) {
        if (hex.toLowerCase() === '#ffffff' || hex.toLowerCase() === '#f8fafc') continue;
        const rgb = hexToRgb(hex);
        if (!rgb) continue;
        const cname = nearestColorName(rgb[0], rgb[1], rgb[2]);
        counts.set(cname, (counts.get(cname) || 0) + 1);
        const idx = COLOR_PALETTE.findIndex((p) => p.name === cname);
        if (idx >= 0) histogram[idx] += 1;
      }
      const total = histogram.reduce((s, v) => s + v, 0) || 1;
      const dominantColors = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([n]) => n);
      return {
        hasPhoto: true,
        width: 400,
        height: 300,
        aspectRatio: 1.33,
        dominantColors: dominantColors.length ? dominantColors : ['Charcoal Grey'],
        colorHistogram: histogram.map((v) => Number((v / total).toFixed(4))),
        avgBrightness: 0.55,
        contrastScore: 0.25,
        detectedBrands,
        detectedTags: tokens.slice(0, 12),
        visualSummary: `Vector color profile: ${(dominantColors.length ? dominantColors : ['Neutral']).join(', ')}.`,
      };
    }

    // Fallback for WebP/GIF/other binary images: byte entropy + aspect placeholder
    const pseudoHist = new Array(14).fill(0);
    for (let i = 0; i < Math.min(buf.length, 2000); i += 3) {
      pseudoHist[buf[i] % 14] += 1;
    }
    const sum = pseudoHist.reduce((a, b) => a + b, 0) || 1;
    return {
      hasPhoto: true,
      dominantColors: colorMentions.length ? colorMentions.map(capitalizeWords) : ['Multi-tone'],
      colorHistogram: pseudoHist.map((v) => Number((v / sum).toFixed(4))),
      aspectRatio: 1.25,
      avgBrightness: 0.5,
      contrastScore: 0.2,
      detectedBrands,
      detectedTags: tokens.slice(0, 12),
      visualSummary: 'Binary image signature extracted for visual comparison.',
    };
  } catch (err) {
    console.warn('Local image feature extraction fallback:', err.message);
    return fallback;
  }
}

async function analyzeWithOpenAI(photoUrl, itemContext) {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_VISION_MODEL || 'gpt-4o-mini';
  const embModel = process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small';

  let visionResult = null;
  if (photoUrl) {
    const absPath = path.resolve(process.cwd(), photoUrl.startsWith('/') ? photoUrl.slice(1) : photoUrl);
    if (fs.existsSync(absPath) && !absPath.endsWith('.svg')) {
      const ext = path.extname(absPath).toLowerCase().replace('.', '') || 'jpeg';
      const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
      const b64 = fs.readFileSync(absPath).toString('base64');
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: `Analyze this lost/found item image (${itemContext}). Return strict JSON with keys: dominantColors (array of strings), objectType (string), brandOrText (array of strings), shapeAndMaterial (string), visibleMarks (array of strings), visualSummary (string).`,
                },
                { type: 'image_url', image_url: { url: `data:${mime};base64,${b64}` } },
              ],
            },
          ],
          max_tokens: 300,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        visionResult = JSON.parse(data.choices?.[0]?.message?.content || '{}');
      }
    }
  }

  let embedding = [];
  const embResp = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model: embModel, input: itemContext }),
  });
  if (embResp.ok) {
    const embData = await embResp.json();
    embedding = embData.data?.[0]?.embedding || [];
  }

  return { visionResult, embedding };
}

async function analyzeWithGemini(photoUrl, itemContext) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';

  let visionResult = null;
  if (photoUrl) {
    const absPath = path.resolve(process.cwd(), photoUrl.startsWith('/') ? photoUrl.slice(1) : photoUrl);
    if (fs.existsSync(absPath) && !absPath.endsWith('.svg')) {
      const ext = path.extname(absPath).toLowerCase().replace('.', '') || 'jpeg';
      const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
      const b64 = fs.readFileSync(absPath).toString('base64');
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Analyze this lost/found item photo (${itemContext}). Reply strictly as JSON with keys: dominantColors (string[]), objectType (string), brandOrText (string[]), shapeAndMaterial (string), visibleMarks (string[]), visualSummary (string).`,
                  },
                  { inlineData: { mimeType: mime, data: b64 } },
                ],
              },
            ],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        }
      );
      if (resp.ok) {
        const data = await resp.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        visionResult = JSON.parse(text);
      }
    }
  }

  let embedding = [];
  const embResp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: { parts: [{ text: itemContext }] },
      }),
    }
  );
  if (embResp.ok) {
    const embData = await embResp.json();
    embedding = embData.embedding?.values || [];
  }

  return { visionResult, embedding };
}

export async function analyzeItemFeatures({ photoUrl, title, category, description }) {
  const contextText = `${title} | ${category} | ${description}`;
  const localFeatures = extractLocalImageFeatures(photoUrl, contextText);
  const aiStatus = getActiveAIMode();

  if (aiStatus.mode === 'openai') {
    try {
      const { visionResult, embedding } = await analyzeWithOpenAI(photoUrl, contextText);
      return {
        aiMode: 'openai',
        features: {
          ...localFeatures,
          ...(visionResult || {}),
          detectedBrands: [
            ...new Set([...(localFeatures.detectedBrands || []), ...(visionResult?.brandOrText || [])]),
          ],
        },
        embedding,
      };
    } catch (err) {
      console.warn('OpenAI analysis failed, falling back to local heuristic:', err.message);
    }
  } else if (aiStatus.mode === 'gemini') {
    try {
      const { visionResult, embedding } = await analyzeWithGemini(photoUrl, contextText);
      return {
        aiMode: 'gemini',
        features: {
          ...localFeatures,
          ...(visionResult || {}),
          detectedBrands: [
            ...new Set([...(localFeatures.detectedBrands || []), ...(visionResult?.brandOrText || [])]),
          ],
        },
        embedding,
      };
    } catch (err) {
      console.warn('Gemini analysis failed, falling back to local heuristic:', err.message);
    }
  }

  return {
    aiMode: 'demo_heuristic',
    features: localFeatures,
    embedding: buildTextTermVector(contextText),
  };
}

function capitalizeWords(str) {
  return String(str).replace(/\b\w/g, (c) => c.toUpperCase());
}

export function tokenizeText(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w))
    .map((w) => (w.endsWith('s') && w.length > 4 ? w.slice(0, -1) : w));
}

export function buildTextTermVector(text) {
  const tokens = tokenizeText(text);
  const freq = {};
  for (const t of tokens) {
    freq[t] = (freq[t] || 0) + 1;
  }
  // Include bigrams for phrase matching (e.g., "navy blue", "iphone 15", "leather wallet")
  for (let i = 0; i < tokens.length - 1; i += 1) {
    const bg = `${tokens[i]}_${tokens[i + 1]}`;
    freq[bg] = (freq[bg] || 0) + 1.25;
  }
  return freq;
}

function cosineSimilarityArrays(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) return null;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (!magA || !magB) return 0;
  return Math.max(0, Math.min(1, dot / (Math.sqrt(magA) * Math.sqrt(magB))));
}

function cosineSimilarityMaps(mapA, mapB) {
  const keysA = Object.keys(mapA || {});
  const keysB = Object.keys(mapB || {});
  if (!keysA.length || !keysB.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (const k of keysA) {
    const va = mapA[k];
    magA += va * va;
    if (mapB[k]) dot += va * mapB[k];
  }
  for (const k of keysB) {
    const vb = mapB[k];
    magB += vb * vb;
  }
  if (!magA || !magB) return 0;
  return Math.max(0, Math.min(1, dot / (Math.sqrt(magA) * Math.sqrt(magB))));
}

export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function computeCategoryScore(catA, catB) {
  if (!catA || !catB) return 0.3;
  if (catA.toLowerCase() === catB.toLowerCase()) return 1.0;
  for (const [x, y] of RELATED_CATEGORIES) {
    if (
      (catA === x && catB === y) ||
      (catA === y && catB === x)
    ) {
      return 0.52;
    }
  }
  return 0.12;
}

function computeTimeScore(lostDate, lostTime, foundDate, foundTime) {
  const lostTs = Date.parse(`${lostDate}T${lostTime || '12:00'}:00`);
  const foundTs = Date.parse(`${foundDate}T${foundTime || '12:00'}:00`);
  if (Number.isNaN(lostTs) || Number.isNaN(foundTs)) return 0.5;

  const diffHours = (foundTs - lostTs) / (1000 * 60 * 60);
  // If found significantly BEFORE lost (> 36 hours prior), unlikely match
  if (diffHours < -36) {
    return Math.max(0.05, Math.exp(diffHours / 72));
  }
  const absDays = Math.abs(diffHours) / 24;
  if (absDays <= 0.5) return 0.98;
  if (absDays <= 2) return 0.9;
  if (absDays <= 5) return 0.76;
  if (absDays <= 14) return 0.55;
  return Math.max(0.15, Number(Math.exp(-absDays / 25).toFixed(3)));
}

function computeLocationScore(distanceKm) {
  if (distanceKm <= 0.4) return 0.98;
  if (distanceKm <= 1.5) return 0.9;
  if (distanceKm <= 4) return 0.75;
  if (distanceKm <= 10) return 0.52;
  if (distanceKm <= 25) return 0.3;
  return Math.max(0.08, Number(Math.exp(-distanceKm / 30).toFixed(3)));
}

function safeParseJson(str, fallback) {
  try {
    return JSON.parse(str || '');
  } catch {
    return fallback;
  }
}

export function scoreLostFoundPair(lostItem, foundItem) {
  const lostFeat = safeParseJson(lostItem.image_features_json, {});
  const foundFeat = safeParseJson(foundItem.image_features_json, {});
  const lostEmb = safeParseJson(lostItem.embedding_json, null);
  const foundEmb = safeParseJson(foundItem.embedding_json, null);

  // 1. Image Similarity Score
  let imageScore = 0.4;
  let sharedColors = [];
  let brandOverlap = [];
  const bothHavePhotos = Boolean(lostItem.photo_url && foundItem.photo_url && lostFeat.hasPhoto && foundFeat.hasPhoto);

  const lostColors = new Set((lostFeat.dominantColors || []).map((c) => c.toLowerCase()));
  const foundColors = new Set((foundFeat.dominantColors || []).map((c) => c.toLowerCase()));
  sharedColors = [...lostColors].filter((c) => foundColors.has(c));

  const lostBrands = new Set((lostFeat.detectedBrands || []).map((b) => b.toLowerCase()));
  const foundBrands = new Set((foundFeat.detectedBrands || []).map((b) => b.toLowerCase()));
  brandOverlap = [...lostBrands].filter((b) => foundBrands.has(b));

  if (bothHavePhotos) {
    const histSim = cosineSimilarityArrays(lostFeat.colorHistogram, foundFeat.colorHistogram) ?? 0.4;
    const brightnessDiff = Math.abs((lostFeat.avgBrightness ?? 0.5) - (foundFeat.avgBrightness ?? 0.5));
    const brightnessSim = Math.max(0, 1 - brightnessDiff * 1.6);
    const aspectDiff = Math.abs((lostFeat.aspectRatio ?? 1) - (foundFeat.aspectRatio ?? 1));
    const aspectSim = Math.max(0, 1 - aspectDiff * 0.4);
    const colorNameSim =
      lostColors.size && foundColors.size
        ? sharedColors.length / Math.max(lostColors.size, foundColors.size)
        : 0.3;
    const brandBonus = brandOverlap.length > 0 ? 0.15 : 0;

    imageScore = Math.min(
      0.99,
      histSim * 0.45 + colorNameSim * 0.25 + brightnessSim * 0.15 + aspectSim * 0.15 + brandBonus
    );
  } else {
    // Compare color/brand attributes inferred from text when one or both photos are missing
    const colorFallback =
      lostColors.size && foundColors.size
        ? sharedColors.length / Math.max(lostColors.size, foundColors.size)
        : 0.25;
    imageScore = Math.min(0.75, 0.25 + colorFallback * 0.35 + (brandOverlap.length ? 0.15 : 0));
  }

  // 2. Description Similarity Score
  let descScore = 0;
  if (Array.isArray(lostEmb) && Array.isArray(foundEmb) && lostEmb.length > 10 && lostEmb.length === foundEmb.length) {
    descScore = cosineSimilarityArrays(lostEmb, foundEmb) ?? 0;
  } else {
    const vecA = buildTextTermVector(`${lostItem.title} ${lostItem.description}`);
    const vecB = buildTextTermVector(`${foundItem.title} ${foundItem.description}`);
    descScore = cosineSimilarityMaps(vecA, vecB);
    // Boost slightly if title words match strongly
    const titleSim = cosineSimilarityMaps(buildTextTermVector(lostItem.title), buildTextTermVector(foundItem.title));
    descScore = Math.min(0.99, descScore * 0.7 + titleSim * 0.3);
  }

  // 3. Category, Time, Location
  const categoryScore = computeCategoryScore(lostItem.category, foundItem.category);
  const distanceKm = haversineDistanceKm(
    lostItem.latitude,
    lostItem.longitude,
    foundItem.latitude,
    foundItem.longitude
  );
  const locationScore = computeLocationScore(distanceKm);
  const timeScore = computeTimeScore(
    lostItem.lost_date,
    lostItem.lost_time,
    foundItem.found_date,
    foundItem.found_time
  );

  // 4. Weighted Combined Confidence
  const weights = bothHavePhotos
    ? { image: 0.28, desc: 0.32, cat: 0.15, loc: 0.15, time: 0.1 }
    : { image: 0.12, desc: 0.42, cat: 0.16, loc: 0.18, time: 0.12 };

  const rawConfidence =
    imageScore * weights.image +
    descScore * weights.desc +
    categoryScore * weights.cat +
    locationScore * weights.loc +
    timeScore * weights.time;

  const overallConfidence = Number((rawConfidence * 100).toFixed(1));
  const aiStatus = getActiveAIMode();

  const sharedTokens = tokenizeText(`${lostItem.title} ${lostItem.description}`).filter((t) =>
    tokenizeText(`${foundItem.title} ${foundItem.description}`).includes(t)
  );
  const uniqueSharedTerms = [...new Set(sharedTokens)].slice(0, 6);

  const explanationParts = [
    categoryScore >= 0.99
      ? `Exact category match (${lostItem.category}).`
      : categoryScore >= 0.5
        ? `Related categories (${lostItem.category} / ${foundItem.category}).`
        : `Different categories (${lostItem.category} vs ${foundItem.category}).`,
    bothHavePhotos
      ? `Visual comparison scored ${Math.round(imageScore * 100)}%${sharedColors.length ? ` with shared tones (${sharedColors.join(', ')})` : ''}.`
      : `Partial visual profile (${Math.round(imageScore * 100)}% — one or both photos absent).`,
    uniqueSharedTerms.length
      ? `Shared keywords: ${uniqueSharedTerms.join(', ')}.`
      : `Low keyword overlap (${Math.round(descScore * 100)}%).`,
    `Reported ${distanceKm} km apart (${Math.round(locationScore * 100)}% proximity).`,
    `Note: Confidence score reflects statistical similarity and does not prove ownership.`,
  ];

  const visualComparison = {
    bothHavePhotos,
    sharedColors,
    brandOverlap,
    lostColors: lostFeat.dominantColors || [],
    foundColors: foundFeat.dominantColors || [],
    sharedKeywords: uniqueSharedTerms,
    lostVisualSummary: lostFeat.visualSummary || '',
    foundVisualSummary: foundFeat.visualSummary || '',
  };

  return {
    image_score: Number((imageScore * 100).toFixed(1)),
    description_score: Number((descScore * 100).toFixed(1)),
    category_score: Number((categoryScore * 100).toFixed(1)),
    time_score: Number((timeScore * 100).toFixed(1)),
    location_score: Number((locationScore * 100).toFixed(1)),
    distance_km: distanceKm,
    overall_confidence: overallConfidence,
    ai_mode: aiStatus.mode,
    ai_explanation: explanationParts.join(' '),
    visual_comparison_json: JSON.stringify(visualComparison),
  };
}

export function generateVerificationQuestions(lostItem, foundItem) {
  const category = (foundItem.category || lostItem.category || '').toLowerCase();
  const questions = [
    {
      id: 'q_identifying_marks',
      question:
        'Describe any hidden scratches, stickers, engravings, keychains, or unique markings that are NOT shown in the public listing.',
      hint: 'Specific physical traits or custom accessories',
    },
  ];

  if (category.includes('electronic')) {
    questions.push({
      id: 'q_electronics_detail',
      question:
        'What is the lock screen wallpaper, case color/brand, or last 4 digits of the serial/IMEI number?',
      hint: 'Device-specific identifier',
    });
  } else if (category.includes('wallet') || category.includes('bag')) {
    questions.push({
      id: 'q_contents',
      question:
        'List at least 2 specific items, cards, receipts, or compartments inside the wallet/bag (without sharing full card numbers).',
      hint: 'Non-public interior contents',
    });
  } else if (category.includes('key')) {
    questions.push({
      id: 'q_keys',
      question:
        'How many keys or fobs are on the ring, and what distinctive tag, color cap, or vehicle brand is attached?',
      hint: 'Keyring composition',
    });
  } else if (category.includes('document') || category.includes('id')) {
    questions.push({
      id: 'q_doc',
      question:
        'What is the issuing institution/city or sleeve/holder color, plus your birth month or last 3 characters of the document reference?',
      hint: 'Protected document metadata',
    });
  } else {
    questions.push({
      id: 'q_purchase_origin',
      question:
        'What brand label, interior pocket item, inscription, or exact packaging/case was with this item when lost?',
      hint: 'Non-visible brand or interior detail',
    });
  }

  questions.push({
    id: 'q_circumstance',
    question:
      `Confirm the exact spot or sequence of events around ${lostItem.location_name || 'the location'} when you realized it went missing.`,
    hint: 'Context corroboration',
  });

  return questions;
}

export function evaluateClaimAnswers(claimantAnswers, foundItem, lostItem) {
  const answerText = (claimantAnswers || []).map((a) => a.answer || '').join(' ');
  const referenceText = `${foundItem.identifying_details || ''} ${lostItem.unique_identifiers || ''}`;

  if (!answerText.trim()) {
    return { score: 0, suspicious: true, reason: 'Empty verification answers submitted.' };
  }

  const answerTokens = tokenizeText(answerText);
  const refTokens = tokenizeText(referenceText);

  if (answerTokens.length < 3) {
    return {
      score: 18,
      suspicious: true,
      reason: 'Verification answers are unusually brief and lack specific identifying details.',
    };
  }

  if (!refTokens.length) {
    return { score: 65, suspicious: false, reason: '' };
  }

  const overlap = answerTokens.filter((t) => refTokens.includes(t));
  const overlapRatio = overlap.length / Math.max(1, Math.min(refTokens.length, 6));
  const score = Math.min(100, Math.round(35 + overlapRatio * 65));

  if (score < 42 && refTokens.length >= 3) {
    return {
      score,
      suspicious: true,
      reason: 'Claimant answers show low overlap with private identifying details recorded by the finder.',
    };
  }

  return { score, suspicious: false, reason: '' };
}
